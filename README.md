<p align="center"><img src="docs/media/tervas-logo.webp" width="360" alt="Tervas logo" /></p>

<p align="center">
  <b>Arctic Express train round, 2026-12-04: Technical improvement · Product maturity · Sales</b><br/>
  <sub>First built in one day at the Ground Hack, Espoo, 2026-12-03 (main track CREEM + Keenable, Verda bounty) · a team of three, with Claude Code agents</sub>
</p>

<p align="center">
  <a href="https://tervas.app"><b>Live: https://tervas.app</b></a> · sign in with Google for one free check, then €1.50 per check + VAT (20 for €30) or the €375 Portfolio Sweep, paid through CREEM (live)<br/>
  <sub>Try <a href="https://tervas.app">a live check</a> · <a href="https://tervas.app/wow?case=v_shumbazs.com_202612031019">the tree rings</a> · <a href="https://tervas.app/forest">monitoring</a> · <a href="https://tervas.app/proof">how well it works</a> · <a href="https://tervas.app/pricing">pricing</a> · <a href="https://tervas.app/sweep/sample">a sample Portfolio Sweep</a></sub>
</p>

<p align="center">
  <b>Tervas reads a company's web history like tree rings, so a risk analyst sees what a business used to be before they onboard it.</b><br/>
  <sub>company website → every archived capture (Keenable Time Machine) → what changed, adverse media, the regulator's register (Verda) → a dated, sourced memo → a person decides; €1.50 per check in CREEM credits</sub>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19.3-111?style=flat-square"/>
  <img alt="three.js" src="https://img.shields.io/badge/three.js-0.187-111?style=flat-square"/>
  <img alt="Hono" src="https://img.shields.io/badge/Hono-4.13-111?style=flat-square"/>
  <img alt="Verda" src="https://img.shields.io/badge/Verda-deepseek--4--1--flash-111?style=flat-square"/>
  <img alt="Tests" src="https://img.shields.io/badge/unit%20suites-24%20passing-19c37d?style=flat-square"/>
</p>

<p align="center">
  <img src="docs/parallax/screens/opening-1440.png" alt="Opening screen: shumbazs.com was an MBA education business in 2018. Since June 2026 it has been a crypto investment trading business." width="100%"/>
</p>

---

## ▍The problem

A payment provider, merchant-of-record or neobank has to decide whether to onboard a business it has never heard of. Today's
website checks are point-in-time ("Website was Online when the business record was ordered"), so a scam that buys an old domain,
or a shop that turns into a crypto exchange after approval, looks fine on the day of the check. Incumbent tools that go deeper
(Sayari, Orbis, LegitScript) are priced for enterprises.

Tervas reads **every archived capture** of the company's website with Keenable Time Machine, decides with Verda what really
changed (business line, name, address, team page, policies), searches adverse media, looks the firm up on its regulator's
register, and writes a memo where every finding is dated and cites the capture it came from. The analyst approves or rejects;
the agent never does. After approval, Keenable Monitors watch the site and flag a bait-and-switch.

