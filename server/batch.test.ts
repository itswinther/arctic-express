// Self-check: npx tsx server/batch.test.ts   (fake pipeline, local ledger, temp dir, no network, no credits)
// Batch checks (Portfolio Sweep): validation with the website box's rules, dedupe, the 300 cap, 402 with the missing
// count, at most 3 checks at once, refunds on failed checks, queue order and counts, buyer-only reads, CSV columns.
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'tervas-batch-'))
process.chdir(dir) // credits.ts keeps its ledger under <cwd>/data/runtime
const envFile = join(dir, 'test.env')
writeFileSync(envFile, 'PUBLIC_SITE=on\n')
Object.assign(process.env, {
  NODE_ENV: 'test',
  TERVAS_NO_LISTEN: '1',
  TERVAS_ENV_FILE: envFile,
  TERVAS_COOKIE_SECRET: 'test-secret-0123456789abcdef',
  CREEM_API_BASE: 'http://creem.fake',
  CREEM_API_KEY: 'fake',
  KEENABLE_API_BASE: 'http://keenable.fake/v1',
  KEENABLE_API_KEY: 'test',
  VERDA_INFERENCE_BASE: 'http://verda.fake/v1',
  VERDA_INFERENCE_API_KEY: 'test',
  MONITORS_STORE_FILE: join(dir, 'monitors.json'),
  BILLING_STORE_FILE: join(dir, 'billing.json'),
  TERVAS_VERIFICATIONS_DIR: join(dir, 'verifications'),
  TERVAS_DECISIONS_DIR: join(dir, 'decisions'),
  TERVAS_BATCHES_DIR: join(dir, 'batches'),
})
globalThis.fetch = (async () => new Response('{"message":"not faked"}', { status: 404 })) as typeof fetch
console.warn = () => {}
console.error = () => {}

const { BATCH_CSV_COLUMNS, CREDIT_PACK } = await import('../shared/contract.ts')
const batch = await import('./batch.ts')
const credits = await import('./credits.ts')
const { app } = await import('./index.ts')
import type { Verification, Batch, BatchCreated } from '../shared/contract.ts'

let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))
const LOCAL = { host: 'localhost:8787' }
const post = (body: unknown, headers: Record<string, string> = LOCAL) =>
  app.request('/api/batch', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) })
const get = (path: string, headers: Record<string, string> = LOCAL) => app.request(path, { headers })

// ---------- fake pipeline ----------
let running = 0
let peak = 0
const fakeV = (domain: string, id: string, patch: Partial<Verification>): Verification => ({
  id,
  domain,
  requestedAt: new Date().toISOString(),
  completedAt: new Date().toISOString(),
  status: 'done',
  historySource: 'time-machine',
  layers: [],
  flags: [],
  riskBand: 'no_findings',
  memo: 'memo',
  model: 'fake',
  economics: { keenableCalls: 0, timeMachineCalls: 0, verdaPromptTokens: 0, verdaCompletionTokens: 0, costEur: 0, priceEur: 1.5 },
  creditsCharged: 1,
  ...patch,
})
const flag = (id: string, severity: 'high' | 'medium' | 'low', at: string, title: string) => ({ id, kind: 'young_site' as const, severity, at, title, detail: 'd', sources: [] })
batch._setBatchRunner(async (domain, id) => {
  running++
  peak = Math.max(peak, running)
  await new Promise((r) => setTimeout(r, 15))
  running--
  if (domain.startsWith('crash')) throw new Error('pipeline crashed')
  if (domain.startsWith('fail')) return fakeV(domain, id, { status: 'error', error: 'Keenable down', creditsCharged: 1 })
  if (domain.startsWith('esc'))
    return fakeV(domain, id, { riskBand: 'escalate', flags: [flag(`${id}:F0`, 'medium', '2026-01-02', 'Address moved'), flag(`${id}:F1`, 'high', '2025-06-01', '=Young site')] })
  if (domain.startsWith('partial')) return fakeV(domain, id, { riskBand: 'review', incomplete: [{ step: 'adverse_media', message: 'search failed' }] })
  if (domain.startsWith('rev')) return fakeV(domain, id, { riskBand: 'review', flags: [flag(`${id}:F0`, 'medium', '2026-03-04', 'Team page removed')] })
  return fakeV(domain, id, {})
})

async function waitDone(id: string, customerId = 'local-demo'): Promise<Batch> {
  for (let i = 0; i < 400; i++) {
    const b = await batch.getBatch(id, customerId)
    if (b?.status === 'done') return b
    await new Promise((r) => setTimeout(r, 10))
  }
  throw new Error('batch did not finish')
}

