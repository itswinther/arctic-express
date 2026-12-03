# Brief: STRATA (working name, placeholder)

Written 2026-12-03 by parallax-domain · Research: docs/parallax/domain-research.md · Checkpoint: docs/parallax/checkpoint.md

**When this brief disagrees** with itself, the more specific part wins. With the data, the data wins. The orchestrator logs either case in `docs/parallax/build-log.md`.

## 1. Summary
- Event: Arctic Express Ground Hack, 2026-12-03, Espoo · Main track: build with both CREEM (payments, merchant of record) and Keenable (web search for agents); we also run on Verda (Inference API) for the Verda bounty.
- Idea: a business-verification (KYB) agent that reads a company's **web history** with Keenable Time Machine, flags what shell companies can't hide (young site, business-line change, name or address change, team page removed, adverse media, missing store policies), writes a dated, sourced analyst memo with Verda, and charges per check in CREEM credits. A person decides; the agent never approves or rejects.
- Deadline: 2026-12-03 18:00 EET · Hand-in: 2-min YouTube video, public GitHub repo, short description, by 18:00; live pitch 18:15 (1:30 pitch and demo + 1:30 Q&A), finals 20:00 (2:30).
- Judging criteria: Technical execution (20) · CREEM + Keenable integration, "are both tools central to the product?" (20) · Business logic, "would someone pay for it, does the pricing make sense?" (20) · Creativity (20) · Demo, "does it run?" (20).
- Feedback so far: none from sponsors yet. Owner rules: "the UI is very clean; all the info like *how we know* goes under a tab"; "make the wow factor high"; headlines "bold and thick and look premium".
- Existing UI: scaffold shell only (routes `/`, `/proof`, `/wow`, `/cases/:id`); the Wow lane's tree spike at `/wow` is kept and owned by the teammate's session.

## 2. Audience and viewports
- **The judge:** CREEM and Keenable people (founders or devrel; names unknown), live in a room of 8 teams, about 3 minutes each, presenter driving from the laptop; finals on a stage projector.
- **The user the screens are about:** a KYB / merchant-onboarding analyst at a payment provider, merchant of record, neobank or marketplace. They decide whether a business is onboarded, sent back for information, or escalated. Their words: case, check, In review, Approve, Request info (RFI), Escalate to EDD, Reject, adverse media, UBO, MCC.
- **Viewports:**
  | Viewport (width × height) | Who sees it | What changes |
  | --- | --- | --- |
  | 1440 × 900 | Demo laptop, judging room, video | Reference layout |
  | 1920 × 1080 | Stage projector at the finals | Same layout, type scales with `vw` clamps |

## 3. Sponsor asks and domain facts
| # | Ask, in their words | Where they said it | Met by (screen) |
| --- | --- | --- | --- |
| 1 | Build with "both CREEM and Keenable"; judged on "are both tools central to the product?" | Hackathon brief, criteria | Working view: every check reads Keenable Time Machine captures; each check costs 1 CREEM credit (balance + "Buy 20 checks · €30" CREEM checkout). Opening support line names Time Machine |
| 2 | CREEM's merchant review asks for "a custom domain you own", visible Privacy Policy and Terms, clear pricing | docs.creem.io, account reviews | Working view: "Store policies" check from the newest capture |
| 3 | "would someone pay for it, does the pricing make sense?" | Criteria | Working view credits line "€1.50 per check"; cost vs price in its ⓘ panel |
| 4 | Agents that let founders grow "without growing headcount" | CREEM CEO, tech.eu 2026-09-17 | Declined as a screen: a pitch line (one analyst clears more merchants) |

