// Batch checks (Portfolio Sweep, 2026-12-04): up to BATCH_MAX_DOMAINS domains in one request, 1 credit each, run through
// the same pipeline as a single check with at most BATCH_CONCURRENCY checks at once (the Keenable and Verda rate
// limiters inside the clients are process-wide, so batch checks and single checks share them). A failed check gives its
// credit back (the pipeline's rule; repeated here as a safety net, idempotent on the run id). Batches are stored in
// data/runtime/batches/ (gitignored) and readable only by the customer who created them.
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Context } from 'hono'
import {
  BATCH_BUCKET_ORDER,
  BATCH_CSV_COLUMNS,
  BATCH_MAX_DOMAINS,
  CREDITS_PER_VERIFICATION,
  PORTFOLIO_SWEEP,
  type Batch,
  type BatchBucket,
  type BatchCreated,
  type BatchRow,
  type Flag,
  type RiskBand,
  type Verification,
} from '../shared/contract.ts'
import {
  getBalance,
  InsufficientCreditsError,
  isSweep,
  LedgerUnreadableError,
  refundVerification,
  reserveVerification,
  runIdUsed,
  type ChargeResult,
} from './credits.ts'
import { InvalidDomainError, makeId, normalizeDomain, verify } from './pipeline.ts'
import { loadVerification, saveVerification } from './persist.ts'
import { scrubVerification } from './sanitize.ts'
import { WEBSITE_MAX } from './security.ts'

export const BATCH_CONCURRENCY = 3
/** Raw inputs accepted in one request before validation (duplicates and typos included); the 16 KB body limit applies too. */
export const BATCH_MAX_INPUTS = 1000

interface StoredBatch extends Batch {
  customerId: string
}

const BATCH_ID = /^b_\d{14}_[a-f0-9]{8}$/
export const validBatchId = (id: string): boolean => BATCH_ID.test(id)
const batchesDir = (): string => process.env.TERVAS_BATCHES_DIR ?? join(process.cwd(), 'data', 'runtime', 'batches')

