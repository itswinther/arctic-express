# Checkpoint (2026-12-03 11:25 EET)

Product name: Tervas (tervas.app), chosen 14:05; was the placeholder "STRATA". Research: `docs/parallax/domain-research.md`. References: `docs/parallax/references/`.

## 1. Judge path (three minutes, alone)

| # | Screen | URL | The one point | Top emphasis | Real content | Way onward |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Opening | `/` | One real company, caught by its own web history: "<domain> was <business A> in <year>. Since <month year> it sells <business B>." (sentence computed from the strongest frozen case) | That sentence, display type ~8 vw | Frozen case from `data/cases/` (regulator-warned firm), capture dates | "Drill the core →" to `/wow?case=<id>` |
| 2 | Wow | `/wow` | The company as a rock core: every capture a stratum, every change a glowing seam | The core | Same case's layers and flags; clean company beside it from rung 3 | "See it on 40 firms →" to `/proof` |
| 3 | Proof | `/proof` | "<n> of 20 regulator-warned firms raised a finding; <m> of 20 legitimate fintechs did." | That one number pair | Evaluation run in `evidence/` (FCA warning list vs legitimate fintechs) | "Run a check →" to `/cases/<id>` |
| 4 | Working view | `/cases/:id` | A KYB case page where the hero moment happens: a live check drills the history while you watch | Risk band and the failing checks | Live run, or the frozen case on cold open | Back to opening |

**One click away (behind one ⓘ "About this data" panel per page, owner rule 11:18):** sources per check (capture URL and date), method, cost per check (~€0.20) vs price (€1.50), Time Machine call counts, model used, limits. Never as lines under sections.

**Sponsor asks**
| # | Ask, in their words | Where | Met by |
| --- | --- | --- | --- |
| 1 | "build with both CREEM and Keenable", judged on "are both tools central to the product?" | Hackathon brief, criteria | Working view: every check reads Keenable Time Machine; each check is paid with CREEM credits (balance and "Buy 20 checks, €30" via CREEM checkout). Opening support line names the source |
| 2 | CREEM reviews merchants for "a custom domain you own", visible Privacy Policy and Terms, clear pricing | docs.creem.io account reviews | Working view: a "Store policies" check from the newest capture (needs contract field, lead adds) |
| 3 | "would someone pay for it, does the pricing make sense?" | Criteria | Working view credits line "€1.50 per check"; margin in ⓘ; pitch |
| 4 | Agents that let founders grow "without growing headcount" (CREEM CEO) | tech.eu 2026-09-17 | Declined as a screen: pitch line (one analyst clears more merchants) |

## 2. Wow screen
- **What:** a 3D rock core sample of the company (recipe A, data world in React Three Fiber). Strata = Time Machine captures, oldest at the bottom, thickness by time span; seams = flags, glowing in the accent colour with their date. Scroll drills down the core while a date counter counts back through the captures (structure taken from the wow reference: one scroll axis, one object, a live readout, named stations).
- **Memory sentence:** "The fraud check that reads a company's web history like rock layers: you scroll down the core and the seam where it turned into a crypto broker glows."
- **20 seconds:** 0–3 s the core rises out of dark ground, layer by layer; hint "Scroll to drill · drag to turn · click a seam". Scroll: camera descends, date counter counts back (2026-11 → 2019-06), each stratum's month label slides in. A seam lights up and the right rail marks it. Click it: evidence card (date, before → after, "captured by Keenable Time Machine"). Press C: a legitimate company's core rises beside it, calm and deep, for contrast.
- **Follows:** Tekton (procedural geometry from a data file, Poly Haven textures, one finished anchor before scaling) and the Whiteout reference (scroll = depth, counter, station rail).
- **Assets:** Poly Haven rock and sediment PBR textures plus a night HDRI (CC0); procedural strata geometry from the data; sound only at rung 4 (CC0 drill rumble). Credits in `docs/parallax/credits.md`.
- **Spike:** one core from the fixture at 60 fps on the demo laptop, by **13:15** (Wow lane, teammate).
- **Rungs:** 1 finished 10-second rise and orbit on real case data, by 14:00 · 2 scroll-drill, drag, click seam → card, by 14:45 · 3 payoff: clean vs shell side by side, live drilling from agent events, by **15:30 = wow feature freeze** · 4 sound and owner satellites only if 1–3 pass · bug window 15:30–16:30.
- **Lanes:** the teammate's session owns the whole Wow lane, split into world (wrapper, strata geometry, materials, light) and interaction (data, camera, scroll, cards, 20-second path) subagents; interface = `CoreSample` props in `CONTRACT.md`.
- **Last resort (only if the spike fails at 13:15):** recipe E, a 2.5D animated borehole log (SVG) of the same data.
- **Reference:** Whiteout, An Ascent (`references/wow.png`).

