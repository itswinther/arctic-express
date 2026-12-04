// Proof that a browser bought through CREEM (finding S2). /api/credits/confirm, through the tunnel, sets a signed
// httpOnly cookie binding the buyer's cust_ id; public requests naming a cust_ id (or resolving to one) need it.
// The HMAC key is TERVAS_COOKIE_SECRET when set, else a random secret generated once in data/runtime/ (gitignored).
import { AsyncLocalStorage } from 'node:async_hooks'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const BUYER_COOKIE = 'tervas_buyer'
const MAX_AGE_S = 30 * 24 * 3600
const CREEM_CUSTOMER = /^cust_[A-Za-z0-9]{4,64}$/

let cachedSecret: { key: string; secret: Buffer } | undefined

function secretFile(): string {
  return process.env.TERVAS_COOKIE_SECRET_FILE ?? join(process.cwd(), 'data', 'runtime', 'cookie-secret')
}

function cookieSecret(): Buffer {
  const fromEnv = process.env.TERVAS_COOKIE_SECRET
  const key = fromEnv ? `env:${fromEnv}` : `file:${secretFile()}`
  if (cachedSecret?.key === key) return cachedSecret.secret
  let secret: Buffer
  if (fromEnv) secret = Buffer.from(fromEnv, 'utf8')
  else {
    const f = secretFile()
    if (existsSync(f)) secret = Buffer.from(readFileSync(f, 'utf8').trim(), 'hex')
    else {
      secret = randomBytes(32)
      mkdirSync(dirname(f), { recursive: true })
      const tmp = `${f}.${process.pid}.tmp`
      writeFileSync(tmp, secret.toString('hex'), { mode: 0o600 })
      renameSync(tmp, f)
    }
    if (secret.length < 16) throw new Error('cookie secret in data/runtime/cookie-secret is too short')
  }
  cachedSecret = { key, secret }
  return secret
}

const sign = (customerId: string): string => createHmac('sha256', cookieSecret()).update(`buyer:${customerId}`).digest('base64url')
/** HMAC with the same secret for another purpose (accounts: email sign-in links); the purpose keeps signatures apart. */
export const signFor = (purpose: string, value: string): string => createHmac('sha256', cookieSecret()).update(`${purpose}:${value}`).digest('base64url')

/** The Set-Cookie header value that proves this browser is `customerId` (a CREEM cust_ id). */
export function buyerCookie(customerId: string): string {
  if (!CREEM_CUSTOMER.test(customerId)) throw new Error('only CREEM customers get a buyer cookie')
  return `${BUYER_COOKIE}=${customerId}.${sign(customerId)}; Path=/; Max-Age=${MAX_AGE_S}; HttpOnly; Secure; SameSite=Lax`
}

/** The CREEM customer a request's Cookie header proves, or undefined (absent, malformed or a bad signature). */
export function buyerFromCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const i = part.indexOf('=')
    if (i < 0 || part.slice(0, i).trim() !== BUYER_COOKIE) continue
    const value = part.slice(i + 1).trim()
    const dot = value.lastIndexOf('.')
    if (dot < 0) return undefined
    const id = value.slice(0, dot)
    if (!CREEM_CUSTOMER.test(id)) return undefined
    const got = Buffer.from(value.slice(dot + 1), 'utf8')
    const want = Buffer.from(sign(id), 'utf8')
    return got.length === want.length && timingSafeEqual(got, want) ? id : undefined
  }
  return undefined
}

// ---------- checkout binding (closes the gap left open in ultrareview-1: a checkout id alone must not earn the buyer cookie) ----------
export const CHECKOUT_COOKIE = 'tervas_checkout'
const CHECKOUT_MAX_AGE_S = 2 * 3600
const NONCE = /^pack-pub-[a-f0-9]{32}$/
const signNonce = (nonce: string): string => createHmac('sha256', cookieSecret()).update(`checkout:${nonce}`).digest('base64url')

/** A fresh request_id for a public checkout; the browser that started it gets it in a signed cookie. */
export function newCheckoutNonce(): string {
  return `pack-pub-${randomBytes(16).toString('hex')}`
}

export function checkoutCookie(nonce: string): string {
  if (!NONCE.test(nonce)) throw new Error('not a checkout nonce')
  return `${CHECKOUT_COOKIE}=${nonce}.${signNonce(nonce)}; Path=/api/credits; Max-Age=${CHECKOUT_MAX_AGE_S}; HttpOnly; Secure; SameSite=Lax`
}

