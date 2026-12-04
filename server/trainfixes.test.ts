// Train round fixes (cold judge + critic on live tervas.app, 2026-12-04). No network: Keenable, Verda and CREEM are fakes.
// 1 adverse media must be about THIS firm; a placeholder site today (example.com, parked, "domain for sale") is an honest
//   "No operating business on the site today" finding and its policies are not applicable, never "missing";
// 2 no internal enum or snake_case token reaches a memo; 3 non-English capture descriptions get an English gloss with the
//   original kept; 4 decisions are visible only to the browser that made them; 5 no free checks on the public site
//   (owner 10:00): each browser its own balance, 0 until it buys. Run: npx tsx server/trainfixes.test.ts
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const repo = process.cwd()
const dir = mkdtempSync(join(tmpdir(), 'tervas-trainfixes-'))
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
const casesDir = join(dir, 'data', 'cases')
mkdirSync(casesDir, { recursive: true })
copyFileSync(join(repo, 'data', 'cases', 'v_holvi.com_202612030936.json'), join(casesDir, 'v_holvi.com_202612030936.json'))
console.warn = () => {}

// ---------- fake Keenable + Verda for whole runs ----------
type Site = { months: string[]; content: Record<string, string>; facts: (text: string) => Record<string, unknown>; memo?: string }
let site: Site | undefined
const searches: { query: string; site?: string }[] = []
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } })
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input)
  const body = init?.body ? JSON.parse(init.body) : {}
  if (url.startsWith('https://keenable.fake/v1/time-machine/versions')) {
    if (body.url === 'https://holvi.com/') return json({ versions: [{ acquired_at: '2019-06-16T00:00:00Z' }] })
    if (site && body.collapse === 'month' && /^https:\/\/[^/]+\/$/.test(body.url)) return json({ versions: site.months.map((m) => ({ acquired_at: m })).reverse() })
    return json({ versions: [] })
  }
  if (url.startsWith('https://keenable.fake/v1/time-machine/fetch'))
    return json({ results: [{ url: body.urls[0], status: 'ok', acquired_at: body.as_of, title: 'Home', content: site?.content[body.as_of] ?? '' }] })
  if (url.startsWith('https://keenable.fake/v1/search')) {
    searches.push({ query: body.query, site: body.site })
    return json({ results: [] })
  }
  if (url.startsWith('https://keenable.fake/')) return json({ results: [] })
  if (url.startsWith('https://verda.fake/v1/chat/completions')) {
    const sys: string = body.messages[0].content
    const user: string = body.messages[1]?.content ?? ''
    let out: unknown = {}
    if (sys.startsWith('You extract facts')) out = site!.facts(Object.values(site!.content).find((t) => user.includes(t.slice(0, 20))) ?? '')
    else if (sys.startsWith('You compare how one website')) {
      const lines = user.split('\n').filter((l) => /^\d+\. /.test(l))
      out = { items: lines.map((_, i) => ({ index: i, businessId: 'A' })) }
    } else if (sys.startsWith('You are a KYB')) return json({ choices: [{ message: { content: site?.memo ?? 'Memo [register].' } }], usage: {} })
    return json({ choices: [{ message: { content: JSON.stringify(out) } }], usage: {} })
  }
  if (url.startsWith('http://creem.fake')) return json({ message: 'not faked' }, 404)
  return new Response('not here', { status: 404 })
}) as typeof fetch

const pipeline = await import('./pipeline.ts')
const { aboutThisFirm, adverseMedia, placeholderSite, noBusinessFlag, glossLayerFacts, memoPrompt, verify } = pipeline
const { memoWords, MEMO_TOKEN, scrubVerification } = await import('./sanitize.ts')
const credits = await import('./credits.ts')
const { publicCustomerFor } = await import('./public.ts')
const { withVisitorSession, newVisitorId } = await import('./session.ts')
const { app } = await import('./index.ts')
const { Usage } = await import('./clients/usage.ts')
type Verification = import('../shared/contract.ts').Verification
type AgentEvent = import('../shared/contract.ts').AgentEvent

let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))
const NO_VERDICT = /\b(fraud(ulent)?|scam)\b/i

async function run(domain: string, s: Site): Promise<{ v: Verification; events: AgentEvent[] }> {
  site = s
  searches.length = 0
  const events: AgentEvent[] = []
  const gen = verify(domain, { id: `v_${domain}_202612041200`, charge: { ledger: 'local', customerId: 'local-test', charged: 1, balance: 9, message: 'Charged 1 credit (test)' } })
  for (;;) {
    const r = await gen.next()
    if (r.done) return { v: r.value, events }
    events.push(r.value)
  }
}
const months3 = ['2025-01-10T00:00:00Z', '2025-06-10T00:00:00Z', '2026-11-20T00:00:00Z']

