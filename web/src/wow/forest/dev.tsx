// Dev-only harness for /forest until winther-agent mounts the route: http://localhost:5173/src/wow/forest/dev.html
// Not part of the production build (vite builds web/index.html only).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../styles/base.css'
import ForestScreen from './index'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ForestScreen />
    </BrowserRouter>
  </StrictMode>,
)
