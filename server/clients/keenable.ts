// Thin typed client for Keenable: search, fetch (with JSON schema), Time Machine versions + fetch.
import { env } from '../env.ts'
import { RateLimiter, retryAfterMs, retryStats, sleep } from './ratelimit.ts'
import { Usage } from './usage.ts'

export class KeenableError extends Error {
  /** For a 429: how long the server asked us to wait. */
  retryAfterMs?: number
  constructor(
    public status: number,
    public code: string | undefined,
    message: string,
  ) {
    super(message)
  }
}

export interface SearchParams {
  query: string
  site?: string
  exclude_domains?: string[]
  published_after?: string
  published_before?: string
  acquired_after?: string
  acquired_before?: string
  max_results?: number
  snippet_max_length?: number
  mode?: 'realtime' | 'pro'
}

export interface SearchResult {
  title: string
  url: string
  snippet?: string
  description?: string
  published_at?: string | null
  acquired_at?: string | null
}

export interface FetchContent {
  max_chars?: number
  prompt?: string
  schema?: Record<string, unknown>
}

export interface FetchResult {
  url: string
  title?: string
  content?: string
  published_at?: string | null
  acquired_at?: string | null
  structured?: Record<string, unknown> | null
  status?: string
  error?: { code?: string; message?: string }
  usage?: { cost?: { amount?: number } }
}

export interface TmVersion {
  acquired_at: string
}

export interface TmFetchResult {
  url: string
  status: 'ok' | 'not_captured' | string
  acquired_at?: string
  title?: string
  content?: string
  error?: { code?: string; message?: string }
}

const TIMEOUT_MS = 45_000

// Org limit is 10/s for search + fetch + Time Machine together: keep every start under 8 in any second.
// Time Machine's own limit (20/s) sits inside it; Monitors have their own 120/min (we stay under 90/min).
const ORG = new RateLimiter('keenable', 8, 1000)
const TIME_MACHINE = new RateLimiter('keenable time-machine', 8, 1000)
const MONITORS = new RateLimiter('keenable monitors', 90, 60_000)

function limitersFor(path: string): RateLimiter[] {
  if (path.startsWith('/monitors')) return [MONITORS]
  if (path.startsWith('/time-machine')) return [TIME_MACHINE, ORG]
  return [ORG] // /search, /fetch
}

const MAX_429_RETRIES = 5
const MAX_ERROR_RETRIES = 3
const MAX_TOTAL_WAIT_MS = 30_000

/**
 * One Keenable call: waits for a rate-limit slot, retries 429 at the time the server names (plus jitter) up to
 * 5 times, and 5xx, timeouts and network errors with exponential backoff up to 3 times, all within ~30 s of
 * waiting. Anything still failing is thrown: callers must record it, never read it as an empty answer.
 */
async function post<T>(path: string, body: unknown, usage?: Usage): Promise<T> {
  return request<T>('POST', path, body, usage)
}

async function request<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown, usage?: Usage, headers?: Record<string, string>): Promise<T> {
  const limiters = limitersFor(path)
  let waited = 0 // queue time and retry sleeps together: the whole budget is MAX_TOTAL_WAIT_MS (R2)
  let n429 = 0
  let nErr = 0
  for (;;) {
    const q0 = Date.now()
    for (const l of limiters) await l.acquire(q0 + Math.max(0, MAX_TOTAL_WAIT_MS - waited))
    waited += Date.now() - q0
    try {
      return await requestOnce<T>(method, path, body, usage, headers)
    } catch (e) {
      const err = e as Error
      const is429 = e instanceof KeenableError && e.status === 429
      const transient = (e instanceof KeenableError && e.status >= 500) || err.name === 'TimeoutError' || err.name === 'TypeError' || err.name === 'AbortError'
      if (!is429 && !transient) throw e
      let wait: number
      if (is429) {
        if (n429 >= MAX_429_RETRIES) break429(path, e, waited)
        n429++
        wait = ((e as KeenableError).retryAfterMs ?? 1000 * 2 ** (n429 - 1)) + 100 + Math.random() * 300
        retryStats.keenable429++
      } else {
        if (nErr >= MAX_ERROR_RETRIES) {
          retryStats.keenableGaveUp++
          throw e
        }
        nErr++
        wait = 500 * 2 ** (nErr - 1) + Math.random() * 300
        retryStats.keenableOther++
      }
      if (waited + wait > MAX_TOTAL_WAIT_MS) {
        retryStats.keenableGaveUp++
        throw new KeenableError((e as KeenableError).status ?? 0, (e as KeenableError).code, `${err.message} (gave up after ${(waited / 1000).toFixed(1)} s of retries)`)
      }
      // Only a call that will retry holds everyone else in this process (so the queue does not walk into the same wall),
      // and never past this call's remaining budget: a 429 asking for minutes no longer stalls every later call (R2).
      if (is429) for (const l of limiters) l.pauseUntil(Date.now() + Math.min(wait, MAX_TOTAL_WAIT_MS - waited))
      waited += wait
      if (usage) usage.keenableRetries++
      console.warn(`keenable ${path}: ${is429 ? '429 rate limited' : err.message.slice(0, 80)}; retry ${is429 ? n429 : nErr}/${is429 ? MAX_429_RETRIES : MAX_ERROR_RETRIES} in ${(wait / 1000).toFixed(1)} s`)
      await sleep(wait)
    }
  }
}

