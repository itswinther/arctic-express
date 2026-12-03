# Handoff 2 to the M6 (15:10): the heavy fixes and checks

The owner moved the CPU- and GPU-heavy work to the M6. The orchestrator's laptop keeps the server and screen fixes
(two agents are editing `server/**` and `web/src/**` outside `wow/` right now), the tunnel, and the README/pitch.

## Before you start (the person, 2 minutes)
1. In the repo on the M6: `git pull` (it must say "Fast-forward" or "Already up to date"; if it says "CONFLICT", stop and message the owner).
2. Stop any old API or Vite you still have running (Ctrl+C in their terminals).
3. Open Claude Code in the repo and paste the prompt below.

## Prompt to paste into Claude Code on the M6

```
You are working on Tervas on the M6. Read CLAUDE.md first and follow it (bash verify.sh must PASS before any commit; commit
locally with explicit paths; never commit .env; never rebase a merge commit). Push to origin/main after each part with
`git pull --no-rebase && git push` (a merge is fine, a rebase is not). Only edit the files named in each part.
If anything is unclear or a step fails twice, stop and write what happened under "## Results 2" in docs/HANDOFF-M6-2.md.

Part A, now until 15:30 (wow freeze), then the bug window to 16:30: the wow screen fixes.
Read docs/parallax/wow-fixes-1.md and do its 8 fixes in its order, only in web/src/wow/**, one commit each. After each
fix: run the app (`npm run api` in one terminal, `npx vite` in another, open http://localhost:5173/wow?case=v_shumbazs.com_202612031019
at 1440x900), look at it, and run the wow gate:
`node docs/parallax/wow-gate.mjs --url "http://localhost:5173/wow?case=v_shumbazs.com_202612031019" --out docs/parallax/wow-gate/fix-<n> --steps docs/parallax/wow-steps.json --viewport 1440x900 --channel chrome --headed`. The gate must PASS (it must also report "scene moves within 3000 ms"). Keep the glowing scar ring on the cut,
the scar click with dated before/after, and the 20-second path. Fixes 1-5 and 8 are small; 6 (loader) and 7 (compare)
are larger: if one is not done by 16:15, leave it and note it.

Part B, when the owner says the fixes from the owner's laptop are pushed (about 16:00): re-run the judge and the critic on the M6.
1. `git pull --no-rebase`, then `npm run demo` (builds and serves everything on http://localhost:8787, no auto-restart).
2. Reset the demo credits so the runs start at 20: `curl -s -X POST localhost:8787/api/credits/reset`.
3. Start the parallax-judge agent (it is in .claude/agents/): "Run 2, cold. URL http://localhost:8787. Chrome channel,
   1440x900, motion on. Save screenshots to docs/parallax/judge-screens/run2-*." Wait for it, then save its report
   unchanged as docs/parallax/judge-report-2.md.
4. Reset the credits again, then start the parallax-critic agent: "Run 2. URL http://localhost:8787. Read
   docs/parallax/findings-report-1.md first and check every finding marked fixed. Screens to
   docs/parallax/critic-screens/run2-*. You may spend one live credit through presenter step 2." Save its report
   unchanged as docs/parallax/critic-report-2.md.
5. Do NOT fix what they find (the owner decides). Commit the two reports and the screenshots, push.

Part C, after B: rehearse the live demo three times on the M6 and record the fallback video.
1. Reset credits. Open http://localhost:8787/?present in Chrome, full screen (1440x900 or the M6 screen).
2. Walk it with N exactly as docs/PITCH.md says (opening → live check on shumbazs.com → /wow → /proof), three times,
   resetting credits between takes. Note for each take: seconds until "Escalate" shows, seconds until /wow moves, any
   error or blank screen.
3. Record the best take with the macOS screen recorder (Cmd+Shift+5, record selected portion, the browser window) and
   save it as docs/media/demo-take.mov. If it is over 50 MB, keep it outside git and say where it is.
4. Write the three takes' timings under "## Results 2" in this file, commit (not the .mov if over 50 MB), push.
```

## Results 2
(the M6 session writes here)

