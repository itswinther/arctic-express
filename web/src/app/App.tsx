// App shell: routes (fixed by the contract and the brief), the ⓘ panel state, presenter mode.
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Opening from '../screens/Opening'
import Proof from '../screens/Proof'
import CaseView from '../screens/CaseView'
import CreditsReturn from '../screens/CreditsReturn'
import SignInPage from '../screens/SignIn'
import Account from '../screens/Account'
import { Pricing, Privacy, Terms } from '../screens/Legal'
import { BatchNew, BatchQueue } from '../screens/Batch'
import { Sweep } from '../screens/Pilot'
import { SweepSample } from '../screens/SweepSample'
import { AboutDataProvider } from '../screens/AboutData'
import { PresenterProvider } from './presenter'

const Wow = lazy(() => import('../wow/index.tsx'))
const Forest = lazy(() => import('../wow/forest/index.tsx'))

export function App() {
  return (
    <BrowserRouter>
      <PresenterProvider>
        <AboutDataProvider>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Opening />} />
              <Route path="/proof" element={<Proof />} />
              <Route path="/wow" element={<Wow />} />
              <Route path="/forest" element={<Forest />} />
              <Route path="/cases/new" element={<CaseView />} />
              <Route path="/cases/:id" element={<CaseView />} />
              <Route path="/credits/return" element={<CreditsReturn />} />
              <Route path="/signin" element={<SignInPage />} />
              <Route path="/account" element={<Account />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/sweep" element={<Sweep />} />
              <Route path="/sweep/sample" element={<SweepSample />} />
              <Route path="/pilot" element={<Sweep />} />
              <Route path="/batch" element={<BatchNew />} />
              <Route path="/batch/:id" element={<BatchQueue />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="*" element={<Opening />} />
            </Routes>
          </Suspense>
        </AboutDataProvider>
      </PresenterProvider>
    </BrowserRouter>
  )
}