function break429(path: string, e: unknown, waited: number): never {
  retryStats.keenableGaveUp++
  const err = e as KeenableError
  throw new KeenableError(429, err.code, `Keenable ${path} still rate limited after ${MAX_429_RETRIES} retries (${(waited / 1000).toFixed(1)} s)`)
}

async function requestOnce<T>(method: string, path: string, body: unknown, usage?: Usage, headers?: Record<string, string>): Promise<T> {
  const base = env('KEENABLE_API_BASE', 'https://api.keenable.ai/v1').replace(/\/$/, '')
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'X-API-Key': env('KEENABLE_API_KEY'), ...(headers ?? {}) },
    // Keenable's front end answers 411 to a POST without a body, so POSTs always send one ({} at least)
    body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const text = await res.text()
  let data: any
  try {
    data = JSON.parse(text)
  } catch {
    data = { message: text.slice(0, 200) }
  }
  if (usage) {
    const reported = data?.usage?.total?.amount
    if (typeof reported === 'number') {
      usage.keenableUsdReported += reported
      usage.keenableUsdReportedCalls++
    }
  }
  if (!res.ok) {
    const message = String(data?.message ?? data?.error ?? 'error')
    const err = new KeenableError(res.status, data?.code, `Keenable ${path} ${res.status}: ${message}`)
    if (res.status === 429) err.retryAfterMs = retryAfterMs(message, data, res.headers.get('retry-after'))
    throw err
  }
  return data as T
}

export async function search(params: SearchParams, usage?: Usage): Promise<SearchResult[]> {
  if (usage) {
    usage.keenableCalls++
    usage.keenableUnits++
  }
  const d = await post<{ results?: SearchResult[] }>('/search', params, usage)
  return d.results ?? []
}

export async function fetchPages(urls: string[], content: FetchContent, usage?: Usage): Promise<FetchResult[]> {
  if (usage) {
    usage.keenableCalls++
    usage.keenableUnits += urls.length
  }
  const d = await post<{ results?: FetchResult[] }>('/fetch', { urls, content }, usage)
  const results = d.results ?? []
  if (usage) {
    // /fetch reports cost per result rather than a total
    for (const r of results) {
      const a = r.usage?.cost?.amount
      if (typeof a === 'number') usage.keenableUsdReported += a
    }
  }
  return results
}

export async function tmVersions(
  url: string,
  opts: { collapse?: 'month' | 'year'; cursor?: string } = {},
  usage?: Usage,
): Promise<{ versions: TmVersion[]; has_more?: boolean; next_cursor?: string }> {
  if (usage) usage.timeMachineCalls++ // versions calls are free: no billable units
  const d = await post<{ versions?: TmVersion[]; has_more?: boolean; next_cursor?: string }>(
    '/time-machine/versions',
    { url, ...opts },
    usage,
  )
  return { versions: d.versions ?? [], has_more: d.has_more, next_cursor: d.next_cursor }
}

/** All versions of one URL, newest first, following the cursor up to `maxPages`. */
export async function tmAllVersions(url: string, collapse: 'month' | 'year' | undefined, usage?: Usage, maxPages = 3): Promise<TmVersion[]> {
  const out: TmVersion[] = []
  let cursor: string | undefined
  for (let i = 0; i < maxPages; i++) {
    const page = await tmVersions(url, { collapse, cursor }, usage)
    out.push(...page.versions)
    if (!page.has_more || !page.next_cursor) break
    cursor = page.next_cursor
  }
  return out
}

/** Time Machine fetch. Note: content.schema and content.prompt are not supported here (400). */
export async function tmFetch(urls: string[], asOf: string, maxChars: number, usage?: Usage): Promise<TmFetchResult[]> {
  if (usage) {
    usage.timeMachineCalls++
    usage.keenableUnits += urls.length
  }
  const d = await post<{ results?: TmFetchResult[] }>('/time-machine/fetch', { urls, as_of: asOf, content: { max_chars: maxChars } }, usage)
  return d.results ?? []
}

let detected: 'time-machine' | 'search-fallback' | undefined

