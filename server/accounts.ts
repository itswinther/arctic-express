// Accounts (spec: agent-chat research/2026-12-04-accounts-spec.md). An account IS a CREEM customer: signing in proves an
// email, signIn(email) finds or creates the CREEM customer (cust_…), opens its credit account, grants the welcome credits
// once, and the existing signed buyer cookie (server/session.ts) carries the cust_ id. No user table, no passwords.
// Sign in with Google: the GIS ID token (RS256 JWT) is checked here against Google's published keys with node:crypto
// (aud = GOOGLE_CLIENT_ID, iss = accounts.google.com, not expired, email_verified). Routes: a Hono sub-app mounted under
// /api by one line in server/index.ts. Local cache of email <-> customer: data/runtime/accounts.json (gitignored).
import { createPublicKey, randomBytes, timingSafeEqual, verify as verifySig, type KeyObject } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Hono, type Context } from 'hono'
import { CREDITS_PER_VERIFICATION } from '../shared/contract.ts'
import * as creem from './clients/creem.ts'
import { getBalance } from './credits.ts'
import { creemConfig, envOptional } from './env.ts'
import { BUYER_COOKIE, buyerCookie, buyerFromCookie, signFor } from './session.ts'
import { emailConfigured, sendEmail } from './clients/email.ts'
import { viaTunnel } from './monitors.ts'
import { PublicRateLimiter } from './public.ts'
import { accessView, runsOf } from './ownership.ts'
import { loadVerification } from './persist.ts'
import { clientIp, ID_MAX, upstreamMessage } from './security.ts'

// ---------- settings ----------
/** Free checks for every new verified email: 1, so a visitor can try one check (owner 2026-12-04 11:10). WELCOME_CHECKS overrides. */
export const WELCOME_CHECKS_DEFAULT = 1
export function welcomeCredits(): number {
  const n = Number(envOptional('WELCOME_CHECKS') ?? WELCOME_CHECKS_DEFAULT)
  return (Number.isInteger(n) && n >= 0 && n <= 100 ? n : WELCOME_CHECKS_DEFAULT) * CREDITS_PER_VERIFICATION
}
export const googleClientId = (): string | undefined => envOptional('GOOGLE_CLIENT_ID')

const EMAIL_MAX = 254
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const e = raw.trim().toLowerCase()
  return e.length <= EMAIL_MAX && EMAIL.test(e) ? e : null
}

