import { useEffect, useState } from 'react'
import {
  Play,
  Calendar,
  Dumbbell,
  TrendingUp,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Eye,
  RefreshCw,
} from 'lucide-react'
import type { NavTab } from '../components/Layout'
import {
  db,
  discardActiveSession,
  getRecoverableSession,
  getWorkoutHistory,
  getWorkoutPlans,
  seedExercisesIfNeeded,
  startWorkoutSession,
} from '../db/database'
import type {
  ActiveSessionRecord,
  CompletedSessionRecord,
  Exercise,
} from '../types/exercise'
import type { WorkoutDay, WorkoutPlan } from '../types/planner'
import { SessionDetailModal } from '../components/SessionDetailModal'

interface HomePageProps {
  onNavigate: (tab: NavTab) => void
  onStartOrResumeWorkout: (session: ActiveSessionRecord) => void
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getCurrentWeekdayIndex(): number {
  return (new Date().getDay() + 6) % 7
}

export function HomePage({ onNavigate, onStartOrResumeWorkout }: HomePageProps) {
  const [activePlan, setActivePlan] = useState<WorkoutPlan | null>(null)
  const [recoverable, setRecoverable] = useState<ActiveSessionRecord | null>(null)
  const [history, setHistory] = useState<CompletedSessionRecord[]>([])
  const [exercisesMap, setExercisesMap] = useState<Map<string, Exercise>>(new Map())
  const [viewingCompleted, setViewingCompleted] = useState<CompletedSessionRecord | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadDashboard = async () => {
    setError(null)
    try {
      await seedExercisesIfNeeded()
      const [plans, rec, allExercises, loadedHistory] = await Promise.all([
        getWorkoutPlans(),
        getRecoverableSession(),
        db.exercises.toArray(),
        getWorkoutHistory(),
      ])
      const active = plans.find((p) => p.isActive) ?? plans[0] ?? null
      setActivePlan(active)
      setRecoverable(rec ?? null)
      setExercisesMap(new Map(allExercises.map((e) => [e.id, e])))
      setHistory(loadedHistory)
    } catch {
      setError('Failed to load local dashboard data.')
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const handleStartDay = async (day: WorkoutDay) => {
    if (!activePlan) return
    if (recoverable) {
      setError('You have an unfinished workout. Please Resume or Discard it before starting a new one.')
      return
    }
    if (day.exercises.length === 0) {
      setError(`"${day.name}" has no exercises. Add at least one exercise in Plans first.`)
      return
    }
    try {
      const session = await startWorkoutSession(activePlan, day, exercisesMap)
      onStartOrResumeWorkout(session)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start workout.')
    }
  }

  const handleDiscardRecoverable = async () => {
    if (!recoverable) return
    const confirmed = window.confirm(
      `Discard unfinished "${recoverable.name}" workout? Completed history and your plan will not be affected.`
    )
    if (!confirmed) return
    await discardActiveSession(recoverable.id)
    setRecoverable(null)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Your personal training hub — ready offline or online.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 font-medium">
          {error}
        </div>
      )}

      {/* Recoverable Unfinished Workout Banner */}
      {recoverable && (
        <section className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-semibold uppercase tracking-wide">
              Unfinished Workout
            </span>
            <h2 className="font-bold text-base mt-1">{recoverable.name}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Paused or interrupted — your sets are saved locally.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onStartOrResumeWorkout(recoverable)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resume
            </button>
            <button
              onClick={handleDiscardRecoverable}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Discard
            </button>
          </div>
        </section>
      )}

      {/* Active Plan / Start Workout */}
      <section className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-6 shadow-sm space-y-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-medium mb-2">
            {activePlan ? 'Active Plan' : "Today's Session"}
          </span>
          <h2 className="text-xl font-bold">
            {activePlan ? activePlan.name : 'No Active Plan Yet'}
          </h2>
          <p className="text-sm text-emerald-50/90 mt-1">
            {activePlan
              ? `${activePlan.splitType} · Select a training day below to start, view summary, or repeat.`
              : 'Create a workout plan in Plans to start logging offline workouts.'}
          </p>
        </div>

        {activePlan ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activePlan.days.map((day) => {
              const latestCompleted = history.find(
                (h) => h.planId === activePlan.id && h.dayName === day.name
              )

              if (latestCompleted) {
                return (
                  <div
                    key={day.id}
                    className="p-3.5 rounded-xl bg-white/15 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{day.name}</div>
                        <div className="text-xs text-emerald-50/80">
                          {day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/25 text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setViewingCompleted(latestCompleted)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-medium cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Summary
                      </button>
                      <button
                        onClick={() => handleStartDay(day)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-semibold cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Repeat
                      </button>
                    </div>
                  </div>
                )
              }

              return (
                <button
                  key={day.id}
                  onClick={() => handleStartDay(day)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white/15 hover:bg-white/25 transition-colors text-left cursor-pointer"
                >
                  <div>
                    <div className="font-semibold text-sm">{day.name}</div>
                    <div className="text-xs text-emerald-50/80">
                      {day.exercises.length} {day.exercises.length === 1 ? 'exercise' : 'exercises'}
                    </div>
                  </div>
                  <Play className="w-4 h-4 fill-current shrink-0" />
                </button>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('plans')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-700 font-semibold text-sm hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Create a Plan
            </button>
            <button
              onClick={() => onNavigate('exercises')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 text-white font-medium text-sm hover:bg-white/25 transition-colors cursor-pointer"
            >
              Browse Exercises
            </button>
          </div>
        )}
      </section>

      {/* Weekly Schedule Strip */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-500" />
            <h3 className="font-semibold text-sm">Weekly Schedule</h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Preview</span>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {WEEK_DAYS.map((day, idx) => {
            const isToday = idx === getCurrentWeekdayIndex()
            return (
              <div
                key={day}
                aria-current={isToday ? 'date' : undefined}
                className={`flex flex-col items-center py-2.5 rounded-xl border text-xs font-medium ${
                  isToday
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <span>{day}</span>
                <span
                  className={`mt-1 w-1.5 h-1.5 rounded-full bg-current ${
                    isToday ? 'opacity-100' : 'opacity-40'
                  }`}
                />
              </div>
            )
          })}
        </div>
      </section>

      {/* Quick Access Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          onClick={() => onNavigate('exercises')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-emerald-500/50 transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
            <Dumbbell className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-base">Exercise Library</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Bodyweight, single-dumbbell, and full gym movements with form cues.
          </p>
        </button>

        <button
          onClick={() => onNavigate('progress')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-emerald-500/50 transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3">
            <TrendingUp className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-base">Progress &amp; Recovery</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Track completed sessions, personal records, and weekly muscle volume.
          </p>
        </button>
      </section>

      {viewingCompleted && (
        <SessionDetailModal
          session={viewingCompleted}
          onClose={() => setViewingCompleted(null)}
        />
      )}
    </div>
  )
}
