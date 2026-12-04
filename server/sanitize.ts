// Untrusted text (fetched pages, search results, facts the model extracted from them) goes into model prompts
// only inside a delimiter block. A site must not be able to close or open that block itself, so every
// delimiter tag is stripped from the text before it is wrapped. Also: site-derived names going into search
// queries, and URLs going into a Verification (screens render them as links).
import { randomBytes } from 'node:crypto'
import type { Flag, Layer, Source, Verification } from '../shared/contract.ts'

export type Delimiter = 'site_content' | 'case_data'

/**
 * A delimiter tag name for ONE prompt: the base name plus a random nonce, e.g. "site_content_7f3a9c2e41b0".
 * The system prompt names this exact tag, so text that guesses or imitates a closing tag (fixed name, other
 * nonce, look-alike brackets) never matches the block the model was told about. Stripping stays as a second layer.
 */
export function delimiterTag(base: Delimiter): string {
  return `${base}_${randomBytes(6).toString('hex')}`
}

/** Zero-width and invisible format characters a site could hide inside a tag name. */
const INVISIBLE = /[­᠎​-‏‪-‮⁠-⁤⁦-⁩﻿]/g

/** "<" or ">" written literally or HTML-escaped, possibly escaped more than once (&amp;lt;). */
const LT = String.raw`(?:<|&(?:amp;)*(?:lt|#0*60|#x0*3c);?)`
const GT = String.raw`(?:>|&(?:amp;)*(?:gt|#0*62|#x0*3e);?)`

/** Any opening or closing delimiter tag, case-insensitive, with whitespace or attributes inside the brackets, raw or escaped. */
const DELIMITER_TAG = new RegExp(String.raw`${LT}\s*(?:\/|&#0*47;?|&#x0*2f;?)?\s*(?:site_content|case_data)\b[^<>]*?${GT}`, 'gi')

/**
 * The delimiter names themselves, anywhere, whatever surrounds them: with the names gone, no look-alike bracket
 * (‹ › 〈 〉 « » ⟨ ⟩ ...) can rebuild a tag the model might read as ours. The underscore may be HTML-escaped.
 */
const US = String.raw`(?:_|&(?:amp;)*(?:#0*95|#x0*5f|lowbar);?)`
const DELIMITER_TOKEN = new RegExp(String.raw`site${US}content|case${US}data`, 'gi')

/** NFKC (fullwidth ＜ becomes <) and drop invisible characters, so a tag cannot hide from the match. */
export function normalizeUntrusted(s: string): string {
  return s.normalize('NFKC').replace(INVISIBLE, '')
}

/**
 * Remove every delimiter tag, then every remaining delimiter name. Repeats until stable, so
 * "</site_</site_content>content>" or "site_site_contentcontent" cannot reassemble one.
 */
export function sanitizeUntrusted(s: string): string {
  let prev: string
  let cur = normalizeUntrusted(s)
  do {
    prev = cur
    cur = cur.replace(DELIMITER_TAG, '').replace(DELIMITER_TOKEN, '')
  } while (cur !== prev)
  return cur
}

/**
 * Wrap untrusted text in exactly one delimiter block named `tag` (from delimiterTag(), so it carries this
 * prompt's nonce). The body is sanitized first (every delimiter name removed), then the nonce itself is
 * removed, so the body contains neither the tag nor its parts.
 */
export function delimit(tag: string, body: string): string {
  if (!/^(site_content|case_data)_[0-9a-f]{12}$/.test(tag)) throw new Error('delimit() needs a nonce tag from delimiterTag()')
  const nonce = tag.slice(tag.lastIndexOf('_') + 1)
  let clean = sanitizeUntrusted(body)
  for (let prev = ''; prev !== clean; ) {
    prev = clean
    clean = clean.split(nonce).join('')
  }
  return `<${tag}>\n${clean}\n</${tag}>`
}

/**
 * A site-derived company name made safe to put into a search query: no quotes, no operators
 * (site:, inurl:, OR, AND, NOT, |, leading - or +, brackets, wildcards). Empty when nothing is left.
 */
