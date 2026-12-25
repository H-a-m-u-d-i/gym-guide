import { useEffect, useRef, useState } from 'react'
import { Monitor, Moon, Sun, Smartphone, Check, LogIn, LogOut, RefreshCw, Trash2, AlertTriangle } from 'lucide-react'
import { useTheme, type ThemePreference } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import {
  beginAccountSwitchIntent,
  completeAtomicAccountSwitch,
  db,
  DEFAULT_USER_PROFILE,
  getAuthOwner,
  getUserProfile,
  hasPrivateLocalData,
  saveUserProfile,
  setAuthOwnerUid,
} from '../db/database'
import { deleteUserAccountAndData, enqueueSyncOperation, syncWithCloud, type SyncResult } from '../sync/syncEngine'
import type { EquipmentType } from '../types/exercise'
import type {
  EquipmentSelection,
  ExperienceLevel,
  TrainingGoal,
  UserProfile,
} from '../types/planner'

const THEME_OPTIONS: { id: ThemePreference; label: string; icon: typeof Monitor }[] = [
  { id: 'system', label: 'System', icon: Monitor },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
]

const EXPERIENCE_LEVELS: ExperienceLevel[] = ['Beginner', 'Intermediate', 'Advanced']
const GOALS: TrainingGoal[] = ['Muscle Growth', 'Strength', 'General Fitness']
const ENVIRONMENTS: { id: EquipmentSelection; label: string }[] = [
  { id: 'Bodyweight', label: 'Bodyweight Only' },
  { id: 'SingleDumbbell', label: 'Single Dumbbell' },
  { id: 'PairOfDumbbells', label: 'Pair of Dumbbells' },
  { id: 'FullGym', label: 'Full Gym' },
  { id: 'Custom', label: 'Custom Equipment' },
]

const CUSTOM_EQUIPMENT_OPTIONS: EquipmentType[] = [
  'Dumbbell',
  'Barbell',
  'Bench',
  'Cable',
  'Machine',
  'PullUpBar',
  'SquatRack',
  'SmithMachine',
  'ResistanceBand',
]

