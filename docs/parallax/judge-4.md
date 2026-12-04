# Judge 4: cold re-test of https://tervas.app (train round, 2026-12-04 ~12:15 EET)

Signed out, headless Chromium, 1440x900 then 390x844. Screens are in `docs/parallax/judge-screens/judge-4/`.
Caveat: headless Chromium here renders WebGL in software and ran at about 6.5 fps, so I am not judging 3D smoothness. I judge only what was drawn and whether input did anything.

## What I remember in one sentence
"The one that cuts a company's website history open like a tree trunk: red rings where shumbazs.com went from MBA school to a domain for sale to crypto trading, next to a clean licensed firm."

The showpiece in one sentence: "Scroll and the tree is sawn through. Each ring is one archived capture, and the scars are the changes." That sentence is about this product. It could not describe any other entry.

## Per screen
| Screen | Thumbnail caught my eye | Five-second sentence | One point or several |
|---|---|---|---|
| Home `02-home.png` | Huge headline, orange button, one example sentence | "Type a website and get its history read for one credit." | One point. The right half is empty at 1440. |
| Run check, signed out `04-check-attempt.png` | Bare black page | "Sign in first, and you get one free check." | One point, but the momentum dies. Nothing shows what I'm about to get. |
| Pricing `05-pricing-full.png` | A wall of prices | "€1.50 a check… and also €30/€130/€550, any amount 5 to 1000, €375, €0.50 a month." | Several things compete. I count seven price points. |
| Sweep `06-sweep-full.png` | Big headline and a numbered list | "Send 250 customer sites and get a ranked list in 48 h for €375." | One point. Clear. |
| Sample report `27-sample-report.png` | 37 / 8 / 18 in colour | "This is what the €375 deliverable looks like." | One point, and it persuades. |
| Proof `08-proof.png` | "33" and "4" | "It flagged every one of the 33 warned firms and 4 of the 30 legit ones." | One point. This is the best screen for trust. |
| Monitoring `07-monitoring.png`, then `07b-monitoring-30s.png` | **Fully black** at first. A forest appears after 3 to 6 s. | "A 3D forest of 83 companies, grouped by licensed, warned, open cases and watching." | Several things compete: a list panel, the 3D, a headline, the status and keyboard hints. |
| Tree view `10-tree-7s.png` | A white wireframe tree with orange bands | "This company's history drawn as a tree. Scroll to cut it." | One point |

## The showpiece (Tree view, 20 s)
- About 2 s after load the tree is drawn and slowly growing (`09-tree-2s.png`, then `10-tree-7s.png`).
- **Scroll:** the trunk is cut open into a disc of rings (`11-tree-scrolled.png`). The right-hand readout tracks it: "Capture 2026-10-28 · Ring 006/008 · Site said crypto investment trading". This is the moment that sticks.
- **Drag:** the tree barely turned (`14-tree-dragged.png`). This may be my software rendering.
- **Click a scar:** I clicked the red band on the trunk and **nothing visible happened** (`13-tree-click-scar.png`). Either the hit target is tiny or it only works in the cut view. As a judge I conclude "the hint chip lies".
- **C, compare:** a licensed firm appears beside it with calm grey rings, labelled "holvi.com · 12 rings · nothing above low" against "shumbazs.com · 8 rings · 6 findings" (`15-tree-compare.png`). This is strong and needs no explanation.
- **Rough edges:**
  - The cut disc's time axis runs to a **2027** tick (`12-tree-scrolled-more.png`), which reads as a future date.
  - The axis starts its labels at 2021, but the home page story starts in 2018.
  - The year labels sit on top of the glowing rings, and "2025" and "2027" are crossed out by them.

## Did I see what the sponsors asked for?
- **CREEM (payments):** yes, on Pricing: "Prices plus VAT, added at checkout by CREEM (merchant of record)", prepaid credits, and a "CREEM usage meter" for monitoring. I did not pay, so the checkout is unseen.
- **Keenable (web history / monitors):** yes:
  - the home page says "Read from 8 captures… by Keenable Time Machine";
  - Pricing names "Keenable Monitors";
  - Monitoring shows "LIVE · watching 1 merchant".

