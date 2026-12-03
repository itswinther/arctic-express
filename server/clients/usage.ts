// Per-verification call and cost counter, turned into UnitEconomics at the end of a run.

/** Keenable list price: $4 per 1,000 billable units (search, fetch per URL, Time Machine fetch per URL). */
export const KEENABLE_USD_PER_UNIT = 4 / 1000
export const EUR_PER_USD = 0.93

/**
 * ASSUMPTION: Verda Inference does not expose per-token prices through the API
 * (only in the Console). These are placeholder prices for a small "flash" model,
 * in EUR per 1M tokens. Replace with Console prices when known.
 */
export const VERDA_ASSUMED_EUR_PER_1M_PROMPT_TOKENS = 0.3
export const VERDA_ASSUMED_EUR_PER_1M_COMPLETION_TOKENS = 1.2

export class Usage {
  keenableCalls = 0 // search + fetch HTTP calls
  timeMachineCalls = 0 // Time Machine HTTP calls (versions + fetch)
  keenableUnits = 0 // billable units (versions are free)
  keenableUsdReported = 0 // what Keenable itself reported in `usage`, when present
  keenableUsdReportedCalls = 0
  keenableRetries = 0 // rate-limit and transient-error retries (not billed twice: a 429 is not a request)
  verdaCalls = 0
  verdaPromptTokens = 0
  verdaCompletionTokens = 0

  keenableUsd(): number {
    // Prefer the price Keenable reports; fall back to list price per unit.
    return Math.max(this.keenableUsdReported, this.keenableUnits * KEENABLE_USD_PER_UNIT)
  }

  costEur(): number {
    const k = this.keenableUsd() * EUR_PER_USD
    const v =
      (this.verdaPromptTokens / 1e6) * VERDA_ASSUMED_EUR_PER_1M_PROMPT_TOKENS +
      (this.verdaCompletionTokens / 1e6) * VERDA_ASSUMED_EUR_PER_1M_COMPLETION_TOKENS
    return Math.round((k + v) * 10000) / 10000
  }

  summary(): string {
    return `${this.keenableCalls} Keenable + ${this.timeMachineCalls} Time Machine calls (${this.keenableUnits} billable, ${this.keenableRetries} retries), ${this.verdaCalls} Verda calls (${this.verdaPromptTokens}+${this.verdaCompletionTokens} tokens)`
  }
}
