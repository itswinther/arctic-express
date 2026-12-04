# Claims

Every claim a judge will see (README, pitch, VERDA.md, screens), with its exact wording and what backs it. If a claim has no row, it is not allowed.

| # | Where it appears | Exact wording | Source (file, run or sentence) | Checked by, when |
| --- | --- | --- | --- | --- |
| 1 | Proof screen, README, pitch, VERDA.md | "33 of 33 regulator-warned firms were escalated for review" | `evidence/eval-202612031100.json` (labels: UK FCA warning list, `data/labelled/firms.json`) | orchestrator, 16:10 |
| 2 | Proof screen, README, pitch | "4 of 30 legitimate (licensed) fintechs were escalated" | same file; the 4 listed in `evidence/baseline-age.txt` | orchestrator, 16:10 |
| 3 | README, pitch | "Without adverse media … any finding on 31 of 33 warned vs 6 of 30 licensed"; "17 of 33 reach Escalate" | `evidence/README.md` (history-only and no-adverse-media recounts of run 2) | orchestrator, 13:30 |
| 4 | README, pitch | "4 of 20 young legitimate firms escalated, all on site age alone" | `evidence/control-202612031238.json`; RDAP dates in `docs/HANDOFF-M6.md` Results | orchestrator, 16:00 |
| 5 | README, pitch | "'younger than 6 months' … 29 of 33, 0 of 30, 9 of 20; misses the 4 warned firms on old domains" | `evidence/baseline-age.txt` from `evidence/baseline_age.py` | orchestrator, 16:10 |
| 6 | README, pitch | "shumbazs.com 5 of 5 identical" | `evidence/repeat-202612031243.json` | orchestrator, 16:00 |
| 7 | README | "holvi.com register authorised 2 of 3 before the register fix, 5 of 5 after" | `evidence/repeat-202612031243.json`, `evidence/repeat-202612031257.json` | orchestrator, 16:00 |
| 8 | Opening, pitch | "shumbazs.com was an MBA education business in 2018, a domain for sale in 2024, and since June 2026 a crypto investment trading business" | `data/cases/v_shumbazs.com_202612031019.json` (flags F0 2024-11-03, F1 2026-06-19; capture text "This domain name is for sale") | UI lane, 15:40 |
| 9 | Opening | "Read from 8 captures of its website by Keenable Time Machine, for one CREEM credit" | same case: 8 layers, `historySource: time-machine`; `CREDITS_PER_VERIFICATION` in `shared/contract.ts` | UI lane, 15:40 |
| 10 | Pitch | "FCA warning 2026-11-26" / register "on the warning list" | case flags F3/F4; register step `server/register.ts`, repeat runs | orchestrator, 16:00 |
| 11 | Working view, pricing, README, pitch | "€1.50 per check", "Buy 20 for €30" | `CREDIT_PACK` in `shared/contract.ts`; `docs/PRICING.md` | orchestrator, 16:10 |
| 12 | README, pitch, VERDA.md | "about €0.12 our cost per check (max €0.21)", "Verda under a cent" | `docs/VERDA.md` measured table, 92 runs `evidence/runs/*_2026120311*.json`; list prices `server/clients/usage.ts` | orchestrator, 16:10 |
| 13 | VERDA.md | "9,398 prompt / 1,929 completion tokens per check (mean)" | same 92 runs | lane A, 14:00 |
| 14 | README, pitch | "Every judgement step is a Verda Inference call" | `server/pipeline.ts` (extract, compare, grouping, adverse media screening, register, memo all via `server/clients/verda.ts`) | orchestrator, 16:10 |
| 15 | README, pitch, screens | "A person decides"; "never rejects anyone" | Decision buttons are the analyst's; memo prompt forbids approve/reject (`server/pipeline.ts` memo prompt); rule-based risk band | orchestrator, 16:10 |
| 16 | README, pitch | "refunded if the check fails" | `server/credits.ts` refundVerification; test `server/credits.test.ts` | lane B, 13:00 |
| 17 | README, pitch | "approved merchants are watched afterwards through Keenable Monitors, billed through CREEM" (usage meter, one event per merchant per month) | `server/monitors.ts`, `server/billing.ts`; tests `server/monitors.test.ts` | lane B, 14:30 |
| 18 | Pitch | "Site text only reaches the model inside random per-request delimiters, with look-alike tags stripped; unit-tested" | `server/sanitize.ts`, `server/sanitize.test.ts` | lane A, 13:00 |
| 19 | README | "CREEM is in test mode" | `.env` CREEM_API_BASE = test-api; smoke "CREEM checkout: creem.io/test/…" | orchestrator, 16:10 |
| 20 | README | "No key needed to open the screens" | clean checkout with no `.env`: /, the case, /proof and /wow render with 0 console errors (16:10) | orchestrator, 16:10 |
| 21 | Pitch (finals) | "within seconds the case gets 'Site changed after approval' … Scheduled checks arrive by signed webhook" | `evidence/monitor-live-202612031409.json` (`evidence/run-monitor-live.sh`): 3 of 3 rounds recorded the change within 8 s of the flip, 2 via Check now, 1 via the signed webhook through hooks.tervas.app; no webhook was refused | orchestrator, 16:20 |
| 23 | Pitch | "9 of 9 real Verda runs ignored planted instructions and kept the FCA warning" | `evidence/injection-202612031410.json` (`evidence/run-injection.ts`) | orchestrator, 16:15 |
| 22 | Pitch | "eight years of its website" | first capture 2018-06-22 to 2026 | orchestrator, 16:10 |
| 24 | README (train round) | "Pages 9 → 16" | route paths in `web/src/app/App.tsx` at tag `ground-hack` and on `main` (the `/pilot` alias and `*` not counted) | README session, 2026-12-04 17:55 EET |
| 25 | README (train round) | "API endpoints 19 → 41" | route registrations in `server/index.ts` (19 at the tag, 32 now) plus 9 in `server/accounts.ts` | README session, 2026-12-04 17:55 EET |
| 26 | README (train round) | "Unit suites run by verify.sh 12 → 24" | `step "unit: …"` lines in `verify.sh` at the tag and on `main` | README session, 2026-12-04 17:55 EET |
| 27 | README (train round) | "+19,932 / −621 lines in 115 files, 59 commits (at 13e5498)" | `git diff --shortstat ground-hack 13e5498 -- server web/src shared verify.sh tools`; `git rev-list --count ground-hack..13e5498` | README session, 2026-12-04 17:55 EET |
| 28 | README (train round) | "a forest of 83 companies" | `GET https://tervas.app/api/forest`: 83 trees (29 warned, 29 licensed, 19 young licensed, 5 cases, 1 watching), read 17:55 EET | README session, 2026-12-04 17:55 EET |
| 29 | README (train round) | "Still open: the public forest watches one merchant and has no open alert; the cut log's time axis ends on a 2027 tick" | `GET https://tervas.app/api/watchlist` (1 merchant, 0 alerts); `docs/media/readme/tree-compare-1440.png` | README session, 2026-12-04 17:55 EET |
| 30 | README (train round) | the "found at 12:15, fixed the same afternoon" table | `docs/parallax/judge-4.md`, `docs/parallax/critic-4.md`; commit messages of `77a2c83`, `7b6e0a4`, `42eb8da`, `b55e6de`, `0543301`; the fixes visible in `docs/media/readme/*.png` (live site, 18:00 EET) | README session, 2026-12-04 17:55 EET |
| 31 | README (train round) | "our clearest case of a business line changing" (hero caption) | `evidence/eval-202612031100.json`: shumbazs.com is the only one of the 63 rows with a `business_change` finding (two, both high) | README session, 2026-12-04 18:05 EET |
