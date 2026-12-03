# Tervas on Verda

Tervas is a business-verification (KYB) agent: before a payment provider, merchant-of-record or neobank onboards a business,
it reads the company's web history (Keenable Time Machine), flags what changed, looks the firm up on the regulator's register,
and writes a dated, sourced risk memo. Each check is paid in CREEM credits. **Every judgement in that chain is made by a model
on Verda Inference**; Keenable supplies the evidence and CREEM the billing.

## What Verda runs (on the critical path of every check)
| Step | What the model does | Call | Why on Verda |
| --- | --- | --- | --- |
| Read each capture | Turns each archived homepage (any language) into facts: company name, business line, address, team, policies | JSON mode, per capture | Structured output on an OpenAI-compatible API; EU (Helsinki) hosting for KYB data |
| Compare captures | Groups business lines across years and decides what is a real change (MBA school → domain for sale → crypto trading) vs wording | JSON mode, temperature 0 | Deterministic grouping (fixed in run 2) |
| Gloss | Short English for non-English before/after text, only when needed | JSON mode | Same endpoint, no second vendor |
| Adverse media | Reads search hits and says which concern this firm, with severity | JSON mode | Same |
| Register lookup | Decides jurisdiction and whether the business needs a licence, then reads the register page | JSON mode | The agent picks its own next step from what it found |
| Memo | Writes the analyst memo that cites every finding by id; never a verdict | Chat | Plain-language output the analyst signs off |
| After approval | Classifies a Keenable Monitors page change (business line, name, address, policies, or nothing) | JSON mode | Same model judges onboarding and monitoring |

Model: `deepseek-4-1-flash-1017` (`VERDA_MODEL`), endpoint `https://inference.verda.com/v1`.

## Measured (92 real check runs from run 2 and its re-runs, `evidence/runs/*_2026120311*.json`)
| | Mean | Median | Max |
| --- | --- | --- | --- |
| Verda prompt tokens per check | 9,398 | 7,649 | 26,116 |
| Verda completion tokens per check | 1,929 | 1,644 | 4,156 |
| Our total cost per check (Keenable + Verda) | €0.12 | €0.12 | €0.21 |

Price per check €1.50 → about 92 % margin. Verda cost uses Verda's list prices for `deepseek-4-1-flash-1017` (USD per 1M tokens: $0.075 input, $0.003 cached input, $0.30 output), read at server start (`server/clients/usage.ts`, `verdaPriceSource` on each run); at those prices Verda is under €0.01 of a check, the rest is Keenable.

Evaluation (`evidence/README.md`): on 63 real firms, 33 / 33 UK FCA-warned firms were escalated for review vs 4 / 30 licensed fintechs.

## Process: idea → prototype (2026-12-03)
- **10:58** Idea chosen: a KYB agent priced per check, built on all three partners. Verda for every judgement step because a risk memo must be reproducible and hosted in the EU.
- **11:15** First slice: Time Machine captures → Verda facts → flags → memo → CREEM credit debit (`verify.sh`).
- **12:01** Prompt-injection hardening: all site text reaches Verda inside delimiters with a per-request nonce, stripped of look-alike tags (sites are hostile input).
- **12:22** Rate limits: a shared limiter for Keenable and Verda, 429s retried after the server's wait hint, failures recorded on the check (never silently "no findings").
- **12:26** Run 1 of the evaluation (63 firms). Errors found by reading the runs: address granularity, non-deterministic business grouping, fines titled as warnings.
- **13:45** Run 2 after the fixes: 33 / 33 vs 4 / 30 escalated.
- **14:20** The agent's own follow-up: regulator register lookup, so the memo no longer asks a human to do what the agent can.

## What we would run on Verda next
- **Serverless containers / an instance in Helsinki** for the API itself, so the whole service, not only the models, is on Verda (EU data residency is a buying criterion for neobanks).
- A larger model (`kimi-k3-1-pro`) for the memo only, with the fast model for the many per-capture reads.

## Discord summary (to post in the Verda channel)
> **Tervas**: a KYB agent that reads a company's web history like tree rings. Verda Inference makes every judgement: reading each archived capture (any language), deciding what really changed, picking which regulator register to check, and writing a dated, sourced memo an analyst can sign. 33 / 33 FCA-warned firms escalated vs 4 / 30 licensed fintechs on 63 real firms; ~€0.12 cost per €1.50 check. Write-up: https://github.com/itswinther/arctic-express/blob/main/docs/VERDA.md
