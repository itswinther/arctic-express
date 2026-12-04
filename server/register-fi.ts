// FIN-FSA (Finanssivalvonta, Finland's Financial Supervisory Authority): the second regulator the agent reads, next to
// the UK FCA. Two public regulator publications, both read as the FIN-FSA's own pages read them (no scraping of
// rendered HTML, no personal data used beyond what the regulator publishes):
//
// 1) Warning list "Warnings concerning unauthorised service providers" (FIN-FSA's own warnings, ~275 entries, 2009 →)
//    page: https://www.finanssivalvonta.fi/en/registers/warning-lists/warnings-concerning-unauthorised-service-providers/
//    data: POST https://www.finanssivalvonta.fi/api/warninglist/datatable/UnauthorisedProvisionOfServices
//          form body draw=1&start=<n>&length=<n>&lang=en (the DataTables endpoint the page itself calls), JSON
//          {recordsTotal, data:[{companyName, auxiliaryName, warningDate "YYYY-MM-DDT00:00:00", warning, warningTypeName}]}.
//          Most entries give only a name; ~1 in 6 give a website (in auxiliaryName or in the name).
//    The page says: the list "is not exhaustive and is not updated daily". So a miss is never "cleared".
//    Not read (left for later): warnings from foreign supervisory authorities (ForeignWarning, ~15k IOSCO re-posts),
//    warnings from supervised entities (WarningsFromSupervisedEntities), prospectus and insurance-brokerage lists.
// 2) Register "Supervised entities" (~1,050 entities incl. removed ones; "updated every night")
//    page: https://www.finanssivalvonta.fi/en/registers/supervised-entities/
//    data: GET https://www.finanssivalvonta.fi/api/supervised-entity-api/v1/all-supervised-entities (JSON array:
//          companyName, auxiliaryName[], marketingName[], businessIdentityCode (Y-tunnus), wwwAddress, groups[{groupNumber,
//          groupName (Finnish)}], authorisationsAndOtherOperationGrounds[]); group 4951 = "Removed from the register".
//          English group names: GET https://www.finanssivalvonta.fi/api/hierarchy/supervisedentities/en (a tree).
//    Not covered: firms passported into Finland from another EEA state ("service providers that have submitted a
//    notification"); for those the existing Keenable search of finanssivalvonta.fi + the EBA register still runs.
// Terms: robots.txt allows all (read 2026-12-04). The FIN-FSA disclaimer
// (https://www.finanssivalvonta.fi/en/about-the-fin-fsa/statements-and-guidelines/disclaimer/) says the site's material
// "may be used to a limited extent and as provided for in copyright law ... provided the source is stated". We read each
// list at most once per FIN_FSA_TTL_MS, keep the copy in data/runtime/ (not committed), and every flag and register line
// names the FIN-FSA page as its source with the date the list was read.
// Wording rule: the agent never calls a firm a fraud or a scam (some FIN-FSA descriptions do; those are not quoted).
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AgentStep, CheckName, Flag, RegisterCheck, SiteFacts, Source } from '../shared/contract.ts'
import { countryInAddress, countryKey } from './address.ts'

export const FIN_FSA = {
  warningsPage: 'https://www.finanssivalvonta.fi/en/registers/warning-lists/warnings-concerning-unauthorised-service-providers/',
  warningsApi: 'https://www.finanssivalvonta.fi/api/warninglist/datatable/UnauthorisedProvisionOfServices',
  entitiesPage: 'https://www.finanssivalvonta.fi/en/registers/supervised-entities/',
  entitiesApi: 'https://www.finanssivalvonta.fi/api/supervised-entity-api/v1/all-supervised-entities',
  groupsApi: 'https://www.finanssivalvonta.fi/api/hierarchy/supervisedentities/en',
}
/** A cached list younger than this is used without asking FIN-FSA again. */
export const FIN_FSA_TTL_MS = 12 * 60 * 60 * 1000
/** When a refresh fails, a cached copy up to this old is still used, with its own read date (never a silent miss). */
export const FIN_FSA_STALE_MS = 7 * 24 * 60 * 60 * 1000
const REMOVED_GROUP = 4951
const FETCH_MS = 15_000

