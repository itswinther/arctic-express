// /account (accounts spec rung 3): who you are, checks left, buy more (the pricing packs and the sweep), invoices and
// billing (CREEM's hosted portal), your own checks, sign out. Signed out: the sign-in card.
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { RiskBand } from '../../../shared/contract'
import { pageTitle } from '../app/brand'
import { riskBandLabel } from '../lib/derive'
import { fmtDate } from '../lib/format'
import { StandardPlans, SupportLine, SweepOffer } from './PricingPlans'
import { EmailSignIn, GoogleButton } from './SignIn'
import { SiteFooter } from './SiteFooter'
import { TopBar } from './TopBar'
import { useSession } from './session'
import '../styles/legal.css'
import '../styles/account.css'

interface MyCheck {
  id: string
  domain: string
  at: string
  status: 'running' | 'done' | 'error'
  riskBand: RiskBand | null
}

const outcome = (c: MyCheck) => (c.status === 'running' ? 'Running' : c.status === 'error' ? 'Did not finish (credit returned)' : c.riskBand ? riskBandLabel(c.riskBand) : '')

export default function Account() {
  const { me, loaded, refresh, signOut } = useSession()
  const { search } = useLocation()
  const welcome = Number(new URLSearchParams(search).get('welcome') ?? 0)
  const [checks, setChecks] = useState<MyCheck[] | null>(null)
  const [portal, setPortal] = useState<'idle' | 'opening' | 'error'>('idle')

  useEffect(() => {
    document.title = pageTitle('Account')
    void refresh() // fresh balance every time the page opens (after a purchase or a check)
  }, [refresh])
  useEffect(() => {
    if (!me) return setChecks(null)
    let alive = true
    fetch('/api/account/checks', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => alive && setChecks(Array.isArray(d) ? d : []))
      .catch(() => alive && setChecks([]))
    return () => void (alive = false)
  }, [me?.customerId])

  const openPortal = async () => {
    setPortal('opening')
    try {
      const r = await fetch('/api/account/portal', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' })
      const d = (await r.json().catch(() => ({}))) as { url?: string }
      if (r.ok && d.url) return window.location.assign(d.url)
    } catch {
      // shown below
    }
    setPortal('error')
  }

  if (!loaded) return <main className="legal account-page" />
  if (!me)
    return (
      <main className="legal account-page">
        <TopBar />
        <article className="legal-body">
          <h1 className="legal-h">Your account</h1>
          <p className="legal-lead">Sign in to see your checks, credits and invoices.</p>
          <div className="account-signin">
            <GoogleButton size="large" />
            <EmailSignIn />
          </div>
        </article>
        <SiteFooter />
      </main>
    )

  return (
    <main className="legal account-page">
      <TopBar />
      <div className="legal-split">
        <article className="legal-body">
          <h1 className="legal-h num" data-account-balance>
            {me.balance === null ? 'Your account' : `${me.balance} ${me.balance === 1 ? 'check' : 'checks'} left`}
          </h1>
          <p className="legal-lead account-who">
            {me.email ?? 'Signed in'}
            {welcome > 0 && <span className="account-welcome"> · {welcome} free checks added</span>}
          </p>
          <div className="account-actions">
            <Link className="cta" to="/cases/new">
              Check a website <span className="arrow">→</span>
            </Link>
            <button type="button" className="plans-btn" onClick={() => void openPortal()} disabled={portal === 'opening'} aria-busy={portal === 'opening'} data-portal>
              {portal === 'opening' ? 'Opening CREEM…' : 'Invoices and billing'}
            </button>
            <button type="button" className="plans-btn" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
          {portal === 'error' && (
            <p className="legal-error" role="alert">
              CREEM&rsquo;s billing page did not open. Try again, or write to support@tervas.app.
            </p>
          )}

          <h2 className="legal-h2">My checks</h2>
          {checks === null ? null : checks.length === 0 ? (
            <p className="legal-text">No checks yet. Each check you run shows up here.</p>
          ) : (
            <ul className="plans-list account-checks" data-my-checks>
              {checks.map((c) => (
                <li key={c.id} className="account-check">
                  <Link to={`/cases/${encodeURIComponent(c.id)}`} className="account-check-domain">
                    {c.domain}
                  </Link>
                  <span className="account-check-date num">{fmtDate(c.at)}</span>
                  <span className={`account-check-outcome is-${c.riskBand ?? c.status}`}>{outcome(c)}</span>
                  <Link to={`/cases/${encodeURIComponent(c.id)}`} className="plans-btn">
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <StandardPlans />
          <SupportLine />
        </article>
        <aside className="legal-aside">
          <SweepOffer />
        </aside>
      </div>
      <SiteFooter />
    </main>
  )
}
