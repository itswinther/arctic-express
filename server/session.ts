// Proof that a browser bought through CREEM (finding S2). /api/credits/confirm, through the tunnel, sets a signed
// httpOnly cookie binding the buyer's cust_ id; public requests naming a cust_ id (or resolving to one) need it.
// The HMAC key is TERVAS_COOKIE_SECRET when set, else a random secret generated once in data/runtime/ (gitignored).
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
