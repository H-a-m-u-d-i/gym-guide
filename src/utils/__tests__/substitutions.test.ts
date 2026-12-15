import { describe, it, expect } from 'vitest'
import { CURATED_EXERCISES } from '../../data/exercises'
import { findSubstitutions, isExerciseCompatibleWithEnvironment } from '../substitutions'

describe('Exercise Substitution & Equipment Compatibility Engine', () => {
  it('filters Bodyweight environment to only exercises requiring no equipment', () => {
    const pushUp = CURATED_EXERCISES.find((e) => e.id === 'push-up')!
    const singleArmRow = CURATED_EXERCISES.find((e) => e.id === 'single-arm-db-row')!
    const inclinePushUp = CURATED_EXERCISES.find((e) => e.id === 'incline-push-up')!

    expect(isExerciseCompatibleWithEnvironment(pushUp, 'Bodyweight')).toBe(true)
    expect(isExerciseCompatibleWithEnvironment(inclinePushUp, 'Bodyweight')).toBe(true) // Bench is optional
    expect(isExerciseCompatibleWithEnvironment(singleArmRow, 'Bodyweight')).toBe(false)
  })

  it('filters SingleDumbbell environment using singleDumbbellCompatible and min quantity <= 1', () => {
    const barbellBench = CURATED_EXERCISES.find((e) => e.id === 'barbell-bench-press')!
    const singleArmFloorPress = CURATED_EXERCISES.find((e) => e.id === 'single-arm-db-floor-press')!
    const dbBench = CURATED_EXERCISES.find((e) => e.id === 'db-bench-press')!

    expect(isExerciseCompatibleWithEnvironment(barbellBench, 'SingleDumbbell')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(dbBench, 'SingleDumbbell')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(singleArmFloorPress, 'SingleDumbbell')).toBe(true)
  })

  it('does not include Bench-requiring exercises in PairOfDumbbells environment', () => {
    const dbBench = CURATED_EXERCISES.find((e) => e.id === 'db-bench-press')!
    const singleArmFloorPress = CURATED_EXERCISES.find((e) => e.id === 'single-arm-db-floor-press')!

    expect(isExerciseCompatibleWithEnvironment(dbBench, 'PairOfDumbbells')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(singleArmFloorPress, 'PairOfDumbbells')).toBe(true)
  })

  it('distinguishes Close Substitute vs Partial Alternative and explains differences', () => {
    const barbellBench = CURATED_EXERCISES.find((e) => e.id === 'barbell-bench-press')!
    const alts = findSubstitutions(barbellBench, CURATED_EXERCISES, 'SingleDumbbell')

    expect(alts.length).toBeGreaterThan(0)
    expect(alts[0].matchQuality).toBe('Close Substitute')
    expect(alts[0].whySuitable).toContain('Horizontal Push')
    expect(alts[0].whereItDiffers).toContain('Differs:')
  })
})