function saveBatch(b: StoredBatch): void {
  const dir = batchesDir()
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${b.id}.json`)
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(b, null, 2))
  renameSync(tmp, file)
}

function readBatch(id: string): StoredBatch | undefined {
  if (!validBatchId(id)) return undefined
  const file = join(batchesDir(), `${id}.json`)
  if (!existsSync(file)) return undefined
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as StoredBatch
  } catch {
    return undefined
  }
}

// ---------- validation ----------

/** Same rules as the website box (POST /api/verify): at most WEBSITE_MAX characters, then normalizeDomain. Order kept, duplicates dropped. */
export function parseDomains(inputs: unknown): { accepted: string[]; rejected: BatchCreated['rejected']; duplicates: string[] } | { error: string } {
  if (!Array.isArray(inputs)) return { error: 'domains must be a list of websites' }
  if (inputs.length > BATCH_MAX_INPUTS) return { error: `at most ${BATCH_MAX_INPUTS} lines in one batch` }
  const accepted: string[] = []
  const rejected: BatchCreated['rejected'] = []
  const duplicates: string[] = []
  const seen = new Set<string>()
  for (const raw of inputs) {
    if (typeof raw !== 'string') {
      rejected.push({ input: String(raw).slice(0, 80), reason: 'not text' })
      continue
    }
    const input = raw.trim()
    if (!input) continue // blank lines are not inputs
    if (input.length > WEBSITE_MAX) {
      rejected.push({ input: input.slice(0, 80), reason: `at most ${WEBSITE_MAX} characters` })
      continue
    }
    let domain: string
    try {
      domain = normalizeDomain(input)
    } catch (e) {
      rejected.push({ input, reason: e instanceof InvalidDomainError ? e.message : 'not a website address' })
      continue
    }
    if (seen.has(domain)) {
      duplicates.push(input)
      continue
    }
    seen.add(domain)
    accepted.push(domain)
  }
  return { accepted, rejected, duplicates }
}

// ---------- rows ----------

const SEV = { high: 3, medium: 2, low: 1 } as const
/** Highest severity, then the most recent. */
export function topFinding(flags: Flag[]): BatchRow['topFinding'] {
  const f = [...flags].sort((a, b) => SEV[b.severity] - SEV[a.severity] || b.at.localeCompare(a.at))[0]
  return f ? { title: f.title, at: f.at.slice(0, 10), severity: f.severity } : undefined
}

/** Escalate stays on top even when part of the check is missing; any other incomplete or failed row is "incomplete", never "No findings". */
export function bucketFor(row: Pick<BatchRow, 'status' | 'riskBand' | 'incomplete'>): BatchBucket {
  if (row.status === 'queued' || row.status === 'running') return 'pending'
  if (row.status === 'error') return 'incomplete'
  if (row.riskBand === 'escalate') return 'escalate'
  if (row.incomplete) return 'incomplete'
  return row.riskBand ?? 'incomplete'
}

function rowFromVerification(row: BatchRow, v: Verification): void {
  row.verificationId = v.id
  row.status = v.status === 'running' ? 'running' : v.status
  row.incomplete = v.status === 'error' || !!v.incomplete?.length
  if (v.status === 'done') {
    row.riskBand = v.riskBand
    row.topFinding = topFinding(v.flags)
  }
  if (v.status === 'error') row.error = 'The check failed; its credit was refunded'
  row.bucket = bucketFor(row)
}

function finish(b: StoredBatch): void {
  b.rows.sort((x, y) => BATCH_BUCKET_ORDER.indexOf(x.bucket) - BATCH_BUCKET_ORDER.indexOf(y.bucket))
  const counts = Object.fromEntries(BATCH_BUCKET_ORDER.map((k) => [k, 0])) as Record<BatchBucket, number>
  for (const r of b.rows) counts[r.bucket]++
  b.counts = counts
  if (b.rows.every((r) => r.status === 'done' || r.status === 'error')) {
    b.status = 'done'
    b.finishedAt ??= new Date().toISOString()
  }
}

/** What a reader sees: the batch without the customer id. */
function publicView(b: StoredBatch): Batch {
  const { customerId: _c, ...rest } = b
  let sweep = false
  try {
    sweep = isSweep(b.customerId)
  } catch {
    // ledger unreadable: no sweep line, the rows stay readable
  }
  return sweep ? { ...rest, sweep: { freeMonitoringDays: PORTFOLIO_SWEEP.freeMonitoringDays } } : rest
}

// ---------- running ----------

export type BatchRunner = (domain: string, id: string, customerId: string, charge: ChargeResult) => Promise<Verification>

/** The real check: the pipeline generator run to its end, persisted like a single check so /cases/<id> opens. */
const pipelineRunner: BatchRunner = async (domain, id, customerId, charge) => {
  const gen = verify(domain, { id, customerId, charge })
  for (;;) {
    const r = await gen.next()
    if (r.done) return r.value
  }
}
let runner: BatchRunner = pipelineRunner
/** Tests only: replace the pipeline with a fake. */
export function _setBatchRunner(r: BatchRunner | null): void {
  runner = r ?? pipelineRunner
}

// One queue for every batch in the process, so two batches together still run at most BATCH_CONCURRENCY checks.
let active = 0
const waiting: (() => void)[] = []
function slot<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const go = () => {
      active++
      task()
        .then(resolve, reject)
        .finally(() => {
          active--
          waiting.shift()?.()
        })
    }
    if (active < BATCH_CONCURRENCY) go()
    else waiting.push(go)
  })
}

const live = new Map<string, StoredBatch>()
const claimed = new Set<string>()

function claimRunId(domain: string): string {
  const base = makeId(domain)
  let id = base
  for (let n = 2; claimed.has(id) || runIdUsed(id) || loadVerification(id); n++) id = `${base}_${n}`
  claimed.add(id)
  return id
}

async function runRow(b: StoredBatch, row: BatchRow): Promise<void> {
  const id = claimRunId(row.domain)
  let charge: ChargeResult
  try {
    charge = await reserveVerification(id, CREDITS_PER_VERIFICATION, b.customerId)
  } catch (e) {
    claimed.delete(id)
    row.status = 'error'
    row.incomplete = true
    row.error = e instanceof InsufficientCreditsError ? 'Not started: no credit left on the account' : 'Not started: the credit ledger could not be read'
    row.bucket = bucketFor(row)
    finish(b)
    saveBatch(b)
    return
  }
  b.creditsCharged += charge.charged
  row.verificationId = id
  row.status = 'running'
  row.bucket = bucketFor(row)
  saveBatch(b)
  let v: Verification | undefined
  try {
    v = await runner(row.domain, id, b.customerId, charge)
  } catch (e) {
    console.error(`batch ${b.id}: ${row.domain} crashed`, (e as Error).message)
  }
  if (!v || v.status !== 'done') {
    // The pipeline refunds its own errors; a crash outside it is refunded here. Idempotent on the run id.
    try {
      const r = await refundVerification(id, b.customerId)
      if (r) b.creditsCharged -= charge.charged
    } catch (re) {
      console.error(`batch ${b.id}: refund of ${id} failed`, (re as Error).message)
    }
  }
  if (v) {
    try {
      saveVerification(scrubVerification(v))
    } catch (e) {
      console.error(`batch ${b.id}: could not persist ${id}`, (e as Error).message)
    }
    rowFromVerification(row, v)
  } else {
    row.status = 'error'
    row.incomplete = true
    row.error = 'The check failed; its credit was refunded'
    row.bucket = bucketFor(row)
  }
  claimed.delete(id)
  finish(b)
  saveBatch(b)
}

function newBatchId(at = new Date()): string {
  const s = at.toISOString().replace(/\D/g, '').slice(0, 14)
  return `b_${s}_${randomBytes(4).toString('hex')}`
}

export type CreateResult =
  | { status: 200; body: BatchCreated; done: Promise<void> }
  | { status: 400; body: { error: string; rejected?: BatchCreated['rejected']; duplicates?: string[] } }
  | { status: 402; body: { error: 'insufficient_credits'; needed: number; balance: number; missing: number } }
  | { status: 503; body: { error: 'credits_unavailable' } }

/** Validate, check the balance covers every accepted domain, store the batch and start it. `done` settles when every row has. */
export async function createBatch(domains: unknown, customerId: string): Promise<CreateResult> {
  const parsed = parseDomains(domains)
  if ('error' in parsed) return { status: 400, body: { error: parsed.error } }
  const { accepted, rejected, duplicates } = parsed
  if (!accepted.length) return { status: 400, body: { error: 'no valid website in the list', rejected, duplicates } }
  if (accepted.length > BATCH_MAX_DOMAINS)
    return { status: 400, body: { error: `at most ${BATCH_MAX_DOMAINS} websites in one batch (${accepted.length} after removing duplicates)`, rejected, duplicates } }
  const needed = accepted.length * CREDITS_PER_VERIFICATION
  let balance: number
  try {
    balance = (await getBalance(customerId)).balance
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return { status: 503, body: { error: 'credits_unavailable' } }
    return { status: 503, body: { error: 'credits_unavailable' } }
  }
  if (balance < needed) return { status: 402, body: { error: 'insufficient_credits', needed, balance, missing: needed - balance } }
  const b: StoredBatch = {
    id: newBatchId(),
    customerId,
    createdAt: new Date().toISOString(),
    status: 'running',
    total: accepted.length,
    counts: { escalate: 0, review: 0, no_findings: 0, incomplete: 0, pending: accepted.length },
    creditsCharged: 0,
    rows: accepted.map((domain) => ({ domain, status: 'queued', incomplete: false, bucket: 'pending' })),
  }
  saveBatch(b)
  live.set(b.id, b)
  // Rows run in input order; each reserves its credit when it starts (a row that finds no credit left is recorded, not run).
  const done = Promise.all(b.rows.map((row) => slot(() => runRow(b, row)))).then(
    () => {
      finish(b)
      saveBatch(b)
      live.delete(b.id)
    },
    (e) => console.error(`batch ${b.id} failed`, e),
  )
  return { status: 200, body: { id: b.id, accepted, rejected, duplicates, credits: needed }, done }
}

/**
 * The batch, for its own customer only (undefined otherwise, so another buyer cannot tell it exists).
 * A stored batch with rows still queued or running that this process is not running (an API restart) is closed:
 * a running row's credit is refunded and the row reads "incomplete", never "No findings".
 */
export async function getBatch(id: string, customerId: string): Promise<Batch | undefined> {
  const b = live.get(id) ?? readBatch(id)
  if (!b || b.customerId !== customerId) return undefined
  if (!live.has(id) && b.status === 'running') {
    for (const row of b.rows) {
      if (row.status !== 'queued' && row.status !== 'running') continue
      const v = row.verificationId ? loadVerification(row.verificationId) : undefined
      if (v && v.status !== 'running') {
        rowFromVerification(row, v)
        continue
      }
      if (row.verificationId) {
        try {
          const r = await refundVerification(row.verificationId, b.customerId)
          if (r) b.creditsCharged -= CREDITS_PER_VERIFICATION
        } catch {
          // recorded as incomplete either way; the refund is retried on the next read
        }
      }
      row.status = 'error'
      row.incomplete = true
      row.error = row.verificationId ? 'Stopped by a server restart; its credit was refunded' : 'Not started before a server restart; no credit used'
      row.bucket = bucketFor(row)
    }
    finish(b)
    saveBatch(b)
  }
  return publicView(b)
}

// ---------- CSV ----------

const BAND_LABEL: Record<RiskBand, string> = { escalate: 'Escalate', review: 'Review', no_findings: 'Nothing above low' }

/** One cell: quoted when needed; a leading = + - @ is defused so a spreadsheet never runs it as a formula. */
function cell(v: string): string {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function batchCsv(b: Batch): string {
  const lines = [BATCH_CSV_COLUMNS.join(',')]
  for (const r of b.rows) {
    const band = r.status === 'done' && r.riskBand && !(r.incomplete && r.riskBand !== 'escalate') ? BAND_LABEL[r.riskBand] : r.status === 'done' ? 'Incomplete' : ''
    lines.push(
      [r.domain, r.verificationId ?? '', r.status, band, r.topFinding?.title ?? '', r.topFinding?.at ?? '', r.incomplete ? 'yes' : 'no'].map(cell).join(','),
    )
  }
  return lines.join('\r\n') + '\r\n'
}

// ---------- HTTP (routes in server/index.ts) ----------

/** Resolves the customer a request acts for (index.ts requestCustomer); null = refuse. May throw LedgerUnreadableError. */
export type CustomerOf = (explicit: unknown) => string | null

export async function handleCreateBatch(c: Context, customerOf: CustomerOf) {
  const body = (await c.req.json().catch(() => ({}))) as { domains?: unknown; customerId?: unknown } | null
  let customer: string | null
  try {
    customer = customerOf(body?.customerId)
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
    throw e
  }
  if (!customer) return c.json({ error: 'unknown customer' }, 403)
  const r = await createBatch(body?.domains, customer)
  return c.json(r.body, r.status)
}

export async function handleGetBatch(c: Context, customerOf: CustomerOf) {
  const param = c.req.param('id') ?? ''
  const csv = param.endsWith('.csv')
  const id = csv ? param.slice(0, -4) : param
  if (!validBatchId(id)) return c.json({ error: 'not found' }, 404)
  let customer: string | null
  try {
    customer = customerOf(c.req.query('customerId'))
  } catch (e) {
    if (e instanceof LedgerUnreadableError) return c.json({ error: 'credits_unavailable' }, 503)
    throw e
  }
  if (!customer) return c.json({ error: 'unknown customer' }, 403)
  const b = await getBatch(id, customer)
  if (!b) return c.json({ error: 'not found' }, 404)
  if (!csv) return c.json(b)
  return c.body(batchCsv(b), 200, {
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="tervas-${id}.csv"`,
  })
}
