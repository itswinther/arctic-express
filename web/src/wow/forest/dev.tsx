// Dev-only harness for /forest until winther-agent mounts the route: http://localhost:5173/src/wow/forest/dev.html
// Not part of the production build (vite builds web/index.html only).
import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, useLocation } from 'react-router-dom'
import '../../styles/base.css'
import ForestScreen from './index'

const HARNESS = '/src/wow/forest/dev.html'

/** This page only knows the forest: any in-app navigation (Enter → /wow?case=…, nav links) loads the real app. */
function Harness() {
  const loc = useLocation()
  const here = loc.pathname === HARNESS
  useEffect(() => {
    if (!here) location.assign(loc.pathname + loc.search + loc.hash)
  }, [here, loc])
  return here ? <ForestScreen /> : null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Harness />
    </BrowserRouter>
  </StrictMode>,
)
