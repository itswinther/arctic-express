// One quiet footer line on the opening, proof and working view (findings #2, #20): Pricing · Terms · Privacy.
// Never on /wow (the wow screen is full-bleed and owned by its own lane).
import { Link } from 'react-router-dom'

export function SiteFooter() {
  return (
    <nav className="site-foot" aria-label="Pricing and policies">
      <Link to="/pricing">Pricing</Link>
      <Link to="/terms">Terms</Link>
      <Link to="/privacy">Privacy</Link>
      <a href="mailto:support@tervas.app">support@tervas.app</a>
    </nav>
  )
}
