// Evaluation: run every labelled firm through the live API and record one EvalRow per firm (shared/contract.ts).
//   npx tsx evidence/run-eval.ts                 resume the newest unfinished evidence/eval-*.json, or start a new one
//   npx tsx evidence/run-eval.ts --new           always start a new file
//   npx tsx evidence/run-eval.ts --retry-errors  also re-run rows that failed (otherwise a failed row stays recorded)
//   npx tsx evidence/run-eval.ts --only a.com,b.com   restrict to these domains
//   npx tsx evidence/run-eval.ts --new --firms data/labelled/firms-young.json --prefix control
//                                                    a separate labelled set into evidence/control-<time>.json (never eval-*, which the proof screen reads)
//   npx tsx evidence/run-eval.ts --new --api http://localhost:8788   run against a separate API instance (no watch
//                                                    restarts); API_URL=... works too. Default http://localhost:8787
// Charges the separate local ledger `local-eval`, never the demo customer. Concurrency 4.
// Every finished firm is written to the file immediately, so a crash loses at most the runs in flight.
// Full verification records are kept in evidence/runs/<id>.json (sources for every flag).
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { EvalFile, EvalRow, Verification } from '../shared/contract.ts'

const CUSTOMER = 'local-eval'
const CONCURRENCY = Number(process.env.EVAL_CONCURRENCY ?? 4)
const RUN_TIMEOUT_MS = 240_000
const root = process.cwd()
const evidenceDir = join(root, 'evidence')
const runsDir = join(evidenceDir, 'runs')

/** EvalRow plus the run's incomplete parts (not in the contract's EvalRow yet; extra JSON field, readers ignore it). */
type Row = EvalRow & { incomplete?: Verification['incomplete'] }

interface Firm {
  domain: string
  label: EvalRow['label']
  labelSource: string
  name: string
}

const args = process.argv.slice(2)
const flag = (n: string) => args.includes(`--${n}`)
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`)
  return i >= 0 ? args[i + 1] : undefined
}
const PREFIX = (opt('prefix') ?? 'eval').replace(/[^a-z0-9_-]/gi, '')
const FIRMS = opt('firms') ?? join('data', 'labelled', 'firms.json')
const API = (opt('api') ?? process.env.API_URL ?? 'http://localhost:8787').replace(/\/$/, '')

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}`
}

function pickFile(): { path: string; data: EvalFile } {
  const existing = readdirSync(evidenceDir)
    .filter((f) => new RegExp(`^${PREFIX}-\\d{12}\\.json$`).test(f))
    .sort()
  const last = existing[existing.length - 1]
  if (!flag('new') && last) {
    const data = JSON.parse(readFileSync(join(evidenceDir, last), 'utf8')) as EvalFile
    if (!data.finishedAt || flag('retry-errors') || opt('only')) {
      delete data.finishedAt
      return { path: join(evidenceDir, last), data }
    }
  }
  return { path: join(evidenceDir, `${PREFIX}-${stamp()}.json`), data: { startedAt: new Date().toISOString(), rows: [] } }
}

