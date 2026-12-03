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
import { Component, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Verification } from '../../../shared/contract'
import { cleanCase, fixtureCases } from './fixture'
import { toTreeModel, type TreeModel } from './rings'
import * as THREE from 'three'
import { HOME_AZ, Specimen, specimenLayout, type Layout } from './Specimen'
import { Stage, pickQuality } from './Stage'
import { useReducedMotion } from './useReducedMotion'
import { useWow } from './store'
import { CUT_PX, RING_PX } from './theme'
import { Crosshair, EvidenceCard, Headline, Rail, Readout, useWowInput } from './Hud'
import './wow.css'

export { CoreSample } from './CoreSample'

function useCases(): Verification[] | null {
  const [cases, setCases] = useState<Verification[] | null>(null)
  useEffect(() => {
    let alive = true
    const want = new URLSearchParams(location.search).get('case')
    // A live run made a moment ago (presenter step 2) is not in the frozen list: fetch it by id and add it.
    const byId = (id: string): Promise<Verification | null> =>
      fetch(`/api/cases/${encodeURIComponent(id)}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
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

/** The legitimate company shown beside the story on `C`: the longest history with nothing above low. */
function pickClean(cases: Verification[], story: Verification): Verification {
  const calm = cases.filter((c) => c.id !== story.id && !c.flags.some((f) => f.severity !== 'low'))
  return [...calm].sort((a, b) => b.layers.length - a.layers.length)[0] ?? cleanCase
}

/** Two trees side by side: the clean one to the left of the story, as seen from the home camera. */
function compareLayout(story: Layout, clean: Layout) {
  const right = new THREE.Vector3(Math.cos(HOME_AZ), 0, -Math.sin(HOME_AZ))
  const gap = 0.55 * (Math.max(story.shape.height, 1.4) + Math.max(clean.shape.height, 1.4)) + 0.8
  const offset = right.clone().multiplyScalar(-gap)
  const H = Math.max(story.shape.height, clean.shape.height, 1.4)
  const cleanOutside = clean.outside.clone().add(offset)
  return {
    offset: [offset.x, offset.y, offset.z] as [number, number, number],
    views: {
      overview: { focus: offset.clone().multiplyScalar(0.5).setY(H * 0.46), distance: Math.max(story.overview.distance, clean.overview.distance) + gap * 1.5 },
      cut: {
        focus: new THREE.Vector3().lerpVectors(story.outside, cleanOutside, 0.5),
        distance: Math.max(story.cut.distance, clean.cut.distance) + cleanOutside.distanceTo(story.outside) * 1.05,
      },
    },
  }
}

const tagOf = (m: { domain: string; rings: unknown[]; flagCount: number }, flags: { severity: string }[]) => {
  const serious = flags.filter((f) => f.severity !== 'low').length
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
  const quality = useMemo(pickQuality, [])
  const story = useMemo(() => (cases ? pickStory(cases) : null), [cases])
  const model = useMemo(() => (story ? toTreeModel(story) : null), [story])
  const layout = useMemo(() => (model ? specimenLayout(model) : null), [model])
  const compare = useWow((s) => s.compare)
  const clean = useMemo(() => (cases && story ? pickClean(cases, story) : null), [cases, story])
  const cleanModel = useMemo(() => (clean ? toTreeModel(clean) : null), [clean])
  const pair = useMemo(
    () => (layout && cleanModel ? compareLayout(layout, specimenLayout(cleanModel)) : null),
    [layout, cleanModel],
  )
  const views = useMemo(() => (layout ? { ...layout, compare: pair?.views } : null), [layout, pair])
  useWowInput(model)
  useAutoCut(model, reducedMotion)

  return (
    <div className="wow-root">
      <SceneBoundary>
        {model && views && story && (
          <Stage views={views} quality={quality} reducedMotion={reducedMotion}>
            <Specimen model={model} reducedMotion={reducedMotion} tag={compare ? tagOf(model, story.flags) : undefined} />
            {compare && cleanModel && clean && pair && (
              <Specimen key={cleanModel.id} model={cleanModel} position={pair.offset} primary={false} reducedMotion={reducedMotion} tag={tagOf(cleanModel, clean.flags)} />
            )}
          </Stage>
        )}
      </SceneBoundary>
      <div className="wow-grid" aria-hidden />
      <div className="wow-topshade" aria-hidden />

      <nav className="wow-nav" aria-label="Site">
        <Link to="/" className="wow-wordmark" data-wow-back aria-label={`${BRAND}, back to start`}>
          <img src="/brand/tervas-logo.png" alt={BRAND} />
        </Link>
        <Link to="/cases/new">Check a website</Link>
        <Link to="/wow" aria-current="page">
          Tree view
        </Link>
        <Link to="/proof">Proof</Link>
      </nav>

      {model && (
        <>
          <Headline model={model} />
          <Readout model={model} />
          <Rail model={model} />
          <EvidenceCard model={model} />
        </>
      )}

      <div className="wow-hint" data-wow-hint>
        <span>Scroll to cut</span>
        <span>Drag to turn</span>
        <span>Click a scar</span>
        <span>
          <kbd className="wow-mono">C</kbd> {compare ? 'Hide comparison' : 'Compare with a clean company'}
        </span>
      </div>

      <Crosshair model={model} />
      <Loading ready={ready && !!model} />
    </div>
  )
}