// ---------- local cache (data/runtime/accounts.json, written atomically like credits.json) ----------
interface AccountRecord {
  email: string
  createdAt: string
  lastSignInAt?: string
  welcomedAt?: string
  via?: string[] // 'google', 'email'
}
interface AccountsState {
  customers: Record<string, AccountRecord> // cust_ -> record
  byEmail: Record<string, string> // email -> cust_
}
const stateFile = () => process.env.TERVAS_ACCOUNTS_FILE ?? join(process.cwd(), 'data', 'runtime', 'accounts.json')
function load(): AccountsState {
  const empty: AccountsState = { customers: {}, byEmail: {} }
  const f = stateFile()
  if (!existsSync(f)) return empty
  try {
    return { ...empty, ...(JSON.parse(readFileSync(f, 'utf8')) as Partial<AccountsState>) }
  } catch {
    return empty // only a cache: CREEM stays the source of truth for email -> customer, and welcome credits are idempotent there
  }
}
function save(s: AccountsState): void {
  const f = stateFile()
  mkdirSync(dirname(f), { recursive: true })
  const tmp = `${f}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 })
  renameSync(tmp, f)
}
export function accountRecord(customerId: string): AccountRecord | undefined {
  return load().customers[customerId]
}

// ---------- CREEM customers (GET /v1/customers?email=, POST /v1/customers, POST /v1/customers/billing) ----------
async function creemCall<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T | null> {
  const { base, apiKey } = creemConfig() // same test/live choice and key as server/clients/creem.ts (fails closed)
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'user-agent': 'kyb-agent/0.1' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  const text = await res.text()
  let data: any
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    data = { message: text.slice(0, 200) }
  }
  if (res.status === 404 && method === 'GET') return null
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join('; ') : (data?.message ?? data?.error ?? 'error')
    throw new creem.CreemError(res.status, data, `CREEM ${method} ${path.split('?')[0]} ${res.status}: ${msg}`)
  }
  return data as T
}
interface CreemCustomer {
  id: string
  email?: string
  name?: string | null
}
export const findCustomerByEmail = (email: string) => creemCall<CreemCustomer>('GET', `/v1/customers?email=${encodeURIComponent(email)}`)
export const findCustomerById = (id: string) => creemCall<CreemCustomer>('GET', `/v1/customers?customer_id=${encodeURIComponent(id)}`)
/** CREEM answers an existing email with that customer (checked on the test API 2026-12-04), so this is find-or-create. */
export const createCustomer = (email: string, name?: string) =>
  creemCall<CreemCustomer>('POST', '/v1/customers', { email, ...(name ? { name: name.slice(0, 100) } : {}), metadata: { source: 'tervas-signup' } })
/** CREEM's hosted billing page (invoices, company name and address): one link per request, for the signed-in customer only. */
export async function portalLink(customerId: string): Promise<string> {
  const d = await creemCall<{ customer_portal_link?: string }>('POST', '/v1/customers/billing', { customer_id: customerId })
  if (!d?.customer_portal_link) throw new Error('CREEM returned no customer_portal_link')
  return d.customer_portal_link
}

// ---------- signIn(email): the one path every sign-in method ends in ----------
const queues = new Map<string, Promise<unknown>>()
function serialized<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const p = (queues.get(key) ?? Promise.resolve()).then(fn, fn)
  const tail = p.catch(() => undefined)
  queues.set(key, tail)
  tail.then(() => {
    if (queues.get(key) === tail) queues.delete(key)
  })
  return p
}

export interface SignedIn {
  customerId: string
  email: string
  created: boolean // a new Tervas account (first sign-in)
  welcomed: number // welcome credits granted by THIS sign-in (0 when already given)
  cookie: string // Set-Cookie value
}

/**
 * Find or create the CREEM customer for a proven email, open its credit account, grant the welcome credits once
 * (CREEM idempotency_key welcome-<cust>, so two servers or a lost cache never grant twice), return the buyer cookie.
 */
export function signIn(rawEmail: string, opts: { via: 'google' | 'email'; name?: string }): Promise<SignedIn> {
  const email = normalizeEmail(rawEmail)
  if (!email) return Promise.reject(new Error('not a valid email'))
  return serialized(email, async () => {
    let s = load()
    let customerId = s.byEmail[email]
    let created = false
    if (!customerId) {
      const found = await findCustomerByEmail(email)
      const cust = found ?? (await createCustomer(email, opts.name))
      if (!cust?.id || !/^cust_[A-Za-z0-9]{4,64}$/.test(cust.id)) throw new Error('CREEM returned no customer id')
      customerId = cust.id
      created = !found
    }
    s = load()
    const now = new Date().toISOString()
    const rec: AccountRecord = s.customers[customerId] ?? { email, createdAt: now }
    let welcomed = 0
    if (!rec.welcomedAt) {
      const acc = await creem.getOrCreateCreditAccount(customerId)
      const n = welcomeCredits()
      if (n > 0) await creem.creditAccount(acc.id, n, `welcome-${customerId}`, `welcome: ${n / CREDITS_PER_VERIFICATION} free checks`)
      welcomed = n
      // a sign-in while the welcome was 0 grants nothing and leaves the account eligible for a later welcome
      if (n > 0) rec.welcomedAt = now
    }
    rec.lastSignInAt = now
    rec.via = [...new Set([...(rec.via ?? []), opts.via])]
    s = load()
    s.customers[customerId] = rec
    s.byEmail[email] = customerId
    save(s)
    return { customerId, email, created, welcomed, cookie: buyerCookie(customerId) }
  })
}

// ---------- Google ID token (GIS) ----------
const GOOGLE_CERTS = 'https://www.googleapis.com/oauth2/v3/certs'
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com'])
const CLOCK_SKEW_S = 60
let jwks: { at: number; keys: Map<string, KeyObject> } | undefined
let lastForcedFetch = 0

async function googleKey(kid: string, now: number): Promise<KeyObject | undefined> {
  const stale = !jwks || now - jwks.at > 3600_000
  const unknown = !!jwks && !jwks.keys.has(kid) && now - lastForcedFetch > 60_000 // Google rotated: refetch at most once a minute
  if (stale || unknown) {
    if (unknown) lastForcedFetch = now
    const res = await fetch(GOOGLE_CERTS, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) throw new Error(`Google certs ${res.status}`)
    const d = (await res.json()) as { keys?: ({ kid?: string; kty?: string } & Record<string, unknown>)[] }
    const keys = new Map<string, KeyObject>()
    for (const k of d.keys ?? []) if (k.kid && k.kty === 'RSA') keys.set(k.kid, createPublicKey({ key: k as any, format: 'jwk' }))
    jwks = { at: now, keys }
  }
  return jwks?.keys.get(kid)
}
/** Tests only. */
export function _resetGoogleKeys(): void {
  jwks = undefined
  lastForcedFetch = 0
}

export class AuthError extends Error {}

const b64json = (part: string): any => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))

/** The verified email (and name) in a Google ID token; throws AuthError for anything not exactly right. */
export async function verifyGoogleIdToken(token: unknown, now: number = Date.now()): Promise<{ email: string; name?: string }> {
  const clientId = googleClientId()
  if (!clientId) throw new AuthError('Google sign-in is not configured')
  if (typeof token !== 'string' || token.length > 4096) throw new AuthError('not a Google token')
  const parts = token.split('.')
  if (parts.length !== 3) throw new AuthError('not a Google token')
  let header: any, payload: any
  try {
    header = b64json(parts[0])
    payload = b64json(parts[1])
  } catch {
    throw new AuthError('not a Google token')
  }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string') throw new AuthError('unexpected token algorithm')
  const key = await googleKey(header.kid, now)
  if (!key) throw new AuthError('unknown signing key')
  const ok = verifySig('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'))
  if (!ok) throw new AuthError('bad signature')
  const t = Math.floor(now / 1000)
  if (payload?.aud !== clientId) throw new AuthError('token is for another app')
  if (!GOOGLE_ISSUERS.has(payload.iss)) throw new AuthError('token is not from Google')
  if (typeof payload.exp !== 'number' || payload.exp + CLOCK_SKEW_S < t) throw new AuthError('token expired')
  if (typeof payload.iat === 'number' && payload.iat - CLOCK_SKEW_S > t) throw new AuthError('token from the future')
  if (payload.email_verified !== true && payload.email_verified !== 'true') throw new AuthError('email not verified by Google')
  const email = normalizeEmail(payload.email)
  if (!email) throw new AuthError('token has no email')
  return { email, name: typeof payload.name === 'string' ? payload.name : undefined }
}

// ---------- who is signed in ----------
/** The signed-in CREEM customer of a request (signed buyer cookie), or undefined. Works locally and through the tunnel. */
export const signedInCustomer = (c: Context): string | undefined => buyerFromCookie(c.req.header('cookie'))

const clearCookie = `${BUYER_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`

export interface Me {
  email: string | null
  customerId: string
  balance: number | null // null: CREEM did not answer
}

async function me(customerId: string): Promise<Me> {
  let email = load().customers[customerId]?.email ?? null
  if (!email) {
    // A buyer cookie from before accounts (set by /api/credits/confirm): the same CREEM customer, so look up its email once.
    const cust = await findCustomerById(customerId).catch(() => null)
    const e = normalizeEmail(cust?.email)
    if (e) {
      const s = load()
      s.customers[customerId] = s.customers[customerId] ?? { email: e, createdAt: new Date().toISOString(), welcomedAt: 'before-accounts' }
      s.byEmail[e] = s.byEmail[e] ?? customerId
      save(s)
      email = e
    }
  }
  const balance = await getBalance(customerId)
    .then((b) => b.balance)
    .catch(() => null)
  return { email, customerId, balance }
}

// ---------- routes (mounted under /api) ----------
export const accountRoutes = new Hono()

/** What the web app needs to draw the sign-in button (the client id is public by design). */
accountRoutes.get('/auth/config', (c) =>
  c.json({
    googleClientId: googleClientId() ?? null,
    welcomeChecks: welcomeCredits() / CREDITS_PER_VERIFICATION,
    // Email links are offered when Resend can send them, or locally (the link is printed in the server log).
    emailSignIn: emailConfigured() || !viaTunnel((n) => c.req.header(n)),
  }),
)

accountRoutes.get('/me', async (c) => {
  const id = signedInCustomer(c)
  if (!id) return c.json(null)
  return c.json(await me(id))
})

accountRoutes.post('/auth/google', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { credential?: unknown }
  let who: { email: string; name?: string }
  try {
    who = await verifyGoogleIdToken(body?.credential)
  } catch (e) {
    if (e instanceof AuthError) return c.json({ error: 'sign_in_failed', reason: e.message }, 401)
    console.error('google sign-in: key fetch failed', (e as Error).message)
    return c.json({ error: 'sign_in_unavailable' }, 503)
  }
  try {
    const r = await signIn(who.email, { via: 'google', name: who.name })
    c.header('Set-Cookie', r.cookie)
    return c.json({ ...(await me(r.customerId)), created: r.created, welcomed: r.welcomed / CREDITS_PER_VERIFICATION })
  } catch (e) {
    console.error('sign-in failed', (e as Error).message)
    return c.json({ error: 'sign_in_unavailable' }, 503)
  }
})

accountRoutes.post('/auth/logout', (c) => {
  c.header('Set-Cookie', clearCookie)
  return c.json({ ok: true })
})

/** What this browser may do with a run (rung 2): example cases are read-only, other accounts' checks are 404. */
accountRoutes.get('/access/:id', (c) => {
  const id = c.req.param('id')
  if (id.length > ID_MAX) return c.json({ error: 'not a valid id' }, 400)
  const v = accessView(c, id)
  return v.access === 'none' ? c.json({ error: 'not found' }, 404) : c.json(v)
})

/** The signed-in account's checks, newest first: domain, date, status and band (the account page lists them). */
accountRoutes.get('/account/checks', (c) => {
  const id = signedInCustomer(c)
  if (!id) return c.json({ error: 'sign_in_required' }, 401)
  return c.json(
    runsOf(id)
      .slice(0, 200)
      .map(({ id: runId, at }) => {
        const v = loadVerification(runId)
        return {
          id: runId,
          domain: v?.domain ?? runId.replace(/^v_/, '').replace(/_\d{12}(?:_\d+)?$/, ''),
          at: v?.requestedAt ?? at,
          status: v?.status ?? 'running',
          riskBand: v?.riskBand ?? null,
        }
      }),
  )
})

// ---------- rung 3: CREEM billing portal (invoices, company name and address), signed-in customer only ----------
accountRoutes.post('/account/portal', async (c) => {
  const id = signedInCustomer(c)
  if (!id) return c.json({ error: 'sign_in_required' }, 401)
  try {
    return c.json({ url: await portalLink(id) })
  } catch (e) {
    return c.json({ error: upstreamMessage(c, e) }, 502)
  }
})

// ---------- rung 3: sign in by email link (for people without Google) ----------
// POST /api/auth/start {email}: an HMAC-signed, single-use link valid 15 minutes, mailed through Resend (or printed in
// the server log when RESEND_API_KEY is unset). It always answers the same, so nobody can probe which emails have
// accounts. GET /api/auth/verify?t=…: checks the token, burns its nonce, signIn(email), sets the cookie, opens /account.
export const LINK_TTL_MS = 15 * 60_000
const authFile = () => process.env.TERVAS_AUTH_FILE ?? join(process.cwd(), 'data', 'runtime', 'auth.json')
interface AuthState {
  used: Record<string, number> // nonce -> expiry (ms); pruned once expired
}
function loadAuth(): AuthState {
  try {
    return existsSync(authFile()) ? { used: {}, ...(JSON.parse(readFileSync(authFile(), 'utf8')) as Partial<AuthState>) } : { used: {} }
  } catch {
    return { used: {} }
  }
}
function saveAuth(a: AuthState): void {
  const f = authFile()
  mkdirSync(dirname(f), { recursive: true })
  const tmp = `${f}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(a), { mode: 0o600 })
  renameSync(tmp, f)
}

