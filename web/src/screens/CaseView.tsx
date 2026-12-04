// Working view `/cases/:id` and `/cases/new` (brief section 5): a KYB case page. An analyst reviews one business and decides.
// Top emphasis: the risk band and the checks marked Failed. Colour signals state only, always with its word.
import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import type { AgentEvent, CaseDecision, CheckName, CheckResult, DecisionKind, Flag, Layer, MerchantMonitor, MonitorCheck, Verification } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { getCase, getDecision, postDecision, startVerify, useRun } from '../lib/api'
import { checkRows, riskBandLabel, type CheckWord } from '../lib/derive'
import { fmtCount, fmtDate, splitGloss } from '../lib/format'
import { HERO_DOMAIN } from '../lib/demo'
import { AboutData, VerificationAbout, registerLine, useAbout } from './AboutData'
import { CreditsLine, NewCheckForm, rateLimitedLine, useCredits } from './NewCheck'
import { SiteFooter } from './SiteFooter'
import { PrintButton, PrintRecord } from './PrintRecord'
import { TopBar } from './TopBar'
import { usePresenter } from '../app/presenter'
import { useMonitor, type MonitorState } from './monitor'
import { useCanDecide, signInHref } from './session'
import '../styles/case.css'

// The wow lane's tree (CONTRACT.md `CoreSample`). Its chunk is fetched while "New check" is on screen, so the tree's
// first frame does not wait for three.js once a run starts.
const loadWow = () => import('../wow/index.tsx')
const CoreSample = lazy(() => loadWow().then((m) => ({ default: m.CoreSample })))

const DECISIONS = ['Approve', 'Request info', 'Escalate to EDD', 'Reject'] as const
type Decision = (typeof DECISIONS)[number]
const DECISION_KIND: Record<Decision, DecisionKind> = { Approve: 'approve', 'Request info': 'request_info', 'Escalate to EDD': 'escalate_edd', Reject: 'reject' }
const DECISION_WORD = Object.fromEntries(Object.entries(DECISION_KIND).map(([w, k]) => [k, w])) as Record<DecisionKind, Decision>

/** Memo text with its citations turned into buttons that open the ⓘ panel: flags ("[v_…:F0]") at that finding, the
 *  agent's register lookup ("[register]") at the register sources, as a chip "R". Without a register record the token is dropped. */
function withCites(text: string, open: (id: string) => void, hasRegister: boolean): ReactNode[] {
  const parts: ReactNode[] = []
  const re = /\[register\]|\[([^\]]*?:F\d+[^\]]*)\]/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    parts.push(text.slice(last, m.index))
    last = m.index + m[0].length
    if (!m[1]) {
      if (!hasRegister && typeof parts[parts.length - 1] === 'string') parts[parts.length - 1] = (parts[parts.length - 1] as string).replace(/\s+$/, '')
      if (hasRegister)
        parts.push(
          <span key={m.index} className="cite-group">
            <button type="button" className="cite" onClick={() => open('register')} aria-label="Sources of the register lookup">
              R
            </button>
          </span>,
        )
      continue
    }
    const ids = m[1].split(/[,;]\s*/).map((x) => x.trim()).filter((x) => /:F\d+$/.test(x))
    parts.push(
      <span key={m.index} className="cite-group">
        {ids.map((cid) => (
          <button key={cid} type="button" className="cite" onClick={() => open(cid)} aria-label={`Sources of finding ${cid.split(':').pop()}`}>
            {cid.split(':').pop()}
          </button>
        ))}
      </span>,
    )
  }
  parts.push(text.slice(last))
  return parts
}

/** Owner rule: no verdict words about a named company. Display only: the stored memo (and its fingerprint) is unchanged,
 *  and a quoted source keeps its attribution ("a consumer-warning site …"). */
export function memoDisplay(text: string): string {
  return text
    .replace(/scam[- ]watch/gi, 'consumer-warning')
    .replace(/\b(?:a )?scams?\b/gi, 'misconduct')
    .replace(/\bfraudulent\b/gi, 'misleading')
    .replace(/\bfraud\b/gi, 'misconduct')
}

