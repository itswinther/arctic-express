// Entry: fonts, global styles and the app shell (owned by parallax-ui).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './styles/base.css'
import './styles/mobile.css' // phones and tablets; last, so it wins over the screen styles
import './styles/print.css' // "Download for the file": A4 record in print only; no change on screen

// Arrival animations wait for the display face, so nothing re-flows mid-entrance (cap: 900 ms).
const ready = () => document.documentElement.classList.add('fonts-ready')
Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(ready, ready)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
