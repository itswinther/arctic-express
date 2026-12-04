// Sister sites (train round, idea C): companies whose websites share an operator fingerprint somewhere in their
// archived history. Scam networks reuse contact details, wallets, registration numbers and page templates
// (arxiv.org/abs/2109.01527; NDSS 2025 ScamMagnifier). Values only, never verdicts: a shared detail is a lead for a
// person, never proof (shared agencies and site builders explain many of them).
//
// Keenable Time Machine fetch returns flattened page TEXT only (checked live 2026-12-04: the only accepted body fields
// are urls, as_of, content.max_chars, session_id; content.format and format are rejected with 400). Tracker IDs
// (G-, UA-, GTM-, ca-pub-, Meta pixel) live in HTML, so they are looked for in the text but almost never found there;
// linked domains are only the ones written out in the text.
//
//   extractFingerprints()  exact fingerprints from one page's text
//   minhash()/jaccard()    near-duplicate page text (clone templates)
//   linkCorpus()           fingerprints shared by 2+ different domains -> links (pairs), plus template links
//   embedBackend()         optional semantic version (EMBED_BACKEND=local | verda)
//   sharedIdsFor()         opaque root ids for the forest, from the newest evidence/network-*.json
//   sharedOperatorFlags()  the 'shared_operator' flag for a checked company (pipeline, NETWORK_SIGNAL=on)
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Flag, Source } from '../shared/contract.ts'
import { loadEnv } from './env.ts'

export type FingerprintType = 'email' | 'phone' | 'wallet' | 'company_number' | 'iban' | 'tracker' | 'external_domain'
export type LinkType = FingerprintType | 'template' | 'similar_text'

export interface Fingerprint {
  type: FingerprintType
  /** Normalised value. Emails, phones and IBANs never leave this process in clear (see HASHED). */
  value: string
  hash: string
}

/** Types whose value is written to evidence only as a hash. */
export const HASHED: ReadonlySet<FingerprintType> = new Set(['email', 'phone', 'iban'])
/** Types that tie two sites to one operator closely enough to draw a root or raise a flag. A mentioned domain is
 *  reported in evidence only: two firms naming the same exchange or bank say little about who runs them. */
export const STRONG: ReadonlySet<LinkType> = new Set(['email', 'phone', 'wallet', 'company_number', 'iban', 'tracker', 'template', 'similar_text'])
/** A value seen on more corpus domains than this is a platform, builder or example, not an operator: dropped and listed. */
export const COMMON_MAX_DOMAINS = 5
/** Near-duplicate threshold on 5-word shingles of the first TEMPLATE_CHARS of the home page (estimated Jaccard). */
export const TEMPLATE_JACCARD = 0.6
/** Same prefix length as the pipeline's own capture reads (PAGE_CHARS), so live checks and the corpus compare alike. */
export const TEMPLATE_CHARS = 3500
/** Fewer shingles than this is too little text to call two pages clones. */
export const TEMPLATE_MIN_SHINGLES = 60
export const SEMANTIC_COSINE = 0.93

export function fpHash(type: string, value: string): string {
  return createHash('sha256').update(`tervas-net:${type}:${value}`).digest('hex').slice(0, 16)
}

// ---------- domains ----------

const SECOND_LEVEL = new Set(['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'ltd.uk', 'plc.uk', 'me.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'com.cy', 'com.sg', 'co.za', 'com.br', 'co.jp', 'com.hk', 'com.mt', 'co.il', 'com.tr', 'com.mx', 'co.in', 'com.cn', 'com.ua', 'com.pl', 'co.ke', 'com.ng', 'com.my', 'com.ph', 'co.id', 'com.vn', 'com.ar', 'com.co'])

export function registrable(host: string): string {
  const h = host.toLowerCase().replace(/\.+$/, '').replace(/^www\./, '')
  const parts = h.split('.')
  if (parts.length <= 2) return h
  const last2 = parts.slice(-2).join('.')
  return SECOND_LEVEL.has(last2) ? parts.slice(-3).join('.') : last2
}

export const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'hotmail.com', 'hotmail.co.uk', 'outlook.com', 'live.com', 'msn.com',
  'aol.com', 'icloud.com', 'me.com', 'mac.com', 'proton.me', 'protonmail.com', 'pm.me', 'gmx.com', 'gmx.de', 'gmx.net', 'web.de', 'mail.com',
  'mail.ru', 'yandex.ru', 'yandex.com', 'qq.com', '163.com', '126.com', 'zoho.com', 'tutanota.com', 'tuta.io', 'fastmail.com', 'hey.com',
])

