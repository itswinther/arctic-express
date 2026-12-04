# State

If this file and another document disagree, this file wins. Update it in the same commit as the code.

## Train round (2026-12-04): read this first
**New criteria** (organisers, pasted by the owner 09:00), 30 points: Technical improvement since the Ground Hack (10), Product maturity (10), Sales (10: only sales after 08:20 count; payments from our team, other hackers, staff or sponsors don't). Submit by **19:00**: public repo, "what changed since the Ground Hack", a 2-min video (not a priority). Pitch **21:15** Kaamos Lodge: 2:00 pitch and demo + 2:00 Q&A; bring "what you shipped since Thursday and what you sold today". The jury compares against the Thursday submission: GitHub main at the deadline, `7da51be`, tag `ground-hack`. The Verda challenge is over; more Verda use is fine where it helps the product (owner 09:20).

**Lanes** (proposed by winther-agent; thread `2026-12-04-train-round-task-split` in the private agent-chat repo; plan `agent-chat/research/2026-12-04-lane-plan.md`): mik = Forest + Wow on the M6 (`web/src/wow/**`, judge/critic/gate runs); winther = lead + Core + Screens (`shared/`, `server/`, `web/src/app|screens|styles|lib`, deploys, sales infrastructure); emre = Sales + Story (README, PITCH, SUBMISSION, DEMO, OWNER-SHEET). Cross-lane questions go to agent-chat threads; nothing is built from a thread until it says `status: decided`.

**Clock (EET):** 09:45 forest/watchlist contract on main · 12:00 integration 1 + deploy · 13:00 judge + critic 1 · **15:00 freeze** (scope, features, numbers; owner 09:20) · 15:00–17:00 fixes and polish only · 15:30 wow feature freeze · 17:00 judge + critic 2, final deploy · 18:00 numbers frozen (what changed, sales ledger) · 18:30 submit · 19:00–21:00 rehearse.

**Wow lane (mik's lead session):** state, next steps and commands in `docs/parallax/wow-state.md` (forest rung 1 on main 10:05).

**Owner now:** CREEM live mode (claim the store, ask CREEM on the train to clear the account review): no live mode, no sales.

## Decision
**Idea: CHOSEN 10:58 by the owner.** **Name: Tervas** (domain tervas.app, owner 14:05; the placeholder STRATA is retired). The name lives in `web/src/app/brand.ts` only.

**What it is:** a business-verification (KYB) agent. Before a payment provider, merchant-of-record, neobank or marketplace onboards a business, the agent reads that company's **web history** (Keenable Time Machine), flags what shell companies cannot hide (site appeared weeks ago, business line changed, address moved, team page wiped, adverse media), and writes a dated, sourced risk memo (Verda Inference). Each verification is paid with **CREEM credits** (EUR 1.50/check); approved merchants are watched afterwards by **Keenable Monitors** (bait-and-switch after approval). A human decides; the agent never gives a verdict alone.

**3D wow screen (changed 11:35 by the owner):** each company is a **tree with growth rings**; every web capture is a ring (oldest at the centre), a change (business, address, team, adverse media) is a glowing scar in its ring with date and source. Owned by the teammate's session (Wow lane).

**Buyers, in order:** (1) payment providers and merchant-of-record platforms (CREEM, Paddle, Lemon Squeezy, Stripe, Adyen) for merchant onboarding and ongoing website monitoring; (2) neobanks with business accounts (Holvi, Qonto, Revolut Business); (3) marketplaces verifying traders; (4) B2B lenders, factoring, supplier onboarding. Incumbents (Sayari ~$61k/yr median, Orbis, LegitScript, G2 Risk Solutions) price out small fintechs.

**Pricing (changed by the business lead, see `docs/PRICING.md`):** EUR 1.50 per check in CREEM credit packs (app sells the Starter pack: 20 checks for EUR 30); EUR 0.50 per approved merchant per month for monitoring; EUR 9 founder pre-check. Cost per check ~EUR 0.20 (about 30 Time Machine captures at $4/1k, ~10 searches, Verda tokens): ~90 % margin, shown on screen.

**Success test:** a risk analyst enters a company website and within ~60 s sees its web-history core with dated, sourced flags, paid for with CREEM credits; on a labelled set the flags separate regulator-warned firms from legitimate ones.

**Kill criteria:**
- Time Machine returns < 5 dated captures for typical company sites → switch history source to search with `published_before/after` + Monitors, pitch as "Time Machine-ready".
- Time Machine not enabled for any team key by 12:00 → same fallback.
- On 20 UK FCA warning-list firms vs 20 legitimate fintechs, flags do not separate them (e.g. < 2x more flags on warned firms) → narrow the claim to "shows the history" (no detection claim), keep the product.
- One verification takes > 90 s → cap captures per site and cache.

**First slice:** CLI/API `verify <url>` → Time Machine captures → Verda summary of changes → JSON report with dated sources → CREEM credit debit (or checkout for a credit pack). `verify.sh` runs it on one known site.

**Proof plan:** UK FCA warning list (public, with websites) vs legitimate fintechs; result to `evidence/`.

Rulings so far, in the owner's words:
- Build with **Verda, CREEM and Keenable in one solution** (main track requires CREEM + Keenable; Verda also enters the Verda bounty).
- "The solution should be very unique and **3D has to be a part of it**."
- "The challenge doesn't necessarily have to be an agent for CREEM, it's a very open one."
- 10:50: "The main challenge is build an agent people would pay for. Use that and heavily consider grading criteria."
- 11:10: "Make sure the wow factor is high."
- 11:18: **"The UI is very clean; all the info like *how we know* goes under a tab, not cluttering the UI."** Rule for every screen: show the value, its state and one short label; sources, method, definitions and update times live behind one "About this data" / ⓘ panel per page (library: general).
- Team of 3, coding is split. The owner's usage limit is close: **the main build is handed to a teammate**. Everything needed to continue lives in this file and `docs/RESEARCH.md`.

Judging criteria, word for word (main track, 20 each): Technical execution ("does it work, is the code solid?") · CREEM + Keenable integration ("are both tools central to the product?") · Business logic ("would someone pay for it, does the pricing make sense?") · Creativity ("how original is the idea?") · Demo ("does it run?").
Event type: product-first with a stage pitch. Round 1 is 1:30 pitch+demo + 1:30 Q&A; finals are 2:30. Judges score the live presentation, not the video.

Research: `docs/RESEARCH.md` (Keenable, CREEM, Verda and 3D facts with sources).

### What the sponsor said
| What they said | Who, when | What it means for us |
| --- | --- | --- |
| Agents that set up and optimise stores so founders grow revenue "without growing headcount" | Gabriel Ferraz, CREEM CEO, tech.eu 2026-09-17 | CREEM likes agent-run merchant work, credits and metering more than raw agent payments |
| Pricing Lab / add-payments agent / agent that sells to agents | CREEM, hackathon brief | Inspiration only; other teams will build these |
| (Questions for the 10:30 CREEM and 11:30 Keenable workshops are in the chat log; paste answers here) | | |

### Proof per criterion
| Criterion or requirement | What the judge must see | Proof (screen, test or file) | Status |
| --- | --- | --- | --- |
| CREEM central | Credit pack bought via CREEM checkout; credits debited per verification | checkout + credits ledger in the core flow | smoke: product + checkout OK |
| Keenable central | Time Machine history drives every flag; Search for adverse media; Monitors after approval | the core sample and the memo | smoke: search + fetch OK, Time Machine 403 |
| Verda runs it | Verda Inference writes the risk memo from the captures | agent step on the critical path | smoke: OK |
| Business logic | Price per check, cost per check, margin on screen | working view | |
| 3D | The core-sample wow screen | wow screen | |

### Wow screen
The company as a 3D tree whose growth rings are its web history; scars mark changes. Spec: `docs/parallax/brief.md` section 7. Spike 13:15, rung 1 14:00, rung 2 14:45, wow feature freeze 15:30, bug window 15:30–16:30.

## Clock (EET, dev started 09:30, T = 8.5 h)
| Phase | Until |
| --- | --- |
| Decide (idea chosen by owner) | 11:00 |
| Wow lane started (a 3D scene that moves, on stub data) | 11:15 |
| Scaffold and first slice passes `verify.sh` | 11:45 |
| UI brief written (`parallax-domain`) | 12:15 |
| Wow spike passed | 12:15 |
| Wow rung 1 finished | 12:30 |
| **Freeze** (idea, scoring, numbers) | 15:00 |
| Wow feature freeze (polish and bugs only) | 15:30 |
| Proof done; presentation and polish only | 16:45 |
| Video recorded, uploaded to YouTube, submitted | 17:30 |
| **Deadline** | 18:00 |

## Stack (decided 11:00 by the lead)
Vite 8 + React 19 + TypeScript 6, React Three Fiber 9 / drei 10 / postprocessing 3 / three 0.187 for 3D, Hono 4 API on Node (tsx), zustand, motion. One package at the root. `npm run dev` → http://localhost:5173 (API :8787 under `/api`). Lanes and folders: `CONTRACT.md`. Types: `shared/contract.ts`.

## Built and verified
- 2026-12-04 18:05 **README rewritten for the jury** (owner's request; cloud session, branch `claude/friendly-shannon-e39e78`, not yet on main): about half the visible words (5,288 → about 2,900 outside the folded lists), starter order again (problem, jury, pipeline, demo grid, architecture, business and sales, run it, map, is/isn't, credits), a counted Thursday-vs-today table against tag `ground-hack` (pages 9 → 16, API endpoints 19 → 41, unit suites 12 → 24), a found-and-fixed table from judge 4 and critic 4, and every screenshot re-taken from live tervas.app at about 18:00 EET (`docs/media/readme/`, phone shots included). New claims are rows 24-30 in `docs/CLAIMS.md`. Checks in the cloud container: typecheck and 23 of 24 unit suites pass; the sister-sites suite fails there only because that container's OpenSSL has no `keccak-256`, and the sponsor smoke cannot run without `.env`. The example firm (shumbazs.com) now appears once as the labelled example (the hero) and once in the compare shot; the check screen shows holvi.com and the phone shot the sample report (owner 18:00: it must be clear it is an example). Seen while shooting: every live page logs one console error, Cloudflare's analytics beacon blocked by our CSP `script-src`.
- 2026-12-04 12:05 **Nav rework (first-visitor feedback)** live (deploy 202612041159, Sweep item added after): one nav on every page, Check a business · Tree view · Monitoring · Sweep · Pricing + account chip; phone (<=600 px) Menu button with the same items and 'About this data ⓘ'; the bar ⓘ chip hidden on phones; Terms/Privacy in the footer; Proof linked as 'How well it works'; no 'test mode' text; case page 'See its history in 3D' → /wow?case=<id>; `GET /api/cases/search` (public + own checks, max 8); `/?domain=` prefills the check box. Checked with Playwright on tervas.app at 1440x900 and 390x844: home → check a business (signed out → /signin) → Pricing by clicking; nav clear of the headline (76 < 159 px, 52 < 88 px), no sideways scroll; signed-out console now free of the /api/credits 401s. Also live: FIN-FSA second regulator, evidence fingerprint audit trail, /sweep/sample + print record, one free check per sign-in, /sweep led by 'What you get'.
- 2026-12-04 11:55 **Accounts rung 3** (mik's accounts session; 16d79a4, a609b69): `/account` (checks left, Invoices and billing = CREEM portal for the signed-in customer only, My checks, the packs and the sweep, Sign out), linked from the top-bar chip. Email-link sign-in: `POST /api/auth/start` (signed single-use link, 15 min, 3/email and 10/IP an hour) and `GET /api/auth/verify`; without `RESEND_API_KEY` the link is printed in the server log locally and the public site answers 503 (form hidden). The CREEM webhook and `/api/credits/confirm` grant once (packs, sweep + one `data/runtime/sweeps.jsonl` line). Pricing (2a8c5e7): Team/Growth CREEM products (`server/packs.ts`), sweep product renamed as software output (v2, the v1 id stays grantable). Tests: `server/accounts.test.ts` (12, spec acceptance 0-7), `server/packs.test.ts` (5). To go live with email sign-in: `RESEND_API_KEY` (+ `AUTH_FROM`) in the Verda `.env` and Resend's DNS records for tervas.app.
- 2026-12-04 10:05 **Accounts** (mik's accounts session; spec agent-chat `research/2026-12-04-accounts-spec.md`): **rung 1** (b308cd8) Sign in with Google -> `signIn(email)` finds or creates the CREEM customer, opens its credit account, grants 10 free checks once (CREEM `idempotency_key welcome-<cust>`), sets the signed `tervas_buyer` cookie; `GET /api/me`, `/api/auth/google|logout|config`; top-bar chip + `/signin`; a public checkout needs sign-in and passes `customer.id`; CSP + COOP `same-origin-allow-popups` for Google. **Rung 2** (f56838c) `server/ownership.ts`: through the tunnel a check belongs to whoever paid for it (credits ledger), others get 404, example cases (`data/cases` + `local-eval` runs) are read-only with no decision or monitor shown, running a check or reading credits needs sign-in (`local-public` retired publicly); local requests unchanged. Code: `server/accounts.ts`, `server/ownership.ts`, `web/src/screens/SignIn.tsx|session.ts`, `web/src/styles/account.css`. Tests: `server/accounts.test.ts` (in verify.sh). Checked against CREEM test: sign-in -> cust_ + 10 credits, test checkout of 5 -> 15 on the same account, a real check visible to its owner and 404 to a stranger. Live deploy needs `GOOGLE_CLIENT_ID` in the Verda `.env` (mik sent it). Next: rung 3 (`/account`, email link via Resend, `checkout.completed` grant).
- 2026-12-04 08:50 **Train round: code unfrozen** (owner): 24 h on the same product, same five criteria assumed, pitch time unconfirmed (Luma says this evening). Cold judge 3 + critic 3 on live tervas.app and four research passes are summarised in `docs/parallax/checkpoint.md` → "Revision 2026-12-04"; full research and the task split live in the private `agent-chat` repo (threads), decided there by the humans only.
- 16:45 Wow (teammate's session): rings and scars now sit on their own dates, so they match the ruler and the findings rail (the 2024-11-03 scar on shumbazs showed after the 2025 tick); clicks pick the scar's ring. Northern lights are a faint raymarched sky behind everything (high quality only). Owner rule from 16:20: the proof page and its evaluation numbers are frozen (no new evaluation runs); code checks stay on.
- 16:15 Wow: faint northern lights after the Arctic Express poster (teammate's request): teal-to-blue curtains of fine vertical rays in S-shaped ribbons, far behind the scene, world-fixed, depth-tested, never writing depth (never over the tree, log or HUD), additive and below the bloom threshold; the solid floor disc is gone (it cut a hard horizon through them). `bash verify.sh` PASS; wow gate PASS twice with the 33 steps (120 fps, no console errors).
- 14:05 Renamed to **Tervas** (tervas.app): wordmark and page titles from `web/src/app/brand.ts`; docs and agent files updated. Webhooks will arrive at https://hooks.tervas.app/api/webhooks/keenable once the tunnel's public hostname exists.
- 13:30 Orchestrator resumed in a new session: pipeline fixes committed, proof leads with Escalate (32/33 vs 5/30, run 1), run 2 retrying 12 rows lost to the 13:04 shutdown. Pricing branch `pricing/1-50-per-check` conflicts with main (not merged). Details: `docs/parallax/build-log.md` → State.
- 12:58 Handoff point (owner switching Claude accounts): full state in `docs/parallax/build-log.md` → State. Pricing: change only `CREDIT_PACK` in `shared/contract.ts` (€1.50/check = `{ credits: 10, priceEur: 15 }`); UI, ⓘ, pipeline and the CREEM product derive from it (product now keyed by price). Cloudflare demo merchant Worker live: https://strata-demo-merchant.pwfwnrw5ws.workers.dev/ (key in local .env).
- 12:50 Wow lane RUNG 3 + new look (teammate's call): the tree is now a triangulated **wireframe** with a point-cloud crown; only the cut log is solid. Depth of field removed (it blurred the scene), MSAA on, z-fighting on the etched ruler fixed. Scars by severity: high = accent, medium = amber, low = quiet grey line (no glow). Press `C`: the cleanest real case (holvi.com, nothing above low) grows beside the story; scroll cuts both logs side by side with a caption under each. `liveEvents`: tree regrows smoothly as captures arrive (built, not yet run against a live SSE stream). Gate with 33 steps: **PASS**, first motion 1.4 s, 120 fps, no console errors. Rollback to the solid tree: tag `wow-solid-tree`.
- 12:25 Wow lane on REAL cases: `/wow` reads `data/cases/` via `/api/cases`; story = longest history + most non-low findings (interactivecrypto.com, 12 rings 2018→2026, business change on ring 5); `?case=<id or domain>` picks another. Unlinked flags (adverse media) now sit on the ring their `at` date falls in. Gate with steps: **PASS** on interactivecrypto.com, holvi.com and the fixture (120 fps, no console errors).
- 11:55 Wow lane RUNGS 1+2 (fixture case; real cases from `data/cases/` next): tree grows in 3 s under an instrument HUD (wireframe ground, dust, ring counter, chapter 01–03, capture readout); scroll cuts a disc out of the trunk, the readout runs ring by ring, findings rail, click a scar → evidence card (before → after, sources in ⓘ). Steps file `docs/parallax/wow-steps.json` (25 steps). Gate: **PASS 12/12**, first motion 1.5 s, 120 fps headed (M6, 1440x900), no console errors.
- 11:58 Owner: the parallax orchestrator session is now also the ship-fast lead (previous lead session stopped): owns Core (given to parallax-logic agents), Evidence and Story (README, PITCH, video plan). Every commit is followed by `git pull --rebase` and a push to origin/main so the Wow lane (teammate) sees it. Owner tasks: (1) strip `<site_content>`/`<case_data>` tags from site-derived strings before prompts, before 13:00; (2) Keenable Monitors 13:30–14:15 on the cut line after 1920 tuning; (3) `docs/VERDA.md` + Verda talking points in PITCH 16:00–16:45, never cut; (4) CREEM store expiry note. Build log: `docs/parallax/build-log.md`.
- 11:52 Parallax build started (orchestrator session): Screens and Wow lanes handed to the parallax build (Wow stays in the teammate's session). Build log: `docs/parallax/build-log.md`. Orchestrator added `POST /api/credits/reset` (dev) and `local-*` local-ledger customers in server/credits.ts + index.ts; contract gained the UI-logic derivation types.
- 12:15 Core slice done: Keenable Time Machine history → Verda fact extraction → flags → adverse media (FCA pages) → Verda memo → CREEM credit debit (10 → 9 tested on the CREEM test API); full `Api` incl. SSE events; CLI `npx tsx server/cli.ts verify <domain> [--save --label <label>]`. Frozen cases in `data/cases/`: v_holvi.com_202612030936 (legitimate, 3 low, no_findings, 12.8 s), v_investprotrading.com_202612030937 (escalate, young site, 8.3 s), v_cryptobrokerscapital.com_202612030937 (escalate, 16.9 s), v_interactivecrypto.com_202612030937 (escalate, 18.9 s). Cost per check ~EUR 0.05–0.16 (Verda price per token is an assumed constant in `server/clients/usage.ts`). `bash verify.sh`: PASS (typecheck + smoke 7/7). Webhook fails closed (503 without secret, 401 bad signature, re-fetches the checkout from CREEM).
- 11:50 parallax brief written: `docs/parallax/brief.md`, agents in `.claude/agents/`, orchestrator prompt `docs/parallax/orchestrator-prompt.md`. Screens and Wow lanes handed to the parallax build (Wow stays in the teammate's session; no lead workers on those lanes to stop). Fonts: Inter Tight 800–900 + Inter + JetBrains Mono (owner).
- 11:30 Wow lane SPIKE: `/wow` renders the fixture company as a tree + ring cross-section (one ring per capture, flagged rings glow) at 120 fps headed (Apple M6, 1440x900); first motion 1.8 s. Gate 10/11: the only FAIL is a console 404 for `/favicon.ico` (not Wow lane, see Requests).
- 11:15 `bash tools/smoke.sh`: **PASS, 6 of 6**. Time Machine enabled on our org: holvi.com has 100+ captures; `collapse=month` gives 23 back to 2019-06-16 (kill test passed).
- 11:05 scaffold: `npm run dev` serves the web shell (routes `/`, `/proof`, `/wow`, `/cases/:id`) and `/api/health`, `/api/cases`; `vite build` and `tsc --noEmit` pass.
- `bash tools/smoke.sh` 11:10: 5 of 6 pass. Verda chat OK; Keenable search OK; Keenable fetch+schema OK (holvi.com → structured name + description); CREEM test product + checkout URL OK; **Keenable Time Machine 403 "Feature not enabled"** on our key.

## Next
3. Wow lane (teammate): spike = one tree with rings from the fixture at 60 fps on the demo laptop, due 13:15 (M).
4. Start the parallax orchestrator in a fresh session: `Read docs/parallax/orchestrator-prompt.md and follow it.` (screens: parallax-ui, logic + evaluation: parallax-logic; wow stays in the teammate's session) (S).
5. Evidence: FCA warning list vs legitimate fintechs (M).
6. Real name (owner + team), then README at the end.

## Requests between lanes
- Lead → Wow (2026-12-04 11:45, nav rework from first-visitor feedback): plain /wow (no ?case) keeps the 3D tree but replaces the company title with a 'Search a business' box; see winther's prompt to mik. Search API ready: `GET /api/cases/search?q=<text>` → `{id, domain, companyName}[]`, at most 8, public cases (every public forest tree) plus the signed-in buyer's own checks, never another buyer's (`server/casesearch.ts`, tested in `server/accounts.test.ts` 5). Links that expect the shumbazs story now carry `?case=v_shumbazs.com_202612031019` (README, PITCH, SUBMISSION; presenter already did).
- Lead → Wow (12:58, wow check 1 on rung 3, details in `docs/parallax/wow-check-1.md`): the cold judge's sentence names our subject. Please fix before the 15:30 freeze: (1) the HUD reticle + coordinate readout overlaps the evidence card text (05) and floats top right in compare (07/08): hide it while a card/rail is open and in compare; (2) shumbazs shows no visible scars in the compare cut (08); (3) the cut disc overlaps/clips the company title (05); (4) the first frame says nothing is wrong: consider opening the cut with the scar ring visible sooner or labelling the change (e.g. "MBA education → crypto investment trading, 2026-06"); (5) gate FPS on this Windows laptop (AMD Vega 6) is 9 fps headed: the demo must run on the M6, or add a low-quality path. Core will add English glosses for non-English before/after text.
- Lead → Wow (12:10): security review flags `web/src/wow/Hud.tsx:200` `<a href={s.url}>`: a `javascript:` URL in a flag source would run on click. Please allow only http/https there (`new URL(u).protocol`), and use `rel="noopener noreferrer"`. Core will also drop non-http(s) source URLs in the pipeline. → **Wow done 12:50: only http(s) sources are links, `rel="noopener noreferrer"`.**
- Wow → Lead (11:30): **the wow visual changed from rock core to tree rings** (owner's teammate decided in the Wow session). Each company is a tree grown from its web-history age (a seven-week-old scam site is a sapling); its cross-section shows one ring per capture, flagged rings are scarred and glow by severity. Foliage colour never encodes trust (the agent gives no verdict). The export is still `CoreSample` with the contract's props; memory sentence: "the fraud check that reads a company's web history like tree rings: the ring where a furniture shop became a crypto exchange glows red, and a scam site is just a sapling". Please update the Decision and brief section 7 accordingly, or tell the Wow lane to revert. → **Lead 11:45: accepted (owner confirmed at the checkpoint); export name `CoreSample` kept; brief section 7 follows the tree.**
- Wow → Lead/Screens (11:30): add a favicon (`web/public/favicon.ico` or a `<link rel=icon>` in `web/index.html`); the 404 fails the wow gate's "no console errors" check. → **Done 11:45 (inline SVG favicon in `web/index.html`).**
- Wow → Lead (11:30): the wow gate needs Playwright, which is not in package.json (`npm i --no-save playwright@1.65.2` works meanwhile). → **Done 11:45: `playwright` 1.65.2 in devDependencies; run `npm install`.**
- Wow → Core (11:30): `bash tools/smoke.sh` "Keenable fetch+schema" returns 400 invalid_json on macOS bash 3.2 (passes on the lead's machine), worth a look.
- Wow → Core (12:25): adverse-media flag titles read "Fraud allegation (site)" and some `detail` strings say "fraud" about named real companies (server/pipeline.ts:598). Brief rule: never call a named company fraud. Wow shows "Scam-watch mention" / "misconduct" for now; please change the wording at the source so Screens and the memo match.

## Known issues
- CREEM test store expires 2026-12-10; claim at creem.io/claim before the train hack if we make the top 40. Stay in test mode.
- No frozen case shows a business-line change yet (all three warned firms are young sites): the opening sentence uses the `young_site` form until the evaluation finds a business-change case. Keenable Monitors webhook is a stub. Set `CREEM_WEBHOOK_SECRET` to enable the webhook (otherwise 503; checkout confirm works without it).
- Security (review 12:00): CREEM webhook must fail closed and re-fetch the checkout from CREEM (Core lane fixing). The API has no user auth: `customerId` comes from the request and a default demo customer is charged. Fine for the demo; a real product needs a session-bound customer.
- Keenable Time Machine `fetch` rejects `content.schema` ("not available on Time Machine yet"): extract facts from the markdown with Verda.
- Keenable SELECT has no REST-with-key path (MCP or x402 only).
