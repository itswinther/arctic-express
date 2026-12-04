// Sister sites across the forest's corpus (train round, idea C). Reads each domain's archived home page (plus its
// archived contact and about page when there is one) through the pipeline's Keenable client and rate limiter,
// collapse=month, at most 30 captures per domain, and writes evidence/network-<yyyymmddhhmm>.json.
//   npx tsx evidence/run-network.ts              fetch what is not cached yet (data/runtime/captures/, gitignored), then link
//   npx tsx evidence/run-network.ts --offline    link from the cache only (no Keenable calls)
//   NETWORK_BUDGET=3000                           hard cap on Keenable calls for this run (default 3000)
// Every failed listing or capture is recorded in the file; a domain that could not be read is never counted as "no links".
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Verification } from '../shared/contract.ts'
import * as keenable from '../server/clients/keenable.ts'
import { Usage } from '../server/clients/usage.ts'
import { buildForest } from '../server/forest.ts'
import { loadVerification } from '../server/persist.ts'
import { placeholderSite } from '../server/pipeline.ts'
import {
  COMMON_MAX_DOMAINS,
  SEMANTIC_COSINE,
  TEMPLATE_CHARS,
  TEMPLATE_JACCARD,
  cosine,
  distinctSignatures,
  embedBackend,
  embedTexts,
  fingerprintsOf,
  fpHash,
  linkCorpus,
  summarize,
  templateSignatures,
  type CorpusCapture,
  type CorpusDomain,
  type NetGroup,
  type NetworkFile,
  type NetworkIndexEntry,
  type NetworkLink,
} from '../server/network.ts'

const MAX_CAPTURES = 30
const CAPTURE_CHARS = 30_000
const BUDGET = Number(process.env.NETWORK_BUDGET ?? 3000)
const CONCURRENCY = 12
const OFFLINE = process.argv.includes('--offline')
const root = process.cwd()
const cacheDir = join(root, 'data', 'runtime', 'captures')
const SUBPAGES = [
  ['contact', 'contact-us'],
  ['about', 'about-us'],
]

interface Cached {
  domain: string
  home?: string
  versions?: string[]
  subpages?: string[]
  captures: { asOf: string; capturedAt: string; pages: { url: string; content: string }[] }[]
  errors: string[]
  /** as_of values already asked for (ok or not captured), so a re-run does not pay twice. */
  asked: string[]
  fetchedAt?: string
}

let calls = 0
const usage = new Usage()
const overBudget = () => calls >= BUDGET
async function call<T>(fn: () => Promise<T>): Promise<T> {
  if (overBudget()) throw new Error(`call budget of ${BUDGET} reached`)
  calls++
  return fn()
}

const readJson = <T>(f: string): T | undefined => {
  try {
    return JSON.parse(readFileSync(f, 'utf8')) as T
  } catch {
    return undefined
  }
}

function spread<T>(sorted: T[], n: number): T[] {
  if (sorted.length <= n) return sorted
  const idx = new Set<number>()
  for (let i = 0; i < n; i++) idx.add(Math.round((i * (sorted.length - 1)) / (n - 1)))
  return [...idx].sort((a, b) => a - b).map((i) => sorted[i])
}

function findVerification(id: string): Verification | undefined {
  for (const f of [join(root, 'data', 'cases', `${id}.json`), join(root, 'evidence', 'runs', `${id}.json`)]) if (existsSync(f)) return readJson<Verification>(f)
  try {
    return loadVerification(id)
  } catch {
    return undefined
  }
}

