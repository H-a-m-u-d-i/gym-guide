import { useEffect, useState } from 'react'
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Edit3,
  ArrowLeft,
  Sparkles,
} from 'lucide-react'
import {
  db,
  DEFAULT_USER_PROFILE,
  deleteWorkoutPlan,
  getUserProfile,
  getWorkoutHistory,
  getWorkoutPlans,
  saveWorkoutPlan,
  seedExercisesIfNeeded,
  setActiveWorkoutPlan,
} from '../db/database'
import type { CompletedSessionRecord, Exercise } from '../types/exercise'
import type { SplitType, UserProfile, WorkoutPlan } from '../types/planner'
import {
  createDefaultDaysForSplit,
  getSplitRecommendation,
  validateWorkoutPlan,
} from '../utils/planner'
import { ExercisePickerModal } from '../components/ExercisePickerModal'
import { PersonalizedPlanCard } from '../components/PersonalizedPlanCard'
import { PersonalizedPlanModal } from '../components/PersonalizedPlanModal'

const SPLIT_TYPES: SplitType[] = ['Full Body', 'Upper / Lower', 'Push / Pull / Legs', 'Custom']

export function PlansPage() {
  const [plans, setPlans] = useState<WorkoutPlan[]>([])
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [history, setHistory] = useState<CompletedSessionRecord[]>([])
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE)
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null)
  const [pickerDayId, setPickerDayId] = useState<string | null>(null)
  const [showPersonalizedModal, setShowPersonalizedModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      await seedExercisesIfNeeded()
      const [loadedPlans, loadedExercises, loadedProfile, loadedHistory] = await Promise.all([
        getWorkoutPlans(),
        db.exercises.toArray(),
        getUserProfile(),
        getWorkoutHistory(),
      ])
      setPlans(loadedPlans)
      setExercises(loadedExercises)
      setProfile(loadedProfile)
      setHistory(loadedHistory)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workout plans.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const recommendation = getSplitRecommendation(profile)
  const exerciseMap = new Map(exercises.map((e) => [e.id, e]))

  const startNewPlan = () => {
    const newPlan: WorkoutPlan = {
      id: crypto.randomUUID(),
      name: `${recommendation.splitType} (${profile.daysPerWeek} Days)`,
      splitType: recommendation.splitType,
      days: createDefaultDaysForSplit(recommendation.splitType, profile.daysPerWeek),
      isActive: plans.length === 0,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    }
    setEditingPlan(newPlan)
  }

  const handleSavePlan = async () => {
    if (!editingPlan) return
    const errMsg = validateWorkoutPlan(editingPlan)
    if (errMsg) {
      setValidationError(errMsg)
      return
    }
    setValidationError(null)
    try {
      const saved = await saveWorkoutPlan({
        ...editingPlan,
        revision: editingPlan.revision + 1,
      })
      setEditingPlan(null)
      await loadData()
      if (saved.isActive) {
        await setActiveWorkoutPlan(saved.id)
      }
    } catch {
      setValidationError('Failed to save workout plan locally.')
    }
  }

  const handleDeletePlan = async (plan: WorkoutPlan) => {
    if (plan.isActive) {
      const confirmed = window.confirm(
        'This is your active workout plan. Deleting it will switch to another plan (if available). Continue?'
      )
      if (!confirmed) return
    }
    try {
      await deleteWorkoutPlan(plan.id)
      await loadData()
    } catch {
      setError('Failed to delete workout plan.')
    }
  }

  const handleSetActive = async (planId: string) => {
    try {
      await setActiveWorkoutPlan(planId)
      await loadData()
    } catch {
      setError('Failed to set active workout plan.')
    }
  }

  const handleSplitChange = (splitType: SplitType) => {
    if (!editingPlan || editingPlan.splitType === splitType) return
    const hasExercises = editingPlan.days.some((d) => d.exercises.length > 0)
    if (hasExercises) {
      const confirmed = window.confirm(
        'Changing the split will replace your existing training days and exercises. Continue?'
      )
      if (!confirmed) return
    }
    setEditingPlan({
      ...editingPlan,
      splitType,
      days: createDefaultDaysForSplit(splitType, profile.daysPerWeek),
    })
  }

  const addDay = () => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      days: [
        ...editingPlan.days,
        { id: crypto.randomUUID(), name: `Day ${editingPlan.days.length + 1}`, exercises: [] },
      ],
    })
  }

  const removeDay = (dayId: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      days: editingPlan.days.filter((d) => d.id !== dayId),
    })
  }

  const renameDay = (dayId: string, name: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      days: editingPlan.days.map((d) => (d.id === dayId ? { ...d, name } : d)),
    })
  }

  const addExerciseToDay = (dayId: string, exercise: Exercise) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      days: editingPlan.days.map((d) =>
        d.id === dayId
          ? {
              ...d,
              exercises: [
                ...d.exercises,
                {
                  id: crypto.randomUUID(),
                  exerciseId: exercise.id,
                  targetSets: recommendation.suggestedSetsPerExercise,
                  targetReps: recommendation.suggestedRepRange,
                  restSeconds: recommendation.suggestedRestSeconds,
                },
              ],
            }
          : d
      ),
    })
    setPickerDayId(null)
  }

  const removeExerciseFromDay = (dayId: string, plannedId: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      days: editingPlan.days.map((d) =>
        d.id === dayId
          ? { ...d, exercises: d.exercises.filter((ex) => ex.id !== plannedId) }
          : d
      ),
    })
  }

  const moveExercise = (dayId: string, index: number, direction: -1 | 1) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      days: editingPlan.days.map((d) => {
        if (d.id !== dayId) return d
        const next = [...d.exercises]
        const targetIndex = index + direction
        if (targetIndex < 0 || targetIndex >= next.length) return d
        const [item] = next.splice(index, 1)
        next.splice(targetIndex, 0, item)
        return { ...d, exercises: next }
      }),
    })
  }

  const updatePlannedExercise = (
    dayId: string,
    plannedId: string,
    patch: { targetSets?: number; targetReps?: string; restSeconds?: number }
  ) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      days: editingPlan.days.map((d) =>
        d.id === dayId
          ? {
              ...d,
              exercises: d.exercises.map((ex) =>
                ex.id === plannedId ? { ...ex, ...patch } : ex
              ),
            }
          : d
      ),
    })
  }

  if (editingPlan) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setEditingPlan(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Plans
          </button>
          <button
            onClick={handleSavePlan}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 cursor-pointer"
          >
            Save Plan
          </button>
        </div>

        {validationError && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-700 dark:text-red-300 font-medium">
            {validationError}
          </div>
        )}

        {/* Plan Name & Split */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div>
            <label
              htmlFor="plan-name"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Plan Name
            </label>
            <input
              id="plan-name"
              type="text"
              value={editingPlan.name}
              onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Split Type (Recommended: {recommendation.splitType})
            </div>
            <div className="flex flex-wrap gap-2">
              {SPLIT_TYPES.map((st) => (
                <button
                  key={st}
                  onClick={() => handleSplitChange(st)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                    editingPlan.splitType === st
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Days */}
        <div className="space-y-4">
          {editingPlan.days.map((day) => (
            <div
              key={day.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={day.name}
                  onChange={(e) => renameDay(day.id, e.target.value)}
                  className="font-semibold text-base bg-transparent border-b border-transparent focus:border-emerald-500 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPickerDayId(day.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Exercise
                  </button>
                  {editingPlan.days.length > 1 && (
                    <button
                      onClick={() => removeDay(day.id)}
                      aria-label={`Remove ${day.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {day.exercises.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  No exercises added yet. Tap &quot;Add Exercise&quot; to build this day.
                </p>
              ) : (
                <div className="space-y-2">
                  {day.exercises.map((item, idx) => {
                    const ex = exerciseMap.get(item.exerciseId)
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm">
                            {ex ? ex.name : item.exerciseId}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => moveExercise(day.id, idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move up"
                              className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => moveExercise(day.id, idx, 1)}
                              disabled={idx === day.exercises.length - 1}
                              aria-label="Move down"
                              className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => removeExerciseFromDay(day.id, item.id)}
                              aria-label="Remove exercise"
                              className="p-1 rounded text-slate-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <label className="text-slate-500 dark:text-slate-400 block mb-0.5">
                              Sets
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={item.targetSets}
                              onChange={(e) =>
                                updatePlannedExercise(day.id, item.id, {
                                  targetSets: Number(e.target.value) || 1,
                                })
                              }
                              className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                            />
                          </div>
                          <div>
                            <label className="text-slate-500 dark:text-slate-400 block mb-0.5">
                              Reps
                            </label>
                            <input
                              type="text"
                              value={item.targetReps}
                              onChange={(e) =>
                                updatePlannedExercise(day.id, item.id, {
                                  targetReps: e.target.value,
                                })
                              }
                              className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                            />
                          </div>
                          <div>
                            <label className="text-slate-500 dark:text-slate-400 block mb-0.5">
                              Rest (s)
                            </label>
                            <input
                              type="number"
                              step={15}
                              min={15}
                              max={300}
                              value={item.restSeconds}
                              onChange={(e) =>
                                updatePlannedExercise(day.id, item.id, {
                                  restSeconds: Number(e.target.value) || 60,
                                })
                              }
                              className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))}

          <button
            onClick={addDay}
            className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-500 cursor-pointer"
          >
            + Add Training Day
          </button>
        </div>

        {pickerDayId && (
          <ExercisePickerModal
            exercises={exercises}
            profile={profile}
            onSelect={(ex) => addExerciseToDay(pickerDayId, ex)}
            onClose={() => setPickerDayId(null)}
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workout Plans</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create and customize weekly splits stored locally.
          </p>
        </div>
        <button
          onClick={startNewPlan}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Plan
        </button>
      </div>

      {/* Personalized Plan Entry Card */}
      <PersonalizedPlanCard
        profile={profile}
        onBuildPlan={() => setShowPersonalizedModal(true)}
      />

      {/* Adaptive Recommendation Banner */}
      <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4 flex gap-3">
        <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <div className="font-semibold text-emerald-800 dark:text-emerald-300">
            Recommended Split: {recommendation.splitType} ({profile.experience} · {profile.goal})
          </div>
          <p className="text-slate-700 dark:text-slate-300">{recommendation.reason}</p>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
          Loading saved plans...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-6 text-center space-y-3">
          <p className="text-sm text-red-700 dark:text-red-300 font-medium">{error}</p>
          <button
            onClick={loadData}
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : plans.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            You don&apos;t have any workout plans yet. Create one tailored to your {profile.environment} setup.
          </p>
          <button
            onClick={startNewPlan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Your First Plan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-base">{plan.name}</h2>
                  {plan.isActive && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[11px] font-medium">
                      <CheckCircle2 className="w-3 h-3" />
                      Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {plan.splitType} · {plan.days.length} days ·{' '}
                  {plan.days.reduce((sum, d) => sum + d.exercises.length, 0)} exercises
                </p>
              </div>

              <div className="flex items-center gap-2">
                {!plan.isActive && (
                  <button
                    onClick={() => handleSetActive(plan.id)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:border-emerald-500 cursor-pointer"
                  >
                    Set Active
                  </button>
                )}
                <button
                  onClick={() => setEditingPlan(plan)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => handleDeletePlan(plan)}
                  aria-label={`Delete ${plan.name}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showPersonalizedModal && (
        <PersonalizedPlanModal
          profile={profile}
          exercises={exercises}
          history={history}
          hasExistingActivePlan={plans.some((p) => p.isActive)}
          onClose={() => setShowPersonalizedModal(false)}
          onSaved={() => {
            loadData()
          }}
        />
      )}
    </div>
  )
}
