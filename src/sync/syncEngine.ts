import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  where,
  writeBatch,
  deleteDoc,
  documentId,
  type Firestore,
} from 'firebase/firestore'
import { deleteUser, type User } from 'firebase/auth'
import {
  clearDeletionState,
  completeAtomicAccountSwitch,
  db,
  getAuthOwner,
  getDeletionState,
  setDeletionState,
  type GymGuideDB,
  type SyncCheckpointMeta,
} from '../db/database'
import { getFirebaseFirestore } from '../lib/firebase'
import type { CompletedSessionRecord, SyncQueueItem } from '../types/exercise'
import type { WorkoutPlan } from '../types/planner'

export interface SyncResult {
  pushed: number
  pulled: number
  conflicts: number
  errors: string[]
}

/**
 * Deterministic canonical SHA-256 fingerprint over immutable CompletedSessionRecord fields.
 */
export async function computeSessionContentHash(
  session: CompletedSessionRecord
): Promise<string> {
  const canonical = {
    id: session.id,
    planId: session.planId ?? null,
    planName: session.planName ?? null,
    dayName: session.dayName,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSeconds: session.durationSeconds,
    weightUnit: session.weightUnit ?? 'kg',
    exercises: session.exercises.map((ex) => ({
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      requiredEquipment: ex.requiredEquipment,
      primaryMuscles: ex.primaryMuscles ?? [],
      secondaryMuscles: ex.secondaryMuscles ?? [],
      targetSets: ex.targetSets,
      targetReps: ex.targetReps,
      restSeconds: ex.restSeconds,
      sets: ex.sets.map((s) => ({
        setNumber: s.setNumber,
        reps: s.reps,
        weight: s.weight,
        isWarmup: s.isWarmup,
        isCompleted: s.isCompleted,
      })),
    })),
  }

  const encoded = new TextEncoder().encode(JSON.stringify(canonical))
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function enqueueSyncOperation(
  uid: string,
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  operation: SyncQueueItem['operation'],
  payload: unknown,
  database: GymGuideDB = db
): Promise<void> {
  await database.transaction('rw', database.syncQueue, async () => {
    // Coalesce pending upserts for plans/profile, never coalescing past a delete or immutable sessions
    if (entityType === 'profile' || (entityType === 'plan' && operation === 'upsert')) {
      const existing = await database.syncQueue
        .where('entityType')
        .equals(entityType)
        .filter((item) => item.entityId === entityId && item.status === 'pending')
        .toArray()
      for (const item of existing) {
        if (item.operation !== 'delete') {
          await database.syncQueue.delete(item.id)
        }
      }
    }

    await database.syncQueue.put({
      id: crypto.randomUUID(),
      operationId: crypto.randomUUID(),
      entityType,
      entityId,
      operation,
      payload: { ...(payload as object), uid },
      retryCount: 0,
      status: 'pending',
      createdAt: new Date().toISOString(),
    })
  })
}

export async function syncWithCloud(
  user: User,
  firestore: Firestore | null = getFirebaseFirestore(),
  database: GymGuideDB = db
): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0, conflicts: 0, errors: [] }
  if (!firestore) {
    result.errors.push('Firestore is not configured.')
    return result
  }

  const owner = await getAuthOwner(database)
  if (owner.ownerUid !== user.uid || owner.switchingToUid) {
    result.errors.push('Local data ownership does not match signed-in account.')
    return result
  }

  // 1. Push pending queue items for this uid
  const pending = await database.syncQueue
    .where('status')
    .anyOf(['pending', 'failed'])
    .toArray()

  for (const item of pending) {
    const payloadObj = item.payload as { uid?: string } & Record<string, unknown>
    if (payloadObj.uid && payloadObj.uid !== user.uid) continue

    try {
      if (item.entityType === 'session' && item.operation === 'upsert') {
        const session = item.payload as CompletedSessionRecord
        const contentHash = await computeSessionContentHash(session)
        const docRef = doc(firestore, 'users', user.uid, 'workoutHistory', session.id)

        await runTransaction(firestore, async (tx) => {
          const snap = await tx.get(docRef)
          if (!snap.exists()) {
            tx.set(docRef, {
              ...session,
              uid: user.uid,
              contentHash,
              lastOperationId: item.operationId,
              serverUpdatedAt: serverTimestamp(),
            })
          } else {
            const cloudHash = snap.data().contentHash
            if (cloudHash && cloudHash !== contentHash) {
              throw new Error(`Integrity conflict on completed session ${session.id}`)
            }
          }
        })
        await database.syncQueue.delete(item.id)
        result.pushed++
      } else if (item.entityType === 'plan') {
        const planRef = doc(firestore, 'users', user.uid, 'workoutPlans', item.entityId)
        if (item.operation === 'delete') {
          await runTransaction(firestore, async (tx) => {
            const snap = await tx.get(planRef)
            const nextRev = snap.exists() ? (snap.data().revision ?? 0) + 1 : 1
            tx.set(planRef, {
              id: item.entityId,
              uid: user.uid,
              deleted: true,
              revision: nextRev,
              deletedAt: serverTimestamp(),
              serverUpdatedAt: serverTimestamp(),
              lastOperationId: item.operationId,
            })
          })
          await database.syncQueue.delete(item.id)
          result.pushed++
        } else {
          const localPlan = item.payload as WorkoutPlan
          await runTransaction(firestore, async (tx) => {
            const snap = await tx.get(planRef)
            if (!snap.exists()) {
              if (localPlan.baseRevision > 0) {
                throw new Error(`CONFLICT:Plan "${localPlan.name}" was deleted in cloud.`)
              }
              tx.set(planRef, {
                ...localPlan,
                uid: user.uid,
                revision: 1,
                deleted: false,
                serverUpdatedAt: serverTimestamp(),
                lastOperationId: item.operationId,
              })
            } else {
              const cloud = snap.data()
              if (cloud.deleted === true || cloud.revision !== localPlan.baseRevision) {
                throw new Error(`CONFLICT:Revision conflict on plan "${localPlan.name}".`)
              }
              tx.update(planRef, {
                ...localPlan,
                uid: user.uid,
                revision: cloud.revision + 1,
                deleted: false,
                serverUpdatedAt: serverTimestamp(),
                lastOperationId: item.operationId,
              })
            }
          })
          await database.syncQueue.delete(item.id)
          result.pushed++
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed'
      if (msg.startsWith('CONFLICT:')) {
        result.conflicts++
      }
      result.errors.push(msg.replace('CONFLICT:', ''))
      await database.syncQueue.update(item.id, {
        status: 'failed',
        retryCount: item.retryCount + 1,
      })
    }
  }

  // 2. Bounded incremental cloud-to-local pull for workoutPlans
  try {
    const syncMetaRef = doc(firestore, 'users', user.uid, 'syncMetadata', 'state')
    await setDoc(
      syncMetaRef,
      { uid: user.uid, lastCheckedAt: serverTimestamp() },
      { merge: true }
    )

    const checkpoint = (await database.appMeta.get('syncCheckpoint')) as
      | SyncCheckpointMeta
      | undefined
    const overlapStartMs = Math.max(0, (checkpoint?.lastServerUpdatedAtMs ?? 0) - 5000)
    const startTs = Timestamp.fromMillis(overlapStartMs)

    const plansCol = collection(firestore, 'users', user.uid, 'workoutPlans')
    const q = checkpoint?.lastDocId
      ? query(
          plansCol,
          where('serverUpdatedAt', '>=', startTs),
          orderBy('serverUpdatedAt', 'asc'),
          orderBy(documentId(), 'asc'),
          startAfter(startTs, checkpoint.lastDocId),
          limit(50)
        )
      : query(
          plansCol,
          where('serverUpdatedAt', '>=', startTs),
          orderBy('serverUpdatedAt', 'asc'),
          orderBy(documentId(), 'asc'),
          limit(50)
        )

    const snap = await getDocs(q)
    if (!snap.empty) {
      await database.transaction('rw', database.workoutPlans, database.appMeta, async () => {
        let maxMs = checkpoint?.lastServerUpdatedAtMs ?? 0
        let lastId = checkpoint?.lastDocId ?? ''

        for (const d of snap.docs) {
          const data = d.data()
          if (data.deleted === true) {
            await database.workoutPlans.delete(d.id)
          } else {
            await database.workoutPlans.put({
              id: d.id,
              name: data.name,
              splitType: data.splitType,
              days: data.days ?? [],
              isActive: Boolean(data.isActive),
              revision: data.revision ?? 1,
              baseRevision: data.revision ?? 1,
              updatedAt: data.updatedAt ?? new Date().toISOString(),
            })
          }
          const tsMs = data.serverUpdatedAt?.toMillis?.() ?? maxMs
          if (tsMs >= maxMs) {
            maxMs = tsMs
            lastId = d.id
          }
          result.pulled++
        }

        await database.appMeta.put({
          key: 'syncCheckpoint',
          lastServerUpdatedAtMs: maxMs,
          lastDocId: lastId,
        })
      })
    }
  } catch (err) {
    result.errors.push(err instanceof Error ? err.message : 'Failed to pull cloud changes.')
  }

  return result
}

async function deleteCollectionInBatches(
  firestore: Firestore,
  colPath: string[]
): Promise<void> {
  const colRef = collection(firestore, colPath[0], ...colPath.slice(1))
  while (true) {
    const snap = await getDocs(query(colRef, limit(400)))
    if (snap.empty) break
    const batch = writeBatch(firestore)
    for (const d of snap.docs) {
      batch.delete(d.ref)
    }
    await batch.commit()
  }
}

export async function deleteUserAccountAndData(
  user: User,
  reauthenticateFn: () => Promise<void>,
  firestore: Firestore | null = getFirebaseFirestore(),
  database: GymGuideDB = db
): Promise<void> {
  if (!firestore) throw new Error('Firestore is not configured.')

  await reauthenticateFn()

  const existingState = await getDeletionState(database)
  let state: {
    uid: string
    cloudDeleted: boolean
    authDeleted: boolean
    localCleared: boolean
  } = existingState
    ? {
        uid: existingState.uid,
        cloudDeleted: existingState.cloudDeleted,
        authDeleted: existingState.authDeleted,
        localCleared: existingState.localCleared,
      }
    : {
        uid: user.uid,
        cloudDeleted: false,
        authDeleted: false,
        localCleared: false,
      }
  await setDeletionState(state, database)

  if (!state.cloudDeleted) {
    const subcollections = ['workoutPlans', 'workoutHistory', 'sessionCorrections', 'syncMetadata']
    for (const sub of subcollections) {
      await deleteCollectionInBatches(firestore, ['users', user.uid, sub])
    }
    await deleteDoc(doc(firestore, 'users', user.uid))
    state = { ...state, cloudDeleted: true }
    await setDeletionState(state, database)
  }

  if (!state.authDeleted) {
    await deleteUser(user)
    state = { ...state, authDeleted: true }
    await setDeletionState(state, database)
  }

  if (!state.localCleared) {
    await completeAtomicAccountSwitch(null, database)
    await clearDeletionState(database)
  }
}
