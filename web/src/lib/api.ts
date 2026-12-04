// Typed client for the API in shared/contract.ts (`Api`), plus the live-run hook.
// Every call returns a Result: a failure comes back as { ok: false, error }, never as a normal-looking answer.
import { useSession } from '../screens/session'
import { useEffect, useRef, useState } from 'react'
import {
  CREDITS_PER_VERIFICATION,
  type AgentEvent,
  type AgentStep,
  type Batch,
  type BatchCreated,
  type CaseAudit,
  type CaseDecision,
  type CreditBalance,
  type DecisionKind,
  type HistorySource,
  type SweepSample,
  type Verification,
} from '../../../shared/contract.ts'

// ---------- results and errors ----------

export type ApiErrorKind =
  | 'insufficient_credits' // 402: show "Buy <CREDIT_PACK.credits> checks · <CREDIT_PACK.priceEur>"
  | 'credits_unavailable' // 503: the credit ledger (CREEM) could not be read; the run was not started
  | 'checkout_pending' // 409: CREEM says the checkout is not completed yet
  | 'bad_request' // 400: e.g. "not a valid website"
  | 'not_found' // 404
  | 'upstream' // 5xx / 502: CREEM, Keenable or Verda failed
  | 'network' // the API did not answer at all
  | 'rate_limited' // 429 on the public site: too many new checks from this connection; `retryAfterS` says when

export interface ApiError {
  kind: ApiErrorKind
  status?: number
  message: string
  /** Credits left, when the error is about credits. */
  balance?: number
  /** Seconds until a new check may start, when kind is 'rate_limited'. */
  retryAfterS?: number
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError }

function kindFor(status: number, code?: string): ApiErrorKind {
  if (status === 429 || code === 'rate_limited') return 'rate_limited'
  if (status === 402 || code === 'insufficient_credits') return 'insufficient_credits'
  if (code === 'credits_unavailable') return 'credits_unavailable'
  if (status === 409) return 'checkout_pending'
  if (status === 404) return 'not_found'
  if (status >= 400 && status < 500) return 'bad_request'
  return 'upstream'
}

