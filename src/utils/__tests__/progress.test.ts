import { describe, it, expect } from 'vitest'
import type { CompletedSessionRecord, Exercise } from '../../types/exercise'
import {
  classifyExerciseLoading,
  getConsistencySummary,
  getExerciseProgressAndPRs,
  getPerformedExercises,
  getRecentMuscleActivity,
  isValidWorkingSet,
} from '../progress'

const NOW = Date.parse('2026-06-15T12:00:00.000Z')

const SAMPLE_HISTORY: CompletedSessionRecord[] = [
  {
    id: 's1',
    dayName: 'Upper A',
    planName: 'Upper/Lower',
    startedAt: '2026-06-14T10:00:00.000Z',
    completedAt: '2026-06-14T10:45:00.000Z',
    durationSeconds: 2700,
    weightUnit: 'kg',
    exercises: [
      {
        exerciseId: 'db-bench-press',
        exerciseName: 'Dumbbell Bench Press',
        requiredEquipment: ['Dumbbell', 'Bench'],
        primaryMuscles: ['chest'],
        secondaryMuscles: ['front_delts', 'triceps', 'chest'], // chest duplicated in secondary
        targetSets: 3,
        targetReps: '8-12',
        restSeconds: 90,
        sets: [
          { setNumber: 1, reps: 15, weight: 10, isWarmup: true, isCompleted: true },
          { setNumber: 2, reps: 10, weight: 20, isWarmup: false, isCompleted: true },
          { setNumber: 3, reps: 10, weight: 22.5, isWarmup: false, isCompleted: true },
          { setNumber: 4, reps: 12, weight: 25, isWarmup: false, isCompleted: false },
          { setNumber: 5, reps: 0, weight: 25, isWarmup: false, isCompleted: true }, // 0 reps rejected
          { setNumber: 6, reps: Number.NaN, weight: 25, isWarmup: false, isCompleted: true }, // NaN rejected
        ],
      },
      {
        exerciseId: 'push-up',
        exerciseName: 'Push-Up',
        requiredEquipment: ['None'],
        primaryMuscles: ['chest'],
        secondaryMuscles: ['triceps'],
        targetSets: 2,
        targetReps: '10-20',
        restSeconds: 60,
        sets: [
          { setNumber: 1, reps: 18, weight: 0, isWarmup: false, isCompleted: true },
        ],
      },
      {
        exerciseId: 'skipped-ex',
        exerciseName: 'Skipped Exercise',
        requiredEquipment: ['None'],
        primaryMuscles: ['abs'],
        secondaryMuscles: [],
        targetSets: 1,
        targetReps: '10',
        restSeconds: 60,
        sets: [{ setNumber: 1, reps: 10, weight: 0, isWarmup: false, isCompleted: false }],
      },
    ],
  },
  {
    id: 's-future',
    dayName: 'Future Session',
    startedAt: '2099-01-01T10:00:00.000Z',
    completedAt: '2099-01-01T10:30:00.000Z',
    durationSeconds: 1800,
    exercises: [
      {
        exerciseId: 'push-up',
        exerciseName: 'Push-Up',
        requiredEquipment: ['None'],
        targetSets: 1,
        targetReps: '10',
        restSeconds: 60,
        sets: [{ setNumber: 1, reps: 99, weight: 0, isWarmup: false, isCompleted: true }],
      },
    ],
  },
  {
    id: 's-invalid-date',
    dayName: 'Malformed Date',
    startedAt: 'not-a-date',
    completedAt: 'not-a-date',
    durationSeconds: 1800,
    exercises: [],
  },
]

