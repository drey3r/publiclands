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
const budgets = JSON.parse(fs.readFileSync(new URL("./budgets.json", import.meta.url), "utf8"))[PROFILE];
if (!budgets) { console.error(`no "${PROFILE}" profile in tests/budgets.json`); process.exit(2); }
const CANDIDATES = [process.env.CHROME, process.env.PW_CHROME, `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean);
const executablePath = CANDIDATES.find((p) => fs.existsSync(p));

async function once(mode) {
  const mobile = mode === "mobile";
  const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=default"] });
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
  await page.goto(`${BASE}/?debug=1`, { waitUntil: "domcontentloaded" });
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
  await browser.close();
  return { ...load, ...pan, bay, errors: errors.length };
}

const LABEL = { marks: "Marks on screen (ms)", idle: "Map first idle (ms)", settled: "Settled, effects included (ms)", longest: "Longest task at load (ms)", longTotal: "All long tasks at load (ms)", worstFrame: "Worst glide frame (ms)", panLong: "Long tasks while gliding (ms)", bay: "Bay Area z9 jump to idle (ms)", dom: "DOM elements", layers: "Style layers drawn", dem: "Elevation sources", errors: "Console errors" };
const med = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const out = {};
let over = 0;
for (const mode of MODES) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(await once(mode));
  const m = Object.fromEntries(Object.keys(runs[0]).map((k) => [k, med(runs.map((r) => r[k]))]));
  out[mode] = m;
  console.log(`\n${mode} (${PROFILE} budgets, median of ${RUNS})`);
  for (const [k, label] of Object.entries(LABEL)) {
    const b = budgets[mode]?.[k];
    const bad = b != null && (m[k] == null || m[k] > b);
    if (bad) over++;
    console.log(`  ${bad ? "OVER" : "ok  "}  ${label.padEnd(34)} ${String(m[k]).padStart(6)}${b != null ? `   budget ${b}` : ""}`);
  }
}
const json = opt("json", null);
if (json) fs.writeFileSync(json, JSON.stringify({ when: new Date().toISOString(), url: BASE, profile: PROFILE, runs: RUNS, ...out }, null, 1));
console.log(over ? `\n${over} over budget` : "\nall within budget");
process.exit(over ? 1 : 0);