const ws = (s: string) => s.replace(/\s+/g, ' ').trim()
const day = (iso: string) => iso.slice(0, 10)

// ---------- parsed lists ----------

export interface FiWarning {
  /** The name as the list writes it, without a website in brackets. */
  name: string
  /** Websites the entry names (in its name or its auxiliary name), lower case, no www. */
  domains: string[]
  date: string // YYYY-MM-DD
  type: string // e.g. "Unauthorised provision of services"
  /** FIN-FSA's description, only when it accuses nobody of fraud or a scam (see the wording rule). */
  description?: string
}

export interface FiEntity {
  name: string
  /** companyName + auxiliary and trading names. */
  names: string[]
  businessId?: string
  domains: string[]
  /** English group names when the hierarchy could be read, else FIN-FSA's Finnish ones. */
  groups: string[]
  /** Listed only under "Removed from the register". */
  removed: boolean
}

export interface FiList<T> {
  items: T[]
  fetchedAt: string
  source: string
  /** The refresh failed and a cached copy (younger than FIN_FSA_STALE_MS) was used. */
  stale?: string
}
export type FiRead<T> = { ok: true; list: FiList<T> } | { ok: false; error: string }
export interface FinFsaLists {
  warnings: FiRead<FiWarning>
  entities: FiRead<FiEntity>
}

const DOMAIN_RE = /(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})(?=$|[\s/),;:?#\]])/gi

/** Websites named in free text: "Kaiveluno (kaiveluno.com)", "https://finoviaservices.com/", "www.holvi.com". */
export function domainsIn(text: string | null | undefined): string[] {
  const out: string[] = []
  for (const m of ws(String(text ?? '')).matchAll(DOMAIN_RE)) {
    const d = m[1].toLowerCase().replace(/^www\./, '')
    // "Ltd." or "Inc." followed by a word is not a website; a real one has a letter TLD and a 2+ char label
    if (/^(ltd|inc|co|corp|llc|plc|oy|ab|sa|ag)\./.test(d) && !/\.(com|net|org|io|fi|eu|co|uk)$/.test(d)) continue
    if (!out.includes(d)) out.push(d)
  }
  return out
}

const ACCUSING = /\b(fraud\w*|scam\w*|ponzi|swindl\w*)\b/i

export function parseWarnings(raw: unknown): FiWarning[] {
  const data = (raw as { data?: unknown })?.data
  if (!Array.isArray(data)) throw new Error('warning list reply has no data array')
  const out: FiWarning[] = []
  for (const r of data as Record<string, unknown>[]) {
    const full = ws(String(r?.companyName ?? ''))
    const date = String(r?.warningDate ?? '').slice(0, 10)
    if (!full || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const domains = [...new Set([...domainsIn(full), ...domainsIn(String(r?.auxiliaryName ?? ''))])]
    // the name without a bracketed or bare website (and its path): "Kaiveluno (kaiveluno.com)" -> "Kaiveluno";
    // an entry that is only a URL ("https://aiprimetrader.fi/plans") is named by its website
    const stripped = ws(full.replace(/\([^)]*\)/g, ' ').replace(new RegExp(`${DOMAIN_RE.source}(?:\\/\\S*)?`, 'gi'), ' ').replace(/^[\s,/|.-]+|[\s,/|.-]+$/g, ''))
    const name = /\p{L}/u.test(stripped) ? stripped : (domains[0] ?? full)
    const desc = ws(String(r?.warning ?? ''))
    out.push({ name, domains, date, type: ws(String(r?.warningTypeName ?? '')) || 'Unauthorised provision of services', ...(desc && !ACCUSING.test(desc) ? { description: desc } : {}) })
  }
  return out
}

/** groupNumber -> English group name, from the hierarchy tree. */
export function parseGroups(raw: unknown): Map<number, string> {
  const m = new Map<number, string>()
  const walk = (n: unknown) => {
    if (Array.isArray(n)) return n.forEach(walk)
    if (!n || typeof n !== 'object') return
    const o = n as { groupNumber?: unknown; groupName?: unknown; children?: unknown }
    if (typeof o.groupNumber === 'number' && typeof o.groupName === 'string') m.set(o.groupNumber, ws(o.groupName))
    if (o.children) walk(o.children)
  }
  walk(raw)
  return m
}

export function parseEntities(raw: unknown, groups?: Map<number, string>): FiEntity[] {
  if (!Array.isArray(raw)) throw new Error('supervised-entities reply is not an array')
  const out: FiEntity[] = []
  for (const r of raw as Record<string, any>[]) {
    const name = ws(String(r?.companyName ?? ''))
    if (!name) continue
    const strs = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => ws(String(x ?? ''))).filter(Boolean)
    const g: { n: number; name: string }[] = (Array.isArray(r?.groups) ? r.groups : []).map((x: any) => ({ n: Number(x?.groupNumber), name: ws(String(x?.groupName ?? '')) }))
    const id = ws(String(r?.businessIdentityCode ?? ''))
    out.push({
      name,
      names: [...new Set([name, ...strs(r?.auxiliaryName), ...strs(r?.marketingName)])],
      ...(/^\d{7}-\d$/.test(id) ? { businessId: id } : {}),
      domains: domainsIn(String(r?.wwwAddress ?? '')),
      groups: g.map((x) => groups?.get(x.n) ?? x.name).filter(Boolean),
      removed: g.length > 0 && g.every((x) => x.n === REMOVED_GROUP),
    })
  }
  return out
}

