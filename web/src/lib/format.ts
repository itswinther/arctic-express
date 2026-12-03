// The one place dates and counts are formatted for screens (brief section 3: ISO dates, UTC).
// Every function is pure and timezone-independent: dates are read and printed in UTC.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function toDate(iso: string | Date): Date | null {
  const d = iso instanceof Date ? iso : new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

/** "2024-03-11" (UTC). Empty string for a missing or invalid date. */
export function fmtDate(iso: string | Date | undefined | null): string {
  if (!iso) return ''
  const d = toDate(iso)
  return d ? d.toISOString().slice(0, 10) : ''
}

/** "March 2021" (UTC). */
export function fmtMonthYear(iso: string | Date | undefined | null): string {
  if (!iso) return ''
  const d = toDate(iso)
  return d ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : ''
}

/** "2021" (UTC). */
export function fmtYear(iso: string | Date | undefined | null): string {
  if (!iso) return ''
  const d = toDate(iso)
  return d ? String(d.getUTCFullYear()) : ''
}

/**
 * A count with what it counts: fmtCount(23, 'capture') → "23 captures", fmtCount(1, 'check') → "1 check".
 * Thousands get a thin grouping ("1,204 captures"). Pass `plural` for irregular nouns.
 */
export function fmtCount(n: number, noun?: string, plural?: string): string {
  const num = Math.round(n).toLocaleString('en-GB')
  if (!noun) return num
  return `${num} ${n === 1 ? noun : (plural ?? `${noun}s`)}`
}

/** "€3" / "€0.16": whole euros without decimals, otherwise two. */
export function fmtEur(n: number): string {
  return Number.isInteger(n) ? `€${n}` : `€${n.toFixed(2)}`
}

/** Whole days between two instants (b − a), rounded down. */
export function daysBetween(a: string | Date, b: string | Date): number {
  const da = toDate(a)
  const db = toDate(b)
  if (!da || !db) return NaN
  return Math.floor((db.getTime() - da.getTime()) / 86_400_000)
}
