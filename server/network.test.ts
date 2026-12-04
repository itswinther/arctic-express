// Self-check: npx tsx server/network.test.ts   (no network calls; the embedding backend is not exercised)
// Extraction and normalisation of each fingerprint type, validation (wallet checksums, IBAN mod-97), linking across
// domains (not within one), the common-value cap, the MinHash threshold, forest root ids, and the live flag.
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  _clearNetworkCache,
  TEMPLATE_JACCARD,
  extractFingerprints,
  fpHash,
  ibanValid,
  jaccard,
  linkCorpus,
  loadNetwork,
  minhash,
  normalizeEmail,
  normalizePhone,
  sharedIdsFor,
  sharedOperatorFlags,
  summarize,
  walletValid,
  type CorpusDomain,
  type NetworkFile,
} from './network.ts'

let failed = 0
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn()
    console.log(`ok   ${name}`)
  } catch (e) {
    failed++
    console.log(`FAIL ${name}\n     ${(e as Error).message.split('\n').join('\n     ')}`)
  }
}
const of = (text: string, own = 'own.com', type?: string) => extractFingerprints(text, own).filter((f) => !type || f.type === type).map((f) => f.value)

await test('emails: lower-cased; role addresses of the site itself, free-mail, platforms and image names dropped', () => {
  assert.equal(normalizeEmail('John.Smith@Partner-Firm.co.uk', 'own.com'), 'john.smith@partner-firm.co.uk')
  assert.equal(normalizeEmail('info@own.com', 'own.com'), null)
  assert.equal(normalizeEmail('support@www.own.com', 'www.own.com'), null)
  assert.equal(normalizeEmail('anna@own.com', 'own.com'), 'anna@own.com')
  assert.equal(normalizeEmail('info@other.com', 'own.com'), 'info@other.com')
  assert.equal(normalizeEmail('someone@gmail.com', 'own.com'), null)
  assert.equal(normalizeEmail('logo@2x.png', 'own.com'), null)
  assert.deepEqual(of('Write to Desk@Ops-Center.io or info@own.com', 'own.com', 'email'), ['desk@ops-center.io'])
})

await test('phones: international only, digits normalised, (0) trunk prefix and fake numbers dropped', () => {
  assert.equal(normalizePhone('+44 (0)20 7123 4567'), '+442071234567')
  assert.equal(normalizePhone('+44 20 7123 4567'), '+442071234567')
  assert.equal(normalizePhone('0044 20 7123 4567'), '+442071234567')
  assert.equal(normalizePhone('020 7123 4567'), null) // no country code: ambiguous across countries
  assert.equal(normalizePhone('+1 234 567 890'), null) // 1234567890
  assert.equal(normalizePhone('+100'), null)
  assert.deepEqual(of('Call +357 22 123 456 or +357-22-123-456 today', 'own.com', 'phone'), ['+35722123456'])
})

await test('wallets: BTC (base58check, bech32), ETH (EIP-55), TRON validated; corrupted ones rejected', () => {
  assert.ok(walletValid('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'))
  assert.ok(!walletValid('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb'))
  assert.ok(walletValid('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy'))
  assert.ok(walletValid('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'))
  assert.ok(!walletValid('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdx'))
  assert.ok(walletValid('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'))
  assert.ok(!walletValid('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD'))
  assert.ok(walletValid('0xde0b295669a9fd93d5f28d9ec85e40f4cb697bae'))
  assert.ok(!walletValid('0x0000000000000000000000000000000000000000'))
  assert.ok(walletValid('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'))
  assert.ok(!walletValid('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6u'))
  assert.deepEqual(of('Deposit to 0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed (ERC20)', 'own.com', 'wallet'), ['0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed'])
})

await test('IBANs: mod-97 and country length; documentation examples dropped', () => {
  assert.ok(ibanValid('GB33 BUKB 2020 1555 5555 55'))
  assert.ok(!ibanValid('GB33 BUKB 2020 1555 5555 56'))
  assert.ok(!ibanValid('GB33BUKB202015555555')) // wrong length for GB
  assert.deepEqual(of('IBAN: GB33 BUKB 2020 1555 5555 55', 'own.com', 'iban'), ['GB33BUKB20201555555555'])
  assert.deepEqual(of('e.g. DE89 3704 0044 0532 0130 00', 'own.com', 'iban'), [])
})

