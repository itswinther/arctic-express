<p align="center"><img src="docs/media/tervas-logo.webp" width="360" alt="Tervas logo" /></p>

<p align="center">
  <b>Tervas reads a company's web history like tree rings, so a risk analyst sees what a business used to be before they onboard it.</b><br/>
  <sub>company website → every archived capture (Keenable Time Machine) → what changed, adverse media, the regulator's register (Verda) → a dated, sourced memo → a person decides</sub>
</p>

<p align="center">
  <a href="https://tervas.app"><b>Live: https://tervas.app</b></a> · one free check after Google sign-in, then €1.50 a check or the €375 Portfolio Sweep, paid through CREEM (live mode)<br/>
  <sub><a href="https://tervas.app/wow?case=v_shumbazs.com_202612031019">the example's tree rings</a> · <a href="https://tervas.app/cases/v_shumbazs.com_202612031019">the example's check</a> · <a href="https://tervas.app/forest">monitoring</a> · <a href="https://tervas.app/sweep/sample">a sample Sweep report</a> · <a href="https://tervas.app/proof">how well it works</a> · <a href="https://tervas.app/pricing">pricing</a></sub>
</p>

<p align="center">
  <b>Arctic Express train round, 2026-12-04</b> · judged on Technical improvement · Product maturity · Sales, against <a href="https://github.com/itswinther/arctic-express/tree/ground-hack">Thursday's Ground Hack build</a><br/>
  <sub>a team of three, with Claude Code agents</sub>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19.3-111?style=flat-square"/>
  <img alt="three.js" src="https://img.shields.io/badge/three.js-0.187-111?style=flat-square"/>
  <img alt="Hono" src="https://img.shields.io/badge/Hono-4.13-111?style=flat-square"/>
  <img alt="Verda" src="https://img.shields.io/badge/Verda-deepseek--4--1--flash-111?style=flat-square"/>
  <img alt="CREEM" src="https://img.shields.io/badge/CREEM-live%20mode-111?style=flat-square"/>
  <img alt="Tests" src="https://img.shields.io/badge/unit%20suites-24%20passing-19c37d?style=flat-square"/>
</p>

<p align="center">
  <img src="docs/media/readme/tree-1440.png" alt="Example: the tree view of shumbazs.com, one ring per archived capture since 2018; the rings where the business changed glow, and the six dated findings sit beside the tree." width="100%"/><br/>
  <sub><b>Example.</b> shumbazs.com, a firm on the UK FCA warning list: an MBA education site in 2018, a domain for sale in 2024, crypto investment trading since June 2026. Each change is a glowing ring. It is our clearest case of a business line changing, so it is the one example we walk through; the screens below show other companies.</sub>
</p>

---

## ▍The problem

A payment provider or neobank has to decide whether to onboard a business it has never heard of. Today's website checks
look at one day, so a scam that buys an old domain, or a shop that turns into a crypto exchange after approval, looks fine
on the day of the check. The tools that look deeper (Sayari, Orbis, LegitScript) are priced for enterprises.

Tervas reads **every archived capture** of the company's website, decides what really changed (business line, name, address,
team, policies), searches adverse media, reads the regulator's warning list and register, and writes a memo where every
finding is dated and cites its source. The analyst approves or rejects; the agent never does. After approval the site is
watched, and a bait-and-switch becomes an alert.

| Measured on real firms | Result | Source |
| --- | --- | --- |
| Firms on the UK FCA warning list, escalated for review | **33 of 33** | [`evidence/eval-202612031100.json`](evidence/eval-202612031100.json) |
| Licensed fintechs escalated | **4 of 30** | same file |
| Young legitimate firms escalated (control set of 20, chosen before the run) | 4 of 20, all on site age alone | [`evidence/control-202612031238.json`](evidence/control-202612031238.json) |
| The simple rule "escalate every site younger than 6 months" | misses 4 warned firms on old domains that Tervas escalates on what changed | [`evidence/baseline-age.txt`](evidence/baseline-age.txt) |
| Prompt injection planted on a page | ignored in **9 of 9** runs | [`evidence/injection-202612031410.json`](evidence/injection-202612031410.json) |
| A watched merchant turns into a crypto business | recorded within 8 s in **3 of 3** rounds | [`evidence/monitor-live-202612031409.json`](evidence/monitor-live-202612031409.json) |
| Our cost per check | €0.12 mean, €0.21 max, against a €1.50 price | [`docs/VERDA.md`](docs/VERDA.md) |

