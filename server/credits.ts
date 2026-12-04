// Credits: CREEM customer-credits accounts, plus a local ledger in data/runtime/ when no CREEM customer exists yet.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDIT_PACK, CREDITS_PER_VERIFICATION, PORTFOLIO_SWEEP, type CreditBalance } from '../shared/contract.ts'
import * as creem from './clients/creem.ts'
import { packForProduct } from './packs.ts'
import { recordSweepOrder } from './sweeps.ts'
import type { CreemMode } from './env.ts'

const runtimeDir = join(process.cwd(), 'data', 'runtime')
const stateFile = join(runtimeDir, 'credits.json')

export const LOCAL_CUSTOMER_ID = 'local-demo'
/** The customer of every public request (through the tunnel) that names no customer and holds no buyer cookie (S1). */
export const PUBLIC_CUSTOMER_ID = 'local-public'
/** Checks the public demo customer starts with (and gets back on a reset). 0 since the owner's 2026-12-04 10:00 call:
 *  "remove the free checks from the site": every public check needs a paid CREEM credit. */
export const PUBLIC_ALLOWANCE_CHECKS = 0
/** Customers on the local ledger (no CREEM account): the demo customer and e.g. `local-eval` for the evaluation run. */
export const isLocalCustomer = (id: string): boolean => id.startsWith('local-')
export const CREDIT_PACK_EXTERNAL_ID = `credit-pack-${CREDIT_PACK.credits}`
const ACCOUNT_NAME = 'verifications'

interface LedgerEntry {
  at: string
  customerId: string
  delta: number
  reason: string
  ref: string
}

interface RuntimeState {
  productId?: string
  productKey?: string // `<mode>:credit-unit-<price in cents>c-ex`: the cached productId is valid only for that mode and price
  precheckProductId?: string
  precheckProductKey?: string // `<mode>:founder-precheck-<price in cents>c`
  /** Buyers of the founder pre-check: their case gets the founder view (docs/PRICING.md). customerId -> purchase. */
  founders?: Record<string, { checkoutId: string; at: string; mode: CreemMode }>
  sweepProductId?: string
  /** Sweep products made before a rename (still granted if a buyer paid one): ids from earlier sweepProductKey values. */
  legacySweepProductIds?: string[]
  sweepProductKey?: string // `<mode>:portfolio-sweep-<price in cents>c`
  /** Portfolio Sweep buyers (batch endpoint and monitoring read this). customerId -> purchase; credits = sweep credits granted. */
  sweeps?: Record<string, { checkoutId: string; at: string; mode: CreemMode; credits: number }>
  defaultCustomerId?: string // the last customer who bought a pack through CREEM
  accounts: Record<string, string> // customerId -> CREEM credit account id
  grantedCheckouts: Record<string, { customerId: string; at: string }>
  webhookEvents: Record<string, string> // event id -> processed at
  localLedger: LedgerEntry[]
  creemCharges: Record<string, { customerId: string; credits: number; at: string; refundedAt?: string }> // run id -> CREEM debit
}

/** credits.json exists but cannot be read: fail closed (routes answer 503), never treat the ledger as empty (R3). */
export class LedgerUnreadableError extends Error {
  constructor(cause: unknown) {
    super(`credits ledger unreadable (${(cause as Error)?.message ?? cause})`)
  }
}

function load(): RuntimeState {
  const empty: RuntimeState = { accounts: {}, grantedCheckouts: {}, webhookEvents: {}, localLedger: [], creemCharges: {} }
  if (!existsSync(stateFile)) return empty
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(stateFile, 'utf8'))
  } catch (e) {
    throw new LedgerUnreadableError(e)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new LedgerUnreadableError('not an object')
  return { ...empty, ...(parsed as Partial<RuntimeState>) }
}

