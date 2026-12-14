// npm run theme:preview -- <theme>
// Builds the app with a theme and saves five screenshots into that theme's folder: the default map (preview.png),
// the layers panel open, a lease file, the species browser, and a phone. Runs its own dev server on port 3190 and
// puts the working tree's generated theme files back to the site's own theme afterwards.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const name = process.argv[2];
if (!name || !fs.existsSync(path.join(root, "themes", name, "theme.json"))) { console.error("usage: npm run theme:preview -- <theme>   (a folder under themes/)"); process.exit(2); }
const PORT = 3190, BASE = `http://localhost:${PORT}`;
const env = { ...process.env, THEME: name };
const run = (script) => execFileSync("node", [path.join(root, "scripts", script)], { cwd: root, env, stdio: "ignore" });
for (const s of ["build-registry.mjs", "sync-data.mjs", "build-context.mjs", "build-places.mjs", "build-search.mjs"]) run(s);
const server = spawn(path.join(root, "node_modules/.bin/next"), ["dev", "-p", String(PORT)], { cwd: root, env, stdio: "ignore" });
const exe = [process.env.CHROME, process.env.PW_CHROME, `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].filter(Boolean).find((p) => fs.existsSync(p));
let failed = false;
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 1000)); }
  const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=default"] });
  const shots = [
    ["preview", "/", {}],
    ["layers", "/", { open: "lands" }],
    ["lease-file", "/lease/3277", {}],
    ["species-browser", "/species", {}],
    ["phone", "/", { phone: true }],
  ];
  for (const [file, url, o] of shots) {
    const page = await browser.newPage(o.phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE + url, { waitUntil: "load", timeout: 120000 });
    await page.waitForTimeout(9000);
    if (o.open) { await page.locator(`[data-module=${o.open}] [data-module-open]`).click(); await page.waitForTimeout(600); }
    await page.screenshot({ path: path.join(root, "themes", name, `${file}.png`) });
    if (errors.length) { failed = true; console.error(`${file}: page errors: ${errors.join(" | ")}`); }
    else console.log(`themes/${name}/${file}.png`);
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
  // Back to the site's own theme.
  execFileSync("node", [path.join(root, "scripts/build-registry.mjs")], { cwd: root, env: { ...process.env, THEME: "" }, stdio: "ignore" });
}
process.exit(failed ? 1 : 0);
