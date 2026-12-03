# Cloudflare and sponsor dashboard steps (owner)

Everything here needs a login, so the owner does it. The laptop side (tunnel process, `.env` values, the app) is done by the orchestrator.

## 1. Tunnel public hostnames (needed for the live demo and the webhooks)
Cloudflare dashboard → **Zero Trust → Networks → Tunnels → `strata-webhooks` → Public hostnames**. Add these, in this order
(the order matters: the first match wins). Service type HTTP, URL `localhost:8787`, no Host header override.

| # | Subdomain | Domain | Path | Service |
| --- | --- | --- | --- | --- |
| 1 | `hooks` | `tervas.app` | `^/api/webhooks/(keenable\|creem)$` | `http://localhost:8787` |
| 2 | *(empty)* | `tervas.app` | *(empty)* | `http://localhost:8787` |
| 3 | `www` | `tervas.app` | *(empty)* | `http://localhost:8787` |

The catch-all (anything else → `http_status:404`) is added by the dashboard automatically. Cloudflare creates the DNS records itself.
**Type must be HTTP, not HTTPS** (the app speaks plain HTTP on the laptop; HTTPS there gives 502 "first record does not look like a TLS handshake"). Visitors still get HTTPS from Cloudflare.

Save. The running tunnel on the laptop picks the rules up without a restart.

Check (orchestrator runs it): `npx tsx server/monitors-cli.ts tunnel-check` → webhook 401 (reached, unsigned refused), other paths refused.

## 2. Clean up
Cloudflare dashboard → `tangentfall.app` → **DNS** → delete the CNAME `strata-hooks` (created by the earlier session; no longer used).

## 3. CREEM webhook (test mode)
CREEM dashboard (test mode) → **Developers → Webhooks → Add**: URL `https://hooks.tervas.app/api/webhooks/creem`, events: all checkout,
refund, credits and subscription events. Copy the signing secret into `.env` as `CREEM_WEBHOOK_SECRET=...` (never paste it in chat).
Until then the CREEM webhook answers 503 (fails closed); buying credits still works through the return page.

## 4. Verda bounty
Post the summary at the end of `docs/VERDA.md` in Verda's Discord channel (after 15:00, when the numbers are final), with the repo link.

## Optional
- Zero Trust is not needed for anything else. No Access policy on `tervas.app`: judges must open it without logging in. The app itself
  blocks dev endpoints from outside and rate-limits new checks per visitor.
- Verda Cloud API token (Verda console) in `.env` as `VERDA_CLOUD_TOKEN` only if you want the API hosted on Verda (decision pending).

## Going live (owner decides)
The tunnel can be running while the site stays closed: until `PUBLIC_SITE=on` is in `.env` on the machine that serves it, tervas.app answers "Tervas is not public yet" and only signed webhooks get through. To go live: `npm run build`, set `PUBLIC_SITE=on` (no restart needed). To close it again: `PUBLIC_SITE=off`.

## Security settings for tervas.app (owner, ~10 minutes, before `PUBLIC_SITE=on`)

**Done 16:55 through the API** (see `docs/parallax/security-pass-1.md` for before/after): all rows except Bot Fight Mode (left off on purpose: it would challenge the Keenable and CREEM webhook servers). The checklist stays as the record and for a rebuild.

Dashboard → the `tervas.app` zone. Menu names move between Cloudflare releases; search the setting's name in the dashboard
search box if it is not where this says.

**After every switch below, run this from the laptop** (it must print 400 or 401 = the request reached our app; an HTML page
or 403 means Cloudflare blocked the webhook path, so undo the last switch):
`curl -s -o /dev/null -w "%{http_code}\n" -X POST https://hooks.tervas.app/api/webhooks/keenable -H "content-type: application/json" -d "{}"`

| # | Where | Setting | Why |
| --- | --- | --- | --- |
| 1 | Security → Bots (or AI Crawl Control) | **Block AI bots / AI Scrapers and Crawlers: On** (all pages) | Stops GPTBot, ClaudeBot, CCBot and the rest at the edge; our `robots.txt` asks them too |
| 2 | Same page | **Manage robots.txt → "Instruct AI bot traffic with robots.txt"**: On, content signals "no AI training" | Cloudflare adds AI rules on top of ours |
| 3 | Same page | **AI Labyrinth**: On | Wastes non-compliant crawlers' time instead of serving them pages |
| 4 | Same page | **Bot Fight Mode**: On, then run the webhook test. If it fails, turn it Off (on the Free plan it cannot be skipped for hooks.tervas.app) | Challenges automated abuse |
| 5 | Security → Settings | **Security level: Medium**, **Browser Integrity Check: On**, **Challenge passage: 30 min** | Standard |
| 6 | Security → WAF → Managed rules | **Cloudflare Free Managed Ruleset: On** (default) | OWASP-style attack signatures at the edge |
| 7 | Security → WAF → Rate limiting rules → Create | Name `checks`; if *Hostname equals tervas.app AND URI Path starts with /api/ AND Request Method equals POST*; **10 requests per 1 minute per IP → Block for 10 minutes** (the Free plan allows one rule; this one) | A second limit in front of the app's own per-IP limits |
| 8 | Security → WAF → Custom rules → Create | Name `hooks-only-webhooks`; if *Hostname equals hooks.tervas.app AND NOT (URI Path starts with /api/webhooks/)* → **Block** | The webhook hostname serves nothing else |
| 9 | Security → WAF → Custom rules → Create | Name `no-dev`; if *URI Path equals /api/credits/reset OR URI Path ends with /replay OR Request Method equals DELETE* → **Block** | The app already refuses these through the tunnel; this blocks them at the edge too |
| 10 | SSL/TLS → Overview | Encryption mode **Full** | The tunnel encrypts to the origin |
| 11 | SSL/TLS → Edge Certificates | **Always Use HTTPS: On**, **Minimum TLS 1.2**, **TLS 1.3: On**, **Automatic HTTPS Rewrites: On**. HSTS: leave Off here (the app sends HSTS itself; turning on preload is hard to undo) | Standard transport security |
| 12 | Scrape Shield | **Email Address Obfuscation: On**, **Hotlink Protection: On** | Small wins |
| 13 | Overview → Quick actions | Know where **Under Attack Mode** is: the emergency switch during the event. The other emergency switch is `PUBLIC_SITE=off` in `.env` (closes within ~2 s) | If something goes wrong live |
| 14 | DNS | Delete the old `strata-hooks.tangentfall.app` CNAME (left from 13:00) | Unused entry pointing at the tunnel |
