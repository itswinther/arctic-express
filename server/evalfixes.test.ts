// Self-check: npx tsx server/evalfixes.test.ts
// Genuine pipeline bugs found by evaluation run 1 (evidence/eval-202612031002.json); fixtures are real rows from
// evidence/runs/. Each test states the behaviour, not the label: legitimate firms that really moved office still
// get an address change.
import assert from 'node:assert/strict'
import type { SiteFacts } from '../shared/contract.ts'
import { countryKey, parseAddress, sameStreetAddress } from './address.ts'
import { Usage } from './clients/usage.ts'
import { RateLimiter } from './clients/ratelimit.ts'
import { observeRateHeaders, parseResetMs } from './clients/verda.ts'
import { addressChanges, businessGroups, regulatorTitleKind, type GroupAsk } from './pipeline.ts'

type Row = [string, string | null, string | null]
const work = (rows: Row[]) =>
  rows.map(([at, address, country]) => ({ at, layer: { facts: { ...(address ? { address } : {}), ...(country ? { country } : {}) } as SiteFacts } }))
const changes = (rows: Row[]) =>
  addressChanges(work(rows)).map((c) => `${c.countryMoved ? 'country' : 'street'}: ${c.from.at} -> ${c.to.at}`)

// ---------- a) address granularity ----------
// monzo.com, run 1: four "Address changed" flags, none of them a move (coarse wording, then the full address)
const monzo: Row[] = [
  ['2017-10-20', 'East London', 'United Kingdom'],
  ['2018-03-24', 'East London, five minutes walk from Old Street', 'United Kingdom'],
  ['2019-01-18', 'East London, near Moorgate, UK', 'United Kingdom'],
  ['2019-09-15', 'London, UK', 'United Kingdom'],
  ['2025-07-10', 'London, UK', 'United Kingdom'],
  ['2026-05-31', 'London, United Kingdom', 'United Kingdom'],
  ['2026-08-31', 'Home is a 3 minute walk from Liverpool Street station, but we also have offices in Cardiff and lots of people around the world.', 'United Kingdom'],
  ['2026-11-05', 'Monzo, Broadwalk House, 5 Appold St, London EC2A 2AG', 'United Kingdom'],
]
assert.deepEqual(changes(monzo), [], 'monzo: coarse wording vs a street address is not a change')

// revolut.com, run 1: two real office moves between full street addresses stay changes
const revolut: Row[] = [
  ['2017-11-23', 'Level 39, One Canada Square, E14 5AB London, United Kingdom', 'United Kingdom'],
  ['2024-04-14', '7 Westferry Circus, Canary Wharf, London, England, E14 4HD', 'United Kingdom'],
  ['2025-08-08', '7 Westferry Circus, Canary Wharf, London, England, E14 4HD', 'United Kingdom'],
  ['2026-12-01', '30 South Colonnade, Canary Wharf, London, England, E14 5HX', 'United Kingdom'],
]
assert.deepEqual(changes(revolut), ['street: 2017-11-23 -> 2024-04-14', 'street: 2025-08-08 -> 2026-12-01'], 'revolut: street-level moves kept')

// starlingbank.com: city lists, "UK" vs "United Kingdom"
const starling: Row[] = [
  ['2020-06-04', 'London, United Kingdom', 'United Kingdom'],
  ['2021-04-15', 'London, UK', 'United Kingdom'],
  ['2023-09-29', 'London, Cardiff and Southampton', 'United Kingdom'],
  ['2026-11-30', 'London, Cardiff, Southampton and Manchester, United Kingdom', 'United Kingdom'],
]
assert.deepEqual(changes(starling), [], 'starling: no street-level address, same country')

// modulrfinance.com, run 1: "Address moved country" (high) because facts.country read "UK" then "United Kingdom"
const modulr: Row[] = [
  ['2018-06-21', 'London and Edinburgh, United Kingdom', 'United Kingdom'],
  ['2020-06-05', 'One Hammersmith Broadway, London, W6 9DL, UK', 'UK'],
  ['2026-06-19', 'Scale Space, 58 Wood Lane, London, W12 7RZ', 'United Kingdom'],
]
assert.deepEqual(changes(modulr), ['street: 2020-06-05 -> 2026-06-19'], 'modulr: UK = United Kingdom; the real move stays medium')

