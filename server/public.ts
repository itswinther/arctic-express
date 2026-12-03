// Public site (tervas.app through the Cloudflare tunnel): customer check and the per-IP rate limit for POST /api/verify.
// The host/path guard is tunnelBlocked in server/monitors.ts.

/** Through the tunnel a request may name only the local demo customer or a CREEM customer (cust_...); absent = local-demo. */
export function publicCustomerAllowed(customerId: unknown): boolean {
  if (customerId === undefined || customerId === null || customerId === '') return true
  if (typeof customerId !== 'string') return false
  return customerId === 'local-demo' || /^cust_[A-Za-z0-9]{4,64}$/.test(customerId)
}

export type RateDecision = { ok: true } | { ok: false; retryAfterS: number }

/** Sliding-window limiter: perIp starts per ipWindowMs for each IP, and global starts per globalWindowMs in total. */
export class PublicRateLimiter {
  private byIp = new Map<string, number[]>()
  private all: number[] = []
  constructor(
    private perIp = 3,
    private ipWindowMs = 10 * 60_000,
    private global = 30,
    private globalWindowMs = 60 * 60_000,
    private now: () => number = Date.now,
  ) {}

  /** Records the attempt when allowed. */
  take(ip: string): RateDecision {
    const t = this.now()
    const mine = (this.byIp.get(ip) ?? []).filter((x) => x > t - this.ipWindowMs)
    this.all = this.all.filter((x) => x > t - this.globalWindowMs)
    let wait = 0
    if (mine.length >= this.perIp) wait = Math.max(wait, mine[0] + this.ipWindowMs - t)
    if (this.all.length >= this.global) wait = Math.max(wait, this.all[0] + this.globalWindowMs - t)
    if (wait > 0) {
      this.byIp.set(ip, mine)
      return { ok: false, retryAfterS: Math.max(1, Math.ceil(wait / 1000)) }
    }
    mine.push(t)
    this.all.push(t)
    this.byIp.set(ip, mine)
    if (this.byIp.size > 5000) for (const [k, v] of this.byIp) if (!v.some((x) => x > t - this.ipWindowMs)) this.byIp.delete(k)
    return { ok: true }
  }
}
