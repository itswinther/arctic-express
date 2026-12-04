// Findings report 1 fixes (logic lane): streamed capture progress and per-check completion (#14), the analyst's decision
// persisted with the run (#16), the memo length rule (#6), specific source URLs from a snippet (#4), English-first
// before/after and check messages (#18). No live calls: Keenable and Verda are a fake fetch here.
// Run: npx tsx server/logicfixes.test.ts
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// isolate everything this test could write, and point the clients at a fake host, before any module reads env
const tmp = mkdtempSync(join(tmpdir(), 'tervas-logicfixes-'))
process.env.TERVAS_DECISIONS_DIR = join(tmp, 'decisions')
process.env.TERVAS_VERIFICATIONS_DIR = join(tmp, 'verifications')
process.env.KEENABLE_API_BASE = 'https://keenable.fake/v1'
process.env.KEENABLE_API_KEY = 'test'
process.env.VERDA_INFERENCE_BASE = 'https://verda.fake/v1'
process.env.VERDA_INFERENCE_API_KEY = 'test'

const { recordDecision, loadDecision } = await import('./decisions.ts')
const { businessLabel, glossFlags, memoPrompt, sentenceCase, specificSourceUrl, verify } = await import('./pipeline.ts')
const { tunnelBlocked } = await import('./monitors.ts')
type Flag = import('../shared/contract.ts').Flag
type Verification = import('../shared/contract.ts').Verification
type AgentEvent = import('../shared/contract.ts').AgentEvent

let n = 0
const ok = (m: string) => (n++, console.log(`ok    ${m}`))

// ---- #16 decision persisted ----
{
  const id = 'v_shumbazs.com_202612031019'
  assert.equal(loadDecision(id), null)
  const bad = recordDecision('../../etc/passwd', { decision: 'approve' }, { exists: true, frozen: false, publicRequest: false })
  assert.deepEqual(bad, { ok: false, status: 400, error: 'not a valid verification id' })
  const unknown = recordDecision('v_nope.example_202612031019', { decision: 'approve' }, { exists: false, frozen: false, publicRequest: false })
  assert.equal(!unknown.ok && unknown.status, 404)
  const kind = recordDecision(id, { decision: 'fraud' }, { exists: true, frozen: true, publicRequest: false })
  assert.equal(!kind.ok && kind.status, 400)
  const note = recordDecision(id, { decision: 'reject', note: 5 }, { exists: true, frozen: true, publicRequest: false })
  assert.equal(!note.ok && note.status, 400)
  // public visitor on a frozen case: refused, nothing written
  const pub = recordDecision(id, { decision: 'approve' }, { exists: true, frozen: true, publicRequest: true })
  assert.equal(!pub.ok && pub.status, 403)
  assert.equal(loadDecision(id), null)
  // local: written, then replaced; survives a "reload" (read back from disk)
  const now = new Date('2026-12-03T14:50:00Z')
  const a = recordDecision(id, { decision: 'escalate_edd', note: '  FCA warning,\n ask for licence ' }, { exists: true, frozen: true, publicRequest: false, now })
  assert.ok(a.ok)
  assert.deepEqual(loadDecision(id), { verificationId: id, decision: 'escalate_edd', at: '2026-12-03T14:50:00.000Z', by: 'the analyst', note: 'FCA warning, ask for licence', decider: 'operator' })
  recordDecision(id, { decision: 'request_info' }, { exists: true, frozen: true, publicRequest: false, now })
  const stored = JSON.parse(readFileSync(join(tmp, 'decisions', `${id}.json`), 'utf8'))
  assert.equal(stored.decision, 'request_info')
  assert.equal(stored.note, undefined)
  // a public visitor may decide on a live run of its own (not a frozen case)
  const live = recordDecision('v_example.com_202612031455', { decision: 'approve' }, { exists: true, frozen: false, publicRequest: true })
  assert.ok(live.ok)
  // the tunnel guard lets both routes through to the handler (which applies the frozen-case rule)
  const cf = (k: string) => ({ 'cf-ray': 'x', 'cf-connecting-ip': '203.0.113.9', host: 'tervas.app' })[k]
  assert.equal(tunnelBlocked('GET', `/api/verify/${id}/decision`, cf), false)
  assert.equal(tunnelBlocked('POST', `/api/verify/${id}/decision`, cf), false)
  ok('decision: validated, 404 unknown, 403 public on frozen cases, stored and replaced in data/runtime/decisions')
}

