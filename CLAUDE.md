# Tervas: working rules
- Read `docs/STATE.md` and `docs/parallax/build-log.md` (State) first. Check: `bash verify.sh` (must PASS before any commit). Commit locally with explicit paths only; never commit `.env`. Push to GitHub only when the owner says so or main is far behind (owner 14:10); never rebase a merge commit.
- Owner principles (decided today, check every change against them):
  - UI is very clean: value, state and one short label on screen; sources, method and definitions behind the ⓘ panel (11:18).
  - The agent never gives a verdict on a named company and never calls one "fraud"; a person decides.
  - Every number traces to a file in `evidence/` or `data/`; no invented numbers; failures are recorded, never shown as "no findings".
  - A real live demo, tested many times, with a fallback (12:06). The wow screen (3D tree rings) is never cut.
  - Improve everything judges would challenge; leave nothing out of scope unless necessary (13:58).
- Lanes and folder owners: `CONTRACT.md`. The Wow lane (`web/src/wow/**`) belongs to the teammate's session.
