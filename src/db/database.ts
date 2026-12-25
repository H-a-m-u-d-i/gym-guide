import Dexie, { type EntityTable } from 'dexie'
import type {
  ActiveSessionRecord,
  CompletedSessionRecord,
  Exercise,
  SyncQueueItem,
} from '../types/exercise'
import type { UserProfile, WorkoutDay, WorkoutPlan } from '../types/planner'
import { CURATED_EXERCISES } from '../data/exercises'

export const CATALOG_VERSION = 5

export interface AuthOwnerMeta {
  key: 'authOwner'
  ownerUid: string | null
  switchingToUid: string | null
}

export interface DeletionStateMeta {
  key: 'deletionState'
  uid: string
  cloudDeleted: boolean
  authDeleted: boolean
  localCleared: boolean
}

export interface SyncCheckpointMeta {
  key: 'syncCheckpoint'
  lastServerUpdatedAtMs: number
  lastDocId: string
}

export type AppMetaRecord = {
  key: 'authOwner' | 'deletionState' | 'syncCheckpoint'
  [prop: string]: unknown
}

export class GymGuideDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  activeSession!: EntityTable<ActiveSessionRecord, 'id'>
  syncQueue!: EntityTable<SyncQueueItem, 'id'>
  userProfile!: EntityTable<UserProfile, 'id'>
  workoutPlans!: EntityTable<WorkoutPlan, 'id'>
  workoutHistory!: EntityTable<CompletedSessionRecord, 'id'>
  appMeta!: EntityTable<AppMetaRecord, 'key'>

  constructor(name = 'GymGuideDB') {
    super(name)
    this.version(1).stores({
      exercises:
        'id, name, movementPattern, difficulty, singleDumbbellCompatible, *primaryMuscles, *requiredEquipment',
      activeSession: 'id, status, updatedAt',
      syncQueue: 'id, operationId, entityType, status, createdAt',
    })
    this.version(2).stores({
      exercises:
        'id, name, movementPattern, difficulty, singleDumbbellCompatible, *primaryMuscles, *requiredEquipment',
      activeSession: 'id, status, updatedAt',
      syncQueue: 'id, operationId, entityType, status, createdAt',
      userProfile: 'id, updatedAt',
      workoutPlans: 'id, isActive, updatedAt',
    })
    this.version(3).stores({
      exercises:
        'id, name, movementPattern, difficulty, singleDumbbellCompatible, *primaryMuscles, *requiredEquipment',
      activeSession: 'id, status, updatedAt',
      syncQueue: 'id, operationId, entityType, status, createdAt',
      userProfile: 'id, updatedAt',
      workoutPlans: 'id, isActive, updatedAt',
      workoutHistory: 'id, planId, completedAt',
    })
    this.version(4).stores({
      exercises:
        'id, name, movementPattern, difficulty, singleDumbbellCompatible, *primaryMuscles, *requiredEquipment',
      activeSession: 'id, status, updatedAt',
      syncQueue: 'id, operationId, entityType, status, createdAt',
      userProfile: 'id, updatedAt',
      workoutPlans: 'id, isActive, updatedAt',
      workoutHistory: 'id, planId, completedAt',
      appMeta: 'key',
    })
  }
}

export const db = new GymGuideDB()

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: 'default',
  experience: 'Beginner',
  goal: 'Muscle Growth',
  daysPerWeek: 3,
  durationMinutes: 45,
  environment: 'SingleDumbbell',
  customEquipment: ['None', 'Dumbbell'],
  updatedAt: new Date().toISOString(),
}

export async function getUserProfile(database: GymGuideDB = db): Promise<UserProfile> {
  const existing = await database.userProfile.get('default')
  return existing ?? DEFAULT_USER_PROFILE
}

export async function saveUserProfile(
  profile: Omit<UserProfile, 'id' | 'updatedAt'>,
  database: GymGuideDB = db
): Promise<UserProfile> {
  const updated: UserProfile = {
    ...profile,
    id: 'default',
    updatedAt: new Date().toISOString(),
  }
  await database.userProfile.put(updated)
  return updated
}

