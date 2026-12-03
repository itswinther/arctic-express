# Handoff to the M6 laptop (written 14:35 EET)

The M6 takes the heavy, long-running work. The owner's laptop keeps the orchestrator (screens, contract, integration, judge and critic runs).

## Before you start (the person, 5 minutes)
1. `git pull` on main (must include commit `2a40174` or later), then `npm install`.
2. Your `.env` needs these filled (get the values from the owner over a private channel, never through git or a shared chat):
   `KEENABLE_API_KEY`, `VERDA_INFERENCE_API_KEY`, `CREEM_API_KEY`, and add `ALLOW_EVAL_OVERDRAFT=1`.
   Leave `PUBLIC_SITE=off`. Do **not** add `CF_TUNNEL_TOKEN` and do not run `cloudflared` until the owner says so (see Part 4).
3. `bash verify.sh` must print PASS.
4. Open Claude Code in the repo folder and paste the prompt below.

## Prompt to paste into Claude Code on the M6

```
You are running evaluation jobs for Tervas, a business-verification (KYB) agent, in this repo. Read CLAUDE.md first.
Rules: never edit files outside the ones named below; never change server/, web/src/ (except web/src/wow/** if
the owner asks), shared/, data/ or docs/ (except docs/HANDOFF-M6.md "Results"); never commit .env; commit only the
evidence files named below with `git commit -- <paths>`; push only when a part is finished, after `git pull --rebase`
(if the pull shows a conflict, stop and tell me, don't resolve it yourself).

Part 0. Start an API with no auto-restart on port 8788 in the background and leave it running:
  PORT=8788 npx tsx server/index.ts
Check it: curl -s localhost:8788/api/health must print {"ok":true,"historySource":"time-machine"}.

Part 1. Control evaluation (about 10 minutes). Run:
  EVAL_CONCURRENCY=2 npx tsx evidence/run-eval.ts --new --firms data/labelled/firms-young.json --prefix control --api http://localhost:8788
It prints one line per firm and a summary. If it stops early, run the same command WITHOUT --new to resume. If rows end
with ERROR, run it once more WITHOUT --new and WITH --retry-errors. It must never write evidence/eval-*.json (that file
feeds the proof screen); it writes evidence/control-<time>.json. When all 20 rows are done, report: how many of the
20 legitimate young firms ended no_findings / review / escalate, and for every escalate the flag kinds with severity.
Commit: evidence/control-*.json and the new files in evidence/runs/ with message
"Control run: 20 young legitimate firms (firms-young.json)". Push.

Part 2. Repeatability (about 6 minutes). Run:
  npx tsx evidence/run-repeat.ts --api http://localhost:8788 shumbazs.com:5 holvi.com:3
Report the printed lines (band, Business line, register, seconds per run). Commit evidence/repeat-*.json with message
"Repeat runs: shumbazs.com x5, holvi.com x3". Push.

Part 3. Stop the API from Part 0. Paste both reports back to me in full.
```

