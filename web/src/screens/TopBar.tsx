// The thin top bar every screen shares: the wordmark (home), the same four destinations on every page, the page's own
// items (credits, the ⓘ entry) and the account chip on the right. At phone width the four items sit behind a Menu
// button (styles/mobile.css). Terms and Privacy live in the footer (SiteFooter), Proof is linked from home and /pricing.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { BRAND } from '../app/brand'
import { getCredits } from '../lib/api'
import { AccountChip } from './SignIn'

/** `caseId` is accepted for older callers; the case page links to its own tree in the page body ("See its history in 3D"). */
export function TopBar({ children, left }: { children?: ReactNode; left?: ReactNode; caseId?: string }) {
  return (
    <header className="bar">
      <div className="bar-left">
        <Link to="/" className="wordmark" aria-label={`${BRAND}, back to start`}>
          <img src="/brand/tervas-logo.png" alt={BRAND} className="wordmark-logo" />
        </Link>
        <SiteNav />
        {left}
      </div>
      <div className="bar-right">
        {children}
        <AccountChip />
        <MenuButton />
      </div>
    </header>
  )
}

const ITEMS: { to: string; label: string; end?: boolean }[] = [
  { to: '/', label: 'Check a business', end: true },
  { to: '/wow', label: 'Tree view' },
  { to: '/forest', label: 'Monitoring' },
  { to: '/sweep', label: 'Sweep' },
  { to: '/pricing', label: 'Pricing' },
]

/** The same five destinations on every page. "Check a business" is also current on /cases/new (the old check route). */
export function SiteNav({ className = 'site-nav', onPick }: { className?: string; onPick?: () => void }) {
  const { pathname } = useLocation()
  const cls = (to: string) => ({ isActive }: { isActive: boolean }) =>
    `bar-link${isActive || (to === '/' && pathname === '/cases/new') ? ' is-here' : ''}`
  return (
    <nav className={className} aria-label="Site">
      {ITEMS.map((it) => (
        <NavLink key={it.to} to={it.to} end={it.end} className={cls(it.to)} onClick={onPick}>
          {it.label}
        </NavLink>
      ))}
    </nav>
  )
}

/** Phone width only (hidden by CSS above it): opens the same four items; the page's ⓘ entry is reachable from here too. */
function MenuButton() {
  const [open, setOpen] = useState(false)
  const [hasAbout, setHasAbout] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const { pathname, search } = useLocation()
  useEffect(() => setOpen(false), [pathname, search])
  useEffect(() => {
    if (!open) return
    setHasAbout(!!document.querySelector('.bar .about-entry'))
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open])
  return (
    <div className="nav-menu" ref={root}>
      <button type="button" className="nav-menu-btn" aria-expanded={open} aria-controls="nav-menu-panel" onClick={() => setOpen((o) => !o)}>
        {open ? 'Close' : 'Menu'}
      </button>
      {open && (
        <div id="nav-menu-panel" className="nav-menu-panel">
          <SiteNav className="nav-menu-list" onPick={() => setOpen(false)} />
          {hasAbout && (
            <button
              type="button"
              className="bar-link nav-menu-about"
              onClick={() => {
                setOpen(false)
                document.querySelector<HTMLButtonElement>('.bar .about-entry')?.click()
              }}
            >
              About this data ⓘ
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// "Check a list" (/batch) is offered only to a buyer with credits: one balance read per page load.
let creditsOnce: Promise<boolean> | null = null
export function useHasCredits(): boolean {
  const [has, setHas] = useState(false)
  useEffect(() => {
    let alive = true
    creditsOnce ??= getCredits().then((r) => r.ok && r.data.balance > 0)
    creditsOnce.then((v) => alive && setHas(v))
    return () => void (alive = false)
  }, [])
  return has
}