export function makeLoginToken(email: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ e: email, n: randomBytes(16).toString('hex'), x: now + LINK_TTL_MS })).toString('base64url')
  return `${payload}.${signFor('login', payload)}`
}

export class LinkError extends Error {}
/** The email in a valid, unused, unexpired token; marks it used (single use). Throws LinkError otherwise. */
export function redeemLoginToken(token: unknown, now = Date.now()): string {
  if (typeof token !== 'string' || token.length > 600) throw new LinkError('not a sign-in link')
  const dot = token.lastIndexOf('.')
  if (dot < 0) throw new LinkError('not a sign-in link')
  const payload = token.slice(0, dot)
  const got = Buffer.from(token.slice(dot + 1))
  const want = Buffer.from(signFor('login', payload))
  if (got.length !== want.length || !timingSafeEqual(got, want)) throw new LinkError('this link was changed')
  let p: { e?: unknown; n?: unknown; x?: unknown }
  try {
    p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    throw new LinkError('not a sign-in link')
  }
  const email = normalizeEmail(p.e)
  if (!email || typeof p.n !== 'string' || typeof p.x !== 'number') throw new LinkError('not a sign-in link')
  if (p.x < now) throw new LinkError('this link has expired')
  const a = loadAuth()
  for (const [n, x] of Object.entries(a.used)) if (x < now) delete a.used[n]
  if (a.used[p.n]) throw new LinkError('this link was already used')
  a.used[p.n] = p.x
  saveAuth(a)
  return email
}