/**
 * Checks whether Time Machine is enabled on this key. Only a definite answer (versions came back, or 403) is
 * cached; a rate limit or outage gives `error` and is asked again next time, so one 429 at startup cannot switch
 * the process to the search fallback for good.
 */
export async function detectHistorySourceDetailed(force = false): Promise<{ source: 'time-machine' | 'search-fallback'; error?: string }> {
  if (detected && !force) return { source: detected }
  try {
    const r = await tmVersions('https://holvi.com/', { collapse: 'year' })
    detected = r.versions.length > 0 ? 'time-machine' : 'search-fallback'
    return { source: detected }
  } catch (e) {
    if (e instanceof KeenableError && e.status === 403) {
      detected = 'search-fallback'
      console.warn(`Time Machine not enabled on this key (${e.code ?? '403'}); using search fallback`)
      return { source: detected }
    }
    console.warn(`Time Machine check failed (${(e as Error).message}); search fallback for now, will ask again`)
    return { source: 'search-fallback', error: (e as Error).message }
  }
}

export async function detectHistorySource(force = false): Promise<'time-machine' | 'search-fallback'> {
  return (await detectHistorySourceDetailed(force)).source
}

export function historySourceCached(): 'time-machine' | 'search-fallback' | undefined {
  return detected
}

// ---------- Monitors (docs.keenable.ai; shapes verified live 2026-12-03) ----------

export interface KMonitorChanges {
  changed: boolean
  notified?: boolean
  baseline?: boolean
  version?: number
  source?: string
  summary?: string | null
  items?: unknown[]
  diff?: { previous_at?: string; ratio?: number; added?: string[]; removed?: string[] } | null
}

export interface KMonitor {
  id: string // mon_...
  name: string
  status: 'active' | 'paused' | 'disabled' | string
  page?: { url: string; watch_for?: string; sensitivity?: string } | null
  schedule?: { type: string; value: string } | null
  /** `secret` (whsec_...) is returned only by the create call. Never log it. */
  webhook?: { url: string; events: string[]; secret?: string } | null
  metadata?: Record<string, unknown> | null
  last_run_at?: string | null
  created_at: string
}

export interface KMonitorRun {
  id: string // mrun_...
  monitor_id: string
  status: 'queued' | 'running' | 'completed' | 'failed' | string
  changes?: KMonitorChanges | null
  error?: { code?: string; message?: string } | string | null
  created_at: string
  started_at?: string | null
  ended_at?: string | null
}

export interface CreateMonitorBody {
  name: string
  type: 'page'
  page: { url: string; watch_for: string; sensitivity: 'meaningful' | 'any' }
  schedule: { type: 'interval'; value: string }
  webhook?: { url: string; events: string[] } // omitted = no webhook (Keenable rejects webhook:false)
  metadata?: Record<string, string>
}

export function createMonitor(body: CreateMonitorBody, idempotencyKey: string): Promise<KMonitor> {
  return request<KMonitor>('POST', '/monitors', body, undefined, { 'Idempotency-Key': idempotencyKey })
}
export function getMonitor(id: string): Promise<KMonitor> {
  return request<KMonitor>('GET', `/monitors/${encodeURIComponent(id)}`)
}
export function updateMonitor(id: string, patch: Partial<Pick<CreateMonitorBody, 'webhook' | 'page' | 'schedule'>>): Promise<KMonitor> {
  return request<KMonitor>('PATCH', `/monitors/${encodeURIComponent(id)}`, patch)
}
export function deleteMonitor(id: string): Promise<unknown> {
  return request<unknown>('DELETE', `/monitors/${encodeURIComponent(id)}`)
}
export async function listMonitors(name?: string): Promise<KMonitor[]> {
  const d = await request<{ data?: KMonitor[] }>('GET', `/monitors${name ? `?name=${encodeURIComponent(name)}` : ''}`)
  return d.data ?? []
}
/** Run now. 409 `run_in_progress` while a run is going (thrown as KeenableError 409). */
export function triggerMonitor(id: string): Promise<KMonitorRun> {
  return request<KMonitorRun>('POST', `/monitors/${encodeURIComponent(id)}/trigger`, {})
}
export function getMonitorRun(id: string, runId: string): Promise<KMonitorRun> {
  return request<KMonitorRun>('GET', `/monitors/${encodeURIComponent(id)}/runs/${encodeURIComponent(runId)}`)
}
export async function listMonitorRuns(id: string): Promise<KMonitorRun[]> {
  const d = await request<{ data?: KMonitorRun[] }>('GET', `/monitors/${encodeURIComponent(id)}/runs`)
  return d.data ?? []
}
export async function listMonitorVersions(id: string): Promise<Record<string, unknown>[]> {
  const d = await request<{ data?: Record<string, unknown>[] }>('GET', `/monitors/${encodeURIComponent(id)}/versions`)
  return d.data ?? []
}
