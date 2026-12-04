// Public site (tervas.app through the Cloudflare tunnel): customer check and the per-IP rate limit for POST /api/verify.
// The host/path guard is tunnelBlocked in server/monitors.ts.
import { envFileFirst } from './env.ts'
import { PUBLIC_CUSTOMER_ID, PUBLIC_VISITOR_PREFIX } from './credits.ts'
import { currentVisitorSession } from './session.ts'

/** The owner's switch for the public site: PUBLIC_SITE=on in .env, read from the file first and fresh (cached ~2 s),
 *  so flipping it either way needs no restart; process.env only when there is no .env or no PUBLIC_SITE in it.
 *  Off (the default): through the tunnel only signed webhooks on hooks.* get in; tervas.app answers 503 "not public yet". */
export function publicSiteOn(now: number = Date.now(), file?: string): boolean {
  const v = envFileFirst('PUBLIC_SITE', { now, file })
  return (v ?? '').trim().toLowerCase() === 'on'
}

const CREEM_CUSTOMER = /^cust_[A-Za-z0-9]{4,64}$/

/** This browser's own ledger customer (`local-public-<visitor id>`, server/visitor.ts), or the shared public demo
 *  customer when the request carries no visitor session (outside the tunnel middleware, e.g. unit tests). */
export function visitorCustomer(): string {
  const s = currentVisitorSession()
  return s ? `${PUBLIC_VISITOR_PREFIX}${s.visitor}` : PUBLIC_CUSTOMER_ID
}

/**
 * Which customer a request through the tunnel acts for (findings S1, S2). Never another customer:
 * - absent: the buyer whose signed cookie this browser holds, else this browser's own ledger customer (local-public-<id>, no free checks);
 * - 'local-public' or this browser's own local-public-<id>: this browser's own ledger customer;
 * - a CREEM id (cust_...): only with the signed buyer cookie for that same id (set by /api/credits/confirm);
 * - anything else (local-demo, local-eval, another browser's local-public-<id>, a cust_ id without proof): null = 403.
 */
export function publicCustomerFor(customerId: unknown, cookieCustomer?: string): string | null {
  if (customerId === undefined || customerId === null || customerId === '') return cookieCustomer ?? visitorCustomer()
  if (typeof customerId !== 'string') return null
  if (customerId === PUBLIC_CUSTOMER_ID || customerId === visitorCustomer()) return visitorCustomer()
  if (CREEM_CUSTOMER.test(customerId) && cookieCustomer === customerId) return customerId
  return null
}

/** Through the tunnel a request may name only the public demo customer or its own (cookie-proven) CREEM customer. */
export function publicCustomerAllowed(customerId: unknown, cookieCustomer?: string): boolean {
  return publicCustomerFor(customerId, cookieCustomer) !== null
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

