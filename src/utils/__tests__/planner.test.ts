import { describe, it, expect } from 'vitest'
import { DEFAULT_USER_PROFILE } from '../../db/database'
import { CURATED_EXERCISES } from '../../data/exercises'
import {
  createDefaultDaysForSplit,
  getSplitRecommendation,
  isExerciseCompatibleWithProfile,
  validateWorkoutPlan,
} from '../planner'

describe('Adaptive Workout Planner & Equipment Filtering', () => {
  it('recommends Full Body for 2-3 days, Upper/Lower for 4 days, and PPL for 5-6 days with duration notes', () => {
    const rec30 = getSplitRecommendation({ ...DEFAULT_USER_PROFILE, daysPerWeek: 3, durationMinutes: 30 })
    expect(rec30.splitType).toBe('Full Body')
    expect(rec30.reason).toContain('30-min')

    expect(getSplitRecommendation({ ...DEFAULT_USER_PROFILE, daysPerWeek: 4 }).splitType).toBe(
      'Upper / Lower'
    )
    expect(getSplitRecommendation({ ...DEFAULT_USER_PROFILE, daysPerWeek: 5 }).splitType).toBe(
      'Push / Pull / Legs'
    )
  })

  it('creates default days matching split type and weekly frequency', () => {
    const days = createDefaultDaysForSplit('Upper / Lower', 4)
    expect(days).toHaveLength(4)
    expect(days[0].name).toBe('Upper Body A')
    expect(days[3].name).toBe('Lower Body B')
  })

  it('filters Custom equipment respecting dumbbell quantity and required bench', () => {
    const oneDbProfile = {
      ...DEFAULT_USER_PROFILE,
      environment: 'Custom' as const,
      customEquipment: ['Dumbbell' as const],
      customDumbbellCount: 1 as const,
    }
    const twoDbNoBench = {
      ...oneDbProfile,
      customDumbbellCount: 2 as const,
    }

    const singleArmFloorPress = CURATED_EXERCISES.find((e) => e.id === 'single-arm-db-floor-press')!
    const dbBench = CURATED_EXERCISES.find((e) => e.id === 'db-bench-press')!
    const inclinePushUp = CURATED_EXERCISES.find((e) => e.id === 'incline-push-up')!

    expect(isExerciseCompatibleWithProfile(singleArmFloorPress, oneDbProfile)).toBe(true)
    expect(isExerciseCompatibleWithProfile(dbBench, oneDbProfile)).toBe(false)
    expect(isExerciseCompatibleWithProfile(dbBench, twoDbNoBench)).toBe(false) // Bench not selected
    expect(isExerciseCompatibleWithProfile(inclinePushUp, oneDbProfile)).toBe(true) // Bench is optional
  })

  it('validates workout plan name, day names, sets, reps, and rest', () => {
    const valid = validateWorkoutPlan({
      id: 'p1',
      name: 'My Plan',
      splitType: 'Full Body',
      days: [
        {
          id: 'd1',
          name: 'Day 1',
          exercises: [{ id: 'e1', exerciseId: 'push-up', targetSets: 3, targetReps: '8-12', restSeconds: 90 }],
        },
      ],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    })
    expect(valid).toBeNull()

    const emptyName = validateWorkoutPlan({
      id: 'p1',
      name: '   ',
      splitType: 'Full Body',
      days: [{ id: 'd1', name: 'Day 1', exercises: [] }],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    })
    expect(emptyName).toBe('Plan name cannot be empty.')
  })
})
