// Tamper-evident audit trail: evidence fingerprint (server/audit.ts), decisions recorded against it, GET /api/verify/:id/audit.
// No network. Run: npx tsx server/audit.test.ts
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CaseAudit, Verification } from '../shared/contract.ts'

const repo = process.cwd()
const dir = mkdtempSync(join(tmpdir(), 'tervas-audit-'))
process.chdir(dir) // credits.ts keeps its ledger under <cwd>/data/runtime; index.ts reads <cwd>/data/cases
const envFile = join(dir, 'test.env')
writeFileSync(envFile, 'PUBLIC_SITE=on\n')
Object.assign(process.env, {
  NODE_ENV: 'test',
  TERVAS_NO_LISTEN: '1',
  TERVAS_ENV_FILE: envFile,
  TERVAS_COOKIE_SECRET: 'test-secret-0123456789abcdef',
  TERVAS_DECISIONS_DIR: join(dir, 'decisions'),
  TERVAS_VERIFICATIONS_DIR: join(dir, 'verifications'),
  MONITORS_STORE_FILE: join(dir, 'monitors.json'),
  BILLING_STORE_FILE: join(dir, 'billing.json'),
  CREEM_API_BASE: 'http://creem.fake',
  CREEM_API_KEY: 'fake',
  KEENABLE_API_BASE: 'https://keenable.fake/v1',
  KEENABLE_API_KEY: 'test',
  VERDA_INFERENCE_BASE: 'https://verda.fake/v1',
  VERDA_INFERENCE_API_KEY: 'test',
})
globalThis.fetch = (async () => new Response('not here', { status: 404 })) as typeof fetch
console.warn = () => {}

const FROZEN = 'v_holvi.com_202612030936'
mkdirSync(join(dir, 'data', 'cases'), { recursive: true })
copyFileSync(join(repo, 'data', 'cases', `${FROZEN}.json`), join(dir, 'data', 'cases', `${FROZEN}.json`))

const { canonicalJson, evidenceHash, auditOf } = await import('./audit.ts')
const { scrubVerification } = await import('./sanitize.ts')
const { recordDecision, loadDecision, loadDecisionHistory } = await import('./decisions.ts')
const { app } = await import('./index.ts')
const { buyerCookie } = await import('./session.ts')

let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as Verification

// ---------- 1 canonical JSON and the hash ----------
{
  assert.equal(canonicalJson({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: 'x' }, u: undefined }), '{"a":{"c":"x","d":[3,{"y":2,"z":1}]},"b":1}')
  const v = readJson(join(repo, 'data', 'cases', `${FROZEN}.json`))
  const h = evidenceHash(v)
  assert.match(h, /^[0-9a-f]{64}$/)
  // same record, every object's keys in reverse order: same hash
  const reverse = (x: unknown): unknown =>
    Array.isArray(x) ? x.map(reverse) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, y]) => [k, reverse(y)])) : x
  assert.equal(evidenceHash(reverse(v) as Verification), h, 'stable across key order')
  // fields outside the evidence do not move it; a flag's detail does
  assert.equal(evidenceHash({ ...clone(v), economics: { ...v.economics, costEur: 99 }, creditsCharged: 7, evidenceHash: 'x' }), h)
  assert.ok(v.flags.length > 0, 'holvi has flags')
  const edited = clone(v)
  edited.flags[0].detail += ' (edited)'
  assert.notEqual(evidenceHash(edited), h, "a flag's detail changes the hash")
  const src = clone(v)
  src.flags[0].sources = [...src.flags[0].sources, { url: 'https://example.org/' }]
  assert.notEqual(evidenceHash(src), h, 'a flag source changes the hash')
  const memo = clone(v)
  memo.memo += '.'
  assert.notEqual(evidenceHash(memo), h, 'the memo changes the hash')
  ok('canonical JSON sorts keys; the hash is stable across key order, ignores economics, changes with a flag detail, source or the memo')
}

