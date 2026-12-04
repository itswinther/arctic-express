// Security pass (OWASP Top 10 2021 / ASVS L1) before tervas.app goes public. One place for:
// - security headers on every response (CSP, HSTS on public responses, nosniff, frame and referrer policy, AI opt-out);
// - request size and content-type limits (413 / 415) on every POST;
// - per-IP and per-route rate limits for requests through the Cloudflare tunnel (local requests stay unlimited);
// - text field length limits shared by the routes (and mirrored by maxLength in web/src).
import type { Context, MiddlewareHandler } from 'hono'
import { PublicRateLimiter, type RateDecision } from './public.ts'
import { viaTunnel } from './monitors.ts'
import { envFileFirst } from './env.ts'

// ---------- text fields (server limits; the website <input> in web/src/screens/NewCheck.tsx uses the same number) ----------
/** The website box: a domain name is at most 253 characters (RFC 1035); a pasted URL longer than that is refused. */
export const WEBSITE_MAX = 253
/** The decision note (server/decisions.ts). */
export const NOTE_MAX = 1000
/** customerId, checkoutId, verificationId and route params. */
export const ID_MAX = 300

// ---------- body size and content type ----------
export const JSON_BODY_MAX = 16 * 1024
/** Webhooks keep their raw body for the HMAC check; Keenable page-changed events carry page text. */
export const WEBHOOK_BODY_MAX = 256 * 1024
const isWebhook = (path: string) => path.startsWith('/api/webhooks/')

/**
 * Every POST/PUT/PATCH/DELETE: body over 16 KB (webhooks 256 KB) -> 413; a body that is not JSON -> 415.
 * A request with no body (e.g. POST /api/monitors/:domain/check from curl) is allowed. Counts the real bytes, so a
 * missing or lying Content-Length cannot get a larger body through.
 */
export const bodyLimits: MiddlewareHandler = async (c, next) => {
  const m = c.req.method
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return next()
  const max = isWebhook(c.req.path) ? WEBHOOK_BODY_MAX : JSON_BODY_MAX
  const declared = Number(c.req.header('content-length') ?? NaN)
  if (Number.isFinite(declared) && declared > max) return c.json({ error: 'request body too large', maxBytes: max }, 413)
  const type = (c.req.header('content-type') ?? '').split(';')[0].trim().toLowerCase()
  const hasBody = c.req.raw.body !== null && !(Number.isFinite(declared) && declared === 0)
  if (hasBody) {
    const buf = await c.req.raw.clone().arrayBuffer()
    if (buf.byteLength > max) return c.json({ error: 'request body too large', maxBytes: max }, 413)
    if (buf.byteLength > 0 && type !== 'application/json' && !(isWebhook(c.req.path) && type === '')) {
      return c.json({ error: 'content type must be application/json' }, 415)
    }
  } else if (type && type !== 'application/json') {
    // A cross-site form (text/plain, urlencoded, multipart) never reaches a JSON route, even empty.
    return c.json({ error: 'content type must be application/json' }, 415)
  }
  return next()
}

// ---------- rate limits through the tunnel ----------
interface RouteLimit {
  name: string
  method: 'GET' | 'POST'
  path: RegExp
  limiter: PublicRateLimiter
}
const MIN = 60_000
// perIp per ipWindow, global per globalWindow. POST /api/verify and POST /api/monitors(/…/check) keep their own,
// stricter limiters in server/index.ts (3 per 10 min, 30 an hour; 2 per 10 min, 10 an hour); these come on top.
export function makeRouteLimits(now: () => number = Date.now): RouteLimit[] {
  const L = (perIp: number, ipWin: number, global: number, globalWin: number) => new PublicRateLimiter(perIp, ipWin, global, globalWin, now)
  return [
    { name: 'decision', method: 'POST', path: /^\/api\/verify\/[^/]+\/decision$/, limiter: L(20, 10 * MIN, 200, 10 * MIN) },
    { name: 'verify', method: 'POST', path: /^\/api\/verify$/, limiter: L(10, 10 * MIN, 100, 10 * MIN) },
    { name: 'checkout', method: 'POST', path: /^\/api\/(credits|precheck|pilot|sweep)\/checkout$/, limiter: L(5, 10 * MIN, 50, 10 * MIN) },
    { name: 'batch', method: 'POST', path: /^\/api\/batch$/, limiter: L(5, 10 * MIN, 50, 10 * MIN) },
    { name: 'confirm', method: 'POST', path: /^\/api\/credits\/confirm$/, limiter: L(10, 10 * MIN, 100, 10 * MIN) },
    { name: 'auth', method: 'POST', path: /^\/api\/auth\/(google|start|logout)$/, limiter: L(10, 10 * MIN, 300, 10 * MIN) },
    { name: 'monitor', method: 'POST', path: /^\/api\/monitors(\/[^/]+\/check)?$/, limiter: L(10, 10 * MIN, 100, 10 * MIN) },
    { name: 'webhook', method: 'POST', path: /^\/api\/webhooks\/(keenable|creem)$/, limiter: L(300, MIN, 1000, MIN) },
    { name: 'events', method: 'GET', path: /^\/api\/verify\/[^/]+\/events$/, limiter: L(30, MIN, 600, MIN) },
    { name: 'api-read', method: 'GET', path: /^\/api(\/|$)/, limiter: L(120, MIN, 3000, MIN) },
    { name: 'site', method: 'GET', path: /^/, limiter: L(600, MIN, 10_000, MIN) },
  ]
}
let routeLimits = makeRouteLimits()
/** Tests only: fresh limiters with a fake clock. */
export function _resetRouteLimits(now: () => number = Date.now): void {
  routeLimits = makeRouteLimits(now)
}

