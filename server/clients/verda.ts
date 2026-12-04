// Thin client for Verda Inference (OpenAI-compatible chat completions).
import { env, envOptional } from '../env.ts'
import { RateLimiter, retryAfterMs, retryStats, sleep } from './ratelimit.ts'
import { loadVerdaPrices, Usage } from './usage.ts'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/** Which judgement a call makes. memo, changes and relevance can run on their own model (VERDA_MODEL_<STEP>). */
export type VerdaStep = 'facts' | 'changes' | 'gloss' | 'relevance' | 'register' | 'memo' | 'monitor'

export interface ChatOptions {
  json?: boolean
  maxTokens?: number
  temperature?: number
  /** Picks the model (verdaModelFor) and labels the tokens in Usage. Absent: VERDA_MODEL, counted as 'other'. */
  step?: VerdaStep
}

const TIMEOUT_MS = 60_000

// Verda Inference answers every call with x-ratelimit-limit-requests: 100, x-ratelimit-remaining-requests and
// x-ratelimit-reset-requests (e.g. "27s"; observed 2026-12-03, window <= 30 s). One process-wide limiter: at most
// 90 starts per 30 s (bursts allowed, 50 ms apart), and when the server says fewer than RESERVE requests remain,
// every queued call waits for its reset. Other processes on the same key are not counted: their 429s are retried.
const VERDA_MAX = 90
const VERDA_WINDOW_MS = 30_000
/** Queue time and retry sleeps of one chat() together (R2). */
const VERDA_MAX_TOTAL_WAIT_MS = 75_000
const RESERVE = 8
export const verdaLimiter = new RateLimiter('verda', VERDA_MAX, VERDA_WINDOW_MS, Date.now, 50)

/** "27s", "1m30s", "500ms", "2.5s" -> ms. */
export function parseResetMs(v: string | null | undefined): number | undefined {
  if (!v) return undefined
  const n = Number(v)
  if (Number.isFinite(n)) return n * 1000
  let ms = 0
  let any = false
  for (const m of v.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)) {
    any = true
    ms += Number(m[1]) * { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[m[2] as 'ms' | 's' | 'm' | 'h']
  }
  return any ? ms : undefined
}

/** Read the rate-limit headers of any response; pause the limiter when the window is nearly spent. */
export function observeRateHeaders(h: { get(name: string): string | null }, limiter = verdaLimiter, now = Date.now()): void {
  const remaining = Number(h.get('x-ratelimit-remaining-requests'))
  const reset = parseResetMs(h.get('x-ratelimit-reset-requests'))
  // The window is at most VERDA_WINDOW_MS: a larger reset (a bad header) must not hold every later call (R2).
  if (h.get('x-ratelimit-remaining-requests') !== null && Number.isFinite(remaining) && remaining < RESERVE && reset !== undefined)
    limiter.pauseUntil(now + Math.min(reset, VERDA_WINDOW_MS) + 250)
}

export function verdaModel(): string {
  return env('VERDA_MODEL', 'deepseek-4-1-flash-1017')
}

/** Per-step model override; each falls back to VERDA_MODEL. Only these three steps can be switched (evidence/model-ab-*.json). */
export const STEP_MODEL_ENV = { memo: 'VERDA_MODEL_MEMO', changes: 'VERDA_MODEL_CHANGES', relevance: 'VERDA_MODEL_RELEVANCE' } as const

export function verdaModelFor(step?: VerdaStep): string {
  const key = step && (STEP_MODEL_ENV as Record<string, string>)[step]
  return (key && envOptional(key)) || verdaModel()
}

/** Models that think before answering (reasoning_content; checked with one-token calls 2026-12-04). Their reasoning counts
 *  against max_tokens: at our budgets (memo 500) they returned an empty or cut answer, so they get reasoning_effort
 *  (VERDA_REASONING_EFFORT, default low) and REASONING_HEADROOM more tokens. */
export const REASONING_MODELS = new Set(['glm-5-4', 'kimi-k3-1-pro'])
export const REASONING_HEADROOM = 2000

/** The request body for one call (exported for the unit test). */
export function chatBody(messages: ChatMessage[], opts: ChatOptions = {}): Record<string, unknown> {
  const model = verdaModelFor(opts.step)
  const reasoning = REASONING_MODELS.has(model)
  const body: Record<string, unknown> = {
    model,
    messages,
    max_tokens: (opts.maxTokens ?? 1200) + (reasoning ? REASONING_HEADROOM : 0),
    temperature: opts.temperature ?? 0.1,
  }
  if (reasoning) body.reasoning_effort = env('VERDA_REASONING_EFFORT', 'low')
  if (opts.json) body.response_format = { type: 'json_object' }
  return body
}

