// Per-verification call and cost counter, turned into UnitEconomics at the end of a run.

/** Keenable list price: $4 per 1,000 billable units (search, fetch per URL, Time Machine fetch per URL). */
export const KEENABLE_USD_PER_UNIT = 4 / 1000
/** ASSUMED exchange rate (not fetched). */
export const EUR_PER_USD = 0.93

// ---------- Verda per-token prices ----------
// Where the price came from, best first:
//  'verda-api'    GET https://api.verda.com/v1/inference/models (Cloud API token; "prices in your billing currency").
//                 Needs VERDA_API_TOKEN, or VERDA_CLIENT_ID + VERDA_CLIENT_SECRET (OAuth client credentials).
//                 The inference key cannot read prices: GET inference.verda.com/v1/models lists ids only (checked 2026-12-03).
//  'list-price'   the public price list https://verda.com/pricing (schema.org Offer JSON-LD, USD per 1M tokens), read live.
//  'assumed'      the constant below. It is the list price read by hand from verda.com/pricing on 2026-12-03 14:40 EET
//                 (DeepSeek V4.1 Flash 1017: $0.075 in, $0.003 cached in, $0.30 out per 1M), but it is NOT read at run
//                 time, so it is labelled assumed.

export type VerdaPriceSource = 'verda-api' | 'list-price' | 'assumed'

export interface VerdaPrice {
  model: string
  /** USD per 1M tokens (the API answer is converted to USD if it is in EUR, see toUsd). */
  inputUsdPer1M: number
  cachedInputUsdPer1M: number
  outputUsdPer1M: number
  source: VerdaPriceSource
  fetchedAt?: string
}

/** ASSUMED fallback (see above), USD per 1M tokens. One line per model id; every line read by hand from the source given. */
export const VERDA_ASSUMED_USD_PER_1M: Record<string, { input: number; cachedInput: number; output: number; source: string }> = {
  'deepseek-4-1-flash-1017': { input: 0.075, cachedInput: 0.003, output: 0.3, source: 'https://verda.com/pricing (2026-12-03 14:40 EET)' },
  'glm-5-4': { input: 0.98, cachedInput: 0.182, output: 3.08, source: 'https://verda.com/pricing (2026-12-03 14:40 EET)' },
  'kimi-k3-1-pro': { input: 1.9, cachedInput: 0.19, output: 9.5, source: 'https://verda.com/pricing (2026-12-03 14:40 EET)' },
}

let priceCache: Map<string, VerdaPrice> | undefined
let loading: Promise<void> | undefined

/** "DeepSeek V4.1 Flash 1017" -> "deepseek-4-1-flash-1017"; "Kimi K3.1 Pro" -> "kimi-k3-1-pro". */
export function modelIdFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\bv(?=\d)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Parse the schema.org Offers on verda.com/pricing: "<Model> standard input|cached input|output", USD per 1M tokens. */
export function parsePricingPage(html: string, fetchedAt = new Date().toISOString()): Map<string, VerdaPrice> {
  const out = new Map<string, VerdaPrice>()
  const re = /"name":"([^"]+?) standard (cached input|input|output)"[^{}]*?"price":([0-9.]+),"priceCurrency":"([A-Z]{3})"/g
  for (const m of html.matchAll(re)) {
    const id = modelIdFromName(m[1])
    const usd = toUsd(Number(m[3]), m[4])
    if (usd === undefined || !Number.isFinite(usd)) continue
    const p = out.get(id) ?? { model: id, inputUsdPer1M: NaN, cachedInputUsdPer1M: NaN, outputUsdPer1M: NaN, source: 'list-price' as const, fetchedAt }
    if (m[2] === 'input') p.inputUsdPer1M = usd
    else if (m[2] === 'cached input') p.cachedInputUsdPer1M = usd
    else p.outputUsdPer1M = usd
    out.set(id, p)
  }
  for (const [id, p] of out) {
    if (!Number.isFinite(p.inputUsdPer1M) || !Number.isFinite(p.outputUsdPer1M)) out.delete(id)
    else if (!Number.isFinite(p.cachedInputUsdPer1M)) p.cachedInputUsdPer1M = p.inputUsdPer1M
  }
  return out
}

function toUsd(amount: number, currency: string): number | undefined {
  if (currency === 'USD') return amount
  if (currency === 'EUR') return amount / EUR_PER_USD
  return undefined
}

