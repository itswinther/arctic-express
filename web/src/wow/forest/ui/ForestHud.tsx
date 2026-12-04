// INTERACTION lane: the DOM over the forest. Nav, headline, hover tooltip, legend, alert rail with the 72 h clock,
// LIVE line, tree card (when a tree has no frozen case to open), page ⓘ, loading state and control hint.
// Values, never verdicts. Pointer events only on controls: the canvas underneath owns drag, hover and click.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ForestTree, Severity, WatchAlert } from '../../../../../shared/contract'
import { BRAND } from '../../../app/brand'
import { useForest } from '../store'
import type { ForestHudProps, LiveScar } from '../types'
import { isAlert } from './data'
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
          {plural(open.length, 'open alert')}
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

/* ---------- Tree card (no frozen case to open) ---------- */

function TreeCard({ tree }: { tree: ForestTree }) {
  const select = useForest((s) => s.select)
  const live = useForest((s) => s.liveScars)
  const { captures, changes } = changesOf(tree, live)
  return (
    <aside className="forest-card" aria-label={tree.domain}>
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
      {tree.topFlags.length > 0 ? (
        <ol className="forest-card-flags">
          {tree.topFlags.map((f, i) => (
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
      <button type="button" className="forest-back" onClick={() => select(null)}>
        Back to the forest
      </button>
    </aside>
  )
}

/** The frozen cases (GET /api/cases, always 200): membership decides "open in the tree view" without 404 probes. */
let caseIds: Promise<Set<string>> | null = null
const frozenCaseIds = () =>
  (caseIds ??= fetch('/api/cases', { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : []))
    .then((l: unknown) => new Set(Array.isArray(l) ? l.map((c: { id?: unknown }) => String(c?.id)) : []))
    .catch(() => new Set<string>()))

/** When WORLD reports the fly-in finished: open the tree view if the tree has a case, else show the card.
 *  A frozen case opens directly. A watched merchant or open case that is a live run (not frozen) is looked up by id,
 *  only when the data comes from the API (fixture ids are not real runs, and evaluated firms are never cases). */
function useArrival(trees: Map<string, ForestTree>, source: 'api' | 'fixture') {
  const arrived = useForest((s) => s.arrived)
  const navigate = useNavigate()
  const [card, setCard] = useState<ForestTree | null>(null)
  useEffect(() => {
    setCard(null)
    const tree = arrived ? trees.get(arrived) : undefined
    if (!tree) return
    let alive = true
    const id = tree.verificationId
    const open = (ok: boolean) => {
      if (!alive) return
      if (ok) navigate(`/wow?case=${encodeURIComponent(id)}`)
      else setCard(tree)
    }
    frozenCaseIds().then(async (ids) => {
      if (ids.has(id)) return open(true)
      if (source !== 'api' || (tree.group !== 'watching' && tree.group !== 'case')) return open(false)
      const ok = await fetch(`/api/cases/${encodeURIComponent(id)}`, { headers: { accept: 'application/json' } })
        .then((r) => r.ok)
        .catch(() => false)
      open(ok)
    })
    return () => void (alive = false)
  }, [arrived, trees, navigate, source])
  return card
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
  const select = useForest((s) => s.select)
  const trees = useMemo(() => new Map(data.forest.trees.map((t) => [t.domain, t])), [data.forest])
  const card = useArrival(trees, data.source)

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') select(null)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [select])

  const watching = data.forest.trees.filter((t) => t.group === 'watching').length
  const openAlerts = alerts.filter((a) => a.status === 'open').length

  return (
    <div className={`forest-hud${reducedMotion ? ' is-still' : ''}${ready ? ' is-ready' : ''}`}>
      <div className="forest-topshade" aria-hidden />
      <nav className="forest-nav" aria-label="Site">
        <Link to="/" className="forest-wordmark" data-wow-back aria-label={`${BRAND}, back to start`}>
          <img src="/brand/tervas-logo.png" alt={BRAND} />
        </Link>
        <Link to="/cases/new">Check a website</Link>
        <Link to="/wow">Tree view</Link>
        <Link to="/forest" aria-current="page">
          Forest
        </Link>
        <Link to="/proof">Proof</Link>
      </nav>

      <section className="forest-headline" aria-label="Forest">
        <h1>The forest</h1>
        <p className="forest-mono forest-values">
          <span>{plural(data.forest.trees.length, 'company', 'companies')}</span>
          <span>{watching} watched</span>
          <span className={openAlerts ? 'is-alert' : undefined}>{plural(openAlerts, 'open alert')}</span>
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
      </section>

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
            <span>Hover a tree</span>
            <span>Click to open its rings</span>
          </>
        )}
      </div>

      {!card && <AlertRail alerts={alerts} onReview={review} phone={phone} trees={trees} />}
      {card && <TreeCard tree={card} />}
      <Tooltip trees={trees} />
      <Loading />
    </div>
  )
}
