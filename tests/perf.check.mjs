// Speed budgets. Loads the map in a real browser, measures the load, a glide and a jump, and fails when a number is
// over its budget (tests/budgets.json; the bars come from docs/speed-and-mobile.md).
//
//   npm run build && npm run start          # a production build, in one terminal
//   npm run check:perf                      # desktop and phone (4x CPU slowdown), median of 3, "local" budgets
//   node tests/perf.check.mjs --url https://… --profile ci --runs 1 --json out.json
//
// Needs the ?debug hook (window.__map), which the map exposes only with ?debug in the address. Uses playwright-core
// with an installed Chrome (CHROME=<path> to choose). Frame rates in headless Chrome depend on the machine: compare
// runs made the same way on the same machine; the "ci" profile is deliberately loose on timings.
import { chromium, devices } from "playwright-core";
import fs from "node:fs";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const BASE = opt("url", process.env.BASE ?? "http://localhost:3100");
const PROFILE = opt("profile", "local");
const RUNS = Number(opt("runs", 3));
const MODES = opt("modes", "desktop,mobile").split(",");
// --headed: a visible browser window (the real GPU path; headless numbers flatter the map). --view: which saved view
// to measure: default, permitting (?preset=permitting) or ten (ten layers on at once).
const HEADED = args.includes("--headed");
const VIEW = opt("view", "default");
const TEN = "state,leases,federal,local,oilgas,waters,countygov,waterboards,coastalzone,trpa";
// animals: the Animals layer on over the Bay Area at zoom 10, where the creatures move (the living map's heavy case).
const QUERY = VIEW === "permitting" ? "&preset=permitting" : VIEW === "ten" ? `&layers=${TEN}` : VIEW === "animals" ? "&layers=state,leases,federal,local,animals&view=37.6,-122.1,10,0,0" : "";
const allBudgets = JSON.parse(fs.readFileSync(new URL("./budgets.json", import.meta.url), "utf8"));
const budgets = allBudgets[PROFILE];
if (!budgets) { console.error(`no "${PROFILE}" profile in tests/budgets.json`); process.exit(2); }
const CANDIDATES = [process.env.CHROME, process.env.PW_CHROME, `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean);
const executablePath = CANDIDATES.find((p) => fs.existsSync(p));

// --layers: each layer's ceiling on draw time (docs/layer-standards.md). For every view in tests/layer-views.json:
// the map is redrawn 60 times with the layer off and 60 times with it on, at that view; the difference of the
// medians must be within the manifest's budget.drawMs. Desktop size; with --headed, in a visible window.
if (args.includes("--layers")) {
  const views = JSON.parse(fs.readFileSync(new URL("./layer-views.json", import.meta.url), "utf8")).views;
  const browser = await chromium.launch({ headless: !HEADED, ...(executablePath ? { executablePath } : {}), args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=default"] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  const cost = async (query) => {
    await page.goto(`${BASE}/?debug=1&ref=none&${query}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__map && typeof window.__map.loaded === "function" && window.__map.loaded(), null, { timeout: 60000 });
    await page.waitForTimeout(4000);
    return page.evaluate(() => { const m = window.__map, t = []; for (let i = 0; i < 60; i++) { const a = performance.now(); m.redraw(); t.push(performance.now() - a); } t.sort((x, y) => x - y); return t[30]; });
  };
  let bad = 0;
  const rows = {};
  console.log(`\ndraw time added per layer (${HEADED ? "visible browser" : "headless"})`);
  for (const v of views) {
    const budget = JSON.parse(fs.readFileSync(new URL(`../layers/${v.id}/manifest.json`, import.meta.url), "utf8")).budget?.drawMs ?? 2;
    const at = `view=${v.center[1]},${v.center[0]},${v.zoom},0,0`;
    const off = await cost(`layers=state,leases,federal,local&${at}`);
    const on = await cost(`layers=state,leases,federal,local,${v.urlName}&${at}`);
    const added = Math.round((on - off) * 100) / 100;
    rows[v.id] = { off: Math.round(off * 100) / 100, on: Math.round(on * 100) / 100, added, budget };
    if (added > budget) bad++;
    console.log(`  ${added > budget ? "OVER" : "ok  "}  ${v.id.padEnd(24)} off ${off.toFixed(2)} ms  on ${on.toFixed(2)} ms  added ${added.toFixed(2)} ms   budget ${budget}`);
  }
  await browser.close();
  const jf = opt("json", null);
  if (jf) fs.writeFileSync(jf, JSON.stringify({ when: new Date().toISOString(), url: BASE, headed: HEADED, layers: rows }, null, 1));
  console.log(bad ? `\n${bad} over budget` : "\nall within budget");
  process.exit(bad ? 1 : 0);
}

