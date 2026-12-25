// @ts-nocheck
import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { CURATED_EXERCISES } from '../exercises'
import { exerciseBelongsToCategory, MUSCLE_CATEGORIES } from '../../utils/muscleCategories'
import { isExerciseCompatibleWithEnvironment } from '../../utils/substitutions'

describe('Phase 9/Maintenance: RepDB-Only Catalog & Strict Equipment Exclusivity', () => {
  it('contains exactly 708 unique RepDB exercises with zero legacy built-ins', () => {
    const ids = new Set<string>()
    for (const ex of CURATED_EXERCISES) {
      expect(ids.has(ex.id)).toBe(false)
      expect(ex.id.startsWith('repdb-')).toBe(true)
      ids.add(ex.id)
    }
    expect(CURATED_EXERCISES.length).toBe(708)
  })

  it('verifies every RepDB image path exists locally under public/illustrations/repdb/', () => {
    let checked = 0
    for (const ex of CURATED_EXERCISES) {
      if (!ex.images) continue
      for (const pose of ['start', 'peak', 'main'] as const) {
        const src = ex.images[pose]
        if (!src) continue
        const full = path.resolve(process.cwd(), 'public', src.replace(/^\//, ''))
        expect(fs.existsSync(full)).toBe(true)
        checked++
      }
    }
    expect(checked).toBe(1231)
  })

  it('maps every muscle-targeting exercise strictly to one of the 6 categories (excluding only Corpse Pose)', () => {
    const uncategorized = CURATED_EXERCISES.filter(
      (ex) => !MUSCLE_CATEGORIES.some((cat) => exerciseBelongsToCategory(ex, cat.id))
    )
    expect(uncategorized.map((e) => e.id)).toEqual(['repdb-savasana'])
  })

  it('keeps Bodyweight, SingleDumbbell, and PairOfDumbbells strictly mutually exclusive', () => {
    for (const ex of CURATED_EXERCISES) {
      const bw = isExerciseCompatibleWithEnvironment(ex, 'Bodyweight')
      const sd = isExerciseCompatibleWithEnvironment(ex, 'SingleDumbbell')
      const pd = isExerciseCompatibleWithEnvironment(ex, 'PairOfDumbbells')
      const count = [bw, sd, pd].filter(Boolean).length
      expect(count).toBeLessThanOrEqual(1)
    }
  })
})
