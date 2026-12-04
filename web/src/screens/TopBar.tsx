// The thin top bar every screen shares: the wordmark (home) and the site nav on the left, page-specific items
// (credits, the ⓘ entry) on the right. One nav on every page, so the site is navigated by clicking, never by URL.
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { BRAND } from '../app/brand'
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
    </nav>
  )
}
