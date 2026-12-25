import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  Flag,
  AlertTriangle,
  Info,
  CheckCircle2,
  Trash2,
} from 'lucide-react'
import {
  completeWorkoutSession,
  db,
  discardActiveSession,
  saveActiveSession,
} from '../db/database'
import type {
  ActiveSessionRecord,
  CompletedSessionRecord,
  Exercise,
  RestTimerState,
} from '../types/exercise'
import { RestTimerBar } from './RestTimerBar'
import { ExercisePoseViewer } from './ExercisePoseViewer'
import { SerialSaveQueue, type QueueSaveStatus } from '../utils/saveQueue'

interface WorkoutExecutionViewProps {
  initialSession: ActiveSessionRecord
  onExit: () => void
}

export function WorkoutExecutionView({ initialSession, onExit }: WorkoutExecutionViewProps) {
  const [session, setSession] = useState<ActiveSessionRecord>(initialSession)
  const [exerciseDetails, setExerciseDetails] = useState<Record<string, Exercise>>({})
  const [showInstructions, setShowInstructions] = useState(false)
  const [saveStatus, setSaveStatus] = useState<QueueSaveStatus>('saved')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [completedSummary, setCompletedSummary] = useState<CompletedSessionRecord | null>(null)
  const [isCompleting, setIsCompleting] = useState(false)

  const latestSessionRef = useRef<ActiveSessionRecord>(initialSession)
  const isCompletingRef = useRef(false)
  const saveQueueRef = useRef<SerialSaveQueue<ActiveSessionRecord> | null>(null)

  if (!saveQueueRef.current) {
    saveQueueRef.current = new SerialSaveQueue<ActiveSessionRecord>(
      async (snapshot) => {
        await saveActiveSession(snapshot)
      },
      (state) => {
        setSaveStatus(state.status)
        setSaveError(state.error)
      }
    )
  }

  useEffect(() => {
    db.exercises
      .toArray()
      .then((all) => {
        const map: Record<string, Exercise> = {}
        for (const ex of all) map[ex.id] = ex
        setExerciseDetails(map)
      })
      .catch(() => {})
  }, [])

  // Request Screen Wake Lock during active workout (graceful fallback if unsupported)
  useEffect(() => {
    let lock: { release?: () => Promise<void> } | null = null
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> }
    }
    if (nav.wakeLock?.request) {
      nav.wakeLock
        .request('screen')
        .then((wl) => {
          lock = wl
        })
        .catch(() => {})
    }
    return () => {
      lock?.release?.().catch(() => {})
    }
  }, [])

  const enqueueSave = useCallback((nextSession: ActiveSessionRecord) => {
    if (isCompletingRef.current) return
    latestSessionRef.current = nextSession
    setSession(nextSession)
    saveQueueRef.current?.enqueue(nextSession)
  }, [])

  const retrySave = () => {
    if (isCompletingRef.current) return
    saveQueueRef.current?.enqueue(latestSessionRef.current)
  }

  const currentIdx = session.currentExerciseIndex ?? 0
  const currentExercise = session.exercises[currentIdx]
  const detail = currentExercise ? exerciseDetails[currentExercise.exerciseId] : undefined
  const isBodyweight =
    currentExercise?.requiredEquipment?.every((eq) => eq === 'None') ?? false

  const updateSet = (
    setIndex: number,
    patch: { reps?: number; weight?: number; isCompleted?: boolean }
  ) => {
    const current = latestSessionRef.current
    const idx = current.currentExerciseIndex ?? 0
    const nextExercises = current.exercises.map((ex, eIdx) => {
      if (eIdx !== idx) return ex
      return {
        ...ex,
        sets: ex.sets.map((s, sIdx) => (sIdx === setIndex ? { ...s, ...patch } : s)),
      }
    })
    let nextTimer = current.restTimer
    // Auto-start rest timer when a set is marked complete
    if (patch.isCompleted === true) {
      const restSec = current.exercises[idx]?.restSeconds ?? 90
      nextTimer = {
        status: 'running',
        defaultSeconds: restSec,
        remainingSeconds: restSec,
        endTimestamp: Date.now() + restSec * 1000,
      }
    }
    enqueueSave({ ...current, exercises: nextExercises, restTimer: nextTimer })
  }

  const handleQuitAndDiscard = async () => {
    if (isCompletingRef.current) return
    const confirmed = window.confirm(
      'Discard this unfinished workout? Completed workout history and your plan will not be affected.'
    )
    if (!confirmed) return
    await discardActiveSession(latestSessionRef.current.id)
    onExit()
  }

  const handleRestComplete = useCallback(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([200, 100, 200])
    }
  }, [])

  const handleNavigateExercise = (nextIdx: number) => {
    const current = latestSessionRef.current
    if (nextIdx < 0 || nextIdx >= current.exercises.length) return
    const nextEx = current.exercises[nextIdx]
    const defaultRest = nextEx.restSeconds ?? 90
    const nextTimer: RestTimerState =
      current.restTimer?.status === 'running'
        ? current.restTimer
        : { status: 'idle', defaultSeconds: defaultRest, remainingSeconds: 0 }

    setShowInstructions(false)
    enqueueSave({
      ...current,
      currentExerciseIndex: nextIdx,
      restTimer: nextTimer,
    })
  }

  const handleTimerChange = useCallback(
    (nextTimer: RestTimerState) => {
      enqueueSave({ ...latestSessionRef.current, restTimer: nextTimer })
    },
    [enqueueSave]
  )

  const handlePauseAndExit = async () => {
    if (isCompletingRef.current) return
    enqueueSave({ ...latestSessionRef.current, status: 'paused' })
    const ok = await saveQueueRef.current?.waitForLatest()
    if (ok) {
      onExit()
    }
  }

  const handleFinishWorkout = async () => {
    if (isCompletingRef.current) return
    const totalCompletedSets = latestSessionRef.current.exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => s.isCompleted).length,
      0
    )

    if (totalCompletedSets === 0) {
      const confirmed = window.confirm(
        'No sets have been marked as completed. Finish workout anyway?'
      )
      if (!confirmed) return
    }

    isCompletingRef.current = true
    setIsCompleting(true)
    const allSaved = await saveQueueRef.current?.waitForLatest()
    if (!allSaved) {
      isCompletingRef.current = false
      setIsCompleting(false)
      setSaveError('Cannot complete workout until pending local saves succeed. Tap Retry.')
      return
    }

    try {
      const summary = await completeWorkoutSession(latestSessionRef.current.id)
      setCompletedSummary(summary)
    } catch (err) {
      isCompletingRef.current = false
      setIsCompleting(false)
      setSaveError(
        err instanceof Error ? err.message : 'Failed to complete workout. Your active session is still preserved.'
      )
    }
  }

  if (completedSummary) {
    const totalSets = completedSummary.exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => s.isCompleted).length,
      0
    )
    const mins = Math.max(1, Math.round(completedSummary.durationSeconds / 60))

    return (
      <div className="max-w-lg mx-auto py-8 space-y-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Workout Complete!</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {completedSummary.dayName}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">Duration</div>
              <div className="font-bold text-base mt-0.5">{mins} min</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">Exercises</div>
              <div className="font-bold text-base mt-0.5">{completedSummary.exercises.length}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">Sets Done</div>
              <div className="font-bold text-base mt-0.5">{totalSets}</div>
            </div>
          </div>

          <button
            onClick={onExit}
            className="w-full py-3 rounded-xl bg-emerald-500 text-white font-semibold text-sm hover:bg-emerald-600 cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  if (!currentExercise) {
    return (
      <div className="p-6 text-center space-y-3">
        <p className="text-sm text-slate-500">No exercises found in this session.</p>
        <button onClick={onExit} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-sm">
          Back
        </button>
      </div>
    )
  }

  const defaultTimer: RestTimerState = session.restTimer ?? {
    status: 'idle',
    defaultSeconds: currentExercise.restSeconds ?? 90,
    remainingSeconds: 0,
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {session.name} · Exercise {currentIdx + 1} of {session.exercises.length}
          </div>
          <div className="text-[11px] mt-0.5">
            {saveStatus === 'saving' && (
              <span className="text-slate-400">Saving locally...</span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-emerald-600 dark:text-emerald-400">Saved locally</span>
            )}
            {saveStatus === 'error' && (
              <span className="text-red-600 dark:text-red-400 font-medium">Save failed</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleQuitAndDiscard}
            disabled={isCompleting}
            aria-label="Quit and discard workout"
            className="inline-flex items-center justify-center p-1.5 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={handlePauseAndExit}
            disabled={isCompleting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium disabled:opacity-50 cursor-pointer"
          >
            <PauseCircle className="w-4 h-4" />
            Pause
          </button>
          <button
            onClick={handleFinishWorkout}
            disabled={isCompleting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            {isCompleting ? 'Finishing...' : 'Finish'}
          </button>
        </div>
      </div>

      {saveError && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{saveError}</span>
          </div>
          <button
            onClick={retrySave}
            className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Overall Session Progress Bar */}
      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all"
          style={{
            width: `${Math.round(((currentIdx + 1) / Math.max(1, session.exercises.length)) * 100)}%`,
          }}
        />
      </div>

      {/* Current Exercise Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        {detail && <ExercisePoseViewer exercise={detail} />}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold leading-snug">
              {currentExercise.exerciseName ?? currentExercise.exerciseId}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Target: {currentExercise.targetSets ?? currentExercise.sets.length} sets ×{' '}
              {currentExercise.targetReps ?? '10'} reps ·{' '}
              {(currentExercise.requiredEquipment ?? ['None']).join(', ')}
            </p>
          </div>
          {detail && (
            <button
              onClick={() => setShowInstructions((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium shrink-0 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-emerald-500" />
              {showInstructions ? 'Hide Guide' : 'Guide'}
            </button>
          )}
        </div>

        {showInstructions && detail && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs text-slate-600 dark:text-slate-300">
            {detail.illustrationPath && (
              <img
                src={detail.illustrationPath}
                alt={detail.name}
                className="w-full rounded-xl bg-slate-950 border border-slate-800"
              />
            )}
            <ol className="list-decimal list-inside space-y-1">
              {detail.executionSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Sets Table */}
        <div className="space-y-2 pt-2">
          <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
            <div className="col-span-2">Set</div>
            <div className="col-span-4">{isBodyweight ? 'Weight (opt)' : 'Weight'}</div>
            <div className="col-span-4">Reps</div>
            <div className="col-span-2 text-right">Done</div>
          </div>

          {currentExercise.sets.map((set, sIdx) => (
            <div
              key={set.setNumber}
              className={`grid grid-cols-12 gap-2 items-center p-2 rounded-xl border ${
                set.isCompleted
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="col-span-2 font-semibold text-sm pl-1">{set.setNumber}</div>
              <div className="col-span-4">
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  disabled={isCompleting}
                  value={set.weight}
                  placeholder={isBodyweight ? 'BW' : '0'}
                  onChange={(e) =>
                    updateSet(sIdx, { weight: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm disabled:opacity-50"
                />
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  min={0}
                  disabled={isCompleting}
                  value={set.reps}
                  onChange={(e) =>
                    updateSet(sIdx, { reps: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm disabled:opacity-50"
                />
              </div>
              <div className="col-span-2 flex justify-end">
                <button
                  onClick={() => updateSet(sIdx, { isCompleted: !set.isCompleted })}
                  disabled={isCompleting}
                  aria-label={`Mark set ${set.setNumber} complete`}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer ${
                    set.isCompleted
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Rest Timer */}
      <RestTimerBar
        timer={defaultTimer}
        disabled={isCompleting}
        onTimerChange={handleTimerChange}
        onTimerComplete={handleRestComplete}
      />

      {/* Next Exercise Preview */}
      {currentIdx < session.exercises.length - 1 && (
        <div className="rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">Up next:</span>
          <span className="font-semibold">
            {session.exercises[currentIdx + 1].exerciseName ??
              session.exercises[currentIdx + 1].exerciseId}
          </span>
        </div>
      )}

      {/* Exercise Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => handleNavigateExercise(currentIdx - 1)}
          disabled={isCompleting || currentIdx === 0}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-medium disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>
        <button
          onClick={() => handleNavigateExercise(currentIdx + 1)}
          disabled={isCompleting || currentIdx >= session.exercises.length - 1}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-medium disabled:opacity-40 cursor-pointer"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
