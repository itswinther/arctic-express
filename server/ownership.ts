// Accounts rung 2: my checks only (spec: agent-chat research/2026-12-04-accounts-spec.md, "Ownership").
// Through the tunnel (the public site) every check belongs to the account that paid for it; the payer is already in the
// credits ledger (server/credits.ts: creemCharges / localLedger, keyed by run id), so no run file needs a new field.
// - Example cases are readable by everyone and writable by no one: the frozen cases in data/cases/ and the evaluation
//   runs (paid by local-eval; the proof page and the forest show them).
// - Anyone else's check answers 404 (not 403), so its existence does not leak.
// - Running a check needs a signed-in account (401 sign_in_required): the shared local-public wallet is retired here.
// Local requests (the owner's laptop, the evaluation, the stage demo on localhost) are never restricted by this file.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Context, MiddlewareHandler } from 'hono'
import { EVAL_CUSTOMER_ID, LedgerUnreadableError, runtimeState } from './credits.ts'
import { getMonitor, viaTunnel } from './monitors.ts'
import { buyerFromCookie } from './session.ts'

const casesDir = () => join(process.cwd(), 'data', 'cases')
let frozenCache: { at: number; ids: Set<string> } | undefined
/** Ids of the frozen example cases (data/cases/*.json), re-read at most every 10 s. */
export function frozenCaseIds(now = Date.now()): Set<string> {
  if (frozenCache && now - frozenCache.at < 10_000) return frozenCache.ids
  const ids = new Set<string>()
  const dir = casesDir()
  if (existsSync(dir))
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      try {
        const id = (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { id?: string }).id
        if (id) ids.add(id)
      } catch {
        // a broken case file is not an example
      }
    }
  frozenCache = { at: now, ids }
  return ids
}

/** The account that paid for a run (CREEM charge first, then the local ledger), or undefined when unknown. */
export function ownerOf(runId: string): string | undefined {
  const s = runtimeState()
  const charge = s.creemCharges[runId]
  if (charge) return charge.customerId
  return s.localLedger.find((e) => e.ref === runId && e.delta < 0)?.customerId
}

export type Access = 'example' | 'mine' | 'none'
export function accessTo(runId: string, buyer: string | undefined): Access {
  if (frozenCaseIds().has(runId)) return 'example'
  const owner = ownerOf(runId)
  if (owner === EVAL_CUSTOMER_ID) return 'example'
  if (owner && buyer && owner === buyer) return 'mine'
  return 'none'
}

const tunnel = (c: Context) => viaTunnel((n) => c.req.header(n))
const buyerOf = (c: Context) => buyerFromCookie(c.req.header('cookie'))
const notFound = (c: Context) => c.json({ error: 'not found' }, 404)
const RUN_READ = /^\/api\/(?:verify|cases)\/([^/]+)(?:\/(?:events|decision))?$/
const DECISION = /^\/api\/verify\/([^/]+)\/decision$/
const MONITOR = /^\/api\/monitors\/([^/]+)$/
const MONITOR_CHECK = /^\/api\/monitors\/([^/]+)\/check$/

/**
 * One middleware for every /api route (mounted by one line in server/index.ts, after the tunnel guard). Local requests
 * pass untouched. Through the tunnel it enforces the rules above; the routes themselves are unchanged.
 */
export const ownershipGuard: MiddlewareHandler = async (c, next) => {
  if (!tunnel(c)) return next()
  let decided: Response | 'next'
  try {
    decided = await decide(c)
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503) // fail closed (R3)
    throw e
  }
  return decided === 'next' ? next() : decided
}

async function decide(c: Context): Promise<Response | 'next'> {
  const next = () => 'next' as const
  const path = c.req.path
  const m = c.req.method
  const buyer = buyerOf(c)
  if (m === 'POST' && path === '/api/verify') return buyer ? next() : c.json({ error: 'sign_in_required' }, 401)
  if (m === 'GET' && path === '/api/credits') return buyer ? next() : c.json({ error: 'sign_in_required' }, 401)
  if (m === 'GET' && path === '/api/cases/search') return next() // its own rule: public cases + the buyer's own (server/casesearch.ts)
  let hit: RegExpMatchArray | null
  if (m === 'POST' && (hit = path.match(DECISION))) {
    const a = accessTo(decodeURIComponent(hit[1]), buyer)
    if (a === 'none') return notFound(c)
    if (a === 'example') return c.json({ error: 'read_only', reason: 'example cases are read-only' }, 403)
    return next()
  }
  if (m === 'GET' && (hit = path.match(DECISION))) {
    const a = accessTo(decodeURIComponent(hit[1]), buyer)
    if (a === 'none') return notFound(c)
    if (a === 'example') return c.json(null) // no Approve on an example for visitors
    return next()
  }
  if ((m === 'GET' || m === 'HEAD') && (hit = path.match(RUN_READ))) return accessTo(decodeURIComponent(hit[1]), buyer) === 'none' ? notFound(c) : next()
  if (m === 'POST' && path === '/api/monitors') {
    const body = (await c.req.raw.clone().json().catch(() => ({}))) as { verificationId?: unknown }
    const id = typeof body?.verificationId === 'string' ? body.verificationId : ''
    const a = accessTo(id, buyer)
    if (a === 'none') return notFound(c)
    if (a === 'example') return c.json({ error: 'read_only', reason: 'example cases are read-only' }, 403)
    return next()
  }
  if ((hit = path.match(MONITOR_CHECK)) || (hit = path.match(MONITOR))) {
    // A watched merchant is shown, and checked, only for the account whose check it watches.
    const mon = getMonitor(decodeURIComponent(hit[1]))
    const mine = !!mon && accessTo(mon.verificationId, buyer) === 'mine'
    if (m === 'GET' && MONITOR.test(path)) return mine ? next() : c.json(null)
    if (m === 'POST' && MONITOR_CHECK.test(path)) return mine ? next() : notFound(c)
  }
  return next()
}

/** What this browser may do with a run: read it at all, and decide on it (Approve, Reject, Watch). */
export function accessView(c: Context, runId: string): { access: Access | 'local'; canDecide: boolean } {
  if (!tunnel(c)) return { access: 'local', canDecide: true }
  const a = accessTo(runId, buyerOf(c))
  return { access: a, canDecide: a === 'mine' }
}

/** The signed-in account's own runs, newest first (ids only; the caller loads what it shows). */
export function runsOf(customerId: string): { id: string; at: string }[] {
  const s = runtimeState()
  const out = new Map<string, string>()
  for (const [id, ch] of Object.entries(s.creemCharges)) if (ch.customerId === customerId) out.set(id, ch.at)
  for (const e of s.localLedger) if (e.customerId === customerId && e.delta < 0 && e.reason === 'verification') out.set(e.ref, e.at)
  return [...out].map(([id, at]) => ({ id, at })).sort((a, b) => b.at.localeCompare(a.at))
}