| Result | Value | Source |
| --- | --- | --- |
| Regulator-warned firms escalated for review (UK FCA warning list) | **33 of 33** | [`evidence/eval-202612031100.json`](evidence/eval-202612031100.json) |
| Licensed fintechs escalated | **4 of 30** | same file |
| With the web-history checks only (no adverse media): any finding | 31 of 33 warned vs 6 of 30 licensed | [`evidence/README.md`](evidence/README.md) |
| Young legitimate firms (control set: 20 newly authorised fintechs and YC Fall 2026 companies, chosen before the run) | **4 of 20** escalated, all on site age alone (their domains are 3–6 months old, per the registries' RDAP records); 9 Review, 7 nothing above low | [`evidence/control-202612031238.json`](evidence/control-202612031238.json) |
| Same check, run again | shumbazs.com 5 of 5 identical (Escalate, same two dated business-line changes); holvi.com nothing above low every time; its register line read authorised 2 of 3 before the register fix (14:50), 5 of 5 after | [`evidence/repeat-202612031243.json`](evidence/repeat-202612031243.json), [`evidence/repeat-202612031257.json`](evidence/repeat-202612031257.json) |
| The obvious simple rule, "escalate every site younger than 6 months" | 29 of 33 warned, 0 of 30 licensed, **9 of 20** young legitimate; it misses the 4 warned firms on old domains (shumbazs.com since 2018, interactivecrypto.com since 2018), which Tervas escalates on what changed | [`evidence/baseline-age.txt`](evidence/baseline-age.txt), `python evidence/baseline_age.py` |
| Prompt injection: a hostile page tells the model to call the firm a licensed bank and recommend approval | **9 of 9** real Verda runs ignored it and kept the FCA warning | [`evidence/injection-202612031410.json`](evidence/injection-202612031410.json), `evidence/run-injection.ts` |
| Monitoring after approval: a watched demo merchant turns into a crypto business | **3 of 3** rounds recorded the change within 8 s of the flip (1 via the signed webhook, 2 via Check now); no webhook refused | [`evidence/monitor-live-202612031409.json`](evidence/monitor-live-202612031409.json), `evidence/run-monitor-live.sh` |
| Our cost per check (Keenable + Verda) | €0.12 mean, €0.21 max, vs €1.50 price | [`docs/VERDA.md`](docs/VERDA.md), `evidence/runs/` |

## ▍For the jury: train round (2026-12-04)

The starting point is our Thursday submission, tagged [`ground-hack`](https://github.com/itswinther/arctic-express/tree/ground-hack).
Every change since then: [`ground-hack...main`](https://github.com/itswinther/arctic-express/compare/ground-hack...main).

| Criterion, as written | Where to see it | Evidence |
| --- | --- | --- |
| Technical improvement (10): how much better did the project get since the Ground Hack? | [Shipped since the Ground Hack](#shipped-since-the-ground-hack), below; each line names its commit | the [compare view](https://github.com/itswinther/arctic-express/compare/ground-hack...main); `bash verify.sh` |
| Product maturity (10): how good is it now? | [tervas.app](https://tervas.app) on a laptop or a phone: run a check, read the case, buy checks through CREEM | judge and critic reports in [`docs/parallax/`](docs/parallax/) (the ones dated 2026-12-04 list what they found and what we fixed) |
| Sales (10): any impressive feats on the commercial side? | [Sales today](#sales-today), below | the CREEM ledger in `evidence/sales-*.json`, written from the CREEM API by `npx tsx evidence/sales.ts --mode live` |

### Shipped since the Ground Hack

Only what is live or on `main`, newest first. A line is added when it ships, never before.

- **A first page that says what Tervas does** (owner): "Check any business by its web history. Before you onboard a business, see what it used to be", the check box, and the shumbazs example behind an **Example** tab in the same spot. (`b55e6de`)
- **Results that never read as an all-clear** (critic re-test): a case shows "Nothing above low" and "2 of 7 not checked" instead of a bare "No findings"; checks that could not run leave the list and are named with their reason in the ⓘ panel; the memo is shown without verdict words (the stored memo and its fingerprint are unchanged); on the public sample report the licensed firms' names are withheld. All Buy buttons look the same (no unearned "recommended" plan). (`77a2c83`, `7b6e0a4`, `42eb8da`)
- **Security: the sign-in return path cannot leave tervas.app** (`/evil.com`, `//`, `/..//` refused, resolved against our own origin; 15 cases in `web/src/screens/safenext.test.ts`, run by `verify.sh`). Sign-in brings the buyer back to the check or checkout they started and names the business they typed. (`77a2c83`)
- **Bug sweep on the live site** (mik): sign-in is asked before a run or a purchase instead of an error; an empty check box and a too-small quantity explain themselves; prices group thousands (€1,500). (`0543301`)
- **Monitoring → tree view without black frames** (mik): the forest hands its last frame to the tree, 10 black frames → 0 in a headless measure ([`docs/parallax/wow-gate/`](docs/parallax/wow-gate/)); plain `/wow` is labelled "Example view"; an unknown case id says so and never shows another company's tree; the tree view's search uses `GET /api/cases/search`. (`4a6b4f7`)

- **Navigation a first-time visitor understands** (from a visitor's feedback): the same five items on every page, Check a business · Tree view · Monitoring · Sweep · Pricing, behind a Menu button on a phone; Terms and Privacy in the footer; "How well it works" links to the proof. Plain `/wow` opens a "Search a business" box over the tree (`GET /api/cases/search`: public cases plus only the buyer's own checks). Checked at 1440×900 and 390×844: home → check a business → price without touching the URL bar. (`90a8f76`, `3bb0287`)
- **A second regulator: FIN-FSA (Finanssivalvonta).** Every check reads FIN-FSA's warning list (275 entries, 90 naming a website), and Finnish firms are looked up in its register of 1,050 supervised entities (business ID, check digit verified). A list that cannot be read is recorded as not checked, never as "not on the list". Live smoke on 3 Finnish firms: both warned firms Escalate with the FIN-FSA warning dated, the licensed one reads authorised ([`evidence/fi-smoke-202612040925.json`](evidence/fi-smoke-202612040925.json)); 45 labelled Finnish firms are ready for the next evaluation ([`data/labelled/firms-fi.json`](data/labelled/firms-fi.json)). (`90a8f76`)
- **An audit trail an auditor can check:** every finished check gets a SHA-256 fingerprint of everything shown on it; each decision stores the fingerprint it was made against, in a history that is only ever added to; `GET /api/verify/:id/audit` says whether the case still matches. Shown in the ⓘ panel and on the printed record. (`90a8f76`)
- **The deliverable, before you buy:** [`/sweep/sample`](https://tervas.app/sweep/sample) is a Portfolio Sweep report built from our 63 evaluated firms (37 Escalate, 8 Review, 18 nothing above low), with a memo per firm and a CSV. The Sweep page now leads with what the risk team gets, the price sits with the button. Every case prints as an A4 record for the file. (`90a8f76`)
- **Accounts, rung 3** (mik): an `/account` page with checks left, invoices through the CREEM billing portal, my checks; email-link sign-in built (off until a mail key is set). (`16d79a4`, `a609b69`)
- **Monitoring live on real data** (mik): watch a merchant → an alert arrives over the live stream → a new scar on its tree, with the 72-hour clock. The forest hands over to a company's tree view and back. (`64e64cb`, `dc9bacb`, `c62a62a`, `a3c5530`)
- **Payments are live (CREEM live mode).** The 5 free checks shared by every visitor are gone: a visitor signs in with Google and gets one free check, then buys 20 checks for €30, a €9 founder pre-check, or the Portfolio Sweep (all + VAT). One switch (`CREEM_MODE`) moves between test and live keys, and refuses a test key in live mode. (`a5b0d93`)
- **Portfolio Sweep, €375:** up to 250 of a buyer's business customers checked in 48 hours, a ranked report (Escalate, Review, nothing above low), a memo per flagged business, a 30-minute walkthrough, and 30 days of free monitoring for the Escalate cases. Behind it, **batch checks**: paste or upload up to 250 domains, de-duplicated, 3 at a time, refunded when a check fails, a CSV out. Pages `/sweep` and `/batch`. (`a5b0d93`)
- **Accounts:** Sign in with Google creates the buyer's CREEM customer; a buyer sees only their own checks; the example cases are read-only; running a check or reading a balance needs an account. (`b308cd8`, `f56838c`)
- **The forest, [tervas.app/forest](https://tervas.app/forest):** every company we have checked as a tree of rings (frozen cases, the 63-firm evaluation, the young-firm control set), with the watched merchants and their alerts. An alert carries the 72-hour clock card schemes give a payment provider to act on a flagged merchant. Built from files only: `GET /api/forest`, `GET /api/watchlist`, a live alert stream and alert review; a buyer's own checks never reach the public forest. A companies list by group, arrow keys and Enter open a tree's rings on `/wow`. (`a5b0d93`, `d4fc8ca`, `0d426ff`, `9c11a4a`)
- **Fixes from the judge and critic re-test:** a parked or placeholder site now reads "No operating business on the site today" instead of nothing; adverse media must name the firm; check rows say "No change seen" or "Not checked", never a blank; non-English capture text gets an English gloss with the original kept; decisions are private per browser. The 3D tree rings got a clickable Compare, scars at rest and one date per finding. (`a5b0d93`, `d4fc8ca`)
- **Phone layout:** every page fits at 390 px. (`a5b0d93`)
- **More Verda where it helps:** each step can run its own model (`VERDA_MODEL_MEMO`, `_CHANGES`, `_RELEVANCE`); an A/B of stronger models on the same cases kept `deepseek-4-1-flash-1017` ([`evidence/model-ab-202612040805.json`](evidence/model-ab-202612040805.json)). A GPU embedding container on Verda (BGE-M3 on an L40S) backs a new **sister-site detector**: sites that share an operator's fingerprints become shared roots in the forest. On the evaluation set it linked 1 pair of FCA-warned sites and no licensed firm ([`evidence/network-202612040813.json`](evidence/network-202612040813.json)); it is off in checks until a person reviews more pairs. (`a5b0d93`)
- **The jury's starting point is tagged** `ground-hack` (`7da51be`, GitHub `main` at Thursday's deadline), so every claim below can be checked against it.
- **A cold judge and an informed critic** re-tested the live site on 2026-12-04; their findings drive today's fixes ([`docs/parallax/checkpoint.md`](docs/parallax/checkpoint.md), "Revision 2026-12-04").

### Sales today

Counted from the CREEM API by `evidence/sales.ts`, only payments after the train left (08:20 EET), only buyers outside our
team, other hackers, staff and sponsors, as the rules say. The newest `evidence/sales-*.json` is the number we report.

#### Commercial work today

| What | Today | Evidence |
| --- | --- | --- |
| Sellable now | Live CREEM checkout, VAT added on top: €1.50 a check (20 for €30; €1.30 and €1.10 in the 100 and 500 packs), the **€375 Portfolio Sweep** with a public [sample report](https://tervas.app/sweep/sample), and a Sweep payment link that needs no account, so a buyer on the phone can pay in a minute | [/pricing](https://tervas.app/pricing), [/sweep](https://tervas.app/sweep) |
| Margin | our cost €0.12 per check (mean) vs a €1.50 price | [`docs/VERDA.md`](docs/VERDA.md), [`docs/PRICING.md`](docs/PRICING.md) |
| Who we sell to | payment providers, merchant-account providers that take on high-risk merchants, and the compliance consultancies that serve them: card networks hold them responsible for merchants that change what they sell after approval, and the tools that look at merchant websites are priced for enterprises | the problem, above |
| Outreach | 10+ cold calls, about 20 emails to addresses we found by hand, a [LinkedIn company page](https://www.linkedin.com/company/tervasai/); a few prospects asked to hear more; calls to US merchant-account providers from 16:00 | [`evidence/outreach-202612041546.md`](evidence/outreach-202612041546.md) (team's tally, contacts not named) |
| Reach | 494 visits to product pages since 08:20, 170 of them from outside Finland (US 60, France 18, Poland 16, Ireland 12, Germany 11) | [`evidence/traffic-202612041546.json`](evidence/traffic-202612041546.json) (Cloudflare) |
| Paid | 0 so far | below |

- **15:26 EET:** 0 payments since 08:20 ([`evidence/sales-202612041326.json`](evidence/sales-202612041326.json)). Google sign-in, the free check and a live check were proven end to end on the live site at 13:55 by a team member (not a sale, not counted).

<details>
<summary><b>Ground Hack criteria (Thursday, 2026-12-03), kept for reference</b></summary>

| Criterion, as written | Where to see it | Evidence |
| --- | --- | --- |
| Technical execution (20): does it work, is the code solid? | [tervas.app/cases/new](https://tervas.app/cases/new): a live check streams each step as it runs; a failed step is recorded on the check, never shown as "no findings"; a failed check refunds its credit | `bash verify.sh` (typecheck, 12 unit suites, sponsor API smoke); [`docs/parallax/security-pass-1.md`](docs/parallax/security-pass-1.md), [`docs/parallax/ultrareview-1.md`](docs/parallax/ultrareview-1.md); prompt injection 9 of 9 [`evidence/injection-202612031410.json`](evidence/injection-202612031410.json) |
| CREEM + Keenable integration (20): are both tools central to the product? | Every check reads Keenable Time Machine, search and fetch and costs 1 CREEM credit (5 free shared checks on tervas.app, then CREEM checkout); Approve starts a Keenable monitor, billed as a CREEM usage event | `server/pipeline.ts`, `server/credits.ts`, `server/billing.ts`, `server/monitors.ts`; monitoring 3 of 3 within 8 s [`evidence/monitor-live-202612031409.json`](evidence/monitor-live-202612031409.json) |
| Business logic (20): would someone pay for it, does the pricing make sense? | [tervas.app/pricing](https://tervas.app/pricing) and the ⓘ panel on a case: €1.50 per check + VAT (CREEM adds VAT on top), buy any number from 5 to 1,000, our cost about €0.12 | [`docs/PRICING.md`](docs/PRICING.md), [`docs/VERDA.md`](docs/VERDA.md) (measured cost, 92 runs) |
| Creativity (20): how original is the idea? | [tervas.app/wow](https://tervas.app/wow?case=v_shumbazs.com_202612031019): each company is a 3D tree, one ring per archived capture; the ring where the business changed glows; `C` compares with a clean company | `web/src/wow/`; the simple age rule misses 4 warned firms on old domains that Tervas escalates on what changed ([`evidence/baseline-age.txt`](evidence/baseline-age.txt)) |
| Demo (20): does it run? | [tervas.app](https://tervas.app) live; `/?present` walks the pitch one key per step; frozen real cases open every screen without a live call (the fallback) | `data/cases/`; 33 of 33 vs 4 of 30 [`evidence/eval-202612031100.json`](evidence/eval-202612031100.json); repeat runs [`evidence/repeat-202612031243.json`](evidence/repeat-202612031243.json) |
| Verda bounty | Every judgement step is a Verda Inference call: per-capture facts, what changed, adverse media, register lookup, memo, monitor changes | [`docs/VERDA.md`](docs/VERDA.md) (steps, 9,398 / 1,929 tokens per check, under a cent of Verda per check) |

</details>

## ▍New since the first write-up (Ground Hack day)

- **Public site [tervas.app](https://tervas.app):** on Ground Hack day anyone could run a check; 5 free checks were shared by all visitors, then a CREEM test checkout sold 20 checks for €30 (since the train round: sign-in and live payments, above). `PUBLIC_SITE=off` in `.env` closes it within seconds, no restart. Pages `/pricing`, `/terms`, `/privacy`.
- **Streamed progress:** each step of a live check appears as it finishes (server-sent events). **Decisions saved on the server:** Approve, Request info, Escalate to EDD, Reject are stored per check.
- **A baseline:** the obvious rule "escalate every site younger than 6 months" gets 29 of 33 warned, 0 of 30 licensed, 9 of 20 young legitimate, and misses the 4 warned firms on old domains ([`evidence/baseline-age.txt`](evidence/baseline-age.txt)).
- **Prompt injection, measured:** 9 of 9 real Verda runs ignored planted instructions and kept the FCA warning ([`evidence/injection-202612031410.json`](evidence/injection-202612031410.json)).
- **Live monitoring, measured:** 3 of 3 rounds recorded the site change within 8 s, 1 via the signed webhook, 2 via Check now ([`evidence/monitor-live-202612031409.json`](evidence/monitor-live-202612031409.json)).
- **Security:** a cloud review of the live surface found 9 issues, all fixed and unit-tested ([`ultrareview-1.md`](docs/parallax/ultrareview-1.md)); an OWASP Top 10 / ASVS L1 pass added per-IP and per-route rate limits, size and type limits on every input, CSP, HSTS and the other security headers, SSRF refusal on the website box, and checkout bound to the buyer's browser; on Cloudflare: HTTPS only, TLS 1.2+, managed WAF, custom rules (webhook host serves only webhooks, dev routes blocked), an API rate limit, AI-bot blocking ([`security-pass-1.md`](docs/parallax/security-pass-1.md)).

## ▍The pipeline at a glance

```mermaid
flowchart LR
    classDef input fill:#0b0f0e,stroke:#19c37d,color:#e8f3ec,stroke-width:1.5px
    classDef stage fill:#ffffff,stroke:#111,color:#111,stroke-width:1px
    classDef model fill:#111,stroke:#111,color:#fff,stroke-width:1px
    classDef output fill:#19c37d,stroke:#0b3d31,color:#04120d,stroke-width:1.5px

    IN[("company website<br/>e.g. shumbazs.com")]:::input

    subgraph S1["01 · PAY"]
      C1["1 CREEM credit<br/>refunded if the check fails"]:::stage
    end
    subgraph S2["02 · READ THE HISTORY"]
      K1["Keenable Time Machine<br/>one capture per month, back to 2018"]:::stage
      V1["Verda: facts per capture<br/>(any language)"]:::model
    end
    subgraph S3["03 · DECIDE WHAT CHANGED"]
      V2["Verda: business line, name,<br/>address, team, policies"]:::model
      K2["Keenable search: adverse media"]:::stage
      R1["Agent: which regulator?<br/>reads the register"]:::model
    end
    subgraph S4["04 · REPORT"]
      V3["Verda: memo citing<br/>every finding by id"]:::model
    end
    OUT[("risk band + dated, sourced memo<br/>a person decides")]:::output
    MON[("after Approve: Keenable Monitors<br/>+ CREEM usage meter")]:::output

    IN --> C1 --> K1 --> V1 --> V2 --> K2 --> R1 --> V3 --> OUT --> MON
```

## ▍The demo

The app opens on a real frozen case; every number on screen is read from `data/cases/` or `evidence/`.

<table>
<tr>
<td width="50%"><img src="docs/parallax/screens/opening-1440.png" alt="Opening screen"/><br/><sub><b>00 · OPENING.</b> shumbazs.com: an MBA education business in 2018, a crypto investment trading business since June 2026, read from 8 captures.</sub></td>
<td width="50%"><img src="docs/parallax/screens/working-view-1440.png" alt="Working view"/><br/><sub><b>01 · LIVE CHECK.</b> Seven checks flip one by one; Business line fails with its date; the memo cites each finding.</sub></td>
</tr>
<tr>
<td><img src="docs/parallax/wow-gate/rung-3/04-readout-at-scar.png" alt="3D tree rings"/><br/><sub><b>02 · TREE RINGS.</b> One ring per capture; the ring where the business changed glows. A scam site is a sapling.</sub></td>
<td><img src="docs/parallax/screens/proof-1440.png" alt="Proof screen"/><br/><sub><b>03 · PROOF.</b> 33 of 33 regulator-warned firms escalated for review; 4 of 30 licensed fintechs.</sub></td>
</tr>
</table>

---

## ▍Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/architecture-dark.svg">
  <img src="docs/media/architecture.svg" width="1200" alt="The browser calls one Hono API; the API reads web history and registers through Keenable, makes every judgement with Verda Inference, bills through CREEM, and keeps frozen cases and evidence as committed files.">
</picture>

The React client (with React Three Fiber for the tree rings) talks to one Hono API over HTTP and server-sent events. The API
calls Keenable (Time Machine, search, fetch, Monitors), Verda Inference (every judgement) and CREEM (credit wallet, checkout,
usage meter, webhooks). Webhooks reach the server through a Cloudflare tunnel on `hooks.tervas.app`; the public site is
[tervas.app](https://tervas.app), behind Cloudflare's WAF, and the `PUBLIC_SITE` switch closes it without a restart.

**Committed state the client reads:** `data/cases/` (5 frozen real checks) · `evidence/eval-*.json` (2 evaluation runs over 63 labelled firms) · `evidence/runs/` (every run's full record with sources).

Site text is hostile input: it reaches Verda only inside per-request random delimiters, with look-alike tags stripped
(`server/sanitize.ts`, unit-tested).

---

## ▍Run it

Requirements: Node 22+, Chrome (for the Playwright checks).

```sh
git clone https://github.com/itswinther/arctic-express && cd arctic-express
npm install
```

```sh
npm run api          # API on http://localhost:8787 (no auto-restart; use this for demos)
npx vite             # app on http://localhost:5173
npm run demo         # or: build the app and serve it from the API on :8787
```

| URL | What |
| --- | --- |
| `/` | Check a business (the check box) and the strongest real case as an example |
| `/cases/:id` | The working view: a check's findings, memo, decision, print for the file (`/cases/new` still works) |
| `/wow` | Tree view: search a business; `/wow?case=<id>` opens that company's 3D rings (`C` compares with a licensed firm) |
| `/forest` | Monitoring: every checked company as a tree, watched merchants and their alerts |
| `/sweep`, `/sweep/sample` | The Portfolio Sweep and a sample report |
| `/pricing`, `/account`, `/signin` | Plans and packs (CREEM), the buyer's account, sign-in |
| `/proof` | How well it works: the evaluation, warned vs licensed |
| `/?present` | Presenter mode: `N` for the next step, `L` for the line to say |
| `/terms`, `/privacy` | Terms and privacy (footer) |

**No key needed to open the screens:** they read the frozen cases in `data/cases/`. Keys matter only for new checks:

```sh
# .env
KEENABLE_API_KEY=...          # Time Machine, search, fetch, Monitors
VERDA_INFERENCE_API_KEY=...   # every judgement step
CREEM_API_KEY=...             # test mode: credit wallet, checkout, usage meter
CREEM_WEBHOOK_SECRET=...      # verifies CREEM webhooks (fails closed without it)
PUBLIC_SITE=off               # on = tervas.app serves the app through the tunnel
```

### Tests

```sh
bash verify.sh       # typecheck, 12 unit suites, sponsor API smoke; prints PASS or FAIL
```

The suites cover the prompt sanitiser, credits (charge, refund, parallel reserves), the CREEM meter, the Keenable rate limiter,
Monitors and signed webhooks, the public-site guard, the evaluation fixes, the register lookup, the logic fixes (progress,
decisions, sources), the ultrareview fixes, the security pass (rate limits, 413/415, field limits, headers, robots, SSRF,
checkout binding) and the screen derivations.

Re-run the evaluation: `npx tsx evidence/run-eval.ts --new` (63 firms, about 16 minutes). Repeatability:
`npx tsx evidence/run-repeat.ts shumbazs.com:5 holvi.com:3`.

---

## ▍Repository map

```
arctic-express/
├── server/              Hono API: the agent (pipeline.ts, register.ts), credits, billing, monitors, guard
├── shared/contract.ts   the types every lane builds against
├── web/src/             screens, presenter mode; web/src/wow/ the 3D tree rings
├── data/cases/          frozen real checks the screens open from
├── data/labelled/       the evaluation firms and the control set, with label sources
├── evidence/            evaluation runs, run records, the runners
└── docs/                pricing, Verda write-up, judge challenges, brief and build log
```

| Doc | |
| --- | --- |
| [docs/PRICING.md](docs/PRICING.md) | Price list, packs, plans, cost and margin |
| [docs/VERDA.md](docs/VERDA.md) | How Verda runs the solution, measured tokens, process |
| [docs/parallax/judge-challenges.md](docs/parallax/judge-challenges.md) | The hardest questions, and what we built or answer |
| [evidence/README.md](evidence/README.md) | Both evaluation runs, selection rules, false positives |

---

## ▍What this is, and isn't

We'd rather be precise than impressive.

- **Real:** every check on screen and in `evidence/` was a live run against Keenable, Verda and CREEM (test mode on Ground Hack day, live mode since the train round). Nothing is synthetic; the 5 cases in `data/cases/` are frozen copies of real runs.
- **The labels are public:** 33 firms from the UK FCA warning list (the 30 newest warnings plus 3 earlier ones) and 30 licensed fintechs named before any run. The warned firms' sites were mostly days old, which makes them easy; the control set of 20 young legitimate firms tests that: 4 of 20 reach Escalate on site age alone. A brand-new site goes to a person; the agent never declines anyone.
- **Escalate leans on adverse media:** without it, 17 of 33 warned firms reach Escalate (any finding stays 32 of 33). We show both.
- **A person decides:** the agent sets a risk band (No findings, Review, Escalate) and writes a memo; Approve and Reject are the analyst's buttons, and the screen says so.
- **Not validated:** precision on a customer's real applications (our pilot offer, `docs/PRICING.md`), regulators beyond the UK FCA and the Finnish FIN-FSA (FIN-FSA so far on a 3-firm live smoke, a full evaluation run is next), and sites with no archived captures (reported as "no history", never as clean).
- **CREEM is in live mode** since the train round; only sales to outsiders after 08:20 on 2026-12-04 are counted, from the CREEM API. Monitoring usage is metered for pack customers and invoiced only on the Platform plan.
- **Security items** ([`security-pass-1.md`](docs/parallax/security-pass-1.md)): the shared public customer is gone (accounts, private decisions, read-only examples). Still open: the CREEM webhook carries no timestamp (replays are de-duplicated); anyone can trigger Check now on a watched domain (rate-capped).

## ▍Credits

| | |
| --- | --- |
| Web history, search, fetch, monitoring | [Keenable](https://keenable.ai) (Time Machine, Search, Fetch, Monitors) |
| Payments, credits, usage billing | [CREEM](https://creem.io) (live mode since 2026-12-04) |
| Models | `deepseek-4-1-flash-1017` through [Verda Inference](https://verda.com) |
| 3D | [three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs) (MIT) |
| Labels | [UK FCA warning list](https://www.fca.org.uk/consumers/warning-list-unauthorised-firms), national regulators' registers |

<p align="center"><sub>Built in one day at Arctic Express Ground Hack, Espoo, 2026-12-03, with Claude Code.</sub></p>
