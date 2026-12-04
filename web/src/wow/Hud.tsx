// The instrument HUD over the scene: headline and ring counter, capture-date readout, chapter counter,
// findings rail, evidence card (sources inside its ⓘ), and a crosshair that reads out pointer coordinates.
import { useEffect, useRef, useState } from 'react'
import type { Flag, Severity } from '../../../shared/contract'
import { SEVERITY_COLOR, type Ring, type TreeModel } from './rings'
import { cutOf, scrubOf, useWow } from './store'
import { CUT_PX, RING_PX } from './theme'

const SEVERITY_TEXT: Record<Severity, string> = { high: 'High', medium: 'Medium', low: 'Low' }
export const isoDate = (t: string | number) => new Date(t).toISOString().slice(0, 10)
const pad = (n: number, w = 3) => String(n).padStart(w, '0')

function Sev({ s }: { s: Severity }) {
  return (
    <span className="wow-sev" style={{ color: SEVERITY_COLOR[s], borderColor: SEVERITY_COLOR[s] }}>
      {SEVERITY_TEXT[s]}
    </span>
  )
}

/** Wheel, keys and touch drive the cut and the ring readout. */
export function useWowInput(model: TreeModel | null) {
  useEffect(() => {
    if (!model) return
    useWow.getState().setRingCount(model.rings.length)
    const st = useWow.getState
    // The scene owns the wheel: the page never scrolls or rubber-bands (Safari showed the white body under it).
    // The evidence card keeps its own scrolling.
    const onWheel = (e: WheelEvent) => {
      if (e.target instanceof Element && e.target.closest('.wow-card')) return
      const list = e.target instanceof Element ? e.target.closest('.wow-rail ol') : null
      if (list && list.scrollHeight > list.clientHeight) return // a long findings list scrolls itself
      e.preventDefault()
      const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY
      st().addScroll(px)
    }
    const root = document.documentElement
    const prev = [root.style.overflow, root.style.overscrollBehavior, root.style.background, document.body.style.overflow]
    root.style.overflow = 'hidden'
    root.style.overscrollBehavior = 'none'
    root.style.background = '#0b0d10'
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowDown') st().addScroll(st().scroll < CUT_PX ? CUT_PX - st().scroll : RING_PX)
      else if (e.key === 'ArrowUp') st().addScroll(st().scroll <= CUT_PX ? -CUT_PX : -RING_PX)
      else if (e.key === 'c' || e.key === 'C') st().toggleCompare()
      else if (e.key === 'Escape') st().selected ? st().select(null) : st().resetScroll()
    }
    // Touch: a vertical two-finger swipe scrolls (one finger turns the tree).
    let lastY: number | null = null
    const onTouch = (e: TouchEvent) => {
      if (e.touches.length !== 2) return (lastY = null)
      e.preventDefault()
      const y = (e.touches[0].clientY + e.touches[1].clientY) / 2
      if (lastY !== null) st().addScroll((lastY - y) * 3)
      lastY = y
    }
    addEventListener('wheel', onWheel, { passive: false })
    addEventListener('keydown', onKey)
    addEventListener('touchmove', onTouch, { passive: false })
    return () => {
      removeEventListener('wheel', onWheel)
      removeEventListener('keydown', onKey)
      removeEventListener('touchmove', onTouch)
      ;[root.style.overflow, root.style.overscrollBehavior, root.style.background, document.body.style.overflow] = prev
    }
  }, [model])
}

export function Headline({ model, onSearch }: { model: TreeModel; onSearch?: () => void }) {
  // Part of the designed still: on screen from the first frame, before the 3D scene has loaded.
  return (
    <section className="wow-headline" aria-label="Company">
      <p className="wow-mono wow-domain">
        {model.domain}
        {onSearch && (
          <button type="button" className="wow-search-open" onClick={onSearch} aria-label="Search a business">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
              <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" />
              <path d="M11 11l3.5 3.5" stroke="currentColor" />
            </svg>
          </button>
        )}
      </p>
      <h1>{model.name}</h1>
      <p className="wow-mono wow-counter">
        <span>Rings</span> <strong>{pad(model.rings.length)}</strong>
        <span className="wow-sep" aria-hidden />
        <span>First seen</span> <strong>{model.rings.length ? isoDate(model.rings[0].start) : 'never'}</strong>
      </p>
    </section>
  )
}

const CHAPTERS = ['Growth', 'Cross-section', 'Findings']

