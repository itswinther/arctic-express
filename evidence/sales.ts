// Sales ledger: every CREEM payment since the train left, one row each, so every sale we claim traces to a file.
//   npx tsx evidence/sales.ts [--since 2026-12-04T08:20:00+02:00] [--mode live|test]
// Reads paid transactions from the CREEM API of the mode in .env (CREEM_MODE; --mode overrides) and writes
// evidence/sales-<yyyymmddhhmm>.json (UTC stamp). Rows carry the time, product, amounts, currency, CREEM ids and the
// buyer's email DOMAIN only: no full email, no name ever reaches the file.
// Judging rule (2026-12-04): only sales after 08:20 EET count; payments from our own team, other hackers, staff or
// sponsors do not. Who is who comes from a local, gitignored allowlist, data/runtime/sales-classes.json:
//   { "example.com": "team", "cust_abc": "hacker", "ord_xyz": "outside", ... }   (email domain, customer, order or
//   transaction id -> outside | team | hacker | staff | sponsor). Unknown buyers are 'unclassified' and never counted.
// Totals count only 'outside' buyers, status paid (or partially refunded, net of the refund), at or after --since.
//
// CREEM endpoints (checked against test-api.creem.io on 2026-12-04):
//   GET /v1/transactions/search?page_number=&page_size=   CLI `creem transactions list` (docs.creem.io/code/cli);
//       answers { items, pagination: { next_page } }; transaction fields per docs.creem.io/code/webhooks
//       (amount, amount_paid in cents, refunded_amount, currency, status, order, customer, created_at epoch ms, mode).
//   GET /v1/products/search                                product names (same envelope).
//   GET /v1/customers?customer_id=                          docs.creem.io/api-reference/endpoint/get-customer (email).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Transaction } from '../server/clients/creem.ts'

export const TRAIN_LEFT = '2026-12-04T08:20:00+02:00' // 08:20 EET
export const BUYER_CLASSES = ['outside', 'team', 'hacker', 'staff', 'sponsor'] as const
export type BuyerClass = (typeof BUYER_CLASSES)[number] | 'unclassified'
export type SalesClasses = Record<string, (typeof BUYER_CLASSES)[number]>

export interface SaleRow {
  at: string // ISO UTC
  product: string
  productId?: string
  amountCents: number // before tax (CREEM `amount`)
  paidCents: number // charged incl. tax (CREEM `amount_paid`)
  refundedCents: number
  currency: string
  status: string
  creemId: string // transaction id
  orderId?: string
  customerId?: string
  customerDomain: string | null // email domain only; null when CREEM did not give one
  test: boolean
  buyerClass: BuyerClass
  counted: boolean
}

export interface SalesLedger {
  generatedAt: string
  mode: 'test' | 'live'
  since: string
  source: string
  rows: SaleRow[]
  excludedBeforeSince: number
  totals: {
    counted: { payments: number; byCurrency: Record<string, { paidCents: number; netOfRefundsCents: number; exTaxCents: number }> }
    byClass: Record<BuyerClass, number>
    payments: number
  }
}

const COUNTED_STATUSES = new Set(['paid', 'partially_refunded'])

/** The part after the last @, lower case; null for anything that is not an email. Never returns the local part. */
export function emailDomain(email: unknown): string | null {
  if (typeof email !== 'string') return null
  const i = email.lastIndexOf('@')
  if (i <= 0 || i === email.length - 1) return null
  const d = email.slice(i + 1).trim().toLowerCase()
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) ? d : null
}

const idOf = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : v && typeof v === 'object' && typeof (v as { id?: unknown }).id === 'string' ? (v as { id: string }).id : undefined

function toIso(v: number | string | undefined): string | null {
  if (v === undefined || v === null || v === '') return null
  const d = new Date(typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Reads and checks the allowlist; a malformed file throws (a sale is never counted from a file we could not read). */
export function parseClasses(raw: unknown): SalesClasses {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('sales-classes.json must be an object: key -> class')
  const out: SalesClasses = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k.startsWith('_')) continue // comments
    if (!BUYER_CLASSES.includes(v as (typeof BUYER_CLASSES)[number])) throw new Error(`sales-classes.json: "${k}" has class "${String(v)}" (allowed: ${BUYER_CLASSES.join(', ')})`)
    out[k.toLowerCase()] = v as (typeof BUYER_CLASSES)[number]
  }
  return out
}

/** Most specific first: transaction, order, customer, then email domain. */
export function classify(row: Pick<SaleRow, 'creemId' | 'orderId' | 'customerId' | 'customerDomain'>, classes: SalesClasses): BuyerClass {
  for (const k of [row.creemId, row.orderId, row.customerId, row.customerDomain]) {
    if (k && classes[k.toLowerCase()]) return classes[k.toLowerCase()]
  }
  return 'unclassified'
}

