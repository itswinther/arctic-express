// Address comparison for the Address check. A site often shows a coarse location ("Dubai", "London, UK",
// "East London, near Moorgate") in one capture and a full street address in another: that is a change of
// wording, not a move. So a street-level change is only called between two street-level addresses, and a
// coarse value only ever counts through its country (country change), never through its wording.

/** Country names (and codes) as sites write them -> one key. Unknown values fall back to their normalized text. */
const COUNTRIES: [string[], string[], string][] = [
  // names (also searched for inside address text), codes (only as a whole facts.country value), key
  [['united kingdom', 'great britain', 'britain', 'england', 'scotland', 'northern ireland'], ['uk', 'gb', 'gbr', 'wales'], 'GB'],
  [['united states of america', 'united states', 'usa'], ['us'], 'US'],
  [['united arab emirates', 'uae'], ['ae'], 'AE'],
  [['the netherlands', 'netherlands', 'holland', 'nederland'], ['nl'], 'NL'],
  [['germany', 'deutschland'], ['de'], 'DE'],
  [['france'], ['fr'], 'FR'],
  [['ireland', 'eire'], ['ie'], 'IE'],
  [['switzerland', 'schweiz', 'suisse', 'svizzera'], ['ch'], 'CH'],
  [['lithuania', 'lietuva'], ['lt'], 'LT'],
  [['sweden', 'sverige'], ['se'], 'SE'],
  [['denmark', 'danmark'], ['dk'], 'DK'],
  [['finland', 'suomi'], ['fi'], 'FI'],
  [['norway', 'norge'], ['no'], 'NO'],
  [['belgium', 'belgique', 'belgie'], ['be'], 'BE'],
  [['luxembourg'], ['lu'], 'LU'],
  [['italy', 'italia'], ['it'], 'IT'],
  [['spain', 'espana'], ['es'], 'ES'],
  [['portugal'], ['pt'], 'PT'],
  [['austria', 'osterreich'], ['at'], 'AT'],
  [['estonia', 'eesti'], ['ee'], 'EE'],
  [['latvia', 'latvija'], ['lv'], 'LV'],
  [['poland', 'polska'], ['pl'], 'PL'],
  [['malta'], ['mt'], 'MT'],
  [['cyprus'], ['cy'], 'CY'],
  [['australia'], ['au'], 'AU'],
  [['canada'], ['ca'], 'CA'],
  [['singapore'], ['sg'], 'SG'],
  [['hong kong'], ['hk'], 'HK'],
  [[], ['georgia', 'ge'], 'GE'],
]
const word = (alts: string[]) => new RegExp(String.raw`\b(${alts.join('|')})\b`)
const COUNTRY_NAME: [RegExp, string][] = COUNTRIES.filter(([n]) => n.length).map(([n, , k]) => [word(n), k])

function fold(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
}

/** A country value (facts.country) -> key, e.g. "UK", "United Kingdom", "England" -> "GB". */
export function countryKey(country: string | undefined): string | undefined {
  if (!country) return undefined
  const f = fold(country).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!f) return undefined
  for (const [names, codes, k] of COUNTRIES) if (codes.includes(f) || names.includes(f)) return k
  for (const [re, k] of COUNTRY_NAME) if (re.test(f)) return k
  return f
}

/** A country named in free address text ("..., London, United Kingdom"), or undefined. Codes like "UK" count only at the end. */
export function countryInAddress(address: string): string | undefined {
  const f = fold(address).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim()
  for (const [re, k] of COUNTRY_NAME) if (re.test(f)) return k
  const last = f.split(' ').pop() ?? ''
  if (/^(uk|gb|usa|uae)$/.test(last)) return countryKey(last)
  return undefined
}

const ABBR: [RegExp, string][] = [
  [/\bst\b/g, 'street'],
  [/\brd\b/g, 'road'],
  [/\bave?\b/g, 'avenue'],
  [/\bsq\b/g, 'square'],
  [/\bln\b/g, 'lane'],
  [/\bpl\b/g, 'place'],
  [/\bblvd\b/g, 'boulevard'],
  [/\bfl\b/g, 'floor'],
  [/\bstr\b/g, 'strasse'],
  [/\bste\b/g, 'suite'],
]
const STREET_WORD =
  'street|road|avenue|square|circus|colonnade|lane|way|place|broadway|wharf|row|court|crescent|drive|gardens|terrace|parade|quay|close|mews|yard|boulevard|rue|via|calle|viale|corso|piazza|plaza|allee|avenida|rua|carrer|chaussee|kaai|laan|gracht'
