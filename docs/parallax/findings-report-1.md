# Findings report 1 (judge run 1 + critic run 1, verified by the orchestrator)

Verdicts: **confirmed** (checked in code or data), **partly right**, **rejected** (with the reason).
Lane: who fixes it. Minutes are estimates.

| # | Finding | Source | Verdict | Fix | Lane | Min |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | CREEM barely visible: only "20 checks left · €1.50" in the case header; judge scored integration 11/20 | judge §4 | **confirmed** (CREEM is named only inside the ⓘ panel; "Buy 20 checks" exists but not on the judge path) | Credits line reads "20 CREEM credits · €1.50 per check · Buy 20 for €30"; opening support line names both sponsors; proof ⓘ cost line names CREEM | UI | 20 |
| 2 | No Pricing, Terms or Privacy page for Tervas itself ("ironic") | judge §4 | **confirmed** (no route; only `docs/PRICING.md`) | `/pricing`, `/terms`, `/privacy` as plain pages from `docs/PRICING.md` + a short legal text; one quiet footer line on every screen except the wow screen | UI | 35 |
| 3 | Raw "[register]" token in the live memo | critic 1 | **confirmed** (`CaseView.tsx:30` turns only `:F\d+` into chips) | Render `[register]` as a chip "R" that opens the ⓘ at the register sources | UI | 10 |
| 4 | Captures cannot be opened: every capture links to the live site | critic 2 | **partly right**: Keenable Time Machine is an API (`as_of`), there is no public archive URL to link. The label is the real problem: it looks like a capture link but opens today's site | Label "live site today" on the link, and show the capture's own stored text (title, business description, excerpt) under its date in the ⓘ; F3 links the warning entry URL from its snippet when present | logic + UI | 30 |
| 5 | Failed row cut before the date ("Business line changed: The site described a different busines…") | critic 3 | **confirmed** | Row message date-first and short: "2024-11-03 · MBA education → domain for sale"; full text stays on expand | logic | 15 |
| 6 | Memo too long, Decision buttons below the fold at 1440×900 | critic 4 | **partly right**: the live memo is 5 sentences, 158 words (the critic counted 11); the prompt asks for 4–6. The fold is real | Cap at 110 words in the prompt; Decision row placed above the memo | logic + UI | 15 |
| 7 | Credit counter fell 20 → 19 without "Run check" | judge §6 | **rejected as a bug**: the critic ran presenter step 2 (a live check) in parallel on the same local wallet. Lesson: reset credits before each judge run (done before run 2) | — | orchestrator | 1 |
| 8 | Wow screen: "0.50, 0.50" coordinate readouts look like debug text, duplicate capture block bottom right, branches over Back, findings rail not in date order, compare trees look alike | judge §5–6 | **confirmed** (screenshots) | Wow lane: hide readouts or make them meaningful (date of the ring under the cursor), drop the duplicate block, clip the tree under the header, sort the rail by date, compare: colour the calm tree's rings grey and scale the sapling | wow (teammate) | — |
| 9 | Wow loader 4–11 s, black first frame; gate rung 3 "scene moves within 3000 ms" failed | judge, critic 7 | **confirmed** on this laptop (integrated GPU); the demo runs on the M6 | Wow lane: show the first frame (rings drawing) within 1 s, load the rest after; also preload `/wow` from the opening | wow (teammate) | — |
| 10 | At rest the tree shows no scar until the judge scrolls | critic summary | **confirmed** | Wow lane: start with a partial cut showing the scar ring, or a short auto-cut on load | wow (teammate) | — |
| 11 | Opening sentence skips the 2024 "domain for sale" step | judge §3 | **partly right**: the one-sentence rule keeps it to two states; the 2024 step is the scar the wow screen shows. Option: "…an MBA education business in 2018, a domain for sale in 2024, and since June 2026 a crypto investment trading business." | UI | 5 |
| 12 | Opening display finish: tabular numerals ("20 1 8"), tight tracking, "June / 2026" split | critic 6 | **confirmed** (`opening.css` sets tabular-nums) | Proportional numerals, tracking −0.02em, non-breaking space in dates | UI | 10 |
| 13 | Live result differs from the frozen case (Adverse media Failed vs Review) | critic 5 | **confirmed**, by design (Keenable search varies; the band stays Escalate). The repeat runs on the M6 measure it | Say it in the ⓘ: "search results vary between runs; see evidence/repeat-*.json" | logic | 5 |
| 14 | Live progress does not climb; checks wait ~10 s then flip together | critic 8 | **confirmed** | Stream a "capture N of M read" event per capture and flip each check as its step ends | logic + UI | 30 |
| 15 | Presenter step 3 shows the frozen case, not the one just run | critic | **confirmed** | Step 3 opens `/wow?case=<the id of step 2's run>` when it finished, else the frozen one | UI | 10 |
| 16 | Decision lost on reload | critic 9 | **confirmed**, local-only by the brief | Persist the decision with the run record (`data/runtime/`), audit line from the server | logic | 15 |
| 17 | Cold `/wow` without `?case` shows interactivecrypto.com | critic 10 | **confirmed** (`wow/index.tsx:41` picks the highest score) | Default to shumbazs.com, the opening's case | wow (teammate) | 2 |
| 18 | 2018 "Before" in Chinese only | critic 11 | **partly right**: `Flag.before/after` is English-first by contract; this layer text is the raw capture | Show "English (original)" for capture text too | logic | 10 |
| 19 | Proof discs have no key | critic 12 | **partly right**: the point lands from the number pair | One quiet key line in the ⓘ, not on the screen | UI | 5 |
| 20 | No buyer named, no "grows without headcount" | judge §4 | **confirmed** | Pricing page names the buyer (risk teams at PSPs, merchants-of-record, neobanks) and "minutes of analyst time per check"; pitch line already says it | UI (with #2) | — |

Not findings: viewports (critic 13) and the ban list (critic 14) pass.

**Kept, so fixes don't break them:** the opening's single sentence, the 33 / 4 pair on the proof screen, the glowing scar ring on the cut, "a person decides" everywhere.

## Status 15:50
- **Fixed (logic + UI lanes, verify.sh PASS 15:48):** 1, 2, 3, 4, 5, 6, 11, 12, 13, 14, 16, 18, 19, 20. #7 needed no change (reset credits before each run).
- **Wow lane (Mikael, M6):** 1, 2, 3, 4, 8 of `wow-fixes-1.md` committed by 15:45; 5, 6, 7 in progress; 9 added (open a live run by id).
- **Waiting on the wow lane:** #15 presenter step 3 shows the run just made: built behind `WOW_LOADS_RUN_BY_ID = false` in `web/src/app/presenter.tsx` until wow fix 9 lands.
- **Partly:** #1's proof ⓘ cost line naming CREEM was not done (the proof ⓘ has no cost line; CREEM is named on the opening, the working view and /pricing).
- **Also:** `tools/smoke.sh` step 3 passes when Keenable returns the page but its schema extraction fails (`answer_error: summary_failed`, seen twice at 15:15); the line says so. The search fallback is the only user of `structured`.
