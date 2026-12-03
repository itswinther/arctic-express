# Wow lane fixes from judge and critic run 1 (paste into the teammate's wow session)

Approved by the owner at 14:45. The wow feature freeze is 15:30; these are fixes, not features, so they fit the
15:30–16:30 bug window too. Only `web/src/wow/**` changes. Run `bash verify.sh` before committing; commit locally with
explicit paths; do not push. Evidence: `docs/parallax/judge-report-1.md` §3–6, `docs/parallax/critic-report-1.md`,
screenshots in `docs/parallax/critic-screens/run1-*`.

Do them in this order, one commit each, and re-check the screen after each one at 1440×900:

1. **Debug-looking readouts.** The cursor shows "0.50, 0.50" / "0.51, 0.27" coordinates and a bracket cursor over the year
   labels after the cut (judge: "read as leftover debug text"). Either remove them, or replace the numbers with something
   true: the date of the ring under the cursor ("2024-11-03"). Never raw coordinates.
2. **Duplicate block.** After the cut, the capture / ring / "Site said" block at the bottom right repeats what the scar
   panel says. Remove it, or show it only while no scar is selected.
3. **Branches over the header.** The tree's branches draw over "Back / See the proof" at the top left (judge
   `run1-06-wow-click.png`). Keep the scene below the header area, or give the header a solid backing.
4. **Findings rail order.** Sort by date, oldest first (judge saw 11-30 above 11-26).
5. **Scar visible at rest.** At rest the tree shows no scar until the judge scrolls (critic). Start with a partial cut
   that shows the glowing scar ring, or a short automatic cut (≤1.5 s) on load that stops on the scar ring.
6. **Loader.** 4–11 s of loader and a black first frame on an integrated GPU (gate rung 3: "scene moves within 3000 ms"
   failed). Show the scene's first frame (rings drawing in) within 1 s and load the rest after it; start loading the
   wow chunk from the opening screen (prefetch) so the click is instant. The demo runs on the M6, but judges may open it
   on any laptop.
7. **Compare makes no contrast.** holvi.com (12 rings, nothing above low) and shumbazs.com look nearly the same; the
   point is only in the labels. Make the picture say it: the calm tree's rings even and grey, wide and old; the scam's
   tree visibly younger (thinner, fewer rings) with its scar ring glowing.
8. **Cold `/wow` without `?case`** opens interactivecrypto.com (`web/src/wow/index.tsx:41` picks the highest score).
   Default to the opening's case, shumbazs.com (`v_shumbazs.com_202612031019`).

9. **Open a live run by id (added 15:45).** Presenter step 3 should show the case just run live in step 2. Today
   `web/src/wow/index.tsx` looks `?case=` up only in the frozen list from GET /api/cases, so a live id falls back to
   another company. When the id is not in that list, fetch `/api/cases/<id>` (it already serves persisted live runs).
   Then tell the owner's session, which flips `WOW_LOADS_RUN_BY_ID` to true in `web/src/app/presenter.tsx`.

Keep, so fixes don't break them: the glowing orange scar ring on the cut cross-section (the critic's "strongest image in
the build"), the scar click showing dated before/after text "Captured by Keenable Time Machine", and the 20-second path.
