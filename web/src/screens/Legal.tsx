// /pricing, /terms, /privacy (findings #2 and #20): plain text pages in the app's look. Prices come from
// shared/contract.ts (what the app charges) and docs/PRICING.md (packs and plans priced but not sold in the app yet).
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CREDIT_PACK, CREDIT_PURCHASE, CREDITS_PER_VERIFICATION, MONITORING_PRICE_EUR, PORTFOLIO_SWEEP } from '../../../shared/contract'
import { BRAND, pageTitle } from '../app/brand'
import { fmtCount, fmtEur } from '../lib/format'
import { buyPack, CreditCount } from './NewCheck'
import { TopBar } from './TopBar'
import '../styles/legal.css'

const PER_CHECK = (CREDIT_PACK.priceEur / CREDIT_PACK.credits) * CREDITS_PER_VERIFICATION

function Page({ title, screen, children, aside }: { title: ReactNode; screen: string; children: ReactNode; aside?: ReactNode }) {
  useEffect(() => {
    document.title = pageTitle(screen)
    window.scrollTo(0, 0)
  }, [screen])
  return (
    <main className="legal">
      <TopBar>
        <nav className="legal-nav" aria-label="Pricing and policies">
          {(['pricing', 'terms', 'privacy'] as const).map((p) => (
            <Link key={p} to={`/${p}`} className={`bar-link${screen.toLowerCase() === p ? ' is-here' : ''}`} aria-current={screen.toLowerCase() === p ? 'page' : undefined}>
              {p[0].toUpperCase() + p.slice(1)}
            </Link>
          ))}
        </nav>
      </TopBar>
      <div className={aside ? 'legal-split' : undefined}>
        <article className="legal-body">
          <h1 className="legal-h">{title}</h1>
          {children}
        </article>
        {aside && <aside className="legal-aside">{aside}</aside>}
      </div>
    </main>
  )
}

/** Packs and plans from docs/PRICING.md. The app sells single checks in any number (CREDIT_PURCHASE). */
const PACKS: { name: string; what: string; price: string; note: string }[] = [
  { name: 'Any number', what: `${CREDIT_PURCHASE.minCredits}–${fmtCount(CREDIT_PURCHASE.maxCredits)} checks`, price: `${fmtEur(PER_CHECK)} each`, note: 'plus VAT · sold here today' },
  { name: 'Team', what: '100 checks', price: '€150', note: '€1.50 a check' },
  { name: 'Volume', what: '1,000 checks', price: '€1,200', note: '€1.20 a check' },
  { name: 'Platform plan', what: '500 checks + 1,000 monitored merchants', price: '€1,000 / month', note: 'API and webhooks into the review queue' },
  { name: 'Enterprise', what: 'Volume pricing', price: 'from €5,000 / month', note: 'Custom checks, EU data residency, SSO' },
]

