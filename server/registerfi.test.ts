// Self-check: npx tsx server/registerfi.test.ts
// FIN-FSA (Finland) as the second regulator: warning list + supervised-entities register, read from saved fixtures
// (server/fixtures/finfsa-*.json, trimmed real FIN-FSA replies of 2026-12-04). No network.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  FIN_FSA,
  FIN_FSA_STALE_MS,
  FIN_FSA_TTL_MS,
  domainsIn,
  finFsaRegister,
  finFsaWarningCheck,
  findEntities,
  findWarnings,
  finnishSignals,
  forgetFinFsa,
  loadFinFsa,
  parseEntities,
  parseGroups,
  parseWarnings,
  sameFirmName,
  validBusinessId,
  type FiDeps,
  type FinFsaLists,
} from './register-fi.ts'
import { forgetRegisterReadings, runRegisterStep, type Deps } from './register.ts'

const fx = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', f), 'utf8'))
const WARN = fx('finfsa-warnings.json')
const ENT = fx('finfsa-entities.json')
const GROUPS = fx('finfsa-groups.json')
const NO_VERDICT = /\b(fraud\w*|scam\w*)\b/i

let n = 0
const test = async (name: string, fn: () => void | Promise<void>) => {
  await fn()
  n++
  console.log(`ok  ${name}`)
}

const T0 = new Date('2026-12-04T09:00:00Z')
const dirs: string[] = []
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'finfsa-'))
  dirs.push(d)
  return d
}
/** Fake FIN-FSA: serves the fixtures, counts calls; `fail` makes every call reject (the site is down). */
function fakeDeps(o: { dir?: string; now?: Date; fail?: boolean } = {}): FiDeps & { calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    cacheDir: o.dir ?? tmp(),
    now: () => o.now ?? T0,
    fetchJson: async (url, init) => {
      calls.push(url)
      if (o.fail) throw new Error('FIN-FSA /api answered HTTP 503')
      if (url === FIN_FSA.warningsApi) return /start=0&/.test(init?.body ?? '') ? WARN : { ...WARN, data: [] }
      if (url === FIN_FSA.entitiesApi) return ENT
      if (url === FIN_FSA.groupsApi) return GROUPS
      throw new Error(`unexpected ${url}`)
    },
  }
}
const lists = async (o: Parameters<typeof fakeDeps>[0] = {}): Promise<FinFsaLists> => {
  forgetFinFsa()
  return loadFinFsa(fakeDeps(o))
}

await test('parse: warning names, websites, dates; FIN-FSA descriptions that say "fraud" are not kept', () => {
  const w = parseWarnings(WARN)
  assert.equal(w.length, 7)
  const k = w.find((x) => x.name === 'Kaiveluno')!
  assert.deepEqual(k.domains, ['kaiveluno.com'])
  assert.equal(k.date, '2026-11-16')
  assert.equal(k.description, undefined, 'the "is a fraud" sentence is not quoted')
  assert.deepEqual(w.find((x) => /finoviaservices/.test(x.domains.join()))!.domains, ['finoviaservices.com'])
  assert.equal(w.find((x) => x.name === 'Goldman Capital Partners LLC')!.domains.length, 0)
  assert.ok(w.find((x) => x.name === 'Tag Markets')!.description?.includes('without appropriate authorisation'))
  assert.deepEqual(domainsIn('X-Avalon Ltd. (https://x-avalon.com/)'), ['x-avalon.com'])
  const e = parseEntities(ENT, parseGroups(GROUPS))
  const holvi = e.find((x) => x.businessId === '2193756-4')!
  assert.deepEqual(holvi.domains, ['holvi.com'])
  assert.deepEqual(holvi.groups, ['Payment institution'], 'English group name from the hierarchy')
  assert.equal(e.find((x) => x.name === '4works Oy')!.removed, true)
  assert.throws(() => parseWarnings({ error: 'x' }))
  assert.throws(() => parseEntities({}))
})