/** Corpus: every forest tree, plus every labelled firm (63 evaluation firms, 20 young legitimate firms). */
function corpusList(): { domain: string; group: NetGroup; treeGroup?: string; homeHint?: string }[] {
  const labels = new Map<string, NetGroup>()
  for (const f of ['firms.json', 'firms-young.json'])
    for (const r of readJson<{ firms: { domain: string; label: string }[] }>(join(root, 'data', 'labelled', f))?.firms ?? [])
      labels.set(r.domain, r.label === 'regulator_warning' ? 'warned' : r.label === 'legitimate' ? 'legit' : 'unlabelled')
  const out = new Map<string, { domain: string; group: NetGroup; treeGroup?: string; homeHint?: string }>()
  for (const t of buildForest().trees) {
    const v = findVerification(t.verificationId)
    const lbl = v?.label === 'regulator_warning' ? 'warned' : v?.label === 'legitimate' ? 'legit' : undefined
    const group: NetGroup = labels.get(t.domain) ?? lbl ?? (t.group === 'warned' ? 'warned' : t.group === 'licensed' || t.group === 'young_licensed' ? 'legit' : 'unlabelled')
    const tm = v?.historySource === 'time-machine' ? v.layers[0]?.url : undefined
    out.set(t.domain, { domain: t.domain, group, treeGroup: t.group, ...(tm ? { homeHint: tm.replace(/\/?$/, '/') } : {}) })
  }
  for (const [domain, group] of labels) if (!out.has(domain)) out.set(domain, { domain, group })
  return [...out.values()].sort((a, b) => a.domain.localeCompare(b.domain))
}