## Part 4, later, only when the owner says: the M6 becomes the demo machine
The wow screen runs at 120 fps on the M6 and 9 fps on the owner's laptop, so the live demo and the public site should run here.
Steps (the owner's session will give the exact go): stop `cloudflared` on the owner's laptop first (two connectors would split
traffic between two machines), then on the M6: `npm run demo` (builds and serves the app on :8787 without auto-restart),
add `CF_TUNNEL_TOKEN` to `.env`, run `cloudflared tunnel --no-autoupdate --protocol http2 run` with `TUNNEL_TOKEN` set from it,
and the owner sets `PUBLIC_SITE=on` in the M6's `.env` when they decide the site goes public.

## Results
(the M6 session pastes its two reports here, or they go back to the owner in chat)

**M6, 14:50 EET.** Parts 0–3 done; API on :8788 stopped. Commits `e3b190f` (control) and `3024a26` (repeat).

**Setup notes**
- `bash verify.sh` **FAILs on the M6**: all unit tests pass, but `tools/smoke.sh` builds broken JSON under macOS bash 3.2 (Verda chat, Keenable fetch, Time Machine fetch, CREEM checkout all 400 "invalid JSON"). The same calls sent directly work. Needs a fix before Part 4 (build bodies in a variable, or run the script with zsh).
- The first CREEM key handed over was a **live** key (works on api.creem.io, 401 on test-api). Removed; the M6 now has a `creem_test_` key that works on test-api. The eval never touches CREEM (`local-eval` ledger).

**Part 1: control, 20 young legitimate firms** (`evidence/control-202612031238.json`): **7 no_findings, 9 review, 4 escalate**; 0 incomplete, 0 errors.
- Escalate, all `young_site:h` only: boat.dev (4 caps), dreamscalelabs.com (3), halmoslabs.com (4), godhands.ai (5).
- Review: incard.com policies_missing:m · atoa.me no_history:m, policies_missing:m, adverse_media:l · nsave.com team_removed:m, adverse_media:l · wealthvector.com young_site:m, policies_missing:l · fastshift.co.uk policies_missing:m, adverse_media:m, adverse_media:l · asakana.co young_site:m, policies_missing:l · capveon.ai young_site:m · covera-agents.com young_site:m · herdr.dev policies_missing:m, adverse_media:l.
- No findings: nogginmobile.com, katanox.com, myquartz.ai, finmo.net, armadillopay.com, usecollarai.com, gethesperai.com.

**Part 2: repeat** (`evidence/repeat-202612031243.json`)
- shumbazs.com ×5: identical every time. Escalate; Business line Failed (2024-11-03 high, 2026-06-19 high); register warning (UK FCA). 18.1 / 14 / 14 / 14 / 14 s.
- holvi.com ×3: band no_findings and Business line Passed every time, but **register authorised, authorised, then not_found** (FIN-FSA; EBA). 16 / 10 / 10 s. Suspected cause: the register status comes from search hits, and a run without a matching hit falls through to `not_found` (`server/register.ts:354`). Suggestion: cache the register result per domain for 24 h, keeping "authorised" once found; label a miss "No register match found" rather than "Not found"; freeze the hero cases for the demo.

**Independent cross-check of the control labels** (no Keenable, so not circular)
- YC Fall 2026 batch confirmed on ycombinator.com for all 10 of half B.
- Domain registration dates (RDAP, the registries' own record) for the 4 escalated firms: boat.dev 2026-09-10, godhands.ai 2026-09-16, dreamscalelabs.com 2026-07-05, halmoslabs.com 2026-06-10. **So young_site is factually correct**: they really are 3–6-month-old sites. Whether age alone should escalate is a policy choice, not a bug. Suggest stating "4 of 20 brand-new legitimate firms escalated on age alone" in the README next to run 2, plus the pitch line "brand-new sites go to a human; the agent never declines anyone".
- Other half-B domains: capveon.ai 2026-07-01, covera-agents.com 2026-06-17, herdr.dev 2026-03-27, gethesperai.com 2026-03-17, usecollarai.com 2025-08-14.
- Half A (FCA/MFSA firms) is still backed only by trade-press announcements. The FCA register web page is JavaScript-rendered (plain fetch and Keenable fetch both fail), so confirming the FRNs needs the FCA register API (free key: register.fca.org.uk/Developer). Companies House name search gives a matching active company for nsave (NSAVE LTD, inc 2022-09-05), Katanox (KATANOX FINANCIAL TECHNOLOGY LTD, inc 2022-10-17), WealthVector (WEALTHVECTOR LIMITED, inc 2025-07-10) and Incard (INCARD LTD, inc 2020-12-09). The other top hits are same-name companies and prove nothing.

**M6, 15:00 EET: fixes (asked for by the teammate)**
- `tools/smoke.sh`: JSON bodies are built in `$req` outside `"$(...)"`; `bash verify.sh` now PASSes on the M6 (smoke 8/8, CREEM in test mode).
- Register flip fixed in `server/register.ts` `runRegisterStep`: a "no match" or a failed lookup is retried once; if it persists, a positive reading (authorised or warning) from the last 24 h is shown with its own read date, and the event says this run's lookup missed or failed. With nothing remembered, a miss or failure is reported as it is. Wording: "No register match found … a search miss is not proof the firm is unlicensed" (summary), "No register match" (About panel). A live run before this fix also showed a second failure mode: the model call timed out (10 s), giving `not_checked`.
- Live after the fix, fresh server (`evidence/repeat-202612031257.json`): holvi.com 5/5 authorised, shumbazs.com 2/2 warning, bands unchanged. 3 new unit tests (16 register tests pass).
- Note: the retry adds up to ~10–18 s to a run only when the first lookup misses or fails. The memory is in-process, so it resets when the server restarts.
