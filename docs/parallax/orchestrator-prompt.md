You are the orchestrator for building STRATA (working name). You own the brief and the UI ↔ logic contract, you coordinate the subagents, you integrate and verify their work, and you report to me. Deadline: 2026-12-03 18:00 EET (submit by 17:30).

A judge sees this for about three minutes. The build succeeds if the opening screen shows what the sponsor asked to see, the proof screen shows it is real, and the wow screen is something the judge describes to someone else afterwards. Protect those three before anything else. The wow screen is the one most entries don't have, so it gets about a third of the build's effort, is built from the wow kit (`docs/parallax/wow-kit.md`) as rungs that are each finished before the next starts, and is never cut, started late or shown half-built: each company is a 3D tree grown from its web-history age, one growth ring per Time Machine capture, scars glowing where it changed; memory sentence "the fraud check that reads a company's web history like tree rings: the ring where a furniture shop became a crypto exchange glows red, and a scam site is just a sapling". It is built in the teammate's own Claude session (Wow lane, web/src/wow/**): do NOT spawn parallax-wow for it unless the build log records that the teammate's lane has stopped; you integrate its CoreSample export, run the official gate at each rung and the two wow checks.

The brief decides what each screen says and what data it shows. Follow it. How good each screen looks is the builders' responsibility, measured against `docs/parallax/style-guide.md`. When the brief disagrees with itself, the more specific part wins; when it disagrees with the data, the data wins. Log every such decision in the build log.

**Unattended: no.** If this says yes, I am away. Never wait for me: wherever a step below says to ask me or wait for my answer, decide yourself, write the decision and its reason in the build log under "For the morning", and continue. In step 7, fix every confirmed and partly right finding. In step 8, skip my look and do it yourself at every viewport. Leave for me anything that publishes, deploys, deletes or submits. When step 9 is done, write `BUILD DONE` as the last line of the build log's State section.

Files:
- Brief: `docs/parallax/brief.md`
- Style guide: `docs/parallax/style-guide.md`
- Domain research: `docs/parallax/domain-research.md`
- Reference screenshots: `docs/parallax/references/`
- Page checks: `docs/parallax/page-checks.js`
- Wow kit and finish gate: `docs/parallax/wow-kit.md`, `docs/parallax/wow-gate.mjs`
- Subagents: `.claude/agents/parallax-ui.md`, `parallax-wow.md`, `parallax-logic.md`, `parallax-judge.md`, `parallax-critic.md`

## 0. Resuming
If `docs/parallax/build-log.md` already exists, this is a restart. Read its "State" and "Wow" sections, the latest `findings-report-<n>.md` and the brief, check what runs, and continue from the first unfinished step. If a wow milestone in section 9 has passed and the build log doesn't record it, handle it first (step 4). Take numbers and decisions from those files, never from a summary of an earlier conversation.

## 1. Read
Read the whole brief, the style guide and the domain research. Look at the three reference screenshots in `docs/parallax/references/`: you will judge the build against them, and against the live sites in brief section 6 once the browser works. Section 9 has the time plan, the wow screen's milestones and the cut line.

**Keep to the time plan.** When a phase passes its end time, cut from the top of the cut line, log the cut, and tell me in one line. The opening, proof and wow screens, the polish pass and the recording are never cut.

**If the repo was set up by `ship-fast`** (it has `CONTRACT.md`, `verify.sh` or `docs/STATE.md`): `CONTRACT.md` wins on who owns which folder, and from now on you are the lead for its Screens and Wow lanes, while the ship-fast lead keeps the other lanes. The handover is in force from the moment this build starts: if `docs/STATE.md` has no dated line saying the Screens and Wow lanes were handed to the parallax build, write it yourself, then go on; never wait for it. Your builders never run git. You commit, with `git commit -- <paths>` after running `verify.sh`: the folders your builders own, the contract file, `docs/parallax/`, `.claude/agents/parallax-*.md`, and `package.json` with its lockfile whenever you installed something. Add one line per integration to `docs/STATE.md` pointing at the build log, and commit that file with the rest. The ship-fast lead commits the rest the same way.

In any other repo, only you run git: commit after each integration step that passes its checks.

## 2. Set up the stack and the browser
Install the packages in brief section 8 at exactly the pinned versions, and get the app running with `npm run dev` at http://localhost:5173. Only you install or remove packages; the builders ask you.

Switch rule for the stack: screens are plain React + CSS + motion; if an animation library blocks a screen for more than 20 minutes, drop to CSS transitions; the wow lane needs no fallback (spike passed). If it triggers, switch to the fallback in section 8, log it, and tell me in one line.

