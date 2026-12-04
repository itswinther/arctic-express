// GET /api/cases/search?q=<text> (nav rework 2026-12-04): the "Search a business" box on plain /wow.
// Returns only public cases (every tree in the public forest: frozen cases, the evaluation sets, showcase monitors) plus
// the signed-in buyer's own checks; never another buyer's. {id, domain, companyName}[], at most 8, best match first.
import type { Context } from 'hono'
import { getForest } from './forest.ts'
import { runsOf } from './ownership.ts'
import { loadVerification } from './persist.ts'
import { buyerFromCookie } from './session.ts'

export interface CaseHit {
  id: string
  domain: string
  companyName?: string
}
export const SEARCH_MAX = 8
const Q_MAX = 100

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim()

/** Rank: domain or name starts with q (0), a word in the name starts with q (1), contains q (2); ties by domain. */
export function searchCases(q: string, buyer?: string): CaseHit[] {
  const needle = norm(q).slice(0, Q_MAX)
  if (!needle) return []
  const pool = new Map<string, CaseHit>()
  if (buyer) {
    for (const { id } of runsOf(buyer)) {
      const v = loadVerification(id)
      if (v && !pool.has(v.domain)) pool.set(v.domain, { id: v.id, domain: v.domain, ...(v.companyName ? { companyName: v.companyName } : {}) })
    }
  }
  for (const t of getForest().trees) {
    if (!pool.has(t.domain)) pool.set(t.domain, { id: t.verificationId, domain: t.domain, ...(t.companyName ? { companyName: t.companyName } : {}) })
  }
  const scored: { hit: CaseHit; rank: number }[] = []
  for (const hit of pool.values()) {
    const d = norm(hit.domain)
    const n = norm(hit.companyName ?? '')
    const rank =
      d.startsWith(needle) || n.startsWith(needle) ? 0 : n.split(/[^a-z0-9]+/).some((w) => w.startsWith(needle)) ? 1 : d.includes(needle) || n.includes(needle) ? 2 : -1
    if (rank >= 0) scored.push({ hit, rank })
  }
  return scored
    .sort((a, b) => a.rank - b.rank || a.hit.domain.localeCompare(b.hit.domain))
    .slice(0, SEARCH_MAX)
    .map((s) => s.hit)
}

export function handleCaseSearch(c: Context) {
  const q = c.req.query('q') ?? ''
  if (q.length > Q_MAX) return c.json({ error: 'query too long' }, 400)
  return c.json(searchCases(q, buyerFromCookie(c.req.header('cookie'))))
}
