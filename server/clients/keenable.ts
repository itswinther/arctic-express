// Thin typed client for Keenable: search, fetch (with JSON schema), Time Machine versions + fetch.
import { env } from '../env.ts'
import { Usage } from './usage.ts'

export class KeenableError extends Error {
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

async function post<T>(path: string, body: unknown, usage?: Usage): Promise<T> {
  // Retry rate limits, server errors and timeouts (up to 2 retries with backoff).
  for (let attempt = 0; ; attempt++) {
    try {
      return await postOnce<T>(path, body, usage)
    } catch (e) {
      const retryable =
        (e instanceof KeenableError && (e.status === 429 || e.status >= 500)) || (e as Error).name === 'TimeoutError' || (e as Error).name === 'TypeError'
      if (!retryable || attempt >= 2) throw e
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1) + Math.random() * 400))
    }
  }
}

async function postOnce<T>(path: string, body: unknown, usage?: Usage): Promise<T> {
  const base = env('KEENABLE_API_BASE', 'https://api.keenable.ai/v1').replace(/\/$/, '')
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-API-Key': env('KEENABLE_API_KEY') },
    body: JSON.stringify(body),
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
    throw new KeenableError(res.status, data?.code, `Keenable ${path} ${res.status}: ${data?.message ?? data?.error ?? 'error'}`)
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

/** Checks once whether Time Machine is enabled on this key. */
export async function detectHistorySource(force = false): Promise<'time-machine' | 'search-fallback'> {
  if (detected && !force) return detected
  try {
    const r = await tmVersions('https://holvi.com/', { collapse: 'year' })
    detected = r.versions.length > 0 ? 'time-machine' : 'search-fallback'
  } catch (e) {
    detected = 'search-fallback'
    if (e instanceof KeenableError && e.status === 403) {
      console.warn(`Time Machine not enabled on this key (${e.code ?? '403'}); using search fallback`)
    } else {
      console.warn(`Time Machine check failed (${(e as Error).message}); using search fallback`)
    }
  }
  return detected
}

export function historySourceCached(): 'time-machine' | 'search-fallback' | undefined {
  return detected
}
