// Sign in with Google (Google Identity Services, popup) and the signed-in chip in the top bar. Every sign-in ends in
// the server's signIn(email): the CREEM customer and its free checks are made on the first one (server/accounts.ts).
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from './session'
import { fmtCount } from '../lib/format'
import '../styles/account.css'

const GIS_SRC = 'https://accounts.google.com/gsi/client'
let gisPromise: Promise<any> | undefined
let initializedFor: string | undefined
/** Called with each Google credential; the latest mounted button wins (one GIS init per page). */
let onCredential: ((credential: string) => void) | undefined

function loadGis(): Promise<any> {
  const w = window as any
  if (w.google?.accounts?.id) return Promise.resolve(w.google)
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = GIS_SRC
    s.async = true
    s.onload = () => (w.google?.accounts?.id ? resolve(w.google) : reject(new Error('Google sign-in did not load')))
    s.onerror = () => {
      gisPromise = undefined
      reject(new Error('Google sign-in did not load'))
    }
    document.head.appendChild(s)
  })
  return gisPromise
}

/** The official Google button. `size` large on the sign-in page, small in the top bar. */
export function GoogleButton({ size = 'medium', compact = false, onDone }: { size?: 'small' | 'medium' | 'large'; compact?: boolean; onDone?: (r: { welcomed?: number }) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const clientId = useSession((s) => s.googleClientId)
  const signIn = useSession((s) => s.signInWithGoogle)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!clientId || !ref.current) return
    let alive = true
    onCredential = async (credential) => {
      setError(null)
      const r = await signIn(credential)
      if (!r.ok) setError('Sign-in did not work. Try again.')
      else onDone?.(r)
    }
    loadGis()
      .then((google) => {
        if (!alive || !ref.current) return
        if (initializedFor !== clientId) {
          google.accounts.id.initialize({
            client_id: clientId,
            callback: (resp: { credential?: string }) => resp.credential && onCredential?.(resp.credential),
            ux_mode: 'popup',
            auto_select: false,
            cancel_on_tap_outside: true,
          })
          initializedFor = clientId
        }
        google.accounts.id.renderButton(ref.current, {
          type: compact ? 'icon' : 'standard', // icon only in a narrow top bar (phones)
          theme: 'filled_black',
          size,
          shape: 'pill',
          text: 'signin_with',
          logo_alignment: 'left',
          locale: 'en',
        })
      })
      .catch(() => alive && setError('Google sign-in is blocked in this browser.'))
    return () => {
      alive = false
    }
  }, [clientId, size, compact, signIn, onDone])

  if (!clientId) return null
  return (
    <span className="signin-google">
      <span ref={ref} className="signin-google-slot" />
      {error && (
        <span className="signin-error" role="alert">
          {error}
        </span>
      )}
    </span>
  )
}

/** Top bar: "Sign in" (Google) when signed out; the email, checks left and Sign out when signed in. */
export function AccountChip() {
  const { me, loaded, refresh, signOut } = useSession()
  useEffect(() => {
    if (!loaded) void refresh()
    const again = () => void refresh()
    window.addEventListener('tervas:credits', again)
    return () => window.removeEventListener('tervas:credits', again)
  }, [loaded, refresh])

  if (!loaded) return null
  if (!me) return <GoogleButton size="medium" compact={typeof window !== 'undefined' && window.innerWidth < 640} />
  const name = me.email ?? 'Your account'
  return (
    <span className="account-chip">
      <Link to="/account" className="account-chip-link" title={name}>
        <span className="account-chip-email">{name}</span>
        {me.balance !== null && (
          <span className="account-chip-balance">
            {me.balance} {me.balance === 1 ? 'check' : 'checks'}
          </span>
        )}
      </Link>
      <button type="button" className="account-chip-out" onClick={() => void signOut()}>
        Sign out
      </button>
    </span>
  )
}

/** /signin: one page that explains the free checks and shows the Google button. */
export default function SignInPage() {
  const { me, loaded, refresh, welcomeChecks } = useSession()
  const [welcomed, setWelcomed] = useState<number | undefined>()
  useEffect(() => {
    if (!loaded) void refresh()
  }, [loaded, refresh])
  return (
    <main className="signin-page">
      <div className="signin-card">
        <Link to="/" className="signin-back">
          ← Tervas
        </Link>
        {me ? (
          <>
            <h1 className="signin-h">You're signed in</h1>
            <p className="signin-p">
              {me.email}
              {welcomed ? ` · ${fmtCount(welcomed, 'free check')} added` : ''}
            </p>
            <Link to="/cases/new" className="cta">
              Check a website <span className="arrow">→</span>
            </Link>
          </>
        ) : (
          <>
            <h1 className="signin-h">Sign in to Tervas</h1>
            <p className="signin-p">{welcomeChecks > 0 ? `${welcomeChecks === 1 ? 'One free check' : `${welcomeChecks} free checks`} on your first sign-in. No card.` : 'Sign in to run checks and buy more.'}</p>
            <GoogleButton size="large" onDone={(r) => setWelcomed(r.welcomed)} />
          </>
        )}
      </div>
    </main>
  )
}