await test('warned firm matches: on the warning list by domain -> high flag naming source and date, never "fraud"', async () => {
  const l = await lists()
  const out = finFsaWarningCheck({ domain: 'www.kaiveluno.com', name: 'Kaiveluno', facts: {}, texts: [] }, l)
  assert.equal(out.drafts.length, 1)
  const f = out.drafts[0]
  assert.equal(f.kind, 'adverse_media')
  assert.equal(f.severity, 'high')
  assert.equal(f.title, 'Regulator warning (finanssivalvonta.fi)')
  assert.match(f.detail, /^On the FIN-FSA warning list since 2026-11-16 \(unauthorised provision of services\), naming www\.kaiveluno\.com\.$/)
  assert.equal(f.sources[0].url, FIN_FSA.warningsPage)
  assert.equal(f.sources[0].publishedAt, '2026-11-16T00:00:00Z')
  assert.equal(f.sources[0].capturedAt, T0.toISOString(), 'the date the list was read')
  assert.doesNotMatch(`${f.title} ${f.detail} ${f.sources[0].quote} ${out.event}`, NO_VERDICT)
  assert.equal(out.gap, undefined)
  // a subdomain of the warned site is the same site; a look-alike domain is not
  assert.equal(finFsaWarningCheck({ domain: 'app.clsmanagement.com', facts: {}, texts: [] }, l).drafts[0]?.severity, 'high')
  assert.equal(finFsaWarningCheck({ domain: 'evil-kaiveluno.com', facts: {}, texts: [] }, l).drafts.length, 0)
})

await test('warned firm by name: an entry with no website -> high; an entry listing another website -> medium with a caveat', async () => {
  const l = await lists()
  const tag = finFsaWarningCheck({ domain: 'tagmarkets.example', name: 'Tag Markets Ltd', facts: {}, texts: [] }, l).drafts[0]
  assert.equal(tag.severity, 'high')
  assert.match(tag.detail, /since 2026-10-05 .*naming a firm named Tag Markets\. The entry names no website/)
  assert.match(tag.sources[0].quote ?? '', /without appropriate authorisation/)
  const cls = finFsaWarningCheck({ domain: 'cls-group.example', name: 'CL Strategic Management', facts: {}, texts: [] }, l).drafts[0]
  assert.equal(cls.severity, 'medium')
  assert.match(cls.detail, /lists clsmanagement\.com, not cls-group\.example: a person confirms/)
  // already flagged by the adverse-media search on finanssivalvonta.fi: no second flag
  assert.equal(finFsaWarningCheck({ domain: 'kaiveluno.com', facts: {}, texts: [], already: true }, l).drafts.length, 0)
})

await test('unrelated names do not match: common words, partial names, legal suffixes only', async () => {
  const l = await lists()
  assert.equal(sameFirmName('Capital Markets Oy', 'Capital Markets Ltd'), false, 'generic words only')
  assert.equal(sameFirmName('Tag Markets Oy', 'Tag Markets'), true)
  assert.equal(sameFirmName('Goldman Sachs', 'Goldman Capital Partners LLC'), false)
  assert.equal(sameFirmName('Oy', 'Ltd'), false)
  const w = parseWarnings(WARN)
  assert.deepEqual(findWarnings(w, 'holvi.com', ['Holvi Payment Services Oy', 'Holvi']), [])
  assert.deepEqual(findWarnings(w, 'goldmansachs.com', ['Goldman Sachs']), [])
  assert.deepEqual(findWarnings(w, 'bloom.example', ['Bloom']), [], 'BloomQuix is not Bloom')
  assert.deepEqual(findWarnings([{ name: 'x', domains: ['someone.blogspot.com'], date: '2026-06-22', type: 't' }], 'blogspot.com'), [], 'a warned blog is not its platform')
  assert.deepEqual(parseWarnings({ data: [{ companyName: 'https://aiprimetrader.fi/plans', warningDate: '2026-08-28T00:00:00' }] })[0].name, 'aiprimetrader.fi', 'a URL-only entry is named by its website')
  const out = finFsaWarningCheck({ domain: 'holvi.com', name: 'Holvi', facts: {}, texts: [] }, l)
  assert.equal(out.drafts.length, 0)
  assert.match(out.event, /^Not on the FIN-FSA warning list \(7 entries, read 2026-12-04\); the list is not exhaustive$/)
})

