// /batch: paste a list of merchant websites, see the count and the credit cost, Run (POST /api/batch).
// /batch/:id: the review queue, Escalate → Review → Nothing above low → incomplete, counts per band on top, CSV download;
// polls GET /api/batch/:id every 3 s while checks run. Method and definitions sit behind the ⓘ entry.
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  BATCH_BUCKET_ORDER,
  BATCH_MAX_DOMAINS,
  CREDIT_PACK,
  CREDIT_PURCHASE,
  CREDITS_PER_VERIFICATION,
  PORTFOLIO_SWEEP,
  type Batch,
  type BatchBucket,
  type BatchCreated,
  type BatchRow,
} from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { batchCsvUrl, getBatch, startBatch } from '../lib/api'
import { riskBandLabel } from '../lib/derive'
import { fmtCount, fmtDate, fmtEur } from '../lib/format'
import { AboutData, AboutSection } from './AboutData'
import { buyPack, useCredits } from './NewCheck'
import { TopBar } from './TopBar'
import { signInHref } from './session'

const isLocalHost = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
import '../styles/batch.css'

const PER_CHECK = (CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION

/** Lines of the paste box: one per line or comma-separated; the path after the host is dropped (the check reads the domain). */
export function splitPaste(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((t) => t.trim().replace(/^((?:[a-z][a-z0-9+.-]*:\/\/)?[^/?#]*).*$/i, '$1'))
    .filter(Boolean)
}

/** A rough count for the screen (the server normalises and dedupes for real). */
function uniqueCount(tokens: string[]): number {
  return new Set(tokens.map((t) => t.toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').replace(/\.$/, ''))).size
}

// ---------- /batch ----------

export function BatchNew() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rejected, setRejected] = useState<BatchCreated['rejected']>([])
  const [balance] = useCredits(null)
  useEffect(() => {
    document.title = pageTitle('Batch')
  }, [])

  const tokens = useMemo(() => splitPaste(text), [text])
  const count = useMemo(() => uniqueCount(tokens), [tokens])
  const credits = count * CREDITS_PER_VERIFICATION
  const tooMany = count > BATCH_MAX_DOMAINS
  const short = balance !== null && credits > balance ? credits - balance : 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!count || busy || tooMany) return
    if (short) {
      await buyPack(setError, Math.min(CREDIT_PURCHASE.maxCredits, Math.max(CREDIT_PURCHASE.minCredits, short)))
      return
    }
    setBusy(true)
    setError(null)
    setRejected([])
    const r = await startBatch(tokens)
    if (r.ok) {
      navigate(`/batch/${encodeURIComponent(r.data.id)}`, { state: { skipped: r.data.rejected.length + r.data.duplicates.length } })
      return
    }
    setBusy(false)
    setRejected(r.error.rejected ?? [])
    if (r.error.kind === 'insufficient_credits') setError(`${fmtCount(r.error.missing ?? 0, 'credit')} missing for this list.`)
    else if (r.error.kind === 'rate_limited') setError('Too many batches from this connection. Try again in a few minutes.')
    else if (r.error.kind === 'bad_request') setError(r.error.message === 'no valid website in the list' ? 'None of these lines is a website address.' : capFirst(r.error.message))
    else setError(`The batch did not start: ${r.error.message}`)
  }

  return (
    <main className="batch">
      <TopBar>
        {balance !== null && (
          <span className="batch-balance num" data-credits>
            {fmtCount(Math.max(0, balance), 'credit')}
          </span>
        )}
      </TopBar>
      <form className="batch-new" onSubmit={(e) => void submit(e)} data-batch-new>
        <h1 className="batch-h">Check a list</h1>
        <label className="batch-label" htmlFor="batch-paste">
          Merchant websites, one per line or separated by commas
        </label>
        <textarea
          id="batch-paste"
          className="batch-paste"
          rows={10}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          placeholder={'holvi.com\nshumbazs.com'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy}
        />
        <div className="batch-run">
          <p className="batch-cost num" aria-live="polite">
            {balance === null && !isLocalHost() ? (
              <Link to={signInHref()}>Sign in to run a list</Link>
            ) : (
              <>
                {fmtCount(count, 'website')} · {fmtCount(credits, 'credit')}
              </>
            )}
            {count > 0 && <span className="batch-cost-eur"> ({fmtEur(credits * PER_CHECK)})</span>}
          </p>
          {short && !tooMany ? (
            <button type="submit" className="cta" data-buy>
              Buy {fmtCount(Math.max(CREDIT_PURCHASE.minCredits, short), 'check')} · {fmtEur(Math.max(CREDIT_PURCHASE.minCredits, short) * PER_CHECK)} + VAT
            </button>
          ) : (
            <button type="submit" className="cta" disabled={!count || busy || tooMany} aria-busy={busy} data-run-batch>
              {busy ? 'Starting…' : `Run ${fmtCount(count, 'check')}`}
            </button>
          )}
        </div>
        {tooMany && (
          <p className="batch-error" role="alert">
            At most {fmtCount(BATCH_MAX_DOMAINS, 'website')} in one batch.
          </p>
        )}
        {short > 0 && !tooMany && <p className="batch-note">{fmtCount(short, 'credit')} short of this list.</p>}
        {error && (
          <p className="batch-error" role="alert">
            {error}
          </p>
        )}
        {rejected.length > 0 && (
          <ul className="batch-rejected">
            {rejected.slice(0, 20).map((r) => (
              <li key={r.input}>
                <span className="mono">{r.input}</span> {r.reason}
              </li>
            ))}
          </ul>
        )}
        <p className="batch-note">
          One credit per website. A check that fails on our side gives its credit back. <Link to="/sweep">{PORTFOLIO_SWEEP.name}</Link>
        </p>
      </form>
    </main>
  )
}

const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// ---------- /batch/:id ----------

/** The word on a row and on the counts; colour only repeats it. */
function bucketLabel(b: BatchBucket, row?: BatchRow): string {
  if (b === 'pending') return row?.status === 'queued' ? 'Queued' : 'Checking'
  if (b === 'incomplete') return 'Incomplete'
  return riskBandLabel(b)
}
const COUNT_LABEL: Record<BatchBucket, string> = { escalate: 'Escalate', review: 'Review', no_findings: 'Nothing above low', incomplete: 'Incomplete', pending: 'Checking' }

export function BatchQueue() {
  const { id = '' } = useParams()
  const location = useLocation()
  const skipped = (location.state as { skipped?: number } | null)?.skipped ?? 0
  const [batch, setBatch] = useState<Batch | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.title = pageTitle('Batch')
  }, [])

  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      const r = await getBatch(id)
      if (!alive) return
      if (r.ok) {
        setBatch(r.data)
        setError(null)
        if (r.data.status === 'running') timer = setTimeout(load, 3000)
      } else if (r.error.kind === 'not_found') {
        setError('This batch is not on this account.')
      } else {
        // keep the last rows on screen and say the refresh failed; try again
        setError(`Could not refresh: ${r.error.message}`)
        timer = setTimeout(load, 3000)
      }
    }
    void load()
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
    }
  }, [id])

  const done = batch ? batch.rows.filter((r) => r.status === 'done' || r.status === 'error').length : 0

  return (
    <main className="batch">
      <TopBar>
        {batch && (
          <AboutData entry={fmtCount(batch.total, 'check')}>
            <AboutSection title="Order">
              <p>Escalate first (at least one high-severity finding), then Review, then Nothing above low, then Incomplete. Within a band, the order you pasted.</p>
            </AboutSection>
            <AboutSection title="Top finding">
              <p>The strongest finding of the check: highest severity, then the most recent. The date is when the change was first seen. Open the case for every finding, its sources and the memo.</p>
            </AboutSection>
            <AboutSection title="Incomplete">
              <p>A part of the check could not be completed, or the check failed. It is never counted as Nothing above low. A failed check gives its credit back.</p>
            </AboutSection>
            <AboutSection title="Credits">
              <p className="num">
                {fmtCount(batch.creditsCharged, 'credit')} used for {fmtCount(batch.total, 'website')}, {fmtEur(PER_CHECK)} each. Started {fmtDate(batch.createdAt)}
                {batch.finishedAt ? `, finished ${fmtDate(batch.finishedAt)}` : ''} (UTC). Each row is one check run by the same agent as a single check; a person decides on every case.
              </p>
            </AboutSection>
          </AboutData>
        )}
      </TopBar>
      <section className="batch-queue" data-batch-queue>
        <div className="batch-head">
          <div>
            <h1 className="batch-h">{batch ? `${fmtCount(batch.total, 'merchant')}` : 'Batch'}</h1>
            {batch && (
              <p className="batch-progress num" aria-live="polite" data-progress>
                {batch.status === 'done' ? 'All checks finished' : `${fmtCount(done)} of ${fmtCount(batch.total)} checked`}
                {skipped > 0 && ` · ${fmtCount(skipped, 'line')} skipped`}
              </p>
            )}
          </div>
          {batch && (
            <a className="batch-csv" href={batchCsvUrl(batch.id)} download data-csv>
              Download CSV
            </a>
          )}
        </div>
        {error && (
          <p className="batch-error" role="alert">
            {error}
          </p>
        )}
        {batch && (
          <>
            <dl className="batch-counts">
              {BATCH_BUCKET_ORDER.filter((b) => b !== 'pending' || batch.counts.pending > 0).map((b) => (
                <div key={b} className={`batch-count is-${b}`} data-count={b}>
                  <dt>{COUNT_LABEL[b]}</dt>
                  <dd className="num">{batch.counts[b]}</dd>
                </div>
              ))}
            </dl>
            <ol className="batch-rows">
              {batch.rows.map((r) => (
                <Row key={r.domain} row={r} freeDays={batch.sweep?.freeMonitoringDays} />
              ))}
            </ol>
          </>
        )}
      </section>
    </main>
  )
}