const STREET_RE = new RegExp(String.raw`\b\d+[a-z]?(?:-\d+)?\s+(?:[a-z]+\s+){0,3}?(?:${STREET_WORD})\b(?:\s+[a-z]+){0,2}`)
const CONTINENTAL_RE = /\b[a-z]+(?:straat|strasse|gatan|gade|vej|katu|weg|platz|gasse|plein|vagen|tie)\s*\d+[a-z]?\b/

/** Postcodes, read from the original text (case matters for UK/NL): spaces removed, upper case. */
function postcodes(raw: string): string[] {
  const out: string[] = []
  const s = raw.normalize('NFKC')
  for (const m of s.matchAll(/\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/g)) out.push(`${m[1]}${m[2]}`) // UK
  for (const m of s.matchAll(/\b(\d{4})\s?([A-Z]{2})\b(?![a-z])/g)) out.push(`${m[1]}${m[2]}`) // NL
  for (const m of s.matchAll(/\b\d{5}\b/g)) out.push(m[0]) // FR, DE, IT, ES, US, ...
  for (const m of s.matchAll(/\b(\d{4})\s+(?=\p{Lu}\p{Ll})/gu)) out.push(m[1]) // CH, AT, DK, BE, ... "8002 Zürich"
  return [...new Set(out)]
}

export interface ParsedAddress {
  raw: string
  /** "164 bishopsgate" style street part, normalized, when one was found. */
  street?: string
  postcodes: string[]
  /** A street or a postcode: comparable with another street-level address. */
  streetLevel: boolean
  country?: string
  tokens: Set<string>
}

export function parseAddress(raw: string, country?: string): ParsedAddress {
  let n = fold(raw).replace(/[^a-z0-9 \-]+/g, ' ').replace(/\s+/g, ' ').trim()
  for (const [re, w] of ABBR) n = n.replace(re, w)
  const street = (STREET_RE.exec(n)?.[0] ?? CONTINENTAL_RE.exec(n)?.[0])?.trim()
  const pcs = postcodes(raw)
  const tokens = new Set(
    n
      .split(' ')
      .filter((t) => t.length >= 2 && !/^(the|of|and|floor|level|suite|unit|office|offices|building|house|ltd|limited)$/.test(t)),
  )
  // A PO box is a mailing address, not where the firm sits: not comparable with a street address.
  const poBox = /\b(p ?o ?box|post ?office ?box|postbus|postfach|boite postale|apartado)\b/.test(n)
  return { raw, street, postcodes: pcs, streetLevel: !poBox && (!!street || pcs.length > 0), country: countryKey(country) ?? countryInAddress(raw), tokens }
}

function jaccardSame(x: Set<string>, y: Set<string>): boolean {
  if (!x.size || !y.size) return true
  let inter = 0
  for (const t of x) if (y.has(t)) inter++
  if (inter === Math.min(x.size, y.size)) return true // one contains the other
  return inter / (x.size + y.size - inter) >= 0.5
}

/** Leading house number and the street name, without the trailing words the street regex may have picked up. */
function streetName(s: string): string {
  const m = new RegExp(String.raw`^(\d+[a-z]?(?:-\d+)?\s+(?:[a-z]+\s+){0,3}?(?:${STREET_WORD}))\b`).exec(s)
  return m ? m[1] : s
}

/**
 * Two street-level addresses are the same place when they share a postcode, or the same street (number and name),
 * or (when neither has a street we could read) when their words largely agree. Floor, suite and building names do
 * not matter; a different street, postcode or city does.
 */
export function sameStreetAddress(a: ParsedAddress, b: ParsedAddress): boolean {
  if (a.country && b.country && a.country !== b.country) return false
  if (a.postcodes.some((p) => b.postcodes.includes(p))) return true
  if (a.street && b.street) return streetName(a.street) === streetName(b.street)
  if (a.postcodes.length && b.postcodes.length) return false
  return jaccardSame(a.tokens, b.tokens)
}
