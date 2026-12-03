// Working view `/cases/:id` and `/cases/new` (brief section 5): a KYB case page. An analyst reviews one business and decides.
// Top emphasis: the risk band and the checks marked Failed. Colour signals state only, always with its word.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import type { CheckRow, Flag, Verification } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { getCase, startVerify, useRun } from '../lib/api'
import { checkRows, riskBandLabel } from '../lib/derive'
import { fmtCount, fmtDate } from '../lib/format'
import { HERO_DOMAIN } from '../lib/demo'
import { AboutData, VerificationAbout, useAbout } from './AboutData'
import { CreditsLine, NewCheckForm, useCredits } from './NewCheck'
import { TopBar } from './TopBar'
import { usePresenter } from '../app/presenter'
import '../styles/case.css'

const RESULT_WORD = { pending: 'Pending', passed: 'Passed', review: 'Review', failed: 'Failed' } as const
const DECISIONS = ['Approve', 'Request info', 'Escalate to EDD', 'Reject'] as const
type Decision = (typeof DECISIONS)[number]

/** Memo text with its flag citations ("[v_…:F0]") turned into buttons that open the ⓘ panel at that finding. */
function withCites(text: string, open: (id: string) => void): ReactNode[] {
  const parts: ReactNode[] = []
  const re = /\[([^\]]*?:F\d+[^\]]*)\]/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    parts.push(text.slice(last, m.index))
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
    last = m.index + m[0].length
  }
  parts.push(text.slice(last))
  return parts
}

function MemoText({ text }: { text: string }) {
  const { open } = useAbout()
  return (
    <>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i}>{withCites(para, open)}</p>
      ))}
    </>
  )
}

