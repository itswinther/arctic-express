// The contract every lane builds against. Owned by the lead; change it only through docs/STATE.md "Requests".
// Product name "Tervas" (domain tervas.app); never hard-code it outside web/src/app/brand.ts.

/** Where the company history came from. Time Machine is the real source; the fallback uses dated search results. */
export type HistorySource = 'time-machine' | 'search-fallback'

/** What the agent extracted from one capture of the company's site (Keenable fetch with a JSON schema). */
export interface SiteFacts {
  companyName?: string
  businessDescription?: string // one sentence, the company's own words where possible; always English (a non-English original is glossed)
  /** The site's own words when businessDescription is an English gloss of a non-English original (train round). */
  businessDescriptionOriginal?: string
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
  | 'site_changed' // after approval: Keenable Monitors saw the merchant homepage change
  | 'no_business' // the site today is a placeholder (reserved example domain, parked, "domain for sale"): nothing to verify (train round)
  | 'shared_operator' // an archived capture shares a contact detail, wallet, registration number or page template with a regulator-warned site (NETWORK_SIGNAL=on; evidence/network-*.json)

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
  /** before/after are always in English (a site in another language is glossed, English first: "medical devices (医疗器械)"; a long original is dropped), short analyst words. */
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
  /** Where the Verda per-token price came from: Verda's public price list read at startup, or the labelled fallback constant. */
  verdaPriceSource?: 'verda-api' | 'list-price' | 'assumed'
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
  /** Parts of the check that could not be completed (an API failed after retries). Never shown as "Passed":
   *  a check whose input is incomplete reads "Review" with this message. Empty or absent = complete. */
  incomplete?: { step: AgentStep; check?: CheckName; message: string }[]
  /** Ground-truth label when this domain is part of the evaluation set (evidence/). */
  label?: 'regulator_warning' | 'legitimate'
  /** The agent's own follow-up: the company looked up on the financial regulator's public register(s) for the
   *  jurisdiction the site claims. Informational: it does NOT change riskBand (the evaluation numbers stay as frozen);
   *  the memo cites it. Absent on cases frozen before 14:15. */
  register?: RegisterCheck
  /** SHA-256 (hex) of the canonical evidence the analyst sees (server/audit.ts), set when a run finishes. Absent on
   *  frozen cases: computed on read. */
  evidenceHash?: string
}

/** One regulator register lookup, done by the agent (Keenable search/fetch on the register's own site). */
export interface RegisterCheck {
  /** e.g. "UK FCA Financial Services Register", "EBA Payment Institutions Register", "Bank of Lithuania". */
  register: string
  jurisdiction: string // ISO country code or "EU", from the site's own claims or address; "unknown" when it says nothing
  /** authorised: an authorisation entry for this firm/domain; warning: a warning or unauthorised-firm entry;
   *  not_found: searched the register, no entry for this name or domain; not_applicable: the business needs no licence
   *  (e.g. a furniture shop); not_checked: no register reachable for the jurisdiction. */
  status: 'authorised' | 'warning' | 'not_found' | 'not_applicable' | 'not_checked'
  /** One sentence in analyst words: "No entry for Shumba Capital Ltd on the FCA register; the FCA warning list names shumbazs.com (2026-11-26)." */
  summary: string
  checkedAt: string // ISO
  sources: Source[] // the register pages read
  entityName?: string // the name as the register writes it
  referenceNumber?: string // e.g. FCA FRN, when authorised
}

export type AgentStep = 'history' | 'extract' | 'compare' | 'adverse_media' | 'register' | 'memo' | 'charge' | 'done' | 'error'

/** Streamed over SSE while a verification runs; the 3D scene and the working view animate from these. */
export interface AgentEvent {
  verificationId: string
  seq: number
  at: string
  step: AgentStep
  message: string // one line, analyst words: "Found 41 captures since 2014-03-02"
  layer?: Layer // emitted when a layer is ready
  flag?: Flag // emitted when a flag is raised
  /** Captures read so far, on 'extract' events: the working view's "Captures read" climbs with it. */
  progress?: { done: number; total: number }
  /** Checks whose result is final after this event; the working view flips these rows one by one. */
  checksDone?: CheckName[]
}

/** The analyst's decision on a case, stored with the run record on the server (survives reload). */
export type DecisionKind = 'approve' | 'request_info' | 'escalate_edd' | 'reject'
export interface CaseDecision {
  verificationId: string
  decision: DecisionKind
  at: string // ISO 8601
  by: string // "the analyst" in the demo
  note?: string
  /** Fingerprint of the evidence this decision was made against (server/audit.ts). Absent on older records. */
  evidenceHash?: string
  /** Who decided, without naming them: the local operator, a signed-in account, or one public browser. */
  decider?: 'operator' | 'account' | 'browser'
}

