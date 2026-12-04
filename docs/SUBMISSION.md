# Submission: Tervas

Ready to paste. Every number here is in `docs/CLAIMS.md` with its source file.

## Project name
Tervas

## Tagline
Tervas reads a company's web history like tree rings, so a risk analyst sees what a business used to be before they onboard it.

## Short description
Tervas is a business-verification (KYB) agent that reads a company's web history like tree rings. **Keenable** Time Machine supplies every archived capture of the website, Keenable Search and Fetch find adverse media and the regulator's register, and Keenable Monitors watch approved merchants for a bait-and-switch. A model on **Verda** Inference (`deepseek-4-1-flash`, EU-hosted) makes every judgement: what changed, which news concerns the firm, which regulator applies, and a dated, sourced memo. A person decides. **CREEM** handles billing: €1.50 per check + VAT in credits (buy any number), automatic refunds on failure, and usage-metered monitoring with signed webhooks. On 63 real firms, 33 of 33 regulator-warned firms were escalated for review, and 4 of 30 licensed fintechs. Built with TypeScript, React 19, Vite, Three.js (React Three Fiber) for the 3D tree, a Hono API, and Cloudflare (tunnel, WAF, AI-bot blocking) at https://tervas.app, by a team of three with Claude Code agents.

## Description (150 words)
Payment providers, merchants-of-record and neobanks must decide whether to onboard businesses they have never heard of. Today's website checks are point-in-time, so a scam that buys an old domain looks fine on the day of the check. Tervas reads every archived capture of the company's website with Keenable Time Machine, and a model on Verda Inference decides what really changed: business line, name, address, team page, policies. It searches adverse media, looks the firm up on its regulator's register, and writes a memo where every finding is dated and cites the capture it came from. A person decides; the agent never rejects anyone. Each check costs €1.50 + VAT in CREEM credits, refunded if the check fails. After approval, Keenable Monitors watch the site for a bait-and-switch, billed through CREEM. On 63 real firms, 33 of 33 regulator-warned firms were escalated for review, and 4 of 30 licensed fintechs.

## How we use CREEM
- Every check costs 1 CREEM credit; the buyer picks how many (5 to 1,000) at €1.50 each through CREEM checkout, with VAT added on top by CREEM; a failed check is refunded automatically (`server/credits.ts`).
- On https://tervas.app, 5 free checks are shared by all visitors, then the CREEM test checkout; the checkout is bound to the buyer's browser.
- Approving a merchant starts monitoring, metered as a CREEM usage event (one per merchant per month, `server/billing.ts`); CREEM webhooks are signature-verified and fail closed.
- CREEM is in test mode.

## How we use Keenable
- Keenable Time Machine supplies every archived capture of the website: the tree rings (shumbazs.com: 8 captures, an MBA education business in 2018, a crypto investment trading business since June 2026).
- Keenable search and fetch supply adverse media and the regulator's register page.
- Keenable Monitors watch approved merchants: 3 of 3 site changes recorded within 8 s (1 via the signed webhook, 2 via Check now), `evidence/monitor-live-202612031409.json`.

## How we use Verda (Verda bounty)
Every judgement step is a Verda Inference call (`deepseek-4-1-flash-1017`): facts from each capture in any language, what really changed, adverse media relevance, which regulator register to check and what it says, the memo that cites every finding by id, and classifying a monitored site's change. Mean 9,398 prompt / 1,929 completion tokens per check over 92 runs; our total cost about €0.12 per check (max €0.21), Verda under a cent. 9 of 9 real Verda runs ignored a planted prompt injection and kept the FCA warning. Details: `docs/VERDA.md`.

## Technical execution (20): does it work, is the code solid?
`bash verify.sh` runs a typecheck, 12 unit suites and a smoke test of every sponsor API; a live check streams each step, and a failed step is recorded, never shown as "no findings". A cloud review's 9 findings are fixed and tested, and an OWASP Top 10 / ASVS L1 pass added rate limits, input limits, CSP/HSTS and Cloudflare WAF rules (`docs/parallax/security-pass-1.md`).

## CREEM + Keenable integration (20): are both tools central to the product?
Without Keenable there is no history to read and no monitoring; without CREEM there is no check: every check spends a CREEM credit and every monitored merchant is a CREEM usage event. Both run on every check at https://tervas.app/cases/new.

## Business logic (20): would someone pay for it, does the pricing make sense?
€1.50 per check against about €0.12 our cost per check (measured over 92 runs), packs and a Platform plan in `docs/PRICING.md`, monitoring at €0.50 per merchant per month. Buyers are risk teams at payment providers, merchants-of-record and neobanks; enterprise tools that go deeper are priced for enterprises.

## Creativity (20): how original is the idea?
A company's web history as 3D tree rings (https://tervas.app/wow?case=v_shumbazs.com_202612031019): one ring per capture, the ring where the business changed glows, a scam site is a sapling. It catches what a simple age rule cannot: "escalate every site younger than 6 months" misses the 4 warned firms on old domains, which Tervas escalates on what changed (`evidence/baseline-age.txt`).

## Demo (20): does it run?
Live at https://tervas.app; `/?present` walks the pitch one key per step, and frozen real cases open every screen without a live call as the fallback. Repeat runs: shumbazs.com 5 of 5 identical (`evidence/repeat-202612031243.json`).

## Links
- Live: https://tervas.app
- Repository: https://github.com/itswinther/arctic-express
- README: https://github.com/itswinther/arctic-express/blob/main/README.md
- Verda write-up: https://github.com/itswinther/arctic-express/blob/main/docs/VERDA.md
- Evidence: https://github.com/itswinther/arctic-express/blob/main/evidence/README.md

## Team
A team of three with Claude Code agents, built in one day at Arctic Express Ground Hack, Espoo, 2026-12-03.

## Honest limits
- Labels are public lists (UK FCA warning list, 30 licensed fintechs); most warned sites are days old, and 4 of 20 young legitimate firms reach Escalate on site age alone. Precision on a customer's real applications is not yet measured (our free back-test pilot).
- CREEM is in test mode; Escalate leans on adverse media (without it, 17 of 33 warned firms reach Escalate).
- Security items listed, not fixed: the free checks share one public customer, the CREEM webhook has no timestamp (replays are de-duplicated), anyone can trigger Check now on a watched domain (rate-capped).
