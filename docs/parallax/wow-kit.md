# Wow kit: the 3D starter kit

The wow screen is assembled, not modelled. Every winning showpiece we could inspect was put together from existing libraries, asset packs, scans, vendor SDKs, templates or the builder's own earlier code; none had its hero content modelled by hand. This file is the menu those builds came from, so the wow screen starts on a proven recipe in the first hour instead of from an empty canvas.

How to use it:
1. In design (SKILL step 3.3), make every decision in section 0, including one **recipe** from section 1 that fits the project's subject and the demo setup, and its ladder of **rungs** (section 3), and write them into brief section 7.
2. In the first two hours of the wow work, run the recipe's **spike** (the riskiest piece, on the demo laptop).
3. Build rung by rung on the **common parts** (section 2). Each rung passes the **finish gate** (section 4) before the next one starts.

Versions below are what the winning repos used; they are a starting point. Pin exact versions at brief time with `npm view <pkg> version` and check peer dependencies.

## 0. The plan

The wow screen gets about a third of the project's agent effort and is never on the cut line. Decide these, in this order:

- **The memory sentence:** the sentence a judge would use an hour later to describe it to another judge. It must name the project's subject; the rule and its example are in `style-guide.md` section 3. If it would fit any entry, the idea is not specific enough yet.
- **The 20 seconds:** what a judge who is handed the laptop sees, does and sees happen, second by second.
- **The recipe:** one recipe from section 1 (data world, globe or map, captured place, VR or AR, 2.5D replay) and the assets it needs from the sources in section 2, with no cost cap. Assemble; don't model what a library, pack, scan or generator provides.
- **The spike:** the recipe's riskiest piece, tested on real data on the demo laptop in the first two hours of the wow work, by its deadline in section 3.
- **The rungs:** the ladder in section 3, made specific: what a judge sees at each rung and when it is due. Rung 1 is a finished 10-second experience on real data.
- **Lanes and budget:** about a third of the project's agent effort, in two parallel lanes from the first hour (for example world: the scene wrapper, scene, art, lighting, assets; interaction: data, camera, controls, the 20-second path, sound, loading), with the interface they meet at. Work runs in passes of 30 to 50 turns, one fresh agent each; split any pass that needs more.
- **Milestones:** the spike deadline, rung 1 with the first wow check, the wow feature freeze with the second wow check, then polish and a bug window, at the times in section 3.
- **The last resort:** an alternative showpiece, used only if the spike fails by its deadline (section 3).
- **An existing wow lane:** if one already exists (from `ship-fast`), design from what it has built: keep what works and say what the brief changes.

## 1. Recipes

Each recipe names the evidence it rests on. "Verified" means the win was confirmed on an organiser's or sponsor's own page; "self-reported" means only the builder's README or profile says so.

### A. Data world in React Three Fiber
A stylised 3D world whose objects come from the project's records: buildings from a spec, agents walking a city, items growing from logged actions.
- **Stack:** `three` (0.180–0.186 seen), `@react-three/fiber` 9, `@react-three/drei` 10, `@react-three/postprocessing` 3, `zustand` for scene state; Next.js or Vite.
- **Assets:** procedural geometry from the data plus CC0 PBR textures (Poly Haven, ambientCG), or low-poly packs (Kenney, Quaternius, CC0).
- **Spike:** the data-to-geometry step on one real record, rendered at 60 fps on the demo laptop.
- **Evidence:** a serial winner's walkable 3D building filled from real signals (recorded in `ship-fast`'s kickoff notes). Tekton, 1st place at Anthropic's Claude Opus 4.8 Build Day (verified on Anthropic's blog): procedural historic buildings generated from a data file, Poly Haven textures, frozen data, geometry and pixel checks, one anchor building finished before scaling. Agentropolis (1st, Yellow SDK prize, ETHGlobal HackMoney 2026, per its repo): one reusable `Scene3D` wrapper with camera modes, ACES tone mapping, bloom and rim light.

### B. Globe or map that zooms into the real place
A globe or map the judge spins and zooms, with the project's events on it, ending close up on a real building or site.
- **Stack:** `react-globe.gl` / `three-globe` for a stylised globe; MapLibre GL with deck.gl layers for data on a map; CesiumJS with Google Photorealistic 3D Tiles for a photoreal zoom into a real building.
- **Assets:** the map and tiles are the assets; add the project's points, arcs and labels from real records.
- **Spike:** tiles or globe load and stay smooth on the demo laptop's network and GPU; the API key and its quota work.
- **Evidence:** a serial winner's weekend build of a daylight globe zooming into photoreal 3D of the real company building, with an exploded-floor interior and moving lifts, built from open map and 3D libraries (recorded in `ship-fast`'s kickoff notes). TorontoView (self-reported 13x winner; the win for this project is not confirmed) forked an earlier 3D city codebase and added the hackathon work on top.

