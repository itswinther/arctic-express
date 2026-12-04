// INTERACTION lane: the DOM over the forest. Nav, headline, hover tooltip, legend, alert rail with the 72 h clock,
// LIVE line, companies sidebar + keyboard, tree card (credit notice, watch), two-step open with the hand-over veil,
// page ⓘ, loading state and control hint.
// Values, never verdicts. Pointer events only on controls: the canvas underneath owns drag, hover and click.
import { freezeCanvas } from '../../seamFreeze'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CREDIT_PACK, CREDITS_PER_VERIFICATION, MONITORING_PRICE_EUR } from '../../../../../shared/contract'
import type { ForestTree, Severity, TreeGroup, WatchAlert } from '../../../../../shared/contract'
import { TopBar } from '../../../screens/TopBar'
import { useForest } from '../store'
import type { ForestHudProps, LiveScar } from '../types'
import { isAlert, markWatched } from './data'
import './forest.css'

const SEV_COLOR: Record<Severity, string> = { high: '#FF5A36', medium: '#E8B341', low: '#8A8F98' }
const SEV_TEXT: Record<Severity, string> = { high: 'High', medium: 'Medium', low: 'Low' }
/** Loader never hangs: if the world never reports ready (stub, low path, error), the HUD shows anyway. */
const READY_FALLBACK_MS = 6000

/** Server titles can carry verdict words; the forest shows neutral ones. */
const neutral = (t: string) =>
  t
    .replace(/fraud allegations?/gi, 'Consumer-watch mention')
    .replace(/\bfraud(ulent)?\b/gi, 'misconduct claim')
    .replace(/\bscam(s|mer)?\b/gi, 'complaint')
    .replace(/\b(clean|safe)\b/gi, 'no findings')

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
const year = (iso?: string) => (iso ? iso.slice(0, 4) : '—')
const hhmm = (d: Date) => d.toTimeString().slice(0, 5)
const isoDate = (iso: string) => iso.slice(0, 10)
/** Alerts injected by ?livetest (dev only) carry a visible 'test' tag. */
const isTest = (a: WatchAlert) => a.id.startsWith('al_livetest')

