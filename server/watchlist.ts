// Watchlist (train round 2026-12-04): approved merchants under Keenable Monitors and the alerts their findings raise.
// An alert is derived from a monitor finding (kind 'site_changed'); its id is stable (from the finding's flag id) and
// its due time is at + 72 h. Review status lives in data/runtime/watch-reviews.json (gitignored, never committed).
import type { Context } from 'hono'
import { streamSSE } from 'hono/streaming'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Flag, MerchantMonitor, WatchAlert } from '../shared/contract.ts'
import { listWatched, monitorEvents, viaTunnel } from './monitors.ts'
import { PublicRateLimiter } from './public.ts'
import { clientIp, ID_MAX, tooMany, trustedIp } from './security.ts'

/** Mastercard scam-merchant monitoring asks acquirers to start investigating within 72 h (contract WatchAlert.dueBy). */
export const ALERT_DUE_MS = 72 * 3600 * 1000

const reviewsFile = () => process.env.WATCH_REVIEWS_FILE ?? join(process.cwd(), 'data', 'runtime', 'watch-reviews.json')

interface ReviewStore {
  reviewed: Record<string, { at: string }> // alert id -> when it was marked reviewed
}

function loadReviews(): ReviewStore {
  const f = reviewsFile()
  if (!existsSync(f)) return { reviewed: {} }
  try {
    const s = JSON.parse(readFileSync(f, 'utf8')) as Partial<ReviewStore>
    return { reviewed: s.reviewed ?? {} }
  } catch {
    return { reviewed: {} }
  }
}

