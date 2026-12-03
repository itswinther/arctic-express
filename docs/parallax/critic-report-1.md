# Critic run 1: Tervas (judge path, Aino working view, ban list)

Environment: Chrome via Playwright, 1440x900 and 1920x1080. Screens are in `C:/Users/casim/Projects/arctic-express/docs/parallax/critic-screens/` (prefix `run1-`). Scripts and JSON are in `C:/Users/casim/AppData/Local/Temp/critic-1/`. I spent one live credit through presenter step 2, which also served as the hero moment. The balance went 20 to 19. I made no second live run. A "bad domain" input is rejected before any debit.

## Summary

**Presentation screens: stated point against what lands**
- **Opening `/`: lands.** The sentence "shumbazs.com was an MBA education business in 2018. Since June 2026 it has been a crypto investment trading business." is the only element at top emphasis in the quarter-size thumbnail (`run1-pass1-opening-thumb.png`).
  - page-checks: 5 elements, 62 % ground, type 90/20/17/15/13 px, and the step to the next level is 4.5:1.
  - Contrast and targets pass. No cut text and no overlaps.
  - 1920: 58 % ground, 120 px headline.
  - The headline is 6.3 vw, not the brief's about 7.5 vw. Still strong.
- **Proof `/proof`: lands.** "33 of 33 regulator-warned firms were escalated" beside "4 of 30 legitimate fintechs were escalated" (`run1-pass1-proof-1440.png`).
  - The pair is the top emphasis and the ring discs are the one object.
  - 85 % ground. Type is 173 px for the number, then 17/15/13.
  - The "71 elements" count is the ring discs; read as one object it is fine.
  - The brief's point is "raised a finding". The build says "escalated", which is stricter and honest.
- **Wow `/wow`: lands once loaded.** See the wow section below.
- **Working view `/cases/:id`:** the risk band "Escalate" is the top emphasis and the Failed rows are legible. See the findings below.

**Reference comparison**
- **Opening against Walton:** same class on type scale, tight leading and one ink colour. It lacks the reference's 212 px, 15 vw headline. It also lacks texture and imagery, which is acceptable. Its finish flaw is the display-numeral spacing (finding 6).
- **Proof against Degrees of Consequence:** same class on structure (one huge number, small mono captions, one object). It lacks the reference's atmosphere (grain, a layer that changes with the number). The discs are static. That is less alive, but clean.
- **Wow against nature-beyond.tech:** same class. It has a HUD (crosshair with live coordinates, "01 / 03 Growth" counter, readouts), wireframe ground, dust and a loader of concentric rings. It lacks the reference's real foliage, since the tree is a bare wireframe. It also lacks the reference's chapter pacing. The orange scar ring on the cut cross-section (`run1-pass1-wow-scroll-1440.png`) is the strongest image in the build.

**Wow screen against section 7**
- **Rung:** rung 3 is the latest gate (`docs/parallax/wow-gate/rung-3/gate.json`). Its result is FAIL.
  - "scene moves within 3000 ms" failed (null).
  - "frame rate >= 33" failed (9 fps on this integrated GPU). You told me not to report the frame rate, so this is the gate's record only.
  - Everything else passed: loader designed, no default materials, hint present, back present, 33 steps, no console errors.
- **Start time on this machine:** the loader ("Reading the web history" over concentric rings) was still fully opaque at 5.5 s, fading at 8 s, and the tree was visible by 12 s (`run1-pass1-wow-seq12-1440.png`). The first 1 s frame is plain black. On a 120 fps laptop this should be fast, but a loader that long on any weaker GPU misses the 3-second start criterion.
- **20-second path:**
  - It runs with the data section 7 names: 8 rings, 6 findings, the findings rail with dates and High/Medium tags, and the compare tree (holvi.com, 12 rings, "nothing above low") on `C`.
  - Hint, `data-wow-back` ("Back") and "See the proof" are present.
  - There are no console errors.
