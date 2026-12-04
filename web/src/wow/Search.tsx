// "Search a business" on /wow: finds a company already checked and opens its tree. The source is one function,
// searchCases(q), so it can move to GET /api/cases/search?q= in one place once that endpoint exists.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { TreeModel } from './rings'

export interface CaseHit {
  id: string
  domain: string
  companyName?: string
  captures: number
  firstSeenAt?: string
}

const MAX_HITS = 8

// For now: the forest's list of checked businesses (GET /api/forest, always 200), fetched once per page load.
// Later: GET /api/cases/search?q= with { results: { id, domain, companyName?, riskBand, captures, firstSeenAt?, checkedAt }[] }.
let forestOnce: Promise<CaseHit[]> | null = null
function allCases(): Promise<CaseHit[]> {
  forestOnce ??= fetch('/api/forest')
    .then((r) => (r.ok ? r.json() : { trees: [] }))
    .then((d: { trees?: { domain: string; companyName?: string; verificationId: string; rings?: unknown[]; firstSeenAt?: string }[] }) =>
      (d.trees ?? []).map((t) => ({
        id: t.verificationId,
        domain: t.domain,
        companyName: t.companyName || undefined,
        captures: t.rings?.length ?? 0,
        firstSeenAt: t.firstSeenAt,
      })),
    )
    .catch(() => {
      forestOnce = null
      return []
    })
  return forestOnce
}

/** Businesses already checked whose domain or company name contains `q` (case-insensitive), at most 8. */
export async function searchCases(q: string): Promise<CaseHit[]> {
  const needle = q.trim().toLowerCase()
  if (!needle) return []
  const all = await allCases()
  const seen = new Set<string>()
  const hits: CaseHit[] = []
  for (const c of all) {
    if (seen.has(c.domain)) continue // one row per business (the newest check comes first in the forest list)
    if (c.domain.toLowerCase().includes(needle) || (c.companyName ?? '').toLowerCase().includes(needle)) {
      seen.add(c.domain)
      hits.push(c)
      if (hits.length >= MAX_HITS) break
    }
  }
  return hits
}

const plural = (n: number) => `${n} ${n === 1 ? 'capture' : 'captures'}`

export function SearchBox({
  example,
  onExample,
  onClose,
}: {
  /** Bare /wow: the example tree on screen, offered as a line under the box. */
  example?: TreeModel
  onExample?: () => void
  /** On a case: Esc (or picking nothing) closes the box back to the title. */
  onClose?: () => void
}) {
  const navigate = useNavigate()
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<CaseHit[] | null>(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    // Autofocus with a mouse only: on a phone it would throw the keyboard over the tree on arrival.
    if (onClose || matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [onClose])
  useEffect(() => {
    let alive = true
    if (!q.trim()) return setHits(null)
    void searchCases(q).then((h) => alive && (setHits(h), setActive(0)))
    return () => void (alive = false)
  }, [q])

  const open = (h: CaseHit) => navigate(`/wow?case=${encodeURIComponent(h.id)}`)
  const text = q.trim()
  const rows = hits ?? []
  const none = !!text && hits !== null && rows.length === 0
  const checkHref = useMemo(() => `/?domain=${encodeURIComponent(text)}`, [text])

  return (
    <section className="wow-search" aria-label="Search a business">
      <div className="wow-search-field">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="wow-search-glyph">
          <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" />
          <path d="M11 11l3.5 3.5" stroke="currentColor" />
        </svg>
        <input
          ref={input}
          type="search"
          className="wow-search-input"
          placeholder="Search a business"
          aria-label="Search a business"
          role="combobox"
          aria-expanded={!!text}
          aria-controls={listId}
          aria-activedescendant={rows.length ? `${listId}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && rows.length) (e.preventDefault(), setActive((a) => (a + 1) % rows.length))
            else if (e.key === 'ArrowUp' && rows.length) (e.preventDefault(), setActive((a) => (a - 1 + rows.length) % rows.length))
            else if (e.key === 'Enter') {
              e.preventDefault()
              if (rows[active]) open(rows[active])
              else if (none) navigate(checkHref)
            } else if (e.key === 'Escape') {
              e.preventDefault()
              if (q) setQ('')
              else onClose?.()
            }
          }}
        />
        {onClose && (
          <button type="button" className="wow-search-close" onClick={onClose} aria-label="Close search">
            Esc
          </button>
        )}
      </div>
      {text && (
        <ul className="wow-search-results" id={listId} role="listbox" aria-label="Businesses already checked">
          {rows.map((h, i) => (
            <li key={h.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" onMouseEnter={() => setActive(i)} onClick={() => open(h)} tabIndex={-1}>
                <span className="wow-search-name">{h.companyName ?? h.domain}</span>
                <span className="wow-mono">{plural(h.captures)}</span>
                <span className="wow-mono">{h.firstSeenAt ? h.firstSeenAt.slice(0, 4) : '—'}</span>
              </button>
            </li>
          ))}
          {none && (
            <li className="wow-search-none">
              <Link to={checkHref}>Not checked yet. Run a check (1 credit) →</Link>
            </li>
          )}
        </ul>
      )}
      {example && !text && (
        <button type="button" className="wow-search-example wow-mono" onClick={onExample}>
          Example: {example.domain} · {plural(example.rings.length)}
        </button>
      )}
    </section>
  )
}