// ---------- reading the lists (cached in data/runtime/, TTL) ----------

export interface FiDeps {
  /** GET (or POST with a form body) and parse JSON; rejects on a non-2xx answer or a timeout. */
  fetchJson: (url: string, init?: { method: 'POST'; body: string }) => Promise<unknown>
  cacheDir: string
  now: () => Date
}

export function liveFiDeps(cacheDir = join(process.cwd(), 'data', 'runtime', 'finfsa')): FiDeps {
  return {
    cacheDir,
    now: () => new Date(),
    fetchJson: async (url, init) => {
      const r = await fetch(url, {
        method: init?.method ?? 'GET',
        headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; TervasKYB/1.0; regulator list check)', ...(init ? { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' } : {}) },
        body: init?.body,
        signal: AbortSignal.timeout(FETCH_MS),
      })
      if (!r.ok) throw new Error(`FIN-FSA ${new URL(url).pathname} answered HTTP ${r.status}`)
      return r.json()
    },
  }
}

interface CacheFile<T> {
  fetchedAt: string
  source: string
  items: T[]
}

function readCache<T>(file: string): CacheFile<T> | undefined {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8')) as CacheFile<T>
    return Array.isArray(c?.items) && typeof c.fetchedAt === 'string' ? c : undefined
  } catch {
    return undefined
  }
}

function writeCache<T>(file: string, c: CacheFile<T>): void {
  try {
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(`${file}.tmp`, JSON.stringify(c))
    renameSync(`${file}.tmp`, file)
  } catch (e) {
    console.warn(`FIN-FSA cache not written (${String((e as Error)?.message ?? e).slice(0, 100)})`)
  }
}

const errText = (e: unknown) => ws(String((e as Error)?.message ?? e)).slice(0, 140)