### C. A captured real place (Gaussian splats)
A photoreal room, site or object the judge flies through, which then transforms into the project's view of it.
- **Stack:** Spark (`@sparkjsdev/spark` 2.x) on `three`; scenes from SuperSplat (CC-BY where marked), World Labs Marble exports, or a phone scan (Polycam, Luma).
- **Assets:** the splat file (keep under about 10 MB), plus objects from NVIDIA SimReady (CC-BY-4.0) or Sketchfab (CC-BY or CC0 filter).
- **Spike:** the splat loads in under 3 seconds and stays smooth on the demo laptop; the licence allows redistribution, or the file is fetched by script with a checksum instead of committed.
- **Evidence:** Morpheus (self-reported 12x winner, 1st place claimed in its README): a World Labs sample kitchen that morphs into a robot simulation using Spark's splat edit masks, NVIDIA SimReady objects and MuJoCo robot meshes, run as a scripted 90-second demo route on recorded data.

### D. VR or AR scene
Only when a headset or a phone is at the demo and judges will put it on.
- **Stack:** Unity with the XR Interaction Toolkit VR template or the Meta XR SDK; Apple RealityKit or ARKit for phone AR.
- **Assets:** Unity Asset Store packs (low-poly cities, food, skyboxes, particle effects), Sketchfab CC-BY models, Apple's sample `.usdz` models.
- **Spike:** a build runs on the actual device, with the interaction that carries the demo.
- **Browser view:** build the same scene so it also runs in a browser (a Unity WebGL build, the XR device simulator, or WebXR in three.js), so judges without the headset can try it and the finish gate can check it. A serial winner did this for a Snap Spectacles lens with a browser simulator.
- **Evidence:** Super Smash Bears VR (self-reported 71x winner; four sponsor prizes at ETHGlobal London per a third-party scrape): Unity, Meta XR SDK, a low-poly city pack and three credited Sketchfab models, with the player's own NFTs as characters. Grosseries (self-reported 24-of-34 winner; grand prize per his summary): about eight asset packs, one bought for $30, each grocery item mapped to one change in the scene.

### E. 2.5D replay or simulation
An isometric or flat animated replay of the real system at work, when 3D adds nothing or the time is short.
- **Stack:** Phaser 3 for an isometric world, or Pixi; or D3 / deck.gl for a data replay.
- **Assets:** Kenney and Quaternius isometric packs (CC0).
- **Spike:** the replay plays real recorded events at the right speed.
- **Evidence:** Agentropolis's winning demo was its Phaser isometric city; the React Three Fiber version came after the event.

### Choosing
Pick the recipe whose spike you can pass in the first two hours and whose memory sentence names the project's subject. Prefer the recipe closest to the real place or system in the project: a building's 3D model, a real map, a scan of the real site. When two fit, take the one with fewer unknowns in its spike.

## 2. Common parts

**Scene wrapper.** One component sets up everything every scene needs, so every rung looks finished from the start. The world lane owns it; the interaction lane plugs its camera rig and controls into it through the lane interface, and receives `{ renderer, scene }` from its `onReady` callback. It holds:
- camera with eased movement, controls with damping and limits (no flipping under the ground);
- ACES filmic tone mapping with a set exposure, an environment map (HDRI from Poly Haven) or three-point key, fill and rim lights;
- soft shadows, a restrained bloom only where something glows, and a device pixel ratio capped at 2;
- a designed loading state inside `Suspense` (part of the experience, never a blank or a spinner on white);
- an error boundary that shows a still frame of the scene rather than a crash;
- quality tiers: post-processing and shadows on the high tier, chosen by GPU class, with the demo laptop's tier set explicitly.

**Frozen data and a scripted route.** The scene reads a committed snapshot of real project data (JSON, recorded runs), never a live model or API call during the demo. Map tiles and terrain (recipe B) are the exception: they may stream live, so the spike tests the key, the quota and the demo network, and a cached area keeps the 20-second path working offline. A `?demo` route plays the 20-second path from brief section 7 by itself; the interactive mode is the same scene with input on.

**Hooks for checks.** When the URL has `?gate` (in any build, the demo build included), a three.js scene sets `window.__wow = { renderer, scene }`. Every scene marks three elements: `data-wow-hint` on the control hint, `data-wow-loading` on the loading state, and `data-wow-back` on the way back to the judge path. The finish gate reads them.

