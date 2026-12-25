// @ts-nocheck
import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { CURATED_EXERCISES } from '../exercises'
import { exerciseBelongsToCategory, MUSCLE_CATEGORIES } from '../../utils/muscleCategories'

describe('Phase 9: RepDB Import & Offline Assets', () => {
  it('imports 700+ unique exercises while preserving existing built-in IDs', () => {
    const ids = new Set<string>()
    for (const ex of CURATED_EXERCISES) {
      expect(ids.has(ex.id)).toBe(false)
      ids.add(ex.id)
    }
    expect(CURATED_EXERCISES.length).toBeGreaterThan(700)
    expect(ids.has('barbell-bench-press')).toBe(true)
    expect(ids.has('goblet-squat')).toBe(true)
    expect(ids.has('single-arm-db-row')).toBe(true)
    expect(ids.has('push-up')).toBe(true)
    expect(ids.has('plank')).toBe(true)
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
    expect(checked).toBeGreaterThan(1000)
  })

  it('maps every muscle-targeting exercise strictly to one of the 6 categories (excluding only no-muscle Corpse Pose)', () => {
    const uncategorized = CURATED_EXERCISES.filter(
      (ex) => !MUSCLE_CATEGORIES.some((cat) => exerciseBelongsToCategory(ex, cat.id))
    )
    expect(uncategorized.map((e) => e.id)).toEqual(['repdb-savasana'])
  })
})
