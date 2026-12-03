# Judge report, run 2 (cold, M6, 16:00 EET)

Run on the M6: production build (`npm run demo`, http://localhost:8787), Chrome channel, headed, 1440x900, motion on, credits reset to 20. The judge was not allowed to start a paid check. Report saved unchanged below.

---

I spent about three minutes on the app, as a judge would. I went down the obvious path from the front page to the tree, the proof page and the case page, then looked at pricing, and played with the 3D tree for about 20 seconds. I did not submit any check or purchase.

## 1. The one sentence
"Tervas: you type in a merchant's website and it reads years of Keenable Time Machine snapshots of that site, drawn as tree rings, and catches things like an MBA school that became a domain for sale and then a crypto trading firm, for €1.50 a check paid through CREEM."

## 2. The showpiece in one sentence
"A merchant's web history becomes a 3D wireframe tree. You scroll to cut the trunk and every snapshot of the site is a ring; the orange rings are moments the business changed, and clicking one shows the site's text before and after."
That sentence says what this project is about. Tree rings for a site's history only make sense for an entry built on Time Machine, so it could not describe another entry.

## 3. Per screen

**Home (run2-01, run2-02).**
- Thumbnail: a huge headline and one orange button. Nothing else.
- Five seconds: "This domain went from MBA school to for-sale domain to crypto trading. This tool reads that from its old snapshots."
- One point. It is the strongest opening I saw today. There is no box to check my own company here, though.

**Tree (run2-03 to run2-05).**
- Thumbnail: a glowing wireframe tree on black, with "SHUMBA CAPITAL LTD" large at the bottom left.
- Five seconds: "A company drawn as a tree." I was not sure why until I scrolled.
- Mostly one point. There are four hint pills plus corner data, but they stay quiet.

**Cut trunk with the findings panel (run2-06, run2-08, run2-10).**
- Thumbnail: a big cross-section with a hot orange ring and a list on the right.
- Five seconds: "Here are the dates this site's story broke, ranked by severity."
- Two things compete, the disc and the 6-item list, but they tell the same story. Clicking a scar opens the clearest panel in the whole app: the Chinese MBA text before, "This domain name is for sale" after, and "Captured by Keenable Time Machine".

**Compare with a clean company (run2-11).**
- Thumbnail: two similar trees side by side.
- Five seconds: "Two trees that look about the same." I could not tell the clean one from the bad one without reading the labels. The clean holvi tree is smaller and plainer than the scam's tree. A stray "2024-11-03" scar marker from the panel I had closed was left floating in the middle of the screen.

**Proof (run2-12).**
- Thumbnail: "33" and "4", with two grids of discs.
- Five seconds: "It flagged all 33 firms with regulator warnings and 4 of 30 legitimate fintechs."
- One point, cleanly made. As a skeptic, though: a regulator warning is itself one of the High findings (fca.org.uk on the Shumba case), so 33 of 33 looks close to circular. Nothing on the screen settles that.

**Case page (run2-15).**
- Thumbnail: a big orange "Escalate", a list of checks, a memo.
- Five seconds: "Here is the analyst's case file, and a person makes the call with four buttons."
- Several things compete: credits, buy button, input box, checks, decision and memo. It is still readable. The checks contradict themselves, though:
  - "Company name: Passed, same name across 8 captures" sits next to a site that was an MBA school and then a domain for sale.
  - "Address: Passed" while the memo says "no address shown" and that address checks "were not completed."

**Pricing (run2-16).**
- Thumbnail: "€1.50 a check." and an orange buy button.
- Five seconds: "Pay-per-check for risk teams, plus monitoring per merchant per month."
- One point. It is honest that only the Starter pack is on sale. The right half of the screen is empty.

## 4. Did I see what the sponsors asked for?
- **CREEM central:** Partly.
  - What I saw: "20 CREEM credits · €1.50 per check · Buy 20 for €30" and "Run check (1 credit)" on the case page; "for one CREEM credit" on the home page; pricing says "Paid through CREEM, merchant of record. Test mode," and lists a CREEM usage meter for monitoring.
  - What I didn't see: the checkout itself, because I didn't press buy. The credits do appear to gate the core action.
- **Keenable central:** Yes, for Time Machine. It is the whole product: "8 captures", the rings, and before/after text labelled "Captured by Keenable Time Machine".
  - Keenable Monitors appears only as a price line on the pricing page. I never saw it working in the product.
  - The adverse-media findings look like web search results, but they are not labelled as Keenable.
- **A real agent, not a chat box:** Yes. Its output is a case file with checks, a cited memo (F0 to F5) and human decision buttons. No chat anywhere.
- **Runs live:** Not shown in my three minutes. Everything I saw was a stored case dated earlier today. The input box and "Run check" exist, but I didn't (and wasn't allowed to) run a check.

## 5. The weakest screen
Compare (run2-11). The two trees don't show the difference, and the clean tree looks weaker than the scam's. I would remove the stray "2024-11-03" marker left over from the closed panel, and I would remove the comparison itself unless the difference shows without reading labels.

On the case page I would remove the "Passed" rows that the memo contradicts (Address, Company name).

## 6. Where I got lost or bored
- **Finding where to check my own company.** The home page has no input. It only appeared after Home, then tree, then "See the proof", then "Run a check", and that last click took me to the old Shumba case with a small input box in the header, not a fresh form. (run2-02, run2-15)
- **The tree's guided steps.** The tree has 3 steps (01 Growth, 02, 03 Findings). Normal scrolling jumped from 01 straight to 03, so I never saw step 02's name. In run2-09 the trunk was already cut while the counter still said "01 / 03 Growth".
- **Dragging.** Dragging turned the tree but left the cut disc facing me (run2-08). It felt a bit disconnected, though it was smooth.

Something moved within about 1 second of loading the tree: it grows in (run2-04). Overall the tree felt smooth and nearly finished, and I saw no console errors.

## 7. Scores (as a guide to what is unclear)
- **Technical execution: 15/20.** Polished, fast, no errors, and every finding cites a source. The checks contradict the memo, there are small glitches on the tree screen, and I never saw a live run.
- **CREEM + Keenable integration: 15/20.** Time Machine really is the product. CREEM credits gate checks but I didn't see the checkout. Monitors exists only on the pricing page.
- **Business logic: 17/20.** A clear buyer (risk teams at payment providers and merchants of record), a believable €1.50 unit, and a monitoring upsell. The 33-of-33 proof needs a defence against the "circular" question.
- **Creativity: 18/20.** Web history as tree rings, with orange marks where the story changed, is the most original thing I saw today, and it fits the data.
- **Demo: 14/20.** The stored case demos beautifully. Getting to "run it on my company" is buried, and I saw nothing live.

Screenshots: `docs/parallax/judge-screens/run2-01-home-thumb.png` … `run2-16-pricing.png` (15 files; there is no run2-13: the proof page fit on one screen).
