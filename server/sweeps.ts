// Portfolio Sweep orders (mik, 2026-12-04): every completed sweep checkout is appended once to data/runtime/sweeps.jsonl
// (time, customer id, email, checkout id), so the team can follow up: collect the list of websites, run it, deliver the
// ranked report within 48 hours. The 250 credits themselves are granted by grantForCheckout (server/credits.ts).
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as creem from './clients/creem.ts'

export const sweepsFile = () => process.env.TERVAS_SWEEPS_FILE ?? join(process.cwd(), 'data', 'runtime', 'sweeps.jsonl')
const accountsFile = () => process.env.TERVAS_ACCOUNTS_FILE ?? join(process.cwd(), 'data', 'runtime', 'accounts.json')

export interface SweepOrder {
  at: string
  customerId: string
  email: string | null
  checkoutId: string
}

export function sweepOrders(): SweepOrder[] {
  if (!existsSync(sweepsFile())) return []
  return readFileSync(sweepsFile(), 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as SweepOrder]
      } catch {
        return []
      }
    })
}

/** The buyer's email: the checkout's expanded customer, else our accounts cache, else CREEM. Never throws. */
async function emailOf(checkout: creem.Checkout, customerId: string): Promise<string | null> {
  if (typeof checkout.customer === 'object' && checkout.customer?.email) return checkout.customer.email
  try {
    const rec = (JSON.parse(readFileSync(accountsFile(), 'utf8')) as { customers?: Record<string, { email?: string }> }).customers?.[customerId]
    if (rec?.email) return rec.email
  } catch {
    // no accounts cache yet
  }
  return creem
    .getCustomer(customerId)
    .then((c) => c.email ?? null)
    .catch(() => null)
}

/** Append this sweep order once per checkout id (webhook and confirm may both arrive). True when a line was written. */
export async function recordSweepOrder(checkout: creem.Checkout, customerId: string): Promise<boolean> {
  if (sweepOrders().some((o) => o.checkoutId === checkout.id)) return false
  const email = await emailOf(checkout, customerId)
  // Re-check after the await (sync read + append, so no other grant interleaves between them).
  if (sweepOrders().some((o) => o.checkoutId === checkout.id)) return false
  mkdirSync(dirname(sweepsFile()), { recursive: true })
  const line: SweepOrder = { at: new Date().toISOString(), customerId, email, checkoutId: checkout.id }
  appendFileSync(sweepsFile(), `${JSON.stringify(line)}\n`, { mode: 0o600 })
  return true
}