async function fetchDomain(c: { domain: string; homeHint?: string }): Promise<Cached> {
  const file = join(cacheDir, `${c.domain}.json`)
  const cached: Cached = readJson<Cached>(file) ?? { domain: c.domain, captures: [], errors: [], asked: [] }
  if (OFFLINE) return cached
  cached.errors = []
  const save = () => writeFileSync(file, JSON.stringify(cached))
  if (!cached.versions) {
    const candidates = [...new Set([c.homeHint, `https://${c.domain}/`, `https://www.${c.domain}/`].filter((x): x is string => !!x))]
    for (const u of candidates) {
      try {
        const vs = await call(() => keenable.tmAllVersions(u, 'month', usage, 2))
        if (vs.length) {
          cached.home = u
          cached.versions = [...new Set(vs.map((x) => x.acquired_at))].sort()
          break
        }
      } catch (e) {
        cached.errors.push(`versions ${u}: ${(e as Error).message.slice(0, 160)}`)
        if (overBudget()) break
      }
    }
    if (!cached.versions && !cached.errors.length) cached.versions = [] // genuinely no captures (HTTP 200, empty)
    if (!cached.versions) {
      save()
      return cached
    }
    cached.subpages = []
    if (cached.home)
      for (const group of SUBPAGES)
        for (const path of group) {
          try {
            const v = await call(() => keenable.tmVersions(`${cached.home}${path}`, { collapse: 'year' }, usage))
            if (v.versions.length) {
              cached.subpages.push(`${cached.home}${path}`)
              break
            }
          } catch (e) {
            cached.errors.push(`versions ${cached.home}${path}: ${(e as Error).message.slice(0, 160)}`)
          }
        }
    save()
  }
  if (!cached.home || !cached.versions?.length) return cached
  const picked = spread(cached.versions, MAX_CAPTURES).filter((a) => !cached.asked.includes(a))
  for (const asOf of picked) {
    if (overBudget()) {
      cached.errors.push(`capture ${asOf}: not read, call budget of ${BUDGET} reached`)
      continue
    }
    try {
      const res = await call(() => keenable.tmFetch([cached.home!, ...(cached.subpages ?? [])], asOf, CAPTURE_CHARS, usage))
      const home = res[0]
      if (home && home.status !== 'ok' && home.status !== 'not_captured') {
        cached.errors.push(`capture ${asOf}: status ${home.status}${home.error?.message ? ` (${home.error.message.slice(0, 120)})` : ''}`)
        continue
      }
      cached.asked.push(asOf)
      // home page not captured at this date (HTTP 200, nothing there): nothing to read, not a failure
      if (!home || home.status !== 'ok' || !home.content || !home.acquired_at) continue
      const t0 = Date.parse(home.acquired_at)
      const subs = res.slice(1).filter((r) => r.status === 'ok' && r.content && r.acquired_at && Math.abs(Date.parse(r.acquired_at) - t0) < 400 * 86_400_000)
      const pages = [home, ...subs].map((r) => ({ url: r.url, content: r.content! }))
      if (!cached.captures.some((x) => x.capturedAt === home.acquired_at)) cached.captures.push({ asOf, capturedAt: home.acquired_at!, pages })
    } catch (e) {
      cached.errors.push(`capture ${asOf}: ${(e as Error).message.slice(0, 160)}`)
    }
  }
  cached.captures.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
  cached.fetchedAt = new Date().toISOString()
  save()
  return cached
}

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}`
}

async function main() {
  mkdirSync(cacheDir, { recursive: true })
  const list = corpusList()
  console.log(`corpus: ${list.length} domains; budget ${BUDGET} calls${OFFLINE ? ' (offline: cache only)' : ''}`)
  const results: Cached[] = new Array(list.length)
  let next = 0
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (;;) {
        const i = next++
        if (i >= list.length) return
        results[i] = await fetchDomain(list[i])
        console.log(`${String(i + 1).padStart(3)}/${list.length} ${list[i].domain}: ${results[i].captures.length} captures${results[i].errors.length ? `, ${results[i].errors.length} errors` : ''} (calls ${calls})`)
      }
    }),
  )

  // Placeholder captures (parked, "for sale", server default pages) look alike on every domain: left out of the text.
  let placeholders = 0
  const corpus: CorpusDomain[] = list.map((c, i) => {
    const caps: CorpusCapture[] = []
    for (const x of results[i].captures) {
      if (placeholderSite(c.domain, [{ content: x.pages[0]?.content ?? '' }])) {
        placeholders++
        continue
      }
      caps.push({ capturedAt: x.capturedAt, pages: x.pages })
    }
    return { domain: c.domain, group: c.group, ...(c.treeGroup ? { treeGroup: c.treeGroup } : {}), captures: caps }
  })

  const { links, common } = linkCorpus(corpus)

  // semantic near-duplicates (optional backend)
  const emb = await embedBackend()
  let semantic: { status: string; links: number } = { status: `not run: ${emb.why ?? 'unknown'}`, links: 0 }
  if (emb.ready) {
    try {
      const homes = corpus.flatMap((d) => distinctSignatures(templateSignatures(d)).map((s) => ({ d, s, text: d.captures.find((c) => c.capturedAt === s.capturedAt)!.pages[0].content })))
      const vecs = await embedTexts(homes.map((h) => h.text))
      const best = new Map<string, { sim: number; a: (typeof homes)[number]; b: (typeof homes)[number] }>()
      for (let i = 0; i < homes.length; i++)
        for (let j = i + 1; j < homes.length; j++) {
          if (homes[i].d.domain === homes[j].d.domain) continue
          const sim = cosine(vecs[i], vecs[j])
          if (sim < SEMANTIC_COSINE) continue
          const [a, b] = [homes[i], homes[j]].sort((p, q) => p.d.domain.localeCompare(q.d.domain))
          const k = `${a.d.domain}|${b.d.domain}`
          if (!best.has(k) || best.get(k)!.sim < sim) best.set(k, { sim, a, b })
        }
      for (const [k, { sim, a, b }] of best) {
        const h = fpHash('similar_text', k)
        links.push({
          id: `n_${h.slice(0, 12)}`,
          type: 'similar_text',
          strong: true,
          valueHash: h,
          similarity: Math.round(sim * 1000) / 1000,
          a: { domain: a.d.domain, group: a.d.group, capturedAt: [a.s.capturedAt], sources: [a.s.url] },
          b: { domain: b.d.domain, group: b.d.group, capturedAt: [b.s.capturedAt], sources: [b.s.url] },
        })
      }
      semantic = { status: `ran on ${emb.backend} over ${homes.length} distinct home pages`, links: best.size }
    } catch (e) {
      semantic = { status: `failed: ${(e as Error).message.slice(0, 200)}`, links: 0 }
    }
  }

  // index of warned firms' fingerprints (hashes only) and distinct template signatures, for the live flag
  const commonHashes = new Set(common.map((c) => c.valueHash))
  const warnedIndex: NetworkIndexEntry[] = corpus
    .filter((d) => d.group === 'warned')
    .map((d) => ({
      domain: d.domain,
      fingerprints: [...fingerprintsOf(d).values()]
        .filter((e) => !commonHashes.has(e.fp.hash))
        .map((e) => ({ type: e.fp.type, hash: e.fp.hash, capturedAt: [...e.seen.dates].sort()[0], url: [...e.seen.urls].sort()[0] })),
      templates: distinctSignatures(templateSignatures(d)),
    }))

  const failures = list
    .map((c, i) => ({ domain: c.domain, errors: results[i].errors }))
    .filter((f) => f.errors.length)
  const unread = list.filter((c, i) => !results[i].captures.length).map((c, i) => ({ domain: c.domain, why: results[list.indexOf(c)].errors[0] ?? (results[list.indexOf(c)].versions?.length === 0 ? 'no Time Machine captures' : 'no readable capture') }))
  const byGroup: Record<string, number> = {}
  for (const d of corpus) byGroup[d.group] = (byGroup[d.group] ?? 0) + 1
  const summary = summarize(links)
  const examples = pickExamples(links)

  const out: NetworkFile = {
    generatedAt: new Date().toISOString(),
    what: 'Sister sites: fingerprints shared by two or more different companies anywhere in their archived website history. A link is a lead for a person, never a verdict.',
    source: 'Keenable Time Machine fetch (text only: the API accepts urls, as_of, content.max_chars, session_id; no HTML, so tracker IDs are rarely visible)',
    method: {
      captures: `collapse=month versions of the home page; up to ${MAX_CAPTURES} spread over time; each read with the archived /contact and /about page when one exists; ${CAPTURE_CHARS} chars per page`,
      fingerprints: 'emails (role addresses of the site itself, free-mail and platform domains dropped), international phone numbers, BTC/ETH/TRON wallets (checksums validated), registration numbers (FRN, HRB, KvK, Y-tunnus, LEI, company number), IBANs (mod-97), tracker IDs, domains written in the text (platforms dropped; reported, not drawn)',
      template: `MinHash (128 hashes, 32x4 LSH bands) of 5-word shingles of the first ${TEMPLATE_CHARS} chars of the home page; link at estimated Jaccard >= ${TEMPLATE_JACCARD}; placeholder pages left out`,
      common: `a value on more than ${COMMON_MAX_DOMAINS} corpus domains is a platform, builder or example: dropped and listed under "common"`,
      hashing: 'emails, phones and IBANs are stored as sha256 hashes (valueHash); other identifiers are public and stored in clear',
      semantic,
    },
    corpus: {
      domains: list.length,
      byGroup,
      capturesRead: corpus.reduce((n, d) => n + d.captures.length, 0),
      placeholderCapturesLeftOut: placeholders,
      keenableCalls: calls,
      keenableBillableUnits: usage.keenableUnits,
      budget: BUDGET,
      domainsWithoutText: unread,
      failures,
    },
    summary,
    examples,
    falseLinkRisks: [
      'Shared agencies and site builders: one web agency or template shop puts the same footer, contact form text or tracker on unrelated clients.',
      'Group companies and rebrands: two domains of one legitimate group share a phone number or registration number by design.',
      'Clone firms: a scam site copies the registration number (FRN) or address of a real authorised firm, which links the victim firm to the clone; the link shows the copy, not common ownership.',
      'Shared providers named in the text: payment processors, exchanges, registered-office and virtual-office addresses, regulator pages.',
      'Template text: cookie banners, risk warnings ("CFDs are complex instruments...") and legal boilerplate are near-identical across many brokers.',
    ],
    links,
    common,
    warnedIndex,
  }
  const file = join(root, 'evidence', `network-${stamp()}.json`)
  writeFileSync(file, JSON.stringify(out, null, 1) + '\n')
  console.log(`\n${file}\nlinks ${links.length} (strong ${links.filter((l) => l.strong).length}); ${JSON.stringify(summary)}\ncommon ${common.length}; calls ${calls}; semantic: ${semantic.status}`)
}

function pickExamples(links: NetworkLink[]): { type: string; a: string; b: string; groups: string; value?: string; similarity?: number; firstSeen: string[] }[] {
  const strong = links.filter((l) => l.strong)
  const order = (l: NetworkLink) => (l.a.group === 'warned' && l.b.group === 'warned' ? 0 : l.a.group !== l.b.group ? 1 : 2)
  return [...strong]
    .sort((p, q) => order(p) - order(q))
    .slice(0, 10)
    .map((l) => ({
      type: l.type,
      a: l.a.domain,
      b: l.b.domain,
      groups: `${l.a.group}/${l.b.group}`,
      ...(l.value ? { value: l.value } : {}),
      ...(l.similarity !== undefined ? { similarity: l.similarity } : {}),
      firstSeen: [l.a.capturedAt[0], l.b.capturedAt[0]],
    }))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
