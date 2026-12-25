import { describe, it, expect } from 'vitest'
import { CURATED_EXERCISES } from '../../data/exercises'
import { findSubstitutions, isExerciseCompatibleWithEnvironment } from '../substitutions'

describe('Exercise Substitution & Equipment Compatibility Engine', () => {
  it('filters Bodyweight environment strictly to exercises requiring no equipment', () => {
    const pushUp = CURATED_EXERCISES.find((e) => e.id === 'repdb-push-up')!
    const singleArmRow = CURATED_EXERCISES.find((e) => e.id === 'repdb-single-arm-db-row')!
    expect(isExerciseCompatibleWithEnvironment(pushUp, 'Bodyweight')).toBe(true)
    expect(isExerciseCompatibleWithEnvironment(singleArmRow, 'Bodyweight')).toBe(false)
  })

  it('filters SingleDumbbell environment strictly to single-dumbbell compatible exercises', () => {
    const barbellBench = CURATED_EXERCISES.find((e) => e.id === 'repdb-bench-press')!
    const singleArmRow = CURATED_EXERCISES.find((e) => e.id === 'repdb-single-arm-db-row')!
    const pushUp = CURATED_EXERCISES.find((e) => e.id === 'repdb-push-up')!

    expect(isExerciseCompatibleWithEnvironment(barbellBench, 'SingleDumbbell')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(pushUp, 'SingleDumbbell')).toBe(false) // Mutually exclusive
    expect(isExerciseCompatibleWithEnvironment(singleArmRow, 'SingleDumbbell')).toBe(true)
  })

  it('distinguishes Close Substitute vs Partial Alternative and explains differences', () => {
    const barbellBench = CURATED_EXERCISES.find((e) => e.id === 'repdb-bench-press')!
    const alts = findSubstitutions(barbellBench, CURATED_EXERCISES, 'Bodyweight')

    expect(alts.length).toBeGreaterThan(0)
    expect(alts[0].matchQuality).toBe('Close Substitute')
    expect(alts[0].whySuitable).toContain('Horizontal Push')
    expect(alts[0].whereItDiffers).toContain('Differs:')
  })
})