// 1) validation with the website box's rules, dedupe, rejected inputs reported back
{
  const p = batch.parseDomains(['holvi.com', 'https://www.Holvi.com/about', '', '  ', 'localhost', '10.0.0.1', 'bad_name.com', 'x'.repeat(260), 'ftp://files.example.org', 'shumbazs.com', 42])
  assert.ok(!('error' in p))
  if ('error' in p) throw new Error()
  assert.deepEqual(p.accepted, ['holvi.com', 'shumbazs.com'])
  assert.deepEqual(p.duplicates, ['https://www.Holvi.com/about'])
  assert.equal(p.rejected.length, 6, 'localhost, IP, underscore, too long, ftp, non-text')
  assert.ok(p.rejected.some((r) => r.input === '10.0.0.1' && /IP addresses/.test(r.reason)))
  assert.ok(p.rejected.every((r) => r.reason.length > 0))
  const none = await post({ domains: ['localhost', 'nope'] })
  assert.equal(none.status, 400)
  const nb = (await none.json()) as { rejected: unknown[] }
  assert.equal(nb.rejected.length, 2, 'rejected inputs come back with the 400')
  assert.equal((await post({ domains: 'holvi.com' })).status, 400, 'domains must be a list')
  ok('validation: same rules as the website box, dedupe after normalising, rejected inputs reported with reasons')
}

// 2) the 250 cap (after dedupe), and 402 with how many credits are missing
{
  const many = Array.from({ length: 251 }, (_, i) => `d${i}.com`)
  const r = await post({ domains: many })
  assert.equal(r.status, 400)
  assert.match(((await r.json()) as { error: string }).error, /at most 250/)
  const dupes = [...Array.from({ length: 250 }, (_, i) => `d${i}.com`), 'd0.com', 'www.d1.com']
  const p = batch.parseDomains(dupes)
  assert.ok(!('error' in p) && p.accepted.length === 250, '250 unique after dedupe is within the cap')
  const bal = (await credits.getBalance('local-demo')).balance
  assert.equal(bal, CREDIT_PACK.credits)
  const short = await post({ domains: Array.from({ length: bal + 2 }, (_, i) => `ok${i}.com`) })
  assert.equal(short.status, 402)
  const sb = (await short.json()) as { needed: number; balance: number; missing: number; error: string }
  assert.deepEqual(sb, { error: 'insufficient_credits', needed: bal + 2, balance: bal, missing: 2 })
  assert.equal((await credits.getBalance('local-demo')).balance, bal, '402 charges nothing')
  ok('cap: 251 unique domains -> 400, 250 after dedupe accepted; 402 says needed, balance and missing; nothing charged')
}

// 3) a batch runs: at most 3 at once, failed and crashed checks refunded, queue order, counts, buyer-only reads
let batchId = ''
{
  const before = (await credits.getBalance('local-demo')).balance
  const domains = ['ok1.com', 'fail1.com', 'esc1.com', 'crash1.com', 'rev1.com', 'partial1.com', 'ok2.com', 'esc2.com']
  const r = await post({ domains: [...domains, 'OK1.com', 'not a site'] })
  assert.equal(r.status, 200)
  const created = (await r.json()) as BatchCreated
  assert.equal(created.credits, 8)
  assert.deepEqual(created.accepted, domains)
  assert.deepEqual(created.duplicates, ['OK1.com'])
  assert.equal(created.rejected.length, 1)
  batchId = created.id
  assert.match(batchId, /^b_\d{14}_[a-f0-9]{8}$/)
  const b = await waitDone(batchId)
  assert.ok(peak <= batch.BATCH_CONCURRENCY && peak >= 2, `peak concurrency ${peak} within ${batch.BATCH_CONCURRENCY}`)
  assert.deepEqual(
    b.rows.map((x) => x.bucket),
    ['escalate', 'escalate', 'review', 'no_findings', 'no_findings', 'incomplete', 'incomplete', 'incomplete'],
  )
  assert.deepEqual(b.counts, { escalate: 2, review: 1, no_findings: 2, incomplete: 3, pending: 0 })
  const esc = b.rows.find((x) => x.domain === 'esc1.com')!
  assert.deepEqual(esc.topFinding, { title: '=Young site', at: '2025-06-01', severity: 'high' }, 'top finding: highest severity first')
  const failed = b.rows.find((x) => x.domain === 'fail1.com')!
  assert.equal(failed.status, 'error')
  assert.equal(failed.incomplete, true)
  assert.notEqual(failed.bucket, 'no_findings', 'a failed check is never "No findings"')
  assert.ok(failed.verificationId, 'a failed row still links to its case')
  const partial = b.rows.find((x) => x.domain === 'partial1.com')!
  assert.equal(partial.bucket, 'incomplete')
  const after = (await credits.getBalance('local-demo')).balance
  assert.equal(before - after, 6, 'fail1 and crash1 refunded: 8 checks cost 6 credits')
  assert.equal(b.creditsCharged, 6)
  assert.ok(!JSON.stringify(b).includes('local-demo'), 'the batch never shows the customer id')
  assert.equal(b.sweep, undefined, 'no sweep line for a buyer without the Portfolio Sweep')
  {
    const { readFileSync, writeFileSync: w } = await import('node:fs')
    const f = join(dir, 'data', 'runtime', 'credits.json')
    const st = JSON.parse(readFileSync(f, 'utf8'))
    st.sweeps = { 'local-demo': { checkoutId: 'ch_t', at: '2026-12-04T10:00:00Z', mode: 'test', credits: 250 } }
    w(f, JSON.stringify(st))
    assert.deepEqual((await batch.getBatch(batchId, 'local-demo'))!.sweep, { freeMonitoringDays: 30 }, 'sweep buyer: Escalate rows monitored free 30 days')
    delete st.sweeps
    w(f, JSON.stringify(st))
  }

  const mine = await get(`/api/batch/${batchId}`)
  assert.equal(mine.status, 200)
  const other = await get(`/api/batch/${batchId}?customerId=local-public`)
  assert.equal(other.status, 404, 'another customer cannot read it')
  const pub = await get(`/api/batch/${batchId}`, { 'cf-ray': 'x', 'cf-connecting-ip': '198.51.100.7', host: 'tervas.app' })
  assert.equal(pub.status, 404, 'a public browser without the buyer cookie cannot read it')
  assert.equal((await get('/api/batch/b_123')).status, 404)
  assert.equal((await get('/api/batch/..%2fcredits')).status, 404)
  ok(`run: ${peak} at once (max ${batch.BATCH_CONCURRENCY}); 2 failures refunded; Escalate > Review > No findings > incomplete; counts; buyer-only read`)
}

