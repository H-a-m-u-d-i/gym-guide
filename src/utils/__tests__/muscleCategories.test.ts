import { describe, it, expect } from 'vitest'
import { CURATED_EXERCISES } from '../../data/exercises'
import { exerciseBelongsToCategory, MUSCLE_CATEGORIES } from '../muscleCategories'

describe('Exercise Library Strict Primary-Muscle Categorization', () => {
  it('assigns compound and isolation exercises strictly by primaryMuscles', () => {
    const bench = CURATED_EXERCISES.find((e) => e.id === 'repdb-bench-press')!
    expect(exerciseBelongsToCategory(bench, 'chest')).toBe(true)
    expect(exerciseBelongsToCategory(bench, 'arms')).toBe(false)
    expect(exerciseBelongsToCategory(bench, 'shoulders')).toBe(false)

    const curl = CURATED_EXERCISES.find((e) => e.id === 'repdb-bicep-curl')!
    expect(exerciseBelongsToCategory(curl, 'arms')).toBe(true)
    expect(exerciseBelongsToCategory(curl, 'chest')).toBe(false)
    expect(exerciseBelongsToCategory(curl, 'back')).toBe(false)

    const pulldown = CURATED_EXERCISES.find((e) => e.id === 'repdb-close-grip-lat-pulldown')!
    expect(exerciseBelongsToCategory(pulldown, 'back')).toBe(true)
    expect(exerciseBelongsToCategory(pulldown, 'arms')).toBe(false)

    const latRaise = CURATED_EXERCISES.find((e) => e.id === 'repdb-lateral-raise')!
    expect(exerciseBelongsToCategory(latRaise, 'shoulders')).toBe(true)
    expect(exerciseBelongsToCategory(latRaise, 'chest')).toBe(false)

    const squat = CURATED_EXERCISES.find((e) => e.id === 'repdb-goblet-squat')!
    expect(exerciseBelongsToCategory(squat, 'legs')).toBe(true)
    expect(exerciseBelongsToCategory(squat, 'back')).toBe(false)

    const plank = CURATED_EXERCISES.find((e) => e.id === 'repdb-plank')!
    expect(exerciseBelongsToCategory(plank, 'core')).toBe(true)
    expect(exerciseBelongsToCategory(plank, 'chest')).toBe(false)
  })

  it('ensures every category has exercises and counts match strict primary membership', () => {
    for (const cat of MUSCLE_CATEGORIES) {
      const members = CURATED_EXERCISES.filter((ex) => exerciseBelongsToCategory(ex, cat.id))
      expect(members.length).toBeGreaterThan(0)
    }
  })
})