/** Big platforms, CDNs, regulators and placeholders: linking to them says nothing about who runs a site. */
export const PLATFORMS = new Set([
  'google.com', 'goo.gl', 'gstatic.com', 'googleapis.com', 'googletagmanager.com', 'google-analytics.com', 'doubleclick.net', 'youtube.com', 'youtu.be',
  'facebook.com', 'fb.com', 'fb.me', 'instagram.com', 'twitter.com', 'x.com', 't.co', 'linkedin.com', 'lnkd.in', 'tiktok.com', 'pinterest.com',
  'reddit.com', 'telegram.org', 't.me', 'telegram.me', 'whatsapp.com', 'wa.me', 'discord.com', 'discord.gg', 'snapchat.com', 'apple.com',
  'microsoft.com', 'office.com', 'amazon.com', 'amazonaws.com', 'cloudflare.com', 'cloudfront.net', 'akamaihd.net', 'wordpress.org',
  'wordpress.com', 'wix.com', 'wixsite.com', 'wixpress.com', 'squarespace.com', 'shopify.com', 'myshopify.com', 'webflow.io', 'webflow.com',
  'github.com', 'medium.com', 'wikipedia.org', 'trustpilot.com', 'paypal.com', 'visa.com', 'mastercard.com', 'stripe.com', 'bit.ly',
  'tinyurl.com', 'jquery.com', 'bootstrapcdn.com', 'jsdelivr.net', 'unpkg.com', 'typekit.net', 'adobe.com', 'mailchimp.com', 'hubspot.com',
  'intercom.io', 'zendesk.com', 'calendly.com', 'zoom.us', 'vimeo.com', 'cookiebot.com', 'onetrust.com', 'gov.uk', 'fca.org.uk', 'europa.eu',
  'sec.gov', 'finra.org', 'finma.ch', 'bafin.de', 'consob.it', 'cysec.gov.cy', 'amf-france.org', 'tradingview.com', 'metatrader4.com',
  'metatrader5.com', 'metaquotes.net', 'android.com', 'example.com', 'example.org', 'example.net', 'domain.com', 'yourdomain.com', 'email.com',
  'sentry.io', 'w3.org', 'schema.org', 'gravatar.com', 'recaptcha.net', 'hcaptcha.com', 'apps.apple.com', 'play.google.com', 'archive.org',
])

/** Example values published in documentation; any site may print them. */
const EXAMPLE_VALUES = new Set(['iban:DE89370400440532013000', 'iban:GB82WEST12345698765432', 'iban:GB29NWBK60161331926819', 'iban:FR1420041010050500013M02606'])

const FILE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico', 'css', 'js', 'json', 'php', 'html', 'htm', 'asp', 'aspx', 'pdf', 'zip', 'mp4', 'mp3', 'woff', 'woff2', 'ttf', 'xml', 'txt', 'exe'])
const GENERIC_TLD = new Set([
  'com', 'net', 'org', 'io', 'co', 'ai', 'app', 'biz', 'info', 'xyz', 'online', 'site', 'pro', 'trade', 'capital', 'finance', 'financial', 'money',
  'markets', 'ltd', 'global', 'group', 'tech', 'dev', 'me', 'cc', 'tv', 'vip', 'club', 'live', 'top', 'store', 'shop', 'bank', 'exchange', 'fund',
  'investments', 'company', 'services', 'solutions', 'agency', 'world', 'network', 'digital', 'cash', 'crypto', 'eu', 'asia', 'llc', 'inc',
  'consulting', 'partners', 'ventures', 'holdings', 'business', 'website', 'space', 'fun', 'icu', 'today', 'cloud', 'one', 'expert',
])
/** 2-letter TLDs that are far more often file extensions or abbreviations in page text. */
const CC_NOT = new Set(['md', 'py', 'sh', 'ts', 'rb', 'cs', 'js', 'pl'])
const okTld = (tld: string) => !FILE_EXT.has(tld) && (GENERIC_TLD.has(tld) || (/^[a-z]{2}$/.test(tld) && !CC_NOT.has(tld)))

// ---------- validation ----------

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function base58Decode(s: string): Buffer | null {
  let n = 0n
  for (const c of s) {
    const i = B58.indexOf(c)
    if (i < 0) return null
    n = n * 58n + BigInt(i)
  }
  let hex = n.toString(16)
  if (hex.length % 2) hex = '0' + hex
  const body = n === 0n ? Buffer.alloc(0) : Buffer.from(hex, 'hex')
  let zeros = 0
  while (zeros < s.length && s[zeros] === '1') zeros++
  return Buffer.concat([Buffer.alloc(zeros), body])
}
const sha256 = (b: Buffer) => createHash('sha256').update(b).digest()

/** Base58Check with a 1-byte version in `versions` and a 20-byte payload (BTC P2PKH/P2SH, TRON). */
function base58Check(s: string, versions: number[]): boolean {
  const b = base58Decode(s)
  if (!b || b.length !== 25 || !versions.includes(b[0])) return false
  const sum = sha256(sha256(b.subarray(0, 21))).subarray(0, 4)
  return sum.equals(b.subarray(21))
}

