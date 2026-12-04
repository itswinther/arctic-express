// /wow: each company is a tree; its rings are the captures of its website, scarred rings are the findings.
// Reads frozen cases from GET /api/cases and falls back to the hand-written fixture, so it always cold-opens.
import '@fontsource/inter-tight/800.css'
import '@fontsource/inter-tight/900.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { TopBar } from '../screens/TopBar'
import { Component, Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { Verification } from '../../../shared/contract'
import { cleanCase, fixtureCases } from './fixture'
import { quietCheck, toTreeModel, type TreeModel } from './rings'
import { useReducedMotion } from './useReducedMotion'
import { takeHandover, useWow } from './store'
import { CUE_DEFAULT, CUT_PX, RING_PX } from './theme'
import { AboutData, AboutSection } from '../screens/AboutData'
import { Crosshair, EvidenceCard, Headline, Rail, Readout, useWowInput } from './Hud'
import { SearchBox } from './Search'
import { hasFreeze, releaseFreeze } from './seamFreeze'
import { usePageTitle } from './usePageTitle'
import './wow.css'

// three.js and the scene load behind the designed still (headline and findings rail are plain DOM).
// Once the module is in, the page renders it directly: a lazy() that suspends even for a loaded module makes React
// show its fallback and then hold the reveal for its 300 ms fallback throttle, which was most of the forest seam.
type SceneModule = typeof import('./Scene')
let sceneModule: SceneModule | null = null
const loadScene = () => import('./Scene').then((m) => (sceneModule = m))
const LazyScene = lazy(loadScene)

/** A static full run (/wow/runs/<id>.json, the 63 evaluated firms): Vite and the SPA answer a missing static file with
 *  200 text/html, so only a JSON body with layers counts. */
const asRun = (r: Response) =>
  r.ok && (r.headers.get('content-type') ?? '').includes('json')
    ? r.json().then((v: Verification) => (v && typeof v.id === 'string' && Array.isArray(v.layers) && Array.isArray(v.flags) ? v : null))
    : null
const safeId = (id: string) => /^[\w.:-]+$/.test(id)
/** Static runs fetched ahead (the forest asks while its card is open), so the page can start with the story in hand.
 *  A static run is a frozen file, so it is kept for the session. */
const runs = new Map<string, Promise<Verification | null>>()
const runsIn = new Map<string, Verification>()
function fetchRun(id: string): Promise<Verification | null> {
  let p = runs.get(id)
  if (!p) {
    p = fetch(`/wow/runs/${encodeURIComponent(id)}.json`)
      .then(asRun)
      .catch(() => null)
      .then((v) => {
        if (v) runsIn.set(id, v)
        return v
      })
    runs.set(id, p)
  }
  return p
}
/** The case list (GET /api/cases) fetched ahead: reused only while fresh, since a live run can add a case. */
const LIST_FRESH_MS = 20_000
let list: { at: number; p: Promise<Verification[]>; v?: Verification[] } | null = null
const freshList = () => (list && performance.now() - list.at < LIST_FRESH_MS ? list : null)
function fetchList(): Promise<Verification[]> {
  const hit = freshList()
  if (hit) return hit.p
  const entry: NonNullable<typeof list> = { at: performance.now(), p: Promise.resolve([]) }
  entry.p = fetch('/api/cases')
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => [])
    .then((v: unknown) => (entry.v = Array.isArray(v) ? (v as Verification[]) : []))
  list = entry
  return entry.p
}
/** The list with the story's own object in it (so the tree is not rebuilt when the list arrives after the story). */
const merged = (listed: Verification[], story: Verification | null) => {
  const all = story ? [...listed.filter((c) => c.id !== story.id), story] : listed
  return all.length ? all : fixtureCases
}

/** Warm a hand-over to /wow?case=<id>: the scene module (three.js), the case's static run and the case list, so the
 *  page mounts with the story in hand and draws its first frame without waiting on the network or a suspended chunk. */
export function preloadCase(id: string) {
  void loadScene().catch(() => undefined)
  if (safeId(id)) void fetchRun(id)
  void fetchList()
}

export { CoreSample } from './CoreSample'