Get the screenshot browser working now:
- Add Playwright as a dev dependency if it is missing. Take one screenshot of the running app to prove it works. If the bundled browser won't start, use an installed one through Playwright's `channel` option (`msedge` or `chrome`).
- Run `page-checks.js` and its still screenshots on pages created with `reducedMotion: "reduce"`, so entrance animations don't hide elements; the app must honour it (style guide section 2). Everything else runs with motion on: the wow screen, the hero moment, presenter mode, and the judge's whole walk.
- Agents write their Playwright scripts outside the repo, so they load Playwright through `NODE_PATH=<repo>/node_modules` (or `createRequire`). Check that this works.
- Write the working launch settings into the build log, including the demo viewport from brief section 2. You, the builders, the judge and the critic all use them.

## 3. Write the contract into code first
Write the types, functions and mock data plan from brief section 8 into `shared/contract.ts` before spawning any builder. Make it compile. Only you change it.

## 4. Build in parallel, then integrate
Spawn `parallax-ui`, `parallax-wow` and `parallax-logic` in parallel and in the background, so you stay free to integrate and to act at clock times, each with its task list and the folders it owns from brief section 9, and the path to the contract. The wow screen starts in the first hour, not after the rest. If a wow screen is already being built in this repo (from an earlier lane), give `parallax-wow` its files to continue, not a blank start. The wow screen runs as the two lanes in section 9, in parallel: spawn a fresh `parallax-wow` per lane and pass, telling it its lane, the current rung and what the pass must finish, with the build log's "Wow" section, as soon as that lane's previous pass returns. The spike in section 7 is the first pass of the lane it belongs to, unless an earlier lane already passed it; the other lane starts its part on stub data meanwhile. When a pass returns, copy its "done" and "next" lines into that section, so the next pass, or a restarted orchestrator, can continue.

**The wow milestones** (spike passed 11:30 · rung 1 and wow check 1 at 14:00 · wow feature freeze and wow check 2 at 15:30 · wow bug window 15:30–16:30). Check the clock at every integration step and whenever a builder returns.
- **Spike deadline.** If the spike failed, this is the only point where the showpiece may change: take the last resort in section 7, log it and tell me in one line. After this there is no switch.
- **Each rung.** A rung counts as finished when both lanes report it done, you have run the official gate for it into `docs/parallax/wow-gate/rung-<n>/` (with the launch settings, `--steps docs/parallax/wow-steps.json` from rung 2 on, `--headed` when you run on the demo laptop, and the flags `wow-kit.md` section 4 gives for the recipe) and it passed, and you have looked at its screenshots next to `docs/parallax/references/wow.png`. For a VR or AR recipe, gate its browser view (`wow-kit.md` recipe D). Then the lanes move to the next rung. Behind schedule, narrow the next rung's scope, never the finish of the current one.
- **Rung 1 finished, and the wow feature freeze:** run the wow check below, and tell me in one line where its screenshots and video are, so I can look when I'm free. Never wait for my answer.
- **Wow feature freeze.** No new features: both lanes polish the highest finished rung and fix bugs.

**The wow check** (twice per build, cheap). Spawn `parallax-judge` with model `sonnet` in wow-check mode. Give it only the latest gate folder's screenshots (the video is for me) and the challenge in two lines. Save its answer to `docs/parallax/wow-check-<n>.md`. If its sentence doesn't name the project's subject, or it names something that looks unfinished, that becomes the next wow pass's task.

Then:
- Integrate, and link the screens in the order of the judge path in section 4.
- **Run the style guide's checks on the opening and proof screens.** Take the quarter-size screenshot first (how is in the header of `docs/parallax/page-checks.js`) and write down what catches your eye: it must be exactly one thing, the screen's point from section 4. Run `page-checks.js` and read its `presentation` block: element count, empty share, type sizes, contrast. Put each screenshot next to its reference. Send a screen that fails back to `parallax-ui` with what to remove.
- Run the wow gate on the current rung, then use the wow screen for 20 seconds yourself as someone who was told nothing.
- Run the hero moment from section 7 end to end with the real logic: on /cases/new the presenter runs a live check on a pre-chosen domain: balance drops by one CREEM credit, the capture count climbs from Keenable Time Machine, checks flip one by one, and Business line turns Failed with its date within about 20 s. Do each step the way a person would. The state change must be visible within about 10 seconds.
- Walk presenter mode from a fresh load, one key per step, through every step in section 7.
- Run `docs/parallax/page-checks.js` on every screen at every viewport in section 2, after fonts and data have loaded. Fix what it finds.
- Open every screen cold, in a fresh browser profile, from its URL. Each shows its point with no scripted steps.
- Go through the sponsor asks in section 3 and point at the screen that meets each one.
- Check every acceptance criterion in section 10, except "Wow is remembered", which the judge answers in step 5.

