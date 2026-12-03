// /credits/return: CREEM sends the buyer back here; the checkout is confirmed with CREEM and the pack granted.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pageTitle } from '../app/brand'
import { checkoutIdFromUrl, confirmCheckout } from '../lib/api'
import { fmtCount } from '../lib/format'
import { TopBar } from './TopBar'
import '../styles/case.css'

type State = { kind: 'confirming' } | { kind: 'done'; balance: number } | { kind: 'error'; message: string }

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
      if (r.ok) setState({ kind: 'done', balance: r.data.balance })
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
        {state.kind === 'done' && (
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
    </main>
  )
}
