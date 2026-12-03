# Build log: STRATA (working name)

Orchestrator: `docs/parallax/orchestrator-prompt.md`. Unattended: no (owner present).

## State
- 11:52 Setup and contract done. Dev server: `npm run dev` (web :5173, API :8787) started by the orchestrator. Browser: Playwright `channel: "chrome"` (Chrome 158). Contract: `shared/contract.ts` derivation types + `POST /api/credits/reset`.
- Builders: parallax-ui (screens), parallax-logic (lib, evaluation) spawned 11:55. Wow lane runs in the teammate's own session (not spawned here).
- Next: integrate builders' first returns; wow rung 1 gate + wow check 1 at 14:00.
- Open decisions: CREEM-backed balance for the demo (see Decisions 11:50); owner: can Keenable trigger a monitor on demand?
- Lead duties (ship-fast): Core via parallax-logic (core) agents, Evidence, Story (README, PITCH, VERDA.md, video plan). Push after every commit.

## Browser launch settings (everyone uses these)
- Playwright 1.65.2 from the repo: outside the repo use `NODE_PATH=C:/Users/casim/Projects/arctic-express/node_modules` or `createRequire('C:/Users/casim/Projects/arctic-express/node_modules/')`. Verified.
- `chromium.launch({ channel: 'chrome' })`. The bundled Chromium and `msedge` are not installed on this machine; do not use them.
- Demo viewport 1440 x 900 (`deviceScaleFactor: 1`); projector 1920 x 1080.
- page-checks.js and still screenshots: `reducedMotion: 'reduce'`. Wow screen, hero moment, presenter mode, judge's walk: motion on.
- Wow gate: `node docs/parallax/wow-gate.mjs --url http://localhost:5173/wow --out docs/parallax/wow-gate/rung-<n> --channel chrome --viewport 1440x900 [--steps docs/parallax/wow-steps.json]`. This machine is Windows (not the demo laptop, which is the teammate's Apple M6): run headless here, frame rate indicative only.

## Wow
- 11:30 Spike passed (teammate's lane, recorded in docs/STATE.md): tree + ring cross-section from fixture, 120 fps headed on Apple M6, gate 10/11 (favicon 404, since fixed).
- 11:45 Orchestrator screenshot of `/wow` (Chrome, headless, reduced motion): renders cryptobrokerscapital.com from the frozen cases as a sapling + glowing cross-section disc, 0 console errors. Lane not spawned by this orchestrator (teammate's session owns it).

- 3c5e92a (wow-lane): tree growth, scroll-to-cut cross-section, findings rail and evidence card (rungs 1-2 per its message). Not yet gated by the orchestrator.

## Decisions and events
- 11:44 Fresh start (no build log). Clock 11:44, ahead of the 12:00 setup slot.
- 11:45 Playwright bundled browser and Edge missing; Chrome channel works. Logged above.
- 11:48 Contract: added `CheckName`, `CHECK_ORDER`, `CheckResult`, `CheckRow`, `OpeningStory`, `EvalRow`, `EvalFile`, `ProofSummary`, `Derivations` (implemented in `web/src/lib/derive.ts`). "Raised a finding" defined as `riskBand !== 'no_findings'`, errored runs excluded from n and counted separately (fills a gap in brief section 4 row 3).
- 11:50 Server (Core lane's folder, done by the orchestrator because the reset in brief section 7 did not exist and the Core lane is idle): `POST /api/credits/reset` (dev only, 404 when NODE_ENV=production) restores a local-ledger customer to one pack; any `local-*` customer id now uses the local ledger, so the evaluation runs as `local-eval` and never touches the demo balance. Open: the demo balance is the local ledger until someone buys a pack through CREEM; after that it is a CREEM credit account, which the reset cannot restore (shows N → N−1 instead of 10 → 9).
- 11:52 Owner: "lots of credits on each challenge partner, don't limit the tests". Evaluation raised from 20 + 20 to 30 + 30 firms (minimum 20 + 20), concurrency up to 4; the cut "evaluation size 40 → 20" is removed from the cut line. The proof screen's link and sentence take n from the data, never "40" hard-coded.
- 11:52 Data note: frozen cases have one weak `business_change` (interactivecrypto.com: "crypto price data → crypto information site"); the other warned firms are `young_site`. parallax-logic is told to look for a stronger business-change case during the evaluation and freeze it (new files in `data/cases/` only, via the Core CLI `--save`).
- 11:58 Owner additions (verbatim intent): this session is also the ship-fast lead (Core → parallax-logic, Evidence, Story per ship-fast phases 4–5); after every commit `git pull --rebase` + push to origin/main (never force, never .env). Tasks: (1) before 13:00 strip "<site_content>", "</site_content>", "<case_data>", "</case_data>" from all site-derived strings in server/pipeline.ts before prompts, re-run verify.sh; (2) 13:30–14:15 Keenable Monitors on Approve (POST /v1/monitors on the homepage, "Watching since <date>", details in ⓘ), POST /api/webhooks/keenable with fail-closed signature check adding a dated "Site changed after approval" finding, dev-only replay of a recorded monitor.page.changed; placed on the cut line right after "1920 viewport tuning"; ask owner first whether Keenable can trigger a monitor on demand; (3) 16:00–16:45, never cut: docs/VERDA.md one page + 3-minute Verda talking points in docs/PITCH.md, tell owner when pushed; (4) CREEM test store expiry note in STATE Known issues, stay in test mode.
- 11:58 Cut line now: 1920 viewport tuning → Keenable Monitors → the decision audit line → live growth on the working view → "Store policies" check. (Evaluation size cut removed at 11:52.)
- 12:05 Owner: the teammate works only on the wow screen; all other work stays in this session. When the owner's usage runs out, the owner switches to the teammate's session: that session resumes from this log (orchestrator step 0), so the State section must stay current after every integration and be pushed.
- 12:10 Security review: unsafe href scheme in `web/src/wow/Hud.tsx:200` (Wow lane's file, not edited here). Request filed in STATE; Core lane to drop non-http(s) source URLs server-side.
- 12:20 Owner task 1 done (afae987): `server/sanitize.ts` strips the four delimiter tags (case/whitespace/attribute-insensitive, repeated) and wraps all untrusted text in the four model prompts (facts, business, adverse, memo); previously the tags were named in system prompts but never used. verify.sh PASS; holvi.com live 13.3 s, no_findings, 12 captures, EUR 0.119.
- 12:22 Core follow-up spawned: charge at run start (hero moment shows 10 → 9 at 0:00) with refund on error, 402 at zero for local-demo (local-eval exempt in dev), CLI defaults to local-eval, runs map eviction, search-operator stripping, NFKC/zero-width/HTML-escaped tags, non-http(s) URLs dropped.
- 12:28 Keenable Monitors on-demand test (owner asked): docs list `POST /v1/monitors/{id}/trigger` ("Run a monitor now"; 409 while a run is in progress). Tested live on our org: page monitors are enabled; create (201) runs a baseline at once; trigger → run completed in ~2 s; on a page whose text changes (random.org) runs 2 and 3 returned `changes.changed: true`, version 2 → 3, `diff {previous_at, ratio 0.044, added, removed}`; `GET /monitors/{id}/versions` lists them; poll `GET /monitors/{id}/runs/{run_id}`. httpbin.org/uuid (JSON) showed no change. `notified: false` without a webhook; webhooks need a public https URL (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature: v1,<base64 HMAC-SHA256 of id.timestamp.body>` keyed by base64 part of `whsec_` secret, returned only at create). Test monitors deleted.
