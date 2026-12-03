# Tervas: what you need to know before the pitch (one page)

**One line:** Tervas reads a company's website history (every archived capture, via Keenable Time Machine), has Verda decide
what really changed, checks adverse media and the regulator's register, and writes a dated, sourced memo. A person decides.
€1.50 per check in CREEM credits.

## Every screen
| Screen | What's on it | What to say if asked |
| --- | --- | --- |
| `/` opening | One sentence about shumbazs.com (MBA school 2018 → domain for sale 2024 → crypto since June 2026), "Read from 8 captures… for one CREEM credit", button "See its history"; footer Pricing · Terms · Privacy | A real frozen check from 10:19 today |
| `/cases/:id` working view | Risk band (No findings / Review / Escalate); 7 checks (Site age, Business line, Company name, Address, Team page, Adverse media, Store policies), each Passed / Review / Failed, date first; Decision buttons (Approve, Request info, Escalate to EDD, Reject), saved on the server; memo with chips F0…F5 (findings) and R (register); ⓘ = sources, captures, method, cost | Escalate = at least one high-severity finding. The band is rule-based; the memo is Verda's |
| `/cases/new` | Type a website → live check, credits 20 → 19, captures climb, checks flip one by one, ~15–30 s | Refunded automatically if the check fails |
| `/wow` tree rings | One ring per capture, oldest in the centre; the slice cuts itself and stops on the glowing scar (the business change); click a scar = dated before/after; `C` = compare with holvi.com (clean, grey rings) | Invented by us; foliage never means "trust" |
| `/proof` | 33 of 33 warned firms escalated · 4 of 30 licensed; one disc per firm, one ring per capture | ⓘ has the key and the method |
| `/pricing`, `/terms`, `/privacy` | Buyer, packs, monitoring price, CREEM as merchant of record, test mode | Buyers pick any number of checks (5–1,000) at €1.50 + VAT; CREEM adds the VAT on top |
| `/?present` | Presenter mode: `N` next step, `L` the line to say | The pitch and the demo are the same thing |

## The numbers (all in `docs/CLAIMS.md` with sources)
- 63 labelled firms: **33/33** UK-FCA-warned escalated, **4/30** licensed (Monzo, Starling: FCA fines; Adyen, Satispay: address changes).
- Without adverse media: any finding 31/33 vs 6/30; Escalate 17/33.
- 20 young legitimate firms (chosen before running): **4/20** escalated, all on site age alone (domains 3–6 months old).
- Simple rule "younger than 6 months": 29/33, 0/30, **9/20**; misses the 4 warned firms on old domains (shumbazs.com since 2018).
- Repeat: shumbazs.com 5/5 identical. holvi.com's register line was authorised 2/3 before Mikael's fix, 5/5 after.
- Cost ~€0.12 per check (max €0.21), mostly Keenable; Verda under a cent. Price €1.50.

## How the sponsors are used
- **Keenable:** Time Machine (every capture), Search (adverse media, register pages), Fetch, Monitors (after Approve; signed webhooks through the Cloudflare tunnel at hooks.tervas.app).
- **Verda Inference** (`deepseek-4-1-flash`): every judgement: facts per capture, what changed, adverse-media screening, which regulator, the memo.
- **CREEM** (test mode): credit wallet (1 credit per check, refund on failure), checkout for packs, usage meter for monitoring (one event per merchant per month), signed webhooks.

## Never say
- "Fraud", "scam" about a named company, or that Tervas approves/rejects anyone. Say "escalated for review", "on the FCA warning list".
- "Live" about a frozen case. Say "a real check from 10:19 today".
- Any number not in the list above.

## If something breaks
- Live check slow or fails → open `/cases/v_shumbazs.com_202612031019` (frozen, same story).
- Tree slow → it is GPU-bound; on the M6 it starts in ~1.4 s.
- Credits wrong → `curl -s -X POST localhost:8787/api/credits/reset`.
- Site must go offline → `PUBLIC_SITE=off` in `.env` (closes within ~2 s, no restart).

## Hardest questions
See `docs/PITCH.md` → "Hardest questions" (circular 33/33, why Monzo, domain age, agent vs pipeline, prompt injection, CREEM depth, cost).
