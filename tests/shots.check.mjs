// Screenshot comparison: the home view and three zooms (5, 8, 12), with the default layers and with every layer on,
// taken from two builds of the map and compared pixel by pixel. Reduced motion is on, so nothing live is in the
// picture (no clouds, a still sea).
//
//   node tests/shots.check.mjs --base http://localhost:3101 --head http://localhost:3100 [--out shots] [--max 0.5]
//
// `base` is the build to compare against (main, or the live site), `head` the change. A picture "differs" when more
// than --max percent of its pixels are more than 24 apart in any channel. Both must run in the same browser on the
// same machine: GPUs draw slightly differently, so stored pictures from another machine would not compare.
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const BASE = opt("base"), HEAD = opt("head", "http://localhost:3100"), OUT = opt("out", "shots"), MAX = Number(opt("max", 0.5));
if (!BASE) { console.error("--base <url> is required"); process.exit(2); }
const CANDIDATES = [process.env.CHROME, process.env.PW_CHROME, `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean);
const executablePath = CANDIDATES.find((p) => fs.existsSync(p));
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
// Every stack layer by its address name, read from the manifests (so a new layer is in the "all" picture).
const dir = new URL("../layers/", import.meta.url);
const stack = fs.readdirSync(dir).filter((n) => fs.existsSync(new URL(`${n}/manifest.json`, dir))).map((n) => JSON.parse(fs.readFileSync(new URL(`${n}/manifest.json`, dir), "utf8"))).filter((l) => l.group === "stack").map((l) => l.urlName ?? l.id);
const VIEWS = { home: null, z5: { center: [-119.5, 37.3], zoom: 5 }, z8: { center: [-122.3, 37.9], zoom: 8 }, z12: { center: [-120.09, 38.96], zoom: 12 } };
const CONFIGS = { default: "", all: `layers=${stack.join(",")}` };

async function take(url, name) {
  const dest = path.join(OUT, name);
  fs.mkdirSync(dest, { recursive: true });
  for (const [cfg, qs] of Object.entries(CONFIGS)) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    await p.goto(`${url}/?debug=1${qs ? `&${qs}` : ""}`);
    await p.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 90000 });
    for (const [vn, view] of Object.entries(VIEWS)) {
      if (view) await p.evaluate((v) => { window.__map.jumpTo(v); }, view);
      for (let i = 0; i < 3; i++) { await p.waitForFunction(() => window.__map.areTilesLoaded() && !window.__map.isMoving(), null, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(1500); }
      await p.locator(".maplibregl-canvas").screenshot({ path: path.join(dest, `${cfg}-${vn}.png`) });
    }
    await ctx.close();
  }
}
await take(BASE, "base");
await take(HEAD, "head");
const page = await browser.newPage();
let bad = 0;
for (const f of fs.readdirSync(path.join(OUT, "base")).filter((x) => x.endsWith(".png")).sort()) {
  const [a, b] = ["base", "head"].map((d) => "data:image/png;base64," + fs.readFileSync(path.join(OUT, d, f)).toString("base64"));
  const r = await page.evaluate(async ([a, b]) => {
    const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return { pct: 100 };
    const px = (i) => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const da = px(ia), db = px(ib);
    let n = 0;
    for (let k = 0; k < da.length; k += 4) if (Math.max(Math.abs(da[k] - db[k]), Math.abs(da[k + 1] - db[k + 1]), Math.abs(da[k + 2] - db[k + 2])) > 24) n++;
    return { pct: (100 * n) / (da.length / 4) };
  }, [a, b]);
  const fail = r.pct > MAX;
  if (fail) bad++;
  console.log(`${fail ? "DIFF" : "same"}  ${f}  ${r.pct.toFixed(3)}% of pixels differ`);
}
await browser.close();
console.log(bad ? `\n${bad} picture(s) differ by more than ${MAX}%: look at ${OUT}/base and ${OUT}/head` : "\npictures match");
process.exit(bad ? 1 : 0);
