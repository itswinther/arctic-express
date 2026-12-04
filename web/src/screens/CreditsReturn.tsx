// /credits/return: CREEM sends the buyer back here; the checkout is confirmed with CREEM and the pack granted.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pageTitle } from '../app/brand'
import { checkoutIdFromUrl, confirmCheckout } from '../lib/api'
import { fmtCount } from '../lib/format'
import { SiteFooter } from './SiteFooter'
import { TopBar } from './TopBar'
import '../styles/case.css'

type State = { kind: 'confirming' } | { kind: 'done'; balance: number; sweep?: boolean } | { kind: 'error'; message: string }

export default function CreditsReturn() {
  const [state, setState] = useState<State>({ kind: 'confirming' })
  useEffect(() => {
    document.title = pageTitle('Credits')
    const id = checkoutIdFromUrl()
    if (!id) return setState({ kind: 'error', message: 'CREEM did not send a checkout id back.' })
    let alive = true
    let tries = 0
    const attempt = async () => {
      const r = await confirmCheckout(id)
      if (!alive) return
      if (r.ok) setState({ kind: 'done', balance: r.data.balance, sweep: (r.data as { sweep?: boolean }).sweep === true })
      else if (r.error.kind === 'checkout_pending' && tries++ < 8) setTimeout(attempt, 1500)
      else setState({ kind: 'error', message: `CREEM has not confirmed the payment: ${r.error.message}` })
    }
    void attempt()
    return () => void (alive = false)
  }, [])

  return (
    <main className="case is-new">
      <TopBar />
      <div className="case-new">
        {state.kind === 'confirming' && <h1 className="case-new-h">Confirming the payment with CREEM…</h1>}
        {state.kind === 'done' && state.sweep && (
          <>
            {/* Portfolio Sweep bought (server/sweeps.ts logged the order): what happens next. */}
            <h1 className="case-new-h" data-sweep-return>
              Thanks. Your Portfolio Sweep is booked.
            </h1>
            <p className="memo-wait">
              Send the list of websites (up to 250) to <a href="mailto:sales@tervas.app?subject=Portfolio%20Sweep%3A%20our%20list">sales@tervas.app</a>; we
              deliver the ranked report within 48 hours and walk your risk lead through the Escalate cases. The Escalate cases are
              monitored free for 30 days. {fmtCount(state.balance, 'check')} on your account.
            </p>
          </>
        )}
        {state.kind === 'done' && !state.sweep && (
          <>
            <h1 className="case-new-h num" data-credits-return>
              {fmtCount(state.balance, 'check')} left
            </h1>
            <p className="memo-wait">The credit pack is paid and added to the account.</p>
            <Link className="cta" to="/cases/new">
              Run a check <span className="arrow" aria-hidden>→</span>
            </Link>
          </>
        )}
        {state.kind === 'error' && (
          <>
            <h1 className="case-new-h">No credits added</h1>
            <p className="memo-wait">{state.message}</p>
            <Link className="cta" to="/cases/new">
              Back to checks <span className="arrow" aria-hidden>→</span>
            </Link>
          </>
        )}
      </div>
      <SiteFooter />
    </main>
  )
}