function Evidence({ flags }: { flags: Flag[] }) {
  const { open } = useAbout()
  return (
    <ul className="evidence">
      {flags.map((f) => (
        <li key={f.id} className="evidence-item">
          <div className="evidence-head">
            <span className="evidence-date mono">{fmtDate(f.at)}</span>
            <span className="evidence-title">{f.title}</span>
            <button type="button" className="evidence-src" onClick={() => open(f.id)}>
              Sources
              <svg viewBox="0 0 20 20" aria-hidden>
                <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <rect x="9.25" y="8.5" width="1.5" height="6" rx="0.75" fill="currentColor" />
                <circle cx="10" cy="6" r="1" fill="currentColor" />
              </svg>
            </button>
          </div>
          <p className="evidence-detail">{f.detail}</p>
          {(f.before || f.after) && (
            <div className="evidence-change">
              <div>
                <span className="evidence-k">Before</span>
                <q>{f.before ?? 'not shown'}</q>
              </div>
              <span className="evidence-arrow" aria-hidden>
                →
              </span>
              <div>
                <span className="evidence-k">After</span>
                <q>{f.after ?? 'not shown'}</q>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Checks({ rows, live }: { rows: CheckRow[]; live: boolean }) {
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
            <li key={r.name} className={`check is-${r.result}${isOpen ? ' is-open' : ''}${live ? ' is-live' : ''}`} data-check={r.name}>
              <button
                type="button"
                className="check-row"
                onClick={() => expandable && setOpenRow(isOpen ? null : r.name)}
                aria-expanded={expandable ? isOpen : undefined}
                disabled={!expandable}
              >
                <span className="check-name">{r.name}</span>
                <span className="check-result" key={r.result}>
                  {RESULT_WORD[r.result]}
                </span>
                <span className="check-msg">{r.message}</span>
                {expandable && (
                  <svg className="check-chev" viewBox="0 0 20 20" aria-hidden>
                    <path d="M6 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
              {isOpen && (
                <div className="check-expand">
                  <Evidence flags={r.flags} />
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function DecisionBox({ caseId }: { caseId: string }) {
  const [decision, setDecision] = useState<{ d: Decision; at: string } | null>(null)
  useEffect(() => setDecision(null), [caseId])
  return (
    <section className="decision" aria-labelledby="decision-h">
      <h2 id="decision-h" className="case-h2">
        Decision
      </h2>
      <div className="decision-btns" role="group" aria-label="Decision">
        {DECISIONS.map((d) => (
          <button
            key={d}
            type="button"
            className={`decision-btn${decision?.d === d ? ' is-on' : ''}`}
            aria-pressed={decision?.d === d}
            onClick={() => setDecision({ d, at: new Date().toISOString() })}
          >
            {d}
          </button>
        ))}
      </div>
      <p className="audit mono" aria-live="polite">
        {decision ? `${decision.d} · recorded ${decision.at.slice(0, 16).replace('T', ' ')} UTC by the analyst` : 'No decision recorded'}
      </p>
    </section>
  )
}

function errorLine(error: string): string {
  return /keenable|time ?machine|timeout|timed out|fetch|ECONN|network/i.test(error) ? 'Keenable did not answer' : `The check stopped: ${error}`
}

function CaseBody({ v, status, error, rows, onRetry }: { v: Verification; status: 'running' | 'done' | 'error'; error?: string | null; rows: CheckRow[]; onRetry?: () => void }) {
  const running = status === 'running'
  const captures = v.layers.length
  const band = riskBandLabel(v.riskBand)
  return (
    <>
      <header className="case-head">
        <div className="case-id">
          <h1 className="case-company">{v.companyName ?? v.domain}</h1>
          {v.companyName && <p className="case-domain mono">{v.domain}</p>}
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
                {fmtCount(captures, 'capture')}
              </dd>
            </div>
          </dl>
        </div>
        <div className={`band ${running ? 'is-pending' : `is-${v.riskBand}`}`} data-band>
          <span className="band-k">Risk band</span>
          <span className="band-v">{running ? 'Pending' : band}</span>
        </div>
      </header>

      {status === 'error' && error && (
        <div className="case-error" role="alert">
          <span>{errorLine(error)}</span>
          {onRetry && (
            <button type="button" className="retry" onClick={onRetry}>
              Retry
            </button>
          )}
          <span className="case-error-note">Results so far are kept below.</span>
        </div>
      )}

      <div className="case-grid">
        <Checks rows={rows} live={running} />
        <aside className="case-side">
          <section className="memo" aria-labelledby="memo-h">
            <h2 id="memo-h" className="case-h2">
              Memo
            </h2>
            {v.memo ? (
              <>
                <MemoText text={v.memo} />
                {/* The agent identifies itself in the memo (brief section 8, agent rules). */}
                <p className="memo-sign mono">
                  Automated check, {v.model || 'model pending'}, {fmtDate(v.completedAt ?? v.requestedAt)}
                </p>
              </>
            ) : (
              <p className="memo-wait">{running ? 'The memo is written once the checks are done.' : 'No memo for this check.'}</p>
            )}
          </section>
          {!running && <DecisionBox caseId={v.id} />}
        </aside>
      </div>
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

  // PARALLAX-QUESTION: lib/derive.ts DECIDED_AFTER counts 'charge' as "past the checks", but the server emits `charge`
  // first (server/pipeline.ts), so every check read Passed at once. Until derive drops it, 'charge' only counts after 'memo'.
  const reached = useMemo(() => run.reached.filter((s) => s !== 'charge' || run.reached.includes('memo')), [run.reached])
  const rows = useMemo(
    () => (v ? checkRows(v, liveId ? { running: status === 'running', reached } : undefined) : []),
    [v, liveId, status, reached],
  )

  useEffect(() => {
    document.title = pageTitle(v ? `${v.domain} · case` : 'New check')
  }, [v])

  const retry = async () => {
    if (!v) return
    const r = await startVerify(v.domain)
    if (r.ok) navigate(`/cases/${encodeURIComponent(r.data.id)}`, { state: { live: true } })
  }

  const presenterRun = presenter.active && isNew && (location.state as { autoRun?: boolean } | null)?.autoRun

  return (
    <main className={`case${isNew ? ' is-new' : ''}`}>
      <TopBar
        left={
          <Link to="/" className="bar-link">
            Back to start
          </Link>
        }
      >
        <CreditsLine balance={shownBalance} />
        {!isNew && <NewCheckForm balance={shownBalance} key={`bar-${id}`} />}
        {v && (
          <AboutData entry={fmtCount(v.layers.length, 'capture')}>
            <VerificationAbout v={v} />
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
        <CaseBody v={v} status={status} error={liveId ? run.error : frozen?.error} rows={rows} onRetry={retry} />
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
    </main>
  )
}