/** GET /api/verify/:id/audit: the evidence fingerprint and the caller's own decisions against it. */
export interface CaseAudit {
  id: string
  /** The stored fingerprint, or (frozen cases) the one computed on read. */
  evidenceHash: string
  hashSource: 'stored' | 'computed_on_read'
  /** The fingerprint of the record as it is now. */
  recomputedHash: string
  matches: boolean
  /** matchesCurrent null: the decision was recorded before fingerprints existed. */
  decisions: { decision: DecisionKind; at: string; evidenceHash: string | null; matchesCurrent: boolean | null }[]
}

export interface CreditBalance {
  customerId: string
  balance: number // credits; 1 verification = CREDITS_PER_VERIFICATION
  /** Monitoring is billed through a CREEM usage meter (docs/PRICING.md): one event per monitored merchant per month. */
  monitoring?: MonitoringUsage
}

export interface MonitoringUsage {
  merchants: number // merchants watched this billing month
  priceEurPerMerchantMonth: number // MONITORING_PRICE_EUR
  meter: 'creem' | 'local' // 'creem' when events reach a CREEM meter; 'local' for local-* customers
  meterId?: string // CREEM meter id
  lastEventAt?: string
  /** Usage events CREEM has not accepted yet (retried on GET /api/credits); never counted in merchants. */
  pending?: number
  /** Usage is invoiced on the Platform plan (CREEM recurring product with a usage price); pack customers are metered only. */
  invoicedOn?: 'platform_plan' | 'metered_only'
}

export const MONITORING_PRICE_EUR = 0.5 // per monitored merchant per month (docs/PRICING.md)

export const CREDITS_PER_VERIFICATION = 1
/** What a buyer can order in one CREEM checkout: any number of credits at the per-check price, VAT added on top by CREEM
 *  (tax_mode exclusive), so the net per check stays EUR 1.50. */
export const CREDIT_PURCHASE = { minCredits: 5, maxCredits: 1000, defaultCredits: 20, vat: 'exclusive' as const }
export const CREDIT_PACK = { credits: 20, priceEur: 30 } // EUR 1.50 per verification (Starter pack; other packs and plans: docs/PRICING.md)