// zopa.com and treezor.com: coarse -> street, same country
assert.deepEqual(changes([['2016-02-06', 'London Office, UK', 'United Kingdom'], ['2018-03-19', 'Zopa Ltd. 1st Floor, Cottons Centre, Tooley Street, London, SE1 2QG', 'United Kingdom']]), [])
assert.deepEqual(changes([['2017-02-22', 'France', 'France'], ['2018-01-18', '150 Rue Gallieni 92100 Boulogne-Billancourt', 'France']]), [])

// a country change is still caught at any granularity (aixinvestment.com: Dubai -> Zürich -> Dubai; captalassets.com)
const aix: Row[] = [
  ['2021-03-07', 'Dubai, United Arab Emirates', 'United Arab Emirates'],
  ['2022-12-01', 'Dubai', 'United Arab Emirates'],
  ['2025-04-19', 'Brandschenkestrasse 43 1st Floor, Switzerland 8002, Zürich; Bahnhofstrasse 26 4th & 5th Floor, Switzerland 8001, Zürich', 'Switzerland'],
  ['2026-01-14', 'Brandschenkestrasse 43 1st Floor, 8002 Zürich, Switzerland; Bahnhofstrasse 26 4th & 5th Floor, 8001 Zürich, Switzerland', 'Switzerland'],
  ['2026-08-30', 'Downtown, Dubai, Burj Khalifa 144th, 145th & 146th Floor, United Arab Emirates', 'United Arab Emirates'],
]
assert.deepEqual(changes(aix), ['country: 2022-12-01 -> 2025-04-19', 'country: 2026-01-14 -> 2026-08-30'], 'aix: country moves kept')
assert.deepEqual(changes([['2026-11-27', 'United Kingdom', 'United Kingdom'], ['2026-12-03', 'United States', 'United States']]), ['country: 2026-11-27 -> 2026-12-03'])
// a garbage country value ("130+") is not a country
assert.deepEqual(changes([['2026-10-24', 'England, United Kingdom', 'United Kingdom'], ['2026-12-03', 'capitalfundstd.com', '130+']]), [])

// normalisation: case, punctuation, St/Street, postcode spacing; a PO box is not a street address
const same = (a: string, b: string) => sameStreetAddress(parseAddress(a), parseAddress(b))
assert.ok(same('5 Appold St, London EC2A 2AG', 'Broadwalk House, 5 APPOLD STREET, LONDON, EC2A2AG'))
assert.ok(same('4th Floor, 164 Bishopsgate, London EC2M 4LX', '164 Bishopsgate London EC2M4LX, United Kingdom'))
assert.ok(!same('First Floor, Eldon House, 2-3 Eldon Street, London EC2M 7LS', '4th Floor, 164 Bishopsgate, London EC2M 4LX'))
assert.ok(!same('133 Houndsditch, London, EC3A 7BX', 'ClearBank, 4th Floor, Prologue Works, 25 Marsh St, Bristol BS1 4AX'))
assert.ok(!parseAddress('PO Box 10095, 1001 EB Amsterdam, The Netherlands').streetLevel)
assert.ok(parseAddress('Rokin 49, 1012 KK Amsterdam, The Netherlands').streetLevel)
assert.ok(!parseAddress('Dubai').streetLevel && !parseAddress('London, UK').streetLevel)
assert.equal(countryKey('UK'), countryKey('United Kingdom'))
assert.equal(countryKey('England'), 'GB')
assert.equal(countryKey('The Netherlands'), countryKey('NL'))
console.log('ok  a) address: coarse vs street is no change; street moves and country moves kept; UK = United Kingdom; PO box not street-level')

