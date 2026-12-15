import { useEffect, useMemo, useState } from 'react'
import { Search, Dumbbell, User } from 'lucide-react'
import { db, seedExercisesIfNeeded } from '../db/database'
import type { EquipmentEnvironment, Exercise, MovementPattern } from '../types/exercise'
import { isExerciseCompatibleWithEnvironment } from '../utils/substitutions'
import { ExerciseDetailModal } from '../components/ExerciseDetailModal'
import { MuscleReferenceModal } from '../components/MuscleReferenceModal'

const ENVIRONMENTS: { id: EquipmentEnvironment; label: string }[] = [
  { id: 'FullGym', label: 'All / Full Gym' },
  { id: 'SingleDumbbell', label: 'Single Dumbbell' },
  { id: 'PairOfDumbbells', label: 'Pair of Dumbbells' },
  { id: 'Bodyweight', label: 'Bodyweight Only' },
]

const PATTERNS: ('All' | MovementPattern)[] = [
  'All',
  'Horizontal Push',
  'Vertical Push',
  'Horizontal Pull',
  'Vertical Pull',
  'Squat',
  'Hip Hinge',
  'Lunge',
  'Isolation',
  'Core',
]

export function ExercisesPage() {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [environment, setEnvironment] = useState<EquipmentEnvironment>('FullGym')
  const [pattern, setPattern] = useState<'All' | MovementPattern>('All')
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null)
  const [showMuscleRef, setShowMuscleRef] = useState(false)

  const loadExercises = async () => {
    setLoading(true)
    setError(null)
    try {
      await seedExercisesIfNeeded()
      const all = await db.exercises.toArray()
      setExercises(all)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load local exercise database.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadExercises()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return exercises.filter((ex) => {
      if (!isExerciseCompatibleWithEnvironment(ex, environment)) return false
      if (pattern !== 'All' && ex.movementPattern !== pattern) return false
      if (!q) return true
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.replace(/_/g, ' ').includes(q)) ||
        ex.movementPattern.toLowerCase().includes(q)
      )
    })
  }, [exercises, search, environment, pattern])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Exercise Library</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Offline-first database ({exercises.length} exercises cached locally).
          </p>
        </div>
        <button
          onClick={() => setShowMuscleRef(true)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium hover:border-emerald-500/50 transition-colors cursor-pointer"
        >
          <User className="w-4 h-4 text-emerald-500" />
          Muscle Reference
        </button>
      </div>

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by exercise, muscle (e.g. chest, lats), or pattern..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {ENVIRONMENTS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setEnvironment(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                environment === id
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {PATTERNS.map((p) => (
            <button
              key={p}
              onClick={() => setPattern(p)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                pattern === p
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Exercise List */}
      {loading ? (
        <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
          Loading local exercise library...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-6 text-center space-y-3">
          <p className="text-sm text-red-700 dark:text-red-300 font-medium">{error}</p>
          <button
            onClick={loadExercises}
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No exercises match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((ex) => (
            <button
              key={ex.id}
              onClick={() => setSelectedExercise(ex)}
              className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-emerald-500/50 transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-base leading-snug">{ex.name}</h2>
                  <Dumbbell className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {ex.shortDescription}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-medium capitalize">
                  {ex.primaryMuscles.join(', ').replace(/_/g, ' ')}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium">
                  {ex.requiredEquipment.join(', ')}
                </span>
                {ex.singleDumbbellCompatible && (
                  <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-400 text-[11px] font-medium">
                    1-DB Ready
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {selectedExercise && (
        <ExerciseDetailModal
          exercise={selectedExercise}
          allExercises={exercises}
          initialEnvironment={environment}
          onClose={() => setSelectedExercise(null)}
          onSelectExercise={(alt) => setSelectedExercise(alt)}
        />
      )}

      {showMuscleRef && (
        <MuscleReferenceModal onClose={() => setShowMuscleRef(false)} />
      )}
    </div>
  )
}
