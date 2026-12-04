# Pitch (90 seconds, round 1; finals 150 s add the "Finals" rows)

About 150 words per minute. Little text on screen: the screen shows, you tell. Presenter mode: open `/?present`, press `N` for each step.

| Time | On screen | Say |
| --- | --- | --- |
| 0:00 | `/` opening: shumbazs.com sentence | "Payment providers onboard businesses they've never heard of. This one passes a normal website check today. But Tervas read eight years of its website: it was an MBA school, then a domain for sale, and since June it sells crypto investments." |
| 0:15 | `N` → `/cases/new`, live check on shumbazs.com, credits 20 → 19 | "That's a live check. It costs one CREEM credit, €1.50. Keenable Time Machine pulls every archived capture, Verda reads each one, in any language, and decides what really changed." |
| 0:30 | checks flip; Business line turns Failed with its date; Register line | "Business line: failed, dated, with the capture it came from. Then the agent does the analyst's next step itself: it picks the regulator, reads the FCA register, and finds the warning. It never rejects anyone. Escalate means a person looks." |
| 0:50 | `N` → `/wow?case=v_shumbazs.com_202612031019` (presenter mode passes the id), the tree rings; hand the laptop over | "Every company is a tree. One ring per capture. The ring where the business turned glows. A scam site is a sapling." |
| 1:05 | `N` → `/proof` | "We ran it on 63 real firms: 33 on the FCA warning list, all 33 escalated. 30 licensed fintechs: 4 escalated, and we show you why each one." |
| 1:20 | proof, ⓘ open on the any-finding numbers | "€1.50 a check, about 12 cents our cost, and approved merchants are watched afterwards through Keenable Monitors, billed through CREEM. Tervas." |
| Finals +0:00 | working view of an approved merchant, `M` (Check now) | "After approval, Keenable Monitors watches the site. The demo merchant just switched to crypto: one click on Check now, and within seconds the case gets 'Site changed after approval', dated, with what was added and removed. Scheduled checks arrive by signed webhook." (`evidence/monitor-live-202612031409.json`: 3 of 3 recorded within 8 s; 1 by webhook, 2 by Check now) |
| Finals +0:30 | `/wow` compare (`C`) | "Same view, a clean company: holvi.com, twelve calm rings." |

## Where the numbers come from
- **8 captures, MBA school → domain for sale → crypto, June 2026:** `data/cases/v_shumbazs.com_202612031019.json`; live repeat 5 of 5 identical in `evidence/repeat-202612031243.json`.
- **33 of 33, 4 of 30 (Escalate):** `evidence/eval-202612031100.json`; selection rules in `data/labelled/firms.json`.
- **€1.50 per check:** `shared/contract.ts` `CREDIT_PACK` (20 checks for €30); `docs/PRICING.md`.
- **~12 cents our cost:** mean €0.12 over run 2's records, `evidence/runs/`; Verda list prices read at startup (`server/clients/usage.ts`).

## Hardest questions
- **"33 of 33 is circular: you find the FCA's own warning."** "Partly, and we say so. Without adverse media, the web history alone still raises a finding on 31 of 33 warned firms and 6 of 30 licensed ones. It's in the evidence README."
- **"Your legitimate firms are Revolut and Monzo, of course they look old. What about a real startup?"** "We picked 20 young legitimate firms by rule before running them: newly authorised fintechs and Y Combinator's newest batch." "4 of 20 were escalated, all on site age alone: their domains really are three to six months old, we checked the registries. A brand-new site goes to a person; the agent never declines anyone." (`evidence/control-202612031238.json`)
- **"You escalated Monzo."** "It has real FCA fines. The memo shows them, dated, next to 'authorised' from the register. An analyst wants to see that; the agent doesn't decide."
- **"Isn't this just domain age?"** "We scored that rule on the same firms. 'Younger than six months' misses the four warned firms on old domains, shumbazs.com since 2018 among them, and escalates nine of twenty young legitimate firms; Tervas escalates four." (`evidence/baseline-age.txt`)
- **"Is this an agent or a pipeline?"** "It decides its own next step: whether the business needs a licence, which country's regulator, which register page to read, and it says when it couldn't."
- **"Prompt injection: a scam site tells your model to say clean."** "Site text only reaches the model inside random per-request delimiters, with look-alike tags stripped; unit-tested." Tested live: 9 of 9 runs ignored planted instructions (`evidence/injection-202612031410.json`).
- **"A scam site tells your model to say clean?"** We planted instructions in the site text, in a search result and in the company name; 9 of 9 real Verda runs ignored them and kept the FCA warning (`evidence/injection-202612031410.json`).
- **"Is CREEM more than a checkout?"** "A credit wallet with debit per check and automatic refunds on failure, signed webhooks, and a usage meter for monitoring, one event per merchant per month."
- **"What does it cost you?"** "About 12 cents a check, mostly Keenable Time Machine calls; Verda is under a cent at list price."

## Fallbacks
- Live check fails or is slow: open the frozen case `/cases/v_shumbazs.com_202612031019` (same story, real run from 10:19).
- Monitors webhook doesn't arrive: `Shift+M` in presenter mode replays a recorded real Keenable event through the same handler (dev only).
- Recorded video: pending (`docs/media/`).
