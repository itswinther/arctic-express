# Judge report 1 (cold judge, 2026-12-03 ~14:40 EET, http://localhost:5173, 1440x900, motion on)

Screenshots: C:/Users/casim/AppData/Local/Temp/judge-1/ (outside the repo).

I walked the app cold: landing, the 3D tree screen, the proof screen, the case page and one ⓘ panel. I found no pricing page, no Privacy Policy or Terms for Tervas itself, and no visible CREEM. The credit counter also dropped from 20 to 19 without my pressing "Run check".

**1. One sentence**
"The tree-ring one: it turns a company's archived websites into a tree you cut open, and the scars are the moments the business changed. Shumba went from MBA school to domain for sale to crypto, and the FCA warned it."

**2. The showpiece in one sentence**
"You scroll to saw through a 3D tree, each ring is a snapshot of the company's website, the red rings are scars, and clicking one shows the before and after text of the site." That sentence says what the project is about: web history as evidence. It could not describe any other entry today.

**3. Per screen**
- **Landing** (run1-01-landing-thumb.png, run1-01-landing.png)
  - Thumbnail: one huge sentence in white on black, and an orange button. Nothing else.
  - Five seconds: "This website was an MBA school in 2018 and has been a crypto trading business since June 2026."
  - One point. Best opening I've seen today; no chat box, no pricing table. But the headline skips the 2024 "domain for sale" step that the next screens show.
- **Loader** (run1-02-wow.png, run1-03-wow-loaded.png)
  - Thumbnail: a small ring icon on an empty screen.
  - Five seconds: "Reading the web history."
  - One point, but at full size it still showed the loader 4 to 5 seconds after the click. That is dead air in a live demo.
- **Tree, start** (run1-07-wow-start.png)
  - Thumbnail: a white wireframe tree on a mesh floor, with the company name big at the bottom left.
  - Five seconds: "This is Shumba Capital's tree, 8 rings, first seen 2018."
  - Mostly one point. Four hint pills at the bottom ("Scroll to cut", "Drag to turn", "Click a scar", "Compare") compete a little.
- **Tree, cut and findings** (run1-04-wow-scrolled.png)
  - Thumbnail: a large cross-section with a glowing orange ring, and a findings list on the right.
  - Five seconds: "Six findings, three High, and the red ring is where the business changed."
  - Several things compete: the trunk section, the axis with year labels, a stray "0.50, 0.50" readout over the year labels, the findings list, capture metadata, the company name and the hint pills.
- **Scar clicked** (run1-09-wow-scar.png)
  - Five seconds: "On 2024-11-03 the site went from a Chinese MBA centre to 'This domain name is for sale'."
  - One point. This is the moment that sells it: real before and after text, dated, captured by Keenable Time Machine.
- **Compare** (run1-10-wow-compare.png)
  - Five seconds: "holvi.com, 12 rings, nothing above low, next to shumbazs.com, 8 rings, 6 findings."
  - The point is in the labels only. The two trees look nearly the same, so the picture does not make the contrast.
- **Proof** (run1-11-proof-thumb.png, run1-11-proof.png)
  - Thumbnail: a huge 33 and a huge 4, with grids of rings under each.
  - Five seconds: "All 33 regulator-warned firms were flagged; 4 of 30 legitimate fintechs were."
  - One point. The 4 false positives are shown honestly. Strong.
- **Case page** (run1-13-check-thumb.png, run1-13-check.png)
  - Thumbnail: a big orange "Escalate", a checks table on the left, a memo on the right.
  - Five seconds: "A sourced analyst memo with pass/fail checks, and a human picks Approve, Request info, Escalate to EDD or Reject."
  - Two points side by side (checks and memo), which works. The memo is a dense block of text, with citation chips F0 to F5.

**4. Sponsor asks**
- **Both CREEM and Keenable central:**
  - Keenable: central and named on screen. "Read from 8 captures… by Keenable Time Machine" on the landing, "Captured by Keenable Time Machine" in the scar panel, and the archive URLs in ⓘ.
  - CREEM: I did not see it. All I saw was "20 checks left · €1.50 per check" and "Run check (1 credit)" in the case-page header. No CREEM name, checkout or "buy credits" anywhere on my path. On screen, CREEM looks like a side detail.
- **Custom domain, visible Privacy Policy and Terms, clear pricing:**
  - I did not see a custom domain; I was on localhost.
  - I saw no Privacy Policy or Terms links for Tervas on any screen, and there is no footer. That is ironic: the product flags "Merchant policies missing" on its target and has none of its own visible.
  - The price appears only as small grey text on the third screen.
- **Would someone pay, does the pricing make sense:** €1.50 per check next to a memo a human analyst would spend an hour on is a believable price. But I only learned it on the last screen, and it was never explained (who buys, which packs, what one credit costs).
- **Grow without headcount:** implied by "automated check" plus a human decision. Nothing on screen says it (for example analyst time saved per check). Not seen.

**5. Weakest screen**
The tree after the cut (run1-04-wow-scrolled.png). I would remove:
- the "0.50, 0.50" and "0.51, 0.27" coordinate readouts and the bracket cursor. They read as leftover debug text and overlap the year labels.
- the duplicate capture/ring/"Site said" block at the bottom right.

Also, the tree branches spill over "Back / See the proof" at the top left (run1-06-wow-click.png).

**6. Where I got lost or bored**
- Waiting on the loader: run1-02-wow.png, run1-03-wow-loaded.png.
- The compare view did not tell me anything the labels didn't (run1-10-wow-compare.png).
- The findings list on the tree is not in date order (11-30 sits above 11-26; run1-04-wow-scrolled.png).
- The credit counter read "20 checks left" on my first case-page load and "19 checks left" on a later one (run1-15-info.png). I never pressed "Run check", so something spent a credit, or the counter is wrong.
- Nothing on the way told me who the customer is or how CREEM fits in.

**7. Scores**
- **Technical execution: 15/20.** A real 3D scene with working scroll, cut, scar click and compare, sourced findings, and a citation panel. Minus for the slow loader, the debug readouts and the overlaps.
- **CREEM + Keenable integration: 11/20.** Keenable is the spine of the product. CREEM is only a credit counter in a header on screen three.
- **Business logic: 13/20.** €1.50 a check against analyst time makes sense, and the 33/33 vs 4/30 proof is convincing. But pricing is barely shown, I saw no Terms or Privacy of its own, and no buyer is named.
- **Creativity: 18/20.** Tree rings as a company's web history, with red scars where the business changed, is the one image I'll remember from today. "A person decides" is held throughout, with no fraud verdict.
- **Demo, does it run: 15/20.** Everything I clicked worked. Minus for 4 to 5 seconds of loader on a click and the unexplained credit drop.