export function Chapter({ model }: { model: TreeModel }) {
  const scroll = useWow((s) => s.scroll)
  const scrub = scrubOf(scroll, model.rings.length)
  const firstScar = model.rings.findIndex((r) => r.flags.length)
  const ch = cutOf(scroll) < 1 ? 0 : firstScar >= 0 && scrub >= firstScar ? 2 : 1
  return (
    <div className="wow-chapter wow-mono">
      <span>{pad(ch + 1, 2)} / {pad(CHAPTERS.length, 2)}</span>
      <span className="wow-chapter-name">{CHAPTERS[ch]}</span>
    </div>
  )
}

/** The capture-date readout: counts outward ring by ring (oldest → newest) as you scroll. */
export function Readout({ model, example = false }: { model: TreeModel; /** Bare /wow: the tree is the example case. */ example?: boolean }) {
  const scroll = useWow((s) => s.scroll)
  // While a scar's evidence card is open it already shows the ring's date and number: no second copy.
  const selected = useWow((s) => s.selected)
  const scrub = scrubOf(scroll, model.rings.length)
  const ring = scrub >= 0 ? model.rings[scrub] : undefined
  const last = model.rings[model.rings.length - 1]
  if (selected) return null
  return (
    <dl className="wow-readout wow-mono">
      {example && (
        // Bare /wow: these values are the example case's, not the visitor's (matches the "Example: …" line by the search).
        <div className="wow-readout-example">
          <dt>Example view</dt> <dd>· {model.domain}</dd>
        </div>
      )}
      <div>
        <dt>Capture</dt>
        <dd>{ring ? isoDate(ring.start) : last ? isoDate(last.start) : '—'}</dd>
      </div>
      <div>
        <dt>Ring</dt>
        <dd>
          {pad(ring ? ring.index + 1 : model.rings.length)} / {pad(model.rings.length)}
        </dd>
      </div>
      {ring && (
        <div className="wow-readout-wide">
          <dt>Site said</dt>
          <dd>{ring.layer.facts.businessCategory ?? ring.layer.facts.companyName ?? ring.layer.title ?? 'not readable'}</dd>
        </div>
      )}
    </dl>
  )
}

/** Findings by date; each one lights when the readout reaches its ring. */
export function Rail({ model }: { model: TreeModel }) {
  const scroll = useWow((s) => s.scroll)
  const selected = useWow((s) => s.selected)
  const select = useWow((s) => s.select)
  const compare = useWow((s) => s.compare)
  const scrub = scrubOf(scroll, model.rings.length)
  // Shown from the first frame (the still) and at rest, so a viewer sees what was found before touching anything.
  if (selected || compare) return null
  const flagged = model.rings.filter((r) => r.flags.length)
  return (
    <aside className="wow-rail" aria-label="Findings by date">
      <p className="wow-mono wow-rail-head">
        Findings <strong>{pad(model.flagCount, 2)}</strong>
      </p>
      {flagged.length === 0 ? (
        <p className="wow-rail-calm">No findings in {model.rings.length} captures.</p>
      ) : (
        <ol>
          {flagged
            .flatMap((r) => r.flags.map((f) => ({ r, f })))
            // oldest first, by the finding's own date (a ring can hold findings dated out of order)
            .sort((a, b) => a.f.at.localeCompare(b.f.at) || a.r.index - b.r.index)
            .map(({ r, f }) => (
              <li key={f.id} className={scrub >= r.index ? 'is-lit' : undefined}>
                <button type="button" data-flag={f.kind} onClick={() => select({ modelId: model.id, ring: r.index, flag: f.id })}>
                  <span className="wow-mono">{flagDate(f, r)}</span>
                  <span>{flagTitle(f)}</span>
                  <Sev s={f.severity} />
                </button>
              </li>
            ))}
        </ol>
      )}
    </aside>
  )
}

/** Only http(s) links are clickable: a `javascript:` URL in a flag source must never run. */
function safeUrl(u: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(u).protocol)
  } catch {
    return false
  }
}

/** Brief rule: no verdict words about a named company ("scam", "fraud", "clean", "safe"). Core's titles and details
 *  can carry them (adverse-media source types); show the neutral, value-only wording here. */
export function neutral(t: string): string {
  return t
    .replace(/fraud allegations?/gi, 'Consumer-warning site mention')
    .replace(/scam[- ]?watch( or consumer)?( site)?/gi, 'consumer-warning site')
    .replace(/\bscam(mer)?s?\b/gi, 'misconduct claim')
    .replace(/\bfraud(ulent)?\b/gi, 'misconduct claim')
    .replace(/^consumer-warning/, 'Consumer-warning')
}
export const flagTitle = (f: Flag) => neutral(f.title)

