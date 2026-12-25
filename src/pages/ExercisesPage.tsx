import { useEffect, useMemo, useState } from 'react'
import { Search, ArrowLeft, User, ChevronRight } from 'lucide-react'
import { db, seedExercisesIfNeeded } from '../db/database'
import type { EquipmentEnvironment, Exercise, MovementPattern } from '../types/exercise'
import { isExerciseCompatibleWithEnvironment } from '../utils/substitutions'
import {
  exerciseBelongsToCategory,
  getPrimaryCategoryForExercise,
  MUSCLE_CATEGORIES,
  type MuscleCategoryId,
} from '../utils/muscleCategories'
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
  const [selectedCategory, setSelectedCategory] = useState<MuscleCategoryId | null>(null)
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

  const categoryCounts = useMemo(() => {
    const counts: Record<MuscleCategoryId, number> = {
      chest: 0,
      back: 0,
      shoulders: 0,
      arms: 0,
      legs: 0,
      core: 0,
    }
    for (const cat of MUSCLE_CATEGORIES) {
      counts[cat.id] = exercises.filter((ex) => exerciseBelongsToCategory(ex, cat.id)).length
    }
    return counts
  }, [exercises])

  const activeCategoryInfo = selectedCategory
    ? MUSCLE_CATEGORIES.find((c) => c.id === selectedCategory) ?? null
    : null

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return exercises.filter((ex) => {
      if (selectedCategory && !exerciseBelongsToCategory(ex, selectedCategory)) return false
      if (!isExerciseCompatibleWithEnvironment(ex, environment)) return false
      if (pattern !== 'All' && ex.movementPattern !== pattern) return false
      if (!q) return true
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.replace(/_/g, ' ').includes(q)) ||
        ex.movementPattern.toLowerCase().includes(q)
      )
    })
  }, [exercises, selectedCategory, search, environment, pattern])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {activeCategoryInfo ? (
            <button
              onClick={() => {
                setSelectedCategory(null)
                setSearch('')
                setPattern('All')
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline mb-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Muscle Groups
            </button>
          ) : null}
          <h1 className="text-2xl font-bold tracking-tight">
            {activeCategoryInfo ? activeCategoryInfo.name : 'Exercise Library'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {activeCategoryInfo
              ? `${filtered.length} ${filtered.length === 1 ? 'exercise' : 'exercises'} targeting ${activeCategoryInfo.name.toLowerCase()}`
              : `${exercises.length} offline-ready exercises organized by muscle group.`}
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
      ) : !activeCategoryInfo ? (
        /* Muscle-Group Category Landing Grid */
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {MUSCLE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className="group text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-emerald-500/60 transition-colors cursor-pointer flex flex-col"
            >
              <div className="aspect-[4/3] w-full bg-slate-950 overflow-hidden">
                <img
                  src={cat.imagePath}
                  alt={`${cat.name} anatomy`}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                />
              </div>
              <div className="p-3.5 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-base">{cat.name}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {categoryCounts[cat.id]} exercises
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
            </button>
          ))}
        </div>
      ) : (
        /* Selected Category View */
        <div className="space-y-4">
          {/* Category Header Banner */}
          <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center gap-4 p-3">
            <img
              src={activeCategoryInfo.imagePath}
              alt={`${activeCategoryInfo.name} anatomy`}
              className="w-20 h-20 rounded-xl object-cover shrink-0"
            />
            <div className="text-white">
              <div className="text-xs text-emerald-400 font-semibold uppercase tracking-wide">
                Muscle Group
              </div>
              <div className="text-lg font-bold">{activeCategoryInfo.name}</div>
              <div className="text-xs text-slate-400">
                {categoryCounts[activeCategoryInfo.id]} total exercises in catalog
              </div>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${activeCategoryInfo.name.toLowerCase()} exercises...`}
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

          {/* Exercise Cards */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No exercises match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((ex) => {
                const primaryCat = getPrimaryCategoryForExercise(ex)
                return (
                  <button
                    key={ex.id}
                    onClick={() => setSelectedExercise(ex)}
                    className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 hover:border-emerald-500/50 transition-colors cursor-pointer flex items-center gap-3.5"
                  >
                    <img
                      src={
                        ex.images?.start ||
                        ex.images?.main ||
                        ex.images?.peak ||
                        primaryCat.imagePath
                      }
                      alt={ex.name}
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-16 rounded-xl object-contain bg-white border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold text-sm leading-snug truncate">{ex.name}</h2>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 capitalize mt-0.5 truncate">
                        {ex.primaryMuscles.join(', ').replace(/_/g, ' ')}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {ex.requiredEquipment.join(', ')} · {ex.category}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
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
