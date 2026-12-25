import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  GymGuideDB,
  seedExercisesIfNeeded,
  getRecoverableSession,
  startWorkoutSession,
  saveActiveSession,
  completeWorkoutSession,
  discardActiveSession,
  getWorkoutHistory,
  saveWorkoutPlan,
  getWorkoutPlans,
} from '../database'
import type { WorkoutPlan } from '../../types/planner'

describe('Phase 5: Offline Workout Execution & Atomic Completion', () => {
  let testDb: GymGuideDB

  beforeEach(async () => {
    testDb = new GymGuideDB(`TestExecDB_${Math.random().toString(36).slice(2)}`)
    await testDb.open()
    await seedExercisesIfNeeded(testDb)
  })

  afterEach(async () => {
    await testDb.delete()
  })

  it('ignores legacy Phase 2 activeSession records without sessionType/schemaVersion', async () => {
    await testDb.activeSession.put({
      id: 'legacy-1',
      name: 'Legacy Session',
      startedAt: '2026-01-01T10:00:00.000Z',
      status: 'in_progress',
      exercises: [],
      updatedAt: '2026-01-01T10:00:00.000Z',
    })

    const recovered = await getRecoverableSession(testDb)
    expect(recovered).toBeUndefined()

    const raw = await testDb.activeSession.get('legacy-1')
    expect(raw).toBeDefined() // Preserved in DB
  })

  it('starts a workout from a plan without mutating the plan, and rejects empty days', async () => {
    const plan: WorkoutPlan = {
      id: 'plan-1',
      name: 'Full Body',
      splitType: 'Full Body',
      days: [
        {
          id: 'day-1',
          name: 'Day A',
          exercises: [
            { id: 'pe-1', exerciseId: 'repdb-push-up', targetSets: 3, targetReps: '10', restSeconds: 90 },
          ],
        },
        { id: 'day-empty', name: 'Empty Day', exercises: [] },
      ],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    }
    await saveWorkoutPlan(plan, testDb)

    const allEx = await testDb.exercises.toArray()
    const exMap = new Map(allEx.map((e) => [e.id, e]))

    await expect(
      startWorkoutSession(plan, plan.days[1], exMap, testDb)
    ).rejects.toThrow('Cannot start a workout with no exercises.')

    const session = await startWorkoutSession(plan, plan.days[0], exMap, testDb)
    expect(session.sessionType).toBe('workout')
    expect(session.schemaVersion).toBe(1)
    expect(session.exercises[0].exerciseName).toBe('Push-Up')
    expect(session.exercises[0].sets).toHaveLength(3)

    // Modify session set and verify original plan is untouched
    session.exercises[0].sets[0].reps = 15
    session.exercises[0].sets[0].isCompleted = true
    await saveActiveSession(session, testDb)

    const plansAfter = await getWorkoutPlans(testDb)
    expect(plansAfter[0].days[0].exercises[0].targetReps).toBe('10')
  })

  it('completes a workout atomically and idempotently, preserving snapshots', async () => {
    const plan: WorkoutPlan = {
      id: 'plan-1',
      name: 'Full Body',
      splitType: 'Full Body',
      days: [
        {
          id: 'day-1',
          name: 'Day A',
          exercises: [
            { id: 'pe-1', exerciseId: 'repdb-goblet-squat', targetSets: 2, targetReps: '12', restSeconds: 90 },
          ],
        },
      ],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    }
    await saveWorkoutPlan(plan, testDb)
    const allEx = await testDb.exercises.toArray()
    const exMap = new Map(allEx.map((e) => [e.id, e]))

    const session = await startWorkoutSession(plan, plan.days[0], exMap, testDb)
    session.exercises[0].sets[0].weight = 20
    session.exercises[0].sets[0].isCompleted = true
    await saveActiveSession(session, testDb)

    const firstCommit = await completeWorkoutSession(session, testDb)
    expect(firstCommit.exercises[0].exerciseName).toBe('Goblet Squat')
    expect(firstCommit.exercises[0].sets[0].weight).toBe(20)

    // Active session should be deleted
    expect(await getRecoverableSession(testDb)).toBeUndefined()

    // Idempotent second call returns existing record without duplicating
    const secondCommit = await completeWorkoutSession(session, testDb)
    expect(secondCommit.id).toBe(firstCommit.id)

    const history = await getWorkoutHistory(testDb)
    expect(history).toHaveLength(1)
  })

  it('discards only the active session without affecting plans or history', async () => {
    const plan: WorkoutPlan = {
      id: 'plan-1',
      name: 'Full Body',
      splitType: 'Full Body',
      days: [
        {
          id: 'day-1',
          name: 'Day A',
          exercises: [
            { id: 'pe-1', exerciseId: 'repdb-push-up', targetSets: 2, targetReps: '10', restSeconds: 60 },
          ],
        },
      ],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    }
    await saveWorkoutPlan(plan, testDb)
    const allEx = await testDb.exercises.toArray()
    const exMap = new Map(allEx.map((e) => [e.id, e]))

    const session = await startWorkoutSession(plan, plan.days[0], exMap, testDb)
    await discardActiveSession(session.id, testDb)

    expect(await getRecoverableSession(testDb)).toBeUndefined()
    expect(await getWorkoutPlans(testDb)).toHaveLength(1)
  })

  it('rejects starting a second workout while one is already active and rejects missing catalog exercises', async () => {
    const plan: WorkoutPlan = {
      id: 'plan-1',
      name: 'Full Body',
      splitType: 'Full Body',
      days: [
        {
          id: 'day-1',
          name: 'Day A',
          exercises: [
            { id: 'pe-1', exerciseId: 'repdb-push-up', targetSets: 2, targetReps: '10', restSeconds: 60 },
          ],
        },
        {
          id: 'day-missing',
          name: 'Day Missing',
          exercises: [
            { id: 'pe-2', exerciseId: 'non-existent-ex', targetSets: 2, targetReps: '10', restSeconds: 60 },
          ],
        },
      ],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    }
    await saveWorkoutPlan(plan, testDb)
    const allEx = await testDb.exercises.toArray()
    const exMap = new Map(allEx.map((e) => [e.id, e]))

    await expect(
      startWorkoutSession(plan, plan.days[1], exMap, testDb)
    ).rejects.toThrow('was not found in the exercise catalog')

    await startWorkoutSession(plan, plan.days[0], exMap, testDb)
    await expect(
      startWorkoutSession(plan, plan.days[0], exMap, testDb)
    ).rejects.toThrow('An active or paused workout already exists')
  })

  it('throws when completing a non-existent session and uses persisted snapshot over stale caller object', async () => {
    await expect(completeWorkoutSession('missing-id', testDb)).rejects.toThrow(
      'No valid active workout session found to complete.'
    )

    const plan: WorkoutPlan = {
      id: 'plan-stale',
      name: 'Full Body',
      splitType: 'Full Body',
      days: [
        {
          id: 'day-1',
          name: 'Day A',
          exercises: [
            { id: 'pe-1', exerciseId: 'repdb-goblet-squat', targetSets: 1, targetReps: '10', restSeconds: 60 },
          ],
        },
      ],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    }
    await saveWorkoutPlan(plan, testDb)
    const allEx = await testDb.exercises.toArray()
    const exMap = new Map(allEx.map((e) => [e.id, e]))

    const session = await startWorkoutSession(plan, plan.days[0], exMap, testDb)
    const staleCopy = structuredClone(session)

    // Persist updated weight and reps in IndexedDB
    session.exercises[0].sets[0].weight = 32.5
    session.exercises[0].sets[0].reps = 14
    session.exercises[0].sets[0].isCompleted = true
    await saveActiveSession(session, testDb)

    // Pass deliberately stale object to completeWorkoutSession
    const completed = await completeWorkoutSession(staleCopy, testDb)
    expect(completed.exercises[0].sets[0].weight).toBe(32.5)
    expect(completed.exercises[0].sets[0].reps).toBe(14)
    expect(completed.exercises[0].sets[0].isCompleted).toBe(true)
  })

  it('repeating a completed workout creates a new session without modifying the previous completed session or deactivating the plan', async () => {
    const plan: WorkoutPlan = {
      id: 'plan-repeat',
      name: 'Upper / Lower',
      splitType: 'Upper / Lower',
      days: [
        {
          id: 'day-1',
          name: 'Day 1',
          exercises: [
            { id: 'pe-1', exerciseId: 'repdb-push-up', targetSets: 2, targetReps: '10', restSeconds: 60 },
          ],
        },
        {
          id: 'day-2',
          name: 'Day 2',
          exercises: [
            { id: 'pe-2', exerciseId: 'repdb-goblet-squat', targetSets: 2, targetReps: '10', restSeconds: 60 },
          ],
        },
      ],
      isActive: true,
      revision: 1,
      baseRevision: 1,
      updatedAt: new Date().toISOString(),
    }
    await saveWorkoutPlan(plan, testDb)
    const allEx = await testDb.exercises.toArray()
    const exMap = new Map(allEx.map((e) => [e.id, e]))

    // Complete Day 1
    const firstSession = await startWorkoutSession(plan, plan.days[0], exMap, testDb)
    const firstCompleted = await completeWorkoutSession(firstSession.id, testDb)

    // Plan remains active and Day 2 remains available
    const plansAfter = await getWorkoutPlans(testDb)
    expect(plansAfter[0].isActive).toBe(true)
    expect(plansAfter[0].days).toHaveLength(2)

    // Repeat Day 1 -> new session ID, original completed session untouched
    const repeatedSession = await startWorkoutSession(plan, plan.days[0], exMap, testDb)
    expect(repeatedSession.id).not.toBe(firstCompleted.id)
    expect(repeatedSession.status).toBe('in_progress')

    const history = await getWorkoutHistory(testDb)
    expect(history).toHaveLength(1)
    expect(history[0].id).toBe(firstCompleted.id)
    expect(history[0].completedAt).toBe(firstCompleted.completedAt)
  })
})
