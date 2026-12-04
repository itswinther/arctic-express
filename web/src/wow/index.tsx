// /wow: each company is a tree; its rings are the captures of its website, scarred rings are the findings.
// Reads frozen cases from GET /api/cases and falls back to the hand-written fixture, so it always cold-opens.
import '@fontsource/inter-tight/800.css'
import '@fontsource/inter-tight/900.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import { Link } from 'react-router-dom'
import { BRAND } from '../app/brand'
import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Verification } from '../../../shared/contract'
import { cleanCase, fixtureCases } from './fixture'
import { toTreeModel, type TreeModel } from './rings'
import { useReducedMotion } from './useReducedMotion'
import { useWow } from './store'
import { CUT_PX, RING_PX } from './theme'
import { Crosshair, EvidenceCard, Headline, Rail, Readout, useWowInput } from './Hud'
import './wow.css'

// three.js and the scene load behind the designed still (headline and findings rail are plain DOM).
const loadScene = () => import('./Scene')
const Scene = lazy(loadScene)

export { CoreSample } from './CoreSample'

function useCases(): Verification[] | null {
  const [cases, setCases] = useState<Verification[] | null>(null)
  useEffect(() => {
    void loadScene() // fetch three.js and the scene in parallel with the case data
    let alive = true
    const want = new URLSearchParams(location.search).get('case')
    // A firm not in the frozen list: first its static full run (/wow/runs/<id>.json, the 63 evaluated firms), then the
    // API (a live run made a moment ago, presenter step 2). Vite and the SPA answer a missing static file with 200
    // text/html, so only a JSON body with layers counts.
    const asRun = (r: Response) =>
      r.ok && (r.headers.get('content-type') ?? '').includes('json')
        ? r.json().then((v: Verification) => (v && typeof v.id === 'string' && Array.isArray(v.layers) && Array.isArray(v.flags) ? v : null))
        : null
    const byId = async (id: string): Promise<Verification | null> => {
      const safe = /^[\w.:-]+$/.test(id)
      const run = safe ? await fetch(`/wow/runs/${encodeURIComponent(id)}.json`).then(asRun).catch(() => null) : null
      return run ?? fetch(`/api/cases/${encodeURIComponent(id)}`).then(asRun).catch(() => null)
    }
    fetch('/api/cases')
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then(async (list: Verification[]) => {
        let all = Array.isArray(list) ? list : []
        if (want && !all.some((c) => c.id === want || c.domain === want)) {
          const run = await byId(want)
          if (run && Array.isArray(run.layers)) all = [...all, run]
        }
        if (alive) setCases(all.length ? all : fixtureCases)
      })
    return () => void (alive = false)
  }, [])
  return cases
}

/** The opening's hero case; a cold /wow (no ?case) opens it so the story matches the pitch. */
const HERO_DOMAIN = 'shumbazs.com'

/** ?case=<id or domain> picks the story; otherwise the opening's hero case, else the longest history with the most findings. */
function pickStory(cases: Verification[]): Verification {
  const id = new URLSearchParams(location.search).get('case')
  const score = (c: Verification) => c.layers.length + c.flags.filter((f) => f.severity !== 'low').length
  const hero = [...cases].filter((c) => c.domain === HERO_DOMAIN).sort((a, b) => b.id.localeCompare(a.id))[0]
  return cases.find((c) => c.id === id || c.domain === id) ?? hero ?? [...cases].sort((a, b) => score(b) - score(a))[0]
}

/** The licensed reference company shown beside the story on `C`: the longest history with nothing above low. */
function pickClean(cases: Verification[], story: Verification): Verification {
  const calm = cases.filter((c) => c.id !== story.id && !c.flags.some((f) => f.severity !== 'low'))
  return [...calm].sort((a, b) => b.layers.length - a.layers.length)[0] ?? cleanCase
}

const tagOf = (m: TreeModel, v: Verification) => {
  const serious = v.flags.filter((f) => f.severity !== 'low').length
  return `${m.domain} · ${m.rings.length} rings · ${serious ? `${serious} findings` : 'nothing above low'}`
}

function Loading({ ready }: { ready: boolean }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 200)
    return () => clearTimeout(t)
  }, [ready])
  if (gone) return null
  return (
    <div className={`wow-loading${ready ? ' is-done' : ''}`} data-wow-loading>
      <div className="wow-loading-rings" aria-hidden />
      <p className="wow-mono">Reading the web history</p>
    </div>
  )
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="wow-still">
        <div className="wow-loading-rings is-still" aria-hidden />
        <p>The 3D view could not start on this device. The case itself is unchanged.</p>
      </div>
    )
  }
}

/** Eases the shared scroll to `target`, starting `delayMs` after `from`; stops as soon as the viewer scrolls, clicks a
 *  scar or toggles compare (the scroll then differs from what this wrote). Returns a cancel function. */
