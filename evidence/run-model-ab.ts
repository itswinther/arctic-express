// Model A/B: does a stronger Verda model for the memo and the what-changed grouping change Tervas's judgement?
//   npx tsx evidence/run-model-ab.ts                       run (starts 3 APIs on 8795-8797, stops them at the end)
//   npx tsx evidence/run-model-ab.ts --blind <file>        write the key-free memo packet for the blind judge (stdout)
//   npx tsx evidence/run-model-ab.ts --scores <file> <scores.json>   add the judge's scores to the evidence file
// Each API runs in its own scratch working directory (copy of .env and data/cases), so its credits ledger, persisted runs
// and decisions never touch data/runtime/ of the real app. Charges `local-eval` (ALLOW_EVAL_OVERDRAFT=1 on these APIs only).
// Per run: band, flags (kind, severity, at), memo, wall seconds, Verda tokens / ms / USD per step (from the API's
// `verda-usage` log line). Domains run one at a time; the order of the three settings rotates per domain.
import { spawn, type ChildProcess } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Verification } from '../shared/contract.ts'
import { EUR_PER_USD, loadVerdaPrices, verdaPrice, verdaTokensUsd, type VerdaTokens } from '../server/clients/usage.ts'

const ROOT = process.cwd()
const DOMAINS = ['shumbazs.com', 'holvi.com', 'interactivecrypto.com', 'investprotrading.com', 'boat.dev']
// boat.dev: young legitimate firm from evidence/control-202612031238.json (YC company, escalated there on young_site only).
const SETTINGS = [
  { name: 'baseline', port: 8795, env: {} as Record<string, string> },
  { name: 'glm-5-4', port: 8796, env: { VERDA_MODEL_MEMO: 'glm-5-4', VERDA_MODEL_CHANGES: 'glm-5-4' } },
  { name: 'kimi-k3-1-pro', port: 8797, env: { VERDA_MODEL_MEMO: 'kimi-k3-1-pro', VERDA_MODEL_CHANGES: 'kimi-k3-1-pro' } },
]
const BASE_MODEL = 'deepseek-4-1-flash-1017'
const stamp = (d = new Date()) => d.toISOString().replace(/[-:T]/g, '').slice(0, 12)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type StepRow = VerdaTokens & { model: string; usd?: number }

// ---------- --blind / --scores ----------
const args = process.argv.slice(2)
if (args[0] === '--blind') {
  const f = JSON.parse(readFileSync(args[1], 'utf8'))
  const packet = Object.fromEntries(
    Object.entries(f.blind.key as Record<string, Record<string, string>>).map(([domain, key]) => [
      domain,
      Object.fromEntries(
        Object.entries(key).map(([label, setting]) => {
          const r = f.runs.find((x: any) => x.domain === domain && x.setting === setting)
          return [label, { memo: r?.memo ?? `(no memo: ${r?.error ?? 'run missing'})`, flags: r?.flagsForJudge ?? [], register: r?.register ?? 'absent', riskBand: r?.riskBand }]
        }),
      ),
    ]),
  )
  console.log(JSON.stringify(packet, null, 2))
  process.exit(0)
}
if (args[0] === '--scores') {
  const f = JSON.parse(readFileSync(args[1], 'utf8'))
  f.blind.scores = JSON.parse(readFileSync(args[2], 'utf8'))
  // Unblind: mean score per setting and criterion.
  const per: Record<string, Record<string, number[]>> = {}
  for (const [domain, labels] of Object.entries(f.blind.scores.domains ?? {}) as [string, Record<string, Record<string, number>>][]) {
    for (const [label, s] of Object.entries(labels)) {
      const setting = f.blind.key[domain]?.[label]
      if (!setting) continue
      for (const [k, v] of Object.entries(s)) if (typeof v === 'number') ((per[setting] ??= {})[k] ??= []).push(v)
    }
  }
  f.blind.meanBySetting = Object.fromEntries(
    Object.entries(per).map(([s, ks]) => [s, Object.fromEntries(Object.entries(ks).map(([k, v]) => [k, Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100]))]),
  )
  writeFileSync(args[1], JSON.stringify(f, null, 2) + '\n')
  console.log(JSON.stringify(f.blind.meanBySetting, null, 2))
  process.exit(0)
}

// ---------- run ----------
const children: ChildProcess[] = []
const usageLines = new Map<string, any>() // verification id -> verda-usage payload
const stopAll = () => {
  for (const c of children) if (c.exitCode === null) c.kill()
}
process.on('exit', stopAll)
process.on('SIGINT', () => {
  stopAll()
  process.exit(130)
})