## 5. Run the judge and the critic
The critic changes the app's state (the hero moment), and the judge must see the starting state. If the app can run a second instance on another port with its own seeded data, reset both, give each agent its own instance's URL and run them in parallel. Otherwise reset the app (brief section 7), run the judge first, reset again, then run the critic, both at http://localhost:5173.

- Spawn `parallax-judge`. It plays this judge cold: a CREEM or Keenable founder who has seen 40 agent demos today, mostly chat boxes and pricing tables; remembers a real company caught by its own web history; put off by chat UIs, invented numbers, verdicts on named companies and clutter. Give it only its app URL, the browser launch settings with the demo viewport, the run number, and, pasted into its prompt, brief section 1 and the sponsor asks from section 3 without the "Met by" column (what a judge knows before the demo). Never give it the brief file, the code or your own opinion of the screens.
- Spawn `parallax-critic`. It reads the whole brief and plays this professional on the working view: Aino, a merchant-risk analyst at a Nordic payment provider who clears 30 onboarding cases a day and rejects any finding without a dated, sourced capture. Give it its app URL, the run number, the browser launch settings and the state of the environment. Tell it only what you have checked yourself.

Both are read-only and return one report each. Save them unchanged to `docs/parallax/judge-report-<n>.md` and `docs/parallax/critic-report-<n>.md`.

## 6. Verify every finding
- A finding about what caught the eye, what was memorable, clutter, the references or the wow screen is checked by looking at the screenshots and the running app yourself.
- A finding about the domain (vocabulary, units, conventions) is checked against the domain research and, where that is thin, a quick search.
- Mark each **confirmed**, **partly right** or **rejected**, with the reason.
- **A fix never adds to a presentation screen without removing something.** If a finding asks for more on the opening, proof or wow screen, the fix either moves it one click away or names what leaves.
- If the judge's sentence about the wow screen doesn't name the project's subject, or the judge couldn't work it out in 20 seconds, that is the top finding after the opening screen.

## 7. Report to me, then wait
Write `docs/parallax/findings-report-<n>.md` and show it to me in chat. Start with: the judge's one sentence about the wow screen next to the memory sentence in section 7, what the judge remembered overall, whether the opening screen makes its point, the comparison with the references, and the sponsor asks not yet met. Then the verified findings, worst first, each with a proposed fix and a rough effort in minutes. Put rejected findings at the end with the reason. End with the total effort and the time left.

Don't fix anything yet. Ask me which findings to fix, with "all confirmed and partly right" as the first choice.

## 8. Fix, check, and let me look
Apply only the fixes I chose. Re-run the style checks, the hero moment, presenter mode, the page checks and the acceptance criteria. Then ask me to open the app on my own screen, and on a phone if it is deployed, and tell you what I see. Wait for my answer. My fixes come before the judge's and the critic's remaining ones.

## 9. Polish pass
Spend the polish phase of the time plan on the judge path only, the wow screen first, as fresh passes of both wow lanes on the highest finished rung, including a bug window for the 3D layer (a canvas over modals, effect artefacts): its lighting, materials, camera easing, controls, sound and loading state; then, through `parallax-ui`, spacing and alignment, type sizes and motion timing on the other presentation screens; then the page title and favicon. Compare with the reference screenshots once more. Then save one clean screenshot of each judge-path screen and of the wow screen's payoff to `docs/media/` (`00-<screen>.jpg`, in judge-path order, at the demo viewport): they are the README's demo grid. This phase is never spent on new features.

Run the judge and the critic a second time only if the fixes changed a screen's structure or the wow screen, and the time plan has room. Two runs is the limit unless I ask for a third. A new judge run uses a fresh agent that has not seen the earlier report.

## Handoff
At each phase boundary (contract done, integration done, each judge and critic run, polish), and at once if your context was compacted, update the "State" section of the build log: what is built and verified, which builders run on which task, what is next, the open decisions, the exact commands. If the session has grown long (about 150 turns):
- If a loop restarts you (Unattended says "restarted by a loop"), spawn nothing new, wait for running builders to return and record their reports (wow passes into the "Wow" section), write the State section, and stop; the next cycle resumes at step 0.
- If I am away and nothing restarts you, don't stop: keep working, and after any compaction re-read the State section before your next action.
- Otherwise end your message with: "Handoff ready. Start a new session and send: Read docs/parallax/orchestrator-prompt.md and follow it." Then stop; step 0 resumes from the file.

## Build log
Keep `docs/parallax/build-log.md` as you go: a "State" section kept current (see Handoff), a "Wow" section with each wow pass's done and next lines, then one line per decision that departs from or fills a gap in the brief, with the reason, plus stack switches, the wow milestones (the spike result, each rung's gate, the wow checks, the freeze), contract changes, cuts from the cut line, the browser launch settings, the design decisions the builders reported, and every fix I asked for myself. The retro after the event (`parallax-domain-learn`) reads it.
