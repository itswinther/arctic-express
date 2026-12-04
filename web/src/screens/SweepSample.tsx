// /sweep/sample: a public sample of the Portfolio Sweep report, so a buyer sees exactly what they pay for. Built only
// from files (GET /api/sweep/sample: the evaluation file and its runs in evidence/). Counts per band, then the ranked
// list: Escalate, Review, then the rest collapsed. A row opens its memo and dated findings with their sources.
// Bands only, never a verdict on a firm; method and files behind the ⓘ entry.
import { useEffect, useState } from 'react'
import { PORTFOLIO_SWEEP as SWEEP, type RiskBand, type SweepSample as Sample, type SweepSampleRow } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { SWEEP_SAMPLE_CSV_URL, getSweepSample, startSweepCheckout } from '../lib/api'
import { fmtCount, fmtDate, fmtEur } from '../lib/format'
import { AboutData, AboutSection, safeHref } from './AboutData'
import { FlagRecord, PrintButton, memoPlain, usePrintedAt } from './PrintRecord'
import { TopBar } from './TopBar'
import { signInHref } from './session'
import '../styles/batch.css'
import '../styles/sweep-sample.css'

const BAND: Record<RiskBand, string> = { escalate: 'Escalate', review: 'Review', no_findings: 'Nothing above low' }

export function SweepSample() {
  const [data, setData] = useState<Sample | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [showRest, setShowRest] = useState(false)
  const [busy, setBusy] = useState(false)
  const [buyError, setBuyError] = useState<string | null>(null)
  const printedAt = usePrintedAt()

  useEffect(() => {
    document.title = pageTitle('Sample report')
    window.scrollTo(0, 0)
    let alive = true
    getSweepSample().then((r) => {
      if (!alive) return
      if (r.ok) setData(r.data)
      else setLoadError(r.error.message)
    })
    return () => void (alive = false)
  }, [])

  const toggle = (domain: string) =>
    setOpen((cur) => {
      const next = new Set(cur)
      if (next.has(domain)) next.delete(domain)
      else next.add(domain)
      return next
    })

  // Same checkout as /sweep (Pilot.tsx).
  const buy = async () => {
    setBusy(true)
    setBuyError(null)
    const r = await startSweepCheckout()
    if (!r.ok && r.error.message === 'sign_in_required') return window.location.assign(signInHref())
    if (r.ok) {
      window.location.assign(r.data.checkoutUrl)
      return
    }
    setBuyError(r.error.status === 503 ? 'Payments are not open right now. Try again soon.' : `CREEM checkout did not open: ${r.error.message}`)
    setBusy(false)
  }

  const flagged = data ? data.rows.filter((r) => r.riskBand !== 'no_findings') : []
  const rest = data ? data.rows.filter((r) => r.riskBand === 'no_findings') : []
  const ev = data?.evaluation

  return (
    <main className="batch ss" data-sweep-sample>
      <TopBar>
        {data && ev && (
          <AboutData entry={fmtCount(ev.firms, 'firm')}>
            <AboutSection title="What this is">
              <p>
                A sample of the {SWEEP.name} report, built from our public evaluation set: {fmtCount(ev.firms, 'firm')}, {fmtCount(ev.warned)} on the UK
                FCA warning list and {fmtCount(ev.licensed)} licensed. Each row is one full check by the same agent a buyer gets: the company's web
                history (Keenable Time Machine), adverse media, and a memo written by a Verda model. The firms were checked between{' '}
                {fmtDate(ev.startedAt)} and {fmtDate(ev.finishedAt ?? ev.startedAt)}.
              </p>
            </AboutSection>
            <AboutSection title="Bands">
              <p>
                Escalate: at least one high-severity finding; a person should look. Review: a medium-severity finding. Nothing above low: only
                low-severity notes. A band is not a verdict on the firm: a person decides.
              </p>
            </AboutSection>
            <AboutSection title="Order">
              <p>Escalate first, then Review, then the rest. Within a band: more high-severity findings first, then more medium, then more low.</p>
            </AboutSection>
            <AboutSection title="Findings on a row">
              <p>
                The strongest one or two: highest severity, then the most recent. The date is when the change was first seen. Open a row for the
                memo and every finding with its sources and capture dates.
              </p>
            </AboutSection>
            <AboutSection title="Files">
              <p className="num">
                {ev.file} (labels and bands) and the run each row names in evidence/runs/. Built {fmtDate(data.generatedAt)} from those files; rebuilt
                when they change.
                {data.leftOut.length > 0 && ` ${fmtCount(data.leftOut.length, 'firm')} left out: no finished, complete record of the check.`}
              </p>
              {data.leftOut.length > 0 && (
                <ul className="ss-left">
                  {data.leftOut.map((l) => (
                    <li key={l.domain}>
                      <span className="mono">{l.domain}</span> {l.reason}
                    </li>
                  ))}
                </ul>
              )}
            </AboutSection>
          </AboutData>
        )}
      </TopBar>

      <section className="batch-queue ss-body">
        <div className="batch-head">
          <div>
            <h1 className="batch-h">Sample report</h1>
            {ev && (
              <p className="batch-progress ss-lede" data-lede>
                A sample built from our public evaluation set of {fmtCount(ev.firms, 'firm')}: {fmtCount(ev.warned)} on the UK FCA warning list,{' '}
                {fmtCount(ev.licensed)} licensed (their names withheld here).
              </p>
            )}
          </div>
          {data && (
            <div className="ss-actions">
              <button type="button" className="cta pilot-cta ss-cta" onClick={() => void buy()} disabled={busy} aria-busy={busy} data-buy-sweep>
                {busy ? 'Opening CREEM…' : `Buy the Sweep · ${fmtEur(SWEEP.priceEur)} + VAT`}
              </button>
              <a className="batch-csv" href={SWEEP_SAMPLE_CSV_URL} download data-csv>
                Download CSV
              </a>
              <PrintButton className="batch-csv" />
            </div>
          )}
        </div>

        {buyError && (
          <p className="pilot-error" role="alert">
            {buyError}
          </p>
        )}
        {loadError && (
          <p className="batch-error" role="alert">
            The sample did not load: {loadError}
          </p>
        )}

        {data && (
          <>
            <dl className="batch-counts">
              {(['escalate', 'review', 'no_findings'] as RiskBand[]).map((b) => (
                <div key={b} className={`batch-count is-${b}`} data-count={b}>
                  <dt>{BAND[b]}</dt>
                  <dd className="num">{data.counts[b]}</dd>
                </div>
              ))}
              {data.leftOut.length > 0 && (
                <div className="batch-count is-incomplete" data-count="left-out">
                  <dt>Left out (incomplete)</dt>
                  <dd className="num">{data.leftOut.length}</dd>
                </div>
              )}
            </dl>

            <ol className="batch-rows">
              {flagged.map((r) => (
                <Row key={r.domain} row={r} isOpen={open.has(r.domain)} onToggle={() => toggle(r.domain)} />
              ))}
            </ol>

            {rest.length > 0 && (
              <>
                <button type="button" className="ss-rest-toggle" aria-expanded={showRest} onClick={() => setShowRest((x) => !x)} data-rest-toggle>
                  <span>{BAND.no_findings}</span>
                  <span className="num">{rest.length}</span>
                  <Chevron />
                </button>
                <ol className={`batch-rows ss-rest${showRest ? '' : ' is-collapsed'}`}>
                  {rest.map((r) => (
                    <Row key={r.domain} row={r} isOpen={open.has(r.domain)} onToggle={() => toggle(r.domain)} />
                  ))}
                </ol>
              </>
            )}

            <p className="print-only rec-foot mono">
              Built {data.generatedAt.slice(0, 16).replace('T', ' ')} UTC from {data.evaluation.file} and evidence/runs/. Bands only: a person decides. Printed{' '}
              {printedAt.slice(0, 16).replace('T', ' ')} UTC.
            </p>
          </>
        )}
      </section>
    </main>
  )
}

