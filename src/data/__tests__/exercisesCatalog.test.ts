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
    expect(CURATED_EXERCISES.length).toBe(708)
  })

  it('filters Bodyweight, SingleDumbbell, and FullGym accurately', () => {
    const pushUp = CURATED_EXERCISES.find((e) => e.id === 'repdb-push-up')!
    const singleArmRow = CURATED_EXERCISES.find((e) => e.id === 'repdb-single-arm-db-row')!
    const barbellBench = CURATED_EXERCISES.find((e) => e.id === 'repdb-bench-press')!

    expect(isExerciseCompatibleWithEnvironment(pushUp, 'Bodyweight')).toBe(true)
    expect(isExerciseCompatibleWithEnvironment(pushUp, 'SingleDumbbell')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(singleArmRow, 'SingleDumbbell')).toBe(true)
    expect(isExerciseCompatibleWithEnvironment(barbellBench, 'SingleDumbbell')).toBe(false)
    expect(isExerciseCompatibleWithEnvironment(barbellBench, 'FullGym')).toBe(true)
  })

  it('removes legacy non-custom built-ins while preserving custom exercises', async () => {
    await testDb.exercises.put({
      ...CURATED_EXERCISES[0],
      id: 'legacy-builtin-ex',
      name: 'Legacy Built-In',
      isCustom: false,
    })
    await testDb.exercises.put({
      ...CURATED_EXERCISES[0],
      id: 'user-custom-ex',
      name: 'User Custom Movement',
      isCustom: true,
    })

    const count = await seedExercisesIfNeeded(testDb)
    expect(count).toBe(CURATED_EXERCISES.length + 1)

    expect(await testDb.exercises.get('legacy-builtin-ex')).toBeUndefined()
    const custom = await testDb.exercises.get('user-custom-ex')
    expect(custom?.name).toBe('User Custom Movement')
  })
})