async function call<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: unknown }): Promise<Result<T>> {
  let res: Response
  try {
    res = await fetch(path, {
      method: init?.method ?? 'GET',
      headers: init?.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch (e) {
    return { ok: false, error: { kind: 'network', message: `The API did not answer (${(e as Error).message})` } }
  }
  let json: any = undefined
  try {
    json = await res.json()
  } catch {
    // non-JSON body (e.g. a proxy error page)
  }
  if (!res.ok) {
    const code = typeof json?.error === 'string' ? json.error : undefined
    return {
      ok: false,
      error: {
        kind: kindFor(res.status, code),
        status: res.status,
        message: code ?? `HTTP ${res.status}`,
        balance: typeof json?.balance === 'number' ? json.balance : undefined,
        retryAfterS: typeof json?.retryAfterS === 'number' ? json.retryAfterS : Number(res.headers.get('retry-after')) || undefined,
      },
    }
  }
  if (json === undefined) return { ok: false, error: { kind: 'upstream', status: res.status, message: 'The API returned no JSON' } }
  return { ok: true, data: json as T }
}

// ---------- endpoints ----------

export const getHealth = () => call<{ ok: true; historySource: HistorySource }>('/api/health')

/** Frozen, committed verifications (data/cases/*.json). */
export const getCases = () => call<Verification[]>('/api/cases')

/** A frozen case by id. Falls back to a live run of that id (GET /api/verify/:id). */
export async function getCase(id: string): Promise<Result<Verification>> {
  const r = await call<Verification>(`/api/cases/${encodeURIComponent(id)}`)
  if (r.ok || r.error.kind !== 'not_found') return r
  return call<Verification>(`/api/verify/${encodeURIComponent(id)}`)
}

export const getVerification = (id: string) => call<Verification>(`/api/verify/${encodeURIComponent(id)}`)

/** On the public site a balance needs a signed-in account (server/ownership.ts answers 401). Ask only when signed in,
 *  so a first-time visitor's console stays free of 401s; locally (the operator's ledger) always ask. */
let sessionOnce: Promise<void> | null = null
const isLocalHost = () => typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
/** On the public site, the signed-out answer without asking the server (so no red 401 in the console); null = go ahead.
 *  Every caller already treats 'sign_in_required' as "open /signin". */
export async function signInGate(): Promise<{ ok: false; error: ApiError } | null> {
  if (isLocalHost()) return null
  const s = useSession.getState()
  if (!s.loaded) await (sessionOnce ??= s.refresh())
  return useSession.getState().me ? null : { ok: false, error: { kind: 'bad_request', status: 401, message: 'sign_in_required' } }
}
export const getCredits = async (customerId?: string): Promise<Result<CreditBalance>> => {
  const gate = await signInGate()
  if (gate) return gate
  return call<CreditBalance>(`/api/credits${customerId ? `?customerId=${encodeURIComponent(customerId)}` : ''}`)
}

/**
 * Start a live check (1 credit), paid from this browser's own balance (every visitor starts at 0 and buys checks).
 * Out of credits → { ok: false, error: { kind: 'insufficient_credits', balance } } (server 402; local-demo is blocked at 0 too).
 */
export async function startVerify(url: string, customerId?: string): Promise<Result<{ id: string }>> {
  const gate = await signInGate()
  if (gate) return gate
  return call<{ id: string }>('/api/verify', { method: 'POST', body: customerId ? { url, customerId } : { url } })
}

/** Credits needed for one check (for the "Run check (1 credit)" label). */
export const CHECK_COST = CREDITS_PER_VERIFICATION

/** Create a CREEM checkout for `credits` credits (VAT added by CREEM); the caller redirects to `checkoutUrl`. */
export const startCheckout = async (credits?: number, customerId?: string): Promise<Result<{ checkoutUrl: string }>> =>
  (await signInGate()) ??
  call<{ checkoutUrl: string }>('/api/credits/checkout', { method: 'POST', body: { ...(customerId ? { customerId } : {}), ...(credits ? { credits } : {}) } })

/** After CREEM redirects back to /credits/return?checkout_id=…: verify with CREEM and grant the pack. */
export const confirmCheckout = (checkoutId: string) => call<CreditBalance>('/api/credits/confirm', { method: 'POST', body: { checkoutId } })

/** Dev only: restore the local demo ledger (default 'local-demo'). Never touches CREEM. */
export const resetCredits = (customerId?: string) =>
  call<CreditBalance>('/api/credits/reset', { method: 'POST', body: customerId ? { customerId } : {} })

/**
 * Dev only: stop watching a domain (DELETE /api/monitors/:domain → 204, also when not watched), so a rehearsal starts
 * unwatched. 404 (endpoint missing or production) also counts as done; any other failure is reported, never thrown.
 */
export async function unwatchMonitor(domain: string): Promise<Result<null>> {
  try {
    const res = await fetch(`/api/monitors/${encodeURIComponent(domain)}`, { method: 'DELETE' })
    if (res.ok || res.status === 404) return { ok: true, data: null }
    return { ok: false, error: { kind: kindFor(res.status), status: res.status, message: `HTTP ${res.status}` } }
  } catch (e) {
    return { ok: false, error: { kind: 'network', message: `The API did not answer (${(e as Error).message})` } }
  }
}

/** The analyst's stored decision on a case; null when none is recorded. 404 = the endpoint or run is unknown (callers fall back to local state). */
export const getDecision = (id: string) => call<CaseDecision | null>(`/api/verify/${encodeURIComponent(id)}/decision`)

/** Evidence fingerprint (stored vs now) and this browser's decisions against it (server/audit.ts). */
export const getAudit = (id: string) => call<CaseAudit>(`/api/verify/${encodeURIComponent(id)}/audit`)

/** Record (replace) the analyst's decision; the server's record comes back and drives the audit line. */
export const postDecision = (id: string, decision: DecisionKind, note?: string) =>
  call<CaseDecision>(`/api/verify/${encodeURIComponent(id)}/decision`, { method: 'POST', body: note ? { decision, note } : { decision } })

/** Reads the checkout id CREEM appends to the success URL (checkout_id, or checkoutId). */
export function checkoutIdFromUrl(search: string = typeof window !== 'undefined' ? window.location.search : ''): string | null {
  const p = new URLSearchParams(search)
  return p.get('checkout_id') ?? p.get('checkoutId')
}

// ---------- live run ----------

export type RunStatus = 'idle' | 'running' | 'done' | 'error'

export interface RunState {
  /** Assembled from the events while running (layers and flags appear as they arrive); the final record when done. */
  verification: Verification | null
  events: AgentEvent[]
  status: RunStatus
  /** Why the run failed; partial results stay in `verification`. */
  error: string | null
  /** Steps the run has reached, in order (feed to checkRows(v, { running, reached })). */
  reached: AgentStep[]
}

const IDLE: RunState = { verification: null, events: [], status: 'idle', error: null, reached: [] }

/** Apply one event to the live verification (pure; exported for tests). */
export function applyEvent(v: Verification, e: AgentEvent): Verification {
  let next = v
  if (e.layer && !v.layers.some((l) => l.id === e.layer!.id)) {
    const layers = [...v.layers, e.layer].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
    next = { ...next, layers, firstSeenAt: layers[0]?.capturedAt }
  }
  if (e.flag && !v.flags.some((f) => f.id === e.flag!.id)) {
    const flag = e.flag
    next = {
      ...next,
      flags: [...next.flags, flag],
      layers: next.layers.map((l) => (flag.sources.some((s) => s.capturedAt === l.capturedAt) || l.capturedAt === flag.at) && !l.flagIds.includes(flag.id) ? { ...l, flagIds: [...l.flagIds, flag.id] } : l),
    }
  }
  return next
}

function blankRun(id: string, at: string): Verification {
  return {
    id,
    domain: id.replace(/^v_/, '').replace(/_\d{12}(_\d+)?$/, ''),
    requestedAt: at,
    status: 'running',
    historySource: 'time-machine',
    layers: [],
    flags: [],
    riskBand: 'no_findings',
    memo: '',
    model: '',
    economics: { keenableCalls: 0, timeMachineCalls: 0, verdaPromptTokens: 0, verdaCompletionTokens: 0, costEur: 0, priceEur: 0 },
    creditsCharged: 0,
  }
}

/**
 * Streams a live run's AgentEvents over SSE (/api/verify/:id/events, end event `end`), then fetches the final record.
 * Also works for a frozen case id: the stream 404s and the hook falls back to GET /api/verify/:id.
 */
export function useRun(id: string | null | undefined): RunState {
  const [state, setState] = useState<RunState>(IDLE)
  const gen = useRef(0)

  useEffect(() => {
    if (!id) {
      setState(IDLE)
      return
    }
    const my = ++gen.current
    const alive = () => gen.current === my
    let es: EventSource | null = null
    let retries = 0
    let finished = false

    setState({ ...IDLE, status: 'running' })

    // Seed with what the server has so far (a reload mid-run keeps its layers).
    getVerification(id).then((r) => {
      if (!alive() || finished || !r.ok) return
      setState((s) => {
        if (s.status !== 'running') return s
        let v = { ...r.data, layers: [...r.data.layers], flags: [...r.data.flags] }
        for (const e of s.events) v = applyEvent(v, e)
        return { ...s, verification: v }
      })
    })

    const finish = async () => {
      if (finished) return
      finished = true
      es?.close()
      const r = await getVerification(id)
      if (!alive()) return
      setState((s) => {
        if (!r.ok) {
          // Unknown to the server (an API restart drops in-flight runs): keep what we have, or a blank record so the
          // case shows its error state with "Run again" instead of waiting forever.
          const verification = s.verification ?? { ...blankRun(id, new Date().toISOString()), status: 'error' as const }
          return { ...s, verification, status: 'error', error: r.error.kind === 'not_found' ? 'the server no longer has it' : r.error.message }
        }
        const v = r.data
        if (v.status === 'running') {
          // the stream ended but the run did not (server restarted mid-run): keep what we have
          return { ...s, verification: v, status: 'error', error: 'The check stopped before it finished' }
        }
        const reached = v.status === 'done' ? addStep(s.reached, 'done') : addStep(s.reached, 'error')
        return { ...s, verification: v, status: v.status === 'done' ? 'done' : 'error', error: v.status === 'error' ? (v.error ?? 'The check failed') : null, reached }
      })
    }

    const open = () => {
      es = new EventSource(`/api/verify/${encodeURIComponent(id)}/events`)
      es.onmessage = (m) => {
        if (!alive()) return
        retries = 0
        let e: AgentEvent
        try {
          e = JSON.parse(m.data) as AgentEvent
        } catch {
          return
        }
        setState((s) => {
          if (s.events.some((x) => x.seq === e.seq)) return s
          const base = s.verification ?? blankRun(id, e.at)
          return { ...s, events: [...s.events, e], verification: applyEvent(base, e), reached: addStep(s.reached, e.step) }
        })
      }
      es.addEventListener('end', () => void finish())
      es.onerror = () => {
        if (!alive() || finished) return
        es?.close()
        // 404 (frozen case or unknown id) or a dropped connection: ask the server what it has.
        getVerification(id).then((r) => {
          if (!alive() || finished) return
          if (r.ok && r.data.status === 'running' && retries++ < 5) setTimeout(() => alive() && !finished && open(), 1000)
          else void finish()
        })
      }
    }
    open()

    // Backstop to SSE: poll the record every 3 s while running, so a missed `end` or an API restart (run gone, 404)
    // never leaves the case on "Checking…". A network error (API down) keeps polling until it answers.
    const poll = setInterval(() => {
      if (!alive() || finished) return
      getVerification(id).then((r) => {
        if (!alive() || finished) return
        if (r.ok ? r.data.status !== 'running' : r.error.kind === 'not_found') void finish()
      })
    }, 3000)

    return () => {
      finished = true
      gen.current++
      clearInterval(poll)
      es?.close()
    }
  }, [id])

  return state
}

function addStep(reached: AgentStep[], step: AgentStep): AgentStep[] {
  return reached.includes(step) ? reached : [...reached, step]
}

// ---------- Portfolio Sweep and batch checks (server/batch.ts) ----------

/** Portfolio Sweep (PORTFOLIO_SWEEP): CREEM checkout URL; the caller redirects to it. */
export const startSweepCheckout = async (): Promise<Result<{ checkoutUrl: string }>> =>
  (await signInGate()) ?? call<{ checkoutUrl: string }>('/api/sweep/checkout', { method: 'POST', body: {} })

/** POST /api/batch. A 400 or 402 comes back with the server's details (rejected inputs, credits missing). */
export type BatchStartError = ApiError & { rejected?: BatchCreated['rejected']; needed?: number; missing?: number }
export async function startBatch(domains: string[]): Promise<{ ok: true; data: BatchCreated } | { ok: false; error: BatchStartError }> {
  let res: Response
  try {
    res = await fetch('/api/batch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ domains }) })
  } catch (e) {
    return { ok: false, error: { kind: 'network', message: `The API did not answer (${(e as Error).message})` } }
  }
  const json: any = await res.json().catch(() => undefined)
  if (res.ok && json) return { ok: true, data: json as BatchCreated }
  const code = typeof json?.error === 'string' ? json.error : undefined
  return {
    ok: false,
    error: {
      kind: res.ok ? 'upstream' : kindFor(res.status, code),
      status: res.status,
      message: code ?? `HTTP ${res.status}`,
      balance: typeof json?.balance === 'number' ? json.balance : undefined,
      retryAfterS: Number(res.headers.get('retry-after')) || undefined,
      rejected: Array.isArray(json?.rejected) ? json.rejected : undefined,
      needed: typeof json?.needed === 'number' ? json.needed : undefined,
      missing: typeof json?.missing === 'number' ? json.missing : undefined,
    },
  }
}

export const getBatch = (id: string) => call<Batch>(`/api/batch/${encodeURIComponent(id)}`)
export const batchCsvUrl = (id: string) => `/api/batch/${encodeURIComponent(id)}.csv`

/** Public sample of the Portfolio Sweep report (built from the evaluation files in evidence/). */
export const getSweepSample = () => call<SweepSample>('/api/sweep/sample')
export const SWEEP_SAMPLE_CSV_URL = '/api/sweep/sample.csv'
