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

### Wow: Whiteout, An Ascent (OVERVAC), Awwwards Honorable Mention, three.js
Link: https://whiteout.overvac.com/ ; Awwwards: https://www.awwwards.com/sites/whiteout-an-ascent ; screenshot `wow.png` (Base Camp, the first view).
- On screen: one full-screen 1440x900 WebGL canvas of a procedurally built mountain face with snow particles, rock fields, a lit tent and prayer flags. Overlay: altitude counter 71 px (JetBrains Mono, "5 364 METRES"), station title 114 px Archivo ("BASE CAMP", about 8 % of width), a 14 px mono subtitle, two lines of body copy, a right-hand rail of stations (BC, IF, CWM, FACE, 8K, SUM) with a line that fills as you climb, and "Scroll to climb". About 10 overlay elements over the canvas.
- Colours: night navy and slate ground, warm orange from the tent as the single accent, white text at 72 to 96 % opacity. The light changes per station (the next station, CWM at 6 422 m, is pale blue day).
- Empty space: the canvas is the screen, so there is no empty ground; type sits in the lower left and the corner counters.
- Motion: snow drifts constantly from the start; scrolling is the only control, it moves the camera up the mountain and counts the altitude (5 364 to 6 422 m after six wheel steps, about 1 058 m) while the station title, light and copy swap.
- First 20 seconds: wait for the load, see base camp; scroll and the camera climbs, the number counts, a station name and one sentence arrive, the rail fills, the sky changes. No instructions needed beyond "Scroll to climb".
- The sentence you would tell someone afterwards: "You scroll and you climb a real-looking mountain, and the altitude counts up as the weather and light change."
- Why it fits us: one scroll axis driving one 3D object with a live numeric readout and named stations is the same structure as a core sample where depth is the axis and each capture is a station. Not geological (it is a mountain surface), so no site found matched stone strata directly; Cyera AI Guardian (https://secure-the-unknown.cyera.com/, SOTD) was opened and has stylised rocks and crystals but is flat illustration, so it was not chosen.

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
