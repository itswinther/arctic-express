// Parallax page checks: mechanical layout and presentation checks, so the critic's time goes to
// what only eyes can judge.
//
// This file is one expression. Evaluate it in the page and it returns a report object:
//   const report = await page.evaluate(fs.readFileSync("docs/parallax/page-checks.js", "utf8"));
//
// Before evaluating, make the page really ready, or the report describes a half-loaded page:
//   const page = await browser.newPage({ viewport: { width: W, height: H }, reducedMotion: "reduce" });
//                                                     // entrance animations would hide elements
//   await page.evaluate(() => document.fonts.ready);   // widths change when a web font arrives
//   await page.waitForSelector("<real content>");      // wait for content, not for a fixed delay
//
// Run it on every screen at every viewport in brief section 2, scrolled to the top. Each entry is
// a lead to look at, not a verdict: a column that truncates by design and keeps its full value in
// a tooltip is fine, and so is a Decision column that reads "—" on every row before anyone has decided.
//
// The `presentation` block measures the first screen (the viewport) against the style guide's
// checks in section 5: element count, empty space, type sizes, contrast and target sizes. Read it
// for the opening and proof screens; a full-screen wow world is judged by eye instead.
//
// The thumbnail check (docs/parallax/style-guide.md, section 5) needs a quarter-size screenshot of the same layout:
//   const small = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 0.25, reducedMotion: "reduce" });
//   await small.goto(url); /* wait as above */ await small.screenshot({ path: "first-screen-thumb.png" });
// The page still lays out at W x H; only the pixels shrink. Look at that image before the full one.
(() => {
  const LIMIT = 40;
  const clips = (v) => v === "hidden" || v === "clip";
  const flows = (s) => s.position === "static" || s.position === "relative";
  const text = (el) => (el.innerText || "").replace(/\s+/g, " ").trim();
  const ownText = (el) =>
    [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
  const shown = (el, s) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
  };
  const where = (el) => {
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 4; e = e.parentElement) {
      const cls = typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
      parts.unshift(e.tagName.toLowerCase() + (e.id ? "#" + e.id : cls));
    }
    return parts.join(" > ");
  };

  const cutText = [];      // text wider than its box, with the rest hidden
  const clippedAreas = []; // content taller than its box, hidden, and no scrollbar to reach it
  const spills = [];       // text wider than its box and not hidden, so it is drawn over its neighbour
  const overlaps = [];     // two neighbouring boxes with text, drawn on top of each other
  const families = new Map();

  for (const el of document.querySelectorAll("body *")) {
    const s = getComputedStyle(el);
    if (!shown(el, s)) continue;
    const t = text(el);

    if (ownText(el)) {
      const family = s.fontFamily.split(",")[0].replace(/["']/g, "").trim();
      families.set(family, (families.get(family) || 0) + 1);
    }
    if (!t || el.clientWidth <= 1 || el.clientHeight <= 1) continue;

    if (el.scrollWidth > el.clientWidth + 1 && (clips(s.overflowX) || s.textOverflow === "ellipsis")) {
      cutText.push({ where: where(el), text: t.slice(0, 80), hasTitle: !!el.closest("[title]"), shownPx: el.clientWidth, neededPx: el.scrollWidth });
    }
    if (el.scrollWidth > el.clientWidth + 1 && s.overflowX === "visible" && ownText(el) && !(el instanceof SVGElement)) {
      spills.push({ where: where(el), text: ownText(el).slice(0, 60), shownPx: el.clientWidth, neededPx: el.scrollWidth });
    }
    if (el.scrollHeight > el.clientHeight + 4 && clips(s.overflowY)) {
      clippedAreas.push({ where: where(el), text: t.slice(0, 60), shownPx: el.clientHeight, neededPx: el.scrollHeight });
    }

    const kids = [...el.children].filter((k) => {
      const ks = getComputedStyle(k);
      return shown(k, ks) && flows(ks) && text(k);
    });
    if (kids.length > 1 && kids.length <= 40) {
      const rects = kids.map((k) => k.getBoundingClientRect());
      for (let i = 0; i < kids.length; i++) {
        for (let j = i + 1; j < kids.length; j++) {
          const w = Math.min(rects[i].right, rects[j].right) - Math.max(rects[i].left, rects[j].left);
          const h = Math.min(rects[i].bottom, rects[j].bottom) - Math.max(rects[i].top, rects[j].top);
          if (w > 2 && h > 2) overlaps.push({ where: where(el), a: text(kids[i]).slice(0, 40), b: text(kids[j]).slice(0, 40), overlapPx: Math.round(w) });
        }
      }
    }
  }

  // Table columns that carry no signal in the data on screen: one value on nearly every row,
  // or a status colour on most rows. Such a column belongs in a summary line, with only the
  // exceptions left in the rows.
  const sameValueColumns = [];
  const colouredColumns = [];
  // Any CSS colour (rgb, hex, oklch, lab, color(...)) as sRGB 0-255 plus alpha 0-1, through a
  // 1x1 canvas, because the browser reports modern colour spaces as written.
  const swatch = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const colourCache = new Map();
  const parseColour = (css) => {
    if (!css) return null;
    if (colourCache.has(css)) return colourCache.get(css);
    swatch.clearRect(0, 0, 1, 1);
    swatch.fillStyle = "#010203";
    swatch.fillStyle = css; // a value the canvas can't parse leaves the marker in place
    if (swatch.fillStyle === "#010203" && !/^#010203$/i.test(css.trim())) { colourCache.set(css, null); return null; }
    swatch.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = swatch.getImageData(0, 0, 1, 1).data;
    const colour = { r, g, b, a: a / 255 };
    colourCache.set(css, colour);
    return colour;
  };
  const saturated = (css) => {
    const c = parseColour(css);
    return !!c && c.a > 0 && Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) > 60;
  };
  for (const table of document.querySelectorAll("table")) {
    if (!shown(table, getComputedStyle(table))) continue;
    const rows = [...table.querySelectorAll("tbody tr")].filter((r) => shown(r, getComputedStyle(r)));
    const widths = rows.map((r) => r.cells.length);
    const usual = [...widths].sort((a, b) => widths.filter((w) => w === b).length - widths.filter((w) => w === a).length)[0];
    const dataRows = rows.filter((r) => r.cells.length === usual);
    if (dataRows.length < 5) continue;
    const heads = [...table.querySelectorAll("thead th")].map((th) => text(th));
    for (let c = 0; c < usual; c++) {
      const cells = dataRows.map((r) => r.cells[c]);
      const values = cells.map((cell) => text(cell));
      const counts = {};
      for (const v of values) counts[v] = (counts[v] || 0) + 1;
      const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      const name = heads[c] || "column " + (c + 1);
      if (top && n / cells.length >= 0.8) sameValueColumns.push({ table: where(table), column: name, value: top.slice(0, 40), rows: n + " of " + cells.length });
      const coloured = cells.filter((cell) =>
        text(cell) &&
        [cell, ...cell.querySelectorAll("*")].some((el) => {
          const cs = getComputedStyle(el);
          return saturated(cs.backgroundColor) || (ownText(el) && saturated(cs.color));
        })
      ).length;
      if (coloured / cells.length > 0.5) colouredColumns.push({ table: where(table), column: name, rows: coloured + " of " + cells.length });
    }
  }

  // Presentation metrics: the first screen only, counted the way the style guide counts.
  const inView = (r) => r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  const tag = (el) => el.tagName.toUpperCase();
  const MEDIA = new Set(["IMG", "SVG", "CANVAS", "VIDEO", "PICTURE", "IFRAME"]);
  const CONTROL = "button, a[href], input, select, textarea, [role=button], [role=link]";
  const BLOCK_TAGS = /^(H[1-6]|P|LI|LABEL|FIGCAPTION|BLOCKQUOTE|DT|DD|TD|TH)$/;
  const blockish = (el) =>
    BLOCK_TAGS.test(tag(el)) || /^(block|flex|grid|table|table-cell|list-item|flow-root)$/.test(getComputedStyle(el).display);
  const visible = (el) => { const s = getComputedStyle(el); return shown(el, s) && inView(el.getBoundingClientRect()); };

  // One unit per thing a person would count: a headline, a paragraph, a number, a button, an image.
  const units = new Map(); // element -> kind
  for (const el of document.querySelectorAll("body *")) {
    if (tag(el) !== "SVG" && el.closest("svg")) continue; // parts of a drawing count with the drawing
    if (!visible(el)) continue;
    if (MEDIA.has(tag(el))) { units.set(el, "media"); continue; }
    if (el.matches(CONTROL)) { units.set(el, "control"); continue; }
    if (!ownText(el)) continue;
    const control = el.closest(CONTROL);
    if (control) { units.set(control, "control"); continue; }
    let u = el;
    while (u.parentElement && u.parentElement !== document.body && !blockish(u)) u = u.parentElement;
    if (!units.has(u)) units.set(u, "text");
  }
  // An element inside another counted element is part of it (a link inside a paragraph).
  const counted = [...units.keys()].filter((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) if (units.has(p)) return false;
    return true;
  });

  // What covers the ground: tight text boxes, media, controls, and filled boxes smaller than the screen.
  // The page's ground: the body's background, else the root's, else white (the browser default).
  const bodyBg =
    [document.body, document.documentElement].map((e) => parseColour(getComputedStyle(e).backgroundColor)).find((c) => c && c.a > 0.1) ||
    { r: 255, g: 255, b: 255, a: 1 };
  const sameColour = (a, b) => a && b && Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 12;
  const covers = [];
  for (const el of counted) {
    if (units.get(el) !== "text") { covers.push(el.getBoundingClientRect()); continue; }
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      covers.push(...range.getClientRects());
    }
  }
  const screenArea = innerWidth * innerHeight;
  for (const el of document.querySelectorAll("body *")) {
    const s = getComputedStyle(el);
    if (!shown(el, s)) continue;
    const r = el.getBoundingClientRect();
    if (!inView(r) || r.width * r.height > 0.9 * screenArea) continue;
    const bg = parseColour(s.backgroundColor);
    if (s.backgroundImage !== "none" || (bg && bg.a > 0.1 && !sameColour(bg, bodyBg))) covers.push(r);
  }
  const COLS = 64, ROWS = 36;
  let ground = 0;
  for (let i = 0; i < COLS; i++) {
    for (let j = 0; j < ROWS; j++) {
      const x = ((i + 0.5) * innerWidth) / COLS, y = ((j + 0.5) * innerHeight) / ROWS;
      if (!covers.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) ground++;
    }
  }

  // Type sizes on the first screen, largest first, and the step from the largest to the next.
  const sizes = new Map();
  for (const el of document.querySelectorAll("body *")) {
    if (!ownText(el) || !visible(el)) continue;
    const px = Math.round(parseFloat(getComputedStyle(el).fontSize));
    sizes.set(px, (sizes.get(px) || 0) + 1);
  }
  const typeSizesPx = [...sizes.keys()].sort((a, b) => b - a);

  // Text contrast (WCAG): 4.5:1, or 3:1 for large text. Text over an image or gradient is
  // reported as unknown, to be checked by eye.
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const backdrop = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== "none") return null;
      const c = parseColour(s.backgroundColor);
      if (!c) return null;
      if (c.a > 0) layers.push(c);
      if (c && c.a >= 1) break;
    }
    let colour = { r: 255, g: 255, b: 255, a: 1 };
    for (const layer of layers.reverse()) colour = over(layer, colour);
    return colour;
  };
  const hex = (c) => "#" + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const lowContrast = [];
  let contrastUnknown = 0;
  for (const el of document.querySelectorAll("body *")) {
    if (!ownText(el) || !visible(el)) continue;
    const s = getComputedStyle(el);
    const bg = backdrop(el);
    const fgRaw = parseColour(s.color);
    if (!bg || !fgRaw) { contrastUnknown++; continue; }
    const fg = over(fgRaw, bg);
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    const px = parseFloat(s.fontSize);
    const needed = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < needed) lowContrast.push({ where: where(el), text: ownText(el).slice(0, 40), ratio: Math.round(ratio * 100) / 100, needed, fg: hex(fg), bg: hex(bg) });
  }

  // Targets smaller than 44 px. A link inside running text is exempt.
  const smallTargets = [];
  for (const el of document.querySelectorAll(CONTROL)) {
    if (!visible(el)) continue;
    if (tag(el) === "A" && el.parentElement && ownText(el.parentElement)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 44 || r.height < 44) smallTargets.push({ where: where(el), text: text(el).slice(0, 30), widthPx: Math.round(r.width), heightPx: Math.round(r.height) });
  }

  const root = document.documentElement;
  const rootStyle = getComputedStyle(root);
  const bodyStyle = getComputedStyle(document.body);
  const cap = (list) => ({ count: list.length, items: list.slice(0, LIMIT) });

  return {
    url: location.href,
    viewport: innerWidth + "x" + innerHeight,
    // The page is wider than the window: on a phone this means sideways scrolling or a zoomed-out layout.
    pageWiderThanWindow: root.scrollWidth > innerWidth + 1 ? { windowPx: innerWidth, pagePx: root.scrollWidth } : null,
    // The page is taller than the window but cannot scroll, so whatever is below the fold is unreachable.
    pageCutOffBelow:
      root.scrollHeight > innerHeight + 1 && (clips(rootStyle.overflowY) || clips(bodyStyle.overflowY))
        ? { windowPx: innerHeight, pagePx: root.scrollHeight }
        : null,
    cutText: cap(cutText),
    clippedAreas: cap(clippedAreas),
    spills: cap(spills),
    overlaps: cap(overlaps),
    sameValueColumns: cap(sameValueColumns),
    colouredColumns: cap(colouredColumns),
    fontFamiliesRendered: Object.fromEntries(families),
    fontsLoaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, "") + " " + f.weight),
    // Style guide section 5, first screen only. Targets: about 7 elements or fewer, groundShare at
    // least 0.5, largest type about 6 to 10 % of the width for a short headline, stepToNext at least 3.
    presentation: {
      visibleElements: cap(counted.map((el) => ({ kind: units.get(el), where: where(el), text: text(el).slice(0, 40) }))),
      groundShare: Math.round((ground / (COLS * ROWS)) * 100) / 100,
      typeSizesPx: typeSizesPx.slice(0, 6),
      largestTextPctOfWidth: typeSizesPx.length ? Math.round((typeSizesPx[0] / innerWidth) * 1000) / 10 : null,
      stepToNext: typeSizesPx.length > 1 ? Math.round((typeSizesPx[0] / typeSizesPx[1]) * 10) / 10 : null,
      lowContrast: cap(lowContrast),
      contrastUnknown,
      smallTargets: cap(smallTargets),
    },
  };
})()