function useCases(): Verification[] | null {
  // What was fetched ahead (preloadCase) is the first state, so the tree mounts in the page's first commit.
  const [cases, setCases] = useState<Verification[] | null>(() => {
    const want = new URLSearchParams(location.search).get('case')
    const run = (want && runsIn.get(want)) || null
    const listed = freshList()?.v
    if (listed && (run || !want || listed.some((c) => c.id === want || c.domain === want))) return merged(listed, run)
    return run ? [run] : null
  })
  // In a layout effect: the requests go out before the page's first paint, not after it.
  useLayoutEffect(() => {
    void loadScene() // fetch three.js and the scene in parallel with the case data
    let alive = true
    const want = new URLSearchParams(location.search).get('case')
    // A firm not in the frozen list: first its static full run, then the API (a live run made a moment ago,
    // presenter step 2).
    const byId = async (id: string): Promise<Verification | null> => {
      const run = safeId(id) ? await fetchRun(id) : null
      return run ?? fetch(`/api/cases/${encodeURIComponent(id)}`).then(asRun).catch(() => null)
    }
    // The story's own run is fetched at once, in parallel with the list, so the scene (and the forest's hand-over)
    // starts as soon as that one file is in; the list (compare, other firms) merges in when it arrives, keeping the
    // story's object so the tree is not rebuilt. A state equal to what is already shown is not set again.
    let story: Verification | null = (want && runsIn.get(want)) || null
    let listed: Verification[] | null = null
    const same = (a: Verification[] | null, b: Verification[]) => !!a && a.length === b.length && a.every((c, i) => c === b[i])
    const publish = () => {
      if (!alive) return
      const next = listed ? merged(listed, story) : story ? [story] : null
      if (next) setCases((cur) => (same(cur, next) ? cur : next))
    }
    const staticRun = want && safeId(want) ? fetchRun(want) : Promise.resolve(null)
    void staticRun.then((run) => {
      if (run && !listed) {
        story = run
        publish()
      }
    })
    void fetchList().then(async (all) => {
      if (!story && want && !all.some((c) => c.id === want || c.domain === want)) {
        const run = (await staticRun) ?? (await byId(want))
        if (run && Array.isArray(run.layers)) story = run
      }
      listed = all
      publish()
    })
    return () => void (alive = false)
  }, [])
  return cases
}

/** The opening's hero case; a cold /wow (no ?case) opens it so the story matches the pitch. */
const HERO_DOMAIN = 'shumbazs.com'

/** ?case=<id or domain> picks the story; otherwise the opening's hero case, else the longest history with the most findings. */
function pickStory(cases: Verification[]): Verification | null {
  const id = new URLSearchParams(location.search).get('case')
  // A URL that names a case shows that case or says it is not there: never another company's tree.
  if (id) return cases.find((c) => c.id === id || c.domain === id) ?? null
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

// Read per visit, not at module load: the forest navigates here inside the SPA, after this module was loaded.
const param = (k: string) => new URLSearchParams(location.search).get(k)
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

/** The eased cut that scrolling does, to the first scar ring (or the newest ring when there is none). */
function cutTarget(model: TreeModel) {
  const scar = model.rings.findIndex((r) => r.severity === 'high' || r.severity === 'medium')
  const ring = scar >= 0 ? scar : Math.max(model.rings.length - 1, 0)
  return CUT_PX + ring * RING_PX + 1
}

/** Bottom-centre call to action at rest: a thin bobbing arrow and "Scroll to cut the log". A click or tap starts the
 *  same eased cut; it fades out once the viewer scrolls (or the cut starts) and returns at the top. */
function ScrollCta({ model }: { model: TreeModel }) {
  const atTop = useWow((s) => s.scroll === 0 && !s.selected && !s.compare)
  const ready = useWow((s) => !!s.readyAt)
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (atTop) setStarted(false)
  }, [atTop])
  const show = atTop && ready && !started
  return (
    <button
      type="button"
      className={`wow-cta${show ? '' : ' is-hidden'}`}
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      onClick={() => {
        setStarted(true)
        // Nudge first so the ease sees the viewer's own start, then glide to the target.
        useWow.setState({ scroll: 1 })
        easeScrollTo(cutTarget(model), performance.now(), 0, 1500)
      }}
    >
      <span className="wow-mono">Scroll to cut the log</span>
      <svg className="wow-cta-arrow" width="12" height="16" viewBox="0 0 12 16" aria-hidden>
        <path d="M6 1v13.5M1.5 10 6 14.5 10.5 10" fill="none" stroke="currentColor" strokeWidth="1" />
      </svg>
    </button>
  )
}