function easeScrollTo(target: number, from: number, delayMs: number, durationMs: number): () => void {
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  const startCompare = useWow.getState().compare
  let last = useWow.getState().scroll
  const start = last
  let raf = 0
  const step = () => {
    const st = useWow.getState()
    if (st.scroll !== last || st.compare !== startCompare || st.selected) return // the viewer took over
    const t = durationMs ? Math.min((performance.now() - from - delayMs) / durationMs, 1) : 1
    if (t >= 0) {
      last = start + (target - start) * ease(t)
      useWow.setState({ scroll: last })
      if (t >= 1) return
    }
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  return () => cancelAnimationFrame(raf)
}

const PLAY_FULL = new URLSearchParams(location.search).get('play') === 'full'
const FROM_FOREST = new URLSearchParams(location.search).get('from') === 'forest'
const RING_MS = 500

/** ?play=full (Enter on a tree in the forest): once grown, cut the slice, then run the readout ring by ring from the
 *  oldest to the newest (~0.5 s a ring; each scar ring lights as the readout passes it), ending on the newest ring with
 *  the findings rail in view. Like easeScrollTo, any scroll, key, scar click or compare takes over. */
function playLog(model: TreeModel, from: number, delayMs: number, cutMs: number, reducedMotion: boolean): () => void {
  const n = model.rings.length
  const end = CUT_PX + Math.max(n - 1, 0) * RING_PX + 1
  if (reducedMotion) {
    useWow.setState({ scroll: end })
    return () => {}
  }
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  let last = useWow.getState().scroll
  let raf = 0
  const step = () => {
    const st = useWow.getState()
    if (st.scroll !== last || st.compare || st.selected) return // the viewer took over
    const t = performance.now() - from - delayMs
    if (t >= 0) {
      // Cut first (eased), then one ring per RING_MS; each ring's step lands just inside it so the readout reads it.
      const ringT = t - cutMs
      const want = ringT < 0 ? (CUT_PX + 1) * ease(t / cutMs) : Math.min(CUT_PX + 1 + Math.floor(ringT / RING_MS + 1) * RING_PX, end)
      if (want !== last) {
        last = want
        useWow.setState({ scroll: want })
      }
      if (want >= end && ringT >= 0) return
    }
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  return () => cancelAnimationFrame(raf)
}

/** At rest the story shows its scar (critic run 1): once the tree has grown, the slice cuts itself out (1.5 s) and the
 *  readout stops on the first glowing scar ring. On compare (C), once the clean tree has grown, both slices cut out with
 *  every ring shown: the story's scars glow beside the clean company's calm grey rings (critic: compare made no
 *  contrast). Any scroll, key, touch or scar click takes over. */
function useAutoCut(model: TreeModel | null, reducedMotion: boolean) {
  const readyAt = useWow((s) => s.readyAt)
  const compare = useWow((s) => s.compare)
  useEffect(() => {
    if (!model || !readyAt || useWow.getState().scroll !== 0) return
    const GROWN_MS = 3200
    const DURATION_MS = reducedMotion ? 0 : 1500
    if (!compare && PLAY_FULL) return playLog(model, readyAt, reducedMotion ? 0 : GROWN_MS, DURATION_MS, reducedMotion)
    if (compare) return easeScrollTo(CUT_PX + model.rings.length * RING_PX, performance.now(), reducedMotion ? 0 : GROWN_MS, DURATION_MS)
    const scar = model.rings.findIndex((r) => r.severity === 'high' || r.severity === 'medium')
    if (scar < 0) return
    return easeScrollTo(CUT_PX + scar * RING_PX + 1, readyAt, GROWN_MS, DURATION_MS)
  }, [model, readyAt, reducedMotion, compare])
}

export default function Wow() {
  const cases = useCases()
  const ready = useWow((s) => !!s.readyAt)
  const reducedMotion = useReducedMotion()
  const story = useMemo(() => (cases ? pickStory(cases) : null), [cases])
  const model = useMemo(() => (story ? toTreeModel(story) : null), [story])
  const compare = useWow((s) => s.compare)
  const toggleCompare = useWow((s) => s.toggleCompare)
  const reference = useMemo(() => (cases && story ? pickClean(cases, story) : null), [cases, story])
  useWowInput(model)
  useAutoCut(model, reducedMotion)
  useEffect(() => {
    if (model) performance.mark('wow:still')
  }, [model])
  useEffect(() => {
    if (ready) performance.mark('wow:scene')
  }, [ready])

  return (
    <div className="wow-root">
      <div className="wow-scene">
        <SceneBoundary>
          {model && story && (
            <Suspense fallback={null}>
              <Scene model={model} story={story} reference={reference} reducedMotion={reducedMotion} tagOf={tagOf} />
            </Suspense>
          )}
        </SceneBoundary>
        <Loading ready={ready && !!model} />
      </div>
      <div className="wow-grid" aria-hidden />
      <div className="wow-topshade" aria-hidden />

      <nav className="wow-nav" aria-label="Site">
        {FROM_FOREST && (
          <Link to="/forest" className="wow-back" data-wow-back>
            ← Forest
          </Link>
        )}
        <Link to="/" className="wow-wordmark" data-wow-back={FROM_FOREST ? undefined : true} aria-label={`${BRAND}, back to start`}>
          <img src="/brand/tervas-logo.png" alt={BRAND} />
        </Link>
        <Link to="/cases/new">Check a website</Link>
        <Link to="/wow" aria-current="page">
          Tree view
        </Link>
        <Link to="/proof">Proof</Link>
      </nav>

      <div className="wow-dock">
        {model && (
          <>
            <Headline model={model} />
            <Readout model={model} />
            <Rail model={model} />
          </>
        )}
        <div className="wow-hint" data-wow-hint>
          <span className="wow-hint-mouse">Scroll to cut</span>
          <span className="wow-hint-mouse">Drag to turn</span>
          <span className="wow-hint-touch">Drag to turn</span>
          <span>{'ontouchstart' in window ? 'Tap' : 'Click'} a scar</span>
          <button type="button" className="wow-hint-btn" aria-pressed={compare} onClick={toggleCompare}>
            <kbd className="wow-mono">C</kbd>
            <span className="wow-long">{compare ? 'Hide comparison' : 'Compare with a licensed firm'}</span>
            <span className="wow-short">{compare ? 'Hide comparison' : 'Compare'}</span>
          </button>
        </div>
      </div>
      {model && <EvidenceCard model={model} />}

      <Crosshair model={model} />
    </div>
  )
}
