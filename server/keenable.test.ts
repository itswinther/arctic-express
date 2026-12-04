// Self-check: npx tsx server/keenable.test.ts   (fake fetch, no network, no credits)
// The shared Keenable rate limit, 429 "Wait until" handling, and that a failed call becomes an incomplete
// check (risk band "review"), never an empty answer that reads as clean.
import assert from 'node:assert/strict'
import type { Verification } from '../shared/contract.ts'
import * as keenable from './clients/keenable.ts'
import { RateLimiter, retryAfterMs, retryStats } from './clients/ratelimit.ts'
import { Usage } from './clients/usage.ts'
import { chat } from './clients/verda.ts'
import { riskBandFor, verify } from './pipeline.ts'

process.env.KEENABLE_API_BASE = 'http://keenable.fake/v1'
process.env.KEENABLE_API_KEY = 'test'
process.env.VERDA_INFERENCE_BASE = 'http://verda.fake/v1'
process.env.VERDA_INFERENCE_API_KEY = 'test'

type Handler = (url: string, body: any, n: number) => { status: number; body: unknown; headers?: Record<string, string> }
let calls: { url: string; at: number }[] = []
function fake(h: Handler) {
  calls = []
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = String(input)
    calls.push({ url, at: Date.now() })
    const r = h(url, init?.body ? JSON.parse(init.body) : undefined, calls.length)
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json', ...(r.headers ?? {}) } })
  }) as typeof fetch
}
const maxInWindow = (ts: number[], ms: number) => Math.max(...ts.map((t) => ts.filter((u) => u >= t && u < t + ms).length))
// Suppress retry logs from the expected failures; count them instead.
const warn = console.warn
let warnings = 0
console.warn = () => void warnings++

// 1) RateLimiter: never more than max starts in any window, nobody dropped
{
  const l = new RateLimiter('t', 4, 200)
  const ts: number[] = []
  await Promise.all(Array.from({ length: 12 }, () => l.acquire().then(() => ts.push(Date.now()))))
  assert.equal(ts.length, 12)
  assert.ok(maxInWindow(ts, 200) <= 4, `max ${maxInWindow(ts, 200)} in 200 ms`)
  console.log(`ok  RateLimiter: 12 queued, max ${maxInWindow(ts, 200)} per 200 ms, all served in ${ts[ts.length - 1] - ts[0]} ms`)
}

