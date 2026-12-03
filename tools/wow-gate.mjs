// Parallax wow gate: checks that a rung of the wow screen is finished before the next one starts.
// See docs/parallax/wow-kit.md, section 4.
//
//   node docs/parallax/wow-gate.mjs --url http://localhost:3000/wow --out docs/parallax/wow-gate/rung-1 \
//        [--steps docs/parallax/wow-steps.json] [--viewport 1440x900] [--channel msedge] [--headed] \
//        [--min-fps 50] [--max-start-ms 3000] [--target canvas] [--no-hook] [--no-video]
//
// Run it from the repo root, so Playwright resolves from the repo's node_modules. Take --channel and
// --viewport from the browser launch settings in docs/parallax/build-log.md; run --headed on the demo
// laptop when you can, because a headless frame rate is only indicative.
// --target: the element the scene draws into (default "canvas"; "svg" for an SVG replay); the largest match is used.
// --no-hook: for scenes that are not three.js (MapLibre, Cesium, Phaser, SVG): skips the scene checks.
// The gate opens the URL with ?gate=1 added. When it sees that, the scene sets
// window.__wow = { renderer, scene } (three.js), in any build. It also marks [data-wow-hint],
// [data-wow-loading] and [data-wow-back] (wow-kit.md, section 2).
// Writes <out>/gate.json, one screenshot per "shot" step, and <out>/run.webm when video works.
// Last line: PASS, FAIL, or ERROR (the gate itself crashed; exit code 3).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf("--" + name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const flag = (name) => args.includes("--" + name);
const rawUrl = opt("url");
if (!rawUrl) {
  console.error("usage: node wow-gate.mjs --url <wow screen url> --out <folder> [--steps file.json] [--viewport WxH] [--channel msedge] [--headed] [--min-fps 50] [--max-start-ms 3000] [--target canvas] [--no-hook] [--no-video]");
  process.exit(2);
}
const url = rawUrl + (rawUrl.includes("?") ? "&" : "?") + "gate=1";
const out = opt("out", "docs/parallax/wow-gate/latest");
const [W, H] = opt("viewport", "1440x900").split("x").map(Number);
const minFps = Number(opt("min-fps", "50"));
const maxStartMs = Number(opt("max-start-ms", "3000"));
const channel = opt("channel");
const target = opt("target", "canvas");
const stepsFile = opt("steps");
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f === "gate.json" || f.endsWith(".png") || f.endsWith(".webm")) fs.rmSync(path.join(out, f), { force: true }); // never leave an earlier result behind

const checks = [];
const check = (name, pass, value, note = "", alwaysNote = false) => checks.push({ name, pass, value, note, alwaysNote });
const finish = (result, extra = {}) => {
  fs.writeFileSync(path.join(out, "gate.json"), JSON.stringify({ url, viewport: W + "x" + H, ...extra, checks, result }, null, 2));
  for (const c of checks)
    console.log((c.pass ? "ok    " : "FAIL  ") + c.name + (c.value !== null && c.value !== undefined ? "  " + JSON.stringify(c.value) : "") + (c.note && (!c.pass || c.alwaysNote) ? "  (" + c.note + ")" : ""));
  console.log("results in " + out);
  console.log(result);
  process.exit(result === "PASS" ? 0 : result === "FAIL" ? 1 : 3);
};

