// Who is signed in (GET /api/me), shared by the top bar, the account page and the buy flow. An account is a CREEM
// customer; the server keeps it in a signed httpOnly cookie, so the browser only ever asks /api/me.
import { useEffect, useState } from 'react'
import { create } from 'zustand'

export interface Me {
  email: string | null
  customerId: string
  balance: number | null
}

interface SessionState {
  me: Me | null
  loaded: boolean
  googleClientId: string | null
  welcomeChecks: number
  emailSignIn: boolean
  refresh: () => Promise<void>
  signInWithGoogle: (credential: string) => Promise<{ ok: boolean; welcomed?: number; error?: string }>
  signOut: () => Promise<void>
}

async function getJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const r = await fetch(path, { credentials: 'same-origin', ...init })
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  }
}

let configLoaded = false

export const useSession = create<SessionState>((set, get) => ({
  me: null,
  loaded: false,
  googleClientId: null,
  welcomeChecks: 1,
  emailSignIn: false,
  refresh: async () => {
    if (!configLoaded) {
      configLoaded = true
      const cfg = await getJson<{ googleClientId: string | null; welcomeChecks: number; emailSignIn?: boolean }>('/api/auth/config')
      if (cfg) set({ googleClientId: cfg.googleClientId, welcomeChecks: cfg.welcomeChecks, emailSignIn: cfg.emailSignIn === true })
    }
    const me = await getJson<Me | null>('/api/me')
    set({ me, loaded: true })
  },
  signInWithGoogle: async (credential) => {
    try {
      const r = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ credential }),
      })
      const d = (await r.json().catch(() => ({}))) as Me & { welcomed?: number; error?: string }
      if (!r.ok) return { ok: false, error: d.error ?? `HTTP ${r.status}` }
      set({ me: { email: d.email, customerId: d.customerId, balance: d.balance }, loaded: true })
      window.dispatchEvent(new Event('tervas:credits')) // screens that show a balance read it again
      return { ok: true, welcomed: d.welcomed }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  },
  signOut: async () => {
    await getJson('/api/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    ;(window as any).google?.accounts?.id?.disableAutoSelect?.()
    set({ me: null })
    window.dispatchEvent(new Event('tervas:credits'))
    void get().refresh()
  },
}))

/** May this browser decide on (Approve, Reject, Watch) this check? Example cases and other accounts' checks: no.
 *  Locally the server always says yes. null while unknown; if the call fails the buttons stay, as before accounts. */
export function useCanDecide(id: string | undefined): boolean | null {
  const [can, setCan] = useState<boolean | null>(null)
  const me = useSession((s) => s.me)
  useEffect(() => {
    if (!id) return
    let alive = true
    getJson<{ canDecide: boolean }>(`/api/access/${encodeURIComponent(id)}`).then((r) => alive && setCan(r ? r.canDecide : true))
    return () => void (alive = false)
  }, [id, me?.customerId])
  return can
}

/** /signin that brings the visitor back to where they were (a Sweep or pack checkout, a check) once signed in. */
export function signInHref(back?: string): string {
  const here = back ?? (typeof location !== 'undefined' ? location.pathname + location.search : '/')
  return here.startsWith('/signin') ? '/signin' : `/signin?next=${encodeURIComponent(here)}`
}
/** Only a path on this site is a valid place to return to. Browsers read "\" as "/", so "/\evil.com" would become
 *  "//evil.com": backslashes and control characters are refused, then the path is resolved and must stay same-origin. */
export function safeNext(raw: string | null, origin: string = typeof location !== 'undefined' ? location.origin : 'https://tervas.app'): string | null {
  if (!raw || raw.length > 500 || !raw.startsWith('/') || raw.includes('\\') || /[\u0000-\u001f\u007f]/.test(raw)) return null
  let u: URL
  try {
    u = new URL(raw, origin)
  } catch {
    return null
  }
  // "/..//evil.com" resolves to the path "//evil.com", which a browser reads as another site
  if (u.origin !== origin || u.pathname.startsWith('//') || u.pathname.startsWith('/signin')) return null
  return u.pathname + u.search + u.hash
}
