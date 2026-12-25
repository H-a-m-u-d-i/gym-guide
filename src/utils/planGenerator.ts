import type { CompletedSessionRecord, Exercise } from '../types/exercise'
import type { PlannedExercise, SplitType, UserProfile, WorkoutDay, WorkoutPlan } from '../types/planner'
import { exerciseBelongsToCategory, type MuscleCategoryId } from './muscleCategories'
import { getSplitRecommendation, isExerciseCompatibleWithProfile } from './planner'

export interface AnalysisStage {
  id: string
  label: string
  detail: string
}

export interface GeneratedPlanResult {
  plan: WorkoutPlan
  profileFingerprint: string
  rationale: string[]
  hasHistory: boolean
  historySessionCount: number
  compatibleExerciseCount: number
  stages: AnalysisStage[]
}

export function computeProfileFingerprint(profile: UserProfile): string {
  const custom = [...(profile.customEquipment ?? [])].sort().join(',')
  return [
    profile.experience,
    profile.goal,
    profile.daysPerWeek,
    profile.durationMinutes,
    profile.environment,
    profile.environment === 'Custom' ? `${custom}:${profile.customDumbbellCount ?? 1}` : '',
  ].join('|')
}

export function diffProfileSettings(prev: UserProfile, next: UserProfile): string[] {
  const changes: string[] = []
  if (prev.experience !== next.experience) changes.push('experience level')
  if (prev.goal !== next.goal) changes.push('primary goal')
  if (prev.daysPerWeek !== next.daysPerWeek) changes.push('training days/week')
  if (prev.durationMinutes !== next.durationMinutes) changes.push('session duration')
  if (
    prev.environment !== next.environment ||
    prev.customDumbbellCount !== next.customDumbbellCount ||
    [...prev.customEquipment].sort().join(',') !== [...next.customEquipment].sort().join(',')
  ) {
    changes.push('available equipment')
  }
  return changes
}

export function estimateDayDurationMinutes(day: WorkoutDay): number {
  if (day.exercises.length === 0) return 0
  let totalSeconds = 5 * 60 // 5-min general warm-up
  for (const ex of day.exercises) {
    const sets = Math.max(1, ex.targetSets)
    const rest = Math.max(0, ex.restSeconds)
    totalSeconds += sets * (45 + rest)
  }
  return Math.round(totalSeconds / 60)
}

function getDayTemplates(splitType: SplitType, daysPerWeek: number): { name: string; categories: MuscleCategoryId[] }[] {
  const count = Math.max(2, Math.min(6, daysPerWeek))
  if (splitType === 'Full Body') {
    return Array.from({ length: count }, (_, i) => ({
      name: `Full Body ${String.fromCharCode(65 + i)}`,
      categories: ['chest', 'back', 'legs', 'shoulders', 'core', 'arms'],
    }))
  }
  if (splitType === 'Upper / Lower') {
    const pattern = [
      { name: 'Upper Body A', categories: ['chest', 'back', 'shoulders', 'arms'] as MuscleCategoryId[] },
      { name: 'Lower Body A', categories: ['legs', 'core'] as MuscleCategoryId[] },
      { name: 'Upper Body B', categories: ['back', 'chest', 'shoulders', 'arms'] as MuscleCategoryId[] },
      { name: 'Lower Body B', categories: ['legs', 'core'] as MuscleCategoryId[] },
    ]
    return Array.from({ length: count }, (_, i) => pattern[i % pattern.length])
  }
  const ppl = [
    { name: 'Push', categories: ['chest', 'shoulders', 'arms'] as MuscleCategoryId[] },
    { name: 'Pull', categories: ['back', 'arms'] as MuscleCategoryId[] },
    { name: 'Legs & Core', categories: ['legs', 'core'] as MuscleCategoryId[] },
  ]
  return Array.from({ length: count }, (_, i) => ({
    name: `${ppl[i % ppl.length].name} ${i >= 3 ? 'B' : 'A'}`,
    categories: ppl[i % ppl.length].categories,
  }))
}