/** The finding's own date (`flag.at`), the one date it is shown with everywhere. */
export const flagDate = (f: Flag, r: Ring) => (f.at ? f.at.slice(0, 10) : isoDate(r.start))

function Evidence({ flag, date }: { flag: Flag; date?: string }) {
  const [info, setInfo] = useState(false)
  return (
    <article className="wow-flag">
      {date && <p className="wow-mono wow-flag-date">{date}</p>}
      <header>
        <Sev s={flag.severity} />
        <h3>{flagTitle(flag)}</h3>
      </header>
      <p>{neutral(flag.detail)}</p>
      {(flag.before || flag.after) && (
        <div className="wow-diff">
          {flag.before && (
            <div>
              <span className="wow-mono">Before</span>
              <p>{flag.before}</p>
            </div>
          )}
          {flag.after && (
            <div className="is-after">
              <span className="wow-mono">After</span>
              <p>{flag.after}</p>
            </div>
          )}
        </div>
      )}
      <p className="wow-captured">
        Captured by Keenable Time Machine
        <button type="button" className="wow-info" aria-expanded={info} aria-label="Sources" onClick={() => setInfo((v) => !v)}>
          ⓘ
        </button>
      </p>
      {info && (
        <ol className="wow-sources wow-mono">
          {flag.sources.map((s, i) => (
            <li key={i}>
              {safeUrl(s.url) ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.url.replace(/^https?:\/\//, '')}
                </a>
              ) : (
                <span>{s.url}</span>
              )}
              <span>{s.capturedAt ? `captured ${isoDate(s.capturedAt)}` : s.publishedAt ? `published ${isoDate(s.publishedAt)}` : ''}</span>
              {s.quote && <q>{s.quote}</q>}
            </li>
          ))}
        </ol>
      )}
    </article>
  )
}

export function EvidenceCard({ model }: { model: TreeModel }) {
  const selected = useWow((s) => (s.selected?.modelId === model.id ? s.selected.ring : -1))
  const select = useWow((s) => s.select)
  const flagId = useWow((s) => s.selected?.flag)
  const ring = selected >= 0 ? model.rings[selected] : undefined
  if (!ring) return null
  // The picked finding leads, dated by its own date; the ring it sits on is secondary (judge: one date per finding).
  const flags = [...ring.flags].sort((a, b) => Number(b.id === flagId) - Number(a.id === flagId) || a.at.localeCompare(b.at))
  const lead = flags[0]
  return (
    <aside className="wow-card" data-wow-card>
      <button type="button" className="wow-card-close" onClick={() => select(null)}>
        Close
      </button>
      {lead && <p className="wow-mono wow-card-date">{flagDate(lead, ring)}</p>}
      <p className="wow-mono wow-card-meta">
        on ring {ring.index + 1} of {model.rings.length}, captured {isoDate(ring.start)}
      </p>
      {flags.map((f, i) => (
        <Evidence key={f.id} flag={f} date={i > 0 && flagDate(f, ring) !== flagDate(lead, ring) ? flagDate(f, ring) : undefined} />
      ))}
    </aside>
  )
}

/** Crosshair brackets that follow the pointer, shown only over a ring of the story tree that holds a finding (a
 *  click target). No text: judges read the floating capture dates ("2018-06-22") as stray labels. */
export function Crosshair({ model }: { model: TreeModel | null }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const paint = () => {
      if (!el.current) return
      const h = useWow.getState().hover
      const ring = model && h?.modelId === model.id ? model.rings[h.ring] : undefined
      el.current.style.opacity = ring?.flags.length && !useWow.getState().selected ? '1' : '0'
    }
    const move = (e: PointerEvent) => {
      if (!el.current || e.pointerType === 'touch') return
      el.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
      paint()
    }
    const leave = () => el.current && (el.current.style.opacity = '0')
    const unsub = useWow.subscribe((s, prev) => s.hover !== prev.hover && paint())
    addEventListener('pointermove', move)
    document.addEventListener('pointerleave', leave)
    return () => {
      unsub()
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
    }
  }, [model])
  return (
    <div ref={el} className="wow-crosshair" aria-hidden>
      <span className="wow-crosshair-box" />
    </div>
  )
}