/** At rest the story shows its scar (critic run 1): once the tree has grown, the slice cuts itself out (1.5 s) and the
 *  readout stops on the first glowing scar ring. On compare (C), once the clean tree has grown, both slices cut out with
 *  every ring shown: the story's scars glow beside the clean company's calm grey rings (critic: compare made no
 *  contrast). Any scroll, key, touch or scar click takes over. */
function useAutoCut(model: TreeModel | null, reducedMotion: boolean, mode: 'cut' | 'full' | 'none') {
  const readyAt = useWow((s) => s.readyAt)
  const compare = useWow((s) => s.compare)
  useEffect(() => {
    if (!model || !readyAt || useWow.getState().scroll !== 0) return
    if (mode === 'none' && !compare) return // at rest: the viewer pulls the log out (scroll, keys or the CTA)
    const GROWN_MS = 3200
    const DURATION_MS = reducedMotion ? 0 : 1500
    if (!compare && mode === 'full') return playLog(model, readyAt, reducedMotion ? 0 : GROWN_MS, DURATION_MS, reducedMotion)
    if (compare) return easeScrollTo(CUT_PX + model.rings.length * RING_PX, performance.now(), reducedMotion ? 0 : GROWN_MS, DURATION_MS)
    const scar = model.rings.findIndex((r) => r.severity === 'high' || r.severity === 'medium')
    if (scar < 0) return
    return easeScrollTo(CUT_PX + scar * RING_PX + 1, readyAt, GROWN_MS, DURATION_MS)
  }, [model, readyAt, reducedMotion, compare, mode])
}

/** The forest fades a full-screen veil in and navigates here; the same veil starts opaque and fades out (~350 ms)
 *  once the first frame is drawn. Loader and grow-in are skipped (store.instant), so the tree is simply there. */
function Veil({ ready, onGone }: { ready: boolean; onGone: () => void }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => {
      setGone(true)
      onGone()
    }, 380)
    return () => clearTimeout(t)
  }, [ready, onGone])
  if (gone) return null
  return <div className={`wow-veil${ready ? ' is-out' : ''}`} aria-hidden />
}

/** With the cue switched on, the page's ⓘ says what the cue means and what it does not mean. */
function CueAbout({ story, model }: { story: Verification; model: TreeModel }) {
  const n = model.rings.length
  return (
    <AboutData entry={`${n} ${n === 1 ? 'capture' : 'captures'}`}>
      <AboutSection title="The faint light under a tree">
        <p>
          {quietCheck(story)
            ? `No findings above low · ${n} ${n === 1 ? 'capture' : 'captures'}.`
            : 'Not shown for this company: the check has a finding above low, or it did not finish, or it has no captures.'}
        </p>
        <p>
          It appears only when a finished, complete check of the company's web history found nothing above low. It is a
          fact about this check, not an approval of the company: a person reviews the case and decides.
        </p>
        <p>It is never shown for a check that failed, is incomplete or has no captures.</p>
      </AboutSection>
    </AboutData>
  )
}

/** The scene, straight from its module when that is loaded (no suspend, no fallback throttle), lazily otherwise. */
function SceneView(props: Parameters<SceneModule['default']>[0]) {
  // Chosen once per mount: switching from the lazy wrapper to the module's component would remount the canvas.
  const [Scene] = useState(() => sceneModule?.default ?? LazyScene)
  return <Scene {...props} />
}

/** One Wow per URL: a new ?case inside the SPA starts a fresh visit (shared scene state reset). */
export default function WowRoute() {
  const { search } = useLocation()
  return <Wow key={search} />
}