// ---------- 1a adverse media: about THIS firm ----------
{
  // a generic scam-watch page about something else is dropped, even when the screening model calls it relevant
  const generic = { url: 'https://scamsandbox.com/blog/how-to-spot-fake-shops', title: 'How to spot a fake online shop', snippet: 'Scam sites copy real brands. Check the domain age.' }
  assert.equal(aboutThisFirm(generic, 'example.com', 'Example Domain'), false)
  assert.equal(aboutThisFirm({ url: 'https://snyfer.com/scan/shumbazs.com', title: 'scan', snippet: 'FCA published a warning' }, 'shumbazs.com'), true)
  assert.equal(aboutThisFirm({ url: 'https://fca.org.uk/news/warnings/shumbazscom', title: 'Shumba Capital', snippet: '' }, 'shumbazs.com'), true, 'domain written without dots')
  assert.equal(aboutThisFirm({ url: 'https://fraudcenter.co.uk/warnings/x-shumbazs-com-1', title: '', snippet: '' }, 'shumbazs.com'), true, 'domain with dashes')
  assert.equal(aboutThisFirm({ url: 'https://g2.com/products/holvi/reviews', title: 'Holvi reviews', snippet: 'froze our account' }, 'holvi.com', 'Holvi'), true, 'company name')
  assert.equal(aboutThisFirm({ url: 'https://g2.com/products/holvi/reviews', title: 'Holvi reviews', snippet: 'froze our account' }, 'holvi.com'), false, 'no trusted name: domain only')
  assert.equal(aboutThisFirm({ url: 'https://x.com/a', title: 'notshumbazs.com.evil', snippet: '' }, 'shumbazs.com'), false, 'word boundary')

  const hits = [generic, { url: 'https://snyfer.com/scan/acme-pay.com', title: 'acme-pay.com warning', snippet: 'FCA (UK) published an investor warning for acme-pay.com.' }]
  const am = await adverseMedia('Acme Pay Ltd', 'acme-pay.com', new Usage(), (() => { let i = 0; return () => `t:F${i++}` })(), () => {}, {
    search: async () => hits,
    screen: async () => ({ items: hits.map((_, i) => ({ index: i, relevant: true, kind: 'fraud_allegation', reason: 'The source reports a warning.' })) }),
  })
  assert.deepEqual(am.flags.map((f) => new URL(f.sources[0].url).hostname), ['snyfer.com'])
  assert.ok(am.screened)
  ok('adverse media: a result must name this firm (domain, dotless/dashed domain, or a trusted company name); generic scam-watch pages dropped')
}