async function readList<T>(key: string, source: string, load: () => Promise<T[]>, d: FiDeps): Promise<FiRead<T>> {
  const file = join(d.cacheDir, `${key}.json`)
  const cached = readCache<T>(file)
  const nowMs = d.now().getTime()
  const age = cached ? nowMs - Date.parse(cached.fetchedAt) : Infinity
  if (cached && age >= 0 && age < FIN_FSA_TTL_MS) return { ok: true, list: { items: cached.items, fetchedAt: cached.fetchedAt, source } }
  try {
    const items = await load()
    // an empty list is a broken answer, not "nobody is listed"
    if (!items.length) throw new Error('FIN-FSA returned an empty list')
    const c: CacheFile<T> = { fetchedAt: d.now().toISOString(), source, items }
    writeCache(file, c)
    return { ok: true, list: { items, fetchedAt: c.fetchedAt, source } }
  } catch (e) {
    if (cached && age >= 0 && age < FIN_FSA_STALE_MS) return { ok: true, list: { items: cached.items, fetchedAt: cached.fetchedAt, source, stale: errText(e) } }
    return { ok: false, error: errText(e) }
  }
}

const PAGE = 1000

async function loadWarnings(d: FiDeps): Promise<FiWarning[]> {
  const all: FiWarning[] = []
  let total = Infinity
  for (let start = 0; start < total && start < 20 * PAGE; start += PAGE) {
    const raw = (await d.fetchJson(FIN_FSA.warningsApi, { method: 'POST', body: `draw=1&start=${start}&length=${PAGE}&lang=en&search%5Bvalue%5D=&search%5Bregex%5D=false` })) as { recordsTotal?: unknown; data?: unknown[] }
    total = Number(raw?.recordsTotal)
    if (!Number.isFinite(total)) throw new Error('warning list reply has no recordsTotal')
    const rows = parseWarnings(raw)
    all.push(...rows)
    if (!raw.data?.length) break
  }
  // a short read is not the list: a missing page could be the one that names this firm
  if (all.length < total * 0.95) throw new Error(`warning list read ${all.length} of ${total} entries`)
  return all
}

async function loadEntities(d: FiDeps): Promise<FiEntity[]> {
  // English group names are a nicety: without them FIN-FSA's Finnish names are shown
  const groups = await d.fetchJson(FIN_FSA.groupsApi).then(parseGroups, () => undefined)
  return parseEntities(await d.fetchJson(FIN_FSA.entitiesApi), groups)
}

const inflight = new Map<string, { at: number; p: Promise<FinFsaLists> }>()

/** Both lists, each cached for FIN_FSA_TTL_MS; concurrent checks in one process share one read. Never rejects. */
export function loadFinFsa(d: FiDeps): Promise<FinFsaLists> {
  const key = d.cacheDir
  const nowMs = d.now().getTime()
  const hit = inflight.get(key)
  if (hit && nowMs - hit.at < 60_000) return hit.p
  const p = Promise.all([
    readList('warnings', FIN_FSA.warningsPage, () => loadWarnings(d), d),
    readList('entities', FIN_FSA.entitiesPage, () => loadEntities(d), d),
  ]).then(([warnings, entities]) => ({ warnings, entities }))
  inflight.set(key, { at: nowMs, p })
  return p
}

/** Tests only. */
export function forgetFinFsa(): void {
  inflight.clear()
}

// ---------- matching ----------

const LEGAL = /\b(ltd|limited|llc|inc|incorporated|corp|corporation|plc|gmbh|ag|oy|oyj|abp|ab|as|asa|sa|sas|sarl|bv|nv|srl|spa|pty|co|company|ky|tmi|ry)\b/g
/** Words that alone never identify a firm: a warned "Capital Markets" must not match every "Capital Markets Oy". */
const GENERIC = new Set(
  'the and of for capital markets market invest invests investment investments investing trade trades trading traders finance financial finans global group partners partner management asset assets fx forex crypto bank banking consulting services service solutions international holding holdings fund funds wealth exchange pro online digital broker brokers brokerage securities advisors advisory ventures europe european nordic finland suomi uk ltd limited company world prime first royal union trust money pay payments credit loans lending insurance'.split(
    ' ',
  ),
)