- **Facts that shape the screens:** today's website checks are point-in-time, "Website was Online when the business record was ordered" ([Middesk](https://docs.middesk.com/online-presence/web-presence/review-tasks)); case pages show a checks list with pass / warning / fail and a one-line message ([Middesk](https://docs.middesk.com/online-presence/web-presence/review-tasks), [Persona](https://help.withpersona.com/articles/5EEk0Q3RxWAc5QyVmhJD72/)); decisions are Approve / Reject / Request resubmission by a reviewer ([Ballerine](https://github.com/ballerine-io/ballerine), [Sumsub](https://docs.sumsub.com/docs/applicant-statuses)); CREEM's own outcomes are Approved / Changes requested / Rejected ([CREEM](https://docs.creem.io/merchant-of-record/account-reviews/account-reviews)); transaction laundering = a front site, then a different business ([LegitScript](https://www.legitscript.com/?p=25018)); card schemes fine acquirers for bad merchants ([LegitScript](https://www.legitscript.com/bram-virp/)).
- **Assumptions:** analysts work a queue of many cases a day (if wrong: no change, the case page is the unit); Time Machine coverage is thin for very young sites, which is itself the "young site" finding.
- **Where this beats today's tools:** history instead of a point-in-time check (Middesk's wording above); site age and business-line change as first-class checks; every finding dated and sourced to a capture.

## 4. Judge path: presentation screens
| # | Screen | URL | The one point | Top emphasis | Real content shown | Way onward |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Opening | `/` | One real company caught by its own history, as one sentence derived from the opening case: "<domain> was <business A> in <year>. Since <month year> it <business B>." (derived: oldest vs newest `businessDescription` of the case's `business_change` flag; if no such flag, "<domain> appeared on the web <n> weeks before <event>" from `young_site`) | That sentence, Inter Tight 900, about 7.5 vw | Opening case = the `data/cases/*.json` with `label: 'regulator_warning'` and the highest-severity `business_change` or `young_site` flag; one support line: "Read from <n> captures of its website by Keenable Time Machine." | "See its history →" `/wow?case=<id>` |
| 2 | Wow | `/wow` | the memory sentence in section 7 | The tree | Same case; a legitimate case beside it at rung 3 | "Proof on 40 firms →" `/proof` |
| 3 | Proof | `/proof` | "<a> of <n> regulator-warned firms raised a finding. <b> of <n> legitimate fintechs did." | The pair <a> / <b>, Inter Tight 900 | `evidence/eval-*.json` (see section 8); one row of small ring discs per firm, warned vs legitimate | "Run a check →" `/cases/<opening case id>` |
| 4 | Working view (section 5) | `/cases/:id` | Where the hero moment happens | Risk band + failed checks | Opening case on cold open; live run in the demo | "Back to start" `/` |

- **One click away, not on these screens:** one ⓘ "About this data" panel per page (owner rule; library: general / one menu per page) holding sources (capture URL + date per finding), method, model, call counts and cost vs price. Entry point carries one number: "<n> captures". Never as lines under sections.
- **Cold open:** every screen opens from its own URL showing its point from `data/cases/` and `evidence/`, with no live call and no empty state.

## 5. Working view
- **Purpose:** an analyst reviews one business and decides. · **View type:** KYB case page · **URL:** `/cases/:id`, and `/cases/new` for a live run.
- **Top emphasis:** the risk band (No findings / Review / Escalate) and the checks marked Failed.
- **Data fields:**
  | UI label | Source | Format | Example (record) |
  | --- | --- | --- | --- |
  | Company | `Verification.companyName` | Inter 600 | from the opening case |
  | Domain | `Verification.domain` | JetBrains Mono | from the opening case |
  | Status | derived: `running` → "Checking…", `done` → "In review" | text label | |
  | Risk band | `Verification.riskBand` → No findings / Review / Escalate | text + status colour | |
  | First seen | `Verification.firstSeenAt` | `YYYY-MM-DD`, mono | |
  | Captures read | `layers.length` + `historySource` | "23 captures" | |
  | Checks: Site age · Business line · Company name · Address · Team page · Adverse media · Store policies | derived from `flags[].kind` (young_site/no_history, business_change, name_change, address_change, team_removed, adverse_media, policies_missing); none of that kind → Passed; severity high → Failed, medium/low → Review | Passed / Review / Failed + one line (`flag.title`: `flag.detail`) | |
  | Memo | `Verification.memo` | Inter 400, 4–6 sentences | |
  | Credits | `GET /api/credits` `balance` | "19 checks left · €1.50 per check" | |
  | Decision | local state only | Approve · Request info · Escalate to EDD · Reject | |
- **When a row doesn't fit:** the check message truncates with an ellipsis at one line; full text in the check's expand.
- **States the demo can reach:** cold open (frozen case) · running (checks Pending, rings/captures counting in, from SSE `AgentEvent`) · done · error ("Keenable did not answer: retry", keeps partial results) · out of credits (button becomes "Buy 20 checks · €30" → CREEM checkout → `/credits/return` → balance updates).
- **Interactions:** "New check" field + "Run check (1 credit)"; click a check → expands its evidence (before → after, capture date) with the source link inside the ⓘ panel; decision buttons record a decision with timestamp in the case's audit line.

## 6. Look
- **References:**
  | For | Site and link | Screenshot | What was observed | What this build takes |
  | --- | --- | --- | --- | --- |
  | Opening | [Where Opportunity Takes Root](https://opportunity.waltonfamilyfoundation.org/) | `docs/parallax/references/opening.png` | Headline 212 px ≈ 15 % vw, line height 0.9; 2 colours; ~45–50 % empty; next level ~10:1 smaller | One huge sentence, tight leading, one ink colour, nothing else at top emphasis |
  | Proof | [Degrees of Consequence](https://degreesofconsequence.com/) | `docs/parallax/references/proof.png` | One number 170 px ≈ 12 % vw, all else 11–12 px mono; 3 colours; ~60 % empty; one object changes with the number | One number pair huge, mono labels small, one object (the row of ring discs) |
  | Wow | [Nature beyond technology](https://nature-beyond.tech/) (Awwwards Honorable Mention; no tree SOTD found) | `docs/parallax/references/wow.png` | Full-screen WebGL oak on a low-poly wireframe ground, roots drawn below; HUD over it (degree ellipse, geodesic grid, drifting dust, crosshair with live coordinates, "00/07" chapter counter, a live readout); headline 64 px ≈ 4.4 % vw; 2 colours (near-black, white); ~70 % empty; scroll starts a "SCANNING" chapter. Tree is a bought model; the craft is the HUD and atmosphere. Runner-up concept: Subaru Zero Landfill (tree rings as a timeline, 2D) | Scientific-instrument HUD over the tree (ring counter, capture date readout, chapter counter), wireframe ground, dust; near-black and white with our one warm accent on scars |
- **Fonts (picked by the owner at the checkpoint):** display: Inter Tight 800 and 900, tracking −0.03 em, line height 0.95, "bold, thick, premium" (`@fontsource/inter-tight` 5.3.0, OFL) · UI: Inter 400/500/600, proportional digits by default, turn on `tnum` for every number, date and count (`@fontsource/inter` 5.3.0, OFL) · Mono: JetBrains Mono 400/500 for domains, dates, IDs and the ⓘ panel's sources, tabular by default (`@fontsource/jetbrains-mono` 5.3.0, OFL) · fallback `system-ui, "Segoe UI", sans-serif` / `ui-monospace, monospace`. No `zero` feature in these builds; IDs stay in the mono face.
- **Palette:**
  | Token | Hex | Meaning | Contrast on ground |
  | --- | --- | --- | --- |
  | `--ground` | `#0B0D10` | page ground | — |
  | `--text` | `#ECE8E1` | text | 16:1 |
  | `--muted` | `#8A8F98` | secondary text | 6.3:1 |
  | `--accent` | `#FF5A36` | a finding: scars, Failed, the one CTA | 6.3:1 |
  | `--review` | `#E8B341` | Review | 10:1 |
  | `--passed` | `#3FB27F` | Passed | 7.1:1 |
  Status colours always come with their word. On the tree, colour never means "trusted" (the agent gives no verdict).
- **Type scale and spacing:** display `clamp(64px, 7.5vw, 148px)` · heading 32/36 · body 16/24 · small 13/18 · spacing step 8 px; margins 64 px at 1440.
- **Motion:** opening: sentence 0.7 s ease-out, support line +0.3 s, button +0.5 s; proof: the pair counts up once (1.2 s), discs fade in by row; working view: checks flip Pending → result as events arrive (0.3 s); nothing loops; `prefers-reduced-motion` cuts movement.
- **Brand mark:** none yet (name is a placeholder); use the text "STRATA" only in `web/src/app/brand.ts` so the rename is one line.
- **Never:** everything in `docs/parallax/ban-list.md`, plus: source / fetched-at / method lines under sections (owner 11:18, library: general); colour on the tree meaning trust or verdict; the words "AI-powered" or a verdict like "fraud" for a named real company (say "regulator warning" with the regulator's page as source).

## 7. Demo script and wow screen
- **Hero moment:** live check on the working view, starting from `/cases/new`, domain pre-chosen from `evidence/` with a fast run (< 30 s).
  | Time | Presenter does or says | On screen |
  | --- | --- | --- |
  | 0:00 | "A merchant applies. Its site looks clean today." types the domain, Run check | Balance 10 → 9, status "Checking…" |
  | 0:05 | "The agent reads every capture Keenable Time Machine holds." | Capture count climbs, checks flip one by one |
  | 0:20 | "Here: the business line changed in <month year>." | Business line → Failed, risk band Escalate, memo appears |
- **Presenter mode:** `N` advances, `Esc` leaves (wow controls don't use them).
  | Step | Screen and state | Line to say |
  | --- | --- | --- |
  | 1 | Opening, sentence on screen | "This company's website looks fine today. Its history doesn't." |
  | 2 | Working view, live check running | "Every check is paid in CREEM credits and reads Keenable Time Machine." |
  | 3 | Wow, the same company's tree | "Each ring is a capture. The glowing scar is where it changed business." |
  | 4 | Proof, the number pair | "<a> of <n> regulator-warned firms raised a finding; <b> of <n> legitimate ones did." |
- **Wow screen** (owned by the teammate's session; this is the spec it follows):
  - **What it is:** each company is a 3D tree grown from its web-history age (a site first seen seven weeks ago is a sapling; a 20-year-old business is a broad trunk). Its cross-section shows one growth ring per Time Machine capture, oldest at the centre; a ring with a finding carries a glowing scar coloured by severity. Foliage and bark never encode trust.
  - **Memory sentence:** "The fraud check that reads a company's web history like tree rings: the ring where a furniture shop became a crypto exchange glows red, and a scam site is just a sapling."
  - **The 20 seconds:** 0–3 s the tree grows out of dark ground while the capture count counts up; hint "Scroll to cut · drag to turn · click a scar". Scroll: the camera moves into the cross-section and a date readout counts outward ring by ring (oldest → newest). A scar lights and a rail on the right lists the findings by date. Click a scar: evidence card (date, before → after, "captured by Keenable Time Machine"), source inside its ⓘ. Press `C`: a legitimate company's tree grows beside it, broad and calm.
  - **Project data it uses:** `Verification.layers` (rings), `flags` (scars), `firstSeenAt` (size), via `GET /api/cases/:id`; `liveEvents` for live growth at rung 3.
  - **Recipe:** A, data world in React Three Fiber; follows Tekton (procedural geometry from a data file, CC0 textures, one finished anchor before scaling) and the wow reference.
  - **Assets:** Poly Haven bark and wood PBR textures + a night HDRI (CC0); procedural rings from the data; CC0 sound only at rung 4. Every asset in `docs/parallax/credits.md`.
  - **Spike:** passed 11:30 (one tree from the fixture, 120 fps, gate 10/11, the favicon fix has landed).
  - **Rungs:**
    | Rung | What a judge sees | Done when | Due |
    | --- | --- | --- | --- |
    | 1 | Finished 10-second growth and orbit on a real case from `data/cases/` | Gate passes; memory sentence fits | 14:00 |
    | 2 | Scroll into the cross-section, drag, click a scar → card; `docs/parallax/wow-steps.json` | Gate passes with steps | 14:45 |
    | 3 | Clean vs shell side by side (`C`); live growth from `liveEvents` | Gate passes; screenshots show real domains and dates | 15:30 |
    | 4 | Sound, finer detail | Gate passes; 1–3 not worse | only if time |
  - **Lanes and budget:** the teammate's session (about a third of the build's agent effort), world (wrapper, tree geometry, bark, rings, light) and interaction (data, camera, scroll, cards, 20-second path) as its own subagents; interface `CoreSample` props in `CONTRACT.md`.
  - **Milestones:** spike done 11:30 · rung 1 + wow check 1 14:00 · wow feature freeze + wow check 2 15:30 · bug window 15:30–16:30.
  - **Last resort:** none needed (spike passed); the build ships the highest finished rung.
  - **Way back:** "Proof on 40 firms →" and a small "Back" (`data-wow-back`).
- **Reset:** reload `/?present` ; credits reset with `POST /api/credits/reset` in dev only (Core lane).

## 8. Stack and contract
| Package | Exact version | From | Why |
| --- | --- | --- | --- |
| vite / @vitejs/plugin-react | 8.4.1 / 6.3.1 | scaffold | dev server, build |
| react / react-dom / react-router-dom | 19.3.1 / 19.3.1 / 7.18.7 | scaffold | UI, routes |
| three / @react-three/fiber / drei / postprocessing | 0.187.0 / 9.8.2 / 10.7.9 / 3.2.2 | scaffold | wow screen |
| zustand / motion | 5.1.0 / 14.14.0 | scaffold | state, screen motion |
| hono / @hono/node-server / tsx | 4.13.23 / 2.1.11 / 4.23.15 | scaffold | API |
| @fontsource/inter-tight, inter, jetbrains-mono | 5.3.0 | added | fonts picked by the owner |
| playwright | 1.65.2 | added | wow gate, page checks |
- Versions checked: 2026-12-03 · Run: `npm run dev` → http://localhost:5173 (API :8787 under `/api`).
- **Stack fallback and switch rule:** screens are plain React + CSS + motion; if a screen's animation library blocks for > 20 min, drop it to CSS transitions. The wow lane's fallback is in section 7.
- **Contract file:** `shared/contract.ts` (types `Verification`, `Layer`, `Flag`, `AgentEvent`, `CreditBalance`, `Api`; constants `CREDITS_PER_VERIFICATION`, `CREDIT_PACK`). Lanes and folders: `CONTRACT.md`.
- **Mock data plan:** no mock data on screens. Frozen real runs in `data/cases/*.json` (Core lane: holvi.com legitimate + 2 FCA-warning-list firms, more as the evaluation runs); evaluation results in `evidence/eval-<time>.json` with per-firm `{domain, label, flags, riskBand}` (parallax-logic). Until the evaluation exists, the proof screen shows the cases that exist with their count, never invented numbers.
- **Agent rules:** the agent reads public web history only, about businesses; it never approves or rejects, only raises dated, sourced findings; it identifies itself in the memo ("Automated check, <model>, <date>"); every run records its captures, calls, cost and model in the case file; a credit is debited once per run (idempotent on the run id).

## 9. Work split, time plan and cut line
- **parallax-ui** (owns `web/src/app/**`, `web/src/screens/**`, `web/src/styles/**`, `web/public/**` except `web/public/wow/`, `web/index.html`, and takes `web/src/main.tsx` from the lead; app shell, routing, presenter mode): 1 opening, 2 proof, 3 working view, 4 presenter mode, 5 the ⓘ panel component.
- **Wow lane** (teammate's session; owns `web/src/wow/**`, `web/public/wow/**`, `docs/parallax/wow-steps.json`): rungs in section 7. Not run by this orchestrator; it integrates the `CoreSample` export and the `/wow` route.
- **Wow interface:** `CoreSample` props in `CONTRACT.md` · **Shared, append-only:** `docs/parallax/credits.md`.
- **parallax-logic** (owns `web/src/lib/**`, `evidence/**`, `data/labelled/**`): 1 typed API client + SSE hook for `AgentEvent`; 2 derivations (opening sentence, check rows from flags, proof aggregates); 3 the evaluation: `data/labelled/firms.json` (20 FCA warning-list firms with websites, 20 legitimate EU/UK fintechs, each with its source URL), `evidence/run-eval.ts` calling `POST /api/verify` with concurrency 3, resumable, one row per finished firm, writing `evidence/eval-<time>.json`.
- **Core lane** (lead's worker; owns `server/**`, `data/cases/**`): the pipeline, API, credits; frozen cases.
- **Time plan:**
  | Phase | From | To |
  | --- | --- | --- |
  | Setup and contract | 12:00 | 12:15 |
  | Build (all builders) | 12:15 | 15:00 |
  | Wow rung 1 finished, wow check 1 | | 14:00 |
  | Numbers freeze (idea, scoring, evaluation) | | 15:00 |
  | Wow feature freeze, wow check 2 | | 15:30 |
  | Wow bug window | 15:30 | 16:30 |
  | Integration and style checks | 15:00 | 15:20 |
  | Judge and critic run, then fixes | 15:20 | 15:50 |
  | The owner looks at it | 15:50 | 16:00 |
  | Polish pass on the judge path, wow screen first | 16:00 | 16:45 |
  | Record the video and hand in | 16:45 | 17:30 |
- **Cut line (first to go):** 1920 viewport tuning → evaluation size (40 → 20 firms) → the decision audit line → live growth on the working view → "Store policies" check. Never: opening, proof, wow, polish.

## 10. Acceptance criteria
- [ ] **Opening.** The opening screen shows what section 4 names, in the sponsor's words, and passes the thumbnail and five-second checks in the style guide.
- [ ] **One point.** The opening and proof screens each have one element at top emphasis and pass the count and empty-space checks.
- [ ] **Wow starts.** The wow screen shows motion within 3 seconds on the demo laptop, and its 20-second path in section 7 works with a mouse and with touch.
- [ ] **Wow is finished.** `docs/parallax/wow-gate.mjs` passes on the shipped rung at the demo viewport, and its screenshots show no placeholder or rough edge.
- [ ] **Wow is remembered.** The cold judge's one-sentence description of the wow screen names the project's subject.
- [ ] **Presenter mode.** One key walks every step in section 7, from a fresh load, with no step showing an empty or loading state.
- [ ] **Sponsor asks.** Every ask in section 3 that isn't declined can be pointed at on a screen.
- [ ] **Cold open.** Every screen opens from its URL showing its point.
- [ ] **Viewports.** At every viewport in section 2 nothing is cut off, overlapped or wider than the window.
- [ ] **Clean.** No screen has source, method or fetched-at lines outside its single ⓘ panel.
- [ ] **CREEM is real.** "Buy 10 checks" opens a real CREEM test checkout, and after paying with 4111 1111 1111 1111 the balance rises by 20.
- [ ] **Keenable is real.** A live check on a new domain shows a capture count read from Time Machine in that run.

## 11. Judge and critic brief
- **The judge** (`parallax-judge`): a CREEM or Keenable founder who has seen 40 agent demos today, most of them chat boxes and pricing tables. Remembers an entry that uses their product in a way they hadn't thought of and shows a real company. Put off by a chat UI, invented numbers, a "fraud" verdict on a named company, and clutter.
- **The professional** (`parallax-critic` on the working view): Aino, a merchant-risk analyst at a Nordic payment provider, clears 30 onboarding cases a day. Rejects a tool that gives a verdict without dated sources, hides which capture a finding came from, or makes her click through decoration.
- **Scenario:** opening → wow for 20 seconds → proof → working view as Aino (run a live check, open a failed check's evidence, record a decision) → every screen again at 1920 × 1080.

## 12. Open questions
- CREEM: does your merchant review look at a site's history today? If yes, the opening's support line uses their words.
- Keenable: what would full marks on Keenable integration look like? If "show Time Machine", the capture count stays on the opening.
- Decided for now: the proof screen uses the FCA warning list as the "known bad" set and calls it "regulator-warned", never "fraud".