/** HTTP API served by server/ under /api (proxied by Vite in dev). */
export interface Api {
  'GET /api/health': { ok: true; historySource: HistorySource }
  /** Frozen, committed verifications (data/cases/*.json). Every screen can cold-open from these. */
  'GET /api/cases': Verification[]
  'GET /api/cases/:id': Verification
  /** Start a live verification. Debits credits. */
  'POST /api/verify': { req: { url: string; customerId?: string }; res: { id: string } }
  'GET /api/verify/:id': Verification
  /** The stored decision, or null when none is recorded. */
  'GET /api/verify/:id/decision': CaseDecision | null
  /** Body: { decision: DecisionKind, note?: string }. Records (replaces) the decision; returns it. */
  'POST /api/verify/:id/decision': CaseDecision
  /** Evidence fingerprint stored vs recomputed, and this caller's decisions with the fingerprint each was made against. */
  'GET /api/verify/:id/audit': CaseAudit
  /** text/event-stream of AgentEvent */
  'GET /api/verify/:id/events': AgentEvent
  'GET /api/credits': CreditBalance
  /** Returns a CREEM checkout URL for a credit pack; success_url comes back to /credits/return */
  'POST /api/credits/checkout': { req: { customerId?: string }; res: { checkoutUrl: string } }
  /** Founder pre-check (EUR 9 one-off, VAT on top): CREEM checkout URL; same /credits/return + confirm path, grants 1 check. 503 when payments are not configured. */
  'POST /api/precheck/checkout': { req: { customerId?: string }; res: { checkoutUrl: string } }
  /** Portfolio Sweep (PORTFOLIO_SWEEP, EUR 375 one-off, VAT on top): CREEM checkout URL; same /credits/return + confirm path,
   *  grants PORTFOLIO_SWEEP.credits sweep credits and the buyer's sweep flag. 503 when payments are not configured. */
  'POST /api/sweep/checkout': { req: { customerId?: string }; res: { checkoutUrl: string } }
  /** Older name of POST /api/sweep/checkout (same handler, same product). */
  'POST /api/pilot/checkout': { req: { customerId?: string }; res: { checkoutUrl: string } }
  /** Called after CREEM redirects back; verifies the checkout with CREEM and grants credits. */
  'POST /api/credits/confirm': { req: { checkoutId: string }; res: CreditBalance }
  /** Dev only: restore the local demo ledger (customerId default 'local-demo'; any 'local-*' id). Never touches CREEM. */
  'POST /api/credits/reset': { req: { customerId?: string }; res: CreditBalance }
  /** Keenable Monitors (after Approve). One monitor per domain. */
  'POST /api/monitors': { req: { verificationId: string }; res: MerchantMonitor }
  'GET /api/monitors/:domain': MerchantMonitor | null // 200 with null when the domain is not watched (no console 404 on every case view)
  /** Run the monitor now (Keenable trigger), wait for the run (<= ~20 s), apply any change; same code path as the webhook. */
  'POST /api/monitors/:domain/check': { req: {}; res: MerchantMonitor }
  /** Dev only: feed a recorded monitor.page.changed event through the webhook handler (fallback for the stage). */
  'POST /api/monitors/:domain/replay': { req: {}; res: MerchantMonitor }
  /** Dev only (404 when NODE_ENV=production): stop watching the domain (deletes the Keenable monitor), so a rehearsal starts unwatched. 204, also when not watched. */
  'DELETE /api/monitors/:domain': { req: {}; res: null }
  'POST /api/webhooks/creem': unknown
  'POST /api/webhooks/keenable': unknown
  /** Forest + watchlist (train round 2026-12-04; Wow lane draws, Core serves). */
  'GET /api/forest': Forest
  'GET /api/cases/search': { id: string; domain: string; companyName?: string }[]
  'GET /api/watchlist': { merchants: MerchantMonitor[]; alerts: WatchAlert[] }
  /** text/event-stream; one event per new alert. */
  'GET /api/watchlist/events': WatchAlert
  'POST /api/watchlist/alerts/:id/review': WatchAlert
  /** Batch checks (Portfolio Sweep, 2026-12-04; server/batch.ts). 1 credit per accepted domain, from the buyer's balance.
   *  400 { error, rejected } when no domain is valid or more than BATCH_MAX_DOMAINS remain after dedupe;
   *  402 { error: 'insufficient_credits', needed, balance, missing } when the balance cannot pay for all of them. */
  'POST /api/batch': { req: { domains: string[]; customerId?: string }; res: BatchCreated }
  /** Only the buyer who created the batch; any other customer gets 404. Rows come sorted (BATCH_BUCKET_ORDER). */
  'GET /api/batch/:id': Batch
  /** The same rows as text/csv (columns BATCH_CSV_COLUMNS); same buyer-only rule. */
  'GET /api/batch/:id.csv': string
  /** Public sample of the Portfolio Sweep report, built from the evaluation file and its runs (server/sweepsample.ts). */
  'GET /api/sweep/sample': SweepSample
  /** The same rows as text/csv (columns SWEEP_SAMPLE_CSV_COLUMNS). */
  'GET /api/sweep/sample.csv': string
}

// ---------- Portfolio Sweep product (owner, 2026-12-04 10:45; replaces the EUR 499 Founding pilot) ----------
/** What a Portfolio Sweep buyer gets; the CREEM product description and the /pilot page read this one object. */
export const PORTFOLIO_SWEEP = {
  name: 'Portfolio Sweep',
  priceEur: 375,
  credits: 250, // granted on purchase, marked sweep
  includes: [
    'A check on up to 250 businesses from a list of websites you send, done within 48 hours',
    'A ranked report: Escalate, Review, or nothing above low',
    'A memo for each flagged business: what changed, when, and the source',
    'A 30-minute walkthrough of the Escalate cases with your risk lead',
    'The Escalate cases are monitored free for 30 days',
  ],
  batchDomains: 250,
  deliveryHours: 48,
  freeMonitoringDays: 30, // Escalate cases only
  callMinutes: 30,
} as const
/** @deprecated Use PORTFOLIO_SWEEP (the Founding pilot was replaced by the Portfolio Sweep). */
export const FOUNDING_PILOT = PORTFOLIO_SWEEP

// ---------- Batch checks (Portfolio Sweep, 2026-12-04) ----------
export const BATCH_MAX_DOMAINS = PORTFOLIO_SWEEP.batchDomains
/** Where a row sorts in the queue: Escalate, Review, No findings, then incomplete (a failed or partial check, never
 *  counted as "No findings"), then rows still queued or running. */