// ---------- 1b placeholder today ----------
{
  assert.match(placeholderSite('example.com', [])!.what, /reserved by IANA/)
  assert.match(placeholderSite('shop.test', [])!.what, /reserved/)
  assert.equal(placeholderSite('parked-thing.com', [{ title: 'parked-thing.com', content: 'This domain is parked free, courtesy of GoDaddy.com. Related searches.' }])!.what, 'a parked domain page')
  assert.equal(placeholderSite('nice.io', [{ content: 'nice.io — This domain may be for sale! Make an offer on this domain.' }])!.what, 'a "domain for sale" page')
  assert.equal(placeholderSite('holvi.com', [{ content: 'Banking, invoicing and bookkeeping – plus smart payment cards.' }]), null)
  assert.equal(placeholderSite('blog.dev', [{ content: `${'Real articles about software. '.repeat(200)} Is this domain for sale? No.` }]), null, 'a long real site that mentions it')
  const f = noBusinessFlag('x:F0', 'example.com', placeholderSite('example.com', [])!, undefined)
  assert.equal(f.kind, 'no_business')
  assert.equal(f.severity, 'medium')
  assert.equal(f.title, 'No operating business on the site today')
  assert.ok(!NO_VERDICT.test(`${f.title} ${f.detail}`))

  // a whole run on a parked domain: the finding, Review, policies not applicable (and not even searched), no "missing"
  const parked = 'This domain is parked free, courtesy of GoDaddy.com. Buy this domain. Related searches: loans, insurance.'
  const p = await run('parked-thing.com', {
    months: months3,
    content: Object.fromEntries(months3.map((m) => [m, parked])),
    facts: () => ({ companyName: 'GoDaddy', businessDescription: 'This domain is parked.', businessCategory: 'parked domain', teamMembers: [] }),
  })
  assert.equal(p.v.status, 'done', p.v.error)
  assert.deepEqual(p.v.flags.map((x) => x.kind), ['no_business'])
  assert.equal(p.v.riskBand, 'review')
  assert.ok(!p.v.flags.some((x) => x.kind === 'policies_missing'))
  assert.ok(!searches.some((s) => /privacy policy|pricing fees/.test(s.query)), 'no policy searches on a placeholder')
  const pol = p.events.find((e) => e.checksDone?.includes('Store policies'))!
  assert.match(pol.message, /^Store policies not applicable: no business site$/)
  assert.ok(searches.some((s) => s.query.includes('parked-thing.com')), 'adverse media searched by domain, not by the placeholder name')
  assert.ok(!searches.some((s) => s.query.includes('GoDaddy')))
  assert.equal(p.v.layers.at(-1)!.flagIds.length, 1)

  // example.com: reserved for documentation, nothing to screen
  const e = await run('example.com', {
    months: months3,
    content: Object.fromEntries(months3.map((m) => [m, 'Example Domain. This domain is for use in illustrative examples in documents. You may use this domain in literature without prior coordination.'])),
    facts: () => ({ companyName: 'Example Domain', businessDescription: 'This domain is for use in illustrative examples in documents.', businessCategory: 'example domain', teamMembers: [] }),
  })
  assert.equal(e.v.status, 'done', e.v.error)
  assert.deepEqual(e.v.flags.map((x) => x.kind), ['no_business'])
  assert.ok(!searches.some((s) => /fraud|scam|warning/.test(s.query)), 'no adverse-media search on a reserved example domain')
  const am = e.events.find((x) => x.checksDone?.includes('Adverse media'))!
  assert.match(am.message, /reserved example domain/)
  assert.equal(e.v.riskBand, 'review')

  // shumbazs shape: "domain for sale" in 2024 is history, the site today operates: no placeholder finding
  const hist = ['2018-06-22T00:00:00Z', '2024-11-03T00:00:00Z', '2026-06-19T00:00:00Z', '2026-11-23T00:00:00Z']
  const sale = 'This domain name is for sale via a domain escrow service. Make an offer today and buy it securely.'
  const live = 'Shumba Example Ltd is an international financial company focused on cryptocurrency investments and trading.'
  const h = await run('history-sale.com', {
    months: hist,
    content: { [hist[0]]: 'An MBA education centre in Shanghai offering international MBA programmes.', [hist[1]]: sale, [hist[2]]: live, [hist[3]]: live },
    facts: (t) => (t === sale ? { businessDescription: 'This domain name is for sale.', businessCategory: 'domain name marketplace' } : { companyName: 'Shumba Example Ltd', businessDescription: t, businessCategory: 'x' }),
  })
  assert.equal(h.v.status, 'done', h.v.error)
  assert.ok(!h.v.flags.some((x) => x.kind === 'no_business'), JSON.stringify(h.v.flags.map((x) => x.kind)))
  ok('placeholder today: reserved/parked/for-sale newest capture -> "No operating business on the site today" (medium, Review), policies not applicable, no verdict words; a past "for sale" capture is history only')
}

