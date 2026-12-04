// Per-browser visitor session for the public site (train round 2026-12-04). One middleware, mounted in server/index.ts:
// every request through the tunnel (webhooks excepted) runs inside this browser's visitor session, so that
// - its balance is its own (customer local-public-<visitor id>; no free checks since the owner's 10:00 call, so a
//   visitor without a CREEM purchase gets 402 and the buy flow), and a CREEM buyer's credits stay bound to its cookie;
// - the decisions it records are visible to it alone (server/decisions.ts).
// Local requests (no Cloudflare headers) pass through unchanged.
import type { MiddlewareHandler } from 'hono'
import { viaTunnel } from './monitors.ts'
import { buyerFromCookie, newVisitorId, visitorCookie, visitorFromCookie, withVisitorSession } from './session.ts'

export const visitorSession: MiddlewareHandler = async (c, next) => {
  if (!viaTunnel((n) => c.req.header(n)) || c.req.path.startsWith('/api/webhooks/')) return next()
  const cookie = c.req.header('cookie')
  let visitor = visitorFromCookie(cookie)
  if (!visitor) {
    visitor = newVisitorId()
    c.header('Set-Cookie', visitorCookie(visitor), { append: true })
  }
  return withVisitorSession({ visitor, buyer: buyerFromCookie(cookie) }, () => next())
}