export function normName(s: string): string {
  return ws(
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(LEGAL, ' '),
  )
}

/** Same firm name: equal after normalising, at least 4 letters, and at least one word that is not generic. */
export function sameFirmName(a: string | undefined, b: string | undefined): boolean {
  const x = normName(a ?? '')
  const y = normName(b ?? '')
  if (!x || x !== y) return false
  if (x.replace(/[^a-z]/g, '').length < 4) return false
  return x.split(' ').some((t) => t.length >= 3 && !GENERIC.has(t))
}

const bare = (d: string) => d.toLowerCase().replace(/^www\./, '').replace(/\.$/, '')
/** The checked site is the listed one or a subdomain of it (app.x.com under x.com); never a partial label (evil-x.com),
 *  and never the other way round: a warning about someone.blogspot.com says nothing about blogspot.com. */
export function sameSite(listed: string, checked: string): boolean {
  const l = bare(listed)
  const c = bare(checked)
  return c === l || c.endsWith(`.${l}`)
}

export interface WarningMatch {
  entry: FiWarning
  by: 'domain' | 'name'
}

/** Warning-list entries naming this website, or (when given) this firm's name. Domain matches first, newest first. */
export function findWarnings(items: FiWarning[], domain: string, names: (string | undefined)[] = []): WarningMatch[] {
  const out: WarningMatch[] = []
  for (const w of items) {
    if (w.domains.some((d) => sameSite(d, domain))) out.push({ entry: w, by: 'domain' })
    else if (names.some((n) => sameFirmName(n, w.name))) out.push({ entry: w, by: 'name' })
  }
  return out.sort((a, b) => (a.by === b.by ? b.entry.date.localeCompare(a.entry.date) : a.by === 'domain' ? -1 : 1))
}

export interface EntityMatch {
  entry: FiEntity
  by: 'domain' | 'business_id' | 'name'
}

/** Supervised entities matching this website, a business ID the site shows, or the firm's name. Strongest first. */
export function findEntities(items: FiEntity[], domain: string, names: (string | undefined)[] = [], businessIds: string[] = []): EntityMatch[] {
  const out: EntityMatch[] = []
  for (const e of items) {
    if (e.domains.some((d) => sameSite(d, domain))) out.push({ entry: e, by: 'domain' })
    else if (e.businessId && businessIds.includes(e.businessId)) out.push({ entry: e, by: 'business_id' })
    else if (names.some((n) => e.names.some((m) => sameFirmName(n, m)))) out.push({ entry: e, by: 'name' })
  }
  const rank = { domain: 0, business_id: 1, name: 2 }
  return out.sort((a, b) => rank[a.by] - rank[b.by] || Number(a.entry.removed) - Number(b.entry.removed))
}

// ---------- Finnish signals: when the FIN-FSA register is the one to read ----------

/** Finnish business ID (Y-tunnus) check digit: weights 7,9,10,5,8,4,2; remainder 1 is never valid. */
export function validBusinessId(id: string): boolean {
  const m = /^(\d{7})-(\d)$/.exec(id)
  if (!m) return false
  const w = [7, 9, 10, 5, 8, 4, 2]
  const r = m[1].split('').reduce((s, c, i) => s + Number(c) * w[i], 0) % 11
  if (r === 1) return false
  return (r === 0 ? 0 : 11 - r) === Number(m[2])
}

const FINNISH_WORDS = ['ja', 'että', 'tai', 'myös', 'yhteystiedot', 'tietosuoja', 'tietosuojaseloste', 'evästeet', 'yritys', 'yrityksen', 'meistä', 'etusivu', 'asiakaspalvelu', 'kirjaudu', 'palvelut', 'hinnasto', 'lue lisää', 'ota yhteyttä']

