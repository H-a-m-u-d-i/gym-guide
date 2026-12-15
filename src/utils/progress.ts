import type {
  CompletedSessionRecord,
  EquipmentType,
  Exercise,
  MuscleGroupId,
  SessionSetRecord,
} from '../types/exercise'

export type ExerciseLoadingClassification = 'bodyweight' | 'weighted' | 'uncertain'

export interface ConsistencySummary {
  total: number
  last7Days: number
  last30Days: number
}

export interface PerformedExerciseSummary {
  exerciseId: string
  exerciseName: string
  classification: ExerciseLoadingClassification
  sessionCount: number
}

export interface ExercisePRs {
  classification: ExerciseLoadingClassification
  weightUnit: 'kg'
  maxWeight: number | null
  maxReps: { reps: number; weight: number } | null
  bestSetVolume: { volume: number; weight: number; reps: number } | null
}

export interface ExerciseSessionEntry {
  sessionId: string
  completedAt: string
  dayName: string
  weightUnit: 'kg'
  workingSets: SessionSetRecord[]
}

export interface MuscleActivitySummary {
  muscle: MuscleGroupId
  lastTrainedAt: string
  sessionsLast7Days: number
  primarySessions7d: number
  secondarySessions7d: number
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

export function isValidWorkingSet(s: SessionSetRecord): boolean {
  if (s.isCompleted !== true || s.isWarmup === true) return false
  if (typeof s.reps !== 'number' || !Number.isFinite(s.reps) || s.reps <= 0) return false
  if (s.weight !== undefined && s.weight !== null) {
    if (typeof s.weight !== 'number' || !Number.isFinite(s.weight) || s.weight < 0) {
      return false
    }
  }
  return true
}

function parseValidPastTimestamp(dateStr: string, nowMs: number): number | null {
  const t = Date.parse(dateStr)
  if (Number.isNaN(t) || t > nowMs) return null
  return t
}

export function classifyExerciseLoading(
  requiredEquipment?: EquipmentType[]
): ExerciseLoadingClassification {
  if (!requiredEquipment || requiredEquipment.length === 0) {
    return 'uncertain'
  }
  if (requiredEquipment.every((eq) => eq === 'None')) {
    return 'bodyweight'
  }
  return 'weighted'
}

function resolveClassificationAcrossSnapshots(
  classifications: ExerciseLoadingClassification[]
): ExerciseLoadingClassification {
  if (classifications.length === 0) return 'uncertain'
  if (classifications.includes('uncertain')) return 'uncertain'
  const first = classifications[0]
  if (classifications.some((c) => c !== first)) return 'uncertain'
  return first
}

export function getConsistencySummary(
  history: CompletedSessionRecord[],
  nowMs: number = Date.now()
): ConsistencySummary {
  const sevenDaysAgo = nowMs - 7 * MS_PER_DAY
  const thirtyDaysAgo = nowMs - 30 * MS_PER_DAY

  let total = 0
  let last7Days = 0
  let last30Days = 0

  for (const session of history) {
    const t = parseValidPastTimestamp(session.completedAt, nowMs)
    if (t === null) continue
    total++
    if (t >= sevenDaysAgo) last7Days++
    if (t >= thirtyDaysAgo) last30Days++
  }

  return {
    total,
    last7Days,
    last30Days,
  }
}

export function getPerformedExercises(
  history: CompletedSessionRecord[],
  nowMs: number = Date.now()
): PerformedExerciseSummary[] {
  const map = new Map<
    string,
    {
      exerciseId: string
      exerciseName: string
      classifications: ExerciseLoadingClassification[]
      sessions: Set<string>
    }
  >()

  for (const session of history) {
    if (parseValidPastTimestamp(session.completedAt, nowMs) === null) continue

    for (const ex of session.exercises) {
      const hasValidSet = ex.sets.some(isValidWorkingSet)
      if (!hasValidSet) continue

      const c = classifyExerciseLoading(ex.requiredEquipment)
      const existing = map.get(ex.exerciseId)
      if (existing) {
        existing.sessions.add(session.id)
        existing.classifications.push(c)
      } else {
        map.set(ex.exerciseId, {
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          classifications: [c],
          sessions: new Set([session.id]),
        })
      }
    }
  }

  return Array.from(map.values())
    .map((entry) => ({
      exerciseId: entry.exerciseId,
      exerciseName: entry.exerciseName,
      classification: resolveClassificationAcrossSnapshots(entry.classifications),
      sessionCount: entry.sessions.size,
    }))
    .sort((a, b) => a.exerciseName.localeCompare(b.exerciseName))
}

export function getExerciseProgressAndPRs(
  history: CompletedSessionRecord[],
  exerciseId: string,
  nowMs: number = Date.now()
): { prs: ExercisePRs; sessions: ExerciseSessionEntry[] } {
  const validSessions = history
    .map((s) => ({ session: s, time: parseValidPastTimestamp(s.completedAt, nowMs) }))
    .filter((item): item is { session: CompletedSessionRecord; time: number } => item.time !== null)
    .sort((a, b) => b.time - a.time)

  const classifications: ExerciseLoadingClassification[] = []
  const matchingEntries: {
    session: CompletedSessionRecord
    workingSets: SessionSetRecord[]
  }[] = []

  for (const { session } of validSessions) {
    const matchingExercises = session.exercises.filter((ex) => ex.exerciseId === exerciseId)
    if (matchingExercises.length === 0) continue

    const workingSets: SessionSetRecord[] = []
    for (const ex of matchingExercises) {
      const valid = ex.sets.filter(isValidWorkingSet)
      if (valid.length > 0) {
        classifications.push(classifyExerciseLoading(ex.requiredEquipment))
        workingSets.push(...valid)
      }
    }

    if (workingSets.length > 0) {
      matchingEntries.push({ session, workingSets })
    }
  }

  const classification = resolveClassificationAcrossSnapshots(classifications)
  let maxWeight: number | null = null
  let maxReps: { reps: number; weight: number } | null = null
  let bestSetVolume: { volume: number; weight: number; reps: number } | null = null
  const sessions: ExerciseSessionEntry[] = []

  for (const { session, workingSets } of matchingEntries) {
    const weightUnit = session.weightUnit ?? 'kg'
    for (const s of workingSets) {
      const w = typeof s.weight === 'number' && Number.isFinite(s.weight) ? s.weight : 0

      if (!maxReps || s.reps > maxReps.reps || (s.reps === maxReps.reps && w > maxReps.weight)) {
        maxReps = { reps: s.reps, weight: w }
      }

      if (classification === 'weighted' && w > 0) {
        if (maxWeight === null || w > maxWeight) {
          maxWeight = w
        }
        const vol = w * s.reps
        if (!bestSetVolume || vol > bestSetVolume.volume) {
          bestSetVolume = { volume: vol, weight: w, reps: s.reps }
        }
      }
    }

    sessions.push({
      sessionId: session.id,
      completedAt: session.completedAt,
      dayName: session.dayName,
      weightUnit,
      workingSets,
    })
  }

  return {
    prs: {
      classification,
      weightUnit: 'kg',
      maxWeight: classification === 'weighted' ? maxWeight : null,
      maxReps,
      bestSetVolume: classification === 'weighted' ? bestSetVolume : null,
    },
    sessions,
  }
}

export function getRecentMuscleActivity(
  history: CompletedSessionRecord[],
  exercisesMap: Map<string, Exercise>,
  nowMs: number = Date.now()
): MuscleActivitySummary[] {
  const sevenDaysAgo = nowMs - 7 * MS_PER_DAY
  const muscleMap = new Map<
    MuscleGroupId,
    {
      lastTrainedTime: number
      lastTrainedAt: string
      sessions7d: Set<string>
      primary7d: Set<string>
      secondary7d: Set<string>
    }
  >()

  const ensureMuscle = (m: MuscleGroupId, time: number, completedAt: string) => {
    const existing = muscleMap.get(m)
    if (existing) {
      if (time > existing.lastTrainedTime) {
        existing.lastTrainedTime = time
        existing.lastTrainedAt = completedAt
      }
      return existing
    }
    const entry = {
      lastTrainedTime: time,
      lastTrainedAt: completedAt,
      sessions7d: new Set<string>(),
      primary7d: new Set<string>(),
      secondary7d: new Set<string>(),
    }
    muscleMap.set(m, entry)
    return entry
  }

  for (const session of history) {
    const t = parseValidPastTimestamp(session.completedAt, nowMs)
    if (t === null) continue
    const inLast7Days = t >= sevenDaysAgo

    for (const ex of session.exercises) {
      if (!ex.sets.some(isValidWorkingSet)) continue

      const catalogEx = exercisesMap.get(ex.exerciseId)
      const primary = ex.primaryMuscles ?? catalogEx?.primaryMuscles ?? []
      const secondaryRaw = ex.secondaryMuscles ?? catalogEx?.secondaryMuscles ?? []

      if (primary.length === 0 && secondaryRaw.length === 0) continue

      const primarySet = new Set(primary)
      for (const m of primarySet) {
        const entry = ensureMuscle(m, t, session.completedAt)
        if (inLast7Days) {
          entry.sessions7d.add(session.id)
          entry.primary7d.add(session.id)
        }
      }

      const secondarySet = new Set(secondaryRaw.filter((m) => !primarySet.has(m)))
      for (const m of secondarySet) {
        const entry = ensureMuscle(m, t, session.completedAt)
        if (inLast7Days) {
          entry.sessions7d.add(session.id)
          entry.secondary7d.add(session.id)
        }
      }
    }
  }

  return Array.from(muscleMap.entries())
    .map(([muscle, data]) => ({
      muscle,
      lastTrainedAt: data.lastTrainedAt,
      sessionsLast7Days: data.sessions7d.size,
      primarySessions7d: data.primary7d.size,
      secondarySessions7d: data.secondary7d.size,
    }))
    .sort((a, b) => Date.parse(b.lastTrainedAt) - Date.parse(a.lastTrainedAt))
}