// ---------- 2 frozen cases get a computed hash; the scrub (served form) is idempotent under the hash ----------
{
  const files = [
    ...readdirSync(join(repo, 'data', 'cases')).filter((f) => f.endsWith('.json')).map((f) => join(repo, 'data', 'cases', f)),
    ...readdirSync(join(repo, 'evidence', 'runs')).filter((f) => f.endsWith('.json')).slice(0, 10).map((f) => join(repo, 'evidence', 'runs', f)),
  ]
  for (const f of files) {
    const raw = readFileSync(f, 'utf8')
    const v = JSON.parse(raw) as Verification
    if (!v.id || !Array.isArray(v.layers)) continue
    assert.equal(v.evidenceHash, undefined, `${f} has no stored hash`)
    const a = auditOf(scrubVerification(clone(v)), [])
    assert.equal(a.hashSource, 'computed_on_read')
    assert.equal(a.matches, true)
    assert.match(a.evidenceHash, /^[0-9a-f]{64}$/)
    assert.equal(evidenceHash(scrubVerification(scrubVerification(clone(v)))), a.evidenceHash, 'scrubbing twice does not move the hash')
    assert.equal(readFileSync(f, 'utf8'), raw, 'frozen file untouched')
  }
  ok(`frozen cases (${files.length} files in data/cases and evidence/runs) get a hash computed on read; files never rewritten`)
}

// ---------- 3 decisions store the hash, decider and time; old records still load ----------
{
  const id = 'v_old.example_202612031000'
  mkdirSync(join(dir, 'decisions'), { recursive: true })
  // a record written before fingerprints existed (no evidenceHash, no decider, no history log)
  writeFileSync(join(dir, 'decisions', `${id}.json`), JSON.stringify({ verificationId: id, decision: 'approve', at: '2026-12-03T10:00:00.000Z', by: 'the analyst' }))
  assert.equal(loadDecision(id)?.decision, 'approve')
  assert.deepEqual(loadDecisionHistory(id).map((d) => d.decision), ['approve'])
  const v = { id, domain: 'old.example', layers: [], flags: [], riskBand: 'review', memo: 'm', model: 'x' } as unknown as Verification
  const a = auditOf(v, loadDecisionHistory(id))
  assert.deepEqual(a.decisions, [{ decision: 'approve', at: '2026-12-03T10:00:00.000Z', evidenceHash: null, matchesCurrent: null }])
  const now = new Date('2026-12-04T15:00:00Z')
  const r = recordDecision(id, { decision: 'reject' }, { exists: true, frozen: false, publicRequest: false, now, evidenceHash: evidenceHash(v) })
  assert.ok(r.ok)
  assert.equal(r.ok && r.decision.evidenceHash, evidenceHash(v))
  assert.equal(r.ok && r.decision.decider, 'operator')
  assert.equal(r.ok && r.decision.at, '2026-12-04T15:00:00.000Z')
  const pub = recordDecision(id, { decision: 'approve' }, { exists: true, frozen: false, publicRequest: true, owner: 'visitor:abc', evidenceHash: 'f'.repeat(64) })
  assert.equal(pub.ok && pub.decision.decider, 'browser')
  const acct = recordDecision(id, { decision: 'approve' }, { exists: true, frozen: false, publicRequest: true, owner: 'buyer:cust_x1234' })
  assert.equal(acct.ok && acct.decision.decider, 'account')
  assert.ok(acct.ok && !JSON.stringify(acct.decision).includes('cust_x1234'), 'the decision names no account id')
  assert.deepEqual(loadDecisionHistory(id).map((d) => d.decision), ['reject'], "the operator's history holds only the operator's decisions")
  assert.deepEqual(loadDecisionHistory(id, 'visitor:abc').map((d) => d.decision), ['approve'])
  ok('a decision stores the evidence hash, the decider (operator/account/browser, no identity) and the time; old records load')
}

