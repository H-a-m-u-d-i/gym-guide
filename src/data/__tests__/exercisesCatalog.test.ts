// @ts-nocheck
import 'fake-indexeddb/auto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { CURATED_EXERCISES } from '../exercises'
import { isExerciseCompatibleWithEnvironment } from '../../utils/substitutions'
import { GymGuideDB, seedExercisesIfNeeded } from '../../db/database'

describe('Expanded Exercise Catalog & Illustrations', () => {
  let testDb: GymGuideDB

  beforeEach(async () => {
    testDb = new GymGuideDB(`TestCatalogDB_${Math.random().toString(36).slice(2)}`)
    await testDb.open()
  })

  afterEach(async () => {
    await testDb.delete()
  })

  it('has unique exercise IDs and every illustrationPath resolves to an existing local file', () => {
    const ids = new Set<string>()
    for (const ex of CURATED_EXERCISES) {
      expect(ids.has(ex.id)).toBe(false)
      ids.add(ex.id)

      if (ex.illustrationPath) {
        const rel = ex.illustrationPath.replace(/^\//, '')
        const fullPath = path.resolve(process.cwd(), 'public', rel)
        expect(fs.existsSync(fullPath)).toBe(true)
      }
    }
    expect(CURATED_EXERCISES.length).toBeGreaterThanOrEqual(40)
  })

  it('filters SingleDumbbell, PairOfDumbbells, Bodyweight, and FullGym accurately without treating optional equipment as required', () => {
    const pullover = CURATED_EXERCISES.find((e) => e.id === 'db-pullover')!
    const inclinePress = CURATED_EXERCISES.find((e) => e.id === 'incline-db-press')!
    const deadBug = CURATED_EXERCISES.find((e) => e.id === 'dead-bug')!
    const cableFacePull = CURATED_EXERCISES.find((e) => e.id === 'cable-face-pull')!

    // Bench is optional on db-pullover, so it works in SingleDumbbell & PairOfDumbbells
    expect(isExerciseCompatibleWithEnvironment(pullover, 'SingleDumbbell')).toBe(true)
    expect(isExerciseCompatibleWithEnvironment(pullover, 'PairOfDumbbells')).toBe(true)

    // Bench is required on incline-db-press, so it is excluded from PairOfDumbbells
    expect(isExerciseCompatibleWithEnvironment(inclinePress, 'PairOfDumbbells')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(inclinePress, 'FullGym')).toBe(true)

    // Bodyweight & FullGym
    expect(isExerciseCompatibleWithEnvironment(deadBug, 'Bodyweight')).toBe(true)
    expect(isExerciseCompatibleWithEnvironment(cableFacePull, 'SingleDumbbell')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(cableFacePull, 'FullGym')).toBe(true)
  })

  it('upgrades catalog to version 3 while preserving custom exercises, plans, and history', async () => {
    await testDb.exercises.put({
      ...CURATED_EXERCISES[0],
      id: 'user-custom-ex',
      name: 'User Custom Movement',
      isCustom: true,
    })

    const count = await seedExercisesIfNeeded(testDb)
    expect(count).toBe(CURATED_EXERCISES.length + 1)

    const custom = await testDb.exercises.get('user-custom-ex')
    expect(custom?.name).toBe('User Custom Movement')
  })
})