// ---- #6 memo length ----
{
  const v = { id: 'v_x.com_202612031019', domain: 'x.com', layers: [], flags: [], riskBand: 'no_findings', historySource: 'time-machine' } as unknown as Verification
  const sys = memoPrompt(v)[0].content
  assert.ok(sys.includes('at most 4 sentences and 100 words'), 'length rule')
  assert.ok(!sys.includes('4-6 sentences'))
  assert.ok(sys.includes('[register]') && sys.includes('Cite flags by id') && sys.includes('Never approve or reject'))
  ok('memo prompt: at most 4 sentences and 100 words; citation and no-verdict rules kept')
}

// ---- #4 specific source URL (the shumbazs F3 shape) ----
{
  const shumbaz = JSON.parse(readFileSync(join(process.cwd(), 'data', 'cases', 'v_shumbazs.com_202612031019.json'), 'utf8')) as Verification
  const f3 = shumbaz.flags.find((f) => f.id.endsWith(':F3'))!
  assert.equal(f3.sources[0].url, 'https://fca.org.uk/news-warnings-glossary')
  assert.equal(specificSourceUrl(f3.sources[0].url, f3.sources[0].quote!, 'shumbazs.com'), 'https://fca.org.uk/news/warnings/shumbazscom')
  // an already specific page stays; another site's link is never taken; several unrelated links: keep the hit's own
  assert.equal(specificSourceUrl('https://fca.org.uk/news/warnings/shumbazscom', 'see https://fca.org.uk/news/warnings/other', 'shumbazs.com'), 'https://fca.org.uk/news/warnings/shumbazscom')
  assert.equal(specificSourceUrl('https://fca.org.uk/news-warnings-glossary', '[x](https://evil.example/news/warnings/shumbazscom)', 'shumbazs.com'), 'https://fca.org.uk/news-warnings-glossary')
  assert.equal(
    specificSourceUrl('https://fca.org.uk/news-warnings-glossary', '[a](https://fca.org.uk/news/warnings/aaa) [b](https://fca.org.uk/news/warnings/bbb)', 'shumbazs.com'),
    'https://fca.org.uk/news-warnings-glossary',
  )
  assert.equal(specificSourceUrl('https://www.fca.org.uk/news', 'https://fca.org.uk/news/warnings/shumbazs-com.', 'shumbazs.com'), 'https://fca.org.uk/news/warnings/shumbazs-com')
  ok('source url: the warning entry linked in the snippet replaces a generic regulator page (same site only)')
}

// ---- #18 English first ----
{
  assert.equal(sentenceCase('MBA Education'), 'MBA education')
  assert.equal(sentenceCase('Crypto Investment Trading'), 'crypto investment trading')
  assert.equal(sentenceCase('mba education'), 'mba education') // left as written: the prompt now asks for "MBA education"
  assert.equal(sentenceCase('Shopify app development'), 'Shopify app development')
  const zh = '美国西顿西东大学MBA上海教育中心提供国际MBA、在职MBA教育项目。'
  assert.equal(businessLabel({ businessCategory: 'MBA education', businessDescription: zh }), 'MBA education (美国西顿西东大学MBA上海教育中…)')
  assert.equal(businessLabel({ businessCategory: 'domain name marketplace', businessDescription: 'This domain is for sale.' }), 'domain name marketplace')
  const flags: Flag[] = [
    { id: 'a:F0', kind: 'business_change', severity: 'high', at: '2024-11-03', title: 'Business line changed', detail: 'd', before: zh, after: 'this domain name is for sale.', sources: [] },
    { id: 'a:F1', kind: 'name_change', severity: 'medium', at: '2026-06-19', title: 'Company name changed', detail: `The site named the company "美国西顿西东大学MBA上海教育中心" on 2018-06-22 and "Shumba Capital Ltd" on 2026-06-19.`, before: '美国西顿西东大学MBA上海教育中心', after: 'Shumba Capital Ltd', sources: [] },
    { id: 'a:F2', kind: 'name_change', severity: 'medium', at: '2026-06-19', title: 'Company name changed', detail: 'x', before: 'Société Générale', after: 'SG', sources: [] },
  ]
  await glossFlags(flags, {} as any, async () => ({
    items: [
      { index: 0, english: 'MBA education centre in Shanghai of Seton Hall University' },
      { index: 1, english: 'Seton Hall University MBA Shanghai Education Center (美国西顿西东大学MBA上海教育中心)' },
      { index: 2, english: 'Société Générale' },
    ],
  }))
  assert.equal(flags[0].before, 'MBA education centre in Shanghai of Seton Hall University (美国西顿西东大学MBA上海教育中…)')
  assert.equal(flags[0].after, 'This domain name is for sale.')
  assert.equal(flags[1].before, 'Seton Hall University MBA Shanghai Education Center (美国西顿西东大学MBA上海教育中…)')
  assert.ok(flags[1].detail.startsWith('The site named the company "Seton Hall University MBA Shanghai Education Center (美国西顿西东大学MBA上海教育中…)" on'), flags[1].detail)
  assert.equal(flags[2].before, 'Société Générale')
  ok('English first: "English (original…)" in before/after and the quoted detail, capitalised; Latin names as written')
}

