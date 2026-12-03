# Using this starter

A private template for a judged hackathon build, made to work with the `ship-fast` and `parallax-domain` skills (github.com/itswinther/parallax-skills). It holds the README a judge reads, the docs behind it and the checking scripts. App code is not included yet: pick the stack per event.

## Start a project from it

```sh
gh repo create <name> --private --template itswinther/hackathon-starter --clone
cd <name>
```

Then, in the first hour:
1. Put the event, deadline and freeze into `docs/STATE.md` (`ship-fast` fills the rest).
2. Keep `README.md` as it is; fill its header and "Run it" first, the rest as results arrive.
3. Delete this file once the project has its own README content.

## What is here

| Path | What it is | Who fills it |
| --- | --- | --- |
| `README.md` | The judge-facing README outline: header, problem, criteria, pipeline chart, demo grid, architecture, run it, repo map, "What this is, and isn't", credits | You and the story lane, from evidence |
| `docs/diagrams/architecture.py` + `architecture.json` | Renders `docs/media/architecture.svg` and `architecture-dark.svg` from the JSON spec | Edit the JSON, then run `python docs/diagrams/architecture.py docs/diagrams/architecture.json docs/media` |
| `docs/media/` | Hero image, numbered demo-grid screenshots (`00-<step>.jpg`), diagrams | The parallax orchestrator saves the screenshots in its polish pass |
| `docs/STATE.md`, `docs/PITCH.md` | `ship-fast` templates | `ship-fast` |
| `docs/CLAIMS.md` | Every claim a judge will see, with its exact wording and source | Whoever writes a claim |
| `docs/DEMO.md` | The timed demo script | The presenter |
| `docs/ASSETS.md` | Source and licence of every asset | Whoever adds an asset |
| `evidence/` | Raw results, one file per run | Whoever measures |
| `docs/parallax/wow-gate.mjs`, `docs/parallax/page-checks.js` | The wow screen's finish gate and the page checks | `parallax-domain` copies fresh versions into `docs/parallax/` at handoff; these are for use before that |
| `verify.sh` | One command, PASS or FAIL | Add the project's real checks |

## Rules the README keeps

- Every number traces to a file in `evidence/` or committed data, and has a row in `docs/CLAIMS.md`.
- The demo runs with no keys: commit the data it reads.
- Screenshots are from real runs, never mock-ups.
- "What this is, and isn't" says what is synthetic, scripted, hand-decided or not validated.

The README structure is modelled on Morpheus (github.com/bede-lau/Morpheus), whose README says it won 1st place at the OpenAI DevDay Exchange Community Hackathon, London, 2026. The diagram script is our own code.

Copied from parallax-skills at commit 7b2426b.