function save(path: string, data: EvalFile): void {
  const tmp = `${path}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n')
  renameSync(tmp, path)
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** The dev API restarts when server/ changes (tsx watch). Wait for it instead of recording an outage as a firm's error. */
async function waitForApi(maxMs = 120_000): Promise<void> {
  const t0 = Date.now()
  for (;;) {
    const ok = await fetch(`${API}/api/health`).then((r) => r.ok).catch(() => false)
    if (ok) return
    if (Date.now() - t0 > maxMs) throw new Error(`API down for ${maxMs / 1000} s`)
    await sleep(2000)
  }
}

class RunLost extends Error {}

async function runFirm(f: Firm): Promise<{ row: Row; seconds: number }> {
  // A run lost to an API restart (its in-memory run is gone) is started again, at most twice; then it is recorded as an error.
  for (let attempt = 1; ; attempt++) {
    const r = await runOnce(f)
    if (!(r.lost && attempt < 3)) return r
    console.log(`    ${f.domain}: run lost to an API restart, starting again`)
  }
}

async function runOnce(f: Firm): Promise<{ row: Row; seconds: number; lost?: boolean }> {
  const base: EvalRow = { domain: f.domain, label: f.label, labelSource: f.labelSource, flags: [], captures: 0 }
  const t0 = Date.now()
  let id: string | undefined
  try {
    await waitForApi()
    const res = await fetch(`${API}/api/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: f.domain, customerId: CUSTOMER }),
    })
    const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string }
    if (!res.ok || !body.id) throw new Error(`POST /api/verify ${res.status}: ${body.error ?? 'no id'}`)
    id = body.id
    let v: Verification | undefined
    while (Date.now() - t0 < RUN_TIMEOUT_MS) {
      await sleep(2000)
      const r = await fetch(`${API}/api/verify/${encodeURIComponent(id)}`).catch(() => null)
      if (!r) throw new RunLost('API went down mid-run')
      if (r.status === 404) throw new RunLost('API restarted mid-run; the run was lost')
      if (!r.ok) throw new Error(`GET /api/verify/${id} ${r.status}`)
      v = (await r.json()) as Verification
      if (v.status !== 'running') break
    }
    if (!v || v.status === 'running') throw new Error(`timed out after ${RUN_TIMEOUT_MS / 1000} s`)
    mkdirSync(runsDir, { recursive: true })
    writeFileSync(join(runsDir, `${v.id}.json`), JSON.stringify({ ...v, label: f.label }, null, 2) + '\n')
    const row: Row = {
      ...base,
      verificationId: v.id,
      flags: v.flags.map((x) => ({ kind: x.kind, severity: x.severity, at: x.at })),
      captures: v.layers.length,
      firstSeenAt: v.firstSeenAt,
    }
    if (v.status === 'error') row.error = v.error ?? 'run failed' // recorded as a failure, never as "no findings"
    else row.riskBand = v.riskBand
    // parts that failed after retries: the row is counted as incomplete, never as a finding or as clean
    // The register lookup is informational (never changes the band), so its failure does not make the scored row
    // incomplete; it stays in the full run record in evidence/runs/.
    const scored = v.incomplete?.filter((g) => g.step !== 'register')
    if (scored?.length) row.incomplete = scored
    return { row, seconds: (Date.now() - t0) / 1000 }
  } catch (e) {
    return { row: { ...base, verificationId: id, error: (e as Error).message }, seconds: (Date.now() - t0) / 1000, lost: e instanceof RunLost || (e as Error).message === 'fetch failed' }
  }
}

async function main() {
  const firmsFile = JSON.parse(readFileSync(join(root, FIRMS), 'utf8')) as { firms: Firm[] }
  let firms = firmsFile.firms
  const only = opt('only')?.split(',').map((s) => s.trim())
  if (only) firms = firms.filter((f) => only.includes(f.domain))

  const health = await fetch(`${API}/api/health`).then((r) => r.json()).catch(() => null)
  if (!health?.ok) throw new Error(`API not reachable at ${API}`)
  console.log(`history source: ${health.historySource}`)

  const { path, data } = pickFile()
  const retry = flag('retry-errors')
  const done = new Set(data.rows.filter((r) => !r.error || !retry).map((r) => r.domain))
  if (only) for (const d of only) done.delete(d)
  const todo = firms.filter((f) => !done.has(f.domain))
  console.log(`${path}: ${data.rows.length} rows already, ${todo.length} to run, concurrency ${CONCURRENCY}`)

  let next = 0
  const worker = async () => {
    while (next < todo.length) {
      const f = todo[next++]
      const { row, seconds } = await runFirm(f)
      data.rows = data.rows.filter((r) => r.domain !== f.domain)
      data.rows.push(row)
      save(path, data)
      const kinds = [...new Set(row.flags.map((x) => `${x.kind}:${x.severity[0]}`))].join(' ')
      console.log(
        `${String(data.rows.length).padStart(3)} ${row.label === 'legitimate' ? 'LEGIT ' : 'WARNED'} ${f.domain.padEnd(32)} ${(row.error ? `ERROR ${row.error}` : `${row.riskBand}${row.incomplete?.length ? ' INCOMPLETE' : ''}`).padEnd(12)} ${seconds.toFixed(1).padStart(6)} s  ${row.captures} caps  ${kinds}`,
      )
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))

  // keep the file in firms.json order
  const order = new Map(firmsFile.firms.map((f, i) => [f.domain, i]))
  data.rows.sort((a, b) => (order.get(a.domain) ?? 999) - (order.get(b.domain) ?? 999))
  data.finishedAt = new Date().toISOString()
  save(path, data)

  const side = (label: EvalRow['label']) => {
    const rs = data.rows.filter((r) => r.label === label)
    const errors = rs.filter((r) => r.error || !r.riskBand).length
    const inc = rs.filter((r) => !r.error && r.riskBand && (r as Row).incomplete?.length).length
    const ok = rs.filter((r) => !r.error && r.riskBand && !(r as Row).incomplete?.length)
    return `${ok.filter((r) => r.riskBand !== 'no_findings').length} / ${ok.length} raised a finding (${inc} incomplete, ${errors} errors)`
  }
  console.log(`\nwarned:     ${side('regulator_warning')}\nlegitimate: ${side('legitimate')}\nfile: ${path}`)
}

if (!existsSync(evidenceDir)) mkdirSync(evidenceDir, { recursive: true })
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
