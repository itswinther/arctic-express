# Domain research: web-history KYB agent (working name)

Date: 2026-12-03 · Challenge: sponsor challenge (name not given to this pass) · Idea: agent reads a company's website history, flags changes shells cannot hide, writes an analyst memo, charges per check · Sponsor: CREEM (merchant of record)
Method: 1 research round, about 17 searches/fetches · vendor docs pages opened (CREEM, Middesk, Persona, Sumsub, Ballerine README); card-network pages via secondary summaries only; no screenshots seen.

## Inputs extracted
Not supplied beyond the brief: judging weights, deadline and hand-in format are unknown (see Sponsor questions). Stack: Vite + React + R3F web, Hono API (repo scaffold).

## Library rules applied
Library has no matching archetype yet (not read in this pass).

## Answers
### Q1 Primary user
KYB / merchant-onboarding / merchant-risk analyst. Postings ask 1-3 years (UK payments posting) up to 5+ years (Breeze) in KYB, KYC, AML, onboarding or financial crime; they review "business websites", escalate to Underwriting, Compliance, Legal or the MLRO, and run EDD ([Breeze](https://jobgether.com/offer/6a76a2cf490731f1e18c1a9b-merchant-kyb-analyst), [Coinflow](https://www.theladders.com/job/kyc-analyst-coinflow-chicago-il_88855584), [UK posting](https://www.itjobswatch.co.uk/jv/Volume/KYB-Merchant-Operations-Analyst-Job-UK-4yd5w9)). Confidence: medium.

### Q2-Q4 (one line each)
Desk, laptop plus second monitor, queue work (assumption). Many cases per day, interrupted by RFIs and escalations (assumption). Stakes: card-scheme fines on the acquirer, "as high as six figures per transaction", and merchant termination ([LegitScript](https://www.legitscript.com/bram-virp/)). Confidence: medium for stakes, low for the rest.

### Q5 Today's tools
See table below. Confidence: medium.

### Q6 Decisions
1. Onboard or not: approve / reject / request more info. Needs: registry match, site live and matching business, product vs prohibited list, people, adverse media.
2. Escalate to EDD or supervisor (Sumsub has escalate-to-supervisor and 4-eyes review, [Sumsub](https://docs.sumsub.com/docs/gs-kyb-applicant-management-basics) summary). Needs: the specific changed facts with dates.
3. Ongoing review: did the business line change after onboarding (the "transaction laundering" pattern: a front site, then a violative business, [LegitScript](https://www.legitscript.com/?p=25018)).
Done = a recorded decision plus rationale. Confidence: medium.

### Q7 View type
A case page: header with entity and status, checks list with per-check status, evidence beside it, decision buttons, audit trail. Verified:
- Persona results view: overall passed/failed, submitted URL and name, then a checks table with columns Status, Check Name, Type, Required ([Persona](https://help.withpersona.com/articles/5EEk0Q3RxWAc5QyVmhJD72/)).
- Middesk: business goes `in_review`, open items are tasks, each with status Success / Warning / Failure plus a sub-label and a one-line message ([Middesk](https://docs.middesk.com/online-presence/web-presence/review-tasks)).
- Ballerine back office: "Case management dashboard for manual decision-making"; reviewer assigns self, then Approve / Reject / Request Resubmission ([Ballerine](https://github.com/ballerine-io/ballerine)).
Convention to follow: three-level check status (pass / warning / fail) plus a plain-language message per check. Confidence: high for checks list, medium for the rest.

### Q8 Standards
No UI standard found. Constraints: acquirers must submit only legal transactions and monitor merchants; Visa VIRP (replaced GBPP) has tiers with registration, enhanced due diligence and ongoing monitoring; Mastercard BRAM fines acquirers, with mitigation for registered monitoring providers ([Nuvei](https://docs.nuvei.com/documentation/security-docs/risk-guide/schemes-programs/), [Chargeflow](https://www.chargeflow.io/blog/visa-integrity-risk-program) via search snippet). Visa's payfac risk guide has a website-monitoring section 8.4, not read ([Visa](https://usa.visa.com/content/dam/VCOM/regional/na/us/partner-with-us/documents/visa-payment-facilitator-and-marketplace-risk-guide.pdf)). Exact website-content rules were not verified. AI agent: keep a person as decider (assumption, no regulation read). Confidence: medium on existence, low on specifics.

### Q9 Data conventions
Sumsub review answers GREEN/RED; rejection types FINAL/RETRY ([Sumsub](https://docs.sumsub.com/docs/applicant-statuses)). Dates: ISO 8601 (assumption); show capture dates as "first seen 2024-03-11". MCC is a 4-digit code. Time zone UTC (assumption). Confidence: low-medium.

## Real tools reviewed
| Product | View | Source | What it shows |
| --- | --- | --- | --- |
| Middesk | Review tasks (web presence) | [docs](https://docs.middesk.com/online-presence/web-presence/review-tasks) | 15 website tasks incl. website_status, website_parked, domain_redirect, risky_keywords; status + sub-label + message |
| Persona | Business website verification | [help](https://help.withpersona.com/articles/5EEk0Q3RxWAc5QyVmhJD72/) | Checks table; Passed / Failed / N/A; Fraud vs User behavior type |
| Persona | Cases | [docs](https://docs.withpersona.com/cases) | Case statuses Open, Pending, Approved, Declined (via search snippet) |
| Sumsub | KYB applicant | [docs](https://docs.sumsub.com/docs/applicant-statuses) | Statuses Documents requested, Pending, Requires action, Approved, Rejected, Resubmission requested |
| Ballerine | Back office | [GitHub](https://github.com/ballerine-io/ballerine) | Manual review case, Approve / Reject / Request Resubmission |
| CREEM | Account review | [docs](https://docs.creem.io/merchant-of-record/account-reviews/account-reviews) | Approved / Changes requested / Rejected; "Request re-review" |
Not opened: Alloy, LegitScript, Stripe, Adyen UI (no public screens found). Density, typefaces, colours: unknown, see Assumptions.

## What today's tools do badly
| Weakness | Who says so (source) | What the build could do instead |
| --- | --- | --- |
| Website checks are point-in-time: "Website was Online when the business record was ordered" | [Middesk](https://docs.middesk.com/online-presence/web-presence/review-tasks) | Show a timeline of captures and diffs |
| Middesk web tasks list no domain age or WHOIS field (page does not mention it) | [Middesk](https://docs.middesk.com/online-presence/web-presence/review-tasks) | Site age as a first-class check |
| Young business legitimately has young domain; analyst must judge | [Middesk](https://docs.middesk.com/docs/tasks) via search snippet | Compare site age with registry incorporation date |
| Manual WHOIS/DNS/HTML sleuthing for laundering clues | [LegitScript](https://www.legitscript.com/?p=25018) | Automate, cite each capture |
| No tool found that uses Wayback captures | none found (absence, not proven) | The product's whole wedge |

## Sponsor asks
| # | Ask, in their words | Where they said it |
| --- | --- | --- |
| 1 | CREEM requires "a custom domain you own", visible Privacy Policy and Terms, clear pricing, no fake reviews or inflated user counts | [CREEM](https://docs.creem.io/merchant-of-record/account-reviews/account-reviews) |
| 2 | Restricted: services, job boards, generative AI tools "subject to strict due diligence" | same |
| 3 | Creem may run test purchases for "compliance monitoring" | same |
Challenge text itself not provided here.

## Vocabulary
| Term users say | Meaning | Use in UI as |
| --- | --- | --- |
| Case | One merchant review | "Case" |
| Review / in review | Awaiting analyst | Status "In review" |
| Approved / Rejected / Changes requested | CREEM's account decisions | Decision buttons; "Request re-review" analogue is "Request info" |
| Resubmission requested / RFI | Ask merchant for more | "Request info (RFI)" |
| Escalate, EDD | Send up / enhanced due diligence | "Escalate to EDD" |
| Four-eyes | Second reviewer sign-off | "Needs second reviewer" |
| UBO | Ultimate beneficial owner | "UBO" |
| MCC | 4-digit merchant category code | "MCC" |
| Transaction laundering | Front site processing for another business | Flag name |
| Website review / risky keywords / parked | Middesk task wording | Check names |
| Adverse media | Negative news | Check name |
Findings: "disposition" appears in no source read; "decision" is the word the tools use. "Bait and switch" was not found in sources; closest is business-line change after onboarding.

## References
All three sites were opened in a real browser (Playwright, 1440x900, intros finished) and measured from the live DOM; they were not taken from search results. Screenshots are in `docs/parallax/references/`. Awwwards status: opening is a Site of the Day; proof and wow are not SOTD winners (a Nominee and an Honorable Mention), because no SOTD that fits those two jobs was found. The user can swap either. Observed 2026-12-03.

### Opening: Where Opportunity Takes Root (Walton Family Foundation x Gallup), Awwwards Site of the Day
Link: https://opportunity.waltonfamilyfoundation.org/ ; Awwwards: https://www.awwwards.com/sites/where-opportunity-takes-root ; screenshot `opening.png`.
- Largest type: 212 px on a 1425 px wide page, about 14.9 % of viewport width, line height 0.9. Four words (WHERE / OPPORTUNITY / TAKES / ROOT), one line each, one in italic. Next level down is 12 to 21 px, a step of about 10 to 1.
- Visible elements: about 12 (4 headline lines, 6 scattered photos, logo, menu button). The photos overlap and cover parts of the headline, which costs legibility; borrow the type scale, not the photo scatter.
- Colours: 2 plus a logo accent. Cream ground (about #FFFCF8), ink text rgb(18,17,14) (#12110E); the logo carries three small coloured squares. Photos are the only other colour.
- Empty space: about 45 to 50 % is bare ground, mostly the margins and the gaps between lines.
- Motion: not recorded in detail; I saw only the settled frame (photos scattered around the headline) after a 5 s wait. The page continues below to an "Explore related content" report listing (not captured).
- Fonts: Serrif Compressed (display, uppercase), Serrif (body), Mona Sans (small labels).

### Proof: Degrees of Consequence (befreaky.co), Awwwards Nominee, data visualization collection
Link: https://degreesofconsequence.com/ ; Awwwards: https://www.awwwards.com/sites/degrees-of-consequence ; screenshot `proof.png`, captured at 1895 on the timeline after clicking through the Enter gate and scrolling 1500 px.
- Largest type: 170 px for one number, "-0.23 °C", about 11.8 % of viewport width. Everything else is 11 to 12 px mono. The step is roughly 14 to 1.
- Visible elements: about 31 text nodes, so well over the seven-element limit; the screen works because one number is 100 times heavier than the rest. Plus a 3D ice block behind the number that melts as the year advances, and a glitch-pixel photo that appears on "See the consequence".
- Colours: 3. One saturated blue rgb(0,128,252) (#0080FC) for type, one pale blue ground (about #D6EBF7), white. A dotted halftone texture over the ground.
- Empty space: about 60 %, mostly the pale ground; the number sits bottom left on a strict margin.
- Motion: a loader gate with "Enter"; after it, scrolling steps through years (here 16 of 147) and the number, the year and the ice block change together. The pixel photo is a transition and can be caught mid-glitch.
- Fonts: Halvar Breitschrift (number), IBM Plex Mono (labels). Six canvases are used.
- Lesson for the proof screen: one number, one unit, one year label, one object that visibly changes with the number.

### Wow: Nature beyond technology (Robin Navas), Awwwards Honorable Mention, three.js and WebGL collections
Link: https://nature-beyond.tech/ ; Awwwards: https://www.awwwards.com/sites/nature-beyond-technology ; screenshot `wow.png` (first settled view, after the loader and the black "scan" mask had gone, 1440x900). Previous wow reference, Whiteout (OVERVAC), was replaced because the wow concept changed from a rock core to a tree. Not a Site of the Day: I browsed the three.js, WebGL, 3D, nature and forest collections and found no SOTD about trees or growth rings; this is the strongest tree-centred 3D entry in them. Observed 2026-12-03.
- On screen: one full-screen 1440x900 WebGL canvas (a single canvas) with a grey, leafy tree standing on a floating low-poly wireframe "ground" plane, its root system visible below the plane. HUD drawn over it: a thin ellipse with degree ticks (0, 30, 60, 300) above and below the tree, a triangulated geodesic grid across the whole background, drifting dust points, a crosshair with live coordinates ("0.833, 0.222") that follows the cursor. Text: "Nature beyond tech" top left, "00/ 07" top right, headline bottom left, one 4-line paragraph bottom right, "Humidity: 60% / Temperature: 28°c" bottom right corner, a thin progress rail at the right edge. About 9 visible elements.
- Largest type: the headline "NATURE BEYOND TECHNOLOGY" is 64 px on 1440 px, about 4.4 % of width, line height 1.0, bold wide grotesk in two lines. The chapter word "SCANNING" is much larger, about 8 % of width (estimated from the screenshot, about 120 px). Body copy 16 px, HUD labels 8 to 11 px. Step from headline to body 4 to 1.
- Colours: 2. Near-black blue-grey ground (about #0B0E11, body background reads rgb(0,0,0) behind the canvas) and white text; the tree, grid and HUD are all desaturated greys. Text colour on the loader and menu is a pale blue-grey, oklch(0.90 0.015 250). No accent colour on the first view; the scan bar and a bright white glow carry emphasis in later chapters.
- Empty space: about 70 % is dark ground (the tree occupies the middle third, type sits in the bottom band).
- Motion: loader bar with the word "Loading" (about 25 to 30 s on this machine, WebGL assets stream in); then a black rectangle with corner brackets masks the centre of the tree and lifts; the tree is slightly parallaxed by the cursor and the crosshair tracks the mouse; dust drifts continuously. Page height is 16 250 px with 7 chapters (counter "00/ 07" to "07/ 07"); scrolling starts the first chapter, "01 SOLAR PANEL NETWORK": the camera pulls back, a large "SCANNING" word with a progress bar and the label "CHEMICAL SCAN" appears over the tree and a bright scan point travels along the trunk. Other chapters (from the page's own headings): Atmospheric Rain Catalysts, Soil Defense System, Vascular Data Network, Climate Control Nodes, Intelligent Root Sensors, Underground Resource Grid.
- Fonts: headings in a bold geometric grotesk (not identified from the DOM; font-family resolves to ui-sans-serif with BeVietnam loaded for body text).
- First 20 seconds: wait out the loader, see the tree; move the mouse and the crosshair and coordinates follow it and the tree shifts; scroll and a chapter begins with a scan of the tree. No instructions needed.
- The sentence you would tell someone afterwards: "A grey 3D oak with its roots drawn under a wireframe ground gets scanned like a machine as you scroll, one named system per chapter."
- How the tree and wood are rendered: a purchased Sketchfab tree model (credit on page: Nicholas01) with a photoscan leaf texture (Hypercube3dscan) and a Polyhaven HDRI, so the geometry is not procedural; leaves are alpha-cut cards in dense clusters, the trunk and roots are dark, rough, unlit-looking meshes. Lighting is flat and low-key: a soft HDRI fill plus a cool rim, no hard shadows, no bark detail visible. The craft is in the layer above the model: the wireframe terrain, HUD ellipses, grid, dust particles and scan effect, all in a monochrome palette. There is no cut section and no growth rings.
- Lesson for us: the monochrome ground plus one HUD layer (ellipse with ticks, live coordinates, chapter counter) makes a stock model look engineered. For our rings, build the geometry ourselves (concentric extruded annuli, one per capture), keep the ground near-black and the rings grey-brown, and use the HUD idea for the date and the "ring N / total" counter; the single accent (a glowing scar) must be the only warm colour.

Runner-up (opened only as a listing and in search, not captured): Zero Landfill (Subaru x Carmichael Lynch and RESN), Awwwards Site of the Day and Site of the Month, 2015, https://www.awwwards.com/sites/zero-landfill ; it uses tree rings as the timeline metaphor but is canvas-based 2D, so it is a concept reference, not a 3D craft bar. Also seen in the three.js collection and not opened: Breathing with the Forest (Marshmallow Laser Feast, Honorable Mention) https://emergencemagazine.org/feature/breathing-with-the-forest/ .

Also opened and not chosen: Huxley Saga (https://www.huxleysaga.com/, SOTD; huge full-width wordmark over a dark video, nothing to do with data) and Polpharma Biologics (https://www.polpharmabiologics.com/, SOTD; glass-bubble hero, strong material finish but not layered).

## Conflicts with the library
None known (library not read).

## Assumptions
- Layout density, typefaces, colour meaning in real tools: no screenshots seen; use pass/warning/fail with neutral dark UI. If wrong, restyle only.
- Wayback captures are the data source (Wayback API/CDX); capture dates are sparse and not guaranteed.
- UTC ISO dates; analysts work in queues of dozens per day.
- Human decides; agent only recommends.

## Sponsor questions
- Does CREEM's reviewer see per-merchant site age today? If no: site-age check is the lead demo.
- Is price per check or per memo? If per check: show a cost line on each case.
- Which CREEM prohibited list should checks map to (docs pages differ, FAQ link 404)?

## Sources
1. https://docs.creem.io/merchant-of-record/account-reviews/account-reviews - CREEM review statuses, website checks, prohibited list
2. https://docs.middesk.com/online-presence/web-presence/review-tasks - Middesk website tasks
3. https://docs.middesk.com/docs/tasks - Middesk review tasks (snippet)
4. https://help.withpersona.com/articles/5EEk0Q3RxWAc5QyVmhJD72/ - Persona website verification
5. https://docs.withpersona.com/cases - Persona cases (snippet)
6. https://docs.sumsub.com/docs/applicant-statuses - Sumsub statuses
7. https://docs.sumsub.com/docs/gs-kyb-applicant-management-basics - Sumsub KYB basics
8. https://github.com/ballerine-io/ballerine - Ballerine back office
9. https://www.legitscript.com/bram-virp/ - BRAM/VIRP overview
10. https://www.legitscript.com/?p=25018 - transaction laundering (snippet)
11. https://docs.nuvei.com/documentation/security-docs/risk-guide/schemes-programs/ - VIRP/BRAM summary
12. https://www.chargeflow.io/blog/visa-integrity-risk-program - VIRP tiers (snippet)
13. https://usa.visa.com/content/dam/VCOM/regional/na/us/partner-with-us/documents/visa-payment-facilitator-and-marketplace-risk-guide.pdf - Visa payfac guide (not read)
14. https://jobgether.com/offer/6a76a2cf490731f1e18c1a9b-merchant-kyb-analyst - Breeze posting
15. https://www.theladders.com/job/kyc-analyst-coinflow-chicago-il_88855584 - Coinflow posting
16. https://www.itjobswatch.co.uk/jv/Volume/KYB-Merchant-Operations-Analyst-Job-UK-4yd5w9 - UK posting
