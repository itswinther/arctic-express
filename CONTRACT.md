# Contract: lanes, folders, interfaces

Read `docs/STATE.md` first. Types live in `shared/contract.ts`. Product name: Tervas (tervas.app), chosen 14:05; was the placeholder "STRATA".

Run: `npm install`, then `npm run dev` → web http://localhost:5173 (API on :8787, proxied under `/api`). Check: `bash verify.sh`.

## Rules for every lane
- Write only in your own folders. Need something from another lane? Stub it on your side and add a line under "Requests between lanes" in `docs/STATE.md`.
- Never edit `shared/contract.ts`, `package.json` or configs: ask the lead. The lead installs packages.
- Commit only your own paths: `git add <your folders> && git commit`, then `git pull --rebase && git push`. Small commits, message says what changed.
- Never commit `.env`, keys, or local paths. Never stop a server you did not start.
- The demo never depends on a live call: screens and the wow scene must cold-open from `data/cases/*.json` (frozen real runs).

## Lanes

| Lane | Who | Owns | Model |
| --- | --- | --- | --- |
| Lead | the parallax orchestrator session (since 11:58; previous lead session stopped) | `shared/contract.ts`, `CONTRACT.md`, `docs/STATE.md`, `package.json`, configs, `verify.sh`, README, `docs/PITCH.md`, `docs/VERDA.md`; `web/src/main.tsx` handed to Screens | strongest |
| Core | parallax-logic (core) agents of the lead session | `server/**`, `data/cases/**`, `tools/smoke.sh` | strongest |
| Wow (world + interaction) | **teammate's own Claude session** | `web/src/wow/**`, `web/public/wow/**`, `docs/parallax/wow-steps.json`, `docs/parallax/credits.md` (append only) | strongest |
| Screens | parallax-ui (after the brief) | `web/src/app/**`, `web/src/screens/**`, `web/src/styles/**`, `web/public/` except `wow/` | strongest |
| Evidence | parallax-logic of the lead session | `evidence/**`, `data/labelled/**`, `web/src/lib/**` | strongest |

## Interfaces

**Core → everyone:** the HTTP API in `shared/contract.ts` (`Api`). Frozen verifications in `data/cases/<id>.json`, shape `Verification`. Live runs stream `AgentEvent` over SSE at `/api/verify/:id/events`.

**Wow lane:** `web/src/wow/index.tsx` default-exports the `/wow` route. It also exports, for the Screens lane and presenter mode:
```ts
export function CoreSample(props: {   // name kept from the spike; renders the company as a tree with growth rings
  verification: Verification        // layers oldest-first, flags; from /api/cases/:id or a live run
  focusFlagId?: string              // camera eases to this scar
  liveEvents?: AgentEvent[]         // when set, layers/flags appear as events arrive (hero moment)
  onReady?: (ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene }) => void
}): JSX.Element
```
Until Core commits real cases, build against a hand-written fixture in `web/src/wow/fixture.ts` that follows `Verification` exactly (2 trees: one clean company with ~20 calm rings, one with scars: young site, business change, address change, team removed, adverse media).