await test('licensed firm reads authorised: holvi.com on the supervised-entities list (by website), business ID as reference', async () => {
  const l = await lists()
  const r = finFsaRegister({ domain: 'holvi.com', names: ['Holvi'], businessIds: [] }, l, T0.toISOString())
  assert.equal(r.check?.status, 'authorised')
  assert.equal(r.check?.jurisdiction, 'FI')
  assert.equal(r.check?.referenceNumber, '2193756-4')
  assert.equal(r.check?.entityName, 'Holvi Payment Services Oy')
  assert.equal(r.check?.sources[0].url, FIN_FSA.entitiesPage)
  assert.match(r.check!.summary, /Holvi Payment Services Oy is on FIN-FSA's list of supervised entities \(Payment institution; business ID 2193756-4\), matched by website, read 2026-12-04\./)
  // by business ID shown on the site, when the register lists no website
  const e = parseEntities(ENT)
  assert.equal(findEntities(e, 'other.example', [], ['2193756-4'])[0]?.by, 'business_id')
  // a removed entity is never "authorised"; a same-name entity at another website is a lead, not an authorisation
  const removed = finFsaRegister({ domain: '4works.example', names: ['4works Oy'], businessIds: [] }, l, T0.toISOString())
  assert.equal(removed.check, undefined)
  assert.match(removed.missNote ?? '', /removed from the register/)
  const clone = finFsaRegister({ domain: 'holvi-invest.example', names: ['Holvi Payment Services Oy'], businessIds: [] }, l, T0.toISOString())
  assert.equal(clone.check, undefined)
  assert.match(clone.missNote ?? '', /does not list holvi-invest\.example: a person confirms/)
  // and the name-only warning on a supervised firm's own site reads as a possible clone, medium
  const onSupervised = finFsaWarningCheck({ domain: 'holvi.com', name: 'Tag Markets', facts: {}, texts: [] }, l).drafts[0]
  assert.equal(onSupervised.severity, 'medium')
  assert.match(onSupervised.detail, /on FIN-FSA's list of supervised entities, so the warning may concern a clone/)
})

// ---- the register step end to end (Verda + Keenable mocked, FIN-FSA from fixtures) ----
const stepDeps = (jurisdiction: string, fi: () => Promise<FinFsaLists>, calls: string[] = []): Deps => ({
  ask: async (m) => (/which financial regulator/.test(m[0].content) ? { jurisdiction, regulated: 'yes', activity: 'payments' } : { items: [] }),
  search: async (p) => (calls.push(`search ${p.site}`), []),
  fetchPages: async (u) => (calls.push('fetch'), u.map((url) => ({ url, content: '' }))),
  now: () => T0,
  finFsa: async () => (calls.push('finfsa'), fi()),
})

await test('step: Holvi (FI) -> authorised from FIN-FSA data, no Keenable call', async () => {
  forgetRegisterReadings()
  const calls: string[] = []
  const out = await runRegisterStep({ domain: 'holvi.com', facts: { companyName: 'Holvi', businessCategory: 'business banking', country: 'Finland' }, texts: [] }, stepDeps('FI', () => lists(), calls))
  assert.equal(out.check.status, 'authorised')
  assert.equal(out.check.referenceNumber, '2193756-4')
  assert.equal(out.incomplete, undefined)
  assert.deepEqual(calls, ['finfsa'])
  assert.match(out.event, /Looked up Holvi on FIN-FSA's list of supervised entities: listed \(business ID 2193756-4\)/)
})

await test('step: no country on the site, but a .fi domain and a business ID -> FIN-FSA is chosen, and says why', async () => {
  forgetRegisterReadings()
  const out = await runRegisterStep({ domain: 'kaiveluno.fi', facts: { companyName: 'Kaiveluno' }, texts: ['Kaiveluno Oy, Y-tunnus: 2955197-3'] }, stepDeps('unknown', () => lists()))
  assert.equal(out.check.jurisdiction, 'FI')
  assert.equal(out.check.status, 'warning', 'the warning list names a firm called Kaiveluno')
  assert.match(out.event, /^the site names no country, but shows \.fi domain, Finnish business ID 2955197-3; looked up Kaiveluno on FIN-FSA's lists/)
  assert.match(out.check.summary, /FIN-FSA's warning list names a firm called Kaiveluno since 2026-11-16 \(website kaiveluno\.com\)/)
  assert.doesNotMatch(out.check.summary, NO_VERDICT)
})

await test('step: FIN-FSA unreachable, no cache -> incomplete (never "not on the list"); the Keenable lookup still runs', async () => {
  forgetRegisterReadings()
  const calls: string[] = []
  const out = await runRegisterStep({ domain: 'holvi.com', facts: { companyName: 'Holvi', country: 'Finland' }, texts: [] }, stepDeps('FI', () => lists({ fail: true }), calls))
  assert.equal(out.check.status, 'not_found')
  assert.match(out.incomplete ?? '', /FIN-FSA supervised-entities list could not be read \(FIN-FSA \/api answered HTTP 503\)/)
  assert.ok(calls.some((c) => c.startsWith('search finanssivalvonta.fi')), 'Keenable search of the FIN-FSA site + EBA still ran')
  // the warning check: a gap, counted against the band only when the site points to Finland
  const l = await lists({ fail: true })
  assert.equal(l.warnings.ok, false)
  const fi = finFsaWarningCheck({ domain: 'holvi.fi', facts: {}, texts: [] }, l)
  assert.deepEqual(fi.drafts, [])
  assert.equal(fi.gap?.step, 'adverse_media')
  assert.deepEqual(fi.gap?.checks, ['Adverse media'])
  assert.equal(finFsaWarningCheck({ domain: 'revolut.com', facts: {}, texts: [] }, l).gap?.step, 'register', 'a UK firm: informational gap')
})

await test('step: a FIN-FSA warning naming the website outranks "needs no licence" and "no firm name read" (smoke 2026-12-04)', async () => {
  forgetRegisterReadings()
  const noLicence = await runRegisterStep({ domain: 'kaiveluno.com', facts: { companyName: 'Kaiveluno', businessCategory: 'information search software' }, texts: [] }, {
    ...stepDeps('FI', () => lists()),
    ask: async () => ({ jurisdiction: 'FI', regulated: 'no', activity: 'information search software' }),
  })
  assert.equal(noLicence.check.status, 'warning')
  assert.match(noLicence.check.summary, /FIN-FSA's warning list names kaiveluno\.com since 2026-11-16, read 2026-12-04/)
  forgetRegisterReadings()
  let asked = 0
  const noFacts = await runRegisterStep({ domain: 'helsinki.finoviaservices.com', facts: {}, texts: [] }, { ...stepDeps('FI', () => lists()), ask: async () => (asked++, {}) })
  assert.equal(noFacts.check.status, 'warning')
  assert.equal(asked, 0, 'no model call needed')
  // a same-name warning without the website does not override "needs no licence"
  forgetRegisterReadings()
  const nameOnly = await runRegisterStep({ domain: 'tag-markets-furniture.example', facts: { companyName: 'Tag Markets', businessCategory: 'furniture' }, texts: [] }, {
    ...stepDeps('FI', () => lists()),
    ask: async () => ({ jurisdiction: 'FI', regulated: 'no', activity: 'furniture retail' }),
  })
  assert.equal(nameOnly.check.status, 'not_applicable')
})

await test('step: FCA path unchanged: a GB firm never reads FIN-FSA', async () => {
  forgetRegisterReadings()
  const calls: string[] = []
  const out = await runRegisterStep({ domain: 'shumbazs.com', facts: { companyName: 'Shumba Capital Ltd', businessCategory: 'crypto' }, texts: [] }, stepDeps('GB', () => lists(), calls))
  assert.equal(out.check.register, 'UK FCA Financial Services Register')
  assert.ok(!calls.includes('finfsa'))
  assert.ok(calls.some((c) => c === 'search register.fca.org.uk'))
})

await test('cache: fresh copy within the TTL (no fetch), stale copy after a failed refresh (dated), too old -> failed', async () => {
  const dir = tmp()
  forgetFinFsa()
  const a = fakeDeps({ dir })
  const first = await loadFinFsa(a)
  assert.ok(first.warnings.ok && first.entities.ok)
  assert.equal(a.calls.length, 3, 'one warnings page (7 of 7), groups, entities')
  forgetFinFsa()
  const b = fakeDeps({ dir, now: new Date(T0.getTime() + FIN_FSA_TTL_MS - 1000), fail: true })
  const second = await loadFinFsa(b)
  assert.equal(b.calls.length, 0, 'within the TTL nothing is fetched')
  assert.ok(second.warnings.ok && !second.warnings.list.stale)
  forgetFinFsa()
  const c = fakeDeps({ dir, now: new Date(T0.getTime() + FIN_FSA_TTL_MS + 1000), fail: true })
  const third = await loadFinFsa(c)
  assert.ok(third.warnings.ok && third.warnings.list.stale, 'refresh failed: the cached copy is used and marked stale')
  assert.equal(third.warnings.ok && third.warnings.list.fetchedAt, T0.toISOString())
  assert.match(finFsaWarningCheck({ domain: 'x.example', facts: {}, texts: [] }, third).event, /read 2026-12-04; today's refresh failed/)
  forgetFinFsa()
  const old = await loadFinFsa(fakeDeps({ dir, now: new Date(T0.getTime() + FIN_FSA_STALE_MS + 1000), fail: true }))
  assert.equal(old.warnings.ok, false)
  // a short read (fewer entries than FIN-FSA says it has) is a failure, not a list
  const shortDir = tmp()
  forgetFinFsa()
  const short = await loadFinFsa({ ...fakeDeps({ dir: shortDir }), fetchJson: async (url) => (url === FIN_FSA.warningsApi ? { ...WARN, recordsTotal: 275 } : url === FIN_FSA.entitiesApi ? ENT : GROUPS) })
  assert.equal(short.warnings.ok, false)
  assert.match(!short.warnings.ok ? short.warnings.error : '', /read 7 of 275/)
  // a corrupt cache file is ignored, not trusted
  writeFileSync(join(shortDir, 'entities.json'), '{not json')
  forgetFinFsa()
  assert.ok((await loadFinFsa(fakeDeps({ dir: shortDir }))).entities.ok)
})

await test('Finnish signals: .fi, address, valid business ID only, Finnish text; an English UK site has none', () => {
  assert.equal(validBusinessId('2193756-4'), true)
  assert.equal(validBusinessId('2193756-5'), false)
  const s = finnishSignals('example.com', { address: 'Hämeentie 11, 00530 Helsinki, Finland' }, ['Y-tunnus 2193756-4. Ota yhteyttä asiakaspalvelu ja tietosuoja sekä evästeet.'])
  assert.deepEqual(s.businessIds, ['2193756-4'])
  assert.ok(s.reasons.includes('Finnish address') && s.reasons.includes('Finnish-language site'))
  assert.deepEqual(finnishSignals('example.com', {}, ['Business ID: 1234567-8']).businessIds, [], 'a wrong check digit is not an ID')
  assert.equal(finnishSignals('revolut.com', { country: 'United Kingdom' }, ['Revolut Ltd is authorised by the FCA. Open an account and send money.']).finnish, false)
  assert.equal(finnishSignals('holvi.fi', {}, []).finnish, true)
})

for (const d of dirs) rmSync(d, { recursive: true, force: true })
console.log(`PASS register FIN-FSA (${n} tests)`)