await test('registration numbers, trackers and written-out domains', () => {
  assert.deepEqual(of('Authorised by the FCA, FRN: 123456. Company number 09876543.', 'own.com', 'company_number').sort(), ['FRN:123456', 'REG:09876543'])
  assert.deepEqual(of('Amtsgericht Berlin HRB 54321, Y-tunnus 1234567-8', 'own.com', 'company_number').sort(), ['FI:12345678', 'HRB:54321'])
  assert.deepEqual(of('gtag G-AB12CD34EF and GTM-ABC123 and ca-pub-1234567890123456', 'own.com', 'tracker').sort(), ['G-AB12CD34EF', 'GTM-ABC123', 'ca-pub-1234567890123456'])
  const domains = of('Visit https://www.Partner-Broker.com/login, docs at app.own.com, facebook.com/x, e.g. Node.js and logo.png; mail a@mailhost.net', 'own.com', 'external_domain')
  assert.deepEqual(domains, ['partner-broker.com'])
})

const doc = (domain: string, group: CorpusDomain['group'], texts: [string, string][]): CorpusDomain => ({
  domain,
  group,
  captures: texts.map(([at, content]) => ({ capturedAt: at, pages: [{ url: `https://${domain}/`, content }] })),
})

await test('linking: a value on two different domains is a link with both sides dated; one domain alone is not', () => {
  const corpus = [
    doc('alpha.com', 'warned', [['2021-01-01T00:00:00Z', 'Call +357 22 123 456'], ['2022-01-01T00:00:00Z', 'Call +357 22 123 456. FRN 765432']]),
    doc('beta.com', 'warned', [['2023-05-01T00:00:00Z', 'Phone +357-22-123-456']]),
    doc('www.alpha.com', 'warned', [['2021-01-01T00:00:00Z', 'FRN 765432']]), // same registrable domain as alpha.com
    doc('gamma.com', 'legit', [['2020-01-01T00:00:00Z', 'Phone +44 20 7946 0958']]),
  ]
  const { links } = linkCorpus(corpus)
  assert.equal(links.length, 1, JSON.stringify(links))
  const l = links[0]
  assert.equal(l.type, 'phone')
  assert.equal(l.value, undefined) // phones are hashed only
  assert.equal(l.valueHash, fpHash('phone', '+35722123456'))
  assert.deepEqual([l.a.domain, l.b.domain], ['alpha.com', 'beta.com'])
  assert.deepEqual(l.a.capturedAt, ['2021-01-01T00:00:00Z', '2022-01-01T00:00:00Z'])
  assert.deepEqual(l.b.sources, ['https://beta.com/'])
  assert.deepEqual(summarize(links).withinWarned, 1)
})

await test('a value on more than 5 domains is common (platform/builder), not a link', () => {
  const corpus = ['a', 'b', 'c', 'd', 'e', 'f'].map((x) => doc(`${x}site.com`, 'legit', [['2020-01-01T00:00:00Z', 'Built by help@sitebuilder-agency.com']]))
  const r = linkCorpus(corpus)
  assert.equal(r.links.length, 0)
  assert.equal(r.common.length, 1)
  assert.equal(r.common[0].domains, 6)
  assert.equal(r.common[0].value, undefined)
  assert.equal(linkCorpus(corpus.slice(0, 5)).links.length, 10) // 5 domains: C(5,2) pairs
})

const words = (seed: number, n: number) => {
  let x = seed
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) % 2147483648
    out.push(`w${String.fromCharCode(97 + (x % 26))}${String.fromCharCode(97 + ((x >> 5) % 26))}${String.fromCharCode(97 + ((x >> 10) % 26))}`.replace(/\d/g, ''))
  }
  return out
}