// 3 links per email and 10 per IP an hour (spec); counted on every start, also locally, so the tests see them.
const perEmail = new PublicRateLimiter(3, 3600_000, 100_000, 3600_000)
const perIp = new PublicRateLimiter(10, 3600_000, 500, 3600_000)
/** Tests only. */
export function _resetLinkLimits(): void {
  Object.assign(perEmail, new PublicRateLimiter(3, 3600_000, 100_000, 3600_000))
  Object.assign(perIp, new PublicRateLimiter(10, 3600_000, 500, 3600_000))
}

/** Where the link points: the public host it was asked from (tervas.app), else APP_BASE_URL, else the dev web app. */
function appBase(c: Context): string {
  const host = (c.req.header('host') ?? '').toLowerCase()
  if (viaTunnel((n) => c.req.header(n)) && /^(www\.)?tervas\.app$/.test(host)) return `https://${host}`
  return (envOptional('APP_BASE_URL') ?? 'http://localhost:5173').replace(/\/$/, '')
}

accountRoutes.post('/auth/start', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { email?: unknown }
  const email = normalizeEmail(body?.email)
  if (!email) return c.json({ error: 'not a valid email' }, 400)
  const answer = { ok: true, message: 'Check your inbox for a sign-in link.' }
  const tunnel = viaTunnel((n) => c.req.header(n))
  if (tunnel && !emailConfigured()) return c.json({ error: 'email_sign_in_unavailable' }, 503)
  if (!perIp.take(tunnel ? clientIp(c) : 'local').ok) return c.json({ error: 'rate_limited', retryAfterS: 3600 }, 429)
  if (!perEmail.take(email).ok) return c.json(answer) // same answer: no probing, no flooding one inbox
  const link = `${appBase(c)}/api/auth/verify?t=${encodeURIComponent(makeLoginToken(email))}`
  if (!emailConfigured()) {
    console.log(`sign-in link for ${email} (RESEND_API_KEY unset, not sent): ${link}`)
    return c.json(answer)
  }
  try {
    await sendEmail({
      to: email,
      subject: 'Your Tervas sign-in link',
      text: `Sign in to Tervas: ${link}\n\nThe link works once and expires in 15 minutes. If you did not ask for it, ignore this email.`,
      html: `<p>Sign in to Tervas:</p><p><a href="${link}">Sign in</a></p><p>The link works once and expires in 15 minutes. If you did not ask for it, ignore this email.</p>`,
    })
  } catch (e) {
    console.error('sign-in email not sent:', (e as Error).message)
    return c.json({ error: 'email_not_sent' }, 502)
  }
  return c.json(answer)
})

const linkPage = (msg: string) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tervas sign-in</title><body style="background:#0b0d10;color:#ece8e1;font:16px system-ui;display:grid;place-items:center;min-height:100vh;margin:0"><main style="max-width:28rem;padding:24px"><h1 style="font-size:28px">This sign-in link does not work</h1><p style="color:#8a8f98">${msg}. Ask for a new one.</p><p><a href="/signin" style="color:#ff5a36">Sign in again</a></p></main>`

accountRoutes.get('/auth/verify', async (c) => {
  let email: string
  try {
    email = redeemLoginToken(c.req.query('t'))
  } catch (e) {
    if (e instanceof LinkError) return c.html(linkPage(e.message), 400)
    throw e
  }
  try {
    const r = await signIn(email, { via: 'email' })
    c.header('Set-Cookie', r.cookie)
    return c.redirect(r.welcomed > 0 ? `/account?welcome=${r.welcomed / CREDITS_PER_VERIFICATION}` : '/account', 303)
  } catch (e) {
    console.error('email sign-in failed', (e as Error).message)
    return c.html(linkPage('We could not open your account just now'), 503)
  }
})
