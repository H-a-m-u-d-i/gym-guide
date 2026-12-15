import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  GymGuideDB,
  seedExercisesIfNeeded,
  beginAccountSwitchIntent,
  recoverInterruptedAccountSwitch,
  getAuthOwner,
  saveWorkoutPlan,
  getWorkoutPlans,
  setDeletionState,
  getDeletionState,
  clearDeletionState,
} from '../../db/database'
import { computeSessionContentHash, enqueueSyncOperation } from '../syncEngine'
import type { CompletedSessionRecord } from '../../types/exercise'

describe('Phase 7: Sync Safety, Ownership & Recovery', () => {
  let testDb: GymGuideDB

  beforeEach(async () => {
    testDb = new GymGuideDB(`TestSyncDB_${Math.random().toString(36).slice(2)}`)
    await testDb.open()
    await seedExercisesIfNeeded(testDb)
  })

  afterEach(async () => {
    await testDb.delete()
  })

  it('computes deterministic SHA-256 contentHash for immutable completed sessions', async () => {
    const base: CompletedSessionRecord = {
      id: 's1',
      dayName: 'Upper A',
      startedAt: '2026-06-14T10:00:00.000Z',
      completedAt: '2026-06-14T10:45:00.000Z',
      durationSeconds: 2700,
      weightUnit: 'kg',
      exercises: [
        {
          exerciseId: 'push-up',
          exerciseName: 'Push-Up',
          requiredEquipment: ['None'],
          targetSets: 1,
          targetReps: '10',
          restSeconds: 60,
          sets: [{ setNumber: 1, reps: 12, weight: 0, isWarmup: false, isCompleted: true }],
        },
      ],
    }

    const h1 = await computeSessionContentHash(base)
    const h2 = await computeSessionContentHash(structuredClone(base))
    expect(h1).toBe(h2)

    const modified = structuredClone(base)
    modified.exercises[0].sets[0].reps = 15
    const h3 = await computeSessionContentHash(modified)
    expect(h3).not.toBe(h1)
  })

  it('recovers an interrupted two-phase account switch while preserving exercise catalog', async () => {
    await saveWorkoutPlan(
      {
        id: 'p1',
        name: 'Account A Plan',
        splitType: 'Full Body',
        days: [{ id: 'd1', name: 'Day 1', exercises: [] }],
        isActive: true,
        revision: 1,
        baseRevision: 1,
        updatedAt: new Date().toISOString(),
      },
      testDb
    )

    await beginAccountSwitchIntent('uid-B', testDb)
    const recovered = await recoverInterruptedAccountSwitch(testDb)
    expect(recovered).toBe(true)

    const owner = await getAuthOwner(testDb)
    expect(owner.ownerUid).toBe('uid-B')
    expect(owner.switchingToUid).toBeNull()
    expect(await getWorkoutPlans(testDb)).toHaveLength(0)
    expect(await testDb.exercises.count()).toBeGreaterThan(0) // Catalog preserved
  })

  it('coalesces plan upserts without discarding delete operations', async () => {
    await enqueueSyncOperation('uid-A', 'plan', 'p1', 'upsert', { name: 'v1' }, testDb)
    await enqueueSyncOperation('uid-A', 'plan', 'p1', 'upsert', { name: 'v2' }, testDb)
    await enqueueSyncOperation('uid-A', 'plan', 'p1', 'delete', { id: 'p1' }, testDb)

    const items = await testDb.syncQueue.toArray()
    expect(items).toHaveLength(2) // 1 coalesced upsert + 1 delete
    expect(items.some((i) => i.operation === 'delete')).toBe(true)
  })

  it('persists and clears account deletion recovery state', async () => {
    await setDeletionState(
      { uid: 'uid-A', cloudDeleted: true, authDeleted: false, localCleared: false },
      testDb
    )
    const state = await getDeletionState(testDb)
    expect(state?.cloudDeleted).toBe(true)
    expect(state?.authDeleted).toBe(false)

    await clearDeletionState(testDb)
    expect(await getDeletionState(testDb)).toBeUndefined()
  })
})
