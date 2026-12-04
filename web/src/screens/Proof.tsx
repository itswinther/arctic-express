// Proof `/proof`: "<a> of <n> regulator-warned firms were escalated for review. <b> of <n> legitimate fintechs were." (brief section 4, row 3;
// headline metric changed from "raised a finding" to Escalate by the owner at 12:55; any-finding numbers live in ⓘ).
// The pair is the one thing at display size; one row of ring discs per side shows each firm.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { EvalRow, Verification } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { getCases } from '../lib/api'
import { escalateWithoutAdverseMedia, latestEval, openingStory, proofSummary, youngControl } from '../lib/derive'
import { fmtCount } from '../lib/format'
import { AboutData, AboutSection, safeHref } from './AboutData'
import { SiteFooter } from './SiteFooter'
import { TopBar } from './TopBar'
import { useCountUp } from './useCountUp'
import '../styles/proof.css'

/** One firm as a disc: one ring per capture (up to 14), the outer ring in the finding colour when it was escalated. */
function Disc({ row, index }: { row: EvalRow; index: number }) {
  const raised = !row.error && !row.incomplete?.length && row.riskBand === 'escalate'
  const rings = Math.max(1, Math.min(row.captures, 14))
  const R = 26
  const radii = Array.from({ length: rings }, (_, i) => 3 + ((R - 3) * (i + 1)) / rings)
  const label = `${row.domain}: ${fmtCount(row.captures, 'capture')}, ${row.error ? 'run failed' : row.incomplete?.length ? 'check incomplete' : raised ? 'escalated' : row.riskBand === 'review' ? 'review' : 'no findings'}`
  return (
    <li className={`disc${raised ? ' is-raised' : ''}${row.error ? ' is-error' : ''}`} style={{ '--i': index } as React.CSSProperties} title={label}>
      <svg viewBox="-28 -28 56 56" role="img" aria-label={label}>
        {radii.map((r, i) => (
          <circle key={i} r={r} className={i === rings - 1 ? 'disc-outer' : 'disc-ring'} />
        ))}
      </svg>
    </li>
  )
}

/** Few firms: large discs; a full evaluation (20 a side): smaller, so a side stays within two rows. */
const discSize = (n: number) => (n <= 8 ? 'clamp(64px, 5vw, 96px)' : n <= 14 ? 'clamp(48px, 3.6vw, 68px)' : 'clamp(36px, 2.6vw, 50px)')

function Side({ value, caption, rows, row }: { value: number; caption: string; rows: EvalRow[]; row: number }) {
  const shown = useCountUp(value, 1200)
  return (
    <div className="proof-side">
      <div className="proof-num num" aria-hidden>
        {shown}
      </div>
      <p className="proof-caption" aria-hidden>
        {caption}
      </p>
      <ul className="discs" style={{ '--row': row, '--disc': discSize(rows.length) } as React.CSSProperties} aria-label={caption}>
        {rows.map((r, i) => (
          <Disc key={r.domain} row={r} index={i} />
        ))}
      </ul>
    </div>
  )
}

/** The number is set large; the caption carries the rest of the sentence. */
const captionOf = (total: number, who: string) => `of ${total} ${who} escalated for review`

