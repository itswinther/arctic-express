// The contract every lane builds against. Owned by the lead; change it only through docs/STATE.md "Requests".
// Product working name is a placeholder ("STRATA"); never hard-code it outside web/src/app/brand.ts.

/** Where the company history came from. Time Machine is the real source; the fallback uses dated search results. */
export type HistorySource = 'time-machine' | 'search-fallback'

/** What the agent extracted from one capture of the company's site (Keenable fetch with a JSON schema). */
export interface SiteFacts {
  companyName?: string
  businessDescription?: string // one sentence, the company's own words where possible
  businessCategory?: string // short label, e.g. "furniture retail", "crypto exchange"
  address?: string
  country?: string
  teamMembers?: string[] // names shown on the site, if any
  contactEmail?: string
  /** What CREEM's own merchant review asks for, read from the newest capture. */
  policies?: { terms?: boolean; privacy?: boolean; pricing?: boolean; customDomain?: boolean }
}

/** One growth ring (wow screen) / one stratum: the site as captured at one moment. */
export interface Layer {
  id: string // `${verificationId}:L${index}`, index 0 = oldest
  capturedAt: string // ISO 8601
  url: string // the captured URL
  title?: string
  facts: SiteFacts
  /** Flags whose evidence is this layer (a seam in the core). Empty for an unchanged layer. */
  flagIds: string[]
}

export type FlagKind =
  | 'young_site' // first capture is recent
  | 'no_history' // no captures at all
  | 'business_change' // business line changed between layers
  | 'name_change'
  | 'address_change'
  | 'team_removed' // team names disappeared
  | 'adverse_media' // negative press or regulator warning found by search
  | 'policies_missing' // newest capture lacks Terms, Privacy Policy or visible pricing

export type Severity = 'high' | 'medium' | 'low'

export interface Source {
  url: string
  capturedAt?: string // for a site capture
  publishedAt?: string // for a search result
  quote?: string // verbatim text that supports the flag
}

export interface Flag {
  id: string // `${verificationId}:F${index}`
  kind: FlagKind
  severity: Severity
  at: string // ISO date the change was first seen
  title: string // short, in the analyst's words, e.g. "Business line changed"
  detail: string // one sentence: "from furniture retail to crypto exchange"
  before?: string
  after?: string
  sources: Source[]
}

/** Analyst-facing outcome. The agent never approves or rejects; a human decides. */
export type RiskBand = 'no_findings' | 'review' | 'escalate'

export interface UnitEconomics {
  keenableCalls: number
  timeMachineCalls: number
  verdaPromptTokens: number
  verdaCompletionTokens: number
  costEur: number // our cost for this verification
  priceEur: number // what the customer paid in credits, converted at the pack price
}

export interface Verification {
  id: string // `v_<domain>_<yyyymmddhhmm>`
  domain: string // e.g. "example.com"
  requestedAt: string
  completedAt?: string
  status: 'running' | 'done' | 'error'
  error?: string
  historySource: HistorySource
  companyName?: string
  firstSeenAt?: string // earliest capture
  layers: Layer[] // oldest first
  flags: Flag[]
  riskBand: RiskBand
  memo: string // Verda-written analyst memo, plain text, cites flags by id
  model: string // Verda model id used for the memo
  economics: UnitEconomics
  creditsCharged: number
  /** Ground-truth label when this domain is part of the evaluation set (evidence/). */
  label?: 'regulator_warning' | 'legitimate'
}

export type AgentStep = 'history' | 'extract' | 'compare' | 'adverse_media' | 'memo' | 'charge' | 'done' | 'error'

/** Streamed over SSE while a verification runs; the 3D scene and the working view animate from these. */
export interface AgentEvent {
  verificationId: string
  seq: number
  at: string
  step: AgentStep
  message: string // one line, analyst words: "Found 41 captures since 2014-03-02"
  layer?: Layer // emitted when a layer is ready
  flag?: Flag // emitted when a flag is raised
}

export interface CreditBalance {
  customerId: string
  balance: number // credits; 1 verification = CREDITS_PER_VERIFICATION
}

export const CREDITS_PER_VERIFICATION = 1
export const CREDIT_PACK = { credits: 10, priceEur: 30 } // EUR 3 per verification

/** HTTP API served by server/ under /api (proxied by Vite in dev). */
export interface Api {
  'GET /api/health': { ok: true; historySource: HistorySource }
  /** Frozen, committed verifications (data/cases/*.json). Every screen can cold-open from these. */
  'GET /api/cases': Verification[]
  'GET /api/cases/:id': Verification
  /** Start a live verification. Debits credits. */
  'POST /api/verify': { req: { url: string; customerId?: string }; res: { id: string } }
  'GET /api/verify/:id': Verification
  /** text/event-stream of AgentEvent */
  'GET /api/verify/:id/events': AgentEvent
  'GET /api/credits': CreditBalance
  /** Returns a CREEM checkout URL for a credit pack; success_url comes back to /credits/return */
  'POST /api/credits/checkout': { req: { customerId?: string }; res: { checkoutUrl: string } }
  /** Called after CREEM redirects back; verifies the checkout with CREEM and grants credits. */
  'POST /api/credits/confirm': { req: { checkoutId: string }; res: CreditBalance }
  'POST /api/webhooks/creem': unknown
  'POST /api/webhooks/keenable': unknown
}