export interface FinnishSignals {
  finnish: boolean
  reasons: string[]
  businessIds: string[]
}

/** What on the site points to Finland: a .fi domain, a Finnish address or country, a (valid) business ID, Finnish text. */
export function finnishSignals(domain: string, facts: SiteFacts, texts: string[]): FinnishSignals {
  const reasons: string[] = []
  if (/\.fi$/i.test(bare(domain))) reasons.push('.fi domain')
  if (countryKey(facts.country) === 'FI' || (facts.address && countryInAddress(facts.address) === 'FI')) reasons.push('Finnish address')
  const businessIds: string[] = []
  const text = texts.join('\n').slice(0, 60_000)
  for (const m of text.matchAll(/\b(?:y-?tunnus|business\s+id(?:entity\s+code)?|ly-?tunnus|fo-?nummer|org\.?\s*nr)\s*[:.]?\s*(\d{7}-\d)\b/gi))
    if (validBusinessId(m[1]) && !businessIds.includes(m[1])) businessIds.push(m[1])
  if (businessIds.length) reasons.push(`Finnish business ID ${businessIds[0]}`)
  const lower = ` ${text.slice(0, 8000).toLowerCase().replace(/\s+/g, ' ')} `
  const words = FINNISH_WORDS.filter((w) => new RegExp(`[^a-zäöå]${w}[^a-zäöå]`).test(lower))
  if (words.length >= 4) reasons.push('Finnish-language site')
  return { finnish: reasons.length > 0, reasons, businessIds }
}

// ---------- the warning-list check (a flag, like the FCA warning found by adverse media) ----------

export interface FiWarningOutcome {
  drafts: Omit<Flag, 'id'>[]
  event: string
  /** The list could not be read: recorded as incomplete, never as "not on the list". */
  gap?: { step: AgentStep; checks?: CheckName[]; message: string }
}

const WARN_HOST = 'finanssivalvonta.fi'

/**
 * The FIN-FSA warning list, read for every site: it names foreign websites that target people in Finland, which carry
 * no Finnish signal of their own. A failed read is a gap; it counts against the risk band (step adverse_media) only when
 * the site points to Finland, so a UK firm's check is not held up by finanssivalvonta.fi being down (step register,
 * informational, still listed in the memo as not completed).
 */
export function finFsaWarningCheck(
  input: { domain: string; name?: string; facts: SiteFacts; texts: string[]; already?: boolean },
  lists: FinFsaLists,
): FiWarningOutcome {
  const sig = finnishSignals(input.domain, input.facts, input.texts)
  if (!lists.warnings.ok) {
    const message = `FIN-FSA warning list could not be read (${lists.warnings.error})`
    return {
      drafts: [],
      event: `${message}; not counted as "not on the list"`,
      gap: sig.finnish ? { step: 'adverse_media', checks: ['Adverse media'], message } : { step: 'register', message },
    }
  }
  const list = lists.warnings.list
  const read = `${list.items.length} entries, read ${day(list.fetchedAt)}${list.stale ? `; today's refresh failed: ${list.stale}` : ''}`
  const matches = findWarnings(list.items, input.domain, [input.name])
  if (!matches.length) return { drafts: [], event: `Not on the FIN-FSA warning list (${read}); the list is not exhaustive` }
  if (input.already) return { drafts: [], event: `On the FIN-FSA warning list (${read}); already reported above` }
  const m = matches[0]
  // a name-only match is a lead, not the same strength: the entry names another website, or this site's firm is itself
  // supervised by FIN-FSA (the warning may concern a clone using its name)
  const supervised = lists.entities.ok ? findEntities(lists.entities.list.items, input.domain, [], sig.businessIds).some((x) => !x.entry.removed) : false
  const otherSite = m.by === 'name' && m.entry.domains.length > 0
  const severity: Flag['severity'] = m.by === 'domain' || (!otherSite && !supervised) ? 'high' : 'medium'
  const names = m.by === 'domain' ? input.domain : `a firm named ${m.entry.name}`
  const caveat = otherSite
    ? ` The entry lists ${m.entry.domains.join(', ')}, not ${input.domain}: a person confirms whether it is the same firm.`
    : m.by === 'name' && supervised
      ? ` This site's firm is on FIN-FSA's list of supervised entities, so the warning may concern a clone using its name.`
      : m.by === 'name'
        ? ` The entry names no website; matched on the firm's name.`
        : ''
  const detail = `On the FIN-FSA warning list since ${m.entry.date} (${m.entry.type.toLowerCase()}), naming ${names}.${caveat}`
  const source: Source = {
    url: FIN_FSA.warningsPage,
    publishedAt: `${m.entry.date}T00:00:00Z`,
    capturedAt: list.fetchedAt,
    quote: m.entry.description ? `${m.entry.name}: ${m.entry.description}` : `${m.entry.name}${m.entry.domains.length ? ` (${m.entry.domains.join(', ')})` : ''}, ${m.entry.date}: ${m.entry.type}`,
  }
  return {
    drafts: [{ kind: 'adverse_media', severity, at: `${m.entry.date}T00:00:00Z`, title: `Regulator warning (${WARN_HOST})`, detail, sources: [source] }],
    event: `On the FIN-FSA warning list since ${m.entry.date}, naming ${m.by === 'domain' ? 'the domain' : 'the firm'} (${read})`,
  }
}