- **Would a judge's sentence match the memory sentence?** Probably yes: "a tree whose rings are website captures, with the business-change ring glowing orange".
- **Gap:** the at-rest tree (`wow-seq12`) shows no scar until the user scrolls. The "glowing scar" moment depends on the judge scrolling.

**Presenter mode (`/?present`, `N`)**
- Step 1 shows the opening sentence.
- Step 2 goes to `/cases/new` with autoRun. The balance debited within 2 s, the status read "Checking…", and the checks were Pending until about 10 s. Escalate was on screen by 20 s at the latest.
- Step 3 goes to `/wow?case=<frozen shumbazs id>`.
- Step 4 goes to `/proof`.
- No console errors, no empty state. The line to say appears only with `L` toggled.
- Two caveats:
  - Step 3 shows the frozen case (`...1019`), not the case just run in step 2 (`...1237`).
  - Step 3 shows the loader for up to about 10 s on this GPU.

**Sponsor asks not met:** none missing.
- Ask 1: Time Machine is named on the opening support line, and the credits line is on the working view.
- Ask 2: the "Store policies" check is present.
- Ask 3: "€1.50 per check" is present, and cost against price (€0.06 / €1.50 / 96 %) is in the ⓘ panel.
- I did not exercise the "Buy 20 checks" checkout (CREEM), since no live payment run was requested.

## Ranked findings

1. **Working view, live-run memo shows a raw citation token.**
   - **Observed:** in the live case `v_shumbazs.com_202612031237`, the memo reads "The agent's own register lookup on 2026-12-03 [register] returned status warning…". The literal text "[register]" is shown, while F-markers elsewhere render as chips.
   - **Why it matters:** the register line is new, and a judge or Aino reads it as a glitch in the paragraph that carries the decision.
   - **Evidence:** `run1-pass2-pres2-t20-1440.png`, `run1-pass2-live-cold-1440.png`.

2. **Working view, a capture is not a link Aino can open.**
   - **Observed:** every capture in the ⓘ "Sources per finding" and "Captures read" list links only to `http://shumbazs.com`, the live site, with the capture date beside it. The layer `url` field is the bare domain for all 8 layers in `data/cases/v_shumbazs.com_202612031019.json`.
   - The F3 FCA finding links to `https://fca.org.uk/news-warnings-glossary`, not the warning entry. The entry's URL appears only inside the quoted snippet.
   - **Why it matters:** Aino rejects any finding without a dated, sourced capture. She can see the date but cannot open the 2018 or 2024 page that produced "before".
   - **Evidence:** `run1-pass2-02-about-1440.png`.

3. **Working view, the value the decision turns on is truncated in the row.**
   - **Observed:** the Failed row for Business line reads "Business line changed: The site described a different busines…". The change date (2024-11-03) and the before/after only appear after expanding.
   - The Adverse media and Store policies rows are cut the same way. page-checks lists 3 cut-text leads at 1440 and 1920; each has a title attribute, so these are by design.
   - **Why it matters:** with 30 cases a day, Aino must click each Failed row to see its date. A date-first message would be readable at row width.
   - **Evidence:** `run1-pass1-case-1440.png`. Expanded state: `run1-pass2-01-expand-1440.png`.

4. **Working view, memo length.**
   - **Observed:** the memo is about 11 sentences, around 180 to 250 words, with six F-markers. The brief says 4 to 6 sentences.
   - **Why it matters:** the Decision buttons fall below the fold at 1440x900 on the live case. Aino scrolls past a paragraph to decide.
   - **Evidence:** `run1-pass2-pres2-t20-1440.png`.

5. **Working view, the live result differs from the frozen case for the same domain.**
   - **Observed:** the frozen run has Adverse media Failed (FCA warning list entry). The live run has Adverse media Review ("Scam-watch mention") and shows the FCA warning only as the "Register · FCA: on the warning list" line, with the register finding in prose.
   - The band is still Escalate through the business-line change.
   - **Why it matters:** if a judge compares the two, Failed becomes Review for the same firm. This is Keenable result variance, not an error.
   - **Evidence:** `run1-pass1-case-1440.png` against `run1-pass2-live-cold-1440.png`.

