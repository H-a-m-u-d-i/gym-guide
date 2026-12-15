import { describe, it, expect } from 'vitest'
import { SerialSaveQueue } from '../saveQueue'

describe('SerialSaveQueue', () => {
  it('recovers from an earlier failed save when a later full-session save succeeds', async () => {
    let callCount = 0
    const queue = new SerialSaveQueue<string>(async () => {
      callCount++
      if (callCount === 1) throw new Error('Disk full')
    })

    const first = queue.enqueue('v1')
    expect(await first).toBe(false)
    expect(queue.getState().status).toBe('error')
    expect(queue.getState().error).toBe('Disk full')

    const second = queue.enqueue('v2')
    expect(await second).toBe(true)
    expect(queue.getState().status).toBe('saved')
    expect(queue.getState().error).toBeNull()
  })

  it('keeps status as saving while a newer sequence is still pending', async () => {
    let resolveFirst!: () => void
    let resolveSecond!: () => void
    let count = 0

    const queue = new SerialSaveQueue<string>(
      () =>
        new Promise<void>((resolve) => {
          count++
          if (count === 1) resolveFirst = resolve
          else resolveSecond = resolve
        })
    )

    const p1 = queue.enqueue('v1')
    const p2 = queue.enqueue('v2')

    await Promise.resolve()
    resolveFirst()
    await p1
    // Older save finished, but v2 is still pending
    expect(queue.getState().status).toBe('saving')
    expect(queue.getState().persistedSeq).toBe(1)
    expect(queue.getState().requestedSeq).toBe(2)

    await Promise.resolve()
    resolveSecond()
    await p2
    expect(queue.getState().status).toBe('saved')
    expect(await queue.waitForLatest()).toBe(true)
  })

  it('does not let an older failed save overwrite a newer pending save', async () => {
    let rejectFirst!: (err: Error) => void
    let resolveSecond!: () => void
    let count = 0

    const queue = new SerialSaveQueue<string>(
      () =>
        new Promise<void>((resolve, reject) => {
          count++
          if (count === 1) rejectFirst = reject
          else resolveSecond = resolve
        })
    )

    const p1 = queue.enqueue('v1')
    const p2 = queue.enqueue('v2')

    await Promise.resolve()
    rejectFirst(new Error('Older save failed'))
    await p1

    expect(queue.getState().status).toBe('saving')
    expect(queue.getState().requestedSeq).toBe(2)
    expect(queue.getState().persistedSeq).toBe(0)

    await Promise.resolve()
    resolveSecond()
    await p2

    expect(queue.getState().status).toBe('saved')
    expect(queue.getState().error).toBeNull()
    expect(await queue.waitForLatest()).toBe(true)
  })
})
