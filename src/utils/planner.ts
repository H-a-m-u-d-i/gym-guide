import type { Exercise } from '../types/exercise'
import type { SplitType, UserProfile, WorkoutDay, WorkoutPlan } from '../types/planner'
import { isExerciseCompatibleWithEnvironment } from './substitutions'

export interface SplitRecommendation {
  splitType: SplitType
  reason: string
  suggestedSetsPerExercise: number
  suggestedRepRange: string
  suggestedRestSeconds: number
}

export function getSplitRecommendation(profile: UserProfile): SplitRecommendation {
  let splitType: SplitType = 'Full Body'
  let reason = ''

  if (profile.daysPerWeek <= 3) {
    splitType = 'Full Body'
    reason = `With ${profile.daysPerWeek} days/week, Full Body hits every major muscle group 2–3x/week with ample recovery.`
  } else if (profile.daysPerWeek === 4) {
    splitType = 'Upper / Lower'
    reason =
      'With 4 days/week, Upper / Lower balances training frequency (2x/week per muscle) and session length.'
  } else {
    splitType = 'Push / Pull / Legs'
    reason = `With ${profile.daysPerWeek} days/week, Push / Pull / Legs distributes volume across focused sessions.`
  }

  if (profile.durationMinutes <= 30) {
    reason += ` For ${profile.durationMinutes}-min sessions, keep each day focused on 3–4 compound/key exercises.`
  } else if (profile.durationMinutes >= 60) {
    reason += ` Your ${profile.durationMinutes}-min sessions allow room for extra accessory work.`
  }

  const suggestedSetsPerExercise = profile.experience === 'Beginner' ? 3 : 4
  const suggestedRepRange =
    profile.goal === 'Strength'
      ? '5–8'
      : profile.goal === 'Muscle Growth'
        ? '8–12'
        : '8–15'
  const suggestedRestSeconds = profile.goal === 'Strength' ? 150 : 90

  return {
    splitType,
    reason,
    suggestedSetsPerExercise,
    suggestedRepRange,
    suggestedRestSeconds,
  }
}

export function createDefaultDaysForSplit(
  splitType: SplitType,
  daysPerWeek: number
): WorkoutDay[] {
  const count = Math.max(1, Math.min(7, daysPerWeek))
  const names: string[] = []

  if (splitType === 'Full Body') {
    for (let i = 1; i <= count; i++) names.push(`Full Body ${String.fromCharCode(64 + i)}`)
  } else if (splitType === 'Upper / Lower') {
    const pattern = ['Upper Body A', 'Lower Body A', 'Upper Body B', 'Lower Body B']
    for (let i = 0; i < count; i++) names.push(pattern[i % pattern.length])
  } else if (splitType === 'Push / Pull / Legs') {
    const pattern = ['Push', 'Pull', 'Legs']
    for (let i = 0; i < count; i++) names.push(`${pattern[i % pattern.length]} ${i >= 3 ? 'B' : 'A'}`)
  } else {
    for (let i = 1; i <= count; i++) names.push(`Day ${i}`)
  }

  return names.map((name) => ({
    id: crypto.randomUUID(),
    name,
    exercises: [],
  }))
}

export function isExerciseCompatibleWithProfile(
  exercise: Exercise,
  profile: UserProfile
): boolean {
  if (profile.environment !== 'Custom') {
    return isExerciseCompatibleWithEnvironment(exercise, profile.environment)
  }

  const allowed = new Set(['None', ...profile.customEquipment])
  const hasAllRequired = exercise.requiredEquipment.every((eq) => allowed.has(eq))
  if (!hasAllRequired) return false

  if (exercise.requiredEquipment.includes('Dumbbell')) {
    const dbCount = profile.customDumbbellCount ?? 1
    if (dbCount === 1) {
      return exercise.singleDumbbellCompatible && exercise.equipmentQuantity.min <= 1
    }
    return exercise.equipmentQuantity.min <= 2
  }

  return true
}

export function validateWorkoutPlan(plan: WorkoutPlan): string | null {
  if (!plan.name.trim()) {
    return 'Plan name cannot be empty.'
  }
  if (plan.days.length === 0) {
    return 'Plan must include at least one training day.'
  }
  for (const day of plan.days) {
    if (!day.name.trim()) {
      return 'All training day names must be non-empty.'
    }
    for (const ex of day.exercises) {
      if (!Number.isFinite(ex.targetSets) || ex.targetSets < 1) {
        return `Sets must be at least 1 in "${day.name}".`
      }
      if (!ex.targetReps.trim()) {
        return `Target repetitions cannot be empty in "${day.name}".`
      }
      if (!Number.isFinite(ex.restSeconds) || ex.restSeconds < 0) {
        return `Rest period must be 0 or greater in "${day.name}".`
      }
    }
  }
  return null
}
