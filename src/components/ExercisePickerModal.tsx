import { useMemo, useState } from 'react'
import { X, Search, Plus, Info } from 'lucide-react'
import type { Exercise, MuscleGroupId } from '../types/exercise'
import type { UserProfile } from '../types/planner'
import { isExerciseCompatibleWithProfile } from '../utils/planner'
import { ExerciseDetailModal } from './ExerciseDetailModal'

interface ExercisePickerModalProps {
  exercises: Exercise[]
  profile: UserProfile
  onSelect: (exercise: Exercise) => void
  onClose: () => void
}

const MUSCLE_FILTERS: { id: 'all' | MuscleGroupId; label: string }[] = [
  { id: 'all', label: 'All Muscles' },
  { id: 'chest', label: 'Chest' },
  { id: 'lats', label: 'Lats' },
  { id: 'upper_back', label: 'Upper Back' },
  { id: 'front_delts', label: 'Shoulders' },
  { id: 'quads', label: 'Quads' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'abs', label: 'Abs' },
]

export function ExercisePickerModal({
  exercises,
  profile,
  onSelect,
  onClose,
}: ExercisePickerModalProps) {
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState<'all' | MuscleGroupId>('all')
  const [onlyMyEquipment, setOnlyMyEquipment] = useState(true)
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return exercises.filter((ex) => {
      if (onlyMyEquipment && !isExerciseCompatibleWithProfile(ex, profile)) return false
      if (
        muscle !== 'all' &&
        !ex.primaryMuscles.includes(muscle) &&
        !ex.secondaryMuscles.includes(muscle)
      ) {
        return false
      }
      if (!q) return true
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.movementPattern.toLowerCase().includes(q)
      )
    })
  }, [exercises, search, muscle, onlyMyEquipment, profile])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-title"
    >
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-xl max-h-[90vh] rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xl">
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="picker-title" className="font-bold text-base">
            Add Exercise
          </h2>
          <button
            onClick={onClose}
            aria-label="Close exercise picker"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 border-b border-slate-200 dark:border-slate-800">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exercises..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <select
              value={muscle}
              onChange={(e) => setMuscle(e.target.value as 'all' | MuscleGroupId)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              {MUSCLE_FILTERS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMyEquipment}
                onChange={(e) => setOnlyMyEquipment(e.target.checked)}
                className="accent-emerald-500 rounded"
              />
              My equipment ({profile.environment})
            </label>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
              No matching exercises found. Try unchecking &quot;My equipment&quot; or changing filters.
            </p>
          ) : (
            filtered.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{ex.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                    {ex.primaryMuscles.join(', ').replace(/_/g, ' ')} · {ex.requiredEquipment.join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setDetailExercise(ex)}
                    aria-label={`View details for ${ex.name}`}
                    className="p-2 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onSelect(ex)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {detailExercise && (
        <ExerciseDetailModal
          exercise={detailExercise}
          allExercises={exercises}
          initialEnvironment={profile.environment === 'Custom' ? 'FullGym' : profile.environment}
          onClose={() => setDetailExercise(null)}
          onSelectExercise={(alt) => setDetailExercise(alt)}
        />
      )}
    </div>
  )
}