How the firms were chosen, both evaluation runs, the false positives and the repeat runs: [`evidence/README.md`](evidence/README.md).

## ▍For the jury: Thursday → today

The starting point is Thursday's submission, tagged [`ground-hack`](https://github.com/itswinther/arctic-express/tree/ground-hack) (`82fd1fe`, 2026-12-03 17:51 EET).
Everything since: [`ground-hack...main`](https://github.com/itswinther/arctic-express/compare/ground-hack...main).

| Criterion, as written | What to look at | Proof |
| --- | --- | --- |
| **Technical improvement (10):** how much better did the project get since the Ground Hack? | The table below: each row is counted from the tag and from `main` | the [compare view](https://github.com/itswinther/arctic-express/compare/ground-hack...main); `bash verify.sh` (typecheck, 24 unit suites, sponsor API smoke); [what shipped, by commit](#everything-shipped-since-thursday) |
| **Product maturity (10):** how good is it now? | [tervas.app](https://tervas.app) on a laptop or a phone: sign in, run a check, read the case, buy through CREEM | a cold judge and a critic re-tested the live site at 12:15 and we fixed what they found ([below](#product-maturity-found-at-1215-fixed-the-same-afternoon)); [the screens](#the-demo) are from the live site |
| **Sales (10):** any impressive feats on the commercial side? | [The business and sales today](#the-business-and-sales-today) | the CREEM ledger [`evidence/sales-202612041326.json`](evidence/sales-202612041326.json), written from the CREEM API; outreach and traffic files beside it |

### Technical improvement: Thursday and today, counted

| | Thursday (`ground-hack`) | Today (`main`) | Where |
| --- | --- | --- | --- |
| Payments | CREEM test mode; 5 free checks shared by every visitor | **CREEM live mode**; Google sign-in, one free check each, then real money | [`server/packs.ts`](server/packs.ts), [`server/accounts.ts`](server/accounts.ts) |
| What a buyer can buy | checks at €1.50 | checks in 3 packs, the **€375 Portfolio Sweep**, metered monitoring | [/pricing](https://tervas.app/pricing), [`server/packlist.ts`](server/packlist.ts) |
| Pages | 9 | **16** (new: Monitoring, Sweep, sample report, batch, account, sign-in) | [`web/src/app/App.tsx`](web/src/app/App.tsx) |
| API endpoints | 19 | **41** | [`server/index.ts`](server/index.ts), [`server/accounts.ts`](server/accounts.ts) |
| Unit suites run by `verify.sh` | 12 | **24** | [`verify.sh`](verify.sh) |
| App code (`server/`, `web/src/`, `shared/`) | | **+19,932 / −621 lines** in 115 files, 59 commits (at `262fd3f`) | `git diff --shortstat ground-hack main -- server web/src shared verify.sh tools` |
| Regulators read | UK FCA | UK FCA **and FIN-FSA** (275 warnings, register of supervised entities) | [`server/register-fi.ts`](server/register-fi.ts), [`evidence/fi-smoke-202612040925.json`](evidence/fi-smoke-202612040925.json) |
| Monitoring | per case: Approve starts a monitor, shown on that case | **a forest of 83 companies**, live alert stream, the card schemes' 72-hour clock | [/forest](https://tervas.app/forest), [`server/forest.ts`](server/forest.ts), [`server/watchlist.ts`](server/watchlist.ts) |
| Volume | one website at a time | **up to 250 in a batch**, 3 at a time, refunded on failure, CSV out | [`server/batch.ts`](server/batch.ts) |
| Audit | the decision is stored | a **SHA-256 fingerprint** of every finished check; each decision stores the fingerprint it was made against | [`server/audit.ts`](server/audit.ts), `GET /api/verify/:id/audit` |
| Who sees what | one public customer for everyone | accounts: a buyer sees only their own checks; example cases are read-only | [`server/ownership.ts`](server/ownership.ts) |
| Screen sizes | 1440 and 1920 | also a 390 px phone | [`docs/parallax/critic-4.md`](docs/parallax/critic-4.md) |

<table>
<tr>
<td width="50%"><img src="docs/parallax/screens/opening-1440.png" alt="Thursday's first page"/><br/><sub><b>THURSDAY.</b> Three pages in the nav, no accounts, CREEM test credits shared by all visitors.</sub></td>
<td width="50%"><img src="docs/media/readme/home-1440.png" alt="Today's first page"/><br/><sub><b>TODAY.</b> Five products in the nav, Google sign-in, a free first check, live payments; the example is behind a tab labelled Example.</sub></td>
</tr>
</table>

### Product maturity: found at 12:15, fixed the same afternoon

A cold judge (sees only the live site) and an informed critic (plays the buyer) re-tested tervas.app today:
[`judge-4.md`](docs/parallax/judge-4.md), [`critic-4.md`](docs/parallax/critic-4.md). What they found (the last row we found ourselves), and the commit that fixed it:

| Found on the live site | Now | Commit |
| --- | --- | --- |
| The public sample report ranked named licensed banks as "Escalate" | licensed firms' names are withheld on the sample | `af3846c` |
| A green "No findings" while two of seven checks had not run | "Nothing above low" and "2 of 7 not checked"; checks that could not run are named with their reason in the ⓘ panel | `08fa02a`, `2fda5de` |
| The first page did not mention the free check and spoke of "CREEM credits" | "€1.50 a check, your first one free" | `af3846c`, `385c8be` |
| Seven prices and an unearned highlighted plan on the pricing page | one plan table, one Sweep card, all Buy buttons the same | `08fa02a`, `2fda5de` |
| A signed-out run or purchase hit an error; `/batch` was a dead end | sign-in is asked first and returns the buyer to what they started | `33ab0b1`, `af3846c`, `08fa02a` |
| The memo repeated a source's "scam" about a named company | the memo is shown without verdict words; the stored memo and its fingerprint are unchanged | `08fa02a` |
| The sign-in return path could be pointed off-site | refused: 15 cases in [`safenext.test.ts`](web/src/screens/safenext.test.ts), run by `verify.sh` | `af3846c` |

Still open, and said here on purpose: the public forest watches one merchant and has no open alert to show, and the cut
log's time axis ends on a 2027 tick.

## ▍The pipeline at a glance

```mermaid
flowchart LR
    classDef input fill:#0b0f0e,stroke:#19c37d,color:#e8f3ec,stroke-width:1.5px
    classDef stage fill:#ffffff,stroke:#111,color:#111,stroke-width:1px
    classDef model fill:#111,stroke:#111,color:#fff,stroke-width:1px
    classDef output fill:#19c37d,stroke:#0b3d31,color:#04120d,stroke-width:1.5px

    IN[("company website<br/>e.g. shumbazs.com")]:::input

    subgraph S1["01 · PAY"]
      C1["Sign in with Google (1 free check)<br/>then 1 CREEM credit, refunded if the check fails"]:::stage
    end
    subgraph S2["02 · READ THE HISTORY"]
      K1["Keenable Time Machine<br/>up to 12 captures spread over the archive"]:::stage
      V1["Verda: facts per capture<br/>(any language)"]:::model
    end
    subgraph S3["03 · DECIDE WHAT CHANGED"]
      V2["Verda: business line;<br/>name, address, team compared"]:::model
      P1["Store policies<br/>(Keenable search + fetch)"]:::stage
      K2["Keenable search: adverse media"]:::stage
      F1["FIN-FSA warning list<br/>(finanssivalvonta.fi)"]:::stage
      R1["Agent: which regulator?<br/>(FCA, FIN-FSA, others) reads the register"]:::model
    end
    subgraph S4["04 · REPORT"]
      V3["Verda: memo citing<br/>every finding by id"]:::model
      H1["SHA-256 evidence fingerprint<br/>(audit trail)"]:::stage
    end
    OUT[("risk band + dated, sourced memo<br/>a person decides")]:::output
    MON[("after Approve: Keenable Monitors<br/>+ CREEM usage meter")]:::output

    IN --> C1 --> K1 --> V1 --> V2 --> P1 --> K2 --> F1 --> R1 --> V3 --> H1 --> OUT --> MON
```

## ▍The demo

Screens from the live site, taken 2026-12-04 at about 18:00 EET. Every number on them is read from `data/cases/` or `evidence/`.

<table>
<tr>
<td width="50%"><img src="docs/media/readme/case-1440.png" alt="A finished check of holvi.com, a licensed firm"/><br/><sub><b>01 · A CHECK.</b> A licensed firm, holvi.com: nothing above low across 12 captures. The three low complaints are cited in the memo and the checks that could not run are counted, so the result never reads as an all-clear.</sub></td>
<td width="50%"><img src="docs/media/readme/tree-compare-1440.png" alt="Two trees cut open: a licensed firm with calm rings beside shumbazs.com with glowing rings"/><br/><sub><b>02 · TREE RINGS.</b> Scroll and the trunk is cut open: one ring per archived capture. The licensed firm's calm rings (left) beside the example firm, where the rings in which the business changed glow.</sub></td>
</tr>
<tr>
<td><img src="docs/media/readme/forest-1440.png" alt="Monitoring: every checked company as a tree"/><br/><sub><b>03 · MONITORING</b> (new since Thursday). 83 companies as trees: licensed firms, firms on a warning list, open cases, watched merchants. A change on a watched site arrives live as a new scar.</sub></td>
<td><img src="docs/media/readme/sample-1440.png" alt="Portfolio Sweep sample report"/><br/><sub><b>04 · PORTFOLIO SWEEP</b> (new since Thursday). What a buyer gets for €375, built from our 63 evaluated firms: ranked, a memo per firm, CSV and PDF.</sub></td>
</tr>
<tr>
<td><img src="docs/media/readme/pricing-1440.png" alt="Pricing page"/><br/><sub><b>05 · PRICING</b> (live payments since today). A free first check, three packs and the Sweep, bought through CREEM.</sub></td>
<td><img src="docs/media/readme/proof-1440.png" alt="How well it works"/><br/><sub><b>06 · HOW WELL IT WORKS.</b> 33 of 33 firms on the UK FCA warning list escalated for review; 4 of 30 licensed fintechs.</sub></td>
</tr>
</table>

<p align="center">
  <img src="docs/media/readme/sample-390.png" alt="The sample Sweep report on a phone" width="230"/>&nbsp;&nbsp;
  <img src="docs/media/readme/forest-390.png" alt="Monitoring on a phone" width="230"/><br/>
  <sub>The sample report and the forest on a phone (390 px), new since Thursday.</sub>
</p>

## ▍Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/architecture-dark.svg">
  <img src="docs/media/architecture.svg" width="1200" alt="The browser calls one Hono API; the API reads web history and registers through Keenable, makes every judgement with Verda Inference, bills through CREEM, and keeps frozen cases and evidence as committed files.">
</picture>

A React client (React Three Fiber for the trees) talks to one Hono API over HTTP and server-sent events. The API calls
**Keenable** (Time Machine, search, fetch, Monitors), **Verda Inference** (every judgement) and **CREEM** (customers,
credits, checkout, usage meter, webhooks). FIN-FSA's list and register are read from finanssivalvonta.fi and cached.
The site runs behind Cloudflare (tunnel, WAF); `PUBLIC_SITE=off` closes it without a restart.

- **Committed, so every screen opens without a key:** `data/cases/` (5 frozen real checks), `evidence/` (evaluation runs and 175 run records), `data/labelled/` (the labelled firms).
- **Site text is hostile input:** it reaches the model only inside per-request random delimiters, with look-alike tags stripped ([`server/sanitize.ts`](server/sanitize.ts)).
- **Security:** a cloud review's 9 findings fixed and tested ([`ultrareview-1.md`](docs/parallax/ultrareview-1.md)); an OWASP Top 10 / ASVS L1 pass with rate limits, input limits, CSP, HSTS and SSRF refusal ([`security-pass-1.md`](docs/parallax/security-pass-1.md)).

## ▍The business and sales today

**The buyer** is the person who approves and watches other businesses: the risk or compliance lead at a payment provider,
merchant-of-record, marketplace or neobank, and the consultancies that do this work for them. The card networks hold them
responsible for a merchant that changes what it sells after approval.

| Offer (plus VAT) | Price | Today |
| --- | --- | --- |
| **Portfolio Sweep:** up to 250 business customers checked in 48 hours, a ranked report, a walkthrough, 30 days of monitoring for the Escalate cases | €375 one-off | live; [sample report](https://tervas.app/sweep/sample) |
| **Checks**, self-serve | €1.50 each; 100 for €130, 500 for €550 | live; first check free |
| **Monitoring** of approved merchants | €0.50 per merchant per month | metered through CREEM; invoiced on the Platform plan |
| **Platform plan:** 500 checks, 1,000 monitored merchants, API and webhooks | €1,000 a month | priced; CREEM product in test mode |

**How we sell:** an introduction with the sample report → a 30-minute call where we check 10 of their own merchants live →
the Sweep as the paid pilot → monitoring and check packs afterwards. **Margin** (measured over 92 runs): a check costs us
€0.12, about 92 % margin. **For the customer** (a model, not measured): a 10-minute review at €25 an hour made 40 % faster
saves about €1.70 against the €1.50 price. Full price list and reasoning: [`docs/PRICING.md`](docs/PRICING.md).

### Sales today

Counted from the CREEM API by [`evidence/sales.ts`](evidence/sales.ts): only payments after the train left (08:20 EET), only
buyers outside our team, other hackers, staff and sponsors, as the rules say.

| | Today | Evidence |
| --- | --- | --- |
| Sellable since this morning | live CREEM checkout for checks and the Sweep, and a direct payment link for a buyer on a call | [/pricing](https://tervas.app/pricing), [/sweep](https://tervas.app/sweep) |
| Outreach | 10+ cold calls, about 20 emails, a [LinkedIn company page](https://www.linkedin.com/company/tervasai/); a few prospects asked for a demo call | [`evidence/outreach-202612041546.md`](evidence/outreach-202612041546.md) (the team's tally, contacts not named) |
| Reach | 494 visits to product pages since 08:20, 170 from outside Finland (US 60, France 18, Poland 16) | [`evidence/traffic-202612041546.json`](evidence/traffic-202612041546.json) (Cloudflare) |
| **Paid by outsiders** | **0** at 15:26 EET | [`evidence/sales-202612041326.json`](evidence/sales-202612041326.json) |

## ▍Run it

Requirements: Node 22+. No key is needed to open the screens: they read the frozen cases in `data/cases/`.

```sh
git clone https://github.com/itswinther/arctic-express && cd arctic-express
npm install
npm run demo         # build the app and serve it with the API on http://localhost:8787
bash verify.sh       # typecheck, 24 unit suites, sponsor API smoke (the smoke needs a full .env); prints PASS or FAIL
```

A new check on localhost needs `KEENABLE_API_KEY` and `VERDA_INFERENCE_API_KEY` in `.env` (all settings:
[`.env.example`](.env.example)); no sign-in is asked locally. `npm run dev` runs the API with auto-restart and the app on :5173.

<details>
<summary><b>Pages</b></summary>

| URL | What |
| --- | --- |
| `/` | What Tervas does and the check box; the shumbazs example behind an Example tab |
| `/cases/:id` | A check: findings, memo, decision, print for the file |
| `/wow` | Tree view: search a business; `/wow?case=` with a case id opens that company's rings |
| `/forest` | Monitoring: every checked company as a tree, watched merchants and their alerts |
| `/sweep`, `/sweep/sample` | The Portfolio Sweep and a sample report |
| `/batch` | Paste or upload up to 250 websites; the queue and a CSV |
| `/pricing`, `/account`, `/signin` | Packs (CREEM), the buyer's account, sign-in |
| `/proof` | The evaluation: warned against licensed |
| `/?present` | Presenter mode: `N` for the next step, `L` for the line to say |

</details>

## ▍Repository map

```
arctic-express/
├── server/              Hono API: the agent (pipeline.ts, register.ts, register-fi.ts), accounts, credits, packs,
│                        audit, monitors, forest and watchlist, batch and sweeps, sister sites, security
├── shared/contract.ts   the types every part builds against
├── web/src/             screens and presenter mode; web/src/wow/ the 3D trees
├── data/                frozen real checks (cases/) and the labelled firms (labelled/)
├── evidence/            evaluation runs, run records, the runners, the sales ledger
└── docs/                pricing, Verda write-up, judge and critic reports, build log
```

| Doc | |
| --- | --- |
| [evidence/README.md](evidence/README.md) | Both evaluation runs, selection rules, false positives |
| [docs/PRICING.md](docs/PRICING.md) | Price list, packs, plans, cost and margin |
| [docs/VERDA.md](docs/VERDA.md) | How Verda runs the solution, measured tokens and cost |
| [docs/parallax/judge-challenges.md](docs/parallax/judge-challenges.md) | The hardest questions, and what we built or answer |

## ▍What this is, and isn't

We'd rather be precise than impressive.

- **Real:** every check on screen and in `evidence/` was a live run against Keenable, Verda and CREEM. The only made-up things are the fictional demo merchant in the monitoring test and the planted page in the injection test.
- **A person decides:** the agent sets a risk band (Nothing above low, Review, Escalate) and writes a memo. Approve and Reject are the analyst's buttons.
- **The labels are public and the warned sites are easy:** most were days old. The control set tests that: 4 of 20 young legitimate firms reach Escalate on site age alone. Without adverse media, 17 of 33 warned firms reach Escalate; we show both.
- **Not validated:** precision on a customer's real applications (that is the pilot), regulators beyond the FCA and FIN-FSA (FIN-FSA so far on a 3-firm live smoke), and sites with no archived captures (reported as "no history", never as clean).
- **Sales:** no outsider has paid yet. Monitoring is metered for pack customers and invoiced only on the Platform plan.
- **Off by default:** the sister-site detector (BGE-M3 on a Verda GPU) linked 1 warned pair on a strong signal and 1 licensed pair on a weak one ([`evidence/network-202612040813.json`](evidence/network-202612040813.json)); it stays out of checks until a person reviews more pairs.
- **Open security item:** the CREEM webhook carries no timestamp (replays are de-duplicated).

## ▍Credits

| | |
| --- | --- |
| Web history, search, fetch, monitoring | [Keenable](https://keenable.ai) (Time Machine, Search, Fetch, Monitors) |
| Payments, credits, usage billing | [CREEM](https://creem.io) (live mode since 2026-12-04) |
| Models | `deepseek-4-1-flash-1017` through [Verda Inference](https://verda.com); BGE-M3 on a Verda GPU for the sister-site index |
| Regulator data | [UK FCA warning list](https://www.fca.org.uk/consumers/warning-list-unauthorised-firms); FIN-FSA warning list and register ([finanssivalvonta.fi](https://www.finanssivalvonta.fi)) |
| Sign-in, hosting | Google Identity Services; Cloudflare (tunnel, WAF) |
| 3D | [three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs) (MIT) |

## ▍Everything shipped since Thursday

<details>
<summary><b>The full list, by commit (18 items)</b></summary>

Only what is live or on `main`, newest first.

- **First page says what Tervas does**, with the shumbazs example behind an Example tab. (`385c8be`)
- **Results never read as an all-clear:** "Nothing above low" and "N of M not checked" on cases, batch queue, account and sample report. (`af3846c`, `08fa02a`, `2fda5de`)
- **Sign-in return path cannot leave tervas.app;** sign-in returns the buyer to the check or checkout they started. (`af3846c`)
- **Bug sweep on the live site:** sign-in asked before a run or purchase, hints on empty input, prices group thousands. (`33ab0b1`)
- **Monitoring → tree view without black frames** (10 → 0 in a headless measure); an unknown case id never shows another company's tree. (`17ae279`)
- **One navigation on every page,** a Menu button on a phone, a "Search a business" box on the tree view (`GET /api/cases/search`). (`2ff5937`, `58c45ba`, `21958e9`)
- **FIN-FSA as a second regulator:** warning list (275 entries) on every check, register lookup for Finnish firms; an unreadable list is recorded as not checked. 45 labelled Finnish firms ready for the next evaluation ([`data/labelled/firms-fi.json`](data/labelled/firms-fi.json)). (`2ff5937`)
- **Audit trail:** SHA-256 fingerprint per finished check, append-only decision history, `GET /api/verify/:id/audit`. (`2ff5937`)
- **Sample Sweep report** at `/sweep/sample`, with CSV; every case prints as an A4 record. (`2ff5937`, `1028953`)
- **Account page:** checks left, invoices through the CREEM billing portal, my checks; email-link sign-in built (off until a mail key is set). (`4b3c159`, `01aed0e`)
- **Monitoring live on real data:** watch → alert over the live stream → a new scar on the tree, with the 72-hour clock. (`a48f619`, `3e7e1c5`, `16327b0`, `e118fdd`)
- **CREEM live mode:** one switch (`CREEM_MODE`) moves between test and live keys and refuses a test key in live mode. (`634ac2b`)
- **Portfolio Sweep (€375) and batch checks:** up to 250 websites, de-duplicated, 3 at a time, refunded on failure, CSV. (`634ac2b`)
- **Accounts:** Google sign-in creates the buyer's CREEM customer; a buyer sees only their own checks; examples are read-only. (`b40a78d`, `02b4dcc`)
- **The forest:** every checked company as a tree, built from files only (`GET /api/forest`, `GET /api/watchlist`, live alert stream). (`634ac2b`, `6cca349`, `1013386`, `de0c0d0`)
- **Fixes from the morning re-test:** parked sites read "No operating business on the site today"; adverse media must name the firm; rows never blank; non-English text gets an English gloss; decisions private per browser. (`634ac2b`, `6cca349`)
- **Phone layout** at 390 px. (`634ac2b`)
- **Per-step Verda models** (`VERDA_MODEL_MEMO`, `_CHANGES`, `_RELEVANCE`); an A/B of stronger models kept `deepseek-4-1-flash-1017` ([`evidence/model-ab-202612040805.json`](evidence/model-ab-202612040805.json)). **Sister-site detector** on a Verda GPU, off in checks. (`634ac2b`)

</details>

<details>
<summary><b>Thursday's Ground Hack criteria (2026-12-03), kept for reference</b></summary>

| Criterion, as written | Where to see it | Evidence |
| --- | --- | --- |
| Technical execution (20): does it work, is the code solid? | A live check streams each step as it runs; a failed step is recorded on the check, never shown as "no findings"; a failed check refunds its credit | `bash verify.sh`; [`security-pass-1.md`](docs/parallax/security-pass-1.md), [`ultrareview-1.md`](docs/parallax/ultrareview-1.md); prompt injection 9 of 9 |
| CREEM + Keenable integration (20): are both tools central to the product? | Every check reads Keenable Time Machine, search and fetch and costs 1 CREEM credit; Approve starts a Keenable monitor, billed as a CREEM usage event | `server/pipeline.ts`, `server/credits.ts`, `server/billing.ts`, `server/monitors.ts` |
| Business logic (20): would someone pay for it, does the pricing make sense? | [/pricing](https://tervas.app/pricing): €1.50 per check + VAT, our cost about €0.12 | [`docs/PRICING.md`](docs/PRICING.md), [`docs/VERDA.md`](docs/VERDA.md) |
| Creativity (20): how original is the idea? | [The tree rings](https://tervas.app/wow?case=v_shumbazs.com_202612031019): one ring per archived capture, the ring where the business changed glows | `web/src/wow/`; [`evidence/baseline-age.txt`](evidence/baseline-age.txt) |
| Demo (20): does it run? | [tervas.app](https://tervas.app) live; `/?present` walks the pitch; frozen real cases open every screen without a live call | `data/cases/`; repeat runs [`evidence/repeat-202612031243.json`](evidence/repeat-202612031243.json) |
| Verda bounty | Every judgement step is a Verda Inference call | [`docs/VERDA.md`](docs/VERDA.md) |

</details>

<p align="center"><sub>First built in one day at the Arctic Express Ground Hack, Espoo, 2026-12-03; improved on the train north, 2026-12-04. With Claude Code.</sub></p>