export async function getWorkoutPlans(database: GymGuideDB = db): Promise<WorkoutPlan[]> {
  return database.workoutPlans.orderBy('updatedAt').reverse().toArray()
}

export async function saveWorkoutPlan(
  plan: WorkoutPlan,
  database: GymGuideDB = db
): Promise<WorkoutPlan> {
  const updated: WorkoutPlan = {
    ...plan,
    updatedAt: new Date().toISOString(),
  }
  await database.workoutPlans.put(updated)
  return updated
}

export async function deleteWorkoutPlan(
  planId: string,
  database: GymGuideDB = db
): Promise<void> {
  await database.transaction('rw', database.workoutPlans, async () => {
    const target = await database.workoutPlans.get(planId)
    await database.workoutPlans.delete(planId)

    if (target?.isActive) {
      const remaining = await database.workoutPlans.orderBy('updatedAt').reverse().toArray()
      if (remaining.length > 0) {
        await database.workoutPlans.update(remaining[0].id, {
          isActive: true,
          updatedAt: new Date().toISOString(),
        })
      }
    }
  })
}

export async function setActiveWorkoutPlan(
  planId: string,
  database: GymGuideDB = db
): Promise<void> {
  await database.transaction('rw', database.workoutPlans, async () => {
    const all = await database.workoutPlans.toArray()
    const now = new Date().toISOString()
    await database.workoutPlans.bulkPut(
      all.map((p) => ({
        ...p,
        isActive: p.id === planId,
        updatedAt: p.id === planId ? now : p.updatedAt,
      }))
    )
  })
}

/**
 * Safely upserts built-in RepDB exercises and removes deprecated non-custom
 * built-in records without overwriting user-created or user-customized records
 * (where `isCustom === true`), plans, active sessions, or workout history.
 */
export async function seedExercisesIfNeeded(database: GymGuideDB = db): Promise<number> {
  const existing = await database.exercises.toArray()
  const existingMap = new Map(existing.map((ex) => [ex.id, ex]))
  const validIds = new Set(CURATED_EXERCISES.map((ex) => ex.id))

  const toDelete: string[] = []
  for (const current of existing) {
    if (!current.isCustom && !validIds.has(current.id)) {
      toDelete.push(current.id)
    }
  }

  const toUpsert: Exercise[] = []
  for (const builtIn of CURATED_EXERCISES) {
    const current = existingMap.get(builtIn.id)
    if (!current) {
      toUpsert.push({ ...builtIn, isCustom: false, catalogVersion: CATALOG_VERSION })
    } else if (!current.isCustom && (current.catalogVersion ?? 0) < CATALOG_VERSION) {
      toUpsert.push({ ...builtIn, isCustom: false, catalogVersion: CATALOG_VERSION })
    }
  }

  if (toDelete.length > 0 || toUpsert.length > 0) {
    await database.transaction('rw', database.exercises, async () => {
      if (toDelete.length > 0) await database.exercises.bulkDelete(toDelete)
      if (toUpsert.length > 0) await database.exercises.bulkPut(toUpsert)
    })
  }

  return database.exercises.count()
}

/**
 * Deterministically recovers the most recently updated Phase 5 in-progress or paused session.
 * Legacy Phase 2 records without `sessionType: 'workout'` and `schemaVersion: 1` are ignored.
 */
export async function getRecoverableSession(
  database: GymGuideDB = db
): Promise<ActiveSessionRecord | undefined> {
  const active = await database.activeSession
    .where('status')
    .anyOf(['in_progress', 'paused'])
    .toArray()

  const compatible = active.filter(
    (s) => s.sessionType === 'workout' && s.schemaVersion === 1
  )
  if (compatible.length === 0) return undefined
  return compatible.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
}