/** The visitor's address as Cloudflare saw it (the tunnel always sets cf-connecting-ip). */
export const clientIp = (c: Context): string => (c.req.header('cf-connecting-ip') ?? 'unknown').trim().slice(0, 64)

/** The per-route limit for a tunnel request (HEAD counts as GET; other methods are refused earlier by tunnelBlocked). */
/** Teammates' addresses (TRUSTED_IPS in .env, comma-separated, read fresh): they skip the per-IP limits. Global caps,
 *  the shared free wallet and every access rule still apply. Find an address at https://tervas.app/cdn-cgi/trace (ip=). */
export function trustedIp(ip: string, list: string | undefined = envFileFirst('TRUSTED_IPS')): boolean {
  if (!ip || ip === 'unknown' || !list) return false
  return list.split(',').map((x) => x.trim()).filter(Boolean).includes(ip.trim())
}

export function takeRouteLimit(method: string, path: string, ip: string): RateDecision & { route?: string } {
  if (trustedIp(ip)) return { ok: true }
  const m = method.toUpperCase() === 'HEAD' ? 'GET' : method.toUpperCase()
  const r = routeLimits.find((x) => x.method === m && x.path.test(path))
  if (!r) return { ok: true }
  return { ...r.limiter.take(ip), route: r.name }
}

/** 429 with Retry-After (seconds). */
export function tooMany(c: Context, retryAfterS: number) {
  c.header('Retry-After', String(retryAfterS))
  return c.json({ error: 'rate_limited', retryAfterS }, 429)
}

// ---------- headers ----------
/** Works with the built app: self-hosted fonts, module scripts from /assets, three.js textures from blob:/data:. */
export const CSP = [
  "default-src 'self'",
  // blob: for the wow screen's text worker (troika importScripts(blob:)); blob URLs can only be made by our own scripts.
  // Sign in with Google (server/accounts.ts): the GIS script, its button iframe, its stylesheet and its fetches.
  "script-src 'self' blob: https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob: https://accounts.google.com/gsi/",
  "frame-src https://accounts.google.com/gsi/",
  "worker-src 'self' blob:",
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export const AI_CRAWLER_TAG = 'noai, noimageai'

export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next()
  const h = c.res.headers
  const isApi = c.req.path === '/api' || c.req.path.startsWith('/api/')
  const tunnel = viaTunnel((n) => c.req.header(n))
  h.set('Content-Security-Policy', tunnel ? `${CSP}; upgrade-insecure-requests` : CSP)
  h.set('X-Content-Type-Options', 'nosniff')
  h.set('X-Frame-Options', 'DENY')
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()')
  // same-origin-allow-popups: the Google sign-in popup must be able to hand its token back to this page.
  h.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
  h.set('Cross-Origin-Resource-Policy', 'same-origin')
  if (tunnel) h.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains')
  if (isApi) {
    h.set('X-Robots-Tag', 'noindex, nofollow')
    if (!h.has('Cache-Control')) h.set('Cache-Control', 'no-store')
  } else if ((h.get('content-type') ?? '').includes('text/html')) h.set('X-Robots-Tag', AI_CRAWLER_TAG)
  h.delete('X-Powered-By')
}

/** Every error answers a short generic message: no stack trace, no file path, no env value (A05). */
export function safeError(e: unknown, c: Context) {
  console.error(`${c.req.method} ${c.req.path} failed:`, (e as Error)?.message ?? e)
  return c.json({ error: 'internal error' }, 500)
}

/**
 * Through the tunnel, upstream failures (CREEM, Keenable) answer a generic message: their text can carry request paths
 * and provider details. Locally the full message stays (the owner debugs with it).
 */
export function upstreamMessage(c: Context, e: unknown): string {
  return viaTunnel((n) => c.req.header(n)) ? 'the payment or monitoring service did not answer; try again' : (e as Error).message
}

/** A route param that names a domain (monitors): letters, digits, dots and hyphens, at most 253. */
export const validDomainParam = (d: string) => d.length <= WEBSITE_MAX && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(d) && !d.includes('..')