function Chevron() {
  return (
    <svg className="ss-chev" viewBox="0 0 20 20" aria-hidden>
      <path d="M6 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Row({ row, isOpen, onToggle }: { row: SweepSampleRow; isOpen: boolean; onToggle: () => void }) {
  const labelHref = row.labelSource ? safeHref(row.labelSource) : undefined
  return (
    <li className={`batch-row is-${row.riskBand} ss-row${isOpen ? ' is-open' : ''}`} data-row={row.riskBand}>
      <button type="button" className="batch-row-link ss-row-btn" onClick={onToggle} aria-expanded={isOpen}>
        <span className="batch-domain">
          {row.domain}
          {row.companyName && row.companyName.toLowerCase() !== row.domain && <span className="ss-company">{row.companyName}</span>}
        </span>
        <span className={`batch-band is-${row.riskBand}`}>{BAND[row.riskBand]}</span>
        <span className="batch-finding">
          {row.topFindings.length ? (
            row.topFindings.map((f, i) => (
              <span key={i} className="ss-f">
                {f.title}
                <span className="batch-date num">{fmtDate(f.at)}</span>
              </span>
            ))
          ) : (
            <span className="ss-f">No finding in the record</span>
          )}
        </span>
        <span className="batch-open ss-open">
          Memo
          <Chevron />
        </span>
      </button>
      {isOpen && (
        <div className="ss-expand" data-memo>
          {row.memo ? (
            memoPlain(row.memo)
              .split(/\n{2,}/)
              .map((p, i) => (
                <p key={i} className="ss-memo">
                  {p}
                </p>
              ))
          ) : (
            <p className="ss-memo is-quiet">No memo for this check.</p>
          )}
          {row.flags.length > 0 && (
            <ol className="rec-flags">
              {row.flags.map((f) => (
                <FlagRecord key={f.id} f={f} />
              ))}
            </ol>
          )}
          <p className="ss-sign mono">
            Automated check, {row.model || 'model not recorded'}, {fmtDate(row.checkedAt)} · {fmtCount(row.captures, 'capture')} · {row.verificationId}
          </p>
          <p className="ss-sign">
            Evaluation label: {row.label === 'regulator_warning' ? 'on the UK FCA warning list' : 'licensed'}
            {labelHref && (
              <>
                {' · '}
                <a href={labelHref} target="_blank" rel="noopener noreferrer">
                  source
                </a>
              </>
            )}
          </p>
        </div>
      )}
    </li>
  )
}
