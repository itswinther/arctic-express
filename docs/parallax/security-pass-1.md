# Security pass 1 (16:30–17:00): OWASP Top 10 / ASVS L1, input limits, Cloudflare edge

## App (server + web), verify.sh PASS, `server/securitypass.test.ts`
- **Every input limited** (through the tunnel, per IP and per route; local demo unlimited): verify 3/10 min, monitors 2/10 min, decisions 20/10 min, checkout 5/10 min, confirm 10/10 min, webhooks 300/min, event stream 30/min, other API GETs 120/min, pages 600/min; global caps per route; 429 with Retry-After.
- **Sizes and types** (everywhere): body > 16 KB → 413 (webhooks 256 KB, raw body kept for signatures); non-JSON → 415; website ≤ 253 chars (server + `maxLength` on the input), note ≤ 1000, ids ≤ 300, checkoutId `[A-Za-z0-9_-]{1,128}`.
- **Headers:** CSP (`default-src 'self'; script-src 'self' blob:` …, `frame-ancestors 'none'`), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP, HSTS on public responses, `Cache-Control: no-store` on /api; checked in Chrome: 0 console errors on /, the case, /proof, /wow.
- **AI crawlers:** `web/public/robots.txt` (27 AI crawlers + /api/ for all), `X-Robots-Tag: noai, noimageai` on pages, `noindex` on /api.
- **OWASP:** A01 a checkout is now bound to the browser that started it (closes ultrareview-1's open item); decisions on a CREEM-paid check only from that buyer's browser. A05 generic 500s, provider errors hidden publicly, no CORS. A10 the website box refuses IPs in any notation, localhost/.local/.internal/.onion, credentials in URLs, non-http schemes (our server never fetches user URLs itself; Keenable does). A06 `npm audit --omit=dev`: 0.
- **Listed, not fixed:** checks run without buying share one `local-public` customer, so a visitor could change a decision on another visitor's unpaid check (needs a per-browser id); the CREEM webhook has no timestamp (replays are de-duplicated and re-fetched, harmless); anyone can trigger Check now on a watched domain (capped 2/10 min per IP, 10/h overall). To confirm on a real test checkout: CREEM returns `request_id` on GET /v1/checkouts (if not, the browser binding is skipped and purchases still work).

## Cloudflare edge (tervas.app zone, via API token, backup of the previous settings kept outside the repo)
| Setting | Before | After |
| --- | --- | --- |
| Always Use HTTPS | off | **on** |
| Minimum TLS | 1.0 | **1.2** |
| Hotlink protection | off | **on** |
| Block AI bots | off | **block** |
| Managed robots.txt (AI rules) | off | **on** |
| AI Labyrinth (crawler protection) | off | **on** |
| Free managed WAF ruleset | not deployed | **deployed** |
| Custom rules | none | **hooks-only-webhooks** (hooks.tervas.app serves only /api/webhooks/), **no-dev** (reset, replay, DELETE blocked), **api-methods** (only GET/POST/HEAD/OPTIONS on /api) |
| Rate limit | none | **api-posts**: 10 POSTs per 10 s per IP to /api/ (not webhooks) → block 10 s |
| Old `strata-hooks.tangentfall.app` CNAME to the tunnel | present | **deleted** |
| Bot Fight Mode | off | **left off on purpose**: it challenges data-centre traffic like Keenable's and CREEM's webhook servers, and the Free plan cannot exempt hooks.tervas.app |
Unchanged (already right): SSL Full, TLS 1.3 on, security level medium, Browser Integrity Check on, email obfuscation on, challenge 30 min.
After every change: the webhook path still reaches the app (401 unsigned), hooks.tervas.app/ → 403, /api/credits/reset from outside → 403, the site → 503 "not public yet".
