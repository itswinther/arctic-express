// Repeatability: run the same domains several times through the live API and record what each run decided.
//   npx tsx evidence/run-repeat.ts --api http://localhost:8788 shumbazs.com:5 holvi.com:3
// Charges the separate `local-eval` ledger (API needs ALLOW_EVAL_OVERDRAFT=1 in dev). Runs one at a time.
// Writes evidence/repeat-<time>.json: per run the risk band, the Business line result, flag kinds, register status, seconds.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Verification } from '../shared/contract.ts'

const args = process.argv.slice(2)
const ai = args.indexOf('--api')
const API = (ai >= 0 ? args[ai + 1] : (process.env.API_URL ?? 'http://localhost:8787')).replace(/\/$/, '')
const targets = args
  .filter((a, i) => !a.startsWith('--') && (ai < 0 || i !== ai + 1))
  .map((a) => {
    const [domain, n] = a.split(':')
    return { domain, times: Math.max(1, Number(n ?? 1) || 1) }
  })
if (!targets.length) {
  console.error('usage: npx tsx evidence/run-repeat.ts [--api http://localhost:8788] domain[:times] ...')
  process.exit(1)
}

const stamp = (d = new Date()) => d.toISOString().replace(/[-:T]/g, '').slice(0, 12)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function once(domain: string) {
  const t0 = Date.now()
  const start = await fetch(`${API}/api/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: domain, customerId: 'local-eval' }),
  })
  if (!start.ok) return { domain, error: `start HTTP ${start.status}: ${await start.text()}`, seconds: 0 }
  const { id } = (await start.json()) as { id: string }
  let v: Verification | undefined
  for (let i = 0; i < 120; i++) {
    await sleep(2000)
    const r = await fetch(`${API}/api/verify/${encodeURIComponent(id)}`)
    if (r.ok) v = (await r.json()) as Verification
    if (v && v.status !== 'running') break
  }
  const seconds = Math.round((Date.now() - t0) / 100) / 10
  if (!v || v.status === 'running') return { domain, id, error: 'timed out after 240 s', seconds }
  if (v.status === 'error') return { domain, id, error: v.error ?? 'run failed', seconds }
  const business = v.flags.filter((f) => f.kind === 'business_change')
  return {
    domain,
    id,
    seconds,
    riskBand: v.riskBand,
    businessLine: business.length ? `Failed (${business.map((f) => `${f.at.slice(0, 10)} ${f.severity}`).join(', ')})` : 'Passed',
    flags: [...new Set(v.flags.map((f) => `${f.kind}:${f.severity}`))].sort(),
    register: v.register ? `${v.register.status} (${v.register.register})` : 'absent',
    incomplete: v.incomplete?.map((g) => g.step) ?? [],
    captures: v.layers.length,
  }
}

const out = { startedAt: new Date().toISOString(), api: API, runs: [] as unknown[] }
const path = join(process.cwd(), 'evidence', `repeat-${stamp()}.json`)
mkdirSync(join(process.cwd(), 'evidence'), { recursive: true })
for (const t of targets) {
  for (let i = 1; i <= t.times; i++) {
    const r = await once(t.domain)
    out.runs.push({ run: i, ...r })
    writeFileSync(path, JSON.stringify(out, null, 2) + '\n')
    console.log(`${t.domain} #${i}: ${'error' in r && r.error ? `ERROR ${r.error}` : `${(r as any).riskBand}, Business line ${(r as any).businessLine}, register ${(r as any).register}`}, ${r.seconds} s`)
  }
}
console.log(`file: ${path}`)