describe('Phase 6: Progress, PRs & Recovery Calculations', () => {
  it('validates working sets strictly (excludes warm-up, incomplete, zero/negative/NaN reps)', () => {
    expect(isValidWorkingSet({ setNumber: 1, reps: 10, weight: 0, isWarmup: false, isCompleted: true })).toBe(true)
    expect(isValidWorkingSet({ setNumber: 1, reps: 10, weight: 10, isWarmup: true, isCompleted: true })).toBe(false)
    expect(isValidWorkingSet({ setNumber: 1, reps: 10, weight: 10, isWarmup: false, isCompleted: false })).toBe(false)
    expect(isValidWorkingSet({ setNumber: 1, reps: 0, weight: 10, isWarmup: false, isCompleted: true })).toBe(false)
    expect(isValidWorkingSet({ setNumber: 1, reps: -5, weight: 10, isWarmup: false, isCompleted: true })).toBe(false)
    expect(isValidWorkingSet({ setNumber: 1, reps: Number.NaN, weight: 10, isWarmup: false, isCompleted: true })).toBe(false)
  })

  it('excludes exercises with no valid working sets from getPerformedExercises', () => {
    const performed = getPerformedExercises(SAMPLE_HISTORY, NOW)
    const ids = performed.map((p) => p.exerciseId)
    expect(ids).toContain('db-bench-press')
    expect(ids).toContain('push-up')
    expect(ids).not.toContain('skipped-ex')
  })

  it('classifies conflicting or missing equipment metadata as uncertain', () => {
    expect(classifyExerciseLoading(['None'])).toBe('bodyweight')
    expect(classifyExerciseLoading(['Dumbbell', 'Bench'])).toBe('weighted')
    expect(classifyExerciseLoading([])).toBe('uncertain')

    const conflictingHistory: CompletedSessionRecord[] = [
      {
        id: 'c1',
        dayName: 'D1',
        startedAt: '2026-06-10T10:00:00.000Z',
        completedAt: '2026-06-10T10:30:00.000Z',
        durationSeconds: 1800,
        exercises: [
          {
            exerciseId: 'ex-conflict',
            exerciseName: 'Conflict Ex',
            requiredEquipment: ['None'],
            targetSets: 1,
            targetReps: '10',
            restSeconds: 60,
            sets: [{ setNumber: 1, reps: 10, weight: 0, isWarmup: false, isCompleted: true }],
          },
        ],
      },
      {
        id: 'c2',
        dayName: 'D2',
        startedAt: '2026-06-11T10:00:00.000Z',
        completedAt: '2026-06-11T10:30:00.000Z',
        durationSeconds: 1800,
        exercises: [
          {
            exerciseId: 'ex-conflict',
            exerciseName: 'Conflict Ex',
            requiredEquipment: ['Dumbbell'],
            targetSets: 1,
            targetReps: '10',
            restSeconds: 60,
            sets: [{ setNumber: 1, reps: 12, weight: 15, isWarmup: false, isCompleted: true }],
          },
        ],
      },
    ]

    const result = getExerciseProgressAndPRs(conflictingHistory, 'ex-conflict', NOW)
    expect(result.prs.classification).toBe('uncertain')
    expect(result.prs.maxWeight).toBeNull()
    expect(result.prs.maxReps).toEqual({ reps: 12, weight: 15 })
  })

  it('excludes invalid and future dates from consistency and PRs', () => {
    const summary = getConsistencySummary(SAMPLE_HISTORY, NOW)
    expect(summary.total).toBe(1)
    expect(summary.last7Days).toBe(1)
    expect(summary.last30Days).toBe(1)

    const bw = getExerciseProgressAndPRs(SAMPLE_HISTORY, 'push-up', NOW)
    expect(bw.prs.maxReps).toEqual({ reps: 18, weight: 0 }) // Future 99-rep set excluded
  })

  it('does not double-count a muscle listed in both primary and secondary for the same exercise', () => {
    const emptyMap = new Map<string, Exercise>()
    const activity = getRecentMuscleActivity(SAMPLE_HISTORY, emptyMap, NOW)

    const chest = activity.find((m) => m.muscle === 'chest')
    expect(chest).toBeDefined()
    expect(chest?.sessionsLast7Days).toBe(1)
    expect(chest?.primarySessions7d).toBe(1)
    expect(chest?.secondarySessions7d).toBe(0)
  })
})
