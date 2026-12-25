import { describe, it, expect } from 'vitest'
import { DEFAULT_USER_PROFILE } from '../../db/database'
import { CURATED_EXERCISES } from '../../data/exercises'
import {
  analyzeAndGeneratePlan,
  computeProfileFingerprint,
  diffProfileSettings,
  estimateDayDurationMinutes,
} from '../planGenerator'

describe('Phase 10: Profile-Driven Personalized Plan Generator', () => {
  it('produces deterministic profile fingerprints and detects changed settings', () => {
    const base = { ...DEFAULT_USER_PROFILE, goal: 'Muscle Growth' as const }
    const changed = { ...base, goal: 'Strength' as const, daysPerWeek: 4 }

    expect(computeProfileFingerprint(base)).toBe(computeProfileFingerprint({ ...base }))
    expect(computeProfileFingerprint(base)).not.toBe(computeProfileFingerprint(changed))
    expect(diffProfileSettings(base, changed)).toEqual(['primary goal', 'training days/week'])
  })

  it('generates a deterministic draft plan offline without mutating existing data', () => {
    const profile = {
      ...DEFAULT_USER_PROFILE,
      environment: 'Bodyweight' as const,
      daysPerWeek: 3,
      durationMinutes: 30,
    }

    const r1 = analyzeAndGeneratePlan(profile, CURATED_EXERCISES, [])
    const r2 = analyzeAndGeneratePlan(profile, CURATED_EXERCISES, [])

    expect(r1.hasHistory).toBe(false)
    expect(r1.plan.isActive).toBe(false)
    expect(r1.plan.days).toHaveLength(3)
    expect(r1.plan.days[0].exercises.map((e) => e.exerciseId)).toEqual(
      r2.plan.days[0].exercises.map((e) => e.exerciseId)
    )
    expect(estimateDayDurationMinutes(r1.plan.days[0])).toBeGreaterThan(0)
  })
})