export default function Proof() {
  const [cases, setCases] = useState<Verification[] | null>(null)
  useEffect(() => {
    document.title = pageTitle('Proof')
    getCases().then((r) => setCases(r.ok ? r.data : []))
  }, [])
  const evals = useMemo(() => latestEval(), [])
  const summary = useMemo(() => (cases ? proofSummary(evals, cases) : null), [evals, cases])
  const story = useMemo(() => (cases ? openingStory(cases) : null), [cases])
  // "Isn't this circular?": the warned label and the adverse-media hit are often the same regulator page.
  const noMedia = useMemo(() => escalateWithoutAdverseMedia(evals), [evals])
  const young = useMemo(() => youngControl(), [])

  if (!summary) return <main className="proof" />
  const warnedRows = summary.rows.filter((r) => r.label === 'regulator_warning')
  const legitRows = summary.rows.filter((r) => r.label === 'legitimate')

  return (
    <main className="proof">
      <TopBar>
        <AboutData entry={fmtCount(summary.rows.length, 'firm')}>
          <AboutSection title="What is counted">
            <p className="about-text">
              A firm is escalated when its check ends in the risk band Escalate: at least one high-severity finding. A person then
              decides; the check never approves or rejects on its own. Each disc is one firm, with one ring per capture of its
              website; the outer ring is orange when the firm was escalated.
              {summary.errors > 0 && ` ${fmtCount(summary.errors, 'run')} that failed are left out of both counts.`}
              {summary.incomplete > 0 &&
                ` ${fmtCount(summary.incomplete, 'run')} where part of the check failed after retries are left out of both counts.`}
            </p>
          </AboutSection>
          <AboutSection title="Key">
            <p className="about-text">
              One disc per firm, one ring per capture of its website (up to 14 drawn): a long history reads as a dense disc, a
              young site as a single ring. Orange outer ring = escalated; grey = not escalated or not fully checked; faded = the
              run failed.
            </p>
          </AboutSection>
          {noMedia && (
            <AboutSection title="Without adverse media (is it circular?)">
              <p className="about-text">
                The adverse-media search often finds the regulator&rsquo;s own warning page, which is also where the warned label
                comes from. Leaving every adverse-media finding out of the same runs, {noMedia.warned.escalated} of{' '}
                {noMedia.warned.total} regulator-warned firms and {noMedia.legitimate.escalated} of {noMedia.legitimate.total}{' '}
                legitimate fintechs still reach Escalate on their web history alone
                {noMedia.legitimate.domains.length > 0 && ` (legitimate: ${noMedia.legitimate.domains.join(', ')})`}. Source:{' '}
                <span className="mono">{noMedia.file}</span>, flags without adverse media, Escalate = at least one high-severity
                finding.
              </p>
              {young && (
                <p className="about-text">
                  Young but legitimate: on {young.total} legitimate firms with new websites, {young.escalated} reached Escalate
                  {young.onAgeAlone.length === young.escalated ? ', all on site age alone' : `, ${young.onAgeAlone.length} on site age alone`}
                  {young.onAgeAlone.length > 0 && ` (${young.onAgeAlone.join(', ')})`}. Source: <span className="mono">{young.file}</span>.
                </p>
              )}
            </AboutSection>
          )}
          <AboutSection title="Any finding, not only Escalate">
            <p className="about-text">
              Counting Review as well as Escalate: {summary.warned.raised} of {summary.warned.total} regulator-warned firms and{' '}
              {summary.legitimate.raised} of {summary.legitimate.total} legitimate fintechs raised at least one finding.
            </p>
          </AboutSection>
          <AboutSection title="Source">
            <p className="about-text">
              {summary.source === 'evaluation' ? (
                <>
                  Evaluation file <span className="mono">{summary.file}</span>
                  {evals?.finishedAt ? '.' : ', still running.'}
                </>
              ) : (
                <>The frozen checks in data/cases. The evaluation has not written its file yet, so only these firms are counted.</>
              )}
            </p>
          </AboutSection>
          <AboutSection title="Firms and where each label comes from">
            <ul className="about-sources">
              {summary.rows.map((r) => {
                const href = safeHref(r.labelSource)
                return (
                  <li key={r.domain} className="about-source proof-label-row">
                    <span>{r.domain}</span>
                    <span className="about-date">{r.label === 'regulator_warning' ? 'regulator warning' : 'legitimate'}</span>
                    {href ? (
                      <a href={href} target="_blank" rel="noreferrer noopener">
                        label source
                      </a>
                    ) : (
                      <span className="about-date">{r.labelSource}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </AboutSection>
        </AboutData>
      </TopBar>

      <h1 className="sr-only">{summary.sentence}</h1>
      <div className="proof-pair">
        <Side value={summary.warned.escalated} caption={captionOf(summary.warned.total, 'regulator-warned firms were')} rows={warnedRows} row={0} />
        <Side value={summary.legitimate.escalated} caption={captionOf(summary.legitimate.total, 'legitimate fintechs were')} rows={legitRows} row={1} />
      </div>
      <p className="proof-def mono">Escalate = at least one high-severity finding. A person decides.</p>
      {noMedia && (
        <p className="proof-def proof-alone mono" data-proof-alone>
          Web history alone, no adverse media: {noMedia.warned.escalated} of {noMedia.warned.total} warned, {noMedia.legitimate.escalated} of{' '}
          {noMedia.legitimate.total} legitimate escalated.
        </p>
      )}

      {story && (
        <div className="proof-next arrive" style={{ '--delay': '1.1s' } as React.CSSProperties}>
          <Link className="cta" to={`/cases/${encodeURIComponent(story.caseId)}`} data-next>
            Run a check <span className="arrow" aria-hidden>→</span>
          </Link>
        </div>
      )}
      <SiteFooter />
    </main>
  )
}
