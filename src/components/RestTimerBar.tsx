import { useEffect, useState } from 'react'
import { Timer, Play, Pause, SkipForward, Plus, Minus } from 'lucide-react'
import type { RestTimerState } from '../types/exercise'
import { adjustRestTimer, computeRemainingSeconds } from '../utils/workoutTimer'

interface RestTimerBarProps {
  timer: RestTimerState
  disabled?: boolean
  onTimerChange: (next: RestTimerState) => void
  onTimerComplete?: () => void
}

function formatSeconds(total: number): string {
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function RestTimerBar({
  timer,
  disabled = false,
  onTimerChange,
  onTimerComplete,
}: RestTimerBarProps) {
  const [displaySeconds, setDisplaySeconds] = useState<number>(() =>
    computeRemainingSeconds(timer)
  )

  useEffect(() => {
    setDisplaySeconds(computeRemainingSeconds(timer))
    if (timer.status !== 'running' || !timer.endTimestamp) return

    const tick = () => {
      const rem = computeRemainingSeconds(timer)
      setDisplaySeconds(rem)
      if (rem <= 0) {
        onTimerChange({
          status: 'idle',
          defaultSeconds: timer.defaultSeconds,
          remainingSeconds: 0,
        })
        onTimerComplete?.()
      }
    }

    const intervalId = window.setInterval(tick, 1000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [timer, onTimerChange, onTimerComplete])

  const handleStart = () => {
    onTimerChange({
      status: 'running',
      defaultSeconds: timer.defaultSeconds,
      remainingSeconds: timer.defaultSeconds,
      endTimestamp: Date.now() + timer.defaultSeconds * 1000,
    })
  }

  const handlePause = () => {
    onTimerChange({
      status: 'paused',
      defaultSeconds: timer.defaultSeconds,
      remainingSeconds: computeRemainingSeconds(timer),
    })
  }

  const handleResume = () => {
    if (timer.remainingSeconds <= 0) {
      onTimerChange({
        status: 'idle',
        defaultSeconds: timer.defaultSeconds,
        remainingSeconds: 0,
      })
      return
    }
    onTimerChange({
      status: 'running',
      defaultSeconds: timer.defaultSeconds,
      remainingSeconds: timer.remainingSeconds,
      endTimestamp: Date.now() + timer.remainingSeconds * 1000,
    })
  }

  const handleSkip = () => {
    onTimerChange({
      status: 'idle',
      defaultSeconds: timer.defaultSeconds,
      remainingSeconds: 0,
    })
  }

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <Timer className="w-5 h-5" />
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            Rest Timer ({formatSeconds(timer.defaultSeconds)})
          </div>
          <div className="font-mono font-bold text-lg leading-tight">
            {timer.status === 'idle'
              ? formatSeconds(timer.defaultSeconds)
              : formatSeconds(displaySeconds)}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onTimerChange(adjustRestTimer(timer, -15))}
          disabled={disabled}
          aria-label="Subtract 15 seconds"
          className="inline-flex items-center gap-0.5 px-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium disabled:opacity-50 cursor-pointer"
        >
          <Minus className="w-3 h-3" />
          15s
        </button>
        <button
          onClick={() => onTimerChange(adjustRestTimer(timer, 15))}
          disabled={disabled}
          aria-label="Add 15 seconds"
          className="inline-flex items-center gap-0.5 px-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          15s
        </button>

        {timer.status === 'idle' && (
          <button
            onClick={handleStart}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Start
          </button>
        )}
        {timer.status === 'running' && (
          <button
            onClick={handlePause}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
            Pause
          </button>
        )}
        {timer.status === 'paused' && (
          <button
            onClick={handleResume}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Resume
          </button>
        )}
        {timer.status !== 'idle' && (
          <button
            onClick={handleSkip}
            disabled={disabled}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium disabled:opacity-50 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            Skip
          </button>
        )}
      </div>
    </div>
  )
}