function MemoText({ text, hasRegister }: { text: string; hasRegister: boolean }) {
  const { open } = useAbout()
  return (
    <>
      {memoDisplay(text).split(/\n{2,}/).map((para, i) => (
        <p key={i}>{withCites(para, open, hasRegister)}</p>
      ))}
    </>
  )
}

/** A row on the checks list: the seven checks from derive.ts, plus "Site after approval" while the case is watched. */
type Row = { name: string; result: CheckResult; word: CheckWord; message: string; flags: Flag[]; monitor?: MerchantMonitor }

const SEV = { high: 0, medium: 1, low: 2 } as const

/** The eighth row (owner, pass 2): present only while the case is watched by Keenable Monitors. */
function monitorRow(m: MerchantMonitor): Row {
  const findings = [...m.findings].sort((a, b) => SEV[a.severity] - SEV[b.severity] || b.at.localeCompare(a.at))
  if (findings.length) {
    const top = findings[0]
    const more = findings.length > 1 ? ` · +${findings.length - 1} more` : ''
    const result = top.severity === 'high' ? 'failed' : 'review'
    return { name: 'Site after approval', result, word: result === 'failed' ? 'Failed' : 'Review', message: `${fmtDate(top.at)} · ${top.title}${more}`, flags: findings, monitor: m }
  }
  const n = m.checks.length
  const message = n > 1 ? `No change in ${fmtCount(n, 'check')} since ${fmtDate(m.since)}` : `No change since ${fmtDate(m.since)}`
  return { name: 'Site after approval', result: 'passed', word: 'No change seen', message, flags: [], monitor: m }
}

/** The monitor check that produced a finding: same day and changed, else the newest changed check. */
function checkFor(f: Flag, m: MerchantMonitor): MonitorCheck | undefined {
  const changed = m.checks.filter((c) => c.changed)
  return changed.find((c) => fmtDate(c.at) === fmtDate(f.at)) ?? changed[0]
}

const joinText = (xs?: string[]) => (xs && xs.length ? xs.join(' … ') : undefined)

function SourcesButton({ id }: { id: string }) {
  const { open } = useAbout()
  return (
    <button type="button" className="evidence-src" onClick={() => open(id)}>
      Sources
      <svg viewBox="0 0 20 20" aria-hidden>
        <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <rect x="9.25" y="8.5" width="1.5" height="6" rx="0.75" fill="currentColor" />
        <circle cx="10" cy="6" r="1" fill="currentColor" />
      </svg>
    </button>
  )
}

