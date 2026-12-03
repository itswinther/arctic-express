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