**Assets, with no cost cap.** Search before you build:
| Source | Licence | Good for |
| --- | --- | --- |
| Poly Haven, ambientCG | CC0 | HDRIs, PBR textures, some models |
| Kenney, Quaternius | CC0 | Low-poly and isometric packs, characters |
| Sketchfab (filter by licence) | CC0 or CC-BY (credit) | Specific objects |
| NVIDIA SimReady | CC-BY-4.0 | Realistic objects, robotics scenes |
| Unity Asset Store, Fab | Per pack | Complete environments |
| Mixamo | Adobe terms, royalty-free | Character animation |
| Meshy, Tripo | Per plan | Generated models from text or an image |
| World Labs Marble, SuperSplat, Polycam | Per export | Captured or generated places |
| ElevenLabs | Per plan | Voice and sound effects |

Record every asset in `docs/parallax/credits.md`: name, source URL, licence, author. Compress models with `gltf-transform` (meshopt or draco, KTX2 textures) so the scene starts in 3 seconds.

**Performance.** Instancing for repeated objects, merged static geometry, textures at 1024 to 2048 px, a frame-rate check on the demo laptop at every rung.

## 3. Rungs

The showpiece is a ladder of complete states. Each rung is polished and shippable before the next starts, so the build can stop at any rung and still show something finished. Scope shrinks; finish never does.

| Rung | What a judge sees | Done when |
| --- | --- | --- |
| 1 | A finished 10-second experience on real data: the scene, its look, the camera move and labels from real records | Passes the finish gate; the memory sentence already fits |
| 2 | The judge can steer it: the 20-second path from brief section 7 | Gate passes with the 20-second steps |
| 3 | The payoff: the project's data plays out in the scene (events, a transformation, a replay) | Gate passes; its screenshots show the project's own records (names, dates, events) playing out |
| 4 | Depth: sound, a second scene or view, extra detail | Gate passes; nothing on rungs 1 to 3 got worse |

Adjust the content per project; keep the principle. Times are fractions of T, the hours from the event's start to the deadline (as in `ship-fast`'s timelines); when the build starts late, take T from the start of the wow work. The spike is due two hours into the wow work, at the latest start + 0.25 T. Rung 1 is due at about start + 0.35 T, and the wow feature freeze ends climbing at about the deadline − 0.3 T. After the freeze: polish and the bug window only.

**The last-resort fallback** is a different showpiece, chosen only when the spike fails at its deadline. After that, there is no switch: the build ships the highest rung that passes the gate.

## 4. Finish gate

A rung is done when `docs/parallax/wow-gate.mjs` passes on it and its screenshots look finished. The gate checks:
- the scene itself moves within 3 seconds (overlays are masked out), a designed loading state shows before that, and it is gone afterwards;
- the frame rate on the demo laptop (run it headed there; a software GPU reports "not measured");
- no console errors, no default materials (unnamed, untextured, pure white: the three.js default), no "TODO", "FIXME", "lorem" or "placeholder" text;
- the control hint and the way back are visible;
- a screenshot at each step of the 20-second path, and a short video of it.

**Who runs it.** The orchestrator runs the official gate for each rung into `docs/parallax/wow-gate/rung-<n>/`, with `--channel` and `--viewport` from the build log's browser launch settings, `--steps docs/parallax/wow-steps.json` from rung 2 on, and `--headed` when it runs on the demo laptop (a headless frame rate is only indicative). A lane checking its own pass runs the same command with `--out <system temp>/wow-gate-<lane>`, so the lanes never overwrite each other or the official result. The gate removes an old `gate.json` first, and reports ERROR (exit code 3) if it could not run.

```sh
node docs/parallax/wow-gate.mjs --url http://localhost:3000/wow --out docs/parallax/wow-gate/rung-1 --channel msedge --viewport 1440x900 [--steps docs/parallax/wow-steps.json] [--headed] [--min-fps 50]
```

**Per recipe.** A and C: as above. B with MapLibre or Cesium, and E with Phaser: add `--no-hook` (not a three.js scene). E drawn in SVG: `--target svg --no-hook`. D (VR or AR): gate the browser view of the same scene; when the device is at hand, the human also tries it there.
`--steps` is the 20-second path as JSON: `[{"do":"drag","from":[0.5,0.5],"to":[0.7,0.5]}, {"do":"key","key":"ArrowUp"}, {"do":"click","selector":"[data-poi]"}, {"do":"wait","ms":2000}, {"do":"shot","name":"payoff"}]`. Positions are fractions of the viewport.

Then look at the screenshots yourself against `docs/parallax/references/wow.png`. The gate catches what is missing; it cannot tell whether it is beautiful.