/** Pure: transactions -> ledger. `domains`: customer id -> email domain (already reduced; emails never enter here). */
export function buildLedger(input: {
  transactions: Transaction[]
  mode: 'test' | 'live'
  since: string
  products: Map<string, string>
  domains: Map<string, string | null>
  classes: SalesClasses
  now?: Date
  source?: string
}): SalesLedger {
  const sinceMs = new Date(input.since).getTime()
  if (Number.isNaN(sinceMs)) throw new Error(`--since is not a date: ${input.since}`)
  const rows: SaleRow[] = []
  let excludedBeforeSince = 0
  for (const t of input.transactions) {
    const at = toIso(t.created_at)
    if (!at || new Date(at).getTime() < sinceMs) {
      excludedBeforeSince++
      continue
    }
    const order = t.order && typeof t.order === 'object' ? t.order : undefined
    const productId = idOf(t.product) ?? idOf(order?.product)
    const customerId = idOf(t.customer)
    const paidCents = Math.round(Number(t.amount_paid ?? t.amount ?? 0)) || 0
    const row: SaleRow = {
      at,
      product: (productId && input.products.get(productId)) ?? (productId ? `unknown product ${productId}` : 'unknown product'),
      ...(productId ? { productId } : {}),
      amountCents: Math.round(Number(t.amount ?? 0)) || 0,
      paidCents,
      refundedCents: Math.round(Number(t.refunded_amount ?? 0)) || 0,
      currency: String(t.currency ?? 'EUR').toUpperCase(),
      status: String(t.status ?? 'unknown'),
      creemId: t.id,
      ...(idOf(t.order) ? { orderId: idOf(t.order) } : {}),
      ...(customerId ? { customerId } : {}),
      customerDomain: customerId ? (input.domains.get(customerId) ?? null) : null,
      test: t.mode ? t.mode !== 'prod' : input.mode === 'test',
      buyerClass: 'unclassified',
      counted: false,
    }
    row.buyerClass = classify(row, input.classes)
    row.counted = row.buyerClass === 'outside' && COUNTED_STATUSES.has(row.status) && row.paidCents - row.refundedCents > 0
    rows.push(row)
  }
  rows.sort((a, b) => a.at.localeCompare(b.at))
  const byClass = Object.fromEntries([...BUYER_CLASSES, 'unclassified'].map((c) => [c, 0])) as Record<BuyerClass, number>
  const byCurrency: SalesLedger['totals']['counted']['byCurrency'] = {}
  for (const r of rows) {
    byClass[r.buyerClass]++
    if (!r.counted) continue
    const cur = (byCurrency[r.currency] ??= { paidCents: 0, netOfRefundsCents: 0, exTaxCents: 0 })
    cur.paidCents += r.paidCents
    cur.netOfRefundsCents += r.paidCents - r.refundedCents
    cur.exTaxCents += r.amountCents
  }
  return {
    generatedAt: (input.now ?? new Date()).toISOString(),
    mode: input.mode,
    since: new Date(sinceMs).toISOString(),
    source: input.source ?? 'CREEM GET /v1/transactions/search',
    rows,
    excludedBeforeSince,
    totals: { counted: { payments: rows.filter((r) => r.counted).length, byCurrency }, byClass, payments: rows.length },
  }
}

export function summaryLine(l: SalesLedger, file: string): string {
  const money = Object.entries(l.totals.counted.byCurrency)
    .map(([c, v]) => `${c} ${(v.netOfRefundsCents / 100).toFixed(2)}`)
    .join(' + ')
  return `${l.mode === 'test' ? '[TEST] ' : ''}${l.totals.counted.payments} counted sale(s) from outside buyers${money ? ` (${money} paid, net of refunds)` : ''} of ${l.totals.payments} payment(s) since ${l.since}; unclassified ${l.totals.byClass.unclassified} -> ${file}`
}

// ---------- CLI ----------

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const opt = (name: string) => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
  }
  const mode = opt('--mode')
  if (mode) process.env.CREEM_MODE = mode // before the first CREEM call; creemConfig() refuses anything but test|live
  const since = opt('--since') ?? TRAIN_LEFT
  const creem = await import('../server/clients/creem.ts')
  const cfgMode = creem.currentMode()

  const all = async <T>(page: (n: number) => Promise<{ items: T[]; pagination?: { next_page?: number | null } }>): Promise<T[]> => {
    const out: T[] = []
    for (let n = 1; n <= 200; n++) {
      const p = await page(n)
      out.push(...(p.items ?? []))
      if (!p.pagination?.next_page) return out
    }
    throw new Error('more than 200 pages of results; refusing to write a partial ledger')
  }
  const transactions = await all((n) => creem.searchTransactions(n))
  const products = new Map((await all((n) => creem.searchProducts(n))).map((p) => [p.id, p.name ?? p.id]))
  const domains = new Map<string, string | null>()
  for (const t of transactions) {
    const id = idOf(t.customer)
    if (!id || domains.has(id)) continue
    try {
      domains.set(id, emailDomain((await creem.getCustomer(id)).email)) // the email is reduced here and dropped
    } catch {
      domains.set(id, null) // recorded as no domain; the row still classifies by customer or order id
    }
  }
  const classesFile = join(process.cwd(), 'data', 'runtime', 'sales-classes.json')
  const classes = existsSync(classesFile) ? parseClasses(JSON.parse(readFileSync(classesFile, 'utf8'))) : {}
  const ledger = buildLedger({ transactions, mode: cfgMode, since, products, domains, classes })
  const here = dirname(fileURLToPath(import.meta.url))
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12)
  const file = join(here, `sales-${stamp}.json`)
  mkdirSync(here, { recursive: true })
  writeFileSync(file, JSON.stringify(ledger, null, 2) + '\n')
  if (!existsSync(classesFile)) console.error(`note: ${classesFile} not found; every buyer is unclassified and nothing is counted`)
  console.log(summaryLine(ledger, file))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    // A failed read is a failure, never an empty ledger: no file is written.
    console.error(`sales ledger FAILED: ${(e as Error).message}`)
    process.exit(1)
  })
}