/** Write a temp file and rename it over credits.json, so a crash or a parallel reader never sees a torn file. */
function save(s: RuntimeState): void {
  mkdirSync(runtimeDir, { recursive: true })
  const tmp = `${stateFile}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(s, null, 2))
  renameSync(tmp, stateFile)
}

export function runtimeState(): RuntimeState {
  return load()
}

export function markWebhookEvent(id: string): boolean {
  const s = load()
  if (s.webhookEvents[id]) return false
  s.webhookEvents[id] = new Date().toISOString()
  save(s)
  return true
}

/**
 * Resolve which customer a request is for: explicit, else (local requests only) the last CREEM buyer, else the local
 * demo customer. A public request (through the tunnel) never falls back to another customer: it gets local-public (S1).
 */
export function resolveCustomer(customerId?: string, opts: { publicRequest?: boolean } = {}): string {
  if (customerId) return customerId
  if (opts.publicRequest) return PUBLIC_CUSTOMER_ID
  return load().defaultCustomerId ?? LOCAL_CUSTOMER_ID
}

async function accountFor(customerId: string): Promise<string> {
  const s = load()
  if (s.accounts[customerId]) return s.accounts[customerId]
  const acc = await creem.getOrCreateCreditAccount(customerId, ACCOUNT_NAME)
  const s2 = load()
  s2.accounts[customerId] = acc.id
  save(s2)
  return acc.id
}

function localBalance(s: RuntimeState, customerId: string): number {
  return s.localLedger.filter((e) => e.customerId === customerId).reduce((a, e) => a + e.delta, 0)
}

export async function getBalance(customerId?: string): Promise<CreditBalance & { ledger: 'creem' | 'local' }> {
  const id = resolveCustomer(customerId)
  if (isLocalCustomer(id)) {
    const s = load()
    ensureLocalAllowance(s, id)
    return { customerId: id, balance: localBalance(load(), id), ledger: 'local' }
  }
  const acc = await accountFor(id)
  return { customerId: id, balance: await creem.accountBalance(acc), ledger: 'creem' }
}

/** Starting credits of a local-ledger customer: one pack, or PUBLIC_ALLOWANCE_CHECKS checks for the public demo customer. */
export function localAllowance(customerId: string): number {
  if (isPublicVisitor(customerId)) return FREE_CHECKS_PER_VISITOR * CREDITS_PER_VERIFICATION
  return customerId === PUBLIC_CUSTOMER_ID ? PUBLIC_ALLOWANCE_CHECKS * CREDITS_PER_VERIFICATION : CREDIT_PACK.credits
}

// ---- per-browser free checks (train round 2026-12-04; set up in server/visitor.ts and server/public.ts) ----
/** Free checks each public browser starts with, on its own ledger customer `local-public-<visitor id>`: none (owner
 *  2026-12-04 10:00). The per-browser customer stays so a balance is never shared between visitors. */
export const FREE_CHECKS_PER_VISITOR = 0
export const PUBLIC_VISITOR_PREFIX = `${PUBLIC_CUSTOMER_ID}-`
export const isPublicVisitor = (customerId: string): boolean => customerId.startsWith(PUBLIC_VISITOR_PREFIX)

/** The local demo customer starts with one pack's worth of credits so the demo runs before a CREEM purchase. */
function ensureLocalAllowance(s: RuntimeState, customerId: string): void {
  if (localAllowance(customerId) === 0) return // public visitors: no free checks, and no ledger line per visitor
  if (s.localLedger.some((e) => e.customerId === customerId && e.ref === 'local-allowance')) return
  s.localLedger.push({
    at: new Date().toISOString(),
    customerId,
    delta: localAllowance(customerId),
    reason: isPublicVisitor(customerId) ? 'free checks for this browser' : customerId === PUBLIC_CUSTOMER_ID ? 'public demo allowance' : 'local demo allowance (no CREEM customer yet)',
    ref: 'local-allowance',
  })
  save(s)
}

export interface ChargeResult {
  ledger: 'creem' | 'local'
  customerId: string
  charged: number
  balance?: number
  message: string
}

/** The evaluation runner's customer (evidence/: ~60 firms through POST /api/verify or the CLI). */
export const EVAL_CUSTOMER_ID = 'local-eval'
/**
 * `local-eval` is never blocked outside production: the evaluation runs far more checks than one pack, and an
 * evaluation that stops at credit 10 would record fake errors. Its debits are still written (balance goes negative),
 * so the ledger shows what the evaluation used. Every other customer, `local-demo` included, is blocked at 0.
 */
/** The evaluation may overdraw only with an explicit opt-in (ALLOW_EVAL_OVERDRAFT=1, dev .env) and never in production. */
export const evalOverdraftAllowed = (): boolean => process.env.ALLOW_EVAL_OVERDRAFT === '1' && process.env.NODE_ENV !== 'production'
const neverBlocked = (customerId: string): boolean => customerId === EVAL_CUSTOMER_ID && evalOverdraftAllowed()

export class InsufficientCreditsError extends Error {
  constructor(
    readonly customerId: string,
    readonly balance: number,
  ) {
    super(`insufficient_credits: ${customerId} has ${balance} credit${balance === 1 ? '' : 's'}`)
  }
}

// Check-then-debit must not interleave for one customer (parallel POSTs with 1 credit left): one queue per customer.
const queues = new Map<string, Promise<unknown>>()
function serialized<T>(customerId: string, fn: () => Promise<T>): Promise<T> {
  const p = (queues.get(customerId) ?? Promise.resolve()).then(fn, fn)
  const tail = p.catch(() => undefined)
  queues.set(customerId, tail)
  tail.then(() => {
    if (queues.get(customerId) === tail) queues.delete(customerId)
  })
  return p
}

const refundRef = (runId: string) => `refund:${runId}`

/** True when a run id was already charged or refunded on either ledger (a new run must take a fresh id). */
export function runIdUsed(runId: string): boolean {
  const s = load()
  return !!s.creemCharges[runId] || s.localLedger.some((e) => e.ref === runId || e.ref === refundRef(runId))
}

/**
 * Debit one verification at the START of a run; idempotent on the run id. Throws InsufficientCreditsError
 * (before anything runs) when the customer cannot pay. Calls for one customer are serialized.
 */
export function reserveVerification(runId: string, credits: number, customerId?: string): Promise<ChargeResult> {
  const id = resolveCustomer(customerId)
  return serialized(id, async (): Promise<ChargeResult> => {
    if (isLocalCustomer(id)) {
      ensureLocalAllowance(load(), id)
      const s = load()
      const before = localBalance(s, id)
      if (s.localLedger.some((e) => e.customerId === id && e.ref === runId)) {
        return { ledger: 'local', customerId: id, charged: credits, balance: before, message: `Charged ${credits} credit (local ledger); balance ${before}` }
      }
      if (before < credits && !neverBlocked(id)) throw new InsufficientCreditsError(id, before)
      s.localLedger.push({ at: new Date().toISOString(), customerId: id, delta: -credits, reason: 'verification', ref: runId })
      save(s)
      const balance = localBalance(load(), id)
      return {
        ledger: 'local',
        customerId: id,
        charged: credits,
        balance,
        message: `Charged ${credits} credit (local ledger, no CREEM customer yet): balance ${before} → ${balance}`,
      }
    }
    const acc = await accountFor(id)
    const before = await creem.accountBalance(acc)
    if (load().creemCharges[runId]) {
      return { ledger: 'creem', customerId: id, charged: credits, balance: before, message: `Charged ${credits} CREEM credit to ${id}; balance ${before}` }
    }
    if (before < credits) throw new InsufficientCreditsError(id, before)
    await creem.debitAccount(acc, credits, runId, `verification ${runId}`)
    const s = load()
    s.creemCharges[runId] = { customerId: id, credits, at: new Date().toISOString() }
    save(s)
    const balance = await creem.accountBalance(acc)
    return { ledger: 'creem', customerId: id, charged: credits, balance, message: `Charged ${credits} CREEM credit to ${id}: balance ${before} → ${balance}` }
  })
}

/** Give back the credit of a run that ended in error; idempotent on the run id. Null when the run was never charged. */
export function refundVerification(runId: string, customerId?: string): Promise<ChargeResult | null> {
  const id = resolveCustomer(customerId)
  return serialized(id, async (): Promise<ChargeResult | null> => {
    if (isLocalCustomer(id)) {
      const s = load()
      const debit = s.localLedger.find((e) => e.customerId === id && e.ref === runId && e.delta < 0)
      if (!debit) return null
      if (!s.localLedger.some((e) => e.customerId === id && e.ref === refundRef(runId))) {
        s.localLedger.push({ at: new Date().toISOString(), customerId: id, delta: -debit.delta, reason: 'refund: verification failed', ref: refundRef(runId) })
        save(s)
      }
      const balance = localBalance(load(), id)
      return { ledger: 'local', customerId: id, charged: 0, balance, message: `Refunded ${-debit.delta} credit (the check failed): balance ${balance}` }
    }
    const charge = load().creemCharges[runId]
    if (!charge) return null
    const acc = await accountFor(charge.customerId)
    if (!charge.refundedAt) {
      await creem.creditAccount(acc, charge.credits, `refund-${runId}`, `refund ${runId} (verification failed)`)
      const s = load()
      s.creemCharges[runId] = { ...charge, refundedAt: new Date().toISOString() }
      save(s)
    }
    const balance = await creem.accountBalance(acc)
    return { ledger: 'creem', customerId: charge.customerId, charged: 0, balance, message: `Refunded ${charge.credits} CREEM credit (the check failed): balance ${balance}` }
  })
}

/** A completed checkout for something other than today's credit pack (an old pack, the Platform plan): nothing granted (S4). */
export class NotCreditPackError extends Error {
  constructor(
    readonly checkoutId: string,
    readonly productId: string | undefined,
  ) {
    super(`Checkout ${checkoutId} is for product ${productId ?? 'unknown'}, not the current credit pack: no credits granted`)
  }
}

/** Cache key of a CREEM product: mode first, so a test-mode product id is never sent to the live API (or back). */
export const productCacheKey = (mode: CreemMode, externalId: string): string => `${mode}:${externalId}`

export async function ensureCreditPackProduct(): Promise<string> {
  // The CREEM product is keyed by mode, pack size AND price, so changing CREDIT_PACK in shared/contract.ts or
  // switching CREEM_MODE creates (or reuses) the matching product instead of charging from a cached id.
  // One product = one credit at the per-check price, VAT on top; the buyer picks the number of credits (checkout units).
  const externalId = `credit-unit-${Math.round((CREDIT_PACK.priceEur / CREDIT_PACK.credits) * 100)}c-ex`
  const key = productCacheKey(creem.currentMode(), externalId)
  const s = load()
  if (s.productId && s.productKey === key) return s.productId
  const p = await creem.upsertProduct({
    external_id: externalId,
    name: 'Business verification credit',
    description: 'One business verification: web history, change flags, adverse media and an analyst memo',
    price: Math.round((CREDIT_PACK.priceEur / CREDIT_PACK.credits) * 100),
    currency: 'EUR',
    billing_type: 'onetime',
    tax_mode: 'exclusive',
    tax_category: 'saas',
  })
  const s2 = load()
  s2.productId = p.id
  s2.productKey = key
  save(s2)
  return p.id
}

/**
 * Founder pre-check (docs/PRICING.md: EUR 9 one-off): one check of the founder's own domain before they apply to a
 * platform. Grants FOUNDER_PRECHECK.credits credit and marks the buyer as a founder (isFounder), so their case can
 * open in the founder view.
 */
// PARALLAX-QUESTION: PRICING.md says "EUR 9 one-off" without saying whether VAT is included; kept the same convention
// as the credit product (tax_mode exclusive, VAT added on top by CREEM).
export const FOUNDER_PRECHECK = { priceEur: 9, credits: 1 } as const
export const FOUNDER_PRECHECK_EXTERNAL_ID = `founder-precheck-${FOUNDER_PRECHECK.priceEur * 100}c`

export async function ensurePrecheckProduct(): Promise<string> {
  const key = productCacheKey(creem.currentMode(), FOUNDER_PRECHECK_EXTERNAL_ID)
  const s = load()
  if (s.precheckProductId && s.precheckProductKey === key) return s.precheckProductId
  const p = await creem.upsertProduct({
    external_id: FOUNDER_PRECHECK_EXTERNAL_ID,
    name: 'Founder pre-check',
    description: 'One check of your own business website before you apply to a payment platform: web history, change flags, adverse media',
    price: FOUNDER_PRECHECK.priceEur * 100,
    currency: 'EUR',
    billing_type: 'onetime',
    tax_mode: 'exclusive',
    tax_category: 'saas',
  })
  const s2 = load()
  s2.precheckProductId = p.id
  s2.precheckProductKey = key
  save(s2)
  return p.id
}

// v2 (mik, 2026-12-04): named and described as software output (checks + report), not as a service; the v1 product
// stays grantable through legacySweepProductIds.
export const PORTFOLIO_SWEEP_EXTERNAL_ID = `portfolio-sweep-${PORTFOLIO_SWEEP.priceEur * 100}c-v2`
export const SWEEP_PRODUCT_NAME = 'Tervas Portfolio Sweep: up to 250 checks + ranked report'
export const SWEEP_PRODUCT_DESCRIPTION =
  'Software output: up to 250 business verifications (web history, change flags, adverse media) of the websites you send, delivered within 48 hours as a ranked report (Escalate, Review, nothing above low) with a dated, sourced memo per flagged business; the Escalate cases monitored free for 30 days.'

/** Portfolio Sweep (shared/contract.ts PORTFOLIO_SWEEP, EUR 375 one-off): 250 sweep credits plus the buyer's sweep flag. */
// PARALLAX-QUESTION: VAT handling not stated for EUR 375; same convention as the other products (exclusive, VAT on top).
export async function ensureSweepProduct(): Promise<string> {
  const key = productCacheKey(creem.currentMode(), PORTFOLIO_SWEEP_EXTERNAL_ID)
  const s = load()
  if (s.sweepProductId && s.sweepProductKey === key) return s.sweepProductId
  const p = await creem.upsertProduct({
    external_id: PORTFOLIO_SWEEP_EXTERNAL_ID,
    name: SWEEP_PRODUCT_NAME,
    description: SWEEP_PRODUCT_DESCRIPTION,
    price: PORTFOLIO_SWEEP.priceEur * 100,
    currency: 'EUR',
    billing_type: 'onetime',
    tax_mode: 'exclusive',
    tax_category: 'saas',
  })
  const s2 = load()
  if (s2.sweepProductId && s2.sweepProductId !== p.id)
    s2.legacySweepProductIds = [...new Set([...(s2.legacySweepProductIds ?? []), s2.sweepProductId])]
  s2.sweepProductId = p.id
  s2.sweepProductKey = key
  save(s2)
  return p.id
}

export interface SweepPurchase {
  checkoutId: string
  at: string
  mode: CreemMode
  credits: number
}
/** The Portfolio Sweep purchase of this customer, or null (batch endpoint and monitoring check this). */
export function sweepOf(customerId: string): SweepPurchase | null {
  return load().sweeps?.[customerId] ?? null
}
export const isSweep = (customerId: string): boolean => sweepOf(customerId) !== null

/** True when this customer bought the founder pre-check (their case gets the founder view). */
export function isFounder(customerId: string): boolean {
  return !!load().founders?.[customerId]
}

/**
 * Grant credits for a completed checkout; idempotent on checkout id (locally and via CREEM idempotency_key).
* The credit product grants one credit per unit; the founder pre-check grants FOUNDER_PRECHECK.credits and the founder
 * flag; the Portfolio Sweep grants PORTFOLIO_SWEEP.credits sweep credits and the sweep flag; any other product grants nothing (NotCreditPackError, S4).
 */
export async function grantForCheckout(checkout: creem.Checkout): Promise<CreditBalance> {
  if (checkout.status !== 'completed') throw new Error(`Checkout ${checkout.id} is ${checkout.status ?? 'unknown'}, not completed`)
  const customerId = creem.checkoutCustomerId(checkout)
  if (!customerId) throw new Error(`Checkout ${checkout.id} has no customer`)
  const productId = creem.checkoutProductId(checkout)
  if (!productId) throw new NotCreditPackError(checkout.id, productId)
  // Already granted (webhook and return page both call this): don't call CREEM again, so a replayed confirm can never
  // grant twice even after CREEM's idempotency_key has expired.
  const done = load().grantedCheckouts[checkout.id]
  if (done) {
    const swept = load().sweeps?.[done.customerId]?.checkoutId === checkout.id
    return { customerId: done.customerId, balance: await creem.accountBalance(await accountFor(done.customerId)), ...(swept ? { sweep: true } : {}) } as CreditBalance
  }
  let credits: number
  let reference: string
  let founder = false
  let sweep = false
  if (productId === (await ensureCreditPackProduct())) {
    credits = Math.max(1, Math.floor(Number((checkout as any).units ?? 1) || 1))
    reference = `credit pack ${checkout.id}`
  } else if (productId === (await ensurePrecheckProduct())) {
    credits = FOUNDER_PRECHECK.credits // one domain, whatever units the checkout says
    reference = `founder pre-check ${checkout.id}`
    founder = true
  } else if (productId === (await ensureSweepProduct()) || (load().legacySweepProductIds ?? []).includes(productId)) {
    credits = PORTFOLIO_SWEEP.credits
    reference = `portfolio sweep ${checkout.id}` // CREEM ledger reference marks these credits as sweep credits
    sweep = true
  } else {
    // Team / Growth packs (server/packs.ts): a fixed number of credits, whatever units the checkout says.
    const pack = await packForProduct(productId)
    if (!pack) throw new NotCreditPackError(checkout.id, productId)
    credits = pack.credits
    reference = `${pack.name} pack ${checkout.id}`
  }
  const acc = await accountFor(customerId)
  await creem.creditAccount(acc, credits, `checkout-${checkout.id}`, reference)
  const s = load()
  s.grantedCheckouts[checkout.id] = s.grantedCheckouts[checkout.id] ?? { customerId, at: new Date().toISOString() }
  s.defaultCustomerId = customerId
  if (sweep && !s.sweeps?.[customerId])
    s.sweeps = { ...s.sweeps, [customerId]: { checkoutId: checkout.id, at: new Date().toISOString(), mode: creem.currentMode(), credits } }
  if (founder) s.founders = { ...s.founders, [customerId]: s.founders?.[customerId] ?? { checkoutId: checkout.id, at: new Date().toISOString(), mode: creem.currentMode() } }
  save(s)
  // Sweep orders also go to data/runtime/sweeps.jsonl once per checkout, so the team follows up (server/sweeps.ts).
  if (sweep) await recordSweepOrder(checkout, customerId).catch((e) => console.error('sweep order not recorded', (e as Error).message))
  return { customerId, balance: await creem.accountBalance(acc), ...(sweep ? { sweep: true } : {}) } as CreditBalance
}

/** Dev only (demo reset): put a local-ledger customer back to its starting allowance. CREEM balances are never touched. */
export function resetLocalCredits(customerId: string = LOCAL_CUSTOMER_ID): CreditBalance {
  if (!isLocalCustomer(customerId)) throw new Error('only local-ledger customers can be reset')
  const s = load()
  // Drop the old allowance too, so the reset always matches today's CREDIT_PACK (it was 10, now 20).
  s.localLedger = s.localLedger.filter((e) => e.customerId !== customerId)
  ensureLocalAllowance(s, customerId)
  save(s)
  return { customerId, balance: localBalance(load(), customerId) }
}

/** Which customer ids an HTTP request may name: CREEM customers, the demo customer, and local-eval only when the eval overdraft is opted in. */
export function requestCustomerAllowed(customerId?: string): boolean {
  if (!customerId || !isLocalCustomer(customerId)) return true
  return customerId === LOCAL_CUSTOMER_ID || customerId === PUBLIC_CUSTOMER_ID || (customerId === EVAL_CUSTOMER_ID && evalOverdraftAllowed())
}
