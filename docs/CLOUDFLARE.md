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
