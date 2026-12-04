# Wow lane state (mik's Forest + Wow lead, train round 2026-12-04)

Lead rules: the task brief from mik (09:45) in the lead session; ownership and clock in docs/STATE.md "Train round". Browser checks headless only. Commit only web/src/wow/**, web/public/wow/**, docs/parallax/wow-*.

## Built and verified (10:05)
- Forest rung 1 on the fixture (commits 12da637, d4fc8ca, ff16d9a):
  - `web/src/wow/forest/`: `types.ts` + `store.ts` (the lane interface, lead-owned), `index.tsx` (screen, default export), `fixture.ts` (29 trees from evidence/eval-202612031100.json + data/cases; ring dates of evaluated firms spread evenly; watched merchants and alerts hand-written), `dev.html`/`dev.tsx` (dev harness until /forest is mounted).
  - `world/`: instanced trees (9 draw calls at 200 trees, `?forestTile=200`), scars on the bark, groups (watching front, cases, licensed grove, warned grove) with captions, camera rig, fly-in on select then `arrive`, live scars from `liveScars` (`?livetest[=medium]`).
  - `ui/`: data loader (fixture first, then /api/forest + /api/watchlist, SSE after watchlist 200), HUD, hover tooltip, alert rail with the 72 h clock + Review, LIVE line, page ⓘ, phone bottom sheet, click → /wow?case=<id> when it is a served case, else a card.
- /wow judge fixes (d4fc8ca): clickable Compare, scars at rest, no stray 2018-06-22, ruler to 2026-12, one date per finding, first frame ~0.4 s, phone layout. Gate PASS with 33 steps.
- Gate `docs/parallax/wow-gate/forest-1`: all ok (motion 1227 ms, 17-step path) except console 404s from /api/forest and /api/watchlist, which the server does not serve yet (winther's lane; asked in thread 2026-12-04-train-round-task-split).

- 10:25 pass 2 from mik's own test (0d426ff): companies sidebar by group (filter, hover = focus, click = fly-in + card); ↑↓ choose, ←→ groups, Enter opens the rings at /wow?case=<id>&play=full&from=forest (whole log ring by ring, "← Forest"); clicks on a scar band keep the card; captions readable from any angle; card: findings, Open rings, Check again now (notice: 1 check credit, €1.50 from CREDIT_PACK) → /cases/new?domain=, Watch this merchant · €0.50/month (POST /api/monitors, enabled only on API data), "Check your whole merchant list →" /sweep. Fixture: 63 trees, real ring dates; the 63 evaluated runs are static at web/public/wow/runs/ (copied from evidence/runs) and /wow loads them. Gates: tree-2 PASS; forest-2 all ok but the 2 API 404s. Store gained focus/openRequest.

- 11:35 Forest RUNG 2 verified on real data (local): /forest on GET /api/forest (82 trees) + /api/watchlist + SSE. "Watch this merchant" on holvi.com → POST /api/monitors 200 (real Keenable monitor mon_17014bdf…, holvi.com in Watching). Dev replay POST /api/monitors/holvi.com/replay → SSE alert → rail "Site changed after approval", 72 h clock 71:59:58, LIVE line, holvi 12 → 13 captures; no console errors (docs/parallax/wow-gate/rung-2-live/). Undo for rehearsals: DELETE /api/monitors/holvi.com (dev). Hand-over forest → /wow (Enter, Enter) with the camera record HANDOVER_KEY (a3c5530); /wow opens on the whole tree with a "Scroll to cut the log" arrow (c62a62a). /forest mounted + Forest in the site TopBar (9024b54, mik's direct ask). Open: ~430 ms black veil at the seam (new WebGL context), captions sometimes behind trees.

## Waiting on other lanes
- winther: /cases/new?domain= prefill; what POST /api/monitors needs (auth?); GET /api/forest, /api/watchlist, SSE /api/watchlist/events, POST review (contract on main); the /forest route + nav link.

## Next (rung 2 done 11:35; now)
0. /wow search box on bare /wow (winther's request via mik; TREE worker, ~12:30); then 13:00 judge + critic.
1. When the routes land: re-run the gate (below) until PASS; run `?livetest` against the real SSE stream and Review endpoint; demo: flip the Kuusela Oak Works demo merchant, its tree scars live.
2. When /forest is mounted: gate `http://localhost:5173/forest?quality=high` instead of the dev harness.
3. 13:00: parallax-judge (cold) + parallax-critic (informed) on the deployed app against the new criteria, headless; save reports word for word to docs/parallax/judge-report-<n>.md / critic-report-<n>.md.
4. Rung 3 stretch only after rung 2 passes: roots from sharedIds, compare on one time axis.

## Commands
- Dev server: reuse :5173/:8787 if listening; else `npm run dev` (and stop only what you started).
- Forest gate: `node docs/parallax/wow-gate.mjs --url "http://localhost:5173/src/wow/forest/dev.html?quality=high" --out docs/parallax/wow-gate/forest-<n> --channel chrome --viewport 1440x900 --steps docs/parallax/wow-forest-steps.json`
- Tree gate: `node docs/parallax/wow-gate.mjs --url "http://localhost:5173/wow?case=v_shumbazs.com_202612031019&quality=high" --out docs/parallax/wow-gate/tree-<n> --channel chrome --viewport 1440x900 --steps docs/parallax/wow-steps.json`
- verify.sh can fail on other sessions' uncommitted server edits in this shared checkout: check HEAD + your files in a throwaway `git worktree` (symlink node_modules and .env) before committing.
- Workers: general-purpose agents on opus told to read .claude/agents/parallax-wow.md; WORLD owns forest/world/**, INTERACTION forest/ui/**, TREE-FIXES web/src/wow/*.
