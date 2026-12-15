import { X } from 'lucide-react'
import type { CompletedSessionRecord } from '../types/exercise'

interface SessionDetailModalProps {
  session: CompletedSessionRecord
  onClose: () => void
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '—'
  const mins = Math.max(1, Math.round(seconds / 60))
  return `${mins} min`
}

export function SessionDetailModal({ session, onClose }: SessionDetailModalProps) {
  const unit = session.weightUnit ?? 'kg'
  const dateLabel = new Date(session.completedAt).toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-detail-title"
    >
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-xl max-h-[90vh] rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xl">
        <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 id="session-detail-title" className="text-lg font-bold">
              {session.dayName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {session.planName ? `${session.planName} · ` : ''}
              {dateLabel} · {formatDuration(session.durationSeconds)}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close session details"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm">
          {session.exercises.map((ex, idx) => (
            <div
              key={`${ex.exerciseId}-${idx}`}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
            >
              <div>
                <div className="font-semibold">{ex.exerciseName}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {ex.requiredEquipment && ex.requiredEquipment.length > 0
                    ? ex.requiredEquipment.join(', ')
                    : 'Equipment information unavailable'}
                </div>
              </div>

              <div className="space-y-1">
                {ex.sets.map((s) => (
                  <div
                    key={s.setNumber}
                    className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg ${
                      s.isCompleted
                        ? 'bg-slate-50 dark:bg-slate-800/50'
                        : 'opacity-50 bg-slate-50 dark:bg-slate-800/20'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Set {s.setNumber}</span>
                      {s.isWarmup && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-medium">
                          Warm-up
                        </span>
                      )}
                      {!s.isCompleted && (
                        <span className="text-[10px] text-slate-400">(Skipped)</span>
                      )}
                    </div>
                    <div className="font-mono">
                      {s.weight > 0 ? `${s.weight} ${unit} × ` : ''}
                      {s.reps} reps
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