/** Best-effort shape reader for the Cloud API answer (shape not verified: no Cloud API token on this machine). */
function parseApiModels(json: unknown, fetchedAt: string): Map<string, VerdaPrice> {
  const out = new Map<string, VerdaPrice>()
  const list: any[] = Array.isArray(json) ? json : Array.isArray((json as any)?.data) ? (json as any).data : []
  for (const m of list) {
    const id = String(m.code ?? m.id ?? '')
    const pr = m.pricing ?? m.price ?? m.prices ?? {}
    const cur = String(pr.currency ?? m.currency ?? 'USD').toUpperCase()
    const num = (...k: string[]) => k.map((x) => Number(pr[x])).find((x) => Number.isFinite(x))
    const input = num('input', 'input_per_million', 'input_tokens', 'prompt')
    const output = num('output', 'output_per_million', 'output_tokens', 'completion')
    const cached = num('cached_input', 'cached_input_per_million', 'cached_input_tokens') ?? input
    if (!id || input === undefined || output === undefined) continue
    const i = toUsd(input, cur)
    const o = toUsd(output, cur)
    const c = toUsd(cached!, cur)
    if (i === undefined || o === undefined || c === undefined) continue
    out.set(id, { model: id, inputUsdPer1M: i, cachedInputUsdPer1M: c, outputUsdPer1M: o, source: 'verda-api', fetchedAt })
  }
  return out
}

async function cloudToken(): Promise<string | undefined> {
  if (process.env.VERDA_API_TOKEN) return process.env.VERDA_API_TOKEN
  const id = process.env.VERDA_CLIENT_ID
  const secret = process.env.VERDA_CLIENT_SECRET
  if (!id || !secret) return undefined
  const r = await fetch('https://api.verda.com/v1/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new Error(`Verda token ${r.status}`)
  return String(((await r.json()) as any).access_token ?? '') || undefined
}

/** Load prices once per process (API, then the public list); on failure the assumed constant stays in use. Never throws. */
export function loadVerdaPrices(fetchImpl: typeof fetch = fetch): Promise<void> {
  if (loading) return loading
  loading = (async () => {
    const now = new Date().toISOString()
    try {
      const token = await cloudToken()
      if (token) {
        const r = await fetchImpl('https://api.verda.com/v1/inference/models', { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) })
        if (r.ok) {
          const m = parseApiModels(await r.json(), now)
          if (m.size) return void (priceCache = m)
        }
      }
    } catch (e) {
      console.warn(`verda prices: Cloud API unavailable (${(e as Error).message.slice(0, 80)})`)
    }
    try {
      const r = await fetchImpl('https://verda.com/pricing', { signal: AbortSignal.timeout(10_000) })
      if (r.ok) {
        const m = parsePricingPage(await r.text(), now)
        if (m.size) return void (priceCache = m)
      }
      console.warn(`verda prices: pricing page ${r.status}; using the assumed constant`)
    } catch (e) {
      console.warn(`verda prices: pricing page unavailable (${(e as Error).message.slice(0, 80)}); using the assumed constant`)
    }
  })()
  return loading
}

/** Price for a model: loaded (API or list) if available, else the assumed constant (flash model if unknown). */
export function verdaPrice(model: string): VerdaPrice {
  const p = priceCache?.get(model)
  if (p) return p
  const a = VERDA_ASSUMED_USD_PER_1M[model] ?? VERDA_ASSUMED_USD_PER_1M['deepseek-4-1-flash-1017']
  return { model, inputUsdPer1M: a.input, cachedInputUsdPer1M: a.cachedInput, outputUsdPer1M: a.output, source: 'assumed' }
}

/** Test hook. */
export function _setVerdaPrices(m: Map<string, VerdaPrice> | undefined): void {
  priceCache = m
  loading = undefined
}

/** Tokens of one model or one step. */
export interface VerdaTokens {
  calls: number
  prompt: number // includes cached
  cached: number
  completion: number
  ms: number // summed call time (HTTP round trip, no queue or retry waits)
}
const zero = (): VerdaTokens => ({ calls: 0, prompt: 0, cached: 0, completion: 0, ms: 0 })

