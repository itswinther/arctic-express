// Thin client for Verda Inference (OpenAI-compatible chat completions).
import { env } from '../env.ts'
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

  let lastErr: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (usage) usage.verdaCalls++
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${env('VERDA_INFERENCE_API_KEY')}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      const text = await res.text()
      if (!res.ok) {
        lastErr = new Error(`Verda ${res.status}: ${text.slice(0, 200)}`)
        if (res.status >= 500 || res.status === 429) continue
        throw lastErr
      }
      const d = JSON.parse(text)
      if (usage) {
        usage.verdaPromptTokens += d.usage?.prompt_tokens ?? 0
        usage.verdaCompletionTokens += d.usage?.completion_tokens ?? 0
      }
      return String(d.choices?.[0]?.message?.content ?? '')
    } catch (e) {
      lastErr = e
      if ((e as Error).name !== 'TimeoutError' && !(e as Error).message?.startsWith('Verda 5')) break
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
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
