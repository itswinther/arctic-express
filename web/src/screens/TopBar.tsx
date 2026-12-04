// The thin top bar every screen shares: the wordmark (home) and the site nav on the left, page-specific items
// (credits, the ⓘ entry) on the right. One nav on every page, so the site is navigated by clicking, never by URL.
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { BRAND } from '../app/brand'
import { getCredits } from '../lib/api'
import { AccountChip } from './SignIn'

export function TopBar({ children, left, caseId }: { children?: ReactNode; left?: ReactNode; caseId?: string }) {
  return (
    <header className="bar">
      <div className="bar-left">
        <Link to="/" className="wordmark" aria-label={`${BRAND}, back to start`}>
          <img src="/brand/tervas-logo.png" alt={BRAND} className="wordmark-logo" />
        </Link>
        <SiteNav caseId={caseId} />
        {left}
      </div>
      <div className="bar-right">
        {children}
        <AccountChip />
      </div>
    </header>
  )
}

/** The same three destinations on every page (the wow screen draws its own copy in web/src/wow/index.tsx). */
/** On a case page, Tree view opens that company's rings. */
export function SiteNav({ caseId }: { caseId?: string }) {
  const cls = ({ isActive }: { isActive: boolean }) => `bar-link${isActive ? ' is-here' : ''}`
  const hasCredits = useHasCredits()
  return (
    <nav className="site-nav" aria-label="Site">
      <NavLink to="/cases/new" className={cls}>
        Check a website
      </NavLink>
      <NavLink to={caseId ? `/wow?case=${encodeURIComponent(caseId)}` : '/wow'} className={cls}>
        Tree view
      </NavLink>
      <NavLink to="/forest" className={cls}>
        Forest
      </NavLink>
      <NavLink to="/proof" className={cls}>
        Proof
      </NavLink>
      <NavLink to="/sweep" className={cls}>
        Sweep
      </NavLink>
      {hasCredits && (
        <NavLink to="/batch" className={cls}>
          Batch
        </NavLink>
      )}
    </nav>
  )
}

// Batch is in the nav only for a buyer with credits: one balance read per page load, shared by every bar.
let creditsOnce: Promise<boolean> | null = null
function useHasCredits(): boolean {
  const [has, setHas] = useState(false)
  useEffect(() => {
    let alive = true
    creditsOnce ??= getCredits().then((r) => r.ok && r.data.balance > 0)
    creditsOnce.then((v) => alive && setHas(v))
    return () => void (alive = false)
  }, [])
  return has
}