export async function chat(messages: ChatMessage[], opts: ChatOptions = {}, usage?: Usage): Promise<string> {
  const base = env('VERDA_INFERENCE_BASE', 'https://inference.verda.com/v1').replace(/\/$/, '')
  void loadVerdaPrices() // once per process, never throws; the cost uses the assumed constant until it lands
  const body = chatBody(messages, opts)

  // 429: wait as long as Retry-After says (plus jitter); 5xx, timeouts and network errors: exponential backoff.
  // Up to 6 retries within ~75 s of waiting (a full rate-limit window and more); anything else (4xx) fails at once.
  let waited = 0 // queue time and retry sleeps together (R2)
  for (let attempt = 0; ; attempt++) {
    let err: Error
    let wait: number | undefined
    let is429 = false
    try {
      const q0 = Date.now()
      let t0 = q0
      await verdaLimiter.acquire(q0 + Math.max(0, VERDA_MAX_TOTAL_WAIT_MS - waited))
      waited += Date.now() - q0
      if (usage) usage.verdaCalls++
      t0 = Date.now()
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${env('VERDA_INFERENCE_API_KEY')}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      const text = await res.text()
      observeRateHeaders(res.headers)
      if (res.ok) {
        const d = JSON.parse(text)
        usage?.addVerda(String(body.model), opts.step ?? 'other', {
          prompt: d.usage?.prompt_tokens ?? 0,
          cached: d.usage?.prompt_tokens_details?.cached_tokens ?? 0,
          completion: d.usage?.completion_tokens ?? 0,
          ms: Date.now() - t0,
        })
        const content = String(d.choices?.[0]?.message?.content ?? '')
        // A reasoning model that spent the whole budget thinking answers "" with finish_reason length: a failure, never an empty memo.
        if (!content.trim() && d.choices?.[0]?.finish_reason === 'length') throw new Error(`Verda ${body.model}: no answer within ${body.max_tokens} tokens (finish_reason length)`)
        return content
      }
      err = new Error(`Verda ${res.status}: ${text.slice(0, 200)}`)
      if (res.status !== 429 && res.status < 500) throw err
      if (res.status === 429) {
        is429 = true
        let parsed: any
        try {
          parsed = JSON.parse(text)
        } catch {}
        wait =
          retryAfterMs(parsed?.message ?? parsed?.error?.message, parsed, res.headers.get('retry-after')) ??
          parseResetMs(res.headers.get('x-ratelimit-reset-requests'))
        console.warn(`verda 429: ${text.slice(0, 160)} (reset ${res.headers.get('x-ratelimit-reset-requests') ?? '?'})`)
      }
    } catch (e) {
      const name = (e as Error).name
      if (name !== 'TimeoutError' && name !== 'TypeError' && name !== 'AbortError') throw e
      err = e as Error
    }
    if (attempt >= 6) throw err
    const delay = (wait ?? 1000 * 2 ** attempt) + 100 + Math.random() * 300
    if (waited + delay > VERDA_MAX_TOTAL_WAIT_MS) throw new Error(`${err.message} (gave up after ${(waited / 1000).toFixed(1)} s of retries)`)
    // Only a call that will retry holds the shared limiter, and never past its remaining budget (R2).
    if (is429 && wait !== undefined) verdaLimiter.pauseUntil(Date.now() + Math.min(wait, VERDA_MAX_TOTAL_WAIT_MS - waited))
    waited += delay
    if (is429) retryStats.verda429++
    else retryStats.verdaOther++
    console.warn(`verda: ${is429 ? '429 rate limited' : err.message.slice(0, 80)}; retry ${attempt + 1}/6 in ${(delay / 1000).toFixed(1)} s`)
    await sleep(delay)
  }
}

/** Chat in JSON mode and parse the result. Tolerates code fences around the JSON. */
export async function chatJson<T>(messages: ChatMessage[], opts: ChatOptions = {}, usage?: Usage): Promise<T> {
  const raw = await chat(messages, { ...opts, json: true }, usage)
  return parseJsonLoose<T>(raw)
}

export function parseJsonLoose<T>(raw: string): T {
  const s = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  try {
    return JSON.parse(s) as T
  } catch {
    const start = s.indexOf('{')
    const end = s.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(s.slice(start, end + 1)) as T
    throw new Error(`Verda returned non-JSON: ${s.slice(0, 120)}`)
  }
}