function Row({ row, freeDays }: { row: BatchRow; freeDays?: number }) {
  const finished = row.status === 'done' || row.status === 'error'
  const finding = row.topFinding ? row.topFinding.title : row.status === 'error' ? (row.error ?? 'The check failed') : row.bucket === 'incomplete' ? 'Part of the check could not be completed' : ''
  const body = (
    <>
      <span className="batch-domain">{row.domain}</span>
      <span className={`batch-band is-${row.bucket}`}>{bucketLabel(row.bucket, row)}</span>
      <span className="batch-finding">
        {finding}
        {row.topFinding && <span className="batch-date num"> {fmtDate(row.topFinding.at)}</span>}
        {freeDays && row.bucket === 'escalate' ? <span className="batch-free">Monitored free for {fmtCount(freeDays, 'day')}</span> : null}
      </span>
      <span className="batch-open" aria-hidden>
        {finished && row.verificationId ? 'Open' : ''}
      </span>
    </>
  )
  return (
    <li className={`batch-row is-${row.bucket}`} data-row={row.bucket}>
      {finished && row.verificationId ? (
        <Link to={`/cases/${encodeURIComponent(row.verificationId)}`} className="batch-row-link">
          {body}
        </Link>
      ) : (
        <div className="batch-row-link is-static">{body}</div>
      )}
    </li>
  )
}