// ---------- the register check for Finland (status for RegisterCheck) ----------

export interface FiRegisterResult {
  /** authorised or warning from FIN-FSA's own lists: the register step is done. */
  check?: RegisterCheck
  event?: string
  /** No entry in either list: a summary prefix for the not_found line of the Keenable lookup that follows. */
  missNote?: string
  /** A list could not be read: recorded as incomplete (step register). */
  error?: string
}

/** FIN-FSA's own lists for a firm the agent placed in Finland: authorised (supervised entity), warning, or a miss. */
export function finFsaRegister(input: { domain: string; names: (string | undefined)[]; businessIds: string[] }, lists: FinFsaLists, now: string): FiRegisterResult {
  const errors: string[] = []
  if (!lists.entities.ok) errors.push(`FIN-FSA supervised-entities list could not be read (${lists.entities.error})`)
  if (!lists.warnings.ok) errors.push(`FIN-FSA warning list could not be read (${lists.warnings.error})`)
  const shown = input.names.find(Boolean) ?? input.domain
  const ents = lists.entities.ok ? findEntities(lists.entities.list.items, input.domain, input.names, input.businessIds) : []
  const warns = lists.warnings.ok ? findWarnings(lists.warnings.list.items, input.domain, input.names) : []
  const base = (status: RegisterCheck['status'], register: string): RegisterCheck => ({ register, jurisdiction: 'FI', status, summary: '', checkedAt: now, sources: [] })
  const entSource = (e: FiEntity, at: string): Source => ({
    url: FIN_FSA.entitiesPage,
    capturedAt: at,
    quote: `${e.name}${e.businessId ? `, business ID ${e.businessId}` : ''}${e.domains.length ? `, ${e.domains.join(', ')}` : ''}: ${e.groups.join('; ')}`.slice(0, 240),
  })
  const warnSource = (w: FiWarning, at: string): Source => ({
    url: FIN_FSA.warningsPage,
    publishedAt: `${w.date}T00:00:00Z`,
    capturedAt: at,
    quote: w.description ? `${w.name}: ${w.description}` : `${w.name}, ${w.date}: ${w.type}`,
  })
  const strong = ents.find((x) => x.by !== 'name' && !x.entry.removed)
  const warnDomain = warns.find((x) => x.by === 'domain')
  const warnName = warns.find((x) => x.by === 'name')
  // 1) a warning naming this website outranks everything (as on the FCA path)
  if (warnDomain && lists.warnings.ok) {
    const c = base('warning', 'FIN-FSA warning list (unauthorised service providers)')
    const at = lists.warnings.list.fetchedAt
    c.entityName = warnDomain.entry.name
    c.sources = [warnSource(warnDomain.entry, at)]
    c.summary = `No entry for ${shown} on FIN-FSA's list of supervised entities${lists.entities.ok ? '' : ' (that list could not be read)'}; FIN-FSA's warning list names ${input.domain} since ${warnDomain.entry.date}, read ${day(at)}.`
    return { check: c, event: `Looked up ${shown} on FIN-FSA's lists: on the warning list since ${warnDomain.entry.date}, naming the domain`, error: errors[0] }
  }
  // 2) a supervised entity with this website or business ID
  if (strong && lists.entities.ok) {
    const e = strong.entry
    const at = lists.entities.list.fetchedAt
    const c = base('authorised', 'FIN-FSA list of supervised entities')
    c.entityName = e.name
    if (e.businessId) c.referenceNumber = e.businessId
    c.sources = [entSource(e, at), ...(warnName && lists.warnings.ok ? [warnSource(warnName.entry, lists.warnings.list.fetchedAt)] : [])]
    c.summary = `${e.name} is on FIN-FSA's list of supervised entities (${e.groups.slice(0, 2).join('; ') || 'supervised entity'}${e.businessId ? `; business ID ${e.businessId}` : ''}), matched by ${strong.by === 'domain' ? 'website' : 'business ID'}, read ${day(at)}${warnName ? `; FIN-FSA's warning list names a firm with this name (${warnName.entry.date}), which may be a clone` : ''}.`
    return { check: c, event: `Looked up ${shown} on FIN-FSA's list of supervised entities: listed${e.businessId ? ` (business ID ${e.businessId})` : ''}${warnName ? '; a warning names a firm with this name (possible clone)' : ''}`, error: errors[0] }
  }
  // 3) a warning naming the firm (no website match, no supervised entity at this website)
  if (warnName && lists.warnings.ok) {
    const c = base('warning', 'FIN-FSA warning list (unauthorised service providers)')
    const at = lists.warnings.list.fetchedAt
    c.entityName = warnName.entry.name
    c.sources = [warnSource(warnName.entry, at)]
    c.summary = `No entry for ${shown} on FIN-FSA's list of supervised entities${lists.entities.ok ? '' : ' (that list could not be read)'}; FIN-FSA's warning list names a firm called ${warnName.entry.name} since ${warnName.entry.date}${warnName.entry.domains.length ? ` (website ${warnName.entry.domains.join(', ')})` : ''}, read ${day(at)}.`
    return { check: c, event: `Looked up ${shown} on FIN-FSA's lists: a warning names the firm (${warnName.entry.date})`, error: errors[0] }
  }
  // 4) only a same-name entity at another website (or a removed one): never "authorised" for this site
  const named = ents.find((x) => x.by === 'name')
  const removed = ents.find((x) => x.entry.removed)
  const parts: string[] = []
  if (named && !named.entry.removed)
    parts.push(`FIN-FSA supervises an entity with the same name (${named.entry.name}${named.entry.businessId ? `, business ID ${named.entry.businessId}` : ''}${named.entry.domains.length ? `, website ${named.entry.domains.join(', ')}` : ''}) but its entry does not list ${input.domain}: a person confirms whether this site belongs to it.`)
  else if (removed) parts.push(`${removed.entry.name} is listed by FIN-FSA as removed from the register.`)
  if (lists.entities.ok && lists.warnings.ok && !parts.length) parts.push(`Not on FIN-FSA's list of supervised entities or its warning list (read ${day(lists.entities.list.fetchedAt)}).`)
  return { missNote: parts.join(' ') || undefined, error: errors[0] }
}
