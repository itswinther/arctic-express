// App shell (owned by the Screens lane once the parallax brief lands). Routes are fixed by the contract.
import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

const Wow = lazy(() => import('./wow/index.tsx'))
const Placeholder = ({ name }: { name: string }) => <main style={{ padding: 48, fontFamily: 'system-ui' }}>{name}</main>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Placeholder name="Opening" />} />
          <Route path="/proof" element={<Placeholder name="Proof" />} />
          <Route path="/wow" element={<Wow />} />
          <Route path="/cases/:id" element={<Placeholder name="Working view" />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
)