// 4) CSV: the contract's columns, one row per domain, formula cells defused
{
  const r = await get(`/api/batch/${batchId}.csv`)
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type') ?? '', /text\/csv/)
  assert.match(r.headers.get('content-disposition') ?? '', /attachment/)
  const lines = (await r.text()).trim().split('\r\n')
  assert.equal(lines[0], BATCH_CSV_COLUMNS.join(','))
  assert.equal(lines[0], 'domain,verification_id,status,risk_band,top_finding,top_finding_date,incomplete')
  assert.equal(lines.length, 1 + 8)
  const esc = lines.find((l) => l.startsWith('esc1.com,'))!
  assert.match(esc, /,done,Escalate,'=Young site,2025-06-01,no$/)
  assert.match(lines.find((l) => l.startsWith('fail1.com,'))!, /,error,,,,yes$/)
  assert.match(lines.find((l) => l.startsWith('partial1.com,'))!, /,done,Incomplete,,,yes$/)
  assert.equal((await get(`/api/batch/${batchId}.csv?customerId=local-public`)).status, 404, 'CSV is buyer-only too')
  ok('CSV: columns domain..incomplete, one line per domain, "=..." defused, buyer-only')
}

// 5) a batch left running by a restart is closed on read: running rows refunded, never "No findings"
{
  const { writeFileSync: w, mkdirSync } = await import('node:fs')
  const id = 'b_20261204120000_abcdef01'
  const runId = 'v_restart.com_202612041200'
  await credits.reserveVerification(runId, 1, 'local-demo')
  const before = (await credits.getBalance('local-demo')).balance
  mkdirSync(join(dir, 'batches'), { recursive: true })
  w(
    join(dir, 'batches', `${id}.json`),
    JSON.stringify({
      id,
      customerId: 'local-demo',
      createdAt: '2026-12-04T12:00:00.000Z',
      status: 'running',
      total: 2,
      counts: { escalate: 0, review: 0, no_findings: 0, incomplete: 0, pending: 2 },
      creditsCharged: 1,
      rows: [
        { domain: 'restart.com', verificationId: runId, status: 'running', incomplete: false, bucket: 'pending' },
        { domain: 'queued.com', status: 'queued', incomplete: false, bucket: 'pending' },
      ],
    }),
  )
  const b = (await batch.getBatch(id, 'local-demo'))!
  assert.equal(b.status, 'done')
  assert.deepEqual(b.counts, { escalate: 0, review: 0, no_findings: 0, incomplete: 2, pending: 0 })
  assert.equal((await credits.getBalance('local-demo')).balance, before + 1, 'the interrupted check was refunded')
  assert.equal(b.creditsCharged, 0)
  ok('restart: an interrupted batch is closed on read, its running check refunded, rows "incomplete"')
}

console.log(`batch: ${n} checks passed`)
process.exit(0)