export async function startWorkoutSession(
  plan: WorkoutPlan,
  day: WorkoutDay,
  exercisesMap: Map<string, Exercise>,
  database: GymGuideDB = db
): Promise<ActiveSessionRecord> {
  if (!day.exercises || day.exercises.length === 0) {
    throw new Error('Cannot start a workout with no exercises.')
  }

  for (const planned of day.exercises) {
    if (!exercisesMap.has(planned.exerciseId)) {
      throw new Error(`Exercise "${planned.exerciseId}" was not found in the exercise catalog.`)
    }
  }

  const now = new Date().toISOString()
  const session: ActiveSessionRecord = {
    id: crypto.randomUUID(),
    sessionType: 'workout',
    schemaVersion: 1,
    planId: plan.id,
    planName: plan.name,
    planDayId: day.id,
    name: day.name,
    startedAt: now,
    status: 'in_progress',
    weightUnit: 'kg',
    currentExerciseIndex: 0,
    restTimer: {
      status: 'idle',
      defaultSeconds: day.exercises[0].restSeconds,
      remainingSeconds: 0,
    },
    exercises: day.exercises.map((planned) => {
      const ex = exercisesMap.get(planned.exerciseId)!
      const parsedReps = Number.parseInt(planned.targetReps, 10)
      const defaultReps = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 10
      return {
        exerciseId: planned.exerciseId,
        exerciseName: ex.name,
        requiredEquipment: ex.requiredEquipment,
        primaryMuscles: ex.primaryMuscles,
        secondaryMuscles: ex.secondaryMuscles,
        targetSets: planned.targetSets,
        targetReps: planned.targetReps,
        restSeconds: planned.restSeconds,
        sets: Array.from({ length: planned.targetSets }, (_, idx) => ({
          setNumber: idx + 1,
          reps: defaultReps,
          weight: 0,
          isWarmup: false,
          isCompleted: false,
        })),
      }
    }),
    updatedAt: now,
  }

  return database.transaction('rw', database.activeSession, async () => {
    const active = await database.activeSession
      .where('status')
      .anyOf(['in_progress', 'paused'])
      .toArray()
    const hasCompatibleActive = active.some(
      (s) => s.sessionType === 'workout' && s.schemaVersion === 1
    )
    if (hasCompatibleActive) {
      throw new Error('An active or paused workout already exists. Resume or discard it first.')
    }

    await database.activeSession.put(session)
    return session
  })
}

export async function saveActiveSession(
  session: ActiveSessionRecord,
  database: GymGuideDB = db
): Promise<ActiveSessionRecord> {
  const updated: ActiveSessionRecord = {
    ...session,
    updatedAt: new Date().toISOString(),
  }
  await database.activeSession.put(updated)
  return updated
}

export async function discardActiveSession(
  sessionId: string,
  database: GymGuideDB = db
): Promise<void> {
  await database.activeSession.delete(sessionId)
}

/**
 * Atomically and idempotently completes a workout session using the persisted
 * activeSession record in IndexedDB.
 */
export async function completeWorkoutSession(
  sessionOrId: ActiveSessionRecord | string,
  database: GymGuideDB = db
): Promise<CompletedSessionRecord> {
  const sessionId = typeof sessionOrId === 'string' ? sessionOrId : sessionOrId.id

  return database.transaction('rw', database.workoutHistory, database.activeSession, async () => {
    const existing = await database.workoutHistory.get(sessionId)
    if (existing) {
      await database.activeSession.delete(sessionId)
      return existing
    }

    const persisted = await database.activeSession.get(sessionId)
    if (
      !persisted ||
      persisted.sessionType !== 'workout' ||
      persisted.schemaVersion !== 1
    ) {
      throw new Error('No valid active workout session found to complete.')
    }

    const completedAt = new Date().toISOString()
    const durationSeconds = Math.max(
      0,
      Math.round((Date.parse(completedAt) - Date.parse(persisted.startedAt)) / 1000)
    )

    const record: CompletedSessionRecord = {
      id: persisted.id,
      planId: persisted.planId,
      planName: persisted.planName,
      dayName: persisted.name,
      startedAt: persisted.startedAt,
      completedAt,
      durationSeconds,
      weightUnit: persisted.weightUnit ?? 'kg',
      exercises: persisted.exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName ?? ex.exerciseId,
        requiredEquipment: ex.requiredEquipment ?? [],
        primaryMuscles: ex.primaryMuscles,
        secondaryMuscles: ex.secondaryMuscles,
        targetSets: ex.targetSets ?? ex.sets.length,
        targetReps: ex.targetReps ?? '10',
        restSeconds: ex.restSeconds ?? 90,
        sets: ex.sets.map((s) => ({ ...s })),
      })),
    }

    await database.workoutHistory.put(record)
    await database.activeSession.delete(persisted.id)
    return record
  })
}