// ---------- 4 the audit route: matches true, then false after the record changes; access ----------
const LOCAL = { host: 'localhost:8787' }
const PUB = { 'cf-ray': 'abc', 'cf-connecting-ip': '203.0.113.60', host: 'tervas.app' }
const get = (path: string, headers: Record<string, string>, cookie?: string) => app.request(path, { headers: { ...headers, ...(cookie ? { cookie } : {}) } })
const post = (path: string, body: unknown, headers: Record<string, string>, cookie?: string) =>
  app.request(path, { method: 'POST', headers: { ...headers, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) })
{
  // a finished check paid by buyer A, persisted with its fingerprint (as the pipeline stores it)
  const RUN = 'v_shop-a.com_202612041000'
  const v = scrubVerification(readJson(join(repo, 'data', 'cases', `${FROZEN}.json`)))
  Object.assign(v, { id: RUN, domain: 'shop-a.com' })
  v.evidenceHash = evidenceHash(v)
  mkdirSync(join(dir, 'verifications'), { recursive: true })
  const runFile = join(dir, 'verifications', `${RUN}.json`)
  writeFileSync(runFile, JSON.stringify(v, null, 2))
  mkdirSync(join(dir, 'data', 'runtime'), { recursive: true })
  writeFileSync(
    join(dir, 'data', 'runtime', 'credits.json'),
    JSON.stringify({ accounts: {}, grantedCheckouts: {}, webhookEvents: {}, creemCharges: { [RUN]: { customerId: 'cust_aaaa1', credits: 1, at: '2026-12-04T10:00:00Z' } }, localLedger: [] }),
  )
  const A = buyerCookie('cust_aaaa1').split(';')[0]
  const B = buyerCookie('cust_bbbb2').split(';')[0]
  const path = `/api/verify/${RUN}/audit`

  // local operator decides
  const d0 = await post(`/api/verify/${RUN}/decision`, { decision: 'escalate_edd' }, LOCAL)
  assert.equal(d0.status, 200)
  assert.equal(((await d0.json()) as any).evidenceHash, v.evidenceHash, 'the decision carries the fingerprint of what was shown')
  // buyer A decides through the public site
  const dA = await post(`/api/verify/${RUN}/decision`, { decision: 'request_info' }, PUB, A)
  assert.equal(dA.status, 200, await dA.clone().text())
  const okA = (await dA.json()) as any
  assert.equal(okA.decider, 'account')
  assert.equal(okA.evidenceHash, v.evidenceHash)

  let a = (await (await get(path, LOCAL)).json()) as CaseAudit
  assert.deepEqual(
    { id: a.id, hashSource: a.hashSource, matches: a.matches, same: a.evidenceHash === a.recomputedHash && a.evidenceHash === v.evidenceHash },
    { id: RUN, hashSource: 'stored', matches: true, same: true },
  )
  assert.deepEqual(a.decisions.map((d) => [d.decision, d.matchesCurrent]), [['escalate_edd', true]], "local sees the operator's decision only")
  const resA = await get(path, PUB, A)
  assert.equal(resA.status, 200)
  a = (await resA.json()) as CaseAudit
  assert.deepEqual(a.decisions.map((d) => [d.decision, d.matchesCurrent]), [['request_info', true]], "A sees its own decision, never the operator's")
  ok('audit route: stored hash matches the recomputed one; each caller sees only its own decisions, each matchesCurrent')

  // someone edits the stored record after the decisions: the audit says so
  const tampered = readJson(runFile)
  tampered.flags[0].detail = 'nothing to see here'
  writeFileSync(runFile, JSON.stringify(tampered, null, 2))
  a = (await (await get(path, LOCAL)).json()) as CaseAudit
  assert.equal(a.matches, false)
  assert.equal(a.evidenceHash, v.evidenceHash)
  assert.notEqual(a.recomputedHash, v.evidenceHash)
  assert.deepEqual(a.decisions.map((d) => d.matchesCurrent), [false])
  ok('audit route: matches false and matchesCurrent false after a flag detail is changed on disk')

  // access: another buyer and a signed-out browser get 404 (existence does not leak); unknown ids 404
  for (const who of [B, undefined]) assert.equal((await get(path, PUB, who)).status, 404)
  assert.equal((await get('/api/verify/v_nope.example_202612041000/audit', LOCAL)).status, 404)
  // a frozen example: public visitors get the fingerprint but no decisions (not the operator's)
  assert.equal((await post(`/api/verify/${FROZEN}/decision`, { decision: 'approve' }, LOCAL)).status, 200)
  const fz = await get(`/api/verify/${FROZEN}/audit`, PUB)
  assert.equal(fz.status, 200, 'the audit path is on the public GET allowlist')
  const fa = (await fz.json()) as CaseAudit
  assert.equal(fa.hashSource, 'computed_on_read')
  assert.equal(fa.matches, true)
  assert.deepEqual(fa.decisions, [], "a visitor never sees the operator's decision through /audit")
  const fl = (await (await get(`/api/verify/${FROZEN}/audit`, LOCAL)).json()) as CaseAudit
  assert.deepEqual(fl.decisions.map((d) => [d.decision, d.matchesCurrent]), [['approve', true]])
  ok("audit access: another browser or signed-out 404; a visitor on an example sees the fingerprint, never the operator's decisions")
}

console.log(`PASS audit (${n})`)
process.exit(0)
