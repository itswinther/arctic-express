// /sweep (alias /pilot): the Portfolio Sweep sales page (owner, 2026-12-04 10:45). One headline, one sub-line, three
// short lines, one buy button (CREEM checkout via POST /api/sweep/checkout), and a quiet line that starts the existing
// 20-check pack checkout. Built for a phone first: the link is sent in DMs. Numbers come from shared/contract.ts.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CREDIT_PACK, CREDITS_PER_VERIFICATION, PORTFOLIO_SWEEP as SWEEP } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { startSweepCheckout } from '../lib/api'
import { fmtCount, fmtEur } from '../lib/format'
import { buyPack } from './NewCheck'
import { TopBar } from './TopBar'
import '../styles/batch.css'

const PER_CHECK = (CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION

const SUB = `We check up to ${fmtCount(SWEEP.batchDomains)} of your business customers' web histories in ${SWEEP.deliveryHours} hours and tell you which ones need a second look: dated, sourced, ready for your risk team to decide.`
const LINES = [
  `Up to ${fmtCount(SWEEP.batchDomains)} businesses from your list of websites`,
  'A ranked report (Escalate, Review, nothing above low) with a memo for each flagged business: what changed, when, the source',
  `A ${SWEEP.callMinutes}-minute walkthrough of the Escalate cases, plus ${SWEEP.freeMonitoringDays} days of free monitoring for them`,
]

export function Sweep() {
  const [busy, setBusy] = useState<'sweep' | 'pack' | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    document.title = pageTitle(SWEEP.name)
    window.scrollTo(0, 0)
  }, [])

  const buy = async () => {
    setBusy('sweep')
    setError(null)
    const r = await startSweepCheckout()
    if (!r.ok && r.error.message === 'sign_in_required') return window.location.assign('/signin') // accounts: buy on your own account
    if (r.ok) {
      window.location.assign(r.data.checkoutUrl)
      return
    }
    setError(r.error.status === 503 ? 'Payments are not open right now. Try again soon.' : `CREEM checkout did not open: ${r.error.message}`)
    setBusy(null)
  }
  const buyChecks = async () => {
    setBusy('pack')
    setError(null)
    await buyPack(setError, CREDIT_PACK.credits)
    setBusy(null)
  }

  return (
    <main className="pilot">
      <TopBar />
      <article className="pilot-body">
        <h1 className="pilot-h">
          {SWEEP.name} · <span className="num">{fmtEur(SWEEP.priceEur)}</span>
        </h1>
        <p className="pilot-sub">{SUB}</p>
        <ol className="pilot-lines">
          {LINES.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ol>
        <p className="pilot-quiet">
          <Link to="/sweep/sample" data-sample-link>
            See a sample report
          </Link>
        </p>
        <div className="pilot-buy">
          <button type="button" className="cta pilot-cta" onClick={() => void buy()} disabled={busy !== null} aria-busy={busy === 'sweep'} data-buy-sweep>
            {busy === 'sweep' ? 'Opening CREEM…' : `Buy the Sweep · ${fmtEur(SWEEP.priceEur)} + VAT`}
          </button>
          {error && (
            <p className="pilot-error" role="alert">
              {error}
            </p>
          )}
          <p className="pilot-quiet">
            <button type="button" className="pilot-link" onClick={() => void buyChecks()} disabled={busy !== null} data-buy-pack>
              {busy === 'pack' ? 'Opening CREEM…' : `Or buy checks one by one: ${fmtCount(CREDIT_PACK.credits, 'check')} for ${fmtEur(CREDIT_PACK.priceEur)} (${fmtEur(PER_CHECK)} each)`}
            </button>
          </p>
        </div>
      </article>
    </main>
  )
}
