// One process-wide rate limiter per API, and retries that honour the server's own wait time.
//
// Keenable (docs.keenable.ai/rate-limits): with a key, 10 requests/s per ORGANIZATION across search, fetch and
// Time Machine together (Time Machine also has its own 20/s inside it, so the org limit is the one we reach);
// the Monitors API has a separate 120/min. Every Keenable call in this process waits for a slot here instead
// of failing. Other processes on the same key (the evaluation CLI) are not counted: their 429s are retried.

/**
 * At most `max` starts in any sliding `windowMs`, spaced evenly (one start per windowMs/max), so requests reach
 * the server spread out, not in bursts that network jitter could squeeze into one second. Callers queue (FIFO)
 * instead of failing.
 */
/** A queued caller's deadline passed before a slot opened (the caller's whole wait budget covers queue time; R2). */
export class RateLimitWaitError extends Error {
  constructor(name: string, waitedMs: number) {
    super(`${name}: no rate-limit slot within ${(waitedMs / 1000).toFixed(1)} s`)
    this.name = 'RateLimitWaitError'
  }
}

interface Waiter {
  resolve: () => void
  timer?: ReturnType<typeof setTimeout>
}

export class RateLimiter {
  private starts: number[] = []
  private queue: Waiter[] = []
  private timer: ReturnType<typeof setTimeout> | undefined
  private pausedUntil = 0

  constructor(
    readonly name: string,
    readonly max: number,
    readonly windowMs: number,
    private now: () => number = Date.now,
    /** Minimum time between two starts; default windowMs/max (evenly spaced). Smaller allows bursts within the window. */
    private gapMs?: number,
  ) {}

  /** Resolves when a request may start. With `deadlineMs` (epoch ms) a caller still queued then is rejected with
   *  RateLimitWaitError and leaves the queue, so a long pause cannot hold it past its own budget. */
  acquire(deadlineMs?: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const t0 = this.now()
      const w: Waiter = { resolve }
      if (deadlineMs !== undefined) {
        const left = deadlineMs - t0
        const expire = () => {
          const i = this.queue.indexOf(w)
          if (i < 0) return
          this.queue.splice(i, 1)
          reject(new RateLimitWaitError(this.name, this.now() - t0))
        }
        if (left <= 0) {
          this.queue.push(w)
          this.pump() // may start it at once
          expire()
          return
        }
        w.timer = setTimeout(expire, left)
      }
      this.queue.push(w)
      this.pump()
    })
  }

  /** After a 429: hold every queued request until `untilMs` (the server said so). */
  pauseUntil(untilMs: number): void {
    if (untilMs > this.pausedUntil) this.pausedUntil = untilMs
    this.pump()
  }

  get waiting(): number {
    return this.queue.length
  }

  private pump(): void {
    if (this.timer) return
    for (;;) {
      if (!this.queue.length) return
      const t = this.now()
      this.starts = this.starts.filter((s) => s > t - this.windowMs)
      const gap = this.gapMs ?? this.windowMs / this.max
      const last = this.starts[this.starts.length - 1]
      let wait = 0
      if (t < this.pausedUntil) wait = this.pausedUntil - t
      else if (this.starts.length >= this.max) wait = this.starts[0] + this.windowMs - t + 1
      else if (last !== undefined && t - last < gap) wait = Math.ceil(last + gap - t)
      if (wait > 0) {
        this.timer = setTimeout(() => {
          this.timer = undefined
          this.pump()
        }, wait)
        return
      }
      this.starts.push(t)
      const w = this.queue.shift()!
      if (w.timer) clearTimeout(w.timer)
      w.resolve()
    }
  }
}

/** How long a 429 asks us to wait, in ms from now: Keenable's "Wait until <ISO>", `retry_after_seconds`, or Retry-After. */
export function retryAfterMs(message: string | undefined, body: any, header: string | null | undefined, now = Date.now()): number | undefined {
  const m = /wait until\s+(\d{4}-\d{2}-\d{2}T[0-9:.]+Z)/i.exec(message ?? '')
  if (m) {
    const t = Date.parse(m[1])
    if (Number.isFinite(t)) return Math.max(0, t - now)
  }
  const s = Number(body?.retry_after_seconds)
  if (Number.isFinite(s) && s >= 0 && body?.retry_after_seconds !== undefined && body?.retry_after_seconds !== null) return s * 1000
  const resets = body?.limit?.resets_at
  if (typeof resets === 'string' && Number.isFinite(Date.parse(resets))) return Math.max(0, Date.parse(resets) - now)
  if (header) {
    const n = Number(header)
    if (Number.isFinite(n)) return Math.max(0, n * 1000)
    const d = Date.parse(header)
    if (Number.isFinite(d)) return Math.max(0, d - now)
  }
  return undefined
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Process-wide retry counter (the burst test and the run summary read it). */
export const retryStats = { keenable429: 0, keenableOther: 0, keenableGaveUp: 0, verda429: 0, verdaOther: 0 }