function Wow() {
  const fromForest = useState(() => param('from') === 'forest')[0]
  usePageTitle('Tree view · Tervas')
  // At rest /wow stays on the whole tree (mik): the cut happens only when the viewer scrolls, uses the keys or the
  // scroll CTA. ?play=full keeps its explicit play (not after the forest's hand-over); compare keeps its own cut.
  const mode = useState(() => (!fromForest && param('play') === 'full' ? 'full' : 'none'))[0] as 'cut' | 'full' | 'none'
  // A fresh visit: the scene store outlives the page (SPA), so clear what the last visit left.
  // In a layout effect, not during render: the previous visit's page (another key) may still be subscribed.
  useLayoutEffect(() => {
    useWow.setState({ scroll: 0, selected: null, hover: null, compare: false, readyAt: null, instant: fromForest, handover: fromForest ? takeHandover(param('case')) : null })
  }, [fromForest])
  const navigate = useNavigate()
  // The forest's freeze frame is on screen (seamFreeze): it is the veil, released on the first tree frame.
  const frozen = useState(() => fromForest && hasFreeze())[0]
  const [, setVeilGone] = useState(!fromForest)
  const onVeilGone = useMemo(() => () => setVeilGone(true), [])
  // "← Forest": back in history when the forest is the entry before this one (it restores its own state), else go there.
  const backToForest = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    releaseFreeze(true)
    const idx = (history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/forest')
  }
  // The way back for the gate and presenter: the wordmark (home), unless the forest's pill is there.
  const barRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!fromForest) barRef.current?.querySelector('.wordmark')?.setAttribute('data-wow-back', '')
  })
  // Bare /wow (no ?case): the example tree with a search box in place of the title, rail closed until asked.
  const bare = useState(() => !param('case'))[0]
  const [exampleOpen, setExampleOpen] = useState(false)
  const cue = useState(() => CUE_DEFAULT || param('cue') === '1')[0]
  const [searching, setSearching] = useState(false)
  const cases = useCases()
  const ready = useWow((s) => !!s.readyAt)
  const reducedMotion = useReducedMotion()
  const story = useMemo(() => (cases ? pickStory(cases) : null), [cases])
  // ?case=<id> that no source knows (the list has arrived and the id is in none of it).
  const missing = !!cases && !story ? param('case') : null
  const model = useMemo(() => (story ? toTreeModel(story) : null), [story])
  const compare = useWow((s) => s.compare)
  const toggleCompare = useWow((s) => s.toggleCompare)
  const reference = useMemo(() => (cases && story ? pickClean(cases, story) : null), [cases, story])
  useWowInput(model)
  useAutoCut(model, reducedMotion, mode)
  useEffect(() => {
    if (model) performance.mark('wow:still')
  }, [model])
  useEffect(() => {
    if (ready) performance.mark('wow:scene')
    if (ready) releaseFreeze()
  }, [ready])

  return (
    <div className="wow-root">
      <div className="wow-scene">
        <SceneBoundary>
          {model && story && (
            <Suspense fallback={null}>
              <SceneView model={model} story={story} reference={reference} reducedMotion={reducedMotion} tagOf={tagOf} cue={cue} />
            </Suspense>
          )}
        </SceneBoundary>
        {!fromForest && !missing && <Loading ready={ready && !!model} />}
      </div>
      <div className="wow-grid" aria-hidden />
      <div className="wow-topshade" aria-hidden />

      {/* The site's shared top bar (same as /proof and /forest), over the scene. */}
      <div className="wow-bar" ref={barRef}>
        <TopBar
          caseId={story?.id}
          children={cue && story && model ? <CueAbout story={story} model={model} /> : undefined}
          left={
            fromForest ? (
              <Link to="/forest" className="wow-back" data-wow-back onClick={backToForest}>
                ← Forest
              </Link>
            ) : undefined
          }
        />
      </div>

      {model && <ScrollCta model={model} />}
      <div className="wow-dock">
        {model && (
          <>
            {/* Bare /wow: the search box sits where the title goes; the example opens on request. */}
            {bare && !exampleOpen ? (
              <SearchBox example={model} onExample={() => setExampleOpen(true)} />
            ) : searching ? (
              <SearchBox onClose={() => setSearching(false)} />
            ) : (
              <Headline model={model} onSearch={() => setSearching(true)} />
            )}
            <Readout model={model} example={bare} />
            {(!bare || exampleOpen) && <Rail model={model} />}
          </>
        )}
        {missing && <SearchBox notice={`No check with that id: ${missing}`} />}
        {!missing && (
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
        )}
      </div>
      {model && <EvidenceCard model={model} />}

      <Crosshair model={model} />
      {fromForest && !frozen && <Veil ready={ready} onGone={onVeilGone} />}
    </div>
  )
}
