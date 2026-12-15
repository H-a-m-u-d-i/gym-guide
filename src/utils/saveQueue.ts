export type QueueSaveStatus = 'saved' | 'saving' | 'error'

export interface SaveQueueState {
  status: QueueSaveStatus
  error: string | null
  requestedSeq: number
  persistedSeq: number
}

export class SerialSaveQueue<T> {
  private queue: Promise<boolean> = Promise.resolve(true)
  private requestedSeq = 0
  private persistedSeq = 0
  private status: QueueSaveStatus = 'saved'
  private error: string | null = null
  private persistFn: (snapshot: T) => Promise<void>
  private onStateChange?: (state: SaveQueueState) => void

  constructor(
    persistFn: (snapshot: T) => Promise<void>,
    onStateChange?: (state: SaveQueueState) => void
  ) {
    this.persistFn = persistFn
    this.onStateChange = onStateChange
  }

  private emit() {
    this.onStateChange?.({
      status: this.status,
      error: this.error,
      requestedSeq: this.requestedSeq,
      persistedSeq: this.persistedSeq,
    })
  }

  enqueue(snapshot: T): Promise<boolean> {
    const seq = ++this.requestedSeq
    this.status = 'saving'
    this.emit()

    const run = this.queue.then(async () => {
      try {
        await this.persistFn(snapshot)
        this.persistedSeq = Math.max(this.persistedSeq, seq)
        if (this.persistedSeq === this.requestedSeq) {
          this.status = 'saved'
          this.error = null
        }
        this.emit()
        return true
      } catch (err) {
        if (seq === this.requestedSeq) {
          this.status = 'error'
          this.error = err instanceof Error ? err.message : 'Failed to save progress locally.'
          this.emit()
        }
        return false
      }
    })

    this.queue = run
    return run
  }

  async waitForLatest(): Promise<boolean> {
    const ok = await this.queue
    return ok && this.persistedSeq === this.requestedSeq
  }

  getState(): SaveQueueState {
    return {
      status: this.status,
      error: this.error,
      requestedSeq: this.requestedSeq,
      persistedSeq: this.persistedSeq,
    }
  }
}
