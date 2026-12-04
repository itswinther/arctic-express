// /pricing, both offers (mik's pricing sheet, agent-chat research/2026-12-04-pricing-plan.md):
// (a) the standard self-serve plans, each with a Buy button on a CREEM checkout for the signed-in account (signed out:
//     sign in first); (b) the Tervas Portfolio Sweep, EUR 375: a CREEM product sold as software output (up to 250 checks +
//     a ranked report; mik 2026-12-04), same signed-in checkout; it grants 250 credits and logs the order in sweeps.jsonl.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CREDIT_PACK, CREDITS_PER_VERIFICATION } from '../../../shared/contract'
import { PACKS, SALES_EMAIL, STARTER_CHECKS, SUPPORT_EMAIL } from '../../../server/packlist'
import { fmtCount, fmtEur } from '../lib/format'
import { signInGate } from '../lib/api'
import { useSession, signInHref } from './session'
import { SWEEP_GETS } from './Pilot'
import '../styles/account.css'

const PER_CHECK = (CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION
const eur2 = (n: number) => `€${n.toFixed(2)}`
const SWEEP_PRICE = 375
const SWEEP_SUBJECT = 'Tervas Portfolio Sweep: question'
const SWEEP_BODY = 'Hi Tervas team,\n\nA question about the Portfolio Sweep:\n\n'
export const sweepMailto = `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(SWEEP_SUBJECT)}&body=${encodeURIComponent(SWEEP_BODY)}`

/** POST /api/credits/checkout for a pack ({pack}) or a number of checks ({credits}); signed out goes to /signin first. */
async function checkout(body: { pack: string } | { credits: number } | { product: 'sweep' }): Promise<string | null> {
  if (await signInGate()) {
    window.location.assign(signInHref()) // signed out on the public site: no request, no 401 in the console
    return null
  }
  try {
    const path = 'product' in body ? '/api/sweep/checkout' : '/api/credits/checkout'
    const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify('product' in body ? {} : body) })
    const d = (await r.json().catch(() => ({}))) as { checkoutUrl?: string; error?: string }
    if (r.status === 401 || d.error === 'sign_in_required') {
      window.location.assign(signInHref())
      return null
    }
    if (r.ok && d.checkoutUrl) {
      window.location.assign(d.checkoutUrl)
      return null
    }
    return d.error ?? `HTTP ${r.status}`
  } catch (e) {
    return (e as Error).message
  }
}

interface Row {
  key: string
  name: string
  what: string
  price: string
  per: string
  action: { label: string; run: () => void } | { label: string; href: string } | null
}

export function StandardPlans() {
  const navigate = useNavigate()
  const { me, loaded, refresh, welcomeChecks } = useSession()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!loaded) void refresh()
  }, [loaded, refresh])
  const buy = (key: string, body: { pack: string } | { credits: number }) => async () => {
    setBusy(key)
    setError(null)
    const err = await checkout(body)
    if (err) setError(`CREEM checkout did not open: ${err}`)
    setBusy(null)
  }
  const rows: Row[] = [
    ...(welcomeChecks > 0 && !me
      ? [
          {
            key: 'trial',
            name: 'Free trial',
            what: fmtCount(welcomeChecks, 'check'),
            price: '€0',
            per: 'no card',
            action: me ? null : { label: 'Sign in', run: () => navigate(signInHref()) },
          },
        ]
      : []),
    { key: 'starter', name: 'Starter', what: `${STARTER_CHECKS} checks`, price: fmtEur(STARTER_CHECKS * PER_CHECK), per: `${eur2(PER_CHECK)} a check`, action: { label: 'Buy', run: buy('starter', { credits: STARTER_CHECKS }) } },
    ...PACKS.map((p) => ({
      key: p.id,
      name: p.name,
      what: `${p.credits} checks`,
      price: fmtEur(p.priceEur),
      per: `${eur2(p.priceEur / p.credits)} a check`,
      action: { label: 'Buy', run: buy(p.id, { pack: p.id }) },
    })),
    { key: 'enterprise', name: 'Enterprise', what: 'Volume and API', price: 'Contact us', per: '', action: { label: 'Contact sales', href: `mailto:${SALES_EMAIL}?subject=${encodeURIComponent('Tervas Enterprise')}` } },
  ]
  return (
    <section className="plans" aria-labelledby="plans-h">
      <h2 id="plans-h" className="legal-h2">
        Standard plans · self-serve
      </h2>
      <ul className="plans-list">
        {rows.map((r) => (
          <li key={r.key} className="plans-row" data-plan={r.key}>
            <span className="plans-name">{r.name}</span>
            <span className="plans-what num">{r.what}</span>
            <span className="plans-price num">{r.price}</span>
            <span className="plans-per">{r.per}</span>
            <span className="plans-act">
              {r.action && 'href' in r.action && (
                <a className="plans-btn" href={r.action.href}>
                  {r.action.label}
                </a>
              )}
              {r.action && 'run' in r.action && (
                <button type="button" className="plans-btn" onClick={r.action.run} disabled={busy !== null} aria-busy={busy === r.key} data-buy-plan={r.key}>
                  {busy === r.key ? 'Opening CREEM…' : r.action.label}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="legal-note">
        Prices plus VAT, added at checkout by CREEM (merchant of record). Buying needs a signed-in account; credits land on it
        and stay valid for 12 months. A check that fails on our side gives its credit back.
      </p>
      {error && (
        <p className="legal-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

export function SweepOffer() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const buy = async () => {
    setBusy(true)
    setError(null)
    const err = await checkout({ product: 'sweep' })
    if (err) setError(`CREEM checkout did not open: ${err}`)
    setBusy(false)
  }
  return (
    <section className="sweep" aria-labelledby="sweep-h">
      <h2 id="sweep-h" className="legal-h2">
        Tervas Portfolio Sweep · done for you
      </h2>
      <p className="sweep-lead">
        Know which of your business customers need a second look: we check up to 250 of their websites&rsquo; histories in 48
        hours.
      </p>
      <ul className="sweep-list">
        {SWEEP_GETS.map((g) => (
          <li key={g.what}>
            <strong>{g.what}</strong>: {g.detail}
          </li>
        ))}
      </ul>
      <p className="legal-note">
        <Link to="/sweep/sample">See a sample report →</Link>
      </p>
      <p className="sweep-price num">
        {fmtEur(SWEEP_PRICE)} <span className="sweep-price-note">one-off, plus VAT</span>
      </p>
      <button type="button" className="cta sweep-cta" onClick={() => void buy()} disabled={busy} aria-busy={busy} data-buy-sweep>
        {busy ? 'Opening CREEM…' : 'Start a Sweep'} <span className="arrow">→</span>
      </button>
      <p className="legal-note">
        Questions? <a href={sweepMailto}>{SALES_EMAIL}</a>
      </p>
      {error && (
        <p className="legal-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

export function SupportLine() {
  return (
    <p className="legal-note support-line">
      Questions or a problem with a purchase: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
    </p>
  )
}
