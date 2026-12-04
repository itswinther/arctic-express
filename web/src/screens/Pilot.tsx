// /sweep (alias /pilot): the Portfolio Sweep sales page. Written from the buyer's side (owner 2026-12-04 12:10): what the
// risk team gets comes first, as a short rubric; the price sits with the buy button. The sample report shows the
// deliverable itself. CREEM checkout via POST /api/sweep/checkout. Phone first: the link is sent in DMs.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CREDIT_PACK, CREDITS_PER_VERIFICATION, PORTFOLIO_SWEEP as SWEEP } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { startSweepCheckout } from '../lib/api'
import { fmtCount, fmtEur } from '../lib/format'
import { buyPack } from './NewCheck'
import { TopBar } from './TopBar'
import { signInHref } from './session'
import '../styles/batch.css'

const PER_CHECK = (CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION

const HEADLINE = 'Know which of your business customers need a second look.'
const SUB = `Send us the websites of up to ${fmtCount(SWEEP.batchDomains)} businesses you already serve. Within ${SWEEP.deliveryHours} hours your risk team has a ranked list and the evidence behind every flag.`
/** What the buyer gets: one short label and what it means for their team. */
export const SWEEP_GETS: { what: string; detail: string }[] = [
  { what: 'Every business checked', detail: `Up to ${fmtCount(SWEEP.batchDomains)} websites, each read across its whole archived history, not just today's page.` },
  { what: 'A ranked report', detail: 'Escalate, Review or nothing above low, so your team starts with the few that matter.' },
  { what: 'The evidence for each flag', detail: 'What changed, when, and the source capture, in a memo you can file (PDF with an evidence fingerprint).' },
  { what: 'A walkthrough with us', detail: `${SWEEP.callMinutes} minutes on the Escalate cases with your risk lead.` },
  { what: `${SWEEP.freeMonitoringDays} days of watching`, detail: 'The Escalate cases are monitored; you get an alert if a site changes.' },
  { what: 'Your team decides', detail: 'The report gives no verdicts. Approve, ask for information or offboard: your call.' },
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
    if (!r.ok && r.error.message === 'sign_in_required') return window.location.assign(signInHref()) // accounts: buy on your own account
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
        <p className="pilot-kicker">{SWEEP.name}</p>
        <h1 className="pilot-h">{HEADLINE}</h1>
        <p className="pilot-sub">{SUB}</p>
        <h2 className="pilot-h2">What you get</h2>
        <ol className="pilot-lines">
          {SWEEP_GETS.map((g) => (
            <li key={g.what}>
              <span>
                <strong className="pilot-what">{g.what}</strong>
                {g.detail}
              </span>
            </li>
          ))}
        </ol>
        <p className="pilot-sample">
          <Link to="/sweep/sample" data-sample-link>
            See a sample report <span aria-hidden>→</span>
          </Link>
        </p>
        <div className="pilot-buy">
          <p className="pilot-price">
            <span className="num">{fmtEur(SWEEP.priceEur)}</span> one-off, plus VAT
          </p>
          <button type="button" className="cta pilot-cta" onClick={() => void buy()} disabled={busy !== null} aria-busy={busy === 'sweep'} data-buy-sweep>
            {busy === 'sweep' ? 'Opening CREEM…' : 'Start a Sweep'}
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