export function Pricing() {
  const [error, setError] = useState<string | null>(null)
  const [n, setN] = useState(CREDIT_PURCHASE.defaultCredits)
  return (
    <Page
      screen="Pricing"
      title={`${fmtEur(PER_CHECK)} a check.`}
      aside={
        <>
          <h2 className="legal-h2">Two units</h2>
          <dl className="legal-rows">
            <div>
              <dt>Check</dt>
              <dd className="num">{fmtEur(PER_CHECK)}</dd>
              <dd className="legal-row-note">One business reviewed once: {fmtCount(CREDITS_PER_VERIFICATION, 'prepaid CREEM credit')}</dd>
            </div>
            <div>
              <dt>Monitoring</dt>
              <dd className="num">{fmtEur(MONITORING_PRICE_EUR)} / merchant / month</dd>
              <dd className="legal-row-note">An approved merchant&rsquo;s site, watched by Keenable Monitors; CREEM usage meter</dd>
            </div>
          </dl>

          <h2 className="legal-h2">Packs and plans</h2>
          <dl className="legal-rows">
            {PACKS.map((p) => (
              <div key={p.name}>
                <dt>{p.name}</dt>
                <dd className="num">{p.price}</dd>
                <dd className="legal-row-note">
                  <span className="num">{p.what}</span> · {p.note}
                </dd>
              </div>
            ))}
          </dl>
          <p className="legal-text">
            Today the app sells checks one by one ({CREDIT_PURCHASE.minCredits} to {CREDIT_PURCHASE.maxCredits} at a time, VAT added at checkout); the other packs and plans are priced, not yet on sale. Credits are
            valid for 12 months. A check that fails on our side gives its credit back.
          </p>
        </>
      }
    >
      <p className="legal-lead">
        For risk teams at payment providers, merchants of record and neobanks. A check replaces the manual review of a
        merchant&rsquo;s web history, minutes of analyst time per business, with a dated, sourced memo. A person still decides.
      </p>
      <div className="legal-buy">
        <CreditCount value={n} onChange={setN} label="Checks" />
        <button type="button" className="cta" onClick={() => void buyPack(setError, n)} data-buy>
          Buy {fmtCount(n, 'check')} · {fmtEur(n * PER_CHECK)} + VAT
        </button>
        <span className="legal-note">Any number from {CREDIT_PURCHASE.minCredits} to {CREDIT_PURCHASE.maxCredits}. VAT is added at checkout by CREEM, merchant of record. Test mode during the event.</span>
        {error && (
          <p className="legal-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <p className="legal-text legal-pilot">
        A whole customer book at once? <Link to="/sweep">{PORTFOLIO_SWEEP.name} · {fmtEur(PORTFOLIO_SWEEP.priceEur)}</Link>
      </p>
    </Page>
  )
}

export function Terms() {
  return (
    <Page screen="Terms" title="Terms">
      <p className="legal-lead">
        {BRAND} is a hackathon demo built by the {BRAND} team at Arctic Express Ground Hack, 2026-12-03. Payments run in CREEM
        test mode: no real money moves.
      </p>
      <h2 className="legal-h2">What a check is</h2>
      <p className="legal-text">
        {BRAND} reads the public web history of a business&rsquo;s website and raises dated, sourced findings for a person to
        review. It never approves or rejects a business and never calls one fraudulent. The decision is yours.
      </p>
      <h2 className="legal-h2">Limits</h2>
      <p className="legal-text">
        Findings come from public web pages and search results, which can be incomplete or wrong, and search results vary
        between runs. Read the sources behind each finding before you act. The demo is provided as is, with no service level.
      </p>
      <h2 className="legal-h2">Credits</h2>
      <p className="legal-text">
        One check costs {fmtCount(CREDITS_PER_VERIFICATION, 'credit')}. Credits are bought through CREEM as merchant of record,
        and CREEM&rsquo;s own terms apply to the payment. A check that fails on our side gives its credit back.
      </p>
      <h2 className="legal-h2">Contact</h2>
      <p className="legal-text">Contact the team at the event.</p>
    </Page>
  )
}

export function Privacy() {
  return (
    <Page screen="Privacy" title="Privacy">
      <p className="legal-lead">
        {BRAND} checks businesses, not people. Operator: the {BRAND} team, for a hackathon demo in CREEM test mode.
      </p>
      <h2 className="legal-h2">What is processed</h2>
      <p className="legal-text">
        The domain you ask us to check, and public web pages about it: captures of its website read through Keenable (Time
        Machine, search and fetch), and the facts extracted from them. Names a company publishes on its own site, such as a
        team page, can appear in those facts. We process no personal data of the checked company&rsquo;s customers.
      </p>
      <h2 className="legal-h2">Model calls</h2>
      <p className="legal-text">Extracted text is sent to Verda Inference in the EU to compare captures and write the memo.</p>
      <h2 className="legal-h2">Payments</h2>
      <p className="legal-text">
        CREEM processes payments as merchant of record. We never see or store card details.
      </p>
      <h2 className="legal-h2">What is kept</h2>
      <p className="legal-text">
        Each check&rsquo;s record (domain, captures read, findings, memo, decision, calls and cost) is stored on the demo server
        so the case opens again. The public site counts new checks per connection to limit abuse. No accounts, no analytics,
        no advertising trackers.
      </p>
      <h2 className="legal-h2">Contact</h2>
      <p className="legal-text">Contact the team at the event.</p>
    </Page>
  )
}