let browser;
try {
  const require = createRequire(path.join(process.cwd(), "package.json"));
  let chromium;
  try {
    ({ chromium } = require("playwright"));
  } catch {
    throw new Error("Playwright not found from " + process.cwd() + ": run from the repo root after `npm i -D playwright`");
  }

  let steps = [
    { do: "shot", name: "start" },
    { do: "drag", from: [0.5, 0.5], to: [0.65, 0.45] },
    { do: "wait", ms: 1500 },
    { do: "shot", name: "after-input" },
    { do: "wait", ms: 4000 },
    { do: "shot", name: "end" },
  ];
  let stepsNote = "default steps (pass --steps from rung 2 on)";
  if (stepsFile) {
    const found = fs.existsSync(stepsFile);
    check("steps file found", found, stepsFile, "the interaction lane writes it; leave out --steps until it exists");
    if (found) { steps = JSON.parse(fs.readFileSync(stepsFile, "utf8")); stepsNote = stepsFile; }
  }

  browser = await chromium.launch({ headless: !flag("headed"), ...(channel ? { channel } : {}) });
  let videoNote = flag("no-video") ? "skipped (--no-video)" : "";
  let context = await browser.newContext({
    viewport: { width: W, height: H },
    ...(flag("no-video") ? {} : { recordVideo: { dir: out, size: { width: W, height: H } } }),
  });
  let page;
  try {
    page = await context.newPage();
  } catch (e) {
    if (!/ffmpeg/i.test(String(e))) throw e;
    // Video needs Playwright's small ffmpeg download; keep checking with screenshots only.
    videoNote = "skipped: run `npx playwright install ffmpeg` to record video";
    await context.close();
    context = await browser.newContext({ viewport: { width: W, height: H } });
    page = await context.newPage();
  }
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

  // 1. Start: time until the scene itself visibly changes, and whether a designed loading state
  //    showed first. Overlays (HUD, hint, loader) are hidden in the compared shots, and frames only
  //    count once the loader is down, so a static scene under an animated loader never passes.
  const loaderUp = () => page.evaluate(() => {
    const el = document.querySelector("[data-wow-loading]");
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    let opacity = 1;
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden") return false;
      opacity *= Number(s.opacity);
    }
    return opacity > 0.05;
  }).catch(() => false);
  // The scene is the largest element matching --target (not an icon), marked for the shots.
  const markTarget = () => page.evaluate((sel) => {
    let best = null, area = 0;
    for (const el of document.querySelectorAll(sel)) {
      if (el.parentElement && el.parentElement.closest(sel)) continue;
      const r = el.getBoundingClientRect();
      if (r.width * r.height > area) { area = r.width * r.height; best = el; }
    }
    document.querySelectorAll("[data-wow-gate-target]").forEach((e) => e !== best && e.removeAttribute("data-wow-gate-target"));
    if (best) best.setAttribute("data-wow-gate-target", "");
    return !!best;
  }, target).catch(() => false);
  const T = "[data-wow-gate-target]";
  const hideOverlays = `body *:not(${T}):not(:has(${T})):not(${T} *) { visibility: hidden !important; } ${T} { visibility: visible !important; }`;
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "commit" });
  const drawn = page.locator(T);
  let firstMotionMs = null;
  let loadingSeen = false;
  let previous = null;
  while (Date.now() - t0 < Math.max(8000, maxStartMs * 2)) {
    if (await loaderUp()) { loadingSeen = true; previous = null; }
    else if ((await markTarget()) && (await drawn.isVisible().catch(() => false))) {
      const box = await drawn.boundingBox();
      const shot = box ? await page.screenshot({ clip: box, style: hideOverlays, timeout: 3000 }).catch(() => null) : null;
      if (shot && previous && !shot.equals(previous)) { firstMotionMs = Date.now() - t0; break; }
      previous = shot;
    }
    await page.waitForTimeout(150);
  }
  await markTarget();
  check(target + " present", (await drawn.count()) > 0, await drawn.count());
  check("scene moves within " + maxStartMs + " ms", firstMotionMs !== null && firstMotionMs <= maxStartMs, firstMotionMs, "overlays are hidden and only frames after the loader is down count");
  check("loading state designed", loadingSeen || (firstMotionMs !== null && firstMotionMs <= 1000), loadingSeen ? "seen" : "not seen",
    "a [data-wow-loading] element shows before the first motion, unless motion starts within 1 s");

  // 2. Frame rate, against this browser's own cap measured on an empty page in a separate context.
  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
    return gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : "no webgl";
  });
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const measureFps = (p) => p.evaluate(() => new Promise((resolve) => {
    let frames = 0;
    const start = performance.now();
    const tick = (t) => { frames++; if (t - start < 2000) requestAnimationFrame(tick); else resolve(Math.round((frames * 1000) / (t - start))); };
    requestAnimationFrame(tick);
  }));
  const fps = await measureFps(page);
  const blankContext = await browser.newContext();
  const blank = await blankContext.newPage();
  await blank.setContent("<body></body>");
  const capFps = await measureFps(blank);
  await blankContext.close();
  await page.bringToFront();
  const neededFps = Math.min(minFps, Math.floor(capFps * 0.9));
  const mode = flag("headed") ? "headed" : "headless, indicative only: confirm with --headed on the demo laptop";
  if (software) check("frame rate", true, fps, "NOT MEASURED: software GPU (" + gpu + "); run --headed on the demo laptop", true);
  else check("frame rate >= " + neededFps, fps >= neededFps, fps, "cap here " + capFps + " fps; " + mode + "; " + gpu, true);

  // 3. Finish: the loader is gone, no default materials, no placeholder text, a hint and a way back.
  const loaderStillUp = await loaderUp();
  check("loading state gone", !loaderStillUp, null, "[data-wow-loading] is still visible after the scene started");
  let scene = null;
  if (!flag("no-hook")) {
    scene = await page.evaluate(() => {
      const w = window.__wow;
      if (!w) return null;
      const result = {};
      try { result.drawCalls = w.renderer.info.render.calls; result.triangles = w.renderer.info.render.triangles; } catch {}
      if (w.scene && w.scene.traverse) {
        const plain = [];
        let meshes = 0;
        w.scene.traverse((o) => {
          if (!o.isMesh) return;
          meshes++;
          for (const m of [].concat(o.material || [])) {
            const c = m.color;
            if (!m.map && !m.vertexColors && !m.name && c && c.r === 1 && c.g === 1 && c.b === 1) plain.push(o.name || o.geometry?.type || "mesh");
          }
        });
        result.meshes = meshes;
        result.defaultMaterials = plain.slice(0, 20);
        result.defaultMaterialCount = plain.length;
      }
      return result;
    });
    if (scene) check("no default materials", !scene.defaultMaterialCount, scene.defaultMaterials || [],
      "unnamed, untextured, pure-white materials (the three.js default); name a material that is plain on purpose");
    else check("window.__wow hook", false, null, "with ?gate in the URL, set window.__wow = { renderer, scene }; use --no-hook for scenes that are not three.js");
  }
  const placeholderText = await page.evaluate(() => (document.body.innerText.match(/\b(TODO|FIXME|lorem|placeholder)\b/gi) || []).slice(0, 10));
  check("no placeholder text", placeholderText.length === 0, placeholderText);
  check("control hint visible", await page.locator("[data-wow-hint]").first().isVisible().catch(() => false), null, "[data-wow-hint]");
  check("way back visible", await page.locator("[data-wow-back]").first().isVisible().catch(() => false), null, "[data-wow-back]");

  // 4. The 20-second path, with a screenshot at each "shot" step.
  const shots = [];
  let stepError = null;
  for (const s of steps) {
    try {
      if (s.do === "wait") await page.waitForTimeout(s.ms || 1000);
      else if (s.do === "shot") { const file = path.join(out, (s.name || "shot-" + shots.length) + ".png"); await page.screenshot({ path: file }); shots.push(file); }
      else if (s.do === "drag") {
        await page.mouse.move(s.from[0] * W, s.from[1] * H);
        await page.mouse.down();
        await page.mouse.move(s.to[0] * W, s.to[1] * H, { steps: 20 });
        await page.mouse.up();
      } else if (s.do === "key") await page.keyboard.press(s.key);
      else if (s.do === "click") await (s.selector ? page.locator(s.selector).first().click({ timeout: 5000 }) : page.mouse.click(s.at[0] * W, s.at[1] * H));
      else if (s.do === "scroll") await page.mouse.wheel(0, s.dy || 400);
      else throw new Error("unknown step " + JSON.stringify(s));
    } catch (e) { stepError = String(e).slice(0, 200); break; }
  }
  check("20-second path runs", !stepError, steps.length + " steps", stepError || stepsNote, true);
  check("no console errors", errors.length === 0, errors.slice(0, 10));

  const video = page.video();
  await context.close();
  let videoFile = null;
  if (video) { videoFile = path.join(out, "run.webm"); try { fs.renameSync(await video.path(), videoFile); } catch { videoFile = await video.path(); } }
  await browser.close();
  if (videoNote) console.log("video " + videoNote);

  finish(checks.every((c) => c.pass) ? "PASS" : "FAIL",
    { gpu, fps, capFps, headed: flag("headed"), firstMotionMs, scene, shots, video: videoFile || videoNote, steps: stepsNote });
} catch (e) {
  try { if (browser) await browser.close(); } catch {}
  check("gate ran", false, null, String(e).split("\n")[0].slice(0, 300));
  finish("ERROR");
}
