// Sign in with Google (Google Identity Services, popup) and the signed-in chip in the top bar. Every sign-in ends in
// the server's signIn(email): the CREEM customer and its free checks are made on the first one (server/accounts.ts).
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { safeNext, useSession } from './session'
import { pageTitle } from '../app/brand'
import { fmtCount } from '../lib/format'
import '../styles/account.css'

const GIS_SRC = 'https://accounts.google.com/gsi/client?hl=en' // the button's language: English, whatever the browser says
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
        // A fresh slot per render: an earlier render that finishes late lands in a detached slot, never as a second button.
        const slot = document.createElement('div')
        ref.current.replaceChildren(slot)
        google.accounts.id.renderButton(slot, {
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

/** "Email me a sign-in link" for people without Google (POST /api/auth/start; the link works once, 15 minutes). */
export function EmailSignIn() {
  const enabled = useSession((s) => s.emailSignIn)
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [note, setNote] = useState('')
  if (!enabled) return null
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || state === 'sending') return
    setState('sending')
    try {
      const r = await fetch('/api/auth/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) })
      if (r.ok) {
        setState('sent')
        setNote(`Check your inbox: we sent a sign-in link to ${email.trim()}. It works once, for 15 minutes.`)
      } else {
        setState('error')
        setNote(r.status === 400 ? 'That is not an email address.' : r.status === 429 ? 'Too many links asked for. Try again in an hour.' : 'The email could not be sent. Try Google, or again later.')
      }
    } catch {
      setState('error')
      setNote('The email could not be sent. Try again.')
    }
  }
  return (
    <form className="signin-email" onSubmit={send}>
      <label className="signin-email-label" htmlFor="signin-email">
        Or get a sign-in link by email
      </label>
      <span className="signin-email-row">
        <input id="signin-email" className="signin-email-input" type="email" autoComplete="email" maxLength={254} placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button type="submit" className="plans-btn" disabled={state === 'sending'} aria-busy={state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Email me a link'}
        </button>
      </span>
      {note && (
        <span className={`signin-email-note${state === 'error' ? ' is-error' : ''}`} role="status">
          {note}
        </span>
      )}
    </form>
  )
}

/** /signin: one page that explains the free checks and shows the Google button. */
export default function SignInPage() {
  const { me, loaded, refresh, welcomeChecks } = useSession()
  const [welcomed, setWelcomed] = useState<number | undefined>()
  const next = safeNext(new URLSearchParams(window.location.search).get('next'))
  // sent here by "Run check": name the business they typed (from next=/?domain=…), shown as text only
  const checking = next ? (new URL(next, window.location.origin).searchParams.get('domain') ?? '').slice(0, 80) || null : null
  useEffect(() => {
    if (!loaded) void refresh()
  }, [loaded, refresh])
  useEffect(() => {
    document.title = pageTitle('Sign in')
  }, [])
  // signed in and sent here from a checkout or a check: straight back to it (a moment later, so the welcome shows)
  useEffect(() => {
    if (!me || !next) return
    const t = setTimeout(() => window.location.assign(next), welcomed ? 1200 : 0)
    return () => clearTimeout(t)
  }, [me, next, welcomed])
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
            {next ? (
              <a href={next} className="cta">
                Continue <span className="arrow">→</span>
              </a>
            ) : (
              <Link to="/" className="cta">
                Check a business <span className="arrow">→</span>
              </Link>
            )}
          </>
        ) : (
          <>
            <h1 className="signin-h">{checking ? `Sign in to check ${checking}` : 'Sign in to Tervas'}</h1>
            {checking && <p className="signin-p">You get a dated, sourced memo of what changed on its website over the years.</p>}
            <p className="signin-p">{welcomeChecks > 0 ? `${welcomeChecks === 1 ? 'One free check' : `${welcomeChecks} free checks`} on your first sign-in. No card.` : 'Your checks, credits and invoices in one account.'}</p>
            <GoogleButton size="large" onDone={(r) => setWelcomed(r.welcomed)} />
            <EmailSignIn />
          </>
        )}
      </div>
    </main>
  )
}
