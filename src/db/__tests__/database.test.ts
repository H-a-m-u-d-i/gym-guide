import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  GymGuideDB,
  seedExercisesIfNeeded,
  getRecoverableSession,
  getUserProfile,
  saveUserProfile,
  saveWorkoutPlan,
  getWorkoutPlans,
  deleteWorkoutPlan,
} from '../database'
import { CURATED_EXERCISES } from '../../data/exercises'

describe('GymGuideDB (Dexie.js Local-First Foundation)', () => {
  let testDb: GymGuideDB

  beforeEach(async () => {
    testDb = new GymGuideDB(`TestDB_${Math.random().toString(36).slice(2)}`)
    await testDb.open()
  })

  afterEach(async () => {
    await testDb.delete()
  })

  it('seeds curated exercises into IndexedDB when empty', async () => {
    const count = await seedExercisesIfNeeded(testDb)
    expect(count).toBe(CURATED_EXERCISES.length)

    const stored = await testDb.exercises.toArray()
    expect(stored.length).toBe(CURATED_EXERCISES.length)
  })

  it('updates catalog without duplicating or overwriting custom records', async () => {
    await seedExercisesIfNeeded(testDb)

    // User customizes an existing exercise
    const pushUp = await testDb.exercises.get('repdb-push-up')
    expect(pushUp).toBeDefined()
    await testDb.exercises.put({
      ...pushUp!,
      name: 'My Custom Push-Up',
      isCustom: true,
    })

    // User adds a brand-new custom exercise
    await testDb.exercises.put({
      ...pushUp!,
      id: 'custom-user-exercise',
      name: 'Custom User Exercise',
      isCustom: true,
    })

    const countAfter = await seedExercisesIfNeeded(testDb)
    expect(countAfter).toBe(CURATED_EXERCISES.length + 1)

    const customPushUp = await testDb.exercises.get('repdb-push-up')
    expect(customPushUp?.name).toBe('My Custom Push-Up')
    expect(customPushUp?.isCustom).toBe(true)
  })

  it('recovers the most recently updated in-progress or paused session', async () => {
    await testDb.activeSession.bulkPut([
      {
        id: 'session-old',
        sessionType: 'workout',
        schemaVersion: 1,
        name: 'Older Session',
        startedAt: '2026-01-01T10:00:00.000Z',
        status: 'paused',
        exercises: [],
        updatedAt: '2026-01-01T10:15:00.000Z',
      },
      {
        id: 'session-newest',
        sessionType: 'workout',
        schemaVersion: 1,
        name: 'Newest Session',
        startedAt: '2026-01-02T10:00:00.000Z',
        status: 'in_progress',
        exercises: [
          {
            exerciseId: 'push-up',
            sets: [{ setNumber: 1, reps: 12, weight: 0, isWarmup: false, isCompleted: true }],
          },
        ],
        updatedAt: '2026-01-02T10:20:00.000Z',
      },
    ])

    const recovered = await getRecoverableSession(testDb)
    expect(recovered).toBeDefined()
    expect(recovered?.id).toBe('session-newest')
    expect(recovered?.exercises[0].sets[0].isCompleted).toBe(true)
  })

  it('persists user profile and workout plans locally', async () => {
    await saveUserProfile(
      {
        experience: 'Intermediate',
        goal: 'Strength',
        daysPerWeek: 4,
        durationMinutes: 60,
        environment: 'FullGym',
        customEquipment: [],
      },
      testDb
    )

    const loadedProfile = await getUserProfile(testDb)
    expect(loadedProfile.experience).toBe('Intermediate')
    expect(loadedProfile.daysPerWeek).toBe(4)

    await saveWorkoutPlan(
      {
        id: 'plan-1',
        name: 'Upper / Lower Strength',
        splitType: 'Upper / Lower',
        days: [{ id: 'd1', name: 'Upper A', exercises: [] }],
        isActive: true,
        revision: 1,
        baseRevision: 1,
        updatedAt: new Date().toISOString(),
      },
      testDb
    )

    const plans = await getWorkoutPlans(testDb)
    expect(plans).toHaveLength(1)
    expect(plans[0].name).toBe('Upper / Lower Strength')
    expect(plans[0].isActive).toBe(true)
  })

  it('reassigns active plan when the active workout plan is deleted', async () => {
    await saveWorkoutPlan(
      {
        id: 'plan-a',
        name: 'Plan A',
        splitType: 'Full Body',
        days: [{ id: 'd1', name: 'Day 1', exercises: [] }],
        isActive: false,
        revision: 1,
        baseRevision: 1,
        updatedAt: '2026-01-01T10:00:00.000Z',
      },
      testDb
    )
    await saveWorkoutPlan(
      {
        id: 'plan-b',
        name: 'Plan B',
        splitType: 'Full Body',
        days: [{ id: 'd2', name: 'Day 1', exercises: [] }],
        isActive: true,
        revision: 1,
        baseRevision: 1,
        updatedAt: '2026-01-02T10:00:00.000Z',
      },
      testDb
    )

    await deleteWorkoutPlan('plan-b', testDb)
    const remaining = await getWorkoutPlans(testDb)
    expect(remaining).toHaveLength(1)
    expect(remaining[0].id).toBe('plan-a')
    expect(remaining[0].isActive).toBe(true)
  })
})