**M6, Part A (wow fixes), 15:55 EET.** One commit each, each gate headed (chrome, 1440x900) PASS, `verify.sh` PASS; gate verdicts in `docs/parallax/wow-gate/fix-<n>/gate.json` (screenshots kept off git, ~13 MB per run).
- Fix 8 `179cd7a`: cold `/wow` opens shumbazs.com.
- Fix 1 `ff1c815`: no pointer coordinates; the crosshair shows only over a ring, labelled with its capture date.
- Fix 2 `9878b23`: capture / ring / "Site said" block hides while a scar's card is open.
- Fix 4 `9ac4c15`: findings rail sorted by date, oldest first.
- Fix 3 `1494371`: dark band behind the header; branches fade out under it.
- Fix 5 `870ac3a`: at rest the slice cuts itself out (1.5 s after growth) and stops on the first glowing scar ring; any input takes over.
- **Fix 9 works**: when `?case=<id>` is not in GET /api/cases, `/wow` fetches `/api/cases/<id>` and shows it (tested with the live run `v_gethesperai.com_202612031242`, not in the frozen list: opens Hesper AI, 7 rings). **Owner's session: flip `WOW_LOADS_RUN_BY_ID` to true.**
- Also (teammate): rings and scars fade with the readout instead of snapping (`b328acc`, earlier). An aurora was tried and removed (`ee293cb`); the scene is as before it.
- Fix 7 `6ce8a09`: on C, once the clean tree has grown, both slices cut out with every ring shown: the scars glow beside the clean company's calm grey rings. Not done as suggested ("scam tree visibly younger"): shumbazs.com was first captured in 2018, so drawing it younger would contradict its data.
- Fix 6 `21107c3` (partial): the first frame no longer waits for the bark textures; integrated/software GPUs (Intel, SwiftShader, llvmpipe, Mali, Adreno) get the low profile (no post-processing, dpr 1, one-shot contact shadow). Headless software GPU (worst case): 4 -> 20 fps, first motion 4.2 s (before: none within the test), still over 3 s there. M6: unchanged (1.4 s, 120 fps). **Not done, outside `web/src/wow`: prefetch the wow chunk from the opening screen** (e.g. `import('../wow/index.tsx')` in Opening's mount effect); owner's lane.
- `3bfdd55`: a ring click now also requires no pointer travel (r3f delta). The gate failed 2 of ~25 runs today because a scar was already open before its rail click; not reproduced in 8 traced runs (every selection came from the gate's own rail click). If the judge sees a card open by itself, that is this.

## Update from the owner's session (15:50) — read this after `git pull --no-rebase`
- The owner's server and screen fixes are pushed (findings-report-1.md "Status 15:50"). **Part B can start now**, after Part A's wow fixes 5–7 or at 16:15, whichever is first.
- `docs/parallax/wow-fixes-1.md` has a new **fix 9**: in `web/src/wow/index.tsx`, when `?case=<id>` is not in the GET /api/cases list, fetch `/api/cases/<id>` (it serves persisted live runs) so presenter step 3 can show the run just made. When it works, say so under Results 2; the owner's session flips `WOW_LOADS_RUN_BY_ID` in `web/src/app/presenter.tsx`.
- `tools/smoke.sh` step 3 was edited by the owner's session: Keenable's schema extraction sometimes answers `answer_error: summary_failed` with the page intact; the step now passes on the content and says so. Keep that when you touch the file.
- After pulling, restart your API (new routes: GET/POST /api/verify/:id/decision; checks now stream progress). Before Part B: `curl -s -X POST localhost:8787/api/credits/reset`.

## Update from the owner's session (16:25)
- Part A received, thank you: `WOW_LOADS_RUN_BY_ID` is now true (presenter step 3 shows the run just made), and the opening prefetches the wow chunk (fix 6's last piece).
- Also in this push: the ultrareview security fixes (public visitors get their own 3-check wallet, CREEM buyers are proven by a signed cookie, the public switch closes within 2 s). Local demo unchanged.
- **Start Part B now** (`git pull --no-rebase`, restart, `npm run demo`, reset credits). Then Part C.
