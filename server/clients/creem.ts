// Thin client for CREEM (test or live, by CREEM_MODE in .env; server/env.ts creemConfig): products, checkouts,
// customer credits, and the read-only listings the sales ledger uses. Keys are sent as a header and never logged.
import { creemConfig, type CreemMode } from '../env.ts'

export class CreemError extends Error {
  constructor(
    public status: number,
    public body: any,
    message: string,
  ) {
    super(message)
  }
}

/** The CREEM mode calls go to now (throws CreemConfigError when the mode is not configured: fail closed). */
export const currentMode = (): CreemMode => creemConfig().mode

export async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const { base, apiKey } = creemConfig() // throws before any request when live mode has no live key
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'user-agent': 'kyb-agent/0.1',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  const text = await res.text()
  let data: any
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    data = { message: text.slice(0, 200) }
  }
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join('; ') : (data?.message ?? data?.error ?? 'error')
    throw new CreemError(res.status, data, `CREEM ${method} ${path} ${res.status}: ${msg}`)
  }
  return data as T
}

export interface Product {
  id: string
  name?: string
  price?: number
  currency?: string
}

export async function upsertProduct(p: {
  external_id: string
  name: string
  description: string
  price: number // cents
  currency: 'EUR' | 'USD'
  billing_type: 'onetime' | 'recurring'
  tax_mode?: 'inclusive' | 'exclusive' // exclusive: VAT is added on top of the price
  tax_category?: 'saas' | 'digital-goods-service' | 'ebooks'
}): Promise<Product> {
  const d = await call<any>('POST', '/v1/products', p)
  return { ...d, id: d.id ?? d.product?.id }
}

export interface Checkout {
  id: string
  status?: 'pending' | 'processing' | 'completed' | 'expired' | string
  checkout_url?: string
  request_id?: string
  customer?: string | { id: string; email?: string }
  order?: { id?: string; customer?: string | null; status?: string }
  metadata?: Record<string, unknown>
  product?: string | { id?: string }
  units?: number
}

export async function createCheckout(c: {
  product_id: string
  success_url?: string
  request_id?: string
  units?: number
  customer?: { id?: string; email?: string }
  metadata?: Record<string, unknown>
}): Promise<Checkout> {
  return call<Checkout>('POST', '/v1/checkouts', c)
}

export async function getCheckout(checkoutId: string): Promise<Checkout> {
  return call<Checkout>('GET', `/v1/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`)
}

export function checkoutCustomerId(c: Checkout): string | undefined {
  if (typeof c.customer === 'string') return c.customer
  if (c.customer && typeof c.customer === 'object') return c.customer.id
  if (c.order?.customer) return c.order.customer
  return undefined
}

/** The product a checkout sold (CREEM returns it as an id or an expanded object; the order carries it too). */
export function checkoutProductId(c: Checkout): string | undefined {
  const p = c.product ?? (c.order as { product?: string | { id?: string } } | undefined)?.product
  if (typeof p === 'string') return p
  if (p && typeof p === 'object' && typeof p.id === 'string') return p.id
  return undefined
}

export interface CreditAccount {
  id: string
  customer_id: string
  name?: string
  unit_label?: string
  status?: string
}

export async function createCreditAccount(customerId: string, name = 'verifications'): Promise<CreditAccount> {
  return call<CreditAccount>('POST', '/v1/customer-credits/accounts', { customer_id: customerId, name, unit_label: 'credits' })
}

export async function listCreditAccounts(customerId: string): Promise<CreditAccount[]> {
  const d = await call<any>('GET', `/v1/customer-credits/accounts?customer_id=${encodeURIComponent(customerId)}`)
  return (d.items ?? d.data ?? (Array.isArray(d) ? d : [])) as CreditAccount[]
}

export async function getOrCreateCreditAccount(customerId: string, name = 'verifications'): Promise<CreditAccount> {
  const existing = (await listCreditAccounts(customerId)).find((a) => a.name === name && a.status !== 'closed')
  if (existing) return existing
  try {
    return await createCreditAccount(customerId, name)
  } catch (e) {
    // Race or unique-name conflict: list again
    const again = (await listCreditAccounts(customerId)).find((a) => a.name === name)
    if (again) return again
    throw e
  }
}

export interface CreditTransaction {
  id: string
  entries?: { side: 'credit' | 'debit'; amount: string; account_id: string }[]
}

export async function creditAccount(accountId: string, amount: number, idempotencyKey: string, reference?: string): Promise<CreditTransaction> {
  return call<CreditTransaction>('POST', `/v1/customer-credits/accounts/${accountId}/credit`, {
    amount: String(amount),
    idempotency_key: idempotencyKey,
    reference: reference ?? idempotencyKey,
  })
}

export async function debitAccount(accountId: string, amount: number, idempotencyKey: string, reference?: string): Promise<CreditTransaction> {
  return call<CreditTransaction>('POST', `/v1/customer-credits/accounts/${accountId}/debit`, {
    amount: String(amount),
    idempotency_key: idempotencyKey,
    reference: reference ?? idempotencyKey,
  })
}

export async function accountBalance(accountId: string): Promise<number> {
  const d = await call<{ balance: string }>('GET', `/v1/customer-credits/accounts/${accountId}/balance`)
  return Number(d.balance ?? 0)
}

// ---------- read-only listings (sales ledger, evidence/sales.ts) ----------

export interface Page<T> {
  items: T[]
  pagination?: { total_records?: number; total_pages?: number; current_page?: number; next_page?: number | null; prev_page?: number | null }
}

/** One CREEM transaction (docs.creem.io/code/webhooks: amount and amount_paid in cents, created_at epoch ms, mode). */
export interface Transaction {
  id: string
  amount?: number
  amount_paid?: number
  refunded_amount?: number | null
  currency?: string
  type?: string
  status?: string
  order?: string | { id?: string; product?: string | { id?: string } } | null
  customer?: string | { id?: string } | null
  product?: string | { id?: string } | null
  created_at?: number | string
  mode?: string
}

/**
 * GET /v1/transactions/search?page_number=&page_size= (CLI `creem transactions list`, docs.creem.io/code/cli; checked
 * against test-api.creem.io on 2026-12-04: answers { items, pagination: { next_page, ... } }).
 */
export async function searchTransactions(pageNumber: number, pageSize = 100): Promise<Page<Transaction>> {
  return call<Page<Transaction>>('GET', `/v1/transactions/search?page_number=${pageNumber}&page_size=${pageSize}`)
}

/** GET /v1/products/search (same envelope): id -> name for the ledger's product column. */
export async function searchProducts(pageNumber: number, pageSize = 100): Promise<Page<Product>> {
  return call<Page<Product>>('GET', `/v1/products/search?page_number=${pageNumber}&page_size=${pageSize}`)
}

/** GET /v1/customers?customer_id= (docs.creem.io/api-reference/endpoint/get-customer): carries `email`. */
export async function getCustomer(customerId: string): Promise<{ id: string; email?: string }> {
  return call<{ id: string; email?: string }>('GET', `/v1/customers?customer_id=${encodeURIComponent(customerId)}`)
}