export async function getWorkoutHistory(
  database: GymGuideDB = db
): Promise<CompletedSessionRecord[]> {
  return database.workoutHistory.orderBy('completedAt').reverse().toArray()
}

// --- Phase 7: Authoritative Ownership, Account-Switch & Deletion Recovery ---

export async function getAuthOwner(database: GymGuideDB = db): Promise<AuthOwnerMeta> {
  const existing = (await database.appMeta.get('authOwner')) as AuthOwnerMeta | undefined
  return existing ?? { key: 'authOwner', ownerUid: null, switchingToUid: null }
}

export async function setAuthOwnerUid(
  ownerUid: string | null,
  database: GymGuideDB = db
): Promise<void> {
  await database.appMeta.put({ key: 'authOwner', ownerUid, switchingToUid: null })
}

export async function hasPrivateLocalData(database: GymGuideDB = db): Promise<boolean> {
  const [plansCount, historyCount, activeCount, profile] = await Promise.all([
    database.workoutPlans.count(),
    database.workoutHistory.count(),
    database.activeSession.count(),
    database.userProfile.get('default'),
  ])
  return plansCount > 0 || historyCount > 0 || activeCount > 0 || Boolean(profile)
}

/**
 * Phase A of Two-Phase Account Switch: persist switching intent separately.
 */
export async function beginAccountSwitchIntent(
  newUid: string,
  database: GymGuideDB = db
): Promise<void> {
  await database.transaction('rw', database.appMeta, async () => {
    const current = await getAuthOwner(database)
    await database.appMeta.put({
      key: 'authOwner',
      ownerUid: current.ownerUid,
      switchingToUid: newUid,
    })
  })
}

/**
 * Phase B of Two-Phase Account Switch: atomically clear private tables,
 * set ownerUid = newUid, and clear switchingToUid (preserving `exercises`).
 */
export async function completeAtomicAccountSwitch(
  newUid: string | null,
  database: GymGuideDB = db
): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.userProfile,
      database.workoutPlans,
      database.activeSession,
      database.workoutHistory,
      database.syncQueue,
      database.appMeta,
    ],
    async () => {
      await database.userProfile.clear()
      await database.workoutPlans.clear()
      await database.activeSession.clear()
      await database.workoutHistory.clear()
      await database.syncQueue.clear()
      await database.appMeta.delete('syncCheckpoint')
      await database.appMeta.put({
        key: 'authOwner',
        ownerUid: newUid,
        switchingToUid: null,
      })
    }
  )
}

export async function recoverInterruptedAccountSwitch(
  database: GymGuideDB = db
): Promise<boolean> {
  const owner = await getAuthOwner(database)
  if (owner.switchingToUid) {
    await completeAtomicAccountSwitch(owner.switchingToUid, database)
    return true
  }
  return false
}

export async function getDeletionState(
  database: GymGuideDB = db
): Promise<DeletionStateMeta | undefined> {
  return (await database.appMeta.get('deletionState')) as DeletionStateMeta | undefined
}

export async function setDeletionState(
  state: Omit<DeletionStateMeta, 'key'>,
  database: GymGuideDB = db
): Promise<void> {
  await database.appMeta.put({ key: 'deletionState', ...state })
}

export async function clearDeletionState(database: GymGuideDB = db): Promise<void> {
  await database.appMeta.delete('deletionState')
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      return await navigator.storage.persist()
    } catch {
      return false
    }
  }
  return false
}