/** The checkout request_id this browser started (signed cookie), or undefined. */
export function checkoutNonceFromCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const i = part.indexOf('=')
    if (i < 0 || part.slice(0, i).trim() !== CHECKOUT_COOKIE) continue
    const value = part.slice(i + 1).trim()
    const dot = value.lastIndexOf('.')
    if (dot < 0) return undefined
    const nonce = value.slice(0, dot)
    if (!NONCE.test(nonce)) return undefined
    const got = Buffer.from(value.slice(dot + 1), 'utf8')
    const want = Buffer.from(signNonce(nonce), 'utf8')
    return got.length === want.length && timingSafeEqual(got, want) ? nonce : undefined
  }
  return undefined
}

/**
 * May this browser receive the buyer cookie for this checkout? A checkout started through the tunnel (request_id
 * pack-pub-…) only by the browser holding its signed nonce. Older or local checkouts (other request_id, or CREEM
 * returning none) keep the earlier behaviour. PARALLAX-QUESTION: if CREEM's GET /v1/checkouts never echoes request_id,
 * the binding is inert (no worse than before); check once on a real test checkout.
 */
export function checkoutBoundToBrowser(requestId: string | undefined, cookieHeader: string | undefined): boolean {
  if (!requestId || !requestId.startsWith('pack-pub-')) return true
  const mine = checkoutNonceFromCookie(cookieHeader)
  if (!mine) return false
  const a = Buffer.from(mine)
  const b = Buffer.from(requestId)
  return a.length === b.length && timingSafeEqual(a, b)
}

// ---------- per-browser visitor (train round 2026-12-04) ----------
// Every browser on the public site gets its own signed, httpOnly visitor id. It scopes the free checks (each browser
// its own local-public-<id> ledger customer) and the analyst decisions (a browser sees only the decisions it made).
// The id is set by server/visitor.ts and read in this request's AsyncLocalStorage context, so route code keeps its shape.
export const VISITOR_COOKIE = 'tervas_visitor'
const VISITOR_MAX_AGE_S = 365 * 24 * 3600
const VISITOR_ID = /^[A-Za-z0-9_-]{22}$/
const signVisitor = (id: string): string => createHmac('sha256', cookieSecret()).update(`visitor:${id}`).digest('base64url')

export function newVisitorId(): string {
  return randomBytes(16).toString('base64url') // 22 characters
}

export function visitorCookie(id: string): string {
  if (!VISITOR_ID.test(id)) throw new Error('not a visitor id')
  return `${VISITOR_COOKIE}=${id}.${signVisitor(id)}; Path=/; Max-Age=${VISITOR_MAX_AGE_S}; HttpOnly; Secure; SameSite=Lax`
}

/** The visitor id this browser's signed cookie carries, or undefined (absent, malformed or a bad signature). */
export function visitorFromCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined
  for (const part of cookieHeader.split(';')) {
    const i = part.indexOf('=')
    if (i < 0 || part.slice(0, i).trim() !== VISITOR_COOKIE) continue
    const value = part.slice(i + 1).trim()
    const dot = value.lastIndexOf('.')
    if (dot < 0) return undefined
    const id = value.slice(0, dot)
    if (!VISITOR_ID.test(id)) return undefined
    const got = Buffer.from(value.slice(dot + 1), 'utf8')
    const want = Buffer.from(signVisitor(id), 'utf8')
    return got.length === want.length && timingSafeEqual(got, want) ? id : undefined
  }
  return undefined
}

/** One public request (through the tunnel): this browser's visitor id and, when proven, its CREEM buyer. */
export interface VisitorSession {
  visitor: string
  buyer?: string
}
const sessions = new AsyncLocalStorage<VisitorSession>()

export function withVisitorSession<T>(s: VisitorSession, fn: () => T): T {
  return sessions.run(s, fn)
}

/** The public visitor of the request being handled; undefined for local requests (and outside a request). */
export function currentVisitorSession(): VisitorSession | undefined {
  return sessions.getStore()
}

/** Who owns a decision made in this request: the proven CREEM buyer, else this browser; undefined = local operator. */
export function decisionOwner(): string | undefined {
  const s = sessions.getStore()
  return s ? (s.buyer ? `buyer:${s.buyer}` : `visitor:${s.visitor}`) : undefined
}