const BECH32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
function bech32Valid(addr: string): boolean {
  const s = addr.toLowerCase()
  if (s !== addr && addr.toUpperCase() !== addr) return false
  const pos = s.lastIndexOf('1')
  if (pos < 1 || pos + 7 > s.length) return false
  const hrp = s.slice(0, pos)
  const data: number[] = []
  for (const c of s.slice(pos + 1)) {
    const v = BECH32.indexOf(c)
    if (v < 0) return false
    data.push(v)
  }
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  const values = [...[...hrp].map((c) => c.charCodeAt(0) >> 5), 0, ...[...hrp].map((c) => c.charCodeAt(0) & 31), ...data]
  for (const v of values) {
    const top = chk >>> 25
    chk = ((chk & 0x1ffffff) << 5) ^ v
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= G[i]
  }
  chk >>>= 0
  return chk === 1 || chk === 0x2bc830a3 // bech32 (segwit v0) or bech32m (taproot)
}

function ethValid(a: string): boolean {
  const hex = a.slice(2)
  if (!/^[0-9a-fA-F]{40}$/.test(hex) || /^0+$/.test(hex) || /^(.)\1+$/i.test(hex)) return false
  if (hex === hex.toLowerCase() || hex === hex.toUpperCase()) return true
  // mixed case: EIP-55 checksum
  const h = createHash('keccak-256').update(hex.toLowerCase()).digest('hex')
  for (let i = 0; i < 40; i++) {
    const c = hex[i]
    if (/[a-f]/i.test(c) && (parseInt(h[i], 16) >= 8 ? c !== c.toUpperCase() : c !== c.toLowerCase())) return false
  }
  return true
}

const IBAN_LEN: Record<string, number> = {
  AD: 24, AE: 23, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GI: 23, GR: 27,
  HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24,
  SI: 19, SK: 24, SM: 27, TR: 26, UA: 29, IL: 23, SA: 24, QA: 29, BH: 22, KW: 30, GE: 22, AZ: 28, MD: 24, RS: 22, ME: 22, AL: 28, BA: 20,
}
export function ibanValid(raw: string): boolean {
  const s = raw.replace(/\s+/g, '').toUpperCase()
  const len = IBAN_LEN[s.slice(0, 2)]
  if (!len || s.length !== len || !/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s)) return false
  const moved = s.slice(4) + s.slice(0, 4)
  let rem = 0
  for (const c of moved) {
    const v = c >= 'A' && c <= 'Z' ? String(c.charCodeAt(0) - 55) : c
    for (const d of v) rem = (rem * 10 + Number(d)) % 97
  }
  return rem === 1
}

export function walletValid(a: string): boolean {
  if (/^0x/i.test(a)) return ethValid(a)
  if (/^bc1/i.test(a)) return bech32Valid(a)
  if (/^[13]/.test(a)) return base58Check(a, [0x00, 0x05])
  if (/^T/.test(a)) return base58Check(a, [0x41])
  return false
}

// ---------- extraction ----------

const ROLE_LOCAL = /^(info|contact|support|hello|hi|admin|sales|office|mail|team|help|privacy|legal|compliance|noreply|no-reply|donotreply|enquiries|enquiry|inquiries|press|media|marketing|careers|jobs|hr|billing|accounts|service|customerservice|customer\.service|webmaster|postmaster|dpo|complaints|feedback|partners|security|abuse)$/

export function normalizeEmail(e: string, ownDomain: string): string | null {
  const m = /^([a-z0-9._%+-]+)@([a-z0-9.-]+\.[a-z]{2,24})$/.exec(e.toLowerCase().replace(/\.+$/, ''))
  if (!m) return null
  const [, local, host] = m
  const tld = host.split('.').pop()!
  if (FILE_EXT.has(tld)) return null // logo@2x.png
  const reg = registrable(host)
  if (FREE_MAIL.has(reg) || PLATFORMS.has(reg)) return null
  // PARALLAX-QUESTION: free-mail addresses are dropped as the brief asks, although one specific gmail mailbox on two
  // sites would be a strong tie; role addresses (info@, support@) are dropped only on the site's own domain.
  if (reg === registrable(ownDomain) && ROLE_LOCAL.test(local)) return null
  return `${local}@${host}`
}

export function normalizePhone(raw: string): string | null {
  const intl = raw.trim().startsWith('+') || raw.trim().startsWith('00')
  if (!intl) return null
  let d = raw.replace(/\D/g, '')
  if (raw.trim().startsWith('00')) d = d.slice(2)
  if (d.length < 9 || d.length > 15) return null
  if (/^(\d)\1+$/.test(d.slice(-8)) || '12345678901234567890'.includes(d.slice(-9)) || '98765432109876543210'.includes(d.slice(-9))) return null
  // a 0 trunk prefix written after the country code: +44 (0)20 ... -> +4420...
  d = d.replace(/^(44|49|33|39|31|32|41|43|353|357|358|46|47|45|371|370|372|356|34|351|48|420)0/, '$1')
  return `+${d}`
}