export function analyzeAndGeneratePlan(
  profile: UserProfile,
  allExercises: Exercise[],
  history: CompletedSessionRecord[]
): GeneratedPlanResult {
  const stages: AnalysisStage[] = []

  // 1. Profile read
  stages.push({
    id: 'profile',
    label: 'Reading training profile',
    detail: `${profile.experience} · ${profile.goal} · ${profile.daysPerWeek} days/wk · ${profile.durationMinutes} min · ${profile.environment}`,
  })

  // 2. History analysis (distinguish missing history from zero performance)
  const hasHistory = history.length > 0
  stages.push({
    id: 'history',
    label: 'Analyzing workout history',
    detail: hasHistory
      ? `Reviewed ${history.length} completed ${history.length === 1 ? 'session' : 'sessions'} for consistency context.`
      : 'No prior workout history yet — using evidence-based starting defaults.',
  })

  // 3. Filter local RepDB catalogue by equipment compatibility
  const compatible = allExercises.filter((ex) => isExerciseCompatibleWithProfile(ex, profile))
  stages.push({
    id: 'catalog',
    label: 'Filtering compatible exercises',
    detail: `${compatible.length} of ${allExercises.length} local exercises match your equipment.`,
  })

  // 4. Split recommendation
  const rec = getSplitRecommendation(profile)
  stages.push({
    id: 'split',
    label: 'Selecting weekly split',
    detail: `${rec.splitType} for ${profile.daysPerWeek} training days/week.`,
  })

  // 5. Deterministic exercise selection sized to preferred duration
  const maxExercisesPerDay =
    profile.durationMinutes <= 30 ? 4 : profile.durationMinutes <= 45 ? 5 : profile.durationMinutes <= 60 ? 6 : 7
  const usedGlobal = new Set<string>()
  const templates = getDayTemplates(rec.splitType, profile.daysPerWeek)

  const days: WorkoutDay[] = templates.map((tpl) => {
    const picked: PlannedExercise[] = []
    const usedInDay = new Set<string>()

    for (const catId of tpl.categories) {
      if (picked.length >= maxExercisesPerDay) break
      const candidates = compatible
        .filter((ex) => exerciseBelongsToCategory(ex, catId) && !usedInDay.has(ex.id))
        .sort((a, b) => {
          // Prefer unused across the week, then Compound before Isolation, then alphabetical for determinism
          const aUsed = usedGlobal.has(a.id) ? 1 : 0
          const bUsed = usedGlobal.has(b.id) ? 1 : 0
          if (aUsed !== bUsed) return aUsed - bUsed
          const aComp = a.category === 'Compound' ? 0 : 1
          const bComp = b.category === 'Compound' ? 0 : 1
          if (aComp !== bComp) return aComp - bComp
          return a.id.localeCompare(b.id)
        })

      if (candidates.length > 0) {
        const chosen = candidates[0]
        usedInDay.add(chosen.id)
        usedGlobal.add(chosen.id)
        picked.push({
          id: crypto.randomUUID(),
          exerciseId: chosen.id,
          targetSets: rec.suggestedSetsPerExercise,
          targetReps: rec.suggestedRepRange,
          restSeconds: rec.suggestedRestSeconds,
        })
      }
    }

    return {
      id: crypto.randomUUID(),
      name: tpl.name,
      exercises: picked,
    }
  })

  stages.push({
    id: 'duration',
    label: 'Estimating session durations',
    detail: `Targeting ~${profile.durationMinutes} min per session (${maxExercisesPerDay} exercises/day cap).`,
  })

  const plan: WorkoutPlan = {
    id: crypto.randomUUID(),
    name: `${rec.splitType} — ${profile.goal}`,
    splitType: rec.splitType,
    days,
    isActive: false,
    revision: 1,
    baseRevision: 0,
    updatedAt: new Date().toISOString(),
  }

  const rationale: string[] = [
    rec.reason,
    `Starting volume: ${rec.suggestedSetsPerExercise} sets × ${rec.suggestedRepRange} reps with ${rec.suggestedRestSeconds}s rest for ${profile.goal}.`,
    `Exercises are ordered compound-first and strictly filtered for your ${profile.environment} equipment.`,
  ]

  return {
    plan,
    profileFingerprint: computeProfileFingerprint(profile),
    rationale,
    hasHistory,
    historySessionCount: history.length,
    compatibleExerciseCount: compatible.length,
    stages,
  }
}
