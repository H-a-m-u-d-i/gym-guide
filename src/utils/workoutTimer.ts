import type { RestTimerState } from '../types/exercise'

export function computeRemainingSeconds(timer: RestTimerState, nowMs = Date.now()): number {
  if (timer.status === 'running' && timer.endTimestamp) {
    return Math.max(0, Math.ceil((timer.endTimestamp - nowMs) / 1000))
  }
  return Math.max(0, timer.remainingSeconds)
}

export function adjustRestTimer(
  timer: RestTimerState,
  deltaSeconds: number,
  nowMs = Date.now()
): RestTimerState {
  if (timer.status === 'running' && timer.endTimestamp) {
    const nextRem = Math.max(0, computeRemainingSeconds(timer, nowMs) + deltaSeconds)
    if (nextRem === 0) {
      return {
        status: 'idle',
        defaultSeconds: timer.defaultSeconds,
        remainingSeconds: 0,
      }
    }
    return {
      ...timer,
      remainingSeconds: nextRem,
      endTimestamp: nowMs + nextRem * 1000,
    }
  }
  const base = timer.status === 'paused' ? timer.remainingSeconds : timer.defaultSeconds
  const nextRem = Math.max(0, base + deltaSeconds)
  return {
    ...timer,
    remainingSeconds: nextRem,
    defaultSeconds: timer.status === 'idle' ? Math.max(15, nextRem) : timer.defaultSeconds,
  }
}

export function computeStopwatchElapsedSeconds(
  startedAtMs: number | null,
  accumulatedMs: number,
  nowMs = Date.now()
): number {
  const runningMs = startedAtMs !== null ? Math.max(0, nowMs - startedAtMs) : 0
  return Math.floor((accumulatedMs + runningMs) / 1000)
}