// ---- #14 streamed progress and per-check completion: a whole run on a fake Keenable + Verda ----
{
  const domain = 'progress.example'
  const months = ['2018-06-22T03:13:29Z', '2020-05-01T00:00:00Z', '2024-11-03T21:24:31Z', '2026-06-19T07:59:18Z', '2026-09-25T19:18:16Z']
  const content: Record<string, string> = {
    [months[0]]: '美国西顿西东大学MBA上海教育中心提供国际MBA、在职MBA教育项目。地址：上海。联系我们，了解更多课程信息和招生简章。',
    [months[1]]: '美国西顿西东大学MBA上海教育中心提供国际MBA、在职MBA教育项目。地址：上海。联系我们，了解更多课程信息和招生简章。',
    [months[2]]: 'This domain name is for sale via a domain escrow service. Make an offer today and buy it securely.',
    [months[3]]: 'Shumba Example Ltd is an international financial company focused on cryptocurrency investments and trading.',
    [months[4]]: 'Shumba Example Ltd is an international financial company focused on cryptocurrency investments and trading.',
  }
  const factsFor = (text: string) =>
    text.startsWith('美国')
      ? { companyName: '美国西顿西东大学MBA上海教育中心', businessDescription: content[months[0]].slice(0, 30), businessCategory: 'MBA Education', address: '上海, China', country: 'China', teamMembers: [] }
      : text.startsWith('This domain')
        ? { businessDescription: 'This domain name is for sale.', businessCategory: 'domain name marketplace', teamMembers: [] }
        : { companyName: 'Shumba Example Ltd', businessDescription: 'An international financial company focused on cryptocurrency investments and trading.', businessCategory: 'crypto investment trading', teamMembers: [] }
  const json = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { 'content-type': 'application/json' } })
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = String(input)
    const body = init?.body ? JSON.parse(init.body) : {}
    if (url.startsWith('https://keenable.fake/v1/time-machine/versions')) {
      if (body.url === 'https://holvi.com/') return json({ versions: [{ acquired_at: months[0] }] })
      if (body.url === `https://${domain}/` && body.collapse === 'month') return json({ versions: months.map((m) => ({ acquired_at: m })).reverse() })
      return json({ versions: [] })
    }
    if (url.startsWith('https://keenable.fake/v1/time-machine/fetch')) {
      // the oldest capture is the slowest: the others finish first, so progress must climb before layer 0 appears
      await sleep(body.as_of === months[0] ? 300 : 20)
      return json({ results: [{ url: body.urls[0], status: 'ok', acquired_at: body.as_of, title: 'Home', content: content[body.as_of] }] })
    }
    if (url.startsWith('https://keenable.fake/')) return json({ results: [] })
    if (url.startsWith('https://verda.fake/v1/chat/completions')) {
      const sys: string = body.messages[0].content
      const user: string = body.messages[1]?.content ?? ''
      let out: unknown = {}
      if (sys.startsWith('You extract facts')) out = factsFor(Object.values(content).find((t) => user.includes(t.slice(0, 20))) ?? '')
      else if (sys.startsWith('You compare how one website')) {
        const lines = user.split('\n').filter((l) => /^\d+\. /.test(l))
        out = { items: lines.map((l, i) => ({ index: i, businessId: l.includes('MBA') ? 'A' : l.includes('domain') ? 'B' : 'C' })) }
      } else if (sys.startsWith('You gloss')) {
        const lines = user.split('\n').filter((l) => /^\d+\. /.test(l))
        out = { items: lines.map((l, i) => ({ index: i, english: l.includes('MBA') ? 'Seton Hall University MBA centre, Shanghai' : 'Shanghai, China' })) }
      } else if (sys.startsWith('You are a KYB')) return json({ choices: [{ message: { content: 'Memo text [register].' } }], usage: {} })
      return json({ choices: [{ message: { content: JSON.stringify(out) } }], usage: {} })
    }
    return new Response('not here', { status: 404 })
  }) as typeof fetch

  const events: AgentEvent[] = []
  let final: Verification
  try {
    const gen = verify(domain, { id: `v_${domain}_202612031500`, charge: { customerId: 'local-test', charged: 1, balance: 9, message: 'Charged 1 credit (test)' } as any })
    for (;;) {
      const r = await gen.next()
      if (r.done) {
        final = r.value
        break
      }
      events.push(r.value)
    }
  } finally {
    globalThis.fetch = realFetch
  }
  assert.equal(final!.status, 'done', final!.error)
  // a finished run carries its evidence fingerprint (server/audit.ts), over the record as served
  assert.equal(final!.evidenceHash, (await import('./audit.ts')).evidenceHash(final!))
  // seq stays in yield order
  events.forEach((e, i) => assert.equal(e.seq, i))
  // progress climbs one capture at a time, never down, and reaches the total
  const prog = events.filter((e) => e.progress)
  assert.ok(prog.every((e) => e.step === 'extract' && e.progress!.total === months.length))
  for (let i = 1; i < prog.length; i++) assert.ok(prog[i].progress!.done >= prog[i - 1].progress!.done)
  assert.equal(prog[prog.length - 1].progress!.done, months.length)
  const firstLayer = events.findIndex((e) => e.layer)
  assert.ok(events.slice(0, firstLayer).some((e) => e.progress && e.progress.done >= 1), 'progress before the slow oldest capture is read')
  assert.ok(events.filter((e) => e.layer).every((e) => e.progress), 'layer events carry progress')
  // layers still in date order
  const layerDates = events.filter((e) => e.layer).map((e) => e.layer!.capturedAt)
  assert.deepEqual(layerDates, [...layerDates].sort())
  // every check is closed exactly once, in pipeline order, each on an event of its own step
  const done = events.flatMap((e) => (e.checksDone ?? []).map((c) => ({ c, step: e.step, seq: e.seq })))
  assert.deepEqual(done.map((d) => d.c).sort(), ['Address', 'Adverse media', 'Business line', 'Company name', 'Site age', 'Store policies', 'Team page'])
  const at = (c: string) => done.find((d) => d.c === c)!
  assert.ok(at('Site age').seq < at('Business line').seq && at('Business line').seq < at('Store policies').seq && at('Store policies').seq < at('Adverse media').seq)
  assert.equal(at('Adverse media').step, 'adverse_media')
  const lastLayerSeq = events.filter((e) => e.layer).at(-1)!.seq
  assert.ok(at('Site age').seq > lastLayerSeq, 'site age only after every capture is in')
  // the business line flag is English first with the original, and the check message is readable
  const biz = final!.flags.filter((f) => f.kind === 'business_change')
  assert.ok(biz.length >= 2, JSON.stringify(final!.flags.map((f) => f.kind)))
  assert.ok(biz[0].detail.includes('from MBA education (美国西顿西东大学MBA上海教育中…) to domain name marketplace'), biz[0].detail)
  assert.ok(biz[0].before!.startsWith('Seton Hall University MBA centre, Shanghai (美国'), biz[0].before)
  assert.ok(/^[A-Z]/.test(biz[0].after!), biz[0].after)
  ok(`run: ${prog.length} progress events climb to ${months.length}/${months.length} before layers finish; 7 checks closed one by one; English-first flags`)
}

console.log(`PASS logicfixes (${n})`)