function saveReviews(s: ReviewStore): void {
  const f = reviewsFile()
  mkdirSync(dirname(f), { recursive: true })
  const tmp = `${f}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(s, null, 2))
  renameSync(tmp, f)
}

/** Stable: `al_<verificationId>_F<n>` from the finding's flag id `<verificationId>:F<n>`. */
export const alertId = (flagId: string) => `al_${flagId.replace(/:/g, '_')}`

export function alertOf(m: MerchantMonitor, f: Flag, reviews: ReviewStore = loadReviews()): WatchAlert {
  const id = alertId(f.id)
  const at = Number.isFinite(Date.parse(f.at)) ? f.at : m.since
  return {
    id,
    domain: m.domain,
    verificationId: m.verificationId,
    at,
    dueBy: new Date(Date.parse(at) + ALERT_DUE_MS).toISOString(),
    kind: f.kind === 'adverse_media' ? 'adverse_media' : 'site_changed',
    severity: f.severity,
    title: f.title,
    ...(f.detail ? { summary: f.detail } : {}),
    status: reviews.reviewed[id] ? 'reviewed' : 'open',
    sources: f.sources ?? [],
  }
}

const ALERT_KINDS = new Set(['site_changed', 'adverse_media'])

/**
 * Which domains the public forest and watchlist may show (owner 2026-12-04: paying customers' merchants are never
 * shown to other visitors). Showcase = the frozen demo cases (data/cases), the demo merchant (DEMO_MERCHANT_URL) and
 * PUBLIC_WATCH_DOMAINS (comma-separated). Everything else stays private to its buyer.
 */
export function isShowcaseDomain(domain: string): boolean {
  const d = domain.toLowerCase()
  const extra = (process.env.PUBLIC_WATCH_DOMAINS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  if (extra.includes(d)) return true
  try {
    if (process.env.DEMO_MERCHANT_URL && new URL(process.env.DEMO_MERCHANT_URL).hostname.toLowerCase() === d) return true
  } catch {
    /* bad URL: ignore */
  }
  const casesDir = process.env.CASES_DIR ?? join(process.cwd(), 'data', 'cases')
  try {
    return readdirSync(casesDir).some((f) => f.startsWith(`v_${d}_`) && f.endsWith('.json'))
  } catch {
    return false
  }
}

/** Watched merchants the public may see (see isShowcaseDomain). */
export function listShowcaseWatched(): MerchantMonitor[] {
  return listWatched().filter((m) => isShowcaseDomain(m.domain))
}

/** Every public alert, newest first. */
export function listAlerts(): WatchAlert[] {
  const reviews = loadReviews()
  return listShowcaseWatched()
    .flatMap((m) => (m.findings ?? []).filter((f) => ALERT_KINDS.has(f.kind)).map((f) => alertOf(m, f, reviews)))
    .sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
}

export function getWatchlist(): { merchants: MerchantMonitor[]; alerts: WatchAlert[] } {
  const merchants = listShowcaseWatched().sort((a, b) => a.domain.localeCompare(b.domain))
  return { merchants, alerts: listAlerts() }
}

/** Marks the alert reviewed (idempotent) and returns it; undefined for an unknown id. */
export function reviewAlert(id: string, now: Date = new Date()): WatchAlert | undefined {
  if (!listAlerts().some((a) => a.id === id)) return undefined
  const s = loadReviews()
  if (!s.reviewed[id]) {
    s.reviewed[id] = { at: now.toISOString() }
    saveReviews(s)
  }
  return listAlerts().find((a) => a.id === id)
}

/** New alerts as monitors.ts records them (webhook, check now, replay). Returns the unsubscribe function. */
export function onAlert(cb: (a: WatchAlert) => void): () => void {
  const listener = (m: MerchantMonitor, f: Flag) => {
    if (ALERT_KINDS.has(f.kind)) cb(alertOf(m, f))
  }
  monitorEvents.on('finding', listener)
  return () => monitorEvents.off('finding', listener)
}

// ---------- HTTP handlers (mounted in server/index.ts) ----------

// Through the tunnel: like the decision POST (20 per IP per 10 min, 200 in all); localhost is never limited.
const reviewLimiter = new PublicRateLimiter(20, 10 * 60_000, 200, 10 * 60_000)
export const HEARTBEAT_MS = 15_000

export function handleWatchlist(c: Context) {
  return c.json(getWatchlist())
}

export function handleReview(c: Context) {
  const header = (n: string) => c.req.header(n)
  if (viaTunnel(header) && !trustedIp(clientIp(c))) {
    const r = reviewLimiter.take(clientIp(c))
    if (!r.ok) return tooMany(c, r.retryAfterS)
  }
  const id = c.req.param('id') ?? ''
  if (id.length > ID_MAX) return c.json({ error: 'not a valid id' }, 400)
  const a = reviewAlert(id)
  return a ? c.json(a) : c.json({ error: 'not found' }, 404)
}

// Open SSE streams: at most SSE_PER_IP per visitor through the tunnel and SSE_TOTAL in all (each holds a socket).
export const SSE_PER_IP = 3
export const SSE_TOTAL = 200
const sseOpen = new Map<string, number>()
let sseTotal = 0

export function handleWatchEvents(c: Context) {
  const header = (n: string) => c.req.header(n)
  const ip = viaTunnel(header) && !trustedIp(clientIp(c)) ? clientIp(c) : undefined
  if (ip !== undefined && ((sseOpen.get(ip) ?? 0) >= SSE_PER_IP || sseTotal >= SSE_TOTAL)) return tooMany(c, 60)
  if (ip !== undefined) {
    sseOpen.set(ip, (sseOpen.get(ip) ?? 0) + 1)
    sseTotal++
  }
  let released = false
  const release = () => {
    if (released || ip === undefined) return
    released = true
    const n = (sseOpen.get(ip) ?? 1) - 1
    if (n > 0) sseOpen.set(ip, n)
    else sseOpen.delete(ip)
    sseTotal--
  }
  return streamSSE(c, async (stream) => {
    const queue: WatchAlert[] = []
    let wake: (() => void) | undefined
    let closed = false
    // Public stream: only showcase merchants, like GET /api/watchlist. A buyer's own watched merchants never go to other visitors.
    const off = onAlert((a) => {
      if (!isShowcaseDomain(a.domain)) return
      queue.push(a)
      wake?.()
    })
    const beat = setInterval(() => {
      stream.write(': heartbeat\n\n').catch(() => undefined)
    }, HEARTBEAT_MS)
    stream.onAbort(() => {
      closed = true
      off()
      clearInterval(beat)
      release()
      wake?.()
    })
    while (!closed) {
      if (!queue.length) await new Promise<void>((r) => (wake = r))
      wake = undefined
      const a = queue.shift()
      if (!a) continue
      await stream.writeSSE({ id: a.id, data: JSON.stringify(a) })
    }
    off()
    clearInterval(beat)
    release()
  })
}
