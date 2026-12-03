// The thin top bar every screen shares: the wordmark (home) on the left, page-specific items (the ⓘ entry) on the right.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BRAND } from '../app/brand'

export function TopBar({ children, left }: { children?: ReactNode; left?: ReactNode }) {
  return (
    <header className="bar">
      <div className="bar-left">
        <Link to="/" className="wordmark" aria-label={`${BRAND}, back to start`}>
          {BRAND}
        </Link>
        {left}
      </div>
      <div className="bar-right">{children}</div>
    </header>
  )
}
