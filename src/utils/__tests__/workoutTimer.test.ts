import { describe, it, expect } from 'vitest'
import {
  adjustRestTimer,
  computeRemainingSeconds,
  computeStopwatchElapsedSeconds,
} from '../workoutTimer'

describe('Phase 11: Timestamp-Based Workout Timer', () => {
  it('computes accurate remaining countdown seconds across background suspension', () => {
    const now = 1_000_000
    const timer = {
      status: 'running' as const,
      defaultSeconds: 90,
      remainingSeconds: 90,
      endTimestamp: now + 90_000,
    }
    expect(computeRemainingSeconds(timer, now)).toBe(90)
    expect(computeRemainingSeconds(timer, now + 35_000)).toBe(55)
    expect(computeRemainingSeconds(timer, now + 120_000)).toBe(0)
  })

  it('adjusts running and paused rest timers safely (+15s / -15s)', () => {
    const now = 1_000_000
    const running = {
      status: 'running' as const,
      defaultSeconds: 60,
      remainingSeconds: 60,
      endTimestamp: now + 30_000,
    }
    const added = adjustRestTimer(running, 15, now)
    expect(added.remainingSeconds).toBe(45)

    const cleared = adjustRestTimer(running, -60, now)
    expect(cleared.status).toBe('idle')
    expect(cleared.remainingSeconds).toBe(0)
  })

  it('computes stopwatch elapsed time accurately with accumulated paused time', () => {
    const start = 10_000
    expect(computeStopwatchElapsedSeconds(start, 5_000, start + 12_500)).toBe(17)
    expect(computeStopwatchElapsedSeconds(null, 15_000, start + 99_000)).toBe(15)
  })
})