// ---------- b) business grouping is deterministic ----------
// interactivecrypto.com captures (run 1); the frozen case had a business change, the evaluation run did not.
const ic: [string, string][] = [
  ['crypto prices charts data', 'Prices in reel time, Charts, Historical data'],
  ['crypto price data', 'Cryptocurrency prices in real time, charts, historical data, news and brokers.'],
  ['crypto information site', 'A site dedicated to Bitcoin and other virtual currencies, offering explanations, studies, detailed guides'],
  ['crypto news and education', 'A site dedicated to Bitcoin and other virtual currencies, offering explanations, studies, detailed guides'],
]
const icWork = ic.map(([businessCategory, businessDescription]) => ({ layer: { facts: { businessCategory, businessDescription } as SiteFacts } }))
let calls = 0
const temps: number[] = []
// a model that answers differently every time it is asked (what run 1 saw)
const flaky: GroupAsk = async (_m, o) => {
  temps.push(o.temperature)
  calls++
  return { items: ic.map((_, i) => ({ index: i, businessId: calls % 2 && i >= 2 ? 'B' : 'A' })) }
}
const noop = () => {}
const g1 = await businessGroups(icWork, new Usage(), noop, flaky)
const g2 = await businessGroups(icWork, new Usage(), noop, flaky)
const icCopy = icWork.map((w) => ({ layer: { facts: { ...w.layer.facts } } }))
const g3 = await businessGroups(icCopy, new Usage(), noop, flaky)
assert.equal(calls, 1, 'the same captures are grouped once per process')
assert.deepEqual(temps, [0], 'grouping asked at temperature 0')
const ids = (m: Map<unknown, string>, ws: unknown[]) => ws.map((w) => m.get(w))
assert.deepEqual(ids(g2, icWork), ids(g1, icWork))
assert.deepEqual(ids(g3, icCopy), ids(g1, icWork))
console.log(`ok  b) business groups: same captures -> same grouping (${ids(g1, icWork).join('')}), 1 model call, temperature 0`)

// ---------- c) fines vs warnings ----------
const monzoFine = {
  url: 'https://fca.org.uk/news/press-releases/fca-fines-monzo-21m-failings-financial-crime-controls',
  text: 'FCA fines Monzo £21m for failings in financial crime controls. Monzo failed to design, implement and maintain adequate customer onboarding',
}
const starlingFine = {
  url: 'https://fca.org.uk/publication/final-notices/starling-bank-limited-2024.pdf',
  text: 'the Authority hereby imposes on Starling Bank Limited (“Starling”) a financial penalty of £28,959,426',
}
const fcaWarning = {
  url: 'https://www.fca.org.uk/news/warnings/shumbazs',
  text: 'Shumbazs: This firm is not authorised by us and is targeting people in the UK. You will not be able to complain to the Financial Ombudsman Service.',
}
assert.equal(regulatorTitleKind('regulator_warning', monzoFine.url, monzoFine.text), 'regulator_action')
assert.equal(regulatorTitleKind('regulator_warning', starlingFine.url, starlingFine.text), 'regulator_action')
assert.equal(regulatorTitleKind('regulator_warning', fcaWarning.url, fcaWarning.text), 'regulator_warning')
assert.equal(regulatorTitleKind('regulator_warning', 'https://www.fca.org.uk/news/warnings/x', 'Clone firm warning; such firms may be fined'), 'regulator_warning', 'a warning-list URL stays a warning')
assert.equal(regulatorTitleKind('reported_warning', 'https://news.example/monzo-fined', 'Monzo fined £21m by the FCA'), 'reported_action')
assert.equal(regulatorTitleKind('reported_warning', 'https://news.example/x', 'FCA warns about unauthorised firm X'), 'reported_warning')
assert.equal(regulatorTitleKind('negative_press', monzoFine.url, monzoFine.text), 'negative_press', 'other kinds untouched')
console.log('ok  c) FCA fines / final notices -> "Regulator action"; warning-list entries stay "Regulator warning"')

// ---------- d) Verda rate-limit headers ----------
assert.equal(parseResetMs('27s'), 27_000)
assert.equal(parseResetMs('1m30s'), 90_000)
assert.equal(parseResetMs('500ms'), 500)
assert.equal(parseResetMs('2'), 2000)
assert.equal(parseResetMs(null), undefined)
{
  const l = new RateLimiter('t', 100, 30_000, Date.now, 0)
  const hdr = (rem: string, reset: string) => new Headers({ 'x-ratelimit-remaining-requests': rem, 'x-ratelimit-reset-requests': reset })
  observeRateHeaders(hdr('50', '20s'), l, Date.now())
  let started = false
  void l.acquire().then(() => (started = true))
  await new Promise((r) => setTimeout(r, 5))
  assert.ok(started, 'plenty left: no pause')
  observeRateHeaders(hdr('3', '1s'), l, Date.now())
  let second = false
  const t0 = Date.now()
  await l.acquire().then(() => (second = true))
  assert.ok(second && Date.now() - t0 >= 900, `nearly spent: waits for the reset (${Date.now() - t0} ms)`)
}
console.log('ok  d) Verda limiter: reset headers parsed; pauses until reset when < 8 requests remain')

console.log('PASS evalfixes')
