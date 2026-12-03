// Credits: CREEM customer-credits accounts, plus a local ledger in data/runtime/ when no CREEM customer exists yet.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDIT_PACK, type CreditBalance } from '../shared/contract.ts'
import * as creem from './clients/creem.ts'

const runtimeDir = join(process.cwd(), 'data', 'runtime')
const stateFile = join(runtimeDir, 'credits.json')

export const LOCAL_CUSTOMER_ID = 'local-demo'
/** Customers on the local ledger (no CREEM account): the demo customer and e.g. `local-eval` for the evaluation run. */
export const isLocalCustomer = (id: string): boolean => id.startsWith('local-')
export const CREDIT_PACK_EXTERNAL_ID = 'credit-pack-10'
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
  defaultCustomerId?: string // the last customer who bought a pack through CREEM
  accounts: Record<string, string> // customerId -> CREEM credit account id
  grantedCheckouts: Record<string, { customerId: string; at: string }>
  webhookEvents: Record<string, string> // event id -> processed at
  localLedger: LedgerEntry[]
}

function load(): RuntimeState {
  const empty: RuntimeState = { accounts: {}, grantedCheckouts: {}, webhookEvents: {}, localLedger: [] }
  if (!existsSync(stateFile)) return empty
  try {
    return { ...empty, ...JSON.parse(readFileSync(stateFile, 'utf8')) }
  } catch {
    return empty
  }
}

function save(s: RuntimeState): void {
  mkdirSync(runtimeDir, { recursive: true })
  writeFileSync(stateFile, JSON.stringify(s, null, 2))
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

/** Resolve which customer a request is for: explicit, else the last CREEM buyer, else the local demo customer. */
export function resolveCustomer(customerId?: string): string {
  if (customerId) return customerId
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

/** The local demo customer starts with one pack's worth of credits so the demo runs before a CREEM purchase. */
function ensureLocalAllowance(s: RuntimeState, customerId: string): void {
  if (s.localLedger.some((e) => e.customerId === customerId && e.ref === 'local-allowance')) return
  s.localLedger.push({
    at: new Date().toISOString(),
    customerId,
    delta: CREDIT_PACK.credits,
    reason: 'local demo allowance (no CREEM customer yet)',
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

/** Debit credits for one verification; idempotent on verificationId. */
export async function chargeVerification(verificationId: string, credits: number, customerId?: string): Promise<ChargeResult> {
  const id = resolveCustomer(customerId)
  if (isLocalCustomer(id)) {
    const s = load()
    ensureLocalAllowance(s, id)
    const s2 = load()
    if (!s2.localLedger.some((e) => e.customerId === id && e.ref === verificationId)) {
      s2.localLedger.push({ at: new Date().toISOString(), customerId: id, delta: -credits, reason: 'verification', ref: verificationId })
      save(s2)
    }
    const balance = localBalance(load(), id)
    return {
      ledger: 'local',
      customerId: id,
      charged: credits,
      balance,
      message: `Charged ${credits} credit on the local ledger (no CREEM customer set up yet); ${balance} left`,
    }
  }
  const acc = await accountFor(id)
  await creem.debitAccount(acc, credits, verificationId, `verification ${verificationId}`)
  const balance = await creem.accountBalance(acc)
  return { ledger: 'creem', customerId: id, charged: credits, balance, message: `Charged ${credits} CREEM credit to ${id}; ${balance} left` }
}

export async function ensureCreditPackProduct(): Promise<string> {
  const s = load()
  if (s.productId) return s.productId
  const p = await creem.upsertProduct({
    external_id: CREDIT_PACK_EXTERNAL_ID,
    name: `Business verification credits (${CREDIT_PACK.credits})`,
    description: `${CREDIT_PACK.credits} business verifications: web history, change flags, adverse media and an analyst memo`,
    price: CREDIT_PACK.priceEur * 100,
    currency: 'EUR',
    billing_type: 'onetime',
  })
  const s2 = load()
  s2.productId = p.id
  save(s2)
  return p.id
}

/** Grant one credit pack for a completed checkout; idempotent on checkout id (locally and via CREEM idempotency_key). */
export async function grantForCheckout(checkout: creem.Checkout): Promise<CreditBalance> {
  if (checkout.status !== 'completed') throw new Error(`Checkout ${checkout.id} is ${checkout.status ?? 'unknown'}, not completed`)
  const customerId = creem.checkoutCustomerId(checkout)
  if (!customerId) throw new Error(`Checkout ${checkout.id} has no customer`)
  const units = Number((checkout as any).units ?? 1) || 1
  const acc = await accountFor(customerId)
  await creem.creditAccount(acc, CREDIT_PACK.credits * units, `checkout-${checkout.id}`, `credit pack ${checkout.id}`)
  const s = load()
  s.grantedCheckouts[checkout.id] = s.grantedCheckouts[checkout.id] ?? { customerId, at: new Date().toISOString() }
  s.defaultCustomerId = customerId
  save(s)
  return { customerId, balance: await creem.accountBalance(acc) }
}

/** Dev only (demo reset): put a local-ledger customer back to its starting allowance. CREEM balances are never touched. */
export function resetLocalCredits(customerId: string = LOCAL_CUSTOMER_ID): CreditBalance {
  if (!isLocalCustomer(customerId)) throw new Error('only local-ledger customers can be reset')
  const s = load()
  s.localLedger = s.localLedger.filter((e) => e.customerId !== customerId || e.ref === 'local-allowance')
  ensureLocalAllowance(s, customerId)
  save(s)
  return { customerId, balance: localBalance(load(), customerId) }
}