export function ProfilePage() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const { user, configured, authError, signInWithGoogle, signOutUser, reauthenticate } = useAuth()
  const isOnline = useOnlineStatus()
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE)
  const [savedNotice, setSavedNotice] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null)
  const [ownerMismatch, setOwnerMismatch] = useState<'unlinked' | 'different_account' | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const saveSeqRef = useRef(0)

  useEffect(() => {
    getUserProfile()
      .then((loaded) => {
        if (saveSeqRef.current === 0) setProfile(loaded)
      })
      .catch(() => setSaveError('Could not load saved profile from local storage.'))
  }, [])

  useEffect(() => {
    if (!user) {
      setOwnerMismatch(null)
      return
    }
    Promise.all([getAuthOwner(), hasPrivateLocalData()]).then(([owner, hasLocal]) => {
      if (owner.ownerUid === user.uid) {
        setOwnerMismatch(null)
      } else if (owner.ownerUid === null && hasLocal) {
        setOwnerMismatch('unlinked')
      } else if (owner.ownerUid === null && !hasLocal) {
        setAuthOwnerUid(user.uid).then(() => setOwnerMismatch(null))
      } else if (owner.ownerUid !== user.uid) {
        setOwnerMismatch('different_account')
      }
    })
  }, [user])

  const handleLinkLocalData = async () => {
    if (!user) return
    await setAuthOwnerUid(user.uid)
    const [plans, history] = await Promise.all([
      db.workoutPlans.toArray(),
      db.workoutHistory.toArray(),
    ])
    for (const p of plans) await enqueueSyncOperation(user.uid, 'plan', p.id, 'upsert', p)
    for (const s of history) await enqueueSyncOperation(user.uid, 'session', s.id, 'upsert', s)
    setOwnerMismatch(null)
    await handleSyncNow()
  }

  const handleStartFreshSwitch = async () => {
    if (!user) return
    if (ownerMismatch === 'different_account') {
      const confirmed = window.confirm(
        'Switching accounts will clear local data (including any unsynced workouts/plans) from the previous account on this device. Continue?'
      )
      if (!confirmed) return
    }
    await beginAccountSwitchIntent(user.uid)
    await completeAtomicAccountSwitch(user.uid)
    setOwnerMismatch(null)
    await handleSyncNow()
  }

  const handleSyncNow = async () => {
    if (!user) return
    setSyncing(true)
    try {
      const res = await syncWithCloud(user)
      setSyncResult(res)
    } finally {
      setSyncing(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!user) return
    const confirmed = window.confirm(
      'Permanently delete your Google-linked cloud data, workout history, and account? This cannot be undone.'
    )
    if (!confirmed) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteUserAccountAndData(user, reauthenticate)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Account deletion failed. You can retry.')
    } finally {
      setDeleting(false)
    }
  }

  const updateProfile = async (patch: Partial<UserProfile>) => {
    const seq = ++saveSeqRef.current
    setSaveError(null)
    let nextProfile: UserProfile | null = null
    setProfile((prev) => {
      nextProfile = { ...prev, ...patch }
      return nextProfile
    })
    try {
      if (nextProfile) {
        await saveUserProfile(nextProfile)
        if (seq === saveSeqRef.current) {
          setSavedNotice(true)
          setTimeout(() => setSavedNotice(false), 1800)
        }
      }
    } catch {
      if (seq === saveSeqRef.current) {
        setSaveError('Failed to save profile changes locally.')
      }
    }
  }

  const toggleCustomEquipment = (eq: EquipmentType) => {
    const exists = profile.customEquipment.includes(eq)
    const nextList = exists
      ? profile.customEquipment.filter((item) => item !== eq)
      : [...profile.customEquipment, eq]
    updateProfile({ customEquipment: nextList })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile &amp; Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage training preferences, appearance, and PWA status.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-medium">
            <Check className="w-3.5 h-3.5" />
            Saved
          </span>
        )}
      </div>

      {/* Training Profile */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div>
          <h2 className="font-semibold text-base">Training Profile</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Used to recommend splits and filter compatible exercises. Stored locally.
          </p>
        </div>

        {/* Experience */}
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Experience Level
          </label>
          <div className="grid grid-cols-3 gap-2">
            {EXPERIENCE_LEVELS.map((lvl) => (
              <button
                key={lvl}
                onClick={() => updateProfile({ experience: lvl })}
                className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  profile.experience === lvl
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Goal */}
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Primary Goal
          </label>
          <div className="grid grid-cols-3 gap-2">
            {GOALS.map((g) => (
              <button
                key={g}
                onClick={() => updateProfile({ goal: g })}
                className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  profile.goal === g
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Days & Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="days-per-week"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Training Days / Week ({profile.daysPerWeek})
            </label>
            <input
              id="days-per-week"
              type="range"
              min={2}
              max={6}
              value={profile.daysPerWeek}
              onChange={(e) => updateProfile({ daysPerWeek: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>
          <div>
            <label
              htmlFor="workout-duration"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Preferred Duration (minutes)
            </label>
            <select
              id="workout-duration"
              value={profile.durationMinutes}
              onChange={(e) => updateProfile({ durationMinutes: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            >
              <option value={20}>20 min</option>
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
              <option value={75}>75 min</option>
            </select>
          </div>
        </div>

        {/* Equipment Environment */}
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Training Environment
          </label>
          <div className="flex flex-wrap gap-2">
            {ENVIRONMENTS.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => updateProfile({ environment: id })}
                className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  profile.environment === id
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {profile.environment === 'Custom' && (
            <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
              <div>
                <div className="text-xs font-medium mb-2">Select Available Equipment:</div>
                <div className="flex flex-wrap gap-2">
                  {CUSTOM_EQUIPMENT_OPTIONS.map((eq) => {
                    const selected = profile.customEquipment.includes(eq)
                    return (
                      <button
                        key={eq}
                        onClick={() => toggleCustomEquipment(eq)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                          selected
                            ? 'bg-emerald-500 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {eq}
                      </button>
                    )
                  })}
                </div>
              </div>

              {profile.customEquipment.includes('Dumbbell') && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Dumbbell count:</span>
                  {([1, 2] as const).map((count) => (
                    <button
                      key={count}
                      onClick={() => updateProfile({ customDumbbellCount: count })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                        (profile.customDumbbellCount ?? 1) === count
                          ? 'bg-emerald-500 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {count === 1 ? '1 Dumbbell' : '2 Dumbbells'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {saveError && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-2">{saveError}</p>
          )}
        </div>
      </section>

      {/* Theme Selector */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="font-semibold text-base">Appearance</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
          Defaults to your device&apos;s system theme ({resolvedTheme} active).
        </p>
        <div className="grid grid-cols-3 gap-3">
          {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
            const active = theme === id
            return (
              <button
                key={id}
                onClick={() => setTheme(id)}
                className={`flex flex-col items-center justify-center gap-2 py-3 px-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Google Account & Cloud Sync */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-base">Google Account &amp; Cloud Sync</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Optional cloud backup via Firebase Spark. Offline workouts always work without signing in.
            </p>
          </div>
          {user ? (
            <button
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              onClick={signInWithGoogle}
              disabled={!configured || !isOnline}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          )}
        </div>

        {!configured && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Firebase Web config not found in <code>.env.local</code>. Running in local-only mode.
          </p>
        )}

        {authError && (
          <p className="text-xs text-red-600 dark:text-red-400">{authError}</p>
        )}

        {user && (
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              {user.photoURL && (
                <img src={user.photoURL} alt="" className="w-9 h-9 rounded-full" />
              )}
              <div className="text-xs">
                <div className="font-semibold text-sm">{user.displayName ?? 'Google User'}</div>
                <div className="text-slate-500 dark:text-slate-400">{user.email}</div>
              </div>
            </div>

            {ownerMismatch === 'unlinked' && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-2">
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  Existing local workouts/plans found on this device. Link them to {user.email} or start fresh with cloud data?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleLinkLocalData}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white font-semibold cursor-pointer"
                  >
                    Link Local Data
                  </button>
                  <button
                    onClick={handleStartFreshSwitch}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium cursor-pointer"
                  >
                    Start Fresh
                  </button>
                </div>
              </div>
            )}

            {ownerMismatch === 'different_account' && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-red-700 dark:text-red-300">
                  <AlertTriangle className="w-4 h-4" />
                  Different Google Account Detected
                </div>
                <p className="text-slate-700 dark:text-slate-300">
                  Local data on this device belongs to another account. Switching will clear previous local data before syncing {user.email}.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleStartFreshSwitch}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                  >
                    Confirm Switch &amp; Clear
                  </button>
                  <button
                    onClick={signOutUser}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium cursor-pointer"
                  >
                    Cancel (Sign Out)
                  </button>
                </div>
              </div>
            )}

            {!ownerMismatch && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  onClick={handleSyncNow}
                  disabled={syncing || !isOnline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Syncing...' : 'Sync Now'}
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleting || !isOnline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-500/10 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deleting ? 'Deleting...' : 'Delete Account & Data'}
                </button>
              </div>
            )}

            {syncResult && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sync complete: {syncResult.pushed} uploaded, {syncResult.pulled} downloaded
                {syncResult.conflicts > 0 ? `, ${syncResult.conflicts} conflicts` : ''}.
                {syncResult.errors.length > 0 ? ` Errors: ${syncResult.errors[0]}` : ''}
              </p>
            )}

            {deleteError && (
              <p className="text-xs text-red-600 dark:text-red-400">{deleteError}</p>
            )}
          </div>
        )}
      </section>

      {/* PWA & Connectivity Status */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold text-base">PWA &amp; Offline Shell</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Browser Network: {isOnline ? 'Online (unverified)' : 'Offline (App Shell Cached)'}
            </p>
          </div>
        </div>
      </section>

      {/* Attribution */}
      <footer className="text-center text-xs text-slate-500 dark:text-slate-400 pb-2">
        Exercise data by{' '}
        <a
          href="https://repdb.co"
          target="_blank"
          rel="noopener noreferrer"
          className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
        >
          RepDB (repdb.co)
        </a>
      </footer>
    </div>
  )
}
