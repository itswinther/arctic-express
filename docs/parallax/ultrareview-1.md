# Ultrareview 1 (cloud, 16:05): the live surface (server/ + shared/contract.ts, 21 files)

Verified by the orchestrator against the code at 2771e88. All findings matter only once `PUBLIC_SITE=on`, unless marked.

| # | Finding | Verdict | Fix | Min |
| --- | --- | --- | --- | --- |
| S1 | A public request with no customerId is charged to the last CREEM buyer (`resolveCustomer` → `defaultCustomerId`, credits.ts:63); GET /api/credits shows that buyer's id and balance | **confirmed** | Through the tunnel, a request never resolves to another customer: absent → a public demo ledger (`local-public`, small allowance); `defaultCustomerId` only for local requests | 20 |
| S2 | Any public visitor may name any `cust_…` id (`publicCustomerAllowed`), and the id leaks in the public monitor's `billing.eventId` → spend someone's credits | **confirmed** | Through the tunnel, a `cust_` id is accepted only with proof: a signed httpOnly cookie set by /api/credits/confirm for the buyer of that checkout; strip `billing` from the public monitor view | 30 |
| S3 | The kill switch only works one way: `PUBLIC_SITE` read from `process.env` first, which `.env` was copied into at startup; setting it back to `off` does not close the site | **confirmed** (public.ts:12) | Read `.env` first for PUBLIC_SITE and PUBLIC_WEBHOOK_BASE; process.env only when no file | 10 |
| S4 | A completed CREEM checkout for any product (old 10-credit pack, the Platform plan) grants a full pack | **confirmed** (credits.ts:246, product never checked) | Grant only for the current credit-pack product id; credits from that product | 10 |
| R1 | A Verda reply in another JSON shape is read as "no findings" (business grouping, adverse media), with no incomplete note: breaks "failures are never shown as no findings" | **confirmed** (applies now, not only when public) | Require `items` to be an array covering every index; otherwise note() the check as incomplete | 15 |
| R2 | A long 429 wait pauses the shared limiter with no cap; every later Keenable/Verda call hangs instead of failing | **confirmed** (applies now) | Pause only when retrying and cap it at the remaining budget; deadline on acquire() | 20 |
| R3 | credits.json written in place and a parse error read as empty: a torn write (eval CLI running alongside, or a crash) wipes the ledger | **confirmed** | tmp + rename (as billing.ts and monitors.ts already do); a parse error fails closed (503) | 10 |
| R4 | Approve answers 404 on a live run older than 30 min or after a restart (POST /api/monitors doesn't use `loadVerification`) | **confirmed** (index.ts:346; hits the demo) | `?? loadVerification(id)` | 2 |
| R5 | Hostnames with a trailing dot, an underscore or IPv6 are charged but never saved; decisions answer 400 | **confirmed** | normalizeDomain strips the trailing dot and rejects hosts the id cannot hold, before charging | 10 |
| N1 | billing.ts duplicates the CREEM HTTP client | nit, confirmed | Use one client | 10 |

## Status 16:15
All 9 fixed (N1 not), `server/reviewfixes.test.ts` (10 checks), verify.sh PASS. Checked on the running API: through Cloudflare the site answers 503 "not public yet" with PUBLIC_SITE=off; an IP literal is refused before any charge; the local demo is unchanged (local-demo, 19 credits).
Left open (known, stated): anyone holding a checkout id could call /api/credits/confirm and get that buyer's cookie; checkout ids appear only in the buyer's own return URL. Closing it fully means binding the checkout to the browser when it is created.
