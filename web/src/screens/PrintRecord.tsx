// "Download for the file": a case (or the Sweep sample) printed as a clean A4 record through the browser's print dialog
// (save as PDF). The record below is hidden on screen and shown only in print (styles/print.css), so the on-screen look
// never changes. Every value comes from the Verification; the printed time is taken when the dialog opens.
import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Flag, Verification } from '../../../shared/contract'
import { getAudit } from '../lib/api'
import { fmtDate } from '../lib/format'
import { registerLine, safeHref } from './AboutData'

/** Memo text for paper and for the sample: "[v_x:F0, v_x:F1]" -> "[F0, F1]", "[register]" -> "[register lookup]". */
export function memoPlain(text: string): string {
  return text.replace(/\[register\]/g, '[register lookup]').replace(/\[([^\]]*?:F\d+[^\]]*)\]/g, (_, ids: string) => {
    const short = ids
      .split(/[,;]\s*/)
      .map((x) => x.trim().split(':').pop() ?? '')
      .filter((x) => /^F\d+$/.test(x))
    return short.length ? `[${short.join(', ')}]` : ''
  })
}

const SEV_WORD = { high: 'High', medium: 'Medium', low: 'Low' } as const
const utc = (iso: string) => `${iso.slice(0, 16).replace('T', ' ')} UTC`

/** The time the record is printed: now, refreshed when the print dialog opens. */
export function usePrintedAt(): string {
  const [at, setAt] = useState(() => new Date().toISOString())
  useEffect(() => {
    const on = () => flushSync(() => setAt(new Date().toISOString()))
    window.addEventListener('beforeprint', on)
    return () => window.removeEventListener('beforeprint', on)
  }, [])
  return at
}

/** One finding with its date and every source (URL + capture or publication date). Used on paper and in the sample. */
export function FlagRecord({ f }: { f: Flag }) {
  return (
    <li className="rec-flag">
      <p className="rec-flag-head">
        <span className="rec-date mono">{fmtDate(f.at)}</span>
        <span className="rec-sev">{SEV_WORD[f.severity]}</span>
        <span className="rec-title">
          {f.title} <span className="rec-id mono">{f.id.split(':').pop()}</span>
        </span>
      </p>
      {f.detail && <p className="rec-detail">{f.detail}</p>}
      {(f.before || f.after) && (
        <p className="rec-detail">
          Before: {f.before || 'not shown'} → After: {f.after || 'not shown'}
        </p>
      )}
      {f.sources.length > 0 && (
        <ul className="rec-sources">
          {f.sources.map((s, i) => {
            const href = safeHref(s.url)
            const when = s.capturedAt ? `captured ${fmtDate(s.capturedAt)}` : s.publishedAt ? `published ${fmtDate(s.publishedAt)}` : ''
            return (
              <li key={i}>
                {href ? (
                  <a className="print-url" href={href} target="_blank" rel="noopener noreferrer">
                    {s.url}
                  </a>
                ) : (
                  <span>{s.url}</span>
                )}
                {when && <span className="rec-when"> · {when}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}

export function PrintButton({ className = '' }: { className?: string }) {
  return (
    <button type="button" className={`print-btn ${className}`} onClick={() => window.print()} data-print>
      Download for the file
    </button>
  )
}

/** The case as a record: company, check date, band, every finding with its sources, the decision, the printed time. */
export function PrintRecord({ v, band, decision }: { v: Verification; band: string; decision: string }) {
  const printedAt = usePrintedAt()
  const flags = [...v.flags].sort((a, b) => a.at.localeCompare(b.at))
  // the evidence fingerprint (SHA-256 of everything on this case, server/audit.ts); a failed read is printed as such
  const [hash, setHash] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    getAudit(v.id).then((r) => alive && setHash(r.ok ? `${r.data.recomputedHash}${r.data.matches ? '' : ' (changed since the check)'}` : 'could not be read'))
    return () => void (alive = false)
  }, [v.id, v.completedAt])
  return (
    <section className="print-only print-record" data-print-record>
      <h1 className="rec-h">{v.companyName ?? v.domain}</h1>
      <dl className="rec-meta">
        <div>
          <dt>Website</dt>
          <dd className="mono">{v.domain}</dd>
        </div>
        <div>
          <dt>Check date</dt>
          <dd className="mono">{utc(v.completedAt ?? v.requestedAt)}</dd>
        </div>
        <div>
          <dt>Risk band</dt>
          <dd>{band}</dd>
        </div>
        <div>
          <dt>First seen</dt>
          <dd className="mono">{v.firstSeenAt ? fmtDate(v.firstSeenAt) : 'no capture'}</dd>
        </div>
        <div>
          <dt>Captures read</dt>
          <dd className="mono">{v.layers.length}</dd>
        </div>
        <div>
          <dt>Decision</dt>
          <dd>{decision}</dd>
        </div>
        <div>
          <dt>Check id</dt>
          <dd className="mono">{v.id}</dd>
        </div>
        <div>
          <dt>Evidence fingerprint (SHA-256)</dt>
          <dd className="mono">{hash ?? 'reading…'}</dd>
        </div>
      </dl>
      {v.incomplete?.length ? (
        <>
          <h2 className="rec-h2">Not completed</h2>
          <ul className="rec-list">
            {v.incomplete.map((x, i) => (
              <li key={i}>{x.message}</li>
            ))}
          </ul>
        </>
      ) : null}
      <h2 className="rec-h2">Findings ({flags.length})</h2>
      {flags.length ? (
        <ol className="rec-flags">
          {flags.map((f) => (
            <FlagRecord key={f.id} f={f} />
          ))}
        </ol>
      ) : (
        <p className="rec-detail">No finding in this check's record.</p>
      )}
      {v.register && (
        <>
          <h2 className="rec-h2">Register lookup</h2>
          <p className="rec-detail">
            {registerLine(v.register)}. {v.register.summary} Checked {fmtDate(v.register.checkedAt)}.
          </p>
          <ul className="rec-sources">
            {v.register.sources.map((s, i) => (
              <li key={i}>
                <span>{s.url}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="rec-h2">Memo</h2>
      {v.memo ? (
        memoPlain(v.memo)
          .split(/\n{2,}/)
          .map((p, i) => (
            <p key={i} className="rec-memo">
              {p}
            </p>
          ))
      ) : (
        <p className="rec-detail">No memo for this check.</p>
      )}
      <p className="rec-foot mono">
        Automated check, {v.model || 'model not recorded'}, {fmtDate(v.completedAt ?? v.requestedAt)}. A person decides; the agent gives no verdict. Printed {utc(printedAt)}.
      </p>
    </section>
  )
}