// ---------- 2 memo tokens ----------
{
  const bad = (t: string) => {
    const outside = t.split(/(\[[^\]\n]*\]|https?:\/\/\S+)/).filter((_, i) => i % 2 === 0).join(' ')
    return outside.match(new RegExp(MEMO_TOKEN.source, 'g')) ?? []
  }
  const raw =
    'The register lookup returned not_applicable and the rule-based band is no_findings; a business_change was seen [v_holvi.com_202612030936:F0] [register]. Source https://example.org/a_b_c; riskBand escalate_edd.'
  const clean = memoWords(raw)
  assert.deepEqual(bad(clean), [], clean)
  assert.ok(clean.includes('returned not applicable') && clean.includes('is no findings'), clean)
  assert.ok(clean.includes('[v_holvi.com_202612030936:F0]') && clean.includes('https://example.org/a_b_c'), 'citations and URLs kept as written')
  // the prompt carries words, not enums
  const v = {
    id: 'v_x.com_202612041200', domain: 'x.com', historySource: 'time-machine', riskBand: 'no_findings', layers: [],
    flags: [{ id: 'v_x.com_202612041200:F0', kind: 'business_change', severity: 'high', at: '2026-01-01', title: 'Business line changed', detail: 'From a to b.', sources: [] }],
    register: { register: 'UK FCA', jurisdiction: 'GB', status: 'not_applicable', summary: 'No licence needed.', checkedAt: '2026-12-04T10:00:00Z', sources: [] },
  } as unknown as Verification
  const prompt = memoPrompt(v).map((m) => m.content).join('\n')
  for (const t of ['not_applicable', 'no_findings', 'business_change', 'not_found', 'not_checked']) assert.ok(!prompt.includes(t), `prompt carries ${t}`)
  // every frozen case as served, and a run whose model slips a token in
  for (const f of readdirSync(join(repo, 'data', 'cases')).filter((x) => x.endsWith('.json'))) {
    const c = scrubVerification(JSON.parse(readFileSync(join(repo, 'data', 'cases', f), 'utf8')))
    assert.deepEqual(bad(c.memo), [], `${f}: ${c.memo}`)
  }
  const r = await run('memo-test.com', {
    months: months3,
    content: Object.fromEntries(months3.map((m) => [m, 'Memo Test Ltd sells garden furniture online across Finland.'])),
    facts: () => ({ companyName: 'Memo Test Ltd', businessDescription: 'Sells garden furniture online.', businessCategory: 'furniture retail' }),
    memo: 'The register returned not_found and the risk band is no_findings.',
  })
  assert.deepEqual(bad(r.v.memo), [], r.v.memo)
  ok('memo: no enum or snake_case token outside citations and URLs (prompt, new memos, every frozen case)')
}

// ---------- 3 English gloss of capture facts ----------
{
  const zh = '美国西顿西东大学MBA上海教育中心提供国际MBA、在职MBA教育项目。'
  const layers = [
    { id: 'a:L0', capturedAt: '2018-06-22', url: 'https://a/', facts: { businessDescription: zh }, flagIds: [] },
    { id: 'a:L1', capturedAt: '2026-06-19', url: 'https://a/', facts: { businessDescription: 'Crypto investment trading.' }, flagIds: [] },
  ]
  const asked: string[][] = []
  const g = await glossLayerFacts(layers, new Usage(), async (m) => {
    asked.push(m[1].content.split('\n').filter((l) => /^\d+\. /.test(l)))
    return { items: [{ index: 0, english: 'Seton Hall University MBA education centre in Shanghai' }] }
  })
  assert.equal(g, 1)
  assert.equal(asked.length, 1)
  assert.equal(asked[0].length, 1, 'only the non-English text is sent')
  assert.equal(layers[0].facts.businessDescription, 'Seton Hall University MBA education centre in Shanghai')
  assert.equal((layers[0].facts as any).businessDescriptionOriginal, zh)
  assert.equal(layers[1].facts.businessDescription, 'Crypto investment trading.')
  // a failed gloss keeps the original
  const keep = [{ id: 'b:L0', capturedAt: '2018', url: 'https://b/', facts: { businessDescription: zh }, flagIds: [] }]
  await glossLayerFacts(keep, new Usage(), async () => { throw new Error('verda down') })
  assert.equal(keep[0].facts.businessDescription, zh)
  // the frozen shumbazs case carries the gloss and its original
  const shum = JSON.parse(readFileSync(join(repo, 'data', 'cases', 'v_shumbazs.com_202612031019.json'), 'utf8')) as Verification
  const l0 = shum.layers[0].facts
  assert.equal(l0.businessDescriptionOriginal, zh)
  assert.ok(l0.businessDescription && !/[　-鿿]/.test(l0.businessDescription), l0.businessDescription)
  ok('gloss: non-English capture descriptions become English with businessDescriptionOriginal kept; frozen shumbazs.com 2018 glossed')
}

