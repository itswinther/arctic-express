# State

If this file and another document disagree, this file wins. Update it in the same commit as the code.

## Decision
**Idea: not chosen yet. The owner (winther) is choosing it.** Rulings so far, in the owner's words:
- Build with **Verda, CREEM and Keenable in one solution** (main track requires CREEM + Keenable; Verda also enters the Verda bounty).
- "The solution should be very unique and **3D has to be a part of it**."
- "The challenge doesn't necessarily have to be an agent for CREEM, it's a very open one."
- 10:50: "The main challenge is build an agent people would pay for. Use that and heavily consider grading criteria."
- Team of 3, coding is split. The owner's usage limit is close: **the main build is handed to a teammate**. Everything needed to continue lives in this file and `docs/RESEARCH.md`.

Judging criteria, word for word (main track, 20 each): Technical execution ("does it work, is the code solid?") · CREEM + Keenable integration ("are both tools central to the product?") · Business logic ("would someone pay for it, does the pricing make sense?") · Creativity ("how original is the idea?") · Demo ("does it run?").
Event type: product-first with a stage pitch. Round 1 is 1:30 pitch+demo + 1:30 Q&A; finals are 2:30. Judges score the live presentation, not the video.

Research: `docs/RESEARCH.md` (Keenable, CREEM, Verda and 3D facts with sources).

### What the sponsor said
| What they said | Who, when | What it means for us |
| --- | --- | --- |
| Agents that set up and optimise stores so founders grow revenue "without growing headcount" | Gabriel Ferraz, CREEM CEO, tech.eu 2026-09-17 | CREEM likes agent-run merchant work, credits and metering more than raw agent payments |
| Pricing Lab / add-payments agent / agent that sells to agents | CREEM, hackathon brief | Inspiration only; other teams will build these |
| (Questions for the 10:30 CREEM and 11:30 Keenable workshops are in the chat log; paste answers here) | | |

### Proof per criterion
| Criterion or requirement | What the judge must see | Proof (screen, test or file) | Status |
| --- | --- | --- | --- |
| CREEM central | A real CREEM checkout or credit debit inside the core flow | tbd once the idea is chosen | |
| Keenable central | Live Keenable results driving what is shown | tbd | |
| Verda runs it | A Verda service on the critical path (Inference API at minimum) | tbd | |
| 3D | The wow screen | tbd | |

### Wow screen
3D, required by the owner. Chosen with the idea.

## Clock (EET, dev started 09:30, T = 8.5 h)
| Phase | Until |
| --- | --- |
| Decide (idea chosen by owner) | 11:00 |
| Wow lane started (a 3D scene that moves, on stub data) | 11:15 |
| Scaffold and first slice passes `verify.sh` | 11:45 |
| UI brief written (`parallax-domain`) | 12:15 |
| Wow spike passed | 12:15 |
| Wow rung 1 finished | 12:30 |
| **Freeze** (idea, scoring, numbers) | 15:00 |
| Wow feature freeze (polish and bugs only) | 15:30 |
| Proof done; presentation and polish only | 16:45 |
| Video recorded, uploaded to YouTube, submitted | 17:30 |
| **Deadline** | 18:00 |

## Built and verified
- Nothing yet.

## Next
1. Owner picks the idea; write it here with the success test and kill criteria (S).
2. Redeem keys into `.env` (not committed): `KEENABLE_API_KEY` (promo [promo code removed]), CREEM test key or a keyless sandbox store (promo [promo code removed]), Verda inference key (promo [promo code removed]) (S).
3. Ask Keenable (the Keenable team or at the 11:30 workshop) to enable Time Machine if the idea needs it (S).
4. Split lanes per person in `CONTRACT.md` (S).

## Known issues
- Keenable Time Machine: NOT enabled for our org (checked 10:45, "Feature not enabled"). Email support@keenable.ai / ask George. Workaround: `/v1/search` with `published_before/after` works today.
- Keenable SELECT has no REST-with-key path (MCP or x402 only).
