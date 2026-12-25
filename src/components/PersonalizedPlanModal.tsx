import { useMemo, useState } from 'react'
import {
  X,
  CheckCircle2,
  Clock,
  ArrowUp,
  ArrowDown,
  Trash2,
  RefreshCw,
  Save,
  Sparkles,
} from 'lucide-react'
import type { CompletedSessionRecord, Exercise } from '../types/exercise'
import type { UserProfile, WorkoutPlan } from '../types/planner'
import {
  analyzeAndGeneratePlan,
  estimateDayDurationMinutes,
  type GeneratedPlanResult,
} from '../utils/planGenerator'
import { saveWorkoutPlan, setActiveWorkoutPlan } from '../db/database'

interface PersonalizedPlanModalProps {
  profile: UserProfile
  exercises: Exercise[]
  history: CompletedSessionRecord[]
  hasExistingActivePlan: boolean
  onClose: () => void
  onSaved: () => void
}

export function PersonalizedPlanModal({
  profile,
  exercises,
  history,
  hasExistingActivePlan,
  onClose,
  onSaved,
}: PersonalizedPlanModalProps) {
  const [result, setResult] = useState<GeneratedPlanResult>(() =>
    analyzeAndGeneratePlan(profile, exercises, history)
  )
  const [draftPlan, setDraftPlan] = useState<WorkoutPlan>(result.plan)
  const [saving, setSaving] = useState(false)

  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  )

  const handleRegenerate = () => {
    const next = analyzeAndGeneratePlan(profile, exercises, history)
    setResult(next)
    setDraftPlan(next.plan)
  }

  const moveExercise = (dayId: string, index: number, dir: -1 | 1) => {
    setDraftPlan((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.id !== dayId) return d
        const next = [...d.exercises]
        const target = index + dir
        if (target < 0 || target >= next.length) return d
        const [item] = next.splice(index, 1)
        next.splice(target, 0, item)
        return { ...d, exercises: next }
      }),
    }))
  }

  const removeExercise = (dayId: string, plannedId: string) => {
    setDraftPlan((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id === dayId
          ? { ...d, exercises: d.exercises.filter((ex) => ex.id !== plannedId) }
          : d
      ),
    }))
  }

  const updateExercise = (
    dayId: string,
    plannedId: string,
    patch: { targetSets?: number; targetReps?: string; restSeconds?: number }
  ) => {
    setDraftPlan((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id === dayId
          ? {
              ...d,
              exercises: d.exercises.map((ex) =>
                ex.id === plannedId ? { ...ex, ...patch } : ex
              ),
            }
          : d
      ),
    }))
  }

  const handleSave = async (activate: boolean) => {
    setSaving(true)
    try {
      let shouldActivate = activate
      if (activate && hasExistingActivePlan) {
        shouldActivate = window.confirm(
          'You already have an active workout plan. Switch your active plan to this new plan? Your existing plan and history will be preserved.'
        )
      }
      const saved = await saveWorkoutPlan({
        ...draftPlan,
        id: crypto.randomUUID(),
        isActive: shouldActivate,
        updatedAt: new Date().toISOString(),
      })
      if (shouldActivate) {
        await setActiveWorkoutPlan(saved.id)
      }
      onSaved()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalized-plan-title"
    >
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-2xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xl">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-3.5 h-3.5" />
              Local Offline Analysis
            </div>
            <h2 id="personalized-plan-title" className="text-xl font-bold mt-0.5">
              Proposed Personalized Plan
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close personalized plan modal"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          {/* Real Analysis Stages */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Analysis Summary
            </div>
            {result.stages.map((s) => (
              <div key={s.id} className="flex items-start gap-2 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{s.label}: </span>
                  <span className="text-slate-600 dark:text-slate-300">{s.detail}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Rationale */}
          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {result.rationale.map((line, i) => (
              <p key={i}>• {line}</p>
            ))}
          </div>

          {/* Editable Plan Name */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Plan Name
            </label>
            <input
              type="text"
              value={draftPlan.name}
              onChange={(e) => setDraftPlan({ ...draftPlan, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
            />
          </div>

          {/* Days Preview & Customization */}
          <div className="space-y-3">
            {draftPlan.days.map((day) => {
              const estMin = estimateDayDurationMinutes(day)
              return (
                <div
                  key={day.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm">{day.name}</div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="w-3.5 h-3.5" />~{estMin} min
                    </span>
                  </div>

                  {day.exercises.length === 0 ? (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      No matching exercises available for this equipment setup.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {day.exercises.map((item, idx) => {
                        const ex = exerciseMap.get(item.exerciseId)
                        return (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-xs truncate">
                                {ex ? ex.name : item.exerciseId}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => moveExercise(day.id, idx, -1)}
                                  disabled={idx === 0}
                                  aria-label="Move up"
                                  className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => moveExercise(day.id, idx, 1)}
                                  disabled={idx === day.exercises.length - 1}
                                  aria-label="Move down"
                                  className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => removeExercise(day.id, item.id)}
                                  aria-label="Remove exercise"
                                  className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-[11px]">
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={item.targetSets}
                                onChange={(e) =>
                                  updateExercise(day.id, item.id, {
                                    targetSets: Number(e.target.value) || 1,
                                  })
                                }
                                aria-label="Sets"
                                className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                value={item.targetReps}
                                onChange={(e) =>
                                  updateExercise(day.id, item.id, { targetReps: e.target.value })
                                }
                                aria-label="Reps"
                                className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                              />
                              <input
                                type="number"
                                step={15}
                                min={0}
                                max={300}
                                value={item.restSeconds}
                                onChange={(e) =>
                                  updateExercise(day.id, item.id, {
                                    restSeconds: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                aria-label="Rest seconds"
                                className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/80">
          <button
            onClick={handleRegenerate}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Regenerate
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSave(false)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save as Draft
            </button>
            <button
              onClick={() => handleSave(true)}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Apply Plan'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
