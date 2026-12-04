# Critic 4: live tervas.app, train round (2026-12-04, about 12:15 to 12:50 EET)

Scope: every screen at 1440x900 and 390x844 against the owner principles, then the buyer test at a payment provider. Signed out throughout; I did not sign in or pay. Screenshots: `docs/parallax/critic-screens/critic-4/` (`<screen>-1440.png`, `<screen>-390.png`). `page-checks.js` ran on home, pricing, sweep, sample, proof, both case pages, signin, batch and cases/new at 390 and on the first six at 1440: no cut text, no clipped areas, no overlaps, no sideways scroll, fonts as specified (Inter Tight, Inter, JetBrains Mono). Layout is clean. The findings below are about substance. I did not run a live check (it needs sign-in), so run-and-pay is untested by me. I did not time the hero moment, and I did not re-run the wow gate or the presenter mode.

## Buyer answer
- EUR 30 (20 checks): not today. I would take the free check first, and the page does not tell me on the first screen that one exists.
- EUR 375 (Sweep): no. The sample report names real, licensed banks as Escalate with no label saying they are licensed, and I cannot judge the false-positive load on my own portfolio before paying. The Sweep also costs EUR 1.50 per site, the same as a single check, while Team and Growth packs are cheaper per check (EUR 1.30 and EUR 1.10).

## Ranked observations (most points at stake first)

1. **/sweep/sample: named licensed banks and payment firms are ranked "Escalate" or "Review" in public, unlabelled**
   - Screen: /sweep/sample, 1440 and 390 (`sample-1440.png`). The data is at `GET /api/sweep/sample`.
   - Seen: monzo.com, adyen.com, starlingbank.com and satispay.com are Escalate. clear.bank, truelayer.com, revolut.com, trustly.com, gocardless.com and ebury.com are Review. The row shows only the band and the finding titles. The API carries `label: "legitimate"` for them, but the page never shows it. Adyen is Escalate on "Address moved country 2018-06-23 / Address changed 2022-10-06". Monzo is Escalate on "Regulator action 2026-12-03", the date the register was read, not an event date.
   - Why it matters: Adyen, Revolut and Stripe-class firms are the named buyers in STATE. The first thing a prospect sees is its own name in red. It also reads as a ranking verdict on named companies (owner principle: a person decides). For Sales, a buyer who spots one false positive stops trusting the other 36 rows. The proof page honestly says 4 of 30 legitimate escalated, and these are exactly those four, but the sample does not say so.
   - Smallest fix: for rows whose `label` is "legitimate", either remove them from the public sample or show a one-word "Licensed (FCA register)" label in the row. Keep the page's own count line consistent with the proof page (4 of 30). Also show the register-read date as "read" rather than as an event date.

2. **Case page: a large green "No findings" with three checks "Not checked" and a Review row**
   - Screen: /cases/v_holvi.com_202612030936 (`holvi-1440.png`).
   - Seen: the headline is "No findings" in green. Below it, Address and Team page read "Not checked", Adverse media reads "Review" (3 Trustpilot items), and the memo says licensing is unconfirmed.
   - Why it matters: it breaks the rule "failures never shown as no findings". The headline is the biggest element and reads as an all-clear on a named company. A risk analyst would not accept "No findings" while two of seven checks did not run. Shumba (`case-1440.png`) has 3 of 7 "Not checked" too, so a buyer sees that a third to a half of the checks do not run.
   - Smallest fix: change the band label to "Nothing above low" (the wording the Sweep and tree cue already use) and add "2 of 7 not checked" as the one short line under it.

3. **Home does not mention the free first check; the first action leads to a sign-in wall**
   - Screen: / and /cases/new (`home-1440.png`, `new-1440.png`, `home-390.png`).
   - Seen: the button reads "Run check (1 credit)", the sub-line "One CREEM credit per check". The free check appears only on /pricing ("Free trial, 1 check, no card") and /signin. A signed-out click goes to /signin with no preview of what the buyer gets.
   - Why it matters: Sales and Product maturity both score the first minute. A first-time visitor sees a credit price, then a Google login, before any value. The only value on the page is the shumbazs sentence.
   - Smallest fix: change the home sub-line to "Your first check is free." and remove "One CREEM credit per check" (the button already says 1 credit).

4. **"Not checked" rows are most of the evidence on the working view**
   - Screen: the case pages above.
   - Seen: Company name, Address and Team page are "Not checked" with a reason ("No address on the site since 2024-11-03"). It is honest, but the reasons read as findings, not as a limit of the method.
   - Why it matters: Aino wants to know if an address is registered. The tool says it did not check and does not say what she should do next. The memo tells her to verify the register, which is correct, but the row does not.
   - Smallest fix: drop the three rows from the list when they cannot run, and move one line to the ⓘ panel: "Not read: company register, address, team page." That also cuts clutter.

