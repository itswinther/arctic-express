// Presenter mode (brief section 7): open any URL with ?present. `N` advances, `Esc` leaves.
// The line to say goes to the console; `L` toggles a small presenter overlay. With the overlay off,
// presenter mode leaves no trace on the screens.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getCases, getVerification, resetCredits, unwatchMonitor } from '../lib/api'
import { HERO_DOMAIN } from '../lib/demo'
import { latestEval, openingStory, proofSummary } from '../lib/derive'
import '../styles/presenter.css'

const KEY = 'presenter-step'

/** PARALLAX-QUESTION: the wow screen (web/src/wow/index.tsx, teammate's lane) finds `?case=` only among the frozen cases
 *  in GET /api/cases, so a live run id opens a different company there. Step 3 keeps the frozen opening case until the
 *  wow lane also loads a missing id from GET /api/cases/:id (which serves persisted runs); then set this to true. */
const WOW_LOADS_RUN_BY_ID = false

type Step = { screen: string; go: (ctx: Ctx) => { to: string; state?: unknown }; line: (ctx: Ctx) => string }
/** caseId: the frozen opening case. runId: the live run step 2 started; runDone: the same id once it has finished. */
type Ctx = { caseId: string | null; proofLine: string | null; runId?: string | null; runDone?: string | null }

export const STEPS: Step[] = [
  { screen: 'Opening, sentence on screen', go: () => ({ to: '/' }), line: () => "This company's website looks fine today. Its history doesn't." },
  {
    screen: 'Working view, live check running',
    go: () => ({ to: '/cases/new', state: { autoRun: true } }),
    line: () => 'Every check is paid in CREEM credits and reads Keenable Time Machine.',
  },
  {
    screen: "Wow, the same company's tree",
    // The run started in step 2 when it finished (finding #15), else the frozen opening case.
    go: (c) => {
      const id = c.runDone ?? c.caseId
      return { to: id ? `/wow?case=${encodeURIComponent(id)}` : '/wow' }
    },
    line: () => 'Each ring is a capture. The glowing scar is where it changed business.',
  },
  {
    screen: 'Proof, the number pair',
    go: () => ({ to: '/proof' }),
    line: (c) => c.proofLine?.replace(/fintechs did\.$/, 'ones did.') ?? 'The number pair on the proof screen.',
  },
]

type PresenterState = { active: boolean; step: number }
const PresenterCtx = createContext<PresenterState>({ active: false, step: -1 })
export const usePresenter = () => useContext(PresenterCtx)

function readStep(): number {
  try {
    const v = sessionStorage.getItem(KEY)
    return v === null ? -1 : Number(v)
  } catch {
    return -1
  }
}
function writeStep(n: number) {
  try {
    if (n < 0) sessionStorage.removeItem(KEY)
    else sessionStorage.setItem(KEY, String(n))
  } catch {
    /* private mode: presenter mode still works for this page */
  }
}

export function PresenterProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [step, setStep] = useState<number>(() => (new URLSearchParams(location.search).has('present') ? 0 : readStep()))
  const [overlay, setOverlay] = useState(false)
  const ctx = useRef<Ctx>({ caseId: null, proofLine: null })
  const entered = useRef(false)
  const active = step >= 0

  const say = useCallback((n: number) => {
    const s = STEPS[n]
    if (!s) return
    // eslint-disable-next-line no-console
    console.info(`%cPresenter ${n + 1}/${STEPS.length} · ${s.screen}\n%c“${s.line(ctx.current)}”`, 'color:#8a8f98', 'font-size:14px;color:#ff5a36')
  }, [])

  const goTo = useCallback(
    async (n: number) => {
      const s = STEPS[n]
      if (!s) return
      writeStep(n)
      setStep(n)
      // Step 3 shows the company just checked live, but only a finished run (never a half-grown tree).
      ctx.current.runDone = null
      const runId = ctx.current.runId
      if (n === 2 && runId && WOW_LOADS_RUN_BY_ID) {
        const r = await getVerification(runId)
        ctx.current.runDone = r.ok && r.data.status === 'done' ? runId : null
      }
      const { to, state } = s.go(ctx.current)
      navigate(to, { state })
      say(n)
    },
    [navigate, say],
  )

  // Entering with ?present: fresh demo (dev credit reset), step 1, and the data each step's line needs.
  useEffect(() => {
    if (entered.current || !new URLSearchParams(location.search).has('present')) return
    entered.current = true
    const ready = getCases().then((r) => {
      if (!r.ok) return
      const story = openingStory(r.data)
      ctx.current = { ...ctx.current, caseId: story?.caseId ?? null, proofLine: proofSummary(latestEval(), r.data).sentence }
    })
    // Dev only: full credits and the hero domain unwatched, so step 2's run ends without a "Watching since" line.
    // Neither blocks the presenter: a failure (or 404 before the endpoint exists) only goes to the console.
    const reset = import.meta.env.DEV ? resetCredits() : Promise.resolve()
    const unwatch = import.meta.env.DEV
      ? unwatchMonitor(HERO_DOMAIN).then((r) => {
          // eslint-disable-next-line no-console
          if (!r.ok) console.warn(`Presenter: could not unwatch ${HERO_DOMAIN} (${r.error.message})`)
        })
      : Promise.resolve()
    Promise.all([ready, reset, unwatch]).finally(() => void goTo(0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A reload mid-presentation keeps the step but needs the case id again.
  useEffect(() => {
    if (!active || ctx.current.caseId) return
    getCases().then((r) => {
      if (!r.ok) return
      ctx.current = { ...ctx.current, caseId: openingStory(r.data)?.caseId ?? null, proofLine: proofSummary(latestEval(), r.data).sentence }
    })
  }, [active])

  // Step 2's live run: its id is the case URL the run navigates to.
  useEffect(() => {
    if (step !== 1) return
    const m = /^\/cases\/(v_[^/]+)$/.exec(location.pathname)
    if (m) ctx.current.runId = decodeURIComponent(m[1])
  }, [step, location.pathname])

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
        if (e.key === 'Escape') t.blur()
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        if (step + 1 < STEPS.length) void goTo(step + 1)
      } else if (e.key === 'Escape') {
        writeStep(-1)
        setStep(-1)
        setOverlay(false)
        // eslint-disable-next-line no-console
        console.info('Presenter mode off')
      } else if (e.key === 'l' || e.key === 'L') {
        setOverlay((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, step, goTo])

  const value = useMemo(() => ({ active, step }), [active, step])
  return (
    <PresenterCtx.Provider value={value}>
      {children}
      {active && overlay && STEPS[step] && (
        <div className="presenter" role="note" aria-label="Presenter notes">
          <span className="presenter-step num">
            {step + 1}/{STEPS.length}
          </span>
          <span className="presenter-line">{STEPS[step].line(ctx.current)}</span>
          <span className="presenter-keys">N next · Esc leave · L hide</span>
        </div>
      )}
    </PresenterCtx.Provider>
  )
}
