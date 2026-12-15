import { useEffect, useMemo, useState } from 'react'
import { Calendar, Award, Activity, ChevronRight, Info } from 'lucide-react'
import { db, getWorkoutHistory } from '../db/database'
import type { CompletedSessionRecord, Exercise } from '../types/exercise'
import {
  getConsistencySummary,
  getExerciseProgressAndPRs,
  getPerformedExercises,
  getRecentMuscleActivity,
} from '../utils/progress'
import { SessionDetailModal } from '../components/SessionDetailModal'

type ProgressTab = 'history' | 'prs' | 'muscles'

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '—'
  const mins = Math.max(1, Math.round(seconds / 60))
  return `${mins} min`
}

export function ProgressPage() {
  const [history, setHistory] = useState<CompletedSessionRecord[]>([])
  const [exercisesMap, setExercisesMap] = useState<Map<string, Exercise>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<ProgressTab>('history')
  const [selectedSession, setSelectedSession] = useState<CompletedSessionRecord | null>(null)
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('')

  const loadProgress = async () => {
    setLoading(true)
    setError(null)
    try {
      const [loadedHistory, allExercises] = await Promise.all([
        getWorkoutHistory(),
        db.exercises.toArray(),
      ])
      setHistory(loadedHistory)
      setExercisesMap(new Map(allExercises.map((e) => [e.id, e])))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workout history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProgress()
  }, [])

  const consistency = useMemo(() => getConsistencySummary(history), [history])
  const performedExercises = useMemo(() => getPerformedExercises(history), [history])
  const muscleActivity = useMemo(
    () => getRecentMuscleActivity(history, exercisesMap),
    [history, exercisesMap]
  )

  const activeExerciseId =
    selectedExerciseId && performedExercises.some((e) => e.exerciseId === selectedExerciseId)
      ? selectedExerciseId
      : (performedExercises[0]?.exerciseId ?? '')

  const exerciseProgress = useMemo(() => {
    if (!activeExerciseId) return null
    return getExerciseProgressAndPRs(history, activeExerciseId)
  }, [history, activeExerciseId])

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Progress &amp; History</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Offline workout history, personal records (kg), and recent muscle activity.
        </p>
      </div>

      {/* Consistency Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total</div>
          <div className="text-xl font-bold mt-0.5">{consistency.total}</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Last 7 Days</div>
          <div className="text-xl font-bold mt-0.5">{consistency.last7Days}</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Last 30 Days</div>
          <div className="text-xl font-bold mt-0.5">{consistency.last30Days}</div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'history'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          History
        </button>
        <button
          onClick={() => setActiveTab('prs')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'prs'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          PRs
        </button>
        <button
          onClick={() => setActiveTab('muscles')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'muscles'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Muscles
        </button>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
          Loading workout history...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-6 text-center space-y-3">
          <p className="text-sm text-red-700 dark:text-red-300 font-medium">{error}</p>
          <button
            onClick={loadProgress}
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : history.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No completed workouts yet. Finish a workout from the Dashboard to see your history and PRs.
        </div>
      ) : (
        <>
          {activeTab === 'history' && (
            <div className="space-y-2.5">
              {history.map((session) => {
                const workingSetsCount = session.exercises.reduce(
                  (sum, ex) => sum + ex.sets.filter((s) => s.isCompleted && !s.isWarmup).length,
                  0
                )
                const dateStr = new Date(session.completedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })

                return (
                  <button
                    key={session.id}
                    onClick={() => setSelectedSession(session)}
                    className="w-full text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-emerald-500/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-base">{session.dayName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {dateStr}
                        {session.planName ? ` · ${session.planName}` : ''} ·{' '}
                        {formatDuration(session.durationSeconds)} · {workingSetsCount} working sets
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )
              })}
            </div>
          )}

          {activeTab === 'prs' && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="pr-exercise-select"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
                >
                  Select Performed Exercise
                </label>
                <select
                  id="pr-exercise-select"
                  value={activeExerciseId}
                  onChange={(e) => setSelectedExerciseId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-medium"
                >
                  {performedExercises.map((ex) => (
                    <option key={ex.exerciseId} value={ex.exerciseId}>
                      {ex.exerciseName} ({ex.sessionCount} {ex.sessionCount === 1 ? 'session' : 'sessions'})
                    </option>
                  ))}
                </select>
              </div>

              {exerciseProgress && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {exerciseProgress.prs.classification === 'weighted' && (
                      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                        <div className="text-xs text-slate-500 dark:text-slate-400">Highest Weight</div>
                        <div className="text-lg font-bold mt-0.5">
                          {exerciseProgress.prs.maxWeight !== null
                            ? `${exerciseProgress.prs.maxWeight} kg`
                            : '—'}
                        </div>
                      </div>
                    )}
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Highest Reps</div>
                      <div className="text-lg font-bold mt-0.5">
                        {exerciseProgress.prs.maxReps
                          ? `${exerciseProgress.prs.maxReps.reps} reps${
                              exerciseProgress.prs.maxReps.weight > 0
                                ? ` @ ${exerciseProgress.prs.maxReps.weight} kg`
                                : ''
                            }`
                          : '—'}
                      </div>
                    </div>
                    {exerciseProgress.prs.classification === 'weighted' && (
                      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                        <div className="text-xs text-slate-500 dark:text-slate-400">Best Set Volume</div>
                        <div className="text-lg font-bold mt-0.5">
                          {exerciseProgress.prs.bestSetVolume
                            ? `${exerciseProgress.prs.bestSetVolume.volume} kg`
                            : '—'}
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Note: Dumbbell weights represent the weight of one dumbbell (e.g., two 10 kg dumbbells = 10 kg).
                  </p>

                  <div className="space-y-2">
                    {exerciseProgress.sessions.map((entry) => (
                      <div
                        key={entry.sessionId}
                        className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>{entry.dayName}</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {new Date(entry.completedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {entry.workingSets.map((s) => (
                            <span
                              key={s.setNumber}
                              className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 font-mono"
                            >
                              {s.weight > 0 ? `${s.weight} ${entry.weightUnit} × ` : ''}
                              {s.reps}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'muscles' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/20 flex gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <span>
                  Informational training history based on your logged working sets — not a medical or physiological recovery measurement.
                </span>
              </div>

              {muscleActivity.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
                  No muscle activity recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {muscleActivity.map((item) => (
                    <div
                      key={item.muscle}
                      className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-sm capitalize">
                          {item.muscle.replace(/_/g, ' ')}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Last trained: {new Date(item.lastTrainedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-semibold">
                          {item.sessionsLast7Days} {item.sessionsLast7Days === 1 ? 'session' : 'sessions'} (7d)
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.primarySessions7d} primary · {item.secondarySessions7d} secondary
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {selectedSession && (
        <SessionDetailModal
          session={selectedSession}
          onClose={() => setSelectedSession(null)}
        />
      )}
    </div>
  )
}
