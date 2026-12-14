// The quick tier: about a dozen checks of the things that must never break. Under three minutes.
//
//   npm run build && npm run start     # a production build on port 3100 (or BASE=<a deployed site>)
//   npm run check:quick
//
// Everything else is the full tier (tests/ui.check.mjs, by area). docs/releasing.md says when each runs.
import fs from "node:fs";
import { BASE, DESKTOP, PHONE, assert, idle, jump, layersOn, open, param, rendered, runner, toScreen } from "./lib.mjs";

const budgets = JSON.parse(fs.readFileSync(new URL("./budgets.json", import.meta.url), "utf8")).local;
const { check, done } = await runner({ timeout: 90 });
const NATURE = "layers=state,leases,federal,local,animals,plants";
const SAC = "view=38.58,-121.6,9.2,0,0";

/** The share of the map's pixels that differ between two screenshots of it (creatures and controls hidden). */
async function mapDiff(page, a, b) {
  return page.evaluate(async ([x, y]) => {
    const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
    const [p, q] = await Promise.all([load(x), load(y)]);
    const px = (im) => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
    const d1 = px(p), d2 = px(q);
    let diff = 0, purple = 0;
    for (let i = 0; i < d1.length; i += 4) {
      if (Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2]) > 36) diff++;
      // Purple or pink: red and blue both well above green.
      const r = d2[i], g = d2[i + 1], bl = d2[i + 2];
      if (r - g > 40 && bl - g > 30) purple++;
    }
    return { diff: diff / (d1.length / 4), purple: purple / (d1.length / 4) };
  }, [`data:image/png;base64,${a.toString("base64")}`, `data:image/png;base64,${b.toString("base64")}`]);
}
const mapShot = async (page) => {
  await page.addStyleTag({ content: ".cr-holder, [data-map-cover], .maplibregl-control-container { visibility: hidden !important; }" });
  await page.waitForTimeout(300);
  const box = await page.locator(".maplibregl-canvas").boundingBox();
  return page.screenshot({ clip: { x: box.x + 40, y: box.y + 40, width: Math.min(900, box.width - 80), height: box.height - 80 } });
};

await check("the default view loads within its size and speed budgets, with no errors", async (page) => {
  const t0 = Date.now();
  await page.goto(`${BASE}/?debug=1`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__map && window.__map.getLayer && window.__map.getLayer("lease-pt") && window.__map.queryRenderedFeatures({ layers: ["cluster"] }).length > 0, null, { timeout: 30000 });
  const marks = Date.now() - t0;
  await idle(page);
  await page.waitForTimeout(1500);
  const dom = await page.evaluate(() => document.querySelectorAll("*").length);
  assert(dom < budgets.desktop.dom, `${dom} elements in the default view (budget ${budgets.desktop.dom})`);
  assert(marks < budgets.desktop.marks * 2, `lease marks took ${marks} ms (budget ${budgets.desktop.marks}; twice that allowed here, the speed check measures it properly)`);
  assert((await page.locator("#list-scroll li[id^=card-]").count()) > 0, "no lease cards in the list");
  console.log(`      ${dom} elements, marks on screen in ${marks} ms`);
});

await check("Nature on changes nothing but the creatures: same colours statewide and at Sacramento, no purple, none statewide, at most six close in", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [name, view] of [["statewide", ""], ["Sacramento", `&${SAC}`]]) {
    await open(page, `/?layers=state,leases,federal,local${view}`);
    await page.waitForTimeout(1500);
    const off = await mapShot(page);
    await open(page, `/?${NATURE}${view}`);
    await page.waitForTimeout(3500);
    const n = await page.locator(".cr-holder").count();
    if (name === "statewide") assert(n === 0, `${n} creatures at the statewide view`);
    else assert(n > 0 && n <= 6, `${n} creatures at the Sacramento view (1 to 6 expected)`);
    const on = await mapShot(page);
    const d = await mapDiff(page, off, on);
    assert(d.diff < 0.004, `${name}: ${(d.diff * 100).toFixed(2)}% of the map's pixels changed with Nature on`);
    assert(d.purple < 0.0005, `${name}: purple or pink on the map (${(d.purple * 100).toFixed(3)}% of pixels)`);
    assert(!(await page.evaluate(() => window.__map.getStyle().layers.some((l) => /species-(animals|plants)-(wash|line|name)$/.test(l.id)))), "a wash, range line or range name layer is still in the style");
  }
  // One of a species, endangered before the rest.
  const tiers = await page.evaluate(() => [...document.querySelectorAll(".cr-holder .cr")].map((e) => [e.dataset.species, Number(e.dataset.tier)]));
  assert(new Set(tiers.map((t) => t[0])).size === tiers.length, "a species appears twice");
  assert(tiers.some((t) => t[1] === 1), "no endangered species among those shown at Sacramento");
});