async function once(mode) {
  const mobile = mode === "mobile";
  const browser = await chromium.launch({ headless: !HEADED, ...(executablePath ? { executablePath } : {}), args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=default"] });
  const context = await browser.newContext(mobile ? { ...devices["iPhone 13"] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  if (mobile) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    window.__lt = [];
    try { new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lt.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) }); }).observe({ type: "longtask", buffered: true }); } catch {}
    const poll = setInterval(() => {
      const m = window.__map;
      if (!m || typeof m.once !== "function") return;
      clearInterval(poll);
      const t = () => Math.round(performance.now());
      m.once("idle", () => { window.__idleAt = t(); });
      // Marks: any circle or symbol drawn in the registry's mark bands (lease clusters and points, whatever a build adds).
      const marks = () => {
        const order = m.getLayersOrder();
        const ids = order.slice(order.indexOf("slot-under-marks") + 1, order.indexOf("slot-top")).filter((id) => ["circle", "symbol"].includes(m.getLayer(id)?.type));
        try { if (ids.length && m.queryRenderedFeatures({ layers: ids }).length) { window.__marksAt = t(); m.off("render", marks); } } catch {}
      };
      m.on("render", marks);
    }, 10);
  });
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(`${BASE}/?debug=1${QUERY}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__map && typeof window.__map.getStyle === "function", null, { timeout: 60000 });
  const settled = await page.evaluate(() => new Promise((resolve) => {
    const map = window.__map;
    let quietSince = null;
    const started = performance.now();
    const tick = () => {
      const now = performance.now();
      const quiet = map.loaded() && !map.isMoving() && map.areTilesLoaded();
      if (!quiet) quietSince = null; else if (quietSince === null) quietSince = now;
      if (quietSince !== null && now - quietSince >= 500) return resolve(Math.round(quietSince));
      if (now - started > 60000) return resolve(-1);
      setTimeout(tick, 50);
    };
    tick();
  }));
  const load = await page.evaluate((s) => {
    const tasks = window.__lt.filter((t) => s < 0 || t.start <= s);
    const style = window.__map.getStyle();
    return {
      marks: window.__marksAt ?? null, idle: window.__idleAt ?? null, settled: s,
      longest: tasks.reduce((a, t) => Math.max(a, t.dur), 0), longTotal: tasks.reduce((a, t) => a + t.dur, 0),
      dom: document.querySelectorAll("*").length,
      layers: style.layers.filter((l) => !l.id.startsWith("slot-")).length,
      dem: Object.values(style.sources).filter((x) => x.type === "raster-dem").length,
    };
  }, settled);
  const pan = await page.evaluate(async () => {
    const map = window.__map;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const before = window.__lt.length;
    const gaps = [];
    let running = true, last = performance.now();
    const frame = (t) => { gaps.push(t - last); last = t; if (running) requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
    map.easeTo({ center: [-122.3, 37.9], zoom: 8.5, duration: 2500 }); await wait(3200);
    map.easeTo({ center: [-118.3, 34.0], zoom: 8.5, duration: 2500 }); await wait(3200);
    map.easeTo({ center: [-119.5, 37.3], zoom: 5.4, duration: 2500 }); await wait(3500);
    running = false;
    return { worstFrame: Math.round(Math.max(...gaps)), panLong: window.__lt.slice(before).reduce((a, t) => a + t.dur, 0) };
  });
  const bay = await page.evaluate(() => new Promise((resolve) => {
    const map = window.__map, t0 = performance.now();
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(Math.round(performance.now() - t0)); } };
    map.once("idle", fin);
    setTimeout(fin, 20000);
    map.jumpTo({ center: [-122.3, 37.9], zoom: 9 });
  }));
  // A second jump (Los Angeles at z10), and for both: "settled" = idle and then quiet for 500 ms (effects included).
  const jumpSettle = (center, zoom) => page.evaluate(([c, z]) => new Promise((resolve) => {
    const map = window.__map, t0 = performance.now();
    let idleAt = null, quietSince = null;
    map.once("idle", () => { idleAt = Math.round(performance.now() - t0); });
    const tick = () => {
      const now = performance.now();
      const quiet = map.loaded() && !map.isMoving() && map.areTilesLoaded();
      if (!quiet) quietSince = null; else if (quietSince === null) quietSince = now;
      if (quietSince !== null && now - quietSince >= 500) return resolve({ idle: idleAt ?? Math.round(quietSince - t0), settled: Math.round(quietSince - t0) });
      if (now - t0 > 20000) return resolve({ idle: idleAt, settled: -1 });
      setTimeout(tick, 25);
    };
    map.jumpTo({ center: c, zoom: z });
    tick();
  }), [center, zoom]);
  await page.evaluate(() => new Promise((r) => { window.__map.jumpTo({ center: [-119.5, 37.3], zoom: 5.4 }); setTimeout(r, 2500); }));
  const b2 = await jumpSettle([-122.3, 37.9], 9);
  await page.waitForTimeout(800);
  const la = await jumpSettle([-118.3, 34.0], 10);
  await browser.close();
  return { ...load, ...pan, bay, baySettled: b2.settled, la: la.idle, laSettled: la.settled, errors: errors.length };
}

const LABEL = { marks: "Marks on screen (ms)", idle: "Map first idle (ms)", settled: "Settled, effects included (ms)", longest: "Longest task at load (ms)", longTotal: "All long tasks at load (ms)", worstFrame: "Worst glide frame (ms)", panLong: "Long tasks while gliding (ms)", bay: "Bay Area z9 jump to idle (ms)", baySettled: "Bay Area z9 jump, settled (ms)", la: "Los Angeles z10 jump to idle (ms)", laSettled: "Los Angeles z10 jump, settled (ms)", dom: "DOM elements", layers: "Style layers drawn", dem: "Elevation sources", errors: "Console errors" };
const med = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const out = {};
let over = 0;
for (const mode of MODES) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(await once(mode));
  const m = Object.fromEntries(Object.keys(runs[0]).map((k) => [k, med(runs.map((r) => r[k]))]));
  out[mode] = m;
  console.log(`\n${mode} · ${VIEW} view · ${HEADED ? "visible browser" : "headless"} (${PROFILE} budgets, median of ${RUNS})`);
  for (const [k, label] of Object.entries(LABEL)) {
    const b = allBudgets.views?.[VIEW]?.[mode]?.[k] ?? budgets[mode]?.[k];
    const bad = b != null && (m[k] == null || m[k] > b);
    if (bad) over++;
    console.log(`  ${bad ? "OVER" : "ok  "}  ${label.padEnd(34)} ${String(m[k]).padStart(6)}${b != null ? `   budget ${b}` : ""}`);
  }
}
const json = opt("json", null);
if (json) fs.writeFileSync(json, JSON.stringify({ when: new Date().toISOString(), url: BASE, profile: PROFILE, runs: RUNS, view: VIEW, headed: HEADED, ...out }, null, 1));
console.log(over ? `\n${over} over budget` : "\nall within budget");
process.exit(over ? 1 : 0);