// ---------- 4 decisions per browser, 5 no free checks (balances per browser) ----------
const PUBLIC = { 'cf-ray': 'abc', 'cf-connecting-ip': '203.0.113.9', host: 'tervas.app' }
const LOCAL = { host: 'localhost:8787' }
const req = (path: string, headers: Record<string, string>, init: { method?: string; body?: unknown; cookie?: string } = {}) =>
  app.request(path, {
    method: init.method ?? 'GET',
    headers: { ...headers, ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(init.cookie ? { cookie: init.cookie } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
const ledgerText = () => (existsSync(join(dir, 'data', 'runtime', 'credits.json')) ? readFileSync(join(dir, 'data', 'runtime', 'credits.json'), 'utf8') : '')
const visitorOf = (r: Response) => {
  const m = /tervas_visitor=[^;]+/.exec(r.headers.get('set-cookie') ?? '')
  assert.ok(m, 'a new browser gets a visitor cookie')
  return m[0]
}
{
  const id = 'v_holvi.com_202612030936'
  const path = `/api/verify/${id}/decision`
  // the operator's local decision (the "Approve · recorded 2026-12-03" every visitor saw)
  assert.equal((await req(path, LOCAL, { method: 'POST', body: { decision: 'approve' } })).status, 200)
  const first = await req(path, PUBLIC)
  assert.equal(first.status, 200)
  assert.equal(await first.json(), null, "a visitor never sees the operator's decision")
  const a = visitorOf(first)
  const b = visitorOf(await req('/api/health', PUBLIC))
  assert.notEqual(a, b)
  // example (frozen) cases are read-only on the public site (server/ownership.ts): a visitor cannot record a decision
  const posted = await req(path, PUBLIC, { method: 'POST', body: { decision: 'request_info' }, cookie: a })
  assert.equal(posted.status, 403, await posted.clone().text())
  assert.equal(((await posted.json()) as any).error, 'read_only')
  assert.equal(await (await req(path, PUBLIC, { cookie: a })).json(), null, 'nothing recorded for browser A')
  assert.equal(await (await req(path, PUBLIC, { cookie: b })).json(), null, 'browser B sees nothing')
  assert.equal(((await (await req(path, LOCAL)).json()) as any).decision, 'approve', 'the local record is untouched')
  assert.equal(await (await req(path, PUBLIC, { cookie: 'tervas_visitor=AAAAAAAAAAAAAAAAAAAAAA.forged' })).json(), null, 'a forged cookie is a new browser')
  ok("decisions: a visitor never sees the operator's decision; example cases are read-only publicly")

  // no free checks on the public site (owner 10:00): signed out -> 401 sign_in_required; no shared public balance
  assert.equal(credits.FREE_CHECKS_PER_VISITOR, 0)
  assert.equal(credits.PUBLIC_ALLOWANCE_CHECKS, 0)
  const ca401 = await req('/api/credits', PUBLIC, { cookie: a })
  assert.equal(ca401.status, 401)
  assert.equal(((await ca401.json()) as any).error, 'sign_in_required')
  assert.equal((await credits.getBalance('local-public')).balance, 0, 'no shared public free balance')
  const before = ledgerText()
  const v401 = await req('/api/verify', PUBLIC, { method: 'POST', body: { url: 'someshop.com' }, cookie: a })
  assert.equal(v401.status, 401)
  assert.equal(((await v401.json()) as any).error, 'sign_in_required')
  assert.equal(ledgerText(), before, 'nothing written for a signed-out visitor')
  const cb = { customerId: `local-public-${/tervas_visitor=([^.]+)\./.exec(b)![1]}` }
  const ca = { customerId: `local-public-${/tervas_visitor=([^.]+)\./.exec(a)![1]}` }
  // a browser may name its own ledger customer, never another's
  const va = /tervas_visitor=([^.]+)\./.exec(a)![1]
  withVisitorSession({ visitor: va }, () => {
    assert.equal(publicCustomerFor(undefined), `local-public-${va}`)
    assert.equal(publicCustomerFor('local-public'), `local-public-${va}`)
    assert.equal(publicCustomerFor(cb.customerId), null)
    assert.equal(publicCustomerFor(undefined, 'cust_buyer9'), 'cust_buyer9', "a buyer's own purchased credits")
  })
  withVisitorSession({ visitor: newVisitorId() }, () => assert.equal(publicCustomerFor(ca.customerId), null))
  assert.equal((await req(`/api/credits?customerId=${cb.customerId}`, PUBLIC, { cookie: a })).status, 403, "another browser's ledger: refused")
  // rehearsals: the local ledger still resets locally, never through the tunnel
  assert.equal((await credits.getBalance('local-demo')).balance > 0, true)
  assert.equal((await req('/api/credits/reset', LOCAL, { method: 'POST', body: {} })).status, 200)
  assert.equal((await req('/api/credits/reset', PUBLIC, { method: 'POST', body: {} })).status, 403)
  ok('no free checks: signed-out browsers get 401, no shared balance; balances per browser; buyer binding kept; local reset only locally')
}

console.log(`PASS trainfixes (${n})`)
process.exit(0)