/** Expand of "Site after approval": what the homepage lost and gained, and when Keenable saw it. */
function SiteChangeEvidence({ flags, monitor }: { flags: Flag[]; monitor: MerchantMonitor }) {
  return (
    <ul className="evidence">
      {flags.map((f) => {
        const c = checkFor(f, monitor)
        const removed = joinText(c?.removed) ?? f.before
        const added = joinText(c?.added) ?? f.after
        return (
          <li key={f.id} className="evidence-item">
            <div className="evidence-head">
              <span className="evidence-date mono">Checked {fmtDate(c?.at ?? f.at)}</span>
              <span className="evidence-title">{f.title}</span>
              <SourcesButton id={f.id} />
            </div>
            <p className="evidence-detail">{f.detail}</p>
            <div className="evidence-change">
              <div>
                <span className="evidence-k">Removed</span>
                {removed ? <q>{removed}</q> : <span className="evidence-none">nothing removed</span>}
              </div>
              <span className="evidence-arrow" aria-hidden>
                →
              </span>
              <div>
                <span className="evidence-k">Added</span>
                {added ? <q>{added}</q> : <span className="evidence-none">nothing added</span>}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Before/after text, English first, the site's own words quietly under it: "MBA education (美国西顿…)" is split, and a
 *  quote that is a capture's original wording takes that capture's English gloss (`businessDescriptionOriginal`). */
function Glossed({ text, layers }: { text?: string; layers: Layer[] }) {
  if (!text) return <q>not shown</q>
  const own = layers.find((l) => l.facts.businessDescriptionOriginal?.trim() === text.trim() && l.facts.businessDescription)
  const g = own ? { english: own.facts.businessDescription!, original: text } : splitGloss(text)
  return (
    <>
      <q>{g.english}</q>
      {g.original && <span className="evidence-orig">{g.original}</span>}
    </>
  )
}

function Evidence({ flags, layers }: { flags: Flag[]; layers: Layer[] }) {
  return (
    <ul className="evidence">
      {flags.map((f) => (
        <li key={f.id} className="evidence-item">
          <div className="evidence-head">
            <span className="evidence-date mono">{fmtDate(f.at)}</span>
            <span className="evidence-title">{f.title}</span>
            <SourcesButton id={f.id} />
          </div>
          <p className="evidence-detail">{f.detail}</p>
          {(f.before || f.after) && (
            <div className="evidence-change">
              <div>
                <span className="evidence-k">Before</span>
                <Glossed text={f.before} layers={layers} />
              </div>
              <span className="evidence-arrow" aria-hidden>
                →
              </span>
              <div>
                <span className="evidence-k">After</span>
                <Glossed text={f.after} layers={layers} />
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Checks({ rows, live, layers }: { rows: Row[]; live: boolean; layers: Layer[] }) {
  const [openRow, setOpenRow] = useState<string | null>(null)
  return (
    <section className="checks" aria-labelledby="checks-h">
      <h2 id="checks-h" className="case-h2">
        Checks
      </h2>
      <ol className="check-list">
        {rows.map((r) => {
          const expandable = r.flags.length > 0
          const isOpen = openRow === r.name && expandable
          return (
            <li
              key={r.name}
              className={`check is-${r.result}${r.word === 'Not checked' || r.word === 'Not applicable' ? ' is-unchecked' : ''}${isOpen ? ' is-open' : ''}${live || r.monitor ? ' is-live' : ''}${r.monitor ? ' is-after' : ''}`}
              data-check={r.name}
            >
              <button
                type="button"
                className="check-row"
                onClick={() => expandable && setOpenRow(isOpen ? null : r.name)}
                aria-expanded={expandable ? isOpen : undefined}
                disabled={!expandable}
              >
                <span className="check-name">{r.name}</span>
                <span className="check-result" key={r.word}>
                  {r.word}
                </span>
                <span className="check-msg" title={r.message}>
                  {r.message}
                </span>
                {expandable && (
                  <svg className="check-chev" viewBox="0 0 20 20" aria-hidden>
                    <path d="M6 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
              {isOpen && (
                <div className="check-expand">
                  {r.monitor ? <SiteChangeEvidence flags={r.flags} monitor={r.monitor} /> : <Evidence flags={r.flags} layers={layers} />}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

type Shown = { d: Decision; at: string; by: string }
const fromRecord = (r: CaseDecision): Shown | null => (DECISION_WORD[r.decision] ? { d: DECISION_WORD[r.decision], at: r.at, by: r.by || 'the analyst' } : null)

/** This browser's decision on the case (GET/POST /api/verify/:id/decision; each browser sees only its own). */
function useDecision(id: string) {
  const [decision, setDecision] = useState<Shown | null>(null)
  useEffect(() => {
    setDecision(null)
    let alive = true
    getDecision(id).then((r) => alive && r.ok && r.data && setDecision((cur) => cur ?? fromRecord(r.data!)))
    return () => void (alive = false)
  }, [id])
  return [decision, setDecision] as const
}

/** The analyst decides; the decision is stored with the run record on the server, per browser, and the audit line is the
 *  server's record. If the endpoint is missing (404) or fails, it falls back to local state. A monitor on the domain
 *  is not a decision: a case watched by the demo account shows no "Approve" here until this browser decides. */
function DecisionBox({ v, mon, decision: shown, setDecision }: { v: Verification; mon: MonitorState; decision: Shown | null; setDecision: (d: Shown | null) => void }) {
  const [saveNote, setSaveNote] = useState<string | null>(null)
  useEffect(() => setSaveNote(null), [v.id])
  const decide = (d: Decision) => {
    setDecision({ d, at: new Date().toISOString(), by: 'the analyst' })
    setSaveNote(null)
    postDecision(v.id, DECISION_KIND[d]).then((r) => {
      if (r.ok) setDecision(fromRecord(r.data) ?? { d, at: new Date().toISOString(), by: 'the analyst' })
      else if (r.error.kind !== 'not_found') setSaveNote(`Not saved on the server (${r.error.message}); kept on this page.`)
    })
    // Approve also starts Keenable Monitors on the merchant's homepage (one monitor per domain).
    if (d === 'Approve' && !mon.monitor) void mon.watch(v.id)
  }
  return (
    <section className="decision" aria-labelledby="decision-h">
      <h2 id="decision-h" className="case-h2">
        Decision
      </h2>
      <div className="decision-btns" role="group" aria-label="Decision">
        {DECISIONS.map((d) => (
          <button key={d} type="button" className={`decision-btn${shown?.d === d ? ' is-on' : ''}`} aria-pressed={shown?.d === d} onClick={() => decide(d)}>
            {d}
          </button>
        ))}
      </div>
      <p className="audit mono" aria-live="polite">
        {shown ? `${shown.d} · recorded ${shown.at.slice(0, 16).replace('T', ' ')} UTC by ${shown.by}` : 'No decision recorded'}
      </p>
      {saveNote && (
        <p className="audit is-error" role="status">
          {saveNote}
        </p>
      )}
      {shown?.d === 'Approve' && (mon.starting || (!mon.monitor && mon.error)) && (
        <p className={`audit${mon.error ? ' is-error' : ''}`} role="status">
          {mon.starting ? 'Starting to watch the site…' : `Watching did not start: ${mon.error}`}
        </p>
      )}
    </section>
  )
}

/** Accounts: only the account that ran a check decides on it; example cases are read-only on the public site. */
function DecisionGate({ v, mon, decision, setDecision }: { v: Verification; mon: MonitorState; decision: Shown | null; setDecision: (d: Shown | null) => void }) {
  const canDecide = useCanDecide(v.id)
  if (canDecide === null) return null
  if (canDecide) return <DecisionBox v={v} mon={mon} decision={decision} setDecision={setDecision} />
  return <p className="audit mono">Example case · read-only</p>
}

/** "Watching since <date>" and "Check now": one quiet line under the case facts. Details live in the ⓘ panel. */
function WatchLine({ mon, mine }: { mon: MonitorState; mine: boolean }) {
  const m = mon.monitor!
  const last = m.checks[0]
  // After a check on this page, one short word on what it found; the dated list is in the ⓘ panel.
  const note = mon.checking ? null : mon.error ? `The check did not finish: ${mon.error}` : mon.ran && last ? (last.changed ? 'The site changed' : 'No change found') : null
  return (
    <div className="case-watch" data-watch>
      <span className="case-watch-k">
        {/* Monitors are per domain: one this browser did not start (e.g. holvi's showcase) belongs to the demo account. */}
        {mine ? 'Watching since' : 'Watched by the demo account since'} <span className="mono">{fmtDate(m.since)}</span>
      </span>
      <button type="button" className="watch-btn" onClick={() => void mon.checkNow()} disabled={mon.checking} aria-busy={mon.checking} data-check-now>
        {mon.checking ? 'Checking the site…' : 'Check now'}
      </button>
      <span className="case-watch-note" aria-live="polite">
        {note}
      </span>
    </div>
  )
}

/** The agent's regulator-register lookup: one quiet line under the case facts, never a scored check row. While the run
 *  is on that step it shows the step's own line; a case frozen before the lookup existed shows nothing. */
function RegisterLine({ v, events }: { v: Verification; events: AgentEvent[] | null }) {
  const { open } = useAbout()
  if (v.register) {
    return (
      <button type="button" className="case-register" onClick={() => open('register')} data-register aria-label={`Register: ${registerLine(v.register)}. Sources`}>
        <span>
          Register · <span className="case-register-v">{registerLine(v.register)}</span>
        </span>
        <svg viewBox="0 0 20 20" aria-hidden>
          <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <rect x="9.25" y="8.5" width="1.5" height="6" rx="0.75" fill="currentColor" />
          <circle cx="10" cy="6" r="1" fill="currentColor" />
        </svg>
      </button>
    )
  }
  const step = events ? [...events].reverse().find((e) => e.step === 'register') : undefined
  if (!step) return null
  return (
    <p className="case-register" data-register aria-live="polite">
      <span>
        Register · <span className="case-register-v">{step.message}</span>
      </span>
    </p>
  )
}

/** Swallows a failure of the 3D tree: the working view never breaks because of it. */
class TreeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    // eslint-disable-next-line no-console
    console.warn('Live tree left out:', e)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Live growth (brief section 9): the company's tree grows from the captures as they are read. Secondary: it sits in
 *  the memo's place while the run goes, and gives that place to the memo when the run ends. */
function LiveTree({ v, events }: { v: Verification; events: AgentEvent[] }) {
  return (
    <TreeBoundary>
      <figure className="case-tree" aria-label={`${v.domain} as a tree, one ring per capture read so far`} data-live-tree>
        <Suspense fallback={null}>
          <CoreSample verification={v} liveEvents={events} />
        </Suspense>
      </figure>
    </TreeBoundary>
  )
}

function errorLine(error: string): string {
  return /keenable|time ?machine|timeout|timed out|fetch|ECONN|network/i.test(error) ? 'Keenable did not answer' : `The check stopped: ${error}`
}

function CaseBody({
  v,
  status,
  error,
  rows,
  onRetry,
  retryNote,
  mon,
  events,
}: {
  v: Verification
  status: 'running' | 'done' | 'error'
  error?: string | null
  rows: Row[]
  onRetry?: () => void
  retryNote?: string | null
  mon: MonitorState
  events: AgentEvent[] | null
}) {
  const running = status === 'running'
  // While running, "Captures read" climbs with AgentEvent.progress (capture N of M); without it, the layers so far.
  const progress = running && events ? [...events].reverse().find((e) => e.progress)?.progress : undefined
  const captures = Math.max(v.layers.length, progress?.done ?? 0)
  // Critic 4: never a bare "No findings" while checks did not run: "Nothing above low" + how many were not checked.
  const notChecked = rows.filter((r) => r.word === 'Not checked').length
  const band = v.riskBand === 'no_findings' ? 'Nothing above low' : riskBandLabel(v.riskBand)
  const [decision, setDecision] = useDecision(v.id)
  return (
    <>
      <header className="case-head">
        <div className="case-id">
          <h1 className="case-company">{v.companyName ?? v.domain}</h1>
          {v.companyName && <p className="case-domain mono">{v.domain}</p>}
          {!running && v.layers.length > 0 && (
            <Link className="case-3d" to={`/wow?case=${encodeURIComponent(v.id)}`} data-case-3d>
              See its history in 3D <span aria-hidden>→</span>
            </Link>
          )}
          <dl className="case-meta">
            <div>
              <dt>Status</dt>
              <dd data-status>{running ? 'Checking…' : status === 'error' ? 'Stopped' : 'In review'}</dd>
            </div>
            <div>
              <dt>First seen</dt>
              <dd className="mono">{v.firstSeenAt ? fmtDate(v.firstSeenAt) : '—'}</dd>
            </div>
            <div>
              <dt>Captures read</dt>
              <dd className="num" data-captures>
                {progress && progress.total > captures ? `${captures} of ${fmtCount(progress.total, 'capture')}` : fmtCount(captures, 'capture')}
              </dd>
            </div>
          </dl>
          <RegisterLine v={v} events={events} />
          {mon.monitor && !running && <WatchLine mon={mon} mine={decision?.d === 'Approve'} />}
        </div>
        {/* A stopped run has no final band: never show its interim "No findings" as a result. */}
        <div className={`band ${running || status === 'error' ? 'is-pending' : `is-${v.riskBand}`}`} data-band>
          <span className="band-k">Risk band</span>
          <span className="band-v">{running ? 'Pending' : status === 'error' ? 'Not set' : band}</span>
          {!running && status !== 'error' && notChecked > 0 && (
            <span className="band-note" data-band-note>
              {notChecked} of {rows.length} not checked
            </span>
          )}
        </div>
      </header>

      {status === 'error' && error && (
        <div className="case-error" role="alert">
          <span>{errorLine(error)}</span>
          {onRetry && (
            <button type="button" className="retry" onClick={onRetry}>
              Run again
            </button>
          )}
          <span className="case-error-note" role={retryNote ? 'status' : undefined}>
            {retryNote ?? 'Results so far are kept below.'}
          </span>
        </div>
      )}

      <div className="case-grid">
        {/* Critic 4: a check that could not run is a limit of the method, not a finding: off the list once the run is done,
            counted under the band ("N of M not checked") and named with its reason behind the ⓘ entry. */}
        <Checks rows={running ? rows : rows.filter((r) => r.word !== 'Not checked')} live={running} layers={v.layers} />
        <aside className="case-side">
          {running && events && <LiveTree v={v} events={events} />}
          {/* Decision first (finding #6): the buttons stay above the fold at 1440 x 900; the memo follows. */}
          {!running && <DecisionGate v={v} mon={mon} decision={decision} setDecision={setDecision} />}
          <section className="memo" aria-labelledby="memo-h">
            <h2 id="memo-h" className="case-h2">
              Memo
            </h2>
            {v.memo ? (
              <>
                <MemoText text={v.memo} hasRegister={!!v.register} />
                {/* The agent identifies itself in the memo (brief section 8, agent rules). */}
                <p className="memo-sign mono">
                  Automated check, {v.model || 'model pending'}, {fmtDate(v.completedAt ?? v.requestedAt)}
                </p>
                {!running && <PrintButton className="watch-btn" />}
              </>
            ) : (
              <p className="memo-wait">{running ? 'The memo is written once the checks are done.' : 'No memo for this check.'}</p>
            )}
          </section>
        </aside>
      </div>
      {!running && (
        <PrintRecord
          v={v}
          band={status === 'error' ? 'Not set (the check stopped)' : band}
          decision={decision ? `${decision.d} · recorded ${decision.at.slice(0, 16).replace('T', ' ')} UTC by ${decision.by}` : 'No decision recorded'}
        />
      )}
    </>
  )
}

export default function CaseView() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const location = useLocation()
  const navigate = useNavigate()
  const presenter = usePresenter()
  const live = !!(location.state as { live?: boolean } | null)?.live

  const [frozen, setFrozen] = useState<Verification | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  useEffect(() => {
    setFrozen(null)
    setLoadError(null)
    if (isNew || live) return
    getCase(id!).then((r) => (r.ok ? setFrozen(r.data) : setLoadError(r.error.message)))
  }, [id, isNew, live])

  // A live run (just started here, or a reload of one still running) streams its events.
  const liveId = !isNew && (live || frozen?.status === 'running') ? id! : null
  const run = useRun(liveId)
  const v = liveId ? run.verification : frozen
  const status: 'running' | 'done' | 'error' = liveId ? (run.status === 'idle' ? 'running' : run.status) : (frozen?.status ?? 'done')

  // The server debits when the run starts (its first event is `charge`): re-read the balance then, and when the run ends.
  const [balance] = useCredits(`${id}:${status}:${run.reached.includes('charge')}`)
  const shownBalance = balance

  const reached = run.reached
  // Checks the server has finished, one by one (AgentEvent.checksDone); empty when the server does not send it.
  const checksDone = useMemo(() => [...new Set(run.events.flatMap((e) => e.checksDone ?? []))] as CheckName[], [run.events])

  // Keenable Monitors: read once the case is on screen and its run has finished (404 = not watched).
  const mon = useMonitor(v && status !== 'running' ? v.domain : null)

  const rows = useMemo<Row[]>(() => {
    if (!v) return []
    // `Verification.incomplete` is read by derive.ts: a check listed there reads Review with its message.
    const base = checkRows(v, liveId ? { running: status === 'running', reached, checksDone } : undefined)
    return mon.monitor && status !== 'running' ? [...base, monitorRow(mon.monitor)] : base
  }, [v, liveId, status, reached, checksDone, mon.monitor])

  useEffect(() => {
    document.title = pageTitle(v ? `${v.domain} · case` : 'New check')
  }, [v])

  // Presenter mode: `M` runs "Check now" on a watched case; `Shift+M` feeds the recorded change (dev replay). Nothing on screen.
  const { checkNow, replay } = mon
  const watched = !!mon.monitor
  useEffect(() => {
    if (!presenter.active || !watched) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.code !== 'KeyM' || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      void (e.shiftKey ? replay() : checkNow())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [presenter.active, watched, checkNow, replay])

  const [retryNote, setRetryNote] = useState<string | null>(null)
  useEffect(() => setRetryNote(null), [id])
  const retry = async () => {
    if (!v) return
    const r = await startVerify(v.domain)
    if (r.ok) navigate(`/cases/${encodeURIComponent(r.data.id)}`, { state: { live: true } })
    else if (r.error.message === 'sign_in_required') navigate(signInHref())
    else setRetryNote(r.error.kind === 'rate_limited' ? rateLimitedLine(r.error.retryAfterS) : `The check did not start: ${r.error.message}`)
  }

  useEffect(() => {
    if (isNew || live) void loadWow()
  }, [isNew, live])

  const presenterRun = presenter.active && isNew && (location.state as { autoRun?: boolean } | null)?.autoRun

  return (
    <main className={`case${isNew ? ' is-new' : ''}`}>
      <TopBar caseId={v?.id}
      >
        {/* Balance and the CREEM buy link only: a new check is "Check a business" in the nav (the bar's own search box,
            run button and quantity box made it wider than the window at 1440). */}
        <CreditsLine balance={shownBalance} />
        {v && (
          <AboutData entry={fmtCount(v.layers.length, 'capture')}>
            <VerificationAbout
              v={v}
              monitor={mon.monitor}
              notChecked={status === 'running' ? [] : rows.filter((r) => r.word === 'Not checked').map((r) => ({ name: r.name, reason: r.message }))}
            />
          </AboutData>
        )}
      </TopBar>

      {isNew ? (
        <div className="case-new">
          <h1 className="case-new-h">Check a business by its web history</h1>
          <NewCheckForm
            balance={balance}
            size="large"
            initial={presenterRun ? HERO_DOMAIN : ''}
            autoRun={!!presenterRun}
            key={presenterRun ? 'auto' : 'manual'}
          />
        </div>
      ) : v ? (
        <CaseBody
          v={v}
          status={status}
          error={liveId ? run.error : frozen?.error}
          rows={rows}
          onRetry={retry}
          retryNote={retryNote}
          mon={mon}
          events={liveId ? run.events : null}
        />
      ) : loadError ? (
        <div className="case-new">
          <h1 className="case-new-h">No case with this id</h1>
          <p className="memo-wait">
            <Link to="/cases/new">Start a new check</Link>
          </p>
        </div>
      ) : liveId ? (
        <div className="case-new">
          <p className="memo-wait">Reading the web history…</p>
        </div>
      ) : null}
      <SiteFooter />
    </main>
  )
}
