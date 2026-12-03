// Thin client for Verda Inference (OpenAI-compatible chat completions).
import { env } from '../env.ts'
import { retryAfterMs, retryStats, sleep } from './ratelimit.ts'
import { Usage } from './usage.ts'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatOptions {
  json?: boolean
  maxTokens?: number
  temperature?: number
}

const TIMEOUT_MS = 60_000

export function verdaModel(): string {
  return env('VERDA_MODEL', 'deepseek-4-1-flash-1017')
}

export async function chat(messages: ChatMessage[], opts: ChatOptions = {}, usage?: Usage): Promise<string> {
  const base = env('VERDA_INFERENCE_BASE', 'https://inference.verda.com/v1').replace(/\/$/, '')
  const body: Record<string, unknown> = {
    model: verdaModel(),
    messages,
    max_tokens: opts.maxTokens ?? 1200,
    temperature: opts.temperature ?? 0.1,
  }
  if (opts.json) body.response_format = { type: 'json_object' }

  // 429: wait as long as Retry-After says (plus jitter); 5xx, timeouts and network errors: exponential backoff.
  // Up to 4 retries within ~30 s of waiting; anything else (4xx) fails at once.
  let waited = 0
  for (let attempt = 0; ; attempt++) {
    let err: Error
    let wait: number | undefined
    let is429 = false
    try {
      if (usage) usage.verdaCalls++
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${env('VERDA_INFERENCE_API_KEY')}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      const text = await res.text()
      if (res.ok) {
        const d = JSON.parse(text)
        if (usage) {
          usage.verdaPromptTokens += d.usage?.prompt_tokens ?? 0
          usage.verdaCompletionTokens += d.usage?.completion_tokens ?? 0
        }
        return String(d.choices?.[0]?.message?.content ?? '')
      }
      err = new Error(`Verda ${res.status}: ${text.slice(0, 200)}`)
      if (res.status !== 429 && res.status < 500) throw err
      if (res.status === 429) {
        is429 = true
        let parsed: any
        try {
          parsed = JSON.parse(text)
        } catch {}
        wait = retryAfterMs(parsed?.message ?? parsed?.error?.message, parsed, res.headers.get('retry-after'))
      }
    } catch (e) {
      const name = (e as Error).name
      if (name !== 'TimeoutError' && name !== 'TypeError' && name !== 'AbortError') throw e
      err = e as Error
    }
    if (attempt >= 4) throw err
    const delay = (wait ?? 1000 * 2 ** attempt) + 100 + Math.random() * 300
    if (waited + delay > 30_000) throw new Error(`${err.message} (gave up after ${(waited / 1000).toFixed(1)} s of retries)`)
    waited += delay
    if (is429) retryStats.verda429++
    else retryStats.verdaOther++
    console.warn(`verda: ${is429 ? '429 rate limited' : err.message.slice(0, 80)}; retry ${attempt + 1}/4 in ${(delay / 1000).toFixed(1)} s`)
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