// 2) the real Keenable limiter: 24 searches at once stay under 8 per second for the org
{
  fake(() => ({ status: 200, body: { results: [] } }))
  const t0 = Date.now()
  await Promise.all(Array.from({ length: 24 }, (_, i) => keenable.search({ query: `q${i}` })))
  const ts = calls.map((c) => c.at)
  assert.equal(ts.length, 24)
  assert.ok(maxInWindow(ts, 1000) <= 8, `max ${maxInWindow(ts, 1000)} per second`)
  console.log(`ok  Keenable limiter: 24 parallel searches, max ${maxInWindow(ts, 1000)} in any 1 s, done in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
}

// 3) 429 with Keenable's "Wait until <ISO>": the retry waits until then, is counted, and the call succeeds
{
  const until = new Date(Date.now() + 1200).toISOString()
  assert.ok(Math.abs(retryAfterMs(`Wait until ${until} (1s), then retry`, {}, null)! - 1200) < 50)
  assert.equal(retryAfterMs('x', { retry_after_seconds: 2 }, null), 2000)
  assert.equal(retryAfterMs('x', {}, '3'), 3000)
  fake((_, __, n) =>
    n === 1
      ? { status: 429, body: { code: 'rate_limit_per_second', message: `Rate limit exceeded: 10 requests per second. Wait until ${until} (1s), then retry` } }
      : { status: 200, body: { results: [{ title: 'ok', url: 'https://ok.example/' }] } },
  )
  const usage = new Usage()
  const before = retryStats.keenable429
  const r = await keenable.search({ query: 'x' }, usage)
  assert.equal(r.length, 1)
  assert.equal(calls.length, 2)
  assert.ok(calls[1].at >= Date.parse(until), `retried ${Date.parse(until) - calls[1].at} ms before the server's time`)
  assert.equal(usage.keenableRetries, 1)
  assert.equal(retryStats.keenable429 - before, 1)
  console.log(`ok  429 "Wait until": retried ${calls[1].at - Date.parse(until)} ms after the named time, 1 retry counted`)
}

// 4) still 429 after 5 retries: thrown (never an empty result); 500 retried with backoff; 400 not retried
{
  fake(() => ({ status: 429, body: { message: `Wait until ${new Date(Date.now() + 30).toISOString()} (1s), then retry` } }))
  await assert.rejects(keenable.search({ query: 'x' }), (e: any) => e instanceof keenable.KeenableError && e.status === 429)
  assert.equal(calls.length, 6)
  fake((_, __, n) => (n < 3 ? { status: 503, body: { message: 'busy' } } : { status: 200, body: { results: [] } }))
  assert.deepEqual(await keenable.search({ query: 'x' }), [])
  assert.equal(calls.length, 3)
  fake(() => ({ status: 400, body: { message: 'bad' } }))
  await assert.rejects(keenable.search({ query: 'x' }))
  assert.equal(calls.length, 1)
  console.log('ok  429 x6 -> thrown after 5 retries; 503,503,200 -> answer; 400 -> thrown at once')
}

// 5) Verda: 429 with Retry-After is retried
{
  fake((_, __, n) => (n === 1 ? { status: 429, body: { error: 'slow down' }, headers: { 'retry-after': '0' } } : { status: 200, body: { choices: [{ message: { content: 'OK' } }] } }))
  assert.equal(await chat([{ role: 'user', content: 'hi' }]), 'OK')
  assert.equal(calls.length, 2)
  console.log('ok  Verda 429 + Retry-After: retried once, answered')
}

// 6) risk band: anything incomplete is never "no findings"
{
  const gap: Verification['incomplete'] = [{ step: 'adverse_media', check: 'Adverse media', message: 'search failed' }]
  assert.equal(riskBandFor([]), 'no_findings')
  assert.equal(riskBandFor([], []), 'no_findings')
  assert.equal(riskBandFor([], gap), 'review')
  assert.equal(riskBandFor([{ severity: 'high' } as any], gap), 'escalate')
  console.log('ok  riskBandFor: incomplete -> review, high flag still escalate')
}

// 7) a whole run where every API fails: incomplete recorded per check, no finding made from missing data
const charge = { ledger: 'local' as const, customerId: 'test-fake', charged: 0, message: 'test: no charge' }
async function run(domain: string): Promise<{ v: Verification; messages: string[] }> {
  const gen = verify(domain, { charge })
  const messages: string[] = []
  for (;;) {
    const r = await gen.next()
    if (r.done) return { v: r.value, messages }
    messages.push(r.value.message)
  }
}
{
  fake(() => ({ status: 400, body: { message: 'upstream refused' } }))
  const { v, messages } = await run('failing-site.com') // not a reserved .example domain: those skip adverse media (train round)
  assert.equal(v.status, 'done')
  const kinds = v.flags.map((f) => f.kind)
  for (const k of ['young_site', 'no_history', 'policies_missing'] as const) assert.ok(!kinds.includes(k), `no ${k} from missing data`)
  assert.equal(v.riskBand, 'review')
  const checks = new Set(v.incomplete!.map((g) => g.check))
  for (const c of ['Site age', 'Business line', 'Company name', 'Address', 'Team page', 'Adverse media', 'Store policies'] as const) assert.ok(checks.has(c), `incomplete: ${c}`)
  assert.ok(messages.some((m) => m.startsWith('Incomplete: ')), 'streamed as AgentEvents')
  console.log(`ok  all APIs failing: status done, band ${v.riskBand}, ${v.incomplete!.length} incomplete entries over ${checks.size} checks, flags [${kinds.join(', ')}]`)
}

// 8) the same run with APIs answering 200 and nothing in it: genuinely empty stays a finding, nothing incomplete
{
  fake((url) =>
    url.includes('chat/completions')
      ? { status: 200, body: { choices: [{ message: { content: 'Test memo.' } }] } }
      : { status: 200, body: { results: [], versions: [] } },
  )
  const { v } = await run('empty-site.com')
  assert.equal(v.status, 'done')
  // the FIN-FSA list (register-fi.ts) is not faked here: unreadable, it is an honest register-step gap (informational),
  // or absent when a cached copy in data/runtime/finfsa is fresh; every other part must be complete
  assert.deepEqual(v.incomplete?.filter((g) => !(g.step === 'register' && g.message.startsWith('FIN-FSA'))) ?? [], [])
  const kinds = v.flags.map((f) => f.kind)
  assert.ok(kinds.includes('no_history') && kinds.includes('policies_missing'), `flags: ${kinds}`)
  console.log(`ok  all APIs empty (200): no incomplete, flags [${kinds.join(', ')}], band ${v.riskBand}`)
}

console.warn = warn
console.log(`PASS keenable (${warnings} expected retry/failure warnings suppressed)`)