6. **Opening, display finish.**
   - **Observed:** at about -0.03 em tracking, the words nearly touch (1920 shot: "wasan", "itshas"), and "2018" and "2026" render with uneven gaps ("20 1 8") because `.opening-sentence` sets tabular-nums.
   - "Since June / 2026" splits the date across a line break.
   - **Why it matters:** judges read finish as skill, and the date is the key fact.
   - **Evidence:** `run1-pass1-opening-1920.png`; `web/src/styles/opening.css`, where tabular-nums is set on `.opening-sentence`.

7. **Wow, long loader on this machine.**
   - **Observed:** the loader runs 8 to 11 s and there is a black first frame. The gate flags "scene moves within 3000 ms: null".
   - **Why it matters:** presenter step 3 and the judge path from the opening wait up to 10 s on this GPU.
   - **Evidence:** `run1-pass1-wow-t1-1440.png`, `run1-pass1-wow-t10-1440.png`, `gate.json`.

8. **Working view, live run progress is not visible as a climb.**
   - **Observed:** in the live run, "Captures read" stayed at 0 for about 5 s, and every check was "Pending / Checking…" until the data arrived (jumped to 8 captures by 10 s). Section 7 expects the capture count to climb and checks to flip one by one. The runtime animation in the right column (3D ground plate) is decorative and untied to progress.
   - **Evidence:** `run1-pass2-pres2-t5-1440.png`, `run1-pass2-pres2-t10-1440.png`.

9. **Working view, decision is lost on reload.**
   - **Observed:** after "Escalate to EDD", the audit line reads "recorded 2026-12-03 12:38 UTC by the analyst". After a reload it returns to "No decision recorded".
   - **Why it matters:** the brief says local state only, so this is by design, but Aino sees a record that vanishes.
   - **Evidence:** `run1-pass2-decision-1440.png`.

10. **Cold `/wow` shows a different company from the opening.**
    - **Observed:** `/wow` without `?case` loads interactivecrypto.com, not shumbazs.com. The opening CTA passes `?case=` so the judge path is correct.
    - **Evidence:** `run1-pass2-wow-nocase-1440.png`.

11. **Working view, the first "Before" in the evidence is untranslated Chinese.**
    - **Observed:** the 2018 capture shows "美国西顿西东大学MBA…". It is the true capture text, but the business-line message is rendered in English only, as "mba education" in lower case.
    - **Why it matters:** Aino can't verify it without translating. This is minor.
    - **Evidence:** `run1-pass2-01-expand-1440.png`.

12. **Proof, the discs carry no key.**
    - **Observed:** orange rings, grey rings and filled discs have no legend. The one definition line sits only under the left side. A filled ring and the ring-count inside each disc are unexplained.
    - **Why it matters:** the proof's point lands from the number pair, so this does not hurt the screen. Removing the definition line from under the left column and attaching it to the ⓘ panel would give the pair more room.
    - **Evidence:** `run1-pass1-proof-1440.png`.

13. **Viewports.**
    - page-checks at 1440 and 1920 on `/`, `/proof`, the frozen case, holvi, `/cases/new` and the live case shows no clipped areas, spills, overlaps, low contrast or small targets. The only leads are the 3 intentional cut-text rows on the shumbazs case and 1 on holvi.
    - `/cases/new` has 92 % ground and a 60 px heading.

14. **Ban list.**
    - Fonts: only Inter Tight, Inter and JetBrains Mono render (`fontsLoaded` confirms). The wow CSS uses the same families.
    - Grep hits: no italics, `<em>`, `animate-pulse`, eyebrows, or Google Fonts.
    - The "·" separator in "20 checks left · €1.50 per check" is a text separator, not a decoration. The `letter-spacing: 0.02em` on `.wordmark` (`web/src/styles/base.css:127`) is the brand mark and falls under the brand-mark exemption.
    - "Fraud" appears nowhere in the UI source; the tool says "regulator warning".

**What works best, so fixes don't break it:** the single sentence on the opening, the 33 / 4 pair on the proof screen, and the glowing orange scar ring on the cut cross-section.