await test('MinHash: clones pass the threshold, edited copies degrade, unrelated text and short pages never link', () => {
  const base = words(1, 400)
  const clone = [...base]
  for (let i = 0; i < 400; i += 40) clone[i] = 'brandname' // a brand swapped in 10 places
  const other = words(2, 400)
  const a = minhash(base.join(' '))!
  const b = minhash(clone.join(' '))!
  const c = minhash(other.join(' '))!
  assert.ok(jaccard(a, b) >= TEMPLATE_JACCARD, `clone ${jaccard(a, b)}`)
  assert.ok(jaccard(a, c) < 0.1, `unrelated ${jaccard(a, c)}`)
  const heavy = base.map((w, i) => (i % 4 === 0 ? `x${w}` : w))
  assert.ok(jaccard(a, minhash(heavy.join(' '))!) < TEMPLATE_JACCARD, 'every 4th word changed is not a clone')
  assert.equal(minhash('too short to compare'), null)
  const { links } = linkCorpus([doc('one.com', 'warned', [['2020-01-01T00:00:00Z', base.join(' ')]]), doc('two.com', 'legit', [['2021-01-01T00:00:00Z', clone.join(' ')]]), doc('three.com', 'legit', [['2021-01-01T00:00:00Z', other.join(' ')]])])
  assert.equal(links.length, 1)
  assert.equal(links[0].type, 'template')
  assert.ok(links[0].similarity! >= TEMPLATE_JACCARD)
  assert.equal(summarize(links).across, 1)
})

await test('forest ids and the shared_operator flag read the newest evidence/network-*.json', () => {
  const root = mkdtempSync(join(tmpdir(), 'tervas-net-'))
  mkdirSync(join(root, 'evidence'))
  process.env.TERVAS_ROOT = root
  _clearNetworkCache()
  assert.equal(loadNetwork(), null)
  assert.deepEqual(sharedIdsFor('alpha.com'), [])
  const corpus = [
    doc('alpha.com', 'warned', [['2021-01-01T00:00:00Z', 'Call +357 22 123 456. Send BTC to 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa']]),
    doc('beta.com', 'warned', [['2023-05-01T00:00:00Z', 'Phone +357-22-123-456; see partner-broker.com']]),
    doc('gamma.com', 'legit', [['2023-05-01T00:00:00Z', 'see partner-broker.com']]),
  ]
  const { links, common } = linkCorpus(corpus)
  const net: NetworkFile = {
    generatedAt: '2026-12-04T12:00:00Z',
    links,
    common,
    warnedIndex: corpus
      .filter((d) => d.group === 'warned')
      .map((d) => ({ domain: d.domain, fingerprints: extractFingerprints(d.captures[0].pages[0].content, d.domain).map((f) => ({ type: f.type, hash: f.hash, capturedAt: d.captures[0].capturedAt, url: `https://${d.domain}/` })), templates: [] })),
  }
  writeFileSync(join(root, 'evidence', 'network-202612041200.json'), JSON.stringify(net))
  const ids = sharedIdsFor('alpha.com')
  assert.equal(ids.length, 1) // the phone; the written-out domain link (beta-gamma) is evidence only, no root
  assert.deepEqual(sharedIdsFor('beta.com'), ids)
  assert.deepEqual(sharedIdsFor('gamma.com'), [])
  assert.ok(links.some((l) => l.type === 'external_domain' && !l.strong))

  let n = 0
  const flags = sharedOperatorFlags(
    'newco.com',
    [{ capturedAt: '2026-11-01T00:00:00Z', pages: [{ url: 'https://newco.com/contact', content: 'Hotline +357 22 123 456, wallet 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa, partner-broker.com' }] }],
    loadNetwork()!,
    () => `v_newco.com_202612041200:F${n++}`,
  )
  assert.deepEqual(flags.map((f) => f.title), ['Shares a phone number with 2 other sites', 'Shares a crypto wallet with 1 other site'])
  for (const f of flags) {
    assert.equal(f.kind, 'shared_operator')
    assert.equal(f.severity, 'medium')
    assert.equal(f.at, '2026-11-01T00:00:00Z')
    assert.equal(f.sources[0].url, 'https://newco.com/contact')
    assert.doesNotMatch(`${f.title} ${f.detail}`, /fraud|scam|criminal/i)
    assert.match(f.detail, /a person decides/)
  }
  // a warned firm re-checked never matches itself
  assert.deepEqual(sharedOperatorFlags('alpha.com', corpus[0].captures, loadNetwork()!, () => 'x').map((f) => f.title), ['Shares a phone number with 1 other site'])
})

console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