export function searchSafeName(name: string): string {
  return normalizeUntrusted(name)
    .replace(/["“”„‟«»‹›'‘’‚‛`´]/g, ' ')
    .replace(/[()[\]{}|*~^<>\\]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && !/^[a-z_]+:/i.test(t) && !/^(OR|AND|NOT)$/.test(t))
    .map((t) => t.replace(/^[-+:]+/, '').replace(/:+$/, ''))
    .filter(Boolean)
    .join(' ')
    .slice(0, 80)
    .trim()
}

/** Only http(s) URLs may enter a Verification: no screen can ever render a javascript: or data: link. */
export function isHttpUrl(u: unknown): boolean {
  if (typeof u !== 'string') return false
  try {
    const p = new URL(u).protocol
    return p === 'http:' || p === 'https:'
  } catch {
    return false
  }
}

/** Brief rule: we never call a named company a fraud or a scam ourselves; the source's claim is an allegation. */
const ACCUSING = /\b(fraud\w*|scam\w*|ponzi|swindl\w*|con artists?)\b/i
export function adverseDetail(kind: string, reasonText: string): string {
  const text = reasonText.slice(0, 240)
  if (text && !ACCUSING.test(text)) return text
  if (kind === 'regulator_warning' || kind === 'reported_warning') return 'A regulator warning about this firm is listed or reported; see the source.'
  if (kind === 'regulator_action' || kind === 'reported_action') return 'A regulator enforcement action against this firm is listed or reported; see the source.'
  if (kind === 'fraud_allegation') return 'A scam-watch or consumer site mentions this firm in a misconduct allegation; see the source.'
  if (kind === 'customer_complaint') return 'Customer reviews make a misconduct allegation about this firm; see the source.'
  return 'Coverage reports a misconduct allegation about this firm; see the source.'
}

const TITLE_KIND: [RegExp, string][] = [
  [/^Regulator warning/, 'regulator_warning'],
  [/^Regulator action/, 'regulator_action'],
  [/^(Fraud allegation|Scam-watch mention)/, 'fraud_allegation'],
  [/^Customer complaints/, 'customer_complaint'],
]

/** Drop sources without an http(s) URL; adverse-media wording per the brief rule (also for older frozen cases). Mutates and returns the flag. */
export function scrubFlag(f: Flag): Flag {
  f.sources = (f.sources ?? []).filter((s: Source) => isHttpUrl(s.url))
  if (f.kind === 'adverse_media') {
    f.title = f.title.replace(/^Fraud allegation/, 'Scam-watch mention')
    const kind = TITLE_KIND.find(([re]) => re.test(f.title))?.[1] ?? 'negative_press'
    f.detail = adverseDetail(kind, f.detail ?? '')
  }
  return f
}

/** A layer whose URL is not http(s) keeps its place (ids and flagIds stay valid) but loses the URL. */
export function scrubLayer(l: Layer): Layer {
  if (!isHttpUrl(l.url)) l.url = ''
  return l
}

/** Apply both to a whole Verification (frozen cases from disk, and every finished run). Mutates and returns it.
 *  The memo gets memoWords too, so a case frozen before the train round never shows an internal token. */
export function scrubVerification(v: Verification): Verification {
  for (const l of v.layers ?? []) scrubLayer(l)
  for (const f of v.flags ?? []) scrubFlag(f)
  if (typeof v.memo === 'string') v.memo = memoWords(v.memo)
  return v
}

// ---------- memo words (train round: "returned not_applicable", "no_findings" reached the memo) ----------
const TOKEN_WORDS: Record<string, string> = {
  no_findings: 'no findings',
  not_applicable: 'not applicable',
  not_found: 'not found',
  not_checked: 'not checked',
  escalate_edd: 'escalate for enhanced due diligence',
  request_info: 'request information',
  young_site: 'young website',
  no_history: 'no web history',
  business_change: 'business line change',
  name_change: 'company name change',
  address_change: 'address change',
  team_removed: 'team removed',
  adverse_media: 'adverse media',
  policies_missing: 'merchant policies missing',
  site_changed: 'site changed after approval',
  no_business: 'no operating business on the site',
  regulator_warning: 'regulator warning',
  fraud_allegation: 'fraud allegation',
  customer_complaint: 'customer complaint',
  negative_press: 'negative press',
  'search-fallback': 'dated search results',
  riskBand: 'risk band',
  historySource: 'history source',
}
/** Internal tokens a memo must never show: snake_case words, and the camelCase / kebab-case field values above. */
export const MEMO_TOKEN = /\b[a-z]+(?:_[a-z]+)+\b|\b(?:riskBand|historySource|search-fallback)\b/g

/** Plain words for internal tokens in a memo. Flag citations in brackets ([v_x.com_2026…:F1], [register]) and URLs
 *  are left exactly as written. */
export function memoWords(text: string): string {
  return text
    .split(/(\[[^\]\n]*\]|https?:\/\/\S+)/)
    .map((part, i) => (i % 2 ? part : part.replace(MEMO_TOKEN, (m) => TOKEN_WORDS[m] ?? m.replace(/_/g, ' '))))
    .join('')
}