/** Rings with a medium or high scar count as changes; low ones do not. Live scars count too. */
function changesOf(t: ForestTree, live: LiveScar[]) {
  const ringChanges = t.rings.filter((r) => r.severity === 'high' || r.severity === 'medium').length
  const liveChanges = live.filter((s) => s.domain === t.domain && s.severity !== 'low').length
  return { captures: t.rings.length + live.filter((s) => s.domain === t.domain).length, changes: ringChanges + liveChanges }
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

function Sev({ s }: { s: Severity }) {
  return (
    <span className="forest-sev" style={{ color: SEV_COLOR[s], borderColor: SEV_COLOR[s] }}>
      {SEV_TEXT[s]}
    </span>
  )
}

function Info({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className={`forest-info-wrap ${className}`}>
      <button type="button" className="forest-info" aria-expanded={open} aria-label={label} onClick={() => setOpen((v) => !v)}>
        ⓘ
      </button>
      {open && (
        <span className="forest-pop" role="note">
          {children}
        </span>
      )}
    </span>
  )
}

/* ---------- 72 h clock ---------- */

function clock(dueBy: string, now: number): { text: string; tone: 'ok' | 'soon' | 'over' } {
  const left = Date.parse(dueBy) - now
  if (!Number.isFinite(left)) return { text: '', tone: 'ok' }
  if (left <= 0) {
    const over = -left
    const text = over < 3600_000 ? `overdue ${Math.max(1, Math.floor(over / 60_000))} min` : `overdue ${Math.floor(over / 3600_000)} h`
    return { text, tone: 'over' }
  }
  const s = Math.floor(left / 1000)
  const p = (n: number) => String(n).padStart(2, '0')
  return { text: `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)} left`, tone: left < 24 * 3600_000 ? 'soon' : 'ok' }
}

/* ---------- Alert rail ---------- */

function AlertRail({ alerts, onReview, phone, trees }: { alerts: WatchAlert[]; onReview: (a: WatchAlert) => void; phone: boolean; trees: Map<string, ForestTree> }) {
  const now = useNow()
  const select = useForest((s) => s.select)
  const [sheet, setSheet] = useState(false)
  const open = alerts.filter((a) => a.status === 'open').sort((a, b) => a.dueBy.localeCompare(b.dueBy))
  const reviewed = alerts.filter((a) => a.status === 'reviewed').slice(0, 3)
  if (!alerts.length) return null

  const list = (
    <>
      <p className="forest-mono forest-rail-head">
        <span>
          Open alerts <strong>{String(open.length).padStart(2, '0')}</strong>
        </span>
        <Info label="About the 72 h clock">
          Each alert starts a 72 h clock. Mastercard's merchant monitoring rules ask acquirers to start investigating a flagged merchant within 72
          hours. Review marks the alert as looked at.
        </Info>
      </p>
      {open.length === 0 && <p className="forest-rail-calm">No open alerts.</p>}
      <ol className="forest-alerts">
        {open.map((a) => {
          const c = clock(a.dueBy, now)
          return (
            <li key={a.id} className="forest-alert" data-alert={a.id}>
              <button
                type="button"
                className="forest-alert-main"
                onClick={() => {
                  select(a.domain)
                  setSheet(false)
                }}
              >
                <span className="forest-alert-top">
                  <Sev s={a.severity} />
                  <span className={`forest-mono forest-clock is-${c.tone}`}>{c.text}</span>
                </span>
                <span className="forest-alert-title">
                  {neutral(a.title)}
                  {isTest(a) && <span className="forest-test forest-mono">test</span>}
                </span>
                {trees.get(a.domain)?.companyName && <span className="forest-alert-name">{trees.get(a.domain)!.companyName}</span>}
                <span className="forest-mono forest-alert-domain">{a.domain}</span>
              </button>
              <button type="button" className="forest-review" onClick={() => onReview(a)}>
                Review
              </button>
            </li>
          )
        })}
      </ol>
      {reviewed.length > 0 && (
        <ul className="forest-reviewed forest-mono">
          {reviewed.map((a) => (
            <li key={a.id}>
              <span aria-hidden>✓</span>
              <span className="forest-reviewed-name">{trees.get(a.domain)?.companyName ?? a.domain}</span>
              <span>· reviewed</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )

  if (phone)
    return (
      <>
        <button type="button" className={`forest-chip forest-mono${open.length ? ' has-open' : ''}`} onClick={() => setSheet((v) => !v)} aria-expanded={sheet}>
          {open.length ? <i aria-hidden /> : null}
          {plural(open.length, 'new alert')}
        </button>
        {sheet && (
          <aside className="forest-rail is-sheet" aria-label="Alerts">
            <button type="button" className="forest-close" onClick={() => setSheet(false)}>
              Close
            </button>
            {list}
          </aside>
        )}
      </>
    )
  return (
    <aside className="forest-rail" aria-label="Alerts">
      {list}
    </aside>
  )
}

/* ---------- Tooltip ---------- */

function Tooltip({ trees }: { trees: Map<string, ForestTree> }) {
  const hover = useForest((s) => s.hover)
  const live = useForest((s) => s.liveScars)
  const el = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const tree = hover ? trees.get(hover.domain) : undefined
  useEffect(() => {
    if (!hover || !el.current) return setPos(null)
    const r = el.current.getBoundingClientRect()
    const pad = 12
    let x = hover.x + 16
    let y = hover.y + 16
    if (x + r.width > innerWidth - pad) x = hover.x - r.width - 16
    if (y + r.height > innerHeight - pad) y = hover.y - r.height - 16
    setPos({ x: Math.max(pad, x), y: Math.max(pad, y) })
  }, [hover, tree])
  if (!hover || !tree) return null
  const { captures, changes } = changesOf(tree, live)
  return (
    <div
      ref={el}
      className="forest-tip"
      role="tooltip"
      style={{ transform: pos ? `translate(${pos.x}px, ${pos.y}px)` : undefined, opacity: pos ? 1 : 0 }}
    >
      <p className="forest-mono forest-tip-domain">{tree.domain}</p>
      <p className="forest-mono">
        {plural(captures, 'capture')} · {plural(changes, 'change')}
      </p>
      <p className="forest-mono forest-tip-meta">First seen {year(tree.firstSeenAt ?? tree.rings[0]?.at)}</p>
    </div>
  )
}

/* ---------- Tree card (on select; stays until Esc / Back) ---------- */

/** Price of one fresh check, derived from the credit pack (never hardcoded). */
const CHECK_PRICE = `€${((CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION).toFixed(2)}`
const WATCH_PRICE = `€${MONITORING_PRICE_EUR.toFixed(2)}/month`

function TreeCard({ tree, source }: { tree: ForestTree; source: 'api' | 'fixture' }) {
  const select = useForest((s) => s.select)
  const live = useForest((s) => s.liveScars)
  const navigate = useNavigate()
  const [notice, setNotice] = useState(false)
  const [watch, setWatch] = useState<'idle' | 'busy' | 'error'>('idle')
  useEffect(() => {
    setNotice(false)
    setWatch('idle')
  }, [tree.domain])
  const { captures, changes } = changesOf(tree, live)
  const watched = tree.group === 'watching'
  const startWatching = async () => {
    setWatch('busy')
    try {
      const r = await fetch('/api/monitors', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ verificationId: tree.verificationId }),
      })
      if (!r.ok) return setWatch('error')
      const m: unknown = await r.json().catch(() => null)
      const since = m && typeof m === 'object' && typeof (m as { since?: unknown }).since === 'string' ? (m as { since: string }).since : undefined
      markWatched(tree.domain, since)
      setWatch('idle')
    } catch {
      setWatch('error')
    }
  }
  return (
    <aside className="forest-card" aria-label={tree.domain} data-forest-card>
      <p className="forest-mono forest-card-domain">{tree.domain}</p>
      {tree.companyName && <h2>{tree.companyName}</h2>}
      <dl className="forest-mono forest-card-facts">
        <div>
          <dt>Captures</dt>
          <dd>{captures}</dd>
        </div>
        <div>
          <dt>Changes</dt>
          <dd>{changes}</dd>
        </div>
        <div>
          <dt>First seen</dt>
          <dd>{tree.firstSeenAt ? isoDate(tree.firstSeenAt) : '—'}</dd>
        </div>
      </dl>
      {watched && tree.monitor && <p className="forest-mono forest-card-watch">Watching since {isoDate(tree.monitor.since)}</p>}
      {tree.topFlags.length > 0 ? (
        <ol className="forest-card-flags">
          {[...tree.topFlags]
            .sort((a, b) => a.at.localeCompare(b.at))
            .map((f, i) => (
              <li key={i}>
                <span className="forest-mono">{isoDate(f.at)}</span>
                <span>{neutral(f.title)}</span>
                <Sev s={f.severity} />
              </li>
            ))}
        </ol>
      ) : (
        <p className="forest-card-calm">No findings in {plural(tree.rings.length, 'capture')}.</p>
      )}
      <div className="forest-card-actions">
        <button type="button" className="forest-btn is-primary" data-open-rings onClick={() => advance(tree.domain)}>
          Open rings <kbd aria-hidden>↵</kbd>
        </button>
        <button type="button" className="forest-btn" data-check-again aria-expanded={notice} onClick={() => setNotice((v) => !v)}>
          Check again now
        </button>
      </div>
      {notice && (
        <div className="forest-notice" role="dialog" aria-label="Check again">
          <p>A fresh check uses 1 check credit ({CHECK_PRICE}).</p>
          <div>
            <button type="button" className="forest-btn is-primary" onClick={() => navigate(`/cases/new?domain=${encodeURIComponent(tree.domain)}`)}>
              Continue
            </button>
            <button type="button" className="forest-btn" data-cancel onClick={() => setNotice(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {!watched && (
        <p className="forest-card-service">
          <button
            type="button"
            className="forest-link"
            disabled={source === 'fixture' || watch === 'busy'}
            title={source === 'fixture' ? 'Available on the live site' : undefined}
            onClick={startWatching}
          >
            Watch this merchant · {WATCH_PRICE}
          </button>
          {watch === 'error' && <span className="forest-card-err">Could not start watching just now.</span>}
        </p>
      )}
      <button type="button" className="forest-back" onClick={() => select(null)}>
        Back to the forest
      </button>
    </aside>
  )
}

/* ---------- Two-step open and the hand-over to the tree view ---------- */

/** Enter, "Open rings", double-click: the first press selects (fly-in + card); pressed again on the selected tree it
 *  hands over (WORLD dissolves the other trees, the veil comes up, /wow opens on that tree). */
function advance(domain: string | null | undefined) {
  if (!domain) return
  const st = useForest.getState()
  if (st.leaving) return
  if (st.selected !== domain) {
    st.setFocus(domain)
    st.select(domain)
  } else st.setLeaving(domain)
}

const SAVED_KEY = 'tervas.forest.selected'
const readSaved = () => {
  try {
    return sessionStorage.getItem(SAVED_KEY)
  } catch {
    return null
  }
}
const writeSaved = (d: string | null) => {
  try {
    if (d) sessionStorage.setItem(SAVED_KEY, d)
    else sessionStorage.removeItem(SAVED_KEY)
  } catch {
    /* storage blocked: Back just opens the forest unselected */
  }
}

/** Warm what /wow will read for this tree while the user looks at the card, so it is ready under the veil: the tree
 *  view's chunk, its 3D scene module, the case's static run and the case list (kept in memory there, so /wow mounts
 *  with the story in hand and draws in its first commit). */
const warmed = new Set<string>()
function prefetchCase(tree: ForestTree) {
  if (warmed.has(tree.verificationId)) return
  warmed.add(tree.verificationId)
  void import('../../index.tsx').then((m) => m.preloadCase(tree.verificationId)).catch(() => {})
}

const LEAVE_VEIL_MS = 750
const LEAVE_GO_MS = 1000

function useHandOver(trees: Map<string, ForestTree>, ready: boolean, reducedMotion: boolean) {
  const navigate = useNavigate()
  const leaving = useForest((s) => s.leaving)
  const openRequest = useForest((s) => s.openRequest)
  const selected = useForest((s) => s.selected)
  const [veil, setVeil] = useState(false)
  const saved = useRef<string | null>(null)

  // Mount: clear a hand-over left from the last visit, remember the tree to restore, keep the selection in storage.
  useEffect(() => {
    const st = useForest.getState()
    st.setLeaving(null)
    st.requestOpen(null)
    saved.current = readSaved()
    if (st.selected) st.select(null)
    const unsub = useForest.subscribe((s, p) => s.selected !== p.selected && writeSaved(s.selected))
    return () => {
      unsub()
      useForest.getState().setLeaving(null)
    }
  }, [])

  // Back from the tree view: the same tree selected, its card open (after the world stands, so it flies there).
  useEffect(() => {
    const d = saved.current
    // The API's trees may arrive after the fixture: wait until the saved tree is in the forest.
    if (!ready || !d || !trees.has(d)) return
    saved.current = null
    const t = window.setTimeout(() => {
      const st = useForest.getState()
      st.setFocus(d)
      st.select(d)
    }, 250)
    return () => clearTimeout(t)
  }, [ready, trees])

  // Double-click in the world (openRequest) takes the same two steps.
  useEffect(() => {
    if (!openRequest) return
    useForest.getState().requestOpen(null)
    advance(openRequest)
  }, [openRequest])

  useEffect(() => {
    const t = selected ? trees.get(selected) : undefined
    if (t) prefetchCase(t)
  }, [selected, trees])

  useEffect(() => {
    if (!leaving) return setVeil(false)
    const tree = trees.get(leaving.domain)
    const veilAt = reducedMotion ? 0 : LEAVE_VEIL_MS
    const goAt = reducedMotion ? 260 : LEAVE_GO_MS
    // With a WebGL canvas to freeze, no veil: the forest's last frame is held over the route change and crossfades
    // into /wow's first tree frame (seamFreeze). The veil element stays (transparent) to block input meanwhile.
    const canvas = document.querySelector<HTMLCanvasElement>('.forest-root canvas')
    const t1 = canvas ? 0 : window.setTimeout(() => setVeil(true), veilAt)
    let gone = false
    const t2 = window.setTimeout(() => {
      if (!tree) return useForest.getState().setLeaving(null)
      writeSaved(tree.domain)
      const go = () => !gone && navigate(`/wow?case=${encodeURIComponent(tree.verificationId)}&from=forest`)
      if (canvas) void freezeCanvas(canvas).then(go)
      else go()
    }, goAt)
    return () => {
      gone = true
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [leaving, trees, navigate, reducedMotion])

  return { leaving: !!leaving, veil }
}

/* ---------- Companies sidebar ---------- */

const SIDEBAR_GROUPS: { key: string; label: string; groups: TreeGroup[] }[] = [
  { key: 'watching', label: 'Watching', groups: ['watching'] },
  { key: 'case', label: 'Open cases', groups: ['case'] },
  { key: 'warned', label: 'On a regulator warning list', groups: ['warned'] },
  { key: 'licensed', label: 'Licensed firms', groups: ['licensed', 'young_licensed'] },
]

type Section = { key: string; label: string; trees: ForestTree[] }

function sectionsOf(trees: ForestTree[], filter: string): Section[] {
  const q = filter.trim().toLowerCase()
  const match = (t: ForestTree) => !q || t.domain.toLowerCase().includes(q) || (t.companyName ?? '').toLowerCase().includes(q)
  return SIDEBAR_GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    trees: trees.filter((t) => g.groups.includes(t.group) && match(t)).sort((a, b) => (a.companyName ?? a.domain).localeCompare(b.companyName ?? b.domain)),
  }))
}

/** Up to five dots, one per scarred ring, most severe first. */
function dotsOf(t: ForestTree): Severity[] {
  const order: Severity[] = ['high', 'medium', 'low']
  return order.flatMap((s) => t.rings.filter((r) => r.severity === s).map(() => s)).slice(0, 5)
}

function Sidebar({ sections, phone, open, setOpen, filter, setFilter, total }: {
  sections: Section[]
  phone: boolean
  open: boolean
  setOpen: (v: boolean) => void
  filter: string
  setFilter: (v: string) => void
  total: number
}) {
  const focus = useForest((s) => s.focus)
  const selected = useForest((s) => s.selected)
  const live = useForest((s) => s.liveScars)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const d = focus ?? selected
    if (!d || !list.current) return
    list.current.querySelector<HTMLElement>(`[data-row="${CSS.escape(d)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [focus, selected])
  const pick = (d: string) => {
    const st = useForest.getState()
    st.setFocus(d)
    st.select(d)
    if (phone) setOpen(false)
  }
  const body = (
    <div className="forest-side-body" ref={list}>
      <input
        className="forest-filter"
        type="search"
        placeholder="Filter companies"
        aria-label="Filter companies"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setFilter('')
            ;(e.target as HTMLInputElement).blur()
          }
        }}
      />
      {sections.map((s) =>
        s.trees.length === 0 ? null : (
          <section key={s.key} className="forest-side-group" data-group={s.key}>
            <h3 className="forest-mono">
              {s.label} <span>{s.trees.length}</span>
            </h3>
            <ul>
              {s.trees.map((t) => {
                const { captures, changes } = changesOf(t, live)
                const cls = `${t.domain === selected ? ' is-selected' : ''}${t.domain === focus ? ' is-focus' : ''}`
                return (
                  <li key={t.domain}>
                    <button
                      type="button"
                      className={`forest-row${cls}`}
                      data-row={t.domain}
                      aria-current={t.domain === selected ? 'true' : undefined}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && useForest.getState().setFocus(t.domain)}
                      onClick={() => pick(t.domain)}
                    >
                      <span className="forest-row-name">{t.companyName ?? t.domain}</span>
                      <span className="forest-row-meta forest-mono">
                        {captures} · {changes}
                        <span className="forest-dots" aria-hidden>
                          {dotsOf(t).map((sv, i) => (
                            <i key={i} style={{ background: SEV_COLOR[sv] }} />
                          ))}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ),
      )}
    </div>
  )
  if (phone)
    return (
      <>
        <button type="button" className="forest-chip forest-chip-left forest-mono" aria-expanded={open} onClick={() => setOpen(!open)}>
          Companies {total}
        </button>
        {open && (
          <aside className="forest-side is-sheet" aria-label="Companies">
            <button type="button" className="forest-close" onClick={() => setOpen(false)}>
              Close
            </button>
            <p className="forest-mono forest-side-head">Companies {total}</p>
            {body}
          </aside>
        )}
      </>
    )
  return (
    <aside className={`forest-side${open ? '' : ' is-collapsed'}`} aria-label="Companies">
      <button type="button" className="forest-side-toggle forest-mono" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>
          Companies <strong>{total}</strong>
        </span>
        <span className="forest-side-hint">captures · changes</span>
        <span aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && body}
    </aside>
  )
}

/** ↑/↓ move focus through the sidebar order, ←/→ jump between groups, Enter zooms in then opens, Esc deselects. */
function useKeys(sections: Section[]) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const st0 = useForest.getState()
      // The hand-over is one motion: no input until /wow opens.
      if (st0.leaving) {
        e.preventDefault()
        return
      }
      // Enter on a sidebar row: first selects that tree, again hands over (a clicked row keeps keyboard focus).
      const row = t?.closest<HTMLElement>('[data-row]')
      if (e.key === 'Enter' && row?.dataset.row && !(e.metaKey || e.ctrlKey || e.altKey)) {
        e.preventDefault()
        advance(row.dataset.row)
        return
      }
      // Enter in the filter box opens the focused tree, else the first match.
      if (e.key === 'Enter' && t?.getAttribute('aria-label') === 'Filter companies') {
        const first = sections.find((s) => s.trees.length)?.trees[0]?.domain
        const d = st0.focus ?? first ?? st0.selected
        if (d) {
          e.preventDefault()
          advance(d)
        }
        return
      }
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const st = useForest.getState()
      if (e.key === 'Escape') {
        st.select(null)
        return
      }
      const order = sections.flatMap((s) => s.trees.map((x) => x.domain))
      if (!order.length) return
      const cur = st.focus ?? st.selected
      const i = cur ? order.indexOf(cur) : -1
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const d = e.key === 'ArrowDown' ? 1 : -1
        const next = i < 0 ? (d > 0 ? 0 : order.length - 1) : Math.min(order.length - 1, Math.max(0, i + d))
        st.setFocus(order[next])
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const groups = sections.filter((s) => s.trees.length)
        const g = cur ? groups.findIndex((s) => s.trees.some((x) => x.domain === cur)) : -1
        const ng = g < 0 ? 0 : Math.min(groups.length - 1, Math.max(0, g + (e.key === 'ArrowRight' ? 1 : -1)))
        st.setFocus(groups[ng].trees[0].domain)
      } else if (e.key === 'Enter') {
        // A focused button keeps its own Enter (Review, Open rings, Continue...).
        if (t && (t.tagName === 'BUTTON' || t.tagName === 'A')) return
        const d = st.focus ?? st.selected
        if (d) {
          e.preventDefault()
          advance(d)
        }
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [sections])
}

/* ---------- LIVE line ---------- */

function LiveLine({ live, source, watching, alerts, trees }: { live: boolean; source: 'api' | 'fixture'; watching: number; alerts: WatchAlert[]; trees: Map<string, ForestTree> }) {
  const scars = useForest((s) => s.liveScars)
  const now = useNow()
  const latest = scars[scars.length - 1]
  const fresh = latest && performance.now() - latest.arrivedAt < 8000
  const last = alerts.reduce<string | null>((m, a) => (!m || a.at > m ? a.at : m), null)
  void now
  if (fresh) {
    const name = trees.get(latest.domain)?.companyName
    return (
      <div className="forest-live-block" aria-live="polite">
        <p className="forest-live forest-mono is-fresh">
          <i aria-hidden />
          <span>LIVE ·</span>
          <span className="forest-live-domain">{name ?? latest.domain}</span>
          <span>changed · {hhmm(new Date(latest.at))}</span>
        </p>
        {name && <p className="forest-live-sub forest-mono">{latest.domain}</p>}
      </div>
    )
  }
  if (live)
    return (
      <p className="forest-live forest-mono" aria-live="polite">
        <i aria-hidden />
        LIVE · watching {plural(watching, 'merchant')}
        {last ? ` · last alert ${hhmm(new Date(last))}` : ''}
      </p>
    )
  if (source === 'fixture') return <p className="forest-live forest-mono is-sample">Sample data</p>
  return null
}

/* ---------- Loading ---------- */

function Loading() {
  const readyAt = useForest((s) => s.readyAt)
  const [timedOut, setTimedOut] = useState(false)
  const [gone, setGone] = useState(false)
  const ready = !!readyAt || timedOut
  useEffect(() => {
    const t = window.setTimeout(() => setTimedOut(true), READY_FALLBACK_MS)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (!ready) return
    const t = window.setTimeout(() => setGone(true), 260)
    return () => clearTimeout(t)
  }, [ready])
  if (gone) return null
  return (
    <div className={`forest-loading${ready ? ' is-done' : ''}`} data-wow-loading>
      <div className="forest-loading-trees" aria-hidden>
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <p className="forest-mono">Growing the forest</p>
    </div>
  )
}

function useHudReady() {
  const readyAt = useForest((s) => s.readyAt)
  const [late, setLate] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), READY_FALLBACK_MS)
    return () => clearTimeout(t)
  }, [])
  return !!readyAt || late
}

function usePhone() {
  const q = '(max-width: 720px)'
  const [phone, setPhone] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => setPhone(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return phone
}

/* ---------- The HUD ---------- */

export default function ForestHud({ data, reducedMotion }: ForestHudProps) {
  const phone = usePhone()
  const ready = useHudReady()
  const trees = useMemo(() => new Map(data.forest.trees.map((t) => [t.domain, t])), [data.forest])
  const handOver = useHandOver(trees, ready, reducedMotion)
  const selected = useForest((s) => s.selected)
  const card = selected ? trees.get(selected) ?? null : null
  const [filter, setFilter] = useState('')
  const sections = useMemo(() => sectionsOf(data.forest.trees, filter), [data.forest, filter])
  useKeys(sections)
  const [sideOpen, setSideOpen] = useState(() => !matchMedia('(max-width: 720px)').matches)

  // Reviews made here, laid over the data's alerts (the server's answer when it has one, else a local mark).
  const [reviewedHere, setReviewedHere] = useState<Record<string, WatchAlert>>({})
  const alerts = useMemo(() => data.alerts.map((a) => reviewedHere[a.id] ?? a), [data.alerts, reviewedHere])
  const review = async (a: WatchAlert) => {
    setReviewedHere((m) => ({ ...m, [a.id]: { ...a, status: 'reviewed' } }))
    try {
      const r = await fetch(`/api/watchlist/alerts/${encodeURIComponent(a.id)}/review`, { method: 'POST' })
      if (r.ok) {
        const v: unknown = await r.json()
        if (isAlert(v)) setReviewedHere((m) => ({ ...m, [a.id]: v }))
      }
    } catch {
      /* endpoint not there yet: the local mark stands */
    }
  }


  const watching = data.forest.trees.filter((t) => t.group === 'watching').length
  const openAlerts = alerts.filter((a) => a.status === 'open').length

  return (
    <div className={`forest-hud${reducedMotion ? ' is-still' : ''}${ready ? ' is-ready' : ''}${handOver.leaving ? ' is-leaving' : ''}`}>
      <div className="forest-topshade" aria-hidden />
      {/* The site's shared top bar (Screens lane), held over the canvas; the wrapper carries the gate's way-back mark. */}
      <div className="forest-topbar" data-wow-back>
        <TopBar />
      </div>

      <section className="forest-headline" aria-label="Forest">
        <h1>The forest</h1>
        <p className="forest-mono forest-values">
          <span>{plural(data.forest.trees.length, 'company', 'companies')}</span>
          <span>{watching} watched</span>
          {/* Alerts are monitoring changes on watched sites, not the "Open cases" group: the label says which. */}
          <span className={openAlerts ? 'is-alert' : undefined}>{plural(openAlerts, 'new alert')}{phone ? '' : ' on watched sites'}</span>
          <Info label="What the forest shows" className="is-page">
            <span className="forest-pop-lines">
              <span>A tree is one company Tervas has checked.</span>
              <span>A ring is one capture of its website, oldest at the core.</span>
              <span>A scar is a ring where the site changed. Taller trees have a longer web history.</span>
              <span>Front row: merchants we watch. Then open cases, then firms from the evaluation (regulator-warned and licensed).</span>
              <span>Captures: Keenable Time Machine. Firms: the evaluation file. Watched merchants: Keenable Monitors, which raise an alert and grow a new scar when the site changes.</span>
              {data.source === 'fixture' && <span>Showing the committed sample until the server answers.</span>}
            </span>
          </Info>
        </p>
        <LiveLine live={data.live} source={data.source} watching={watching} alerts={alerts} trees={trees} />
        <Link to="/sweep" className="forest-sweep">
          Check your whole merchant list →
        </Link>
      </section>

      <Sidebar
        sections={sections}
        phone={phone}
        open={sideOpen}
        setOpen={setSideOpen}
        filter={filter}
        setFilter={setFilter}
        total={data.forest.trees.length}
      />

      <div className="forest-legend forest-mono" aria-label="Scar colours">
        <span>
          <i style={{ background: SEV_COLOR.high }} /> High
        </span>
        <span>
          <i style={{ background: SEV_COLOR.medium }} /> Medium
        </span>
        <span>
          <i style={{ background: SEV_COLOR.low }} /> Low
        </span>
      </div>

      <div className="forest-hint" data-wow-hint>
        {phone ? (
          <span>Drag to turn · Tap a tree</span>
        ) : (
          <>
            <span>Drag to turn</span>
            <span>Click a tree</span>
            <span>
              <kbd>↑↓</kbd> choose · <kbd>Enter</kbd> zoom in · <kbd>Enter</kbd> again open
            </span>
          </>
        )}
      </div>

      {!card && <AlertRail alerts={alerts} onReview={review} phone={phone} trees={trees} />}
      {card && <TreeCard tree={card} source={data.source} />}
      <Tooltip trees={trees} />
      <Loading />
      {handOver.leaving && <div className={`forest-veil${handOver.veil ? ' is-on' : ''}`} data-forest-veil aria-hidden />}
    </div>
  )
}