const RE_EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/gi
const RE_PHONE = /(?:\+|\b00)\s?\(?\d{1,4}\)?(?:[\s.\- /]*\(?\d{1,5}\)?){2,6}/g
const RE_WALLET = /\b(?:0x[0-9a-fA-F]{40}|bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34}|T[1-9A-HJ-NP-Za-km-z]{33})\b/g
const RE_IBAN = /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g
const RE_TRACKER = /\b(G-[A-Z0-9]{8,12}|UA-\d{4,10}-\d{1,4}|GTM-[A-Z0-9]{4,9}|ca-pub-\d{10,20}|AW-\d{9,11})\b/g
const RE_PIXEL = /fbq\(\s*['"]init['"]\s*,\s*['"](\d{15,16})['"]/g
const RE_DOMAIN = /(?<![@\w.-])(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})(?![\w-]|\.[a-z0-9])/gi

/** Registration numbers with the words that introduce them. [regex, prefix]; the captured group is the number. */
const RE_COMPANY: [RegExp, string][] = [
  [/\bFRN\s*[:.#]?\s*(\d{6,7})\b/gi, 'FRN'],
  [/\b(?:firm reference number|FCA (?:reference|registration|firm) (?:number|no\.?))\s*[:.#]?\s*(\d{6,7})\b/gi, 'FRN'],
  [/\bHR\s?B\s*[:.#]?\s*(\d{3,7})\b/g, 'HRB'],
  [/\b(?:Y-tunnus|FO-nummer|business ID)\s*[:.#]?\s*(\d{7}-\d)\b/gi, 'FI'],
  [/\bKvK(?:[- ]?(?:nummer|number|nr\.?))?\s*[:.#]?\s*(\d{8})\b/gi, 'KVK'],
  [/\bLEI(?: code)?\s*[:.#]?\s*([A-Z0-9]{18}\d{2})\b/g, 'LEI'],
  [/\bCRN\s*[:.#]?\s*([A-Z]{0,2}\d{6,8})\b/g, 'REG'],
  [/\b(?:company|registration|registered|incorporation|corporate|commercial register)\s*(?:registration\s*)?(?:number|no\.?|nr\.?|num\.?|#|code)\s*(?:is\s*)?[:.#]?\s*([A-Z]{0,3}[ -]?\d[\d -]{4,12}\d)\b/gi, 'REG'],
  [/\bregistered in (?:england(?: and|&) wales|england|scotland|ireland|cyprus|malta|estonia)[^.\d]{0,40}?(?:number|no\.?)\s*[:.#]?\s*([A-Z]{0,2}\d{5,8})\b/gi, 'REG'],
]

export function extractFingerprints(text: string, ownDomain: string): Fingerprint[] {
  const out = new Map<string, Fingerprint>()
  const add = (type: FingerprintType, value: string | null) => {
    if (!value) return
    const key = `${type}:${value}`
    if (EXAMPLE_VALUES.has(key) || out.has(key)) return
    out.set(key, { type, value, hash: fpHash(type, value) })
  }
  const emailHosts = new Set<string>()
  for (const m of text.matchAll(RE_EMAIL)) {
    const e = normalizeEmail(m[0], ownDomain)
    emailHosts.add(m[0].toLowerCase().split('@')[1] ?? '')
    add('email', e)
  }
  for (const m of text.matchAll(RE_PHONE)) add('phone', normalizePhone(m[0]))
  for (const m of text.matchAll(RE_WALLET)) if (walletValid(m[0])) add('wallet', /^0x/i.test(m[0]) ? m[0].toLowerCase() : m[0])
  for (const m of text.matchAll(RE_IBAN)) if (ibanValid(m[0])) add('iban', m[0].replace(/\s+/g, ''))
  for (const m of text.matchAll(RE_TRACKER)) add('tracker', m[1].toUpperCase().replace(/^CA-PUB-/, 'ca-pub-'))
  for (const m of text.matchAll(RE_PIXEL)) add('tracker', `fbpixel-${m[1]}`)
  for (const [re, prefix] of RE_COMPANY) {
    for (const m of text.matchAll(re)) {
      const v = m[1].toUpperCase().replace(/[^A-Z0-9]/g, '')
      if (v.replace(/\D/g, '').length < 5) continue
      add('company_number', `${prefix}:${v}`)
    }
  }
  const own = registrable(ownDomain)
  for (const m of text.toLowerCase().matchAll(RE_DOMAIN)) {
    const host = m[1]
    const labels = host.split('.')
    const tld = labels[labels.length - 1]
    if (!okTld(tld) || labels[labels.length - 2].length < 2 || emailHosts.has(host)) continue
    const reg = registrable(host)
    if (reg === own || PLATFORMS.has(reg) || FREE_MAIL.has(reg) || PLATFORMS.has(host)) continue
    if (/^\d+$/.test(reg.split('.')[0])) continue
    add('external_domain', reg)
  }
  return [...out.values()]
}

// ---------- MinHash ----------

const N_HASH = 128
const BANDS = 32
const ROWS = N_HASH / BANDS
const SEEDS: number[] = (() => {
  const s: number[] = []
  let x = 0x9e3779b9
  for (let i = 0; i < N_HASH; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    s.push(x)
  }
  return s
})()

function fnv1a(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return h >>> 0
}
function fmix(h: number): number {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

/** 5-word shingles of the letters-only text (dates and prices change between captures; the template does not). */
export function shingles(text: string, k = 5): Set<number> {
  const words = text
    .slice(0, TEMPLATE_CHARS)
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0)
  const out = new Set<number>()
  for (let i = 0; i + k <= words.length; i++) out.add(fnv1a(words.slice(i, i + k).join(' ')))
  return out
}

/** MinHash signature, or null when the text has too few shingles to compare. */
export function minhash(text: string): number[] | null {
  const sh = shingles(text)
  if (sh.size < TEMPLATE_MIN_SHINGLES) return null
  const sig = new Array<number>(N_HASH).fill(0xffffffff)
  for (const x of sh) {
    for (let i = 0; i < N_HASH; i++) {
      const v = fmix(x ^ SEEDS[i])
      if (v < sig[i]) sig[i] = v
    }
  }
  return sig
}

export function jaccard(a: number[], b: number[]): number {
  let eq = 0
  for (let i = 0; i < N_HASH; i++) if (a[i] === b[i]) eq++
  return eq / N_HASH
}

// ---------- corpus and links ----------

export type NetGroup = 'warned' | 'legit' | 'unlabelled'

export interface CorpusCapture {
  capturedAt: string
  /** Home page first, then any sub-pages read with it. */
  pages: { url: string; content: string }[]
}
export interface CorpusDomain {
  domain: string
  group: NetGroup
  /** Forest group, for the record. */
  treeGroup?: string
  captures: CorpusCapture[]
}

export interface LinkSide {
  domain: string
  group: NetGroup
  capturedAt: string[] // capture dates where the fingerprint appears (ISO, oldest first)
  sources: string[] // the capture URLs it was read from
}
export interface NetworkLink {
  /** Stable opaque id of the shared fingerprint (the same on every link of that value): the forest's root id. */
  id: string
  type: LinkType
  strong: boolean
  /** Clear value for public identifiers (wallets, registration numbers, trackers, domains); absent for emails, phones, IBANs. */
  value?: string
  valueHash: string
  /** Template / similar_text links: the best similarity between any two captures of the pair. */
  similarity?: number
  a: LinkSide
  b: LinkSide
}

export interface CommonValue {
  type: FingerprintType
  value?: string
  valueHash: string
  domains: number
}

interface Seen {
  dates: Set<string>
  urls: Set<string>
}

const PAIR = (k: NetGroup, l: NetGroup) => [k, l].sort().join('|')

/** Fingerprints per domain: type:value -> where it was seen. */
export function fingerprintsOf(d: CorpusDomain): Map<string, { fp: Fingerprint; seen: Seen }> {
  const out = new Map<string, { fp: Fingerprint; seen: Seen }>()
  for (const c of d.captures) {
    for (const p of c.pages) {
      for (const fp of extractFingerprints(p.content, d.domain)) {
        const key = `${fp.type}:${fp.value}`
        let e = out.get(key)
        if (!e) out.set(key, (e = { fp, seen: { dates: new Set(), urls: new Set() } }))
        e.seen.dates.add(c.capturedAt)
        e.seen.urls.add(p.url)
      }
    }
  }
  return out
}

const side = (d: CorpusDomain, s: Seen): LinkSide => ({ domain: d.domain, group: d.group, capturedAt: [...s.dates].sort(), sources: [...s.urls].sort() })

export function templateSignatures(d: CorpusDomain): { capturedAt: string; url: string; sig: number[] }[] {
  const out: { capturedAt: string; url: string; sig: number[] }[] = []
  for (const c of d.captures) {
    const home = c.pages[0]
    if (!home) continue
    const sig = minhash(home.content)
    if (sig) out.push({ capturedAt: c.capturedAt, url: home.url, sig })
  }
  return out
}

/** Keep one signature per distinct page version (a site that never changed needs one). */
export function distinctSignatures<T extends { sig: number[] }>(sigs: T[], max = 6, same = 0.85): T[] {
  const kept: T[] = []
  for (const s of sigs) {
    if (kept.some((k) => jaccard(k.sig, s.sig) >= same)) continue
    kept.push(s)
    if (kept.length >= max) break
  }
  return kept
}

export interface LinkResult {
  links: NetworkLink[]
  common: CommonValue[]
}

/** Every fingerprint shared by 2..COMMON_MAX_DOMAINS different domains becomes one link per pair; template links from
 *  MinHash (LSH banding for candidates, then the estimate checked against TEMPLATE_JACCARD). */
export function linkCorpus(corpus: CorpusDomain[], opts: { commonMax?: number; jaccard?: number } = {}): LinkResult {
  const commonMax = opts.commonMax ?? COMMON_MAX_DOMAINS
  const threshold = opts.jaccard ?? TEMPLATE_JACCARD
  const byValue = new Map<string, { fp: Fingerprint; holders: { d: CorpusDomain; seen: Seen }[] }>()
  const regOf = new Map(corpus.map((d) => [d, registrable(d.domain)]))
  for (const d of corpus) {
    for (const [key, e] of fingerprintsOf(d)) {
      let v = byValue.get(key)
      if (!v) byValue.set(key, (v = { fp: e.fp, holders: [] }))
      v.holders.push({ d, seen: e.seen })
    }
  }
  const links: NetworkLink[] = []
  const common: CommonValue[] = []
  for (const { fp, holders } of byValue.values()) {
    const distinct = new Set(holders.map((h) => regOf.get(h.d)))
    if (distinct.size < 2) continue
    if (distinct.size > commonMax) {
      common.push({ type: fp.type, ...(HASHED.has(fp.type) ? {} : { value: fp.value }), valueHash: fp.hash, domains: distinct.size })
      continue
    }
    for (let i = 0; i < holders.length; i++)
      for (let j = i + 1; j < holders.length; j++) {
        if (regOf.get(holders[i].d) === regOf.get(holders[j].d)) continue
        const [x, y] = [holders[i], holders[j]].sort((p, q) => p.d.domain.localeCompare(q.d.domain))
        links.push({
          id: `n_${fp.hash.slice(0, 12)}`,
          type: fp.type,
          strong: STRONG.has(fp.type),
          ...(HASHED.has(fp.type) ? {} : { value: fp.value }),
          valueHash: fp.hash,
          a: side(x.d, x.seen),
          b: side(y.d, y.seen),
        })
      }
  }
  // templates
  const sigs = corpus.map((d) => ({ d, sigs: templateSignatures(d) }))
  const buckets = new Map<string, Set<number>>()
  sigs.forEach(({ sigs: ss }, di) => {
    for (const s of ss)
      for (let b = 0; b < BANDS; b++) {
        const key = `${b}:${s.sig.slice(b * ROWS, b * ROWS + ROWS).join(',')}`
        let set = buckets.get(key)
        if (!set) buckets.set(key, (set = new Set()))
        set.add(di)
      }
  })
  const pairs = new Set<string>()
  for (const set of buckets.values()) {
    if (set.size < 2) continue
    const arr = [...set].sort((a, b) => a - b)
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) pairs.add(`${arr[i]},${arr[j]}`)
  }
  for (const p of pairs) {
    const [i, j] = p.split(',').map(Number)
    const A = sigs[i]
    const B = sigs[j]
    if (regOf.get(A.d) === regOf.get(B.d)) continue
    let best = 0
    const sa: Seen = { dates: new Set(), urls: new Set() }
    const sb: Seen = { dates: new Set(), urls: new Set() }
    for (const x of A.sigs)
      for (const y of B.sigs) {
        const s = jaccard(x.sig, y.sig)
        if (s > best) best = s
        if (s >= threshold) {
          sa.dates.add(x.capturedAt)
          sa.urls.add(x.url)
          sb.dates.add(y.capturedAt)
          sb.urls.add(y.url)
        }
      }
    if (best < threshold) continue
    const [x, y] = [
      { d: A.d, s: sa },
      { d: B.d, s: sb },
    ].sort((p, q) => p.d.domain.localeCompare(q.d.domain))
    const h = fpHash('template', `${x.d.domain}|${y.d.domain}`)
    links.push({ id: `n_${h.slice(0, 12)}`, type: 'template', strong: true, valueHash: h, similarity: Math.round(best * 100) / 100, a: side(x.d, x.s), b: side(y.d, y.s) })
  }
  links.sort((p, q) => p.type.localeCompare(q.type) || p.a.domain.localeCompare(q.a.domain) || p.b.domain.localeCompare(q.b.domain))
  common.sort((p, q) => q.domains - p.domains || p.type.localeCompare(q.type))
  return { links, common }
}

export function summarize(links: NetworkLink[]): { withinWarned: number; withinLegit: number; across: number; withUnlabelled: number; byType: Record<string, number>; strongOnly: { withinWarned: number; withinLegit: number; across: number; withUnlabelled: number } } {
  const count = (ls: NetworkLink[]) => {
    const c = { withinWarned: 0, withinLegit: 0, across: 0, withUnlabelled: 0 }
    for (const l of ls) {
      const k = PAIR(l.a.group, l.b.group)
      if (k === 'warned|warned') c.withinWarned++
      else if (k === 'legit|legit') c.withinLegit++
      else if (k === 'legit|warned') c.across++
      else c.withUnlabelled++
    }
    return c
  }
  const byType: Record<string, number> = {}
  for (const l of links) byType[l.type] = (byType[l.type] ?? 0) + 1
  return { ...count(links), byType, strongOnly: count(links.filter((l) => l.strong)) }
}

// ---------- embeddings (semantic near-duplicates, optional) ----------

export interface EmbedStatus {
  backend: 'local' | 'verda'
  ready: boolean
  why?: string
}

export async function embedBackend(): Promise<EmbedStatus> {
  loadEnv()
  const backend = (process.env.EMBED_BACKEND ?? 'local') === 'verda' ? 'verda' : 'local'
  if (backend === 'verda') {
    if (!process.env.VERDA_EMBED_URL || !process.env.VERDA_EMBED_KEY) return { backend, ready: false, why: 'VERDA_EMBED_URL and VERDA_EMBED_KEY are not set' }
    return { backend, ready: true }
  }
  try {
    const name = '@huggingface/transformers' // a variable, so the type checker does not require the package
    await import(name)
    return { backend, ready: true }
  } catch {
    return { backend, ready: false, why: '@huggingface/transformers is not installed (packages are not installed in this build); MinHash only' }
  }
}

function embedUrl(): string {
  const u = (process.env.VERDA_EMBED_URL ?? '').replace(/\/+$/, '')
  return /\/embeddings$/.test(u) ? u : /\/v1$/.test(u) ? `${u}/embeddings` : `${u}/v1/embeddings`
}

/** One vector per text. Throws on any failure: a failed call is recorded by the caller, never read as "no match". */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  const st = await embedBackend()
  if (!st.ready) throw new Error(`embedding backend ${st.backend} not ready: ${st.why}`)
  const out: number[][] = []
  if (st.backend === 'verda') {
    for (let i = 0; i < texts.length; i += 32) {
      const batch = texts.slice(i, i + 32).map((t) => t.slice(0, TEMPLATE_CHARS))
      const res = await fetch(embedUrl(), {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.VERDA_EMBED_KEY}` },
        body: JSON.stringify({ model: process.env.VERDA_EMBED_MODEL ?? 'default', input: batch }),
        signal: AbortSignal.timeout(60_000),
      })
      if (!res.ok) throw new Error(`embeddings ${res.status}: ${(await res.text()).slice(0, 120)}`)
      const d = (await res.json()) as { data?: { index: number; embedding: number[] }[] }
      const rows = [...(d.data ?? [])].sort((a, b) => a.index - b.index)
      if (rows.length !== batch.length) throw new Error(`embeddings returned ${rows.length} vectors for ${batch.length} texts`)
      out.push(...rows.map((r) => r.embedding))
    }
    return out
  }
  const name = '@huggingface/transformers'
  const hf: any = await import(name)
  const extractor = await hf.pipeline('feature-extraction', process.env.EMBED_LOCAL_MODEL ?? 'Xenova/all-MiniLM-L6-v2')
  for (const t of texts) {
    const r = await extractor(t.slice(0, TEMPLATE_CHARS), { pooling: 'mean', normalize: true })
    out.push(Array.from(r.data as Float32Array))
  }
  return out
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}

// ---------- the published result (evidence/network-*.json) ----------

export interface NetworkIndexEntry {
  domain: string
  fingerprints: { type: FingerprintType; hash: string; capturedAt: string; url: string }[]
  templates: { capturedAt: string; url: string; sig: number[] }[]
}

export interface NetworkFile {
  generatedAt: string
  links: NetworkLink[]
  common: CommonValue[]
  /** Fingerprints of regulator-warned firms (hashes only), for the live 'shared_operator' flag. */
  warnedIndex: NetworkIndexEntry[]
  [k: string]: unknown
}

const root = () => process.env.TERVAS_ROOT ?? process.cwd()
let fileCache: { file: string; mtime: number; data: NetworkFile } | null | undefined

/** The newest evidence/network-*.json, or null when there is none (or it cannot be read). */
export function loadNetwork(): NetworkFile | null {
  const dir = join(root(), 'evidence')
  if (!existsSync(dir)) return null
  const files = readdirSync(dir)
    .filter((f) => /^network-\d{12}\.json$/.test(f))
    .sort()
  if (!files.length) return null
  const file = join(dir, files[files.length - 1])
  try {
    const mtime = statSync(file).mtimeMs
    if (fileCache && fileCache.file === file && fileCache.mtime === mtime) return fileCache.data
    const data = JSON.parse(readFileSync(file, 'utf8')) as NetworkFile
    if (!Array.isArray(data.links) || !Array.isArray(data.warnedIndex)) return null
    fileCache = { file, mtime, data }
    return data
  } catch {
    return null
  }
}

/** Tests only. */
export function _clearNetworkCache(): void {
  fileCache = undefined
}

/** Opaque ids of the strong links this domain is part of (trees that share an id share a fingerprint). */
export function sharedIdsFor(domain: string, net: NetworkFile | null = loadNetwork()): string[] {
  if (!net) return []
  const ids = new Set<string>()
  for (const l of net.links) if (l.strong && (l.a.domain === domain || l.b.domain === domain)) ids.add(l.id)
  return [...ids].sort()
}

// ---------- the live flag ----------

const NOUN: Record<string, string> = {
  email: 'an email address',
  phone: 'a phone number',
  wallet: 'a crypto wallet',
  company_number: 'a company number',
  iban: 'an IBAN',
  tracker: 'a tracker ID',
  template: 'a page template',
}
const SHORT_NOUN: Record<string, string> = {
  email: 'email address',
  phone: 'phone number',
  wallet: 'crypto wallet address',
  company_number: 'company registration number',
  iban: 'IBAN',
  tracker: 'tracker ID',
  template: 'page text (a near-copy of the template)',
}

/**
 * 'shared_operator' flags for a checked company: one per fingerprint type it shares with regulator-warned firms in
 * the network index (never with itself). Medium severity; sources are the captures on both sides. Values, not a
 * verdict: the detail says that agencies and site builders can explain a shared detail and that a person decides.
 */
export function sharedOperatorFlags(domain: string, captures: CorpusCapture[], net: NetworkFile, nextId: () => string): Flag[] {
  const own = registrable(domain)
  const warned = net.warnedIndex.filter((w) => registrable(w.domain) !== own)
  const byHash = new Map<string, { type: FingerprintType; domain: string; capturedAt: string; url: string }[]>()
  for (const w of warned)
    for (const f of w.fingerprints) {
      if (!STRONG.has(f.type)) continue
      const list = byHash.get(f.hash) ?? []
      list.push({ type: f.type, domain: w.domain, capturedAt: f.capturedAt, url: f.url })
      byHash.set(f.hash, list)
    }
  type Hit = { own: { capturedAt: string; url: string }[]; theirs: Map<string, { capturedAt: string; url: string }> }
  const hits = new Map<string, Hit>()
  const hit = (type: string) => {
    let h = hits.get(type)
    if (!h) hits.set(type, (h = { own: [], theirs: new Map() }))
    return h
  }
  for (const c of captures) {
    for (const p of c.pages) {
      for (const fp of extractFingerprints(p.content, domain)) {
        const theirs = byHash.get(fp.hash)
        if (!theirs) continue
        const h = hit(fp.type)
        h.own.push({ capturedAt: c.capturedAt, url: p.url })
        for (const t of theirs) if (!h.theirs.has(t.domain)) h.theirs.set(t.domain, { capturedAt: t.capturedAt, url: t.url })
      }
    }
    const home = c.pages[0]
    const sig = home ? minhash(home.content) : null
    if (!sig) continue
    for (const w of warned)
      for (const t of w.templates) {
        if (jaccard(sig, t.sig) < TEMPLATE_JACCARD) continue
        const h = hit('template')
        h.own.push({ capturedAt: c.capturedAt, url: home.url })
        if (!h.theirs.has(w.domain)) h.theirs.set(w.domain, { capturedAt: t.capturedAt, url: t.url })
      }
  }
  const flags: Flag[] = []
  for (const type of ['email', 'phone', 'wallet', 'iban', 'company_number', 'tracker', 'template']) {
    const h = hits.get(type)
    if (!h || !h.theirs.size) continue
    const n = h.theirs.size
    const ownSorted = [...new Map(h.own.map((o) => [`${o.capturedAt}|${o.url}`, o])).values()].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
    const others = [...h.theirs.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    const names = others.slice(0, 3).map(([d]) => d)
    const sources: Source[] = [
      ...ownSorted.slice(0, 3).map((o) => ({ url: o.url, capturedAt: o.capturedAt })),
      ...others.slice(0, 3).map(([, t]) => ({ url: t.url, capturedAt: t.capturedAt })),
    ]
    flags.push({
      id: nextId(),
      kind: 'shared_operator',
      severity: 'medium',
      at: ownSorted[0].capturedAt,
      title: `Shares ${NOUN[type]} with ${n} other site${n === 1 ? '' : 's'}`,
      detail: `The same ${SHORT_NOUN[type]} appears in archived captures of ${n} site${n === 1 ? '' : 's'} on a regulator's warning list (${names.join(', ')}${n > 3 ? ` and ${n - 3} more` : ''}); a shared agency, site builder or copied text can also explain it, so a person decides.`,
      sources,
    })
  }
  return flags
}
