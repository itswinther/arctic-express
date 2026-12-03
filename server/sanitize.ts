// Untrusted text (fetched pages, search results, facts the model extracted from them) goes into model prompts
// only inside a delimiter block. A site must not be able to close or open that block itself, so every
// delimiter tag is stripped from the text before it is wrapped. Also: site-derived names going into search
// queries, and URLs going into a Verification (screens render them as links).
import type { Flag, Layer, Source, Verification } from '../shared/contract.ts'

export type Delimiter = 'site_content' | 'case_data'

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

/** Wrap untrusted text in exactly one delimiter block. */
export function delimit(tag: Delimiter, body: string): string {
  return `<${tag}>\n${sanitizeUntrusted(body)}\n</${tag}>`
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

/** Drop sources without an http(s) URL. Mutates and returns the flag. */
export function scrubFlag(f: Flag): Flag {
  f.sources = (f.sources ?? []).filter((s: Source) => isHttpUrl(s.url))
  return f
}

/** A layer whose URL is not http(s) keeps its place (ids and flagIds stay valid) but loses the URL. */
export function scrubLayer(l: Layer): Layer {
  if (!isHttpUrl(l.url)) l.url = ''
  return l
}

/** Apply both to a whole Verification (frozen cases from disk, and every finished run). Mutates and returns it. */
export function scrubVerification(v: Verification): Verification {
  for (const l of v.layers ?? []) scrubLayer(l)
  for (const f of v.flags ?? []) scrubFlag(f)
  return v
}