/** USD for tokens at a model's price. */
export function verdaTokensUsd(model: string, t: Pick<VerdaTokens, 'prompt' | 'cached' | 'completion'>): number {
  const p = verdaPrice(model)
  const cached = Math.min(t.cached, t.prompt)
  return ((t.prompt - cached) / 1e6) * p.inputUsdPer1M + (cached / 1e6) * p.cachedInputUsdPer1M + (t.completion / 1e6) * p.outputUsdPer1M
}

const SOURCE_RANK: Record<VerdaPriceSource, number> = { 'verda-api': 0, 'list-price': 1, assumed: 2 }

export class Usage {
  keenableCalls = 0 // search + fetch HTTP calls
  timeMachineCalls = 0 // Time Machine HTTP calls (versions + fetch)
  keenableUnits = 0 // billable units (versions are free)
  keenableUsdReported = 0 // what Keenable itself reported in `usage`, when present
  keenableUsdReportedCalls = 0
  keenableRetries = 0 // rate-limit and transient-error retries (not billed twice: a 429 is not a request)
  verdaCalls = 0
  verdaPromptTokens = 0 // includes cached prompt tokens
  verdaCachedPromptTokens = 0
  verdaCompletionTokens = 0
  verdaModel = 'deepseek-4-1-flash-1017' // set by the Verda client on each call (the last model used)
  /** Tokens per model id and per step ('facts', 'changes', 'memo', ...), filled by the Verda client (addVerda). */
  verdaByModel: Record<string, VerdaTokens> = {}
  verdaByStep: Record<string, VerdaTokens & { model: string }> = {}

  addVerda(model: string, step: string, t: Omit<VerdaTokens, 'calls'>): void {
    this.verdaModel = model
    this.verdaPromptTokens += t.prompt
    this.verdaCachedPromptTokens += t.cached
    this.verdaCompletionTokens += t.completion
    for (const row of [(this.verdaByModel[model] ??= zero()), (this.verdaByStep[step] ??= { ...zero(), model })]) {
      row.calls++
      row.prompt += t.prompt
      row.cached += t.cached
      row.completion += t.completion
      row.ms += t.ms
    }
    // A step whose model changed mid-run (it cannot within one process) would be listed under both: name the last one.
    this.verdaByStep[step].model = model
  }

  /** Models used, the one with most calls first. */
  verdaModels(): string[] {
    return Object.entries(this.verdaByModel)
      .sort((a, b) => b[1].calls - a[1].calls)
      .map(([m]) => m)
  }

  keenableUsd(): number {
    // Prefer the price Keenable reports; fall back to list price per unit.
    return Math.max(this.keenableUsdReported, this.keenableUnits * KEENABLE_USD_PER_UNIT)
  }

  /** Which Verda price this run's cost used: 'verda-api', 'list-price' (verda.com/pricing, read live) or 'assumed'. */
  /** With several models: the weakest source among them (one assumed price makes the whole cost assumed). */
  verdaPriceSource(): VerdaPriceSource {
    const models = this.verdaModels()
    if (!models.length) return verdaPrice(this.verdaModel).source
    return models.map((m) => verdaPrice(m).source).sort((a, b) => SOURCE_RANK[b] - SOURCE_RANK[a])[0]
  }

  /** Each model's tokens at its own price; tokens counted without a model (set directly) at verdaModel's price. */
  verdaUsd(): number {
    let usd = 0
    const known = zero()
    for (const [m, t] of Object.entries(this.verdaByModel)) {
      usd += verdaTokensUsd(m, t)
      known.prompt += t.prompt
      known.cached += t.cached
      known.completion += t.completion
    }
    return (
      usd +
      verdaTokensUsd(this.verdaModel, {
        prompt: Math.max(0, this.verdaPromptTokens - known.prompt),
        cached: Math.max(0, this.verdaCachedPromptTokens - known.cached),
        completion: Math.max(0, this.verdaCompletionTokens - known.completion),
      })
    )
  }

  costEur(): number {
    return Math.round((this.keenableUsd() + this.verdaUsd()) * EUR_PER_USD * 10000) / 10000
  }

  summary(): string {
    return `${this.keenableCalls} Keenable + ${this.timeMachineCalls} Time Machine calls (${this.keenableUnits} billable, ${this.keenableRetries} retries), ${this.verdaCalls} Verda calls (${this.verdaPromptTokens}+${this.verdaCompletionTokens} tokens on ${this.verdaModels().join(', ') || this.verdaModel}, Verda price: ${this.verdaPriceSource()})`
  }
}