export type BatchBucket = 'escalate' | 'review' | 'no_findings' | 'incomplete' | 'pending'
export const BATCH_BUCKET_ORDER: BatchBucket[] = ['escalate', 'review', 'no_findings', 'incomplete', 'pending']
export interface BatchRow {
  domain: string
  verificationId?: string // set once the check started; links to /cases/<id> when status is done or error
  status: 'queued' | 'running' | 'done' | 'error'
  riskBand?: RiskBand
  /** The strongest finding: highest severity, then the most recent. */
  topFinding?: { title: string; at: string; severity: Severity }
  /** A part of the check could not be completed, or the check failed (its credit was refunded). */
  incomplete: boolean
  bucket: BatchBucket
  error?: string
}
export interface Batch {
  id: string // `b_<yyyymmddhhmmss>_<8 hex>`
  createdAt: string
  finishedAt?: string
  status: 'running' | 'done'
  total: number
  counts: Record<BatchBucket, number>
  creditsCharged: number // refunds already subtracted
  rows: BatchRow[]
  /** Present when the batch's buyer bought the Portfolio Sweep: its Escalate rows are monitored free for this many days
   *  (a display line; monitors are not started automatically). */
  sweep?: { freeMonitoringDays: number }
}
export interface BatchCreated {
  id: string
  accepted: string[] // normalised domains, in input order, one check each
  rejected: { input: string; reason: string }[]
  duplicates: string[] // inputs dropped because the same domain was already in the list
  credits: number // credits the batch will use (accepted.length × CREDITS_PER_VERIFICATION)
}
export const BATCH_CSV_COLUMNS = ['domain', 'verification_id', 'status', 'risk_band', 'top_finding', 'top_finding_date', 'incomplete'] as const

// ---------- Forest + watchlist (train round, 2026-12-04) ----------
// Every checked company is a tree; watched merchants grow a new scar when monitoring raises an alert.
// Values, never verdicts: no "scam"/"clean" labels anywhere in the forest.
export type TreeGroup = 'watching' | 'case' | 'warned' | 'licensed' | 'young_licensed'
/** One per capture, oldest first; severity null = nothing changed in this capture. */
export interface ForestRing {
  at: string
  severity: Severity | null
}
export interface ForestTree {
  domain: string
  verificationId: string
  companyName?: string
  group: TreeGroup
  firstSeenAt?: string
  lastCapturedAt?: string
  rings: ForestRing[]
  riskBand: RiskBand
  /** At most 3, most severe first. */
  topFlags: { kind: FlagKind; severity: Severity; at: string; title: string }[]
  monitor?: { since: string; lastCheckAt?: string; openAlerts: number }
  /** Tracking/wallet fingerprints shared with other trees (drawn as roots); empty until the network signal exists. */
  sharedIds?: string[]
}
export interface WatchAlert {
  id: string
  domain: string
  verificationId: string
  at: string // ISO, when Tervas recorded it
  dueBy: string // at + 72 h: Mastercard scam-merchant monitoring asks acquirers to start investigating within 72 h
  kind: 'site_changed' | 'adverse_media'
  severity: Severity
  title: string
  summary?: string
  status: 'open' | 'reviewed'
  sources: Source[]
}
export interface Forest {
  generatedAt: string
  trees: ForestTree[]
}

// ---------- UI <-> logic derivations (parallax build, orchestrator 2026-12-03) ----------
// Implemented by parallax-logic in web/src/lib/derive.ts as the `Derivations` functions below;
// screens import them and never re-derive. All copy that carries meaning (counts, dates, labels) is formatted there once.

/** The seven checks on the working view, in display order. */
export type CheckName = 'Site age' | 'Business line' | 'Company name' | 'Address' | 'Team page' | 'Adverse media' | 'Store policies'
export const CHECK_ORDER: CheckName[] = ['Site age', 'Business line', 'Company name', 'Address', 'Team page', 'Adverse media', 'Store policies']
/** none of that kind -> passed; any high -> failed; otherwise review; pending while a run has not reached that check. */
export type CheckResult = 'pending' | 'passed' | 'review' | 'failed'

export interface CheckRow {
  name: CheckName
  result: CheckResult
  /** One line: `flag.title: flag.detail` of the strongest flag, or a passed line in analyst words. */
  message: string
  /** Flags of this check's kinds, strongest first (evidence for the expand). */
  flags: Flag[]
}

/** The opening screen's sentence, derived from one frozen case (brief section 4, row 1). */
export interface OpeningStory {
  caseId: string
  domain: string
  kind: 'business_change' | 'young_site'
  /** The full sentence, e.g. "example.com was a furniture shop in 2019. Since March 2024 it sells crypto." */
  sentence: string
  captureCount: number
  /** "Read from 23 captures of its website by Keenable Time Machine." */
  supportLine: string
}