await check("a phone shows at most four creatures", async (page) => {
  await open(page, `/?${NATURE}&view=37.6,-122.1,10,0,0`);
  await page.waitForTimeout(3500);
  const n = await page.locator(".cr-holder").count();
  assert(n > 0 && n <= 4, `${n} creatures on a phone`);
}, PHONE);

await check("critical habitat is a light poppy highlight", async (page) => {
  await open(page, `/?layers=state,leases,federal,local,criticalhabitat&${SAC}`);
  await page.waitForFunction(() => window.__map.getLayer("species-critical-habitat-fill"), null, { timeout: 20000 });
  const p = await page.evaluate(() => { const m = window.__map; return { fill: m.getPaintProperty("species-critical-habitat-fill", "fill-color"), line: m.getPaintProperty("species-critical-habitat-line", "line-color"), name: m.getPaintProperty("species-critical-habitat-name", "text-color"), pattern: m.getPaintProperty("species-critical-habitat-fill", "fill-pattern") }; });
  const poppy = (c) => { const m = /^#(..)(..)(..)$/.exec(c); if (!m) return false; const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16)); return r > 200 && g > 90 && g < 160 && b < 90; };
  assert(poppy(p.fill) && poppy(p.line) && !p.pattern, `critical habitat is not a plain poppy fill and edge: ${JSON.stringify(p)}`);
  assert(!poppy(p.name), "unit names are in poppy, not ink");
});

await check("a species opens from its address with its area in poppy, and clears by the chip, Esc and a click on empty map", async (page) => {
  const at = "/?select=species:whitebark-pine&view=39.05,-120.05,9.6,0,0";
  const shown = () => page.evaluate(() => { const m = window.__map; return m.getLayer("species-plants-sel-line") && m.getLayoutProperty("species-plants-sel-line", "visibility") === "visible" ? m.queryRenderedFeatures({ layers: ["species-plants-sel-line"] }).length : 0; });
  const cleared = async (how) => {
    await page.waitForTimeout(700);
    assert((await page.locator("#sel-chip").count()) === 0 && (await page.locator("#species-card").count()) === 0, `${how}: the chip or the card is still there`);
    assert((await shown()) === 0, `${how}: the area is still drawn`);
    assert(!param(page, "select"), `${how}: select= is still in the address`);
    assert(!layersOn(page).includes("plants"), `${how}: the Plants layer, switched on only for the visit, is still on`);
  };
  const pick = async () => {
    await open(page, at);
    await page.waitForFunction(() => document.querySelector("#sel-chip"), null, { timeout: 20000 });
    await page.waitForFunction(() => { const m = window.__map; return m.getLayer("species-plants-sel-line") && m.queryRenderedFeatures({ layers: ["species-plants-sel-line"] }).length > 0; }, null, { timeout: 20000 });
    assert((await page.locator("#sel-chip").textContent()).includes("Whitebark pine"), "the chip does not name the species");
    assert((await page.locator("#species-card [data-open-file]").count()) === 1, "no Open file on the species card");
    assert(/^#e3/i.test(await page.evaluate(() => window.__map.getPaintProperty("species-plants-sel-line", "line-color"))), "the area is not poppy");
  };
  await pick();
  await page.locator("#sel-chip button").click();
  await cleared("chip ✕");
  await pick();
  await page.keyboard.press("Escape");
  await cleared("Esc");
  await pick();
  const p = await toScreen(page, [-120.03, 39.09]); // the middle of Lake Tahoe: nothing to select
  await page.mouse.click(p.x, p.y);
  await cleared("a click on empty map");
  await pick();
  await page.locator("#species-card button[aria-label^=Close]").click();
  await cleared("card ✕");
});

await check("layers panel: four modules; a master switch restores what was on; only and back; lease filters still filter", async (page) => {
  await open(page);
  const mods = await page.locator("#layer-modules [data-module]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  assert(mods.join(", ") === "Lands, Oversight, Nature, Base map", `modules are ${mods.join(", ")}`);
  assert((await page.locator("#layer-modules [data-row]").count()) === 0, "a module is open in the default view (its rows are in the page)");
  // Lands: the master switch off, then on: the same four layers.
  const before = layersOn(page).sort().join();
  const lands = page.locator("[data-module=lands] [data-module-switch]");
  await lands.click();
  await page.waitForTimeout(400);
  assert(layersOn(page).join() === "none", `Lands off left ${layersOn(page)}`);
  await lands.click();
  await page.waitForTimeout(400);
  assert(layersOn(page).sort().join() === before, `Lands back on gave ${layersOn(page)}, was ${before}`);
  // Oversight: on (everything), only Regional Water Boards, and back.
  await page.locator("[data-module=oversight] [data-module-switch]").click();
  await page.locator("[data-module=oversight] [data-module-open]").click();
  await page.waitForTimeout(400);
  const overs = ["coastalzone", "countygov", "sanctuaries", "trpa", "usace", "waterboards"];
  const onNow = () => layersOn(page).filter((l) => overs.includes(l)).sort().join();
  const all = onNow();
  assert(all.split(",").length >= 5, `Oversight on switched on only ${all}`);
  await page.locator("[data-row=agency-waterboards]").hover();
  await page.locator("[data-only=agency-waterboards]").click();
  await page.waitForTimeout(400);
  assert(onNow() === "waterboards", `only Regional Water Boards left ${onNow()}`);
  await page.locator("[data-only=agency-waterboards]").click();
  await page.waitForTimeout(400);
  assert(onNow() === all, `a second press gave ${onNow()}, was ${all}`);
  // The master switch remembers a part of the module too.
  await page.locator("[data-row=agency-trpa] [role=switch]").click();
  const part = onNow();
  await page.locator("[data-module=oversight] [data-module-switch]").click();
  await page.waitForTimeout(300);
  assert(onNow() === "", "Oversight off left layers on");
  await page.keyboard.press("o");
  await page.waitForTimeout(400);
  assert(onNow() === part, `the O key gave ${onNow()}, was ${part}`);
  // Lease filters, behind Filter leases.
  await page.locator("[data-module=lands] [data-module-open]").click();
  await page.locator("#filter-leases").click();
  const n0 = await page.locator("#list-tab-leases").textContent();
  await page.getByRole("button", { name: "Candidates for review" }).click();
  await page.waitForTimeout(800);
  assert(param(page, "first") === "1" || (await page.locator("#list-tab-leases").textContent()) !== n0, "the Candidates filter changed nothing");
  await page.locator("#panel-back").click();
  assert((await page.locator("[data-module=lands] [data-filtered]").count()) > 0, "no 'filtered' mark on Lands while a filter is on");
});

await check("Nature says 530 in the tab and on the hub", async (page) => {
  await open(page);
  assert(/Nature\s*530/.test(await page.locator("#list-tab-species").textContent()), `the tab reads "${await page.locator("#list-tab-species").textContent()}"`);
  await page.goto(`${BASE}/explore`, { waitUntil: "load" });
  const tile = await page.locator("a[href='/species'], [data-home=species]").first().textContent();
  assert(/Nature/.test(tile) && /530/.test(tile), `the hub tile reads "${tile}"`);
});

await done("quick checks");