async function startApi(s: (typeof SETTINGS)[number]): Promise<string> {
  const work = mkdtempSync(join(tmpdir(), `tervas-ab-${s.name}-`))
  cpSync(join(ROOT, '.env'), join(work, '.env'))
  cpSync(join(ROOT, 'data', 'cases'), join(work, 'data', 'cases'), { recursive: true })
  if (existsSync(join(ROOT, 'data', 'labelled'))) cpSync(join(ROOT, 'data', 'labelled'), join(work, 'data', 'labelled'), { recursive: true })
  mkdirSync(join(work, 'data', 'runtime'), { recursive: true })
  const env: Record<string, string | undefined> = { ...process.env, PORT: String(s.port), ALLOW_EVAL_OVERDRAFT: '1', VERDA_MODEL: BASE_MODEL, PUBLIC_SITE: 'off', ...s.env }
  for (const k of ['VERDA_MODEL_MEMO', 'VERDA_MODEL_CHANGES', 'VERDA_MODEL_RELEVANCE']) if (!(k in s.env)) env[k] = '' // empty = fall back
  const c = spawn(process.execPath, [join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), join(ROOT, 'server', 'index.ts')], { cwd: work, env, stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(c)
  let buf = ''
  c.stdout!.on('data', (d) => {
    buf += String(d)
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i)
      buf = buf.slice(i + 1)
      const m = line.match(/verda-usage (\{.*\})\s*$/)
      if (m) {
        const u = JSON.parse(m[1])
        usageLines.set(u.id, u)
      }
    }
  })
  c.stderr!.on('data', () => {}) // warnings (retries) are not evidence here; the run's own `incomplete` is
  const api = `http://localhost:${s.port}`
  for (let i = 0; i < 60; i++) {
    await sleep(1000)
    if (c.exitCode !== null) throw new Error(`${s.name} API exited (${c.exitCode})`)
    try {
      if ((await fetch(`${api}/api/credits?customerId=local-eval`)).status < 500) return api
    } catch {}
  }
  throw new Error(`${s.name} API did not start on ${s.port}`)
}