/** One finished firm of the evaluation (evidence/eval-<time>.json). */
export interface EvalRow {
  domain: string
  label: 'regulator_warning' | 'legitimate'
  /** Where the label comes from: the regulator's warning page, or the firm's licence register entry. */
  labelSource: string
  verificationId?: string
  riskBand?: RiskBand
  flags: { kind: FlagKind; severity: Severity; at: string }[]
  captures: number
  firstSeenAt?: string
  error?: string // a failed run is recorded, never dropped or counted as "no findings"
  /** Parts of the check that failed after retries: the row is counted as incomplete, never as a finding or as clean. */
  incomplete?: Verification['incomplete']
}

export interface EvalFile {
  startedAt: string
  finishedAt?: string
  rows: EvalRow[]
}

/** "raised a finding" = riskBand !== 'no_findings' (errored rows are excluded from n and reported separately). */
export interface ProofSummary {
  source: 'evaluation' | 'cases' // 'cases' only until an evaluation file exists
  file?: string
  /** escalated = risk band Escalate (at least one high-severity finding); raised = Review or Escalate. */
  warned: { escalated: number; raised: number; total: number }
  legitimate: { escalated: number; raised: number; total: number }
  errors: number
  incomplete: number // runs left out of both counts because a part of the check failed
  rows: EvalRow[] // for the row of ring discs
  /** Headline (owner 12:55): "<a> of <n> regulator-warned firms were escalated for review. <b> of <n> legitimate fintechs were." */
  sentence: string
}

export interface Derivations {
  openingStory(cases: Verification[]): OpeningStory | null
  checkRows(v: Verification, opts?: { running?: boolean; reached?: AgentStep[] }): CheckRow[]
  proofSummary(evals: EvalFile | null, cases: Verification[]): ProofSummary
  riskBandLabel(b: RiskBand): 'Nothing above low' | 'Review' | 'Escalate'
}

// ---------- Keenable Monitors (after approval) ----------
export interface MonitorCheck {
  at: string // ISO, when Keenable ran the check
  changed: boolean
  via: 'webhook' | 'check_now' | 'replay' // how the result reached us
  summary?: string
  added?: string[]
  removed?: string[]
}

export interface MerchantMonitor {
  domain: string
  verificationId: string // the case that was approved
  monitorId: string // Keenable mon_...
  url: string // watched homepage
  since: string // ISO, when the monitor was created ("Watching since <date>")
  /** ISO, when Keenable finished the first snapshot; absent while it is still being taken (Check now answers 409 then). */
  baselineAt?: string
  status: 'active' | 'paused' | 'disabled'
  webhook: boolean // true when Keenable delivers signed webhooks to us (public URL configured)
  /** The CREEM usage event that bills this merchant's monitoring month (idempotent per domain and month). */
  billing?: { meter: 'creem' | 'local'; eventId: string; at: string; priceEur: number }
  checks: MonitorCheck[] // newest first
  /** Findings raised after approval, kind 'site_changed', title "Site changed after approval". */
  findings: Flag[]
}

// ---------- Portfolio Sweep sample report (/sweep/sample, train round 2026-12-04) ----------
// Every number comes from the evaluation file and its runs in evidence/. Bands only, never a verdict on a firm.
export interface SweepSampleRow {
  rank: number // 1 = first in the report (Escalate first)
  domain: string
  companyName?: string
  verificationId: string // the run in evidence/runs/
  riskBand: RiskBand
  /** The evaluation label (ground truth), with its source page. */
  label: 'regulator_warning' | 'legitimate'
  labelSource?: string
  firstSeenAt?: string
  captures: number
  checkedAt: string // when the run finished
  flagCounts: Record<Severity, number>
  /** At most 2, most severe first, then newest; row wording (no source host, no verdict words). */
  topFindings: { title: string; at: string; severity: Severity }[]
  memo: string
  model: string
  flags: Flag[] // the full dated record, oldest first
}
export interface SweepSample {
  generatedAt: string
  evaluation: { file: string; startedAt: string; finishedAt?: string; firms: number; warned: number; licensed: number }
  counts: Record<RiskBand, number>
  /** Firms of the evaluation without a finished, complete record: counted here, never shown as "nothing above low". */
  leftOut: { domain: string; reason: string }[]
  rows: SweepSampleRow[] // ranked
}
export const SWEEP_SAMPLE_CSV_COLUMNS = [
  'rank',
  'domain',
  'company',
  'band',
  'finding_1',
  'finding_1_date',
  'finding_2',
  'finding_2_date',
  'high',
  'medium',
  'low',
  'first_seen',
  'captures',
  'checked_at',
  'verification_id',
  'evaluation_label',
] as const