## 3. Working view
- **Type:** a KYB case page (the view Persona, Middesk, Sumsub and Ballerine use): header (company, domain, status "In review", risk band), checks list with Passed / Review / Failed and a one-line message each, the analyst memo, decision buttons (Approve, Request info, Escalate to EDD, Reject: a person decides), credits.
- **Top emphasis:** the risk band and the failed checks.
- **Checks (domain words):** Site age · Business line · Company name · Address · Team page · Adverse media · Store policies.
- **Facts that shaped it:** checks list with pass/warning/fail and a one-line message ([Middesk](https://docs.middesk.com/online-presence/web-presence/review-tasks), [Persona](https://help.withpersona.com/articles/5EEk0Q3RxWAc5QyVmhJD72/)); case statuses and Approve / Reject / Request resubmission ([Ballerine](https://github.com/ballerine-io/ballerine), [Sumsub](https://docs.sumsub.com/docs/applicant-statuses)); CREEM's own outcomes Approved / Changes requested / Rejected ([CREEM](https://docs.creem.io/merchant-of-record/account-reviews/account-reviews)); today's website checks are point-in-time ("Online when the business record was ordered", Middesk); transaction laundering = a front site, then a different business ([LegitScript](https://www.legitscript.com/?p=25018)); card-scheme fines on acquirers ([LegitScript BRAM/VIRP](https://www.legitscript.com/bram-virp/)).
- **Hero moment:** type a domain → "Run check (1 credit)" → within ~10 s the first strata arrive and checks flip from pending one by one as agent events stream; balance drops by one via CREEM.

## 4. Look
References (all opened live at 1440×900, measured from the DOM):
| For | Site | Observed | Take |
| --- | --- | --- | --- |
| Opening | [Where Opportunity Takes Root](https://opportunity.waltonfamilyfoundation.org/) (SOTD) | Headline 212 px ≈ 15 % vw, line height 0.9, 4 words; 2 colours (#FFFCF8 ground, #12110E ink); ~45–50 % empty; next level 10:1 smaller | One huge sentence, tight leading, one ink colour; not the photo scatter |
| Proof | [Degrees of Consequence](https://degreesofconsequence.com/) (Nominee) | One number 170 px ≈ 12 % vw, all else 11–12 px mono; 3 colours; ~60 % empty; one object changes with the number | One number pair huge, mono labels small, one object (40 core slivers) |
| Wow | [Whiteout, An Ascent](https://whiteout.overvac.com/) (Honorable Mention, three.js) | Full-screen canvas; scroll is the only control and moves the camera while an altitude counter counts; station rail right; night navy with one warm orange accent | Scroll = drill depth, date counter, seam rail, dark ground with one warm accent |

**Palette (dark, from the wow reference):** ground `#0B0D10` · text `#ECE8E1` (16:1) · secondary `#8A8F98` (6.3:1) · accent / finding `#FF5A36` (6.3:1, seams and "Failed") · review `#E8B341` · passed `#3FB27F` (7.1:1). Each status colour has one meaning and always a text label.
**Motion:** opening: sentence first (0.7 s ease-out), then the support line, then the button; proof: number counts up once; nothing loops; `prefers-reduced-motion` respected.

## 5. Fonts (checked in the Fontsource 5.3.0 files we would ship)
| Option | Faces | Why for this domain | Checked |
| --- | --- | --- | --- |
| A | IBM Plex Sans (display 600–700, UI 400–500) + IBM Plex Mono | Reads like compliance and banking tools; tabular digits by default for dates and counts; Plex Mono is what the proof reference uses for labels; one family | Sans 100–700, tabular by default; Mono tabular; latin-ext |
| B | Inter Tight (display 800–900) + Inter (UI, `tnum` on) + JetBrains Mono | Closest to the wow reference (heavy grotesk title, JetBrains Mono counter); tight display holds at 8 vw | Inter Tight 100–900; Inter proportional, `tnum` present; JetBrains Mono tabular |
| C | Instrument Serif (display 400) + Atkinson Hyperlegible Next (UI) + Atkinson Hyperlegible Mono | Closest to the opening reference (compressed serif headline), "geological survey report" feel; Atkinson keeps 1/l/I and domains distinct | Serif only 400 (no bold display); Next `tnum` present; Mono tabular |
None of the shipped builds has a `zero` feature; domains and IDs use the mono face.

## 6. Build plan
- **Stack (pinned, installed):** vite 8.4.1, react 19.3.1, react-router-dom 7.18.7, three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, @react-three/postprocessing 3.2.2, zustand 5.1.0, motion 14.14.0, hono 4.13.23, typescript 6.0.3; plus the picked @fontsource packages 5.3.0.
- **Switch rule:** if the R3F core can't hold 50 fps at the 13:15 spike on the demo laptop → wow last resort (SVG borehole log); screens never wait on the wow lane (they cold-open from `data/cases/`).
- **Hero moment:** working view, live check on a pre-chosen domain; first stratum within ~10 s.
- **Presenter mode:** key `N` advances, `Esc` leaves: opening sentence → hero moment live → wow handed over → proof number.
- **Time plan:** brief 12:15 · screens build 12:15–15:00 · numbers freeze 15:00 · judge + critic 15:15–15:45 · you look 15:45 · polish 15:45–16:45 (wow first) · record video 16:45–17:30 · submit 17:30 · deadline 18:00.
- **Cut line (first to go):** phone viewport → owner satellites on the wow → live drilling on the working view's mini core → the "Store policies" check. Never: opening, proof, wow, polish.

## 7. Sponsor questions (open)
- CREEM: does your merchant review look at site history today? If yes, the opening uses their words for it.
- Keenable: what would full marks on Keenable integration look like? If "show Time Machine", it stays the opening's support line.

## Chosen (11:35, owner)
- **Fonts:** B, Inter Tight + Inter (+ JetBrains Mono for domains, dates and IDs). Owner: "make the headlines bold and thick and look premium" → display in Inter Tight 800–900, tight tracking.
- **Approved:** screens, look and references, build plan.
- **Wow changed by the owner:** "the wow screen is being changed cause my teammate owns it, we are changing it to a tree with rings." Each capture is a growth ring (oldest at the centre), each flag a glowing scar in its ring. New wow reference pulled for trees and rings. The rock core sample is retired; the wow lane belongs to the teammate's session.
- **Freeze times:** numbers, scoring and the idea freeze at 15:00; wow feature freeze 15:30; polish only after.
- **Sponsor answers:** not yet; kept as open questions.
- **Build run:** "I stay and look": UNATTENDED = no.

## Revision 2026-12-04 08:50 EET: train round, 24 h extension (owner)
Owner, in their words: "now we will unfreeze the code … have 24 hours to keep building on the same product … assume we can make it 3x better"; "before picking lets think of all the possible ways to make it better"; Mikael "should be in charge of what takes the most compute as he has M6"; criteria assumed the same; the app already runs on a Verda instance.

Inputs this revision used (all run 2026-12-04 morning): cold judge run 3 and informed critic run 3 on live https://tervas.app (screens kept outside the repo); research on KYB buyers, on sponsor features we don't use, on 3D references, and on the other teams' entries. Sections it will change once the owner picks: 3 (judge path: case queue, watchlist), 7 (wow: scars at rest, compare, live growth, forest/roots), 8 (contract: declared-vs-observed input, new signals), 9 (lanes: Mikael = compute-heavy).

### What the cold judge and the critic saw on the live site (fix first)
- Live build is stale: `dist/index.html` 17:35, before 6dc0380 (header fix), so the case page is 1509 px wide at 1440.
- example.com came back Review with a scam-watch mention and "no Terms, Privacy Policy"; memo prints raw `not_applicable` / `no_findings`.
- Company name / Address read "Passed" while the memo says those checks were not completed.
- The same finding shows two dates (list 2026-11-30, panel "2026-11-23, Ring 007"); ruler labels overlap and stop at 2025.
- Wow: "C Compare" chip is not clickable; no scar visible at rest; stray "2018-06-22" labels; cold load ~11.7 s on this laptop.
- Public state leaks: holvi.com shows an old Approve + "Watching since" to every visitor; one shared credit counter (98) moves with every visitor; "recorded" shown when not saved.
- 2018 "Before" text still untranslated Chinese; captures cannot be opened.
- Proof never answers "circular": 17/33 vs 2/30 without the regulator page and the young-control 4/20 live only in evidence/README.md.

### Facts that change the plan
- Event (Luma): the 40 teams "build on the train north, then pitch that evening" (Dec 4) at Kaamos Lodge; a cached snippet says Saturday. **Pitch time unconfirmed.** No criteria published.
- Verda has its own €10,000 pool for the top 3 builds using Verda. Most teams use Verda inference only.
- Nearest rivals: Elfred, LiveVerify, Truesale (Time Machine claim-vs-history checks). No other public entry does merchant KYB.
- Mastercard: since 2026-07-24 acquirers must start investigating within 72 h when a merchant-monitoring provider flags a merchant (solidgate.com/blog/mastercard-scam-merchant-monitoring, truebiz.io/blog/mastercard-mmsp).
- CREEM publishes its own account-review checklist and prohibited/restricted product lists (docs.creem.io/merchant-of-record/account-reviews/account-reviews.md); CREEM Agentic Marketplace lets agents buy credit packs straight into the CREEM credit account (docs.creem.io/features/agentic-marketplace.md, invite only).
- ~65,000 expired domains are re-registered per day, 76 % live within 7 days (Infoblox via thehackernews.com, 2026-08): the shumbazs.com pattern.
- Shared analytics / ad / payment IDs map scam-site networks (arxiv.org/pdf/2109.01527; NDSS 2025 ScamMagnifier).
- Wow references: RepoVerse (repoverse.online, a repo as an R3F city, change markers visible at rest), Window to Mars (live line + stat tiles), Procedural Instanced Forest (three.js forum), SPUN mycelium map. No tree-ring site among 2025–2026 winners.

### Idea list (proposed, not chosen): see the chat of 2026-12-04 and the Chosen block below once the owner picks