5. **Sweep price equals the single-check price, and the pricing page shows two competing offers side by side**
   - Screen: /pricing (`pricing-1440.png`) and /sweep (`sweep-1440.png`).
   - Seen: EUR 375 for up to 250 sites is EUR 1.50 each. The right column has a six-bullet card, a sample link, a price and a button, next to a five-row plan table with three orange/outlined Buy buttons ("Team" is orange, so it looks recommended, with no label saying so).
   - Why it matters: a buyer asks "why not 250 checks from the Growth pack at EUR 1.10 and run the list myself on /batch?" The answer (48 h turnaround, walkthrough, monitoring) is in the bullets, but the pricing page gives two prices and two buttons, and the page has no single main action.
   - Smallest fix: on /pricing, remove the six bullets from the Sweep card and keep one sentence plus "See what you get", with the details on /sweep. Add one word to the Team button, "Most chosen", only if it is true; otherwise make all three Buy buttons the same.

6. **/batch signed out: a dead end**
   - Screen: /batch (`batch-1440.png`, `batch-390.png`).
   - Seen: "0 websites · 0 credits", a disabled dark-red "Run 0 checks", and no mention of signing in. A signed-out visitor cannot tell why the button is dead.
   - Why it matters: Sweep's "buy checks one by one" path leads here for a buyer who wants to test a list. Product maturity.
   - Smallest fix: show "Sign in to run a list" in place of "0 credits" while signed out.

7. **Memo wording still carries "scam" about a named company**
   - Screen: /cases/v_shumbazs.com_202612031019 (`case-1440.png`).
   - Seen: the memo says "a scam-watch site flagging a Shumba Capital job listing on the domain as a scam". It is attributed to a source, and Hud.tsx rewrites "fraud" and "scam" in the 3D findings rail ("Consumer-warning site mention"), but the memo text is not filtered.
   - Why it matters: the owner principle is no "fraud" and no verdict on a named company. The rail and the memo disagree on wording; a judge who reads both sees it. The source and its date are given, which helps. The memo on monzo in the sample also prints "FCA fine of 21m" with no currency symbol.
   - Smallest fix: apply the same word filter to the memo and the sample rows before display, and keep the original in the ⓘ panel.

8. **Monitoring is the weakest proof of "Product maturity"**
   - Screen: /forest (`forest-1440.png`, `forest-390.png`).
   - Seen: "1 watched, 0 open alerts"; the only watched merchant is Holvi (a licensed firm that shows nothing). The nav item "Monitoring" opens a 3D forest titled "THE FOREST", so the label and the page title differ. The company list panel cuts its last row ("Breakaway Ltd") at the panel edge, which is a scroll, but looks clipped.
   - Why it matters: Monitoring is a EUR 0.50 per merchant per month product line, and the buyer sees an empty state. It is also the Sweep's "30 days of watching" promise.
   - Smallest fix: seed one watched example with a real alert on the public forest (the evidence file `monitor-live-202612031409.json` exists), or add "Watching: 1 · Alert example" in the panel header. Rename the page title to "Monitoring" or the nav label to "Forest".

9. **Home is quiet but the proof is one click away**
   - Screen: / (`home-1440.png`).
   - Seen: the right 40 % of the first screen is empty, and the only proof (shumbazs) is a sentence with a small orange link. The numbers that sell (33 of 33 vs 4 of 30) are on /proof, linked as a grey "How well it works".
   - Why it matters: a jury glancing at the opening screen sees a form and a sentence, not the score. This is the cleanest layout, so I would not add to it.
   - Smallest fix: change "How well it works" to "33 of 33 warned firms flagged, 4 of 30 licensed" as the link text, same size.

10. **Wow (plain /wow and ?case=): works at both sizes, search is clear**
    - Seen (`wow-1440.png`, `wowcase-1440.png`, `wow-390.png`): the tree renders and rings, scars and the findings rail show on load; search box is bottom left with an example. On 390 the tree is cropped to a short strip above the search; the lower half of the screen is empty. The title "SHUMBA CAPITAL LTD" sits at the bottom left, close to the "Scroll to cut the log" hint. No overlap was reported.
    - Why it matters: the phone view of the wow screen is a third of its height; jurors on phones will see a small tree and an empty panel.
    - Smallest fix: on a phone, give the canvas the empty lower area.

11. **Console and viewport**
    - Signed-out console: no errors on the pages I loaded (home, pricing, sweep, sample, forest, wow, case, proof, signin, account, batch, terms at 1440). The Google button loads an iframe on every page, one per page, not twice. The 390 console was not collected.
    - /account signed out is a mostly empty page with a second Google button directly under a nav that has the same button (`account-1440.png`). Remove one.

## Principles check
- Clean UI: yes. Opening, pricing, case and sweep each have one main action. The only crowded screen is the sample report (63 rows, by design, one click away from the offer).
- Sources behind the ⓘ: yes on case and proof (the chip reads "8 captures", "63 firms"). Not on the sample page, which has a count chip but no fingerprint line on screen; I did not open the ⓘ panel to check the fingerprint text.
- Never a verdict or "fraud": breached by item 1 (public bands on licensed named firms), item 2 (green "No findings"), item 7 (memo "scam").
- Every number traceable: proof 33/4 matches the sample's 37 Escalate list (33 warned plus 4 licensed). Sweep "250 x 1.50 = 375" is arithmetic and not a claim. The "minutes of analyst time per business" on /pricing has no source I could find; remove or source it.
- Failures never "no findings": breached by item 2.

## What works best
The home sentence (shumbazs 2018, 2024, June 2026) with the dated memo behind it, and the 3D tree with its scars on /wow: both are specific, real and sourced. Leave them alone.
