// Shared by the check suites: one browser, one way to open the map and wait for it, and the bookkeeping.
// The checks run against a production build (`npm run build && npm run start`) or a deployed site: pages are
// opened with ?debug so the map exposes window.__map there too. BASE=<url> chooses the site.
import { chromium } from "playwright-core";
import fs from "node:fs";

export const BASE = process.env.BASE ?? "http://localhost:3100";
export const SLOW = Number(process.env.SLOW ?? 1);
const CANDIDATES = [
  process.env.CHROME,
  process.env.PW_CHROME,
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const executablePath = CANDIDATES.find((p) => fs.existsSync(p));
export const launch = () => chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=default"] });

const OCEAN_FLOW = { time: "2026-11-11T18:00Z", lat0: 31, lon0: -128, step: 1, nx: 12, ny: 13, u: Array(156).fill(0.1), v: Array(156).fill(-0.2), swell: { from: 290, period: 10, height: 2 }, source: "test" };
export const assert = (c, msg) => { if (!c) throw new Error(msg); };
export const PHONE = { width: 390, height: 844 };
export const DESKTOP = { width: 1440, height: 900 };

/** A runner: `check(name, fn, viewport)`, then `done()` prints the tally and sets the exit code. ONLY=<regex> picks checks by name. */
export async function runner({ timeout = 90 } = {}) {
  const browser = await launch();
  const only = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;
  const results = [];
  let failed = 0;
  const t00 = Date.now();
  async function check(name, fn, view = DESKTOP, opts = {}) {
    if (only && !only.test(name)) return;
    const t0 = Date.now();
    const phone = view.width < 600;
    const ctx = await browser.newContext({ viewport: view, isMobile: phone, hasTouch: phone, ...opts });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Outside services are never called from a check: the sea's flow is answered here, the place search answers nothing.
    await page.route("**/api/ocean", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(OCEAN_FLOW) }));
    await page.route("https://photon.komoot.io/**", (r) => r.fulfill({ contentType: "application/json", body: '{"type":"FeatureCollection","features":[]}' }));
    try {
      await Promise.race([fn(page), new Promise((_, no) => setTimeout(() => no(new Error(`timed out after ${timeout * SLOW} s`)), timeout * 1000 * SLOW))]);
      if (errors.length) throw new Error(`page errors: ${errors.join(" | ")}`);
      results.push(`ok    ${name}`);
      console.log(`ok    ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    } catch (e) {
      failed++;
      results.push(`FAIL  ${name}: ${String(e.message).split("\n")[0]}`);
      console.log(results.at(-1));
    } finally {
      await ctx.close();
    }
  }
  async function done(label = "checks") {
    await browser.close();
    console.log(`\n${results.length - failed} of ${results.length} ${label} passed in ${((Date.now() - t00) / 1000).toFixed(0)} s`);
    if (failed) { console.log(results.filter((r) => r.startsWith("FAIL")).join("\n")); process.exitCode = 1; }
  }
  return { check, done };
}

const withDebug = (path) => `${path}${path.includes("?") ? "&" : "?"}debug=1`;
/** Open a map address and wait for the map and its lease marks. */
export async function open(page, path = "/") {
  await page.goto(BASE + withDebug(path), { waitUntil: "load", timeout: 90000 * SLOW });
  await page.waitForFunction(() => window.__map && window.__map.loaded() && window.__map.getLayer("lease-pt"), null, { timeout: 60000 * SLOW });
  await idle(page);
}
/** The map has stopped loading tiles (or six seconds have passed: the moving water never lets it report idle). */
export async function idle(page) {
  await page.waitForTimeout(300);
  await page.evaluate(() => new Promise((r) => { const m = window.__map; const t = setTimeout(r, 6000); if (m.loaded() && m.areTilesLoaded()) { clearTimeout(t); return r(); } m.once("idle", () => { clearTimeout(t); r(); }); }));
  await page.waitForTimeout(300);
}
export const jump = (page, center, zoom) => page.evaluate(([c, z]) => { window.__map.jumpTo({ center: c, zoom: z, pitch: 0, bearing: 0 }); }, [center, zoom]).then(() => idle(page));
export const toScreen = (page, lngLat) => page.evaluate((c) => { const r = window.__map.getCanvas().getBoundingClientRect(); const q = window.__map.project(c); return { x: r.left + q.x, y: r.top + q.y }; }, lngLat);
export const param = (page, k) => new URL(page.url()).searchParams.get(k);
/** Which of these registry layers the address says are on. */
export const layersOn = (page) => (param(page, "layers") ?? "").split(",").filter(Boolean);
/** Rendered features of some style layers (those that exist). */
export const rendered = (page, layers) => page.evaluate((ls) => { const m = window.__map; const have = ls.filter((l) => m.getLayer(l)); return have.length ? m.queryRenderedFeatures({ layers: have }).length : 0; }, layers);