async function once(api: string, domain: string) {
  const t0 = Date.now()
  const start = await fetch(`${api}/api/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: domain, customerId: 'local-eval' }) })
  if (!start.ok) return { error: `start HTTP ${start.status}: ${(await start.text()).slice(0, 200)}`, seconds: 0 }
  const { id } = (await start.json()) as { id: string }
  let v: Verification | undefined
  for (let i = 0; i < 200; i++) {
    await sleep(2000)
    const r = await fetch(`${api}/api/verify/${encodeURIComponent(id)}`)
    if (r.ok) v = (await r.json()) as Verification
    if (v && v.status !== 'running') break
  }
  const seconds = Math.round((Date.now() - t0) / 100) / 10
  for (let i = 0; i < 10 && !usageLines.has(id); i++) await sleep(300)
  return { id, v, seconds, usage: usageLines.get(id) }
}

const rotate = <T>(a: T[], k: number) => a.map((_, i) => a[(i + k) % a.length])
const shuffle = <T>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

await loadVerdaPrices()
const out: any = {
  startedAt: new Date().toISOString(),
  question: 'Does a stronger Verda model for the memo and the what-changed grouping change Tervas\'s judgement, at what cost and latency?',
  method:
    'Live API runs (real Keenable + Verda), one domain at a time, the three settings in rotating order. Only memo and changes (business grouping) switch model; facts, gloss, relevance, register stay on the base model. Reasoning models run with reasoning_effort low and +2000 max_tokens (at the old budget they returned empty or cut memos, 2026-12-04 probe). Wall seconds include Keenable; Verda ms per step is the summed HTTP round trip of its calls.',
  baseModel: BASE_MODEL,
  settings: SETTINGS.map((s) => ({ name: s.name, port: s.port, env: s.env })),
  prices: Object.fromEntries([BASE_MODEL, 'glm-5-4', 'kimi-k3-1-pro'].map((m) => [m, verdaPrice(m)])),
  eurPerUsd: EUR_PER_USD,
  domains: DOMAINS,
  runs: [] as any[],
}
const path = join(ROOT, 'evidence', `model-ab-${stamp()}.json`)
const save = () => writeFileSync(path, JSON.stringify(out, null, 2) + '\n')

try {
  const apis = await Promise.all(SETTINGS.map(startApi))
  console.log(`APIs up: ${apis.join(', ')}`)
  for (const [di, domain] of DOMAINS.entries()) {
    for (const si of rotate([0, 1, 2], di)) {
      const s = SETTINGS[si]
      const r = await once(apis[si], domain)
      const row: any = { domain, setting: s.name, id: r.id, seconds: r.seconds }
      if ('error' in r && r.error) row.error = r.error
      const v = r.v
      if (v) {
        if (v.status !== 'done') row.error = v.error ?? `status ${v.status}`
        Object.assign(row, {
          riskBand: v.riskBand,
          model: v.model,
          flags: v.flags.map((f) => ({ kind: f.kind, severity: f.severity, at: f.at })),
          flagsForJudge: v.flags.map((f) => ({ id: f.id, kind: f.kind, severity: f.severity, at: f.at, title: f.title, detail: f.detail, sources: f.sources.length })),
          register: v.register ? { status: v.register.status, register: v.register.register, checkedAt: v.register.checkedAt } : 'absent',
          memo: v.memo,
          memoWords: v.memo.split(/\s+/).filter(Boolean).length,
          incomplete: v.incomplete ?? [],
          captures: v.layers.length,
          economics: v.economics,
        })
      }
      if (r.usage) {
        const byStep: Record<string, StepRow> = r.usage.byStep
        for (const t of Object.values(byStep)) t.usd = Math.round(verdaTokensUsd(t.model, t) * 1e6) / 1e6
        row.verda = { usd: Math.round(r.usage.verdaUsd * 1e6) / 1e6, byStep, byModel: r.usage.byModel }
      } else row.verda = { error: 'no verda-usage line for this run' }
      out.runs.push(row)
      save()
      console.log(`${domain} [${s.name}]: ${row.error ? `ERROR ${row.error}` : `${row.riskBand}, ${row.flags.length} flags, memo ${row.memoWords} words`}, ${row.seconds} s, Verda $${row.verda.usd ?? '?'}`)
    }
  }

  // Summary per setting (measured; means over the runs that finished).
  const done = out.runs.filter((r: any) => !r.error)
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
  out.summary = Object.fromEntries(
    SETTINGS.map((s) => {
      const rs = done.filter((r: any) => r.setting === s.name)
      const stepMs = (st: string) => Math.round(mean(rs.map((r: any) => r.verda?.byStep?.[st]?.ms ?? 0)))
      const stepUsd = (st: string) => Math.round(mean(rs.map((r: any) => r.verda?.byStep?.[st]?.usd ?? 0)) * 1e6) / 1e6
      return [
        s.name,
        {
          runs: rs.length,
          failed: out.runs.filter((r: any) => r.setting === s.name && r.error).length,
          meanSeconds: Math.round(mean(rs.map((r: any) => r.seconds)) * 10) / 10,
          meanVerdaUsd: Math.round(mean(rs.map((r: any) => r.verda?.usd ?? 0)) * 1e6) / 1e6,
          meanCostEur: Math.round(mean(rs.map((r: any) => r.economics?.costEur ?? 0)) * 10000) / 10000,
          meanMemoMs: stepMs('memo'),
          meanChangesMs: stepMs('changes'),
          meanMemoUsd: stepUsd('memo'),
          meanChangesUsd: stepUsd('changes'),
          meanMemoWords: Math.round(mean(rs.map((r: any) => r.memoWords))),
        },
      ]
    }),
  )
  // Band / flag differences against the baseline, per domain (a difference is a finding, not automatically better).
  out.differences = DOMAINS.map((d) => {
    const base = done.find((r: any) => r.domain === d && r.setting === 'baseline')
    const sig = (r: any) => (r?.flags ?? []).map((f: any) => `${f.kind}:${f.severity}@${String(f.at).slice(0, 10)}`).sort()
    return {
      domain: d,
      bySetting: Object.fromEntries(
        SETTINGS.slice(1).map((s) => {
          const r = done.find((x: any) => x.domain === d && x.setting === s.name)
          if (!base || !r) return [s.name, 'not comparable (a run failed)']
          const a = sig(base)
          const b = sig(r)
          return [s.name, { bandBaseline: base.riskBand, band: r.riskBand, bandChanged: base.riskBand !== r.riskBand, onlyInBaseline: a.filter((x: string) => !b.includes(x)), onlyHere: b.filter((x: string) => !a.includes(x)) }]
        }),
      ),
    }
  })
  // Blind labels for the memo judge: the key stays in this file, the judge sees only A/B/C.
  out.blind = { key: Object.fromEntries(DOMAINS.map((d) => [d, Object.fromEntries(shuffle(SETTINGS.map((s) => s.name)).map((n, i) => [String.fromCharCode(65 + i), n]))])) }
  out.finishedAt = new Date().toISOString()
  save()
  console.log(JSON.stringify(out.summary, null, 2))
  console.log(`file: ${path}`)
} finally {
  stopAll()
}