## Confusing
1. **"One CREEM credit per check"** on the home page. A buyer doesn't know what a CREEM credit is. Say €1.50, which Pricing already does.
2. **Monitoring says "0 open alerts" right next to "OPEN CASES 5".** Alerts and cases look like the same thing.
3. **Pricing has two headline products and seven prices.** The headline says €1.50, but the highlighted orange "Buy" is on Team (€1.30). The Sweep card repeats the whole Sweep page.
4. **"Click a scar"** did nothing I could see.

## Broken or ugly
1. **Sample report button reads "Download for the file"** (`27-sample-report.png`). That is a broken label on the page that sells the €375 product.
2. **Monitoring is a fully black screen for 3 to 6 s**, with no nav, no text and no spinner (`07-monitoring.png`). A judge clicking the nav thinks it crashed.
3. **The Google sign-in button switches language.** It renders in Finnish ("Kirjaudu Google-tilillä") on an English site, even with the browser set to en-US, then flips to English some seconds later. Seen on `09-tree-2s.png`, `11-tree-scrolled.png` and `27-sample-report.png`.
4. **The site dropped one page load** (`net::ERR_CONNECTION_CLOSED` on `/`), and the page never goes network-idle. One flaky load in about 15.
5. **Phone layout gaps:**
   - Tree view (`25-m-tree.png`): the 3D fills only the top half and the bottom 40% is empty black.
   - Monitoring (`26-m-monitoring.png`): the "Open cases" label is clipped at the left edge, and the "Low" legend runs into a tree.
   - No horizontal overflow anywhere (scrollWidth was 390).

## What felt untrustworthy as a paid product
- **Public pages name real companies next to "Escalate" and "Open cases".**
  - Monitoring lists real company names, "Shumba Capital Ltd" and "Kuusela Capital Ltd", under OPEN CASES, with red dots.
  - The public sample report labels real domains "Escalate".
  - The proof page says 4 legitimate fintechs were escalated. If any of them are in that public list, a licensed company is shown as Escalate on a page anyone can open. I am the judge who remembers a real company caught by its own web history, and this makes me uneasy even though the wording avoids a verdict.
- **Run check while signed out goes to a bare sign-in page.** It shows no preview of the memo, and I can't tell whether my typed domain survives. Paying users want to see the deliverable before they hand over an identity.
- **The 2027 tick and the broken button label** are the kind of detail that makes a risk buyer doubt the rest.
- **What earns trust:** the proof page (33/33, 4/30, and the honest "web history alone: 17 of 33") and the sample report with its dated sources.

## Weakest screen
**Pricing** (`05-pricing-full.png`). I would remove:
- the duplicated Sweep card (link to /sweep instead);
- the "Any number of checks" box;
- the "Two units" table.

That leaves the four tiers.

## Where I got lost or bored
- Monitoring's black first screen (`07-monitoring.png`).
- Clicking a scar with no result (`13-tree-click-scar.png`).

## Scores (a guide to what is unclear, not a prediction)
- **Idea / usefulness: 8.** Web history as risk evidence for payment providers is specific and believable.
- **Sponsor use (CREEM + Keenable): 7.** Both are named on screen and are core to the product. The checkout was unseen by me.
- **Execution / polish: 6.** The core pages are clean. The black Monitoring load, the broken button label, the language flip and the dead "click a scar" pull it down.
- **Wow / memorability: 8.** The trunk cut plus the side-by-side comparison is the one demo today I'd describe from memory.
- **Trust / honesty: 7.** The proof page is excellent. Named companies flagged on public pages cost points.

## The three things I would fix first, ranked
1. **Monitoring's black load:** show the nav and headline immediately and draw the forest after. Also reconcile "0 open alerts" with "OPEN CASES 5".
2. **Sample report button label:** fix "Download for the file". Also remove the 2027 axis tick.
3. **Named companies on public pages:** stop showing real companies flagged as Escalate or Open case, or blind them (domain hashes, or only regulator-listed firms). Pin the Google button to English.
