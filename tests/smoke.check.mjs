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
  assert((await page.locator("#list-scroll li").count()) > 0, "no cards in the list");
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
    await page.waitForSelector("#species-card [data-open-file]", { timeout: 10000 }).catch(() => { throw new Error("no Open file on the species card"); });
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

const matchN = async (page) => Number((await page.locator("#lease-match").textContent()).split(" of ")[0].replace(/\D/g, ""));
const leasesData = async (page) => page.evaluate(async () => (await (await fetch("/data/leases.min.json")).json()).leases.map((l) => ({ p: l.p, k: l.k, ts: l.ts ?? [l.t], xs: l.xs })));

await check("layers panel: Leases, Infrastructure, Lands, Oversight, Nature, Water; Leases open at load; no Base map; county lines and names under Oversight; clouds under Map effects; a master switch restores what was on; only and back", async (page) => {
  await open(page);
  const mods = await page.locator("#layer-modules [data-module]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  assert(mods.join(", ") === "Leases, Infrastructure, Lands, Oversight, Nature, Water", `modules are ${mods.join(", ")}`);
  const open0 = await page.locator("#layer-modules [data-module]:has([data-row], [data-kind])").evaluateAll((els) => els.map((e) => e.dataset.module));
  assert(open0.join() === "leases", `open at load: ${open0.join() || "none"} (only Leases should be)`);
  assert(/of [\d,]+ lease sites match/.test(await page.locator("#lease-match").textContent()), "no match line at the foot of the Leases module");
  // Lands: the master switch off, then on: the same layers.
  const before = layersOn(page).sort().join();
  const lands = page.locator("[data-module=lands] [data-module-switch]");
  await lands.click();
  await page.waitForTimeout(400);
  assert(!layersOn(page).some((l) => ["state", "federal", "local", "waters", "granted", "school"].includes(l)) && layersOn(page).includes("leases"), `Lands off left ${layersOn(page)}`);
  await lands.click();
  await page.waitForTimeout(400);
  assert(layersOn(page).sort().join() === before, `Lands back on gave ${layersOn(page)}, was ${before}`);
  // Oversight: county lines and names are its rows; on (everything), only Regional Water Boards, and back.
  await page.locator("[data-module=oversight] [data-module-open]").click();
  assert((await page.locator("[data-module=oversight] [data-row=counties]").count()) === 1 && (await page.locator("[data-module=oversight] [data-row=cnames]").count()) === 1, "County lines and County names are not rows of Oversight");
  await page.locator("[data-row=counties] [role=switch]").click();
  await page.waitForTimeout(300);
  assert(param(page, "counties") === "0", "the County lines switch did not write ?counties=0");
  await page.locator("[data-row=counties] [role=switch]").click();
  await page.locator("[data-module=oversight] [data-module-switch]").click();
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
  await page.locator("[data-row=agency-trpa] [role=switch]").click();
  const part = onNow();
  await page.locator("[data-module=oversight] [data-module-switch]").click();
  await page.waitForTimeout(300);
  assert(onNow() === "", "Oversight off left layers on");
  await page.keyboard.press("o");
  await page.waitForTimeout(400);
  assert(onNow() === part, `the O key gave ${onNow()}, was ${part}`);
  // Water is a module of its own; clouds are a map effect, with their time only while they are on.
  await page.locator("[data-module=water] [data-module-open]").click();
  assert((await page.locator("[data-module=water] [data-row]").count()) >= 1, "the Water module is empty");
  assert((await page.locator("#layer-modules [data-row=clouds]").count()) === 0, "clouds are still a layer row");
  const clouds = page.locator("#map-effects #clouds-switch");
  assert((await clouds.count()) === 1 && (await page.locator("#map-effects #terrain-switch").count()) === 1, "no Live clouds beside 3D terrain under Map effects");
  if ((await clouds.getAttribute("aria-checked")) !== "true") await clouds.click();
  await page.waitForSelector("#clouds-asof", { timeout: 20000 });
  await clouds.click();
  await page.waitForTimeout(400);
  assert((await page.locator("#clouds-asof").count()) === 0, "the clouds' time still shows with clouds off");
});

await check("Infrastructure: 'only' on Pipeline shows every pipeline lease statewide and nothing else, and the match count equals the Pipeline count; again, everything returns; the same for Cable; with Term expired it narrows, the filtered mark shows, one tap clears", async (page) => {
  await open(page);
  const total = await matchN(page);
  await page.locator("[data-module=leases] [data-pin]").click(); // keep the match line in view
  await page.locator("[data-module=infrastructure] [data-module-open]").click();
  const data = await leasesData(page);
  for (const kind of ["pipeline", "cable"]) {
    const n = Number((await page.locator(`[data-kind=${kind}] [data-kind-count]`).textContent()).replace(/\D/g, ""));
    assert(n === data.filter((l) => l.k === "infra" && l.ts.includes(kind)).length, `the ${kind} count (${n}) is not the data's`);
    await page.locator(`[data-kind=${kind}]`).hover();
    await page.locator(`[data-only-kind=${kind}]`).click();
    await page.waitForTimeout(700);
    assert((await matchN(page)) === n, `only ${kind}: ${await matchN(page)} match, the ${kind} count is ${n}`);
    assert(param(page, "kind") === kind, `only ${kind}: the address says kind=${param(page, "kind")}`);
    const on = await page.locator("[data-kind] [role=switch][aria-checked=true]").count();
    assert(on === 1, `only ${kind}: ${on} kinds are on`);
    // On the map: every mark drawn is of that kind.
    await idle(page);
    const ofKind = data.filter((l) => l.k === "infra" && l.ts.includes(kind)).map((l) => l.p);
    const others = await page.evaluate((ok) => window.__map.queryRenderedFeatures({ layers: ["lease-pt"] }).filter((f) => !ok.includes(String(f.properties.p))).length, ofKind);
    assert(others === 0, `only ${kind}: ${others} marks of another kind are drawn`);
    if (kind === "pipeline") {
      // Pipeline and Term expired, together.
      await page.locator("#lease-sec-status").click();
      await page.getByRole("button", { name: "Term expired" }).click();
      await page.waitForTimeout(700);
      const want = data.filter((l) => l.k === "infra" && l.ts.includes("pipeline") && l.xs === "e").length;
      assert((await matchN(page)) === want && want > 0 && want < n, `pipeline and expired: ${await matchN(page)} match, the data has ${want}`);
      assert((await page.locator("[data-module=leases] [data-filtered]").count()) === 1, "no filtered mark on Leases");
      await page.locator("[data-module=leases] [data-filtered]").click();
      await page.waitForTimeout(700);
      assert((await matchN(page)) === total && !param(page, "kind") && !param(page, "status"), "one tap on the filtered mark did not clear every lease filter");
      await page.locator(`[data-kind=${kind}]`).hover();
      await page.locator(`[data-only-kind=${kind}]`).click();
      await page.waitForTimeout(500);
    }
    await page.locator(`[data-only-kind=${kind}]`).click();
    await page.waitForTimeout(700);
    assert((await matchN(page)) === total && !param(page, "kind"), `${kind}: a second press did not bring everything back (${await matchN(page)} of ${total})`);
  }
  // A kind switched on while Lease sites is off switches Lease sites on.
  await page.locator("[data-row=leases] [role=switch]").click();
  await page.waitForTimeout(300);
  assert(!layersOn(page).includes("leases"), "Lease sites did not switch off");
  await page.locator("[data-kind=pipeline] [role=switch]").click();
  await page.waitForTimeout(600);
  assert(layersOn(page).includes("leases") && param(page, "kind") === "pipeline", "a kind switched on with Lease sites off did not switch Lease sites on with that kind alone");
  // "telecom" finds Cable.
  await page.locator("#find-layer").fill("telecom");
  await page.waitForTimeout(300);
  assert((await page.locator("[data-kind]").count()) === 1 && (await page.locator("[data-kind=cable]").count()) === 1, "searching the panel for telecom does not find Cable and telecom");
});

await check("nothing lost: every control of the old panel is within one click of its module and works", async (page) => {
  await open(page);
  const sec = async (k) => { if ((await page.locator(`#lease-sec-${k}`).getAttribute("aria-expanded")) !== "true") await page.locator(`#lease-sec-${k}`).click(); await page.waitForSelector(`[data-lease-sec-body=${k}]`); };
  const total = await matchN(page);
  const clear = async () => { if (await page.locator("[data-module=leases] [data-filtered]").count()) await page.locator("[data-module=leases] [data-filtered]").click(); await page.waitForTimeout(400); assert((await matchN(page)) === total, "clearing the filters did not bring every lease back"); };
  // Status: the three terms, the state's text, candidates, worth watching, score and place.
  await sec("status");
  for (const [name, key] of [["Term current", "current"], ["Term expired", "expired"], ["No end date on file", "none"]]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.waitForTimeout(400);
    assert(param(page, "status") === key && (await matchN(page)) < total, `${name} did not filter`);
    await page.getByRole("button", { name, exact: true }).click();
  }
  const body = page.locator("[data-lease-sec-body=status]");
  await body.locator("input[type=checkbox]").nth(0).check();
  await page.waitForTimeout(400);
  assert(param(page, "nonop") === "1", "the state's-text box did not filter");
  await body.locator("input[type=checkbox]").nth(0).uncheck();
  await body.locator("input[type=checkbox]").nth(1).check();
  await page.waitForTimeout(400);
  assert(param(page, "first") === "1", "Candidates for review only did not filter");
  await body.locator("input[type=checkbox]").nth(1).uncheck();
  await body.getByRole("switch", { name: /Worth watching/ }).click();
  await page.waitForTimeout(400);
  assert(param(page, "watch") === "1", "Worth watching did not switch on");
  await body.getByRole("switch", { name: /Worth watching/ }).click();
  await page.locator("#f-score").fill("50");
  await page.waitForTimeout(400);
  assert(param(page, "score") === "50", "the score slider did not filter");
  await page.locator("#f-region").selectOption({ index: 1 });
  await page.waitForTimeout(300);
  assert(!!param(page, "region") && (await page.locator("#f-county").count()) === 1 && (await page.locator("#f-water").count()) === 1, "Region, County or Waterbody is missing");
  await clear();
  // Era: the decade chips and the legend.
  await sec("era");
  const eras = page.locator("[data-lease-sec-body=era] fieldset button");
  assert((await eras.count()) === 7, `${await eras.count()} decade chips`);
  await eras.first().click();
  await page.waitForTimeout(400);
  assert(param(page, "era") === "pre1940", "an era chip did not filter");
  assert((await page.locator("[data-lease-sec-body=era] li").count()) === 8, "no era legend (seven eras and Unknown)");
  await clear();
  // Colour by.
  await sec("color");
  for (const name of ["Category", "Type", "Era", "Score", "Gold"]) {
    await page.locator("[data-lease-sec-body=color]").getByRole("button", { name, exact: true }).click();
    assert((await page.locator("[data-lease-sec-body=color]").getByRole("button", { name, exact: true }).getAttribute("aria-pressed")) === "true", `Colour by ${name} did not press`);
  }
  // Reference (the marks' key), Sources (data dates), Views (quick filters).
  await sec("reference");
  assert(/Candidate for review/.test(await page.locator("[data-lease-sec-body=reference]").textContent()), "no key under Reference");
  await sec("sources");
  await page.waitForFunction(() => /checked|pulled|updated|Lease/i.test(document.querySelector("[data-lease-sec-body=sources]")?.textContent ?? ""), null, { timeout: 8000 });
  await sec("views");
  await page.getByRole("button", { name: "Pre-1960 infrastructure" }).click();
  await page.waitForTimeout(400);
  assert(param(page, "era") === "pre1940,1940s,1950s" && (await matchN(page)) < total, "Pre-1960 infrastructure did not filter");
  await page.getByRole("button", { name: "Candidates for review", exact: true }).click();
  await page.waitForTimeout(400);
  assert(param(page, "first") === "1", "Candidates for review (quick filter) did not filter");
  await clear();
  // Each layer row: count, i, Browse; the oil and gas key.
  await page.locator("[data-row=leases] button[aria-label*=source]").click();
  assert((await page.locator("[data-layer-info=leases] a").count()) > 0, "i shows no source for Lease sites");
  assert((await page.locator("[data-browse=leases]").count()) === 1, "no Browse on Lease sites");
  await page.locator("[data-row=oilgas] > div > [role=switch]").click();
  await page.locator("[data-row=oilgas]").getByRole("button", { name: /^Key/ }).click();
  assert((await page.locator("[data-layer-key=oilgas]").count()) === 1, "no key for State oil & gas");
  await page.locator("[data-row=oilgas] > div > [role=switch]").click();
  // Infrastructure: one row per kind with a count; the quick chip.
  await page.locator("[data-module=infrastructure] [data-module-open]").click();
  assert((await page.locator("[data-kind]").count()) === 11, `${await page.locator("[data-kind]").count()} kinds (11 expected)`);
  await page.locator("[data-chip=utilities]").click();
  await page.waitForTimeout(400);
  assert(param(page, "type") === "cable,pipeline,outfall,power", `Utilities only gave type=${param(page, "type")}`);
  await page.locator("[data-chip=utilities]").click();
  // The top and the foot: Quick view and Save, Find a layer, Arrange, Sources, 3D terrain.
  await page.locator("#view-panel select").first().selectOption("leases");
  await page.waitForTimeout(400);
  assert(layersOn(page).join() === "leases", "the Quick view menu did not set the layers");
  await page.locator("#view-panel select").first().selectOption("default");
  await page.locator("#find-layer").fill("water boards");
  assert((await page.locator("[data-row=agency-waterboards]").count()) === 1, "Find a layer does not find Regional Water Boards");
  await page.locator("#find-layer").fill("");
  await page.locator("#arrange-open").click();
  const row = page.locator("#arrange-list [data-arrange=leases]");
  await row.getByRole("button", { name: /stands out/ }).click();
  assert((await row.getAttribute("data-look")) === "strong", "Arrange: Strong did not take");
  await page.locator("#arrange-reset").click();
  await page.locator("#panel-back").click();
  await page.locator("#sources-open").click();
  assert((await page.locator("#basemap-build").count()) === 1, "Sources at the foot shows nothing");
  await page.locator("#panel-back").click();
  await page.locator("#terrain-switch").click();
  await page.waitForTimeout(1200);
  assert(param(page, "3d") === "1", "3D terrain did not switch on");
});

await check("Nature, switched on for the first time, comes on whole: Animals, Plants and Critical habitat", async (page) => {
  await open(page);
  await page.locator("[data-module=nature] [data-module-switch]").click();
  await page.waitForTimeout(500);
  const on = layersOn(page);
  assert(["animals", "plants", "criticalhabitat"].every((l) => on.includes(l)), `Nature on gave ${on}`);
});

await check("a creature's card opens at the creature, with a pointer and Open file; nothing opens in the bottom left; a county's card opens where it was chosen", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, `/?${NATURE}&${SAC}`);
  await page.waitForSelector(".cr-holder .cr", { timeout: 20000, state: "attached" });
  await page.waitForTimeout(800);
  const cr = page.locator(".cr-holder .cr").first();
  // (A creature's own element has no size: its drawing spills out of it. Its place is its marker's.)
  const c = await page.locator(".cr-holder").first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  await cr.evaluate((e) => e.click());
  await page.waitForSelector("#species-card [data-open-file]", { timeout: 15000 });
  await page.waitForTimeout(600);
  const card = await page.locator(".card-pop").boundingBox();
  const tip = await page.locator(".card-pop .maplibregl-popup-tip").boundingBox();
  assert(tip && tip.width > 0, "the card has no pointer");
  const cx = c.x + c.width / 2, cy = c.y + c.height / 2;
  const d = Math.hypot(tip.x + tip.width / 2 - cx, tip.y + tip.height / 2 - cy);
  assert(d < 60, `the card's pointer is ${Math.round(d)} px from the creature`);
  const map = await page.locator(".maplibregl-canvas").boundingBox();
  assert(!(card.x < map.x + 30 && card.y + card.height > map.y + map.height - 60), "the card is in the bottom left corner");
  assert((await page.locator(".card-pop").count()) === 1, "more than one card");
  // A county chosen by address: its card is on the map, in view, with Open file.
  await open(page, "/?select=county:placer");
  await page.waitForSelector("#name-card a[href='/county/placer']", { timeout: 20000 });
  const nb = await page.locator(".card-pop").boundingBox();
  const m2 = await page.locator(".maplibregl-canvas").boundingBox();
  assert(nb.x >= m2.x && nb.x + nb.width <= m2.x + m2.width && nb.y >= m2.y && nb.y + nb.height <= m2.y + m2.height, "the county's card is not in view");
  assert(/Open file/.test(await page.locator("#name-card").textContent()), "no Open file on the county's card");
  // A lease's card says Open file too.
  await open(page, "/?prc=3277");
  await page.waitForSelector(".sel-pop .pop-hint", { timeout: 15000 });
  assert((await page.locator(".sel-pop .pop-hint").first().textContent()).trim() === "Open file", "the lease card does not say Open file");
});

await check("Nature browser: Birds shows only birds with the right count; with Endangered it narrows; the filter block stays in view", async (page) => {
  await page.goto(`${BASE}/species?debug=1`, { waitUntil: "load" });
  await page.waitForSelector("#species-groups [data-group-btn=Birds]", { timeout: 30000 });
  const num = async (sel) => Number((await page.locator(sel).textContent()).replace(/\D/g, ""));
  const shown = () => num("#species-shown");
  const all = await shown();
  await page.locator("[data-group-btn=Birds]").click();
  await page.waitForTimeout(400);
  const birds = await num("[data-group-btn=Birds] span");
  assert((await shown()) === birds && birds > 0 && birds < all, `Birds: ${await shown()} shown, the button says ${birds}`);
  assert((await page.locator("#species-home [data-tile]").count()) === birds, "the tiles are not the count");
  const groups = await page.locator("#species-home [data-group]").evaluateAll((els) => els.map((e) => e.dataset.group));
  assert(groups.join() === "Birds", `groups shown: ${groups}`);
  const want = await num("#species-filters button[data-tier='1'] span");
  await page.locator("#species-filters button[data-tier='1']").click();
  await page.waitForTimeout(400);
  assert((await shown()) === want && want < birds && (await page.locator("#species-home [data-tile]").count()) === want, `Birds and Endangered: ${await shown()} shown, the button said ${want}`);
  assert((await page.locator("#species-home [data-tile]:not([data-tier='1'])").count()) === 0, "a tile that is not endangered is shown");
  await page.locator("#species-filters button[data-tier='0']").click();
  await page.locator("#browse-scroll").evaluate((e) => e.scrollTo(0, 900));
  await page.waitForTimeout(400);
  const f = await page.locator("#species-filters").boundingBox(), h = await page.locator("#browse-header").boundingBox();
  assert(Math.abs(f.y - (h.y + h.height)) < 6, `the filter block scrolled away (top ${Math.round(f.y)}, header ends ${Math.round(h.y + h.height)})`);
  // Plants have their own groups; State leases have kinds.
  await page.locator("[data-kind=plant]").click();
  await page.waitForTimeout(400);
  assert((await page.locator("#species-groups button").count()) === 6, "Plants do not have All and five groups");
  await page.goto(`${BASE}/leases?debug=1`, { waitUntil: "load" });
  await page.waitForSelector("#leases-kinds [data-kind-btn=pipeline]", { timeout: 30000 });
  await page.waitForFunction(() => /of 4,206/.test(document.querySelector("#leases-count")?.textContent ?? ""), null, { timeout: 20000 });
  await page.locator("[data-kind-btn=pipeline]").click();
  await page.waitForTimeout(500);
  const pn = await num("[data-kind-btn=pipeline] span");
  assert(new RegExp(`^${pn.toLocaleString()} of`).test(await page.locator("#leases-count").textContent()), `Pipeline: the count line is "${await page.locator("#leases-count").textContent()}", the button says ${pn}`);
});

await check("the mark in the header is the theme's logo, it is the tab's icon, and pressing it starts fresh", async (page) => {
  await open(page, "/?first=1");
  assert((await page.locator("#start-fresh svg").count()) === 1, "no mark in the header");
  const svgIcon = page.locator("link[rel=icon][type='image/svg+xml']");
  const icon = await ((await svgIcon.count()) ? svgIcon : page.locator("link[rel=icon]")).first().getAttribute("href");
  const r = await page.request.get(new URL(icon, BASE).href);
  assert(r.ok(), `the tab icon ${icon} does not load`);
  // The public site's mark is the poppy (a second site keeps its own).
  if ((await page.title()).includes("publiclands.dev")) {
    assert(/poppy/i.test((await page.locator("#start-fresh svg").getAttribute("aria-label")) ?? ""), "the header mark is not the poppy");
    assert(/logo\.svg/.test(icon) && /poppy/i.test(await r.text()), "the tab icon is not the poppy");
  }
  await page.locator("#start-fresh").click();
  await page.waitForTimeout(800);
  assert(!param(page, "first"), "pressing the mark did not start fresh");
  assert((await page.locator("#start-fresh").getAttribute("title")) === "Start fresh: clear the selection, filters and layers; the map stays here" && (await page.locator("#map-fresh").getAttribute("title")) === "Start fresh: clear the selection, filters and layers; the map stays here" && (await page.locator("#map-home").getAttribute("title")) === "Whole state: show all of California and clear the selection (layers and filters stay)", "the tooltips are not as asked");
});

await check("Nature says 530 in the tab and on the hub", async (page) => {
  await open(page);
  assert(/Nature\s*530/.test(await page.locator("#list-tab-species").textContent()), `the tab reads "${await page.locator("#list-tab-species").textContent()}"`);
  await page.goto(`${BASE}/explore`, { waitUntil: "load" });
  const tile = await page.locator("a[href='/species'], [data-home=species]").first().textContent();
  assert(/Nature/.test(tile) && /530/.test(tile), `the hub tile reads "${tile}"`);
});

const view = (page) => page.evaluate(() => { const m = window.__map, c = m.getCenter(); return [c.lng.toFixed(4), c.lat.toFixed(4), m.getZoom().toFixed(2)].join(","); });
const fileOpen = (page) => page.locator("#file-sheet #file-header").count();

await check("a lease opens as a card and then as a file over the map; the map stays live beside it; closing leaves the view and the selection", async (page) => {
  await open(page, "/?tab=leases&view=38.05,-121.9,10.5,0,0");
  await page.locator("#list-scroll li[id^=card-] button").first().click(); // the card's title: select it on the map
  await page.waitForFunction(() => new URL(location.href).searchParams.get("prc"), null, { timeout: 10000 });
  await idle(page);
  const prc = param(page, "prc");
  const before = await view(page);
  const t0 = Date.now();
  await page.locator(`#list-scroll a[href='/lease/${prc}']`).first().click();
  await page.waitForSelector("#file-sheet #file-pending, #file-sheet #file-header", { timeout: 15000 });
  const first = Date.now() - t0;
  assert(first < 400, `a file's first content (its sheet with the lease's name) took ${first} ms; the budget is 400`);
  await page.waitForSelector("#file-sheet #file-header", { timeout: 15000 });
  const ms = Date.now() - t0;
  assert(new URL(page.url()).pathname === `/lease/${prc}`, `the address is ${new URL(page.url()).pathname}`);
  assert(await page.evaluate(() => !!window.__map && !!document.querySelector(".maplibregl-canvas")), "the map went away");
  const box = await page.locator("#file-sheet").boundingBox();
  const mapBox = await page.locator(".maplibregl-canvas").boundingBox();
  assert(mapBox.x + mapBox.width - (box.x + box.width) >= 96, "less than 96 px of map beside the file");
  assert((await page.locator("#file-sheet .maplibregl-map").count()) === 0, "the file still has a small locator map");
  // The map beside it still moves.
  const z0 = await page.evaluate(() => window.__map.getZoom());
  await page.mouse.move(box.x + box.width + 60, 500);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(900);
  assert((await page.evaluate(() => window.__map.getZoom())) > z0, "the map beside the file does not zoom");
  // Fly in moves the real map and the file stays.
  await page.locator("#file-fly").click();
  await page.waitForTimeout(1500);
  assert((await fileOpen(page)) === 1, "Fly in closed the file");
  // Esc closes it; the selection and its card stay.
  const v1 = await view(page);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("#file-sheet"), null, { timeout: 8000 });
  assert(new URL(page.url()).pathname === "/" && param(page, "prc") === prc, "closing the file lost the selection");
  assert(v1 !== before, "Fly in did not move the map");
  // Open again; a click on the visible map closes it and selects nothing new; Back reopens it.
  await page.locator(`#list-scroll a[href='/lease/${prc}']`).first().click();
  await page.waitForSelector("#file-sheet #file-header");
  await page.waitForTimeout(2500);
  const v2 = await view(page);
  const b2 = await page.locator("#file-sheet").boundingBox();
  await page.mouse.click(b2.x + b2.width + 50, 700);
  await page.waitForFunction(() => !document.querySelector("#file-sheet"), null, { timeout: 8000 });
  assert(param(page, "prc") === prc && (await view(page)) === v2, "a click on the map beside the file changed the view or the selection");
  await page.goBack();
  await page.waitForSelector("#file-sheet #file-header", { timeout: 8000 });
  console.log(`      file: first content ${first} ms after the click, the whole file ${ms} ms`);
});

await check("a species and a county open as files too, from their cards", async (page) => {
  await open(page, "/?select=species:whitebark-pine&view=39.05,-120.05,9.6,0,0");
  await page.locator("#species-card [data-open-file]").click();
  await page.waitForSelector("#file-sheet [data-file='species:whitebark-pine']", { timeout: 15000 });
  assert((await page.locator("#file-sheet h1").textContent()).includes("Whitebark pine"), "the species file has no title");
  await page.locator("#file-close").click();
  await page.waitForFunction(() => !document.querySelector("#file-sheet"));
  assert(param(page, "select") === "species:whitebark-pine", "closing the file dropped the species");
  await open(page, "/?select=county:placer");
  await page.waitForSelector("#name-card a[href='/county/placer']", { timeout: 20000 });
  await page.locator("#name-card a[href='/county/placer']").first().click();
  await page.waitForSelector("#file-sheet [data-file='county:placer']", { timeout: 15000 });
  assert((await page.locator("#file-sheet a[href$='.csv'], #file-sheet a[href*='/county/placer/']").count()) > 0, "the county file has no lists to download");
});

await check("every old address opens the map in the right state", async (page) => {
  const map = () => page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 60000 });
  const go = async (path) => { await page.goto(`${BASE}${path}${path.includes("?") ? "&" : "?"}debug=1`, { waitUntil: "load" }); await map(); await page.waitForTimeout(1200); };
  for (const [path, file] of [["/lease/3277", "lease:3277"], ["/species/white-abalone", "species:white-abalone"], ["/county/placer", "county:placer"], ["/agency/lahontan-water-board", null]]) {
    await go(path);
    assert((await page.locator("#file-sheet #file-header").count()) === 1, `${path}: no file over the map`);
    if (file) assert((await page.locator(`#file-sheet [data-file='${file}']`).count()) === 1, `${path}: the wrong file`);
  }
  // The file's item is selected on the map.
  await go("/lease/3277");
  await page.waitForFunction(() => new URL(location.href).searchParams.get("prc") === "3277", null, { timeout: 15000 });
  for (const path of ["/explore", "/species", "/counties", "/agencies/water-boards", "/leases"]) {
    await go(path);
    assert((await page.locator("#browse-panel #browse-header").count()) === 1, `${path}: not open in the widened panel`);
  }
  // (The ten Map-button addresses of the explore report are checked in the full tier; three of them here.)
  for (const [sel, layer] of [["species:white-abalone", "species-animals-sel-line"], ["county:placer", "place-sel-line"], ["agency:lahontan-water-board", "place-sel-line"]]) {
    await go(`/?select=${sel}`);
    await page.waitForFunction((l) => window.__map.getLayer(l) && window.__map.queryRenderedFeatures({ layers: [l] }).length > 0, layer, { timeout: 25000 }).catch(() => { throw new Error(`?select=${sel}: nothing outlined`); });
    assert((await page.locator("#sel-chip").count()) === 1, `?select=${sel}: no selection chip`);
  }
}, DESKTOP);

await check("Browse: the hub, species, counties and leases open in the widened panel; Map and Back to round-trip to the same card; a CSV downloads", async (page) => {
  await open(page);
  await page.locator("header a[href='/explore']").click();
  await page.waitForSelector("#browse-panel #explore-tiles", { timeout: 15000 });
  assert(await page.evaluate(() => !!window.__map), "the map went away");
  const wide = (await page.locator("#browse-panel").boundingBox()).width;
  assert(wide > 600, `the panel is ${wide} px wide`);
  await page.locator("[data-tile=agency-counties], #explore-tiles a[href='/counties']").first().click();
  await page.waitForSelector("#browse-panel [data-map]", { timeout: 15000 });
  assert((await page.locator("#browse-header").textContent()).includes("Counties"), "no breadcrumb");
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: /CSV/ }).first().click()]);
  assert(/\.csv$/.test(dl.suggestedFilename()), "the CSV did not download");
  const card = page.locator("#browse-panel li", { hasText: "Placer" }).first();
  await card.scrollIntoViewIfNeeded();
  const top0 = await page.locator("#browse-scroll").evaluate((e) => e.scrollTop);
  await card.locator("[data-map]").click();
  await page.waitForFunction(() => !document.querySelector("#browse-panel") && new URL(location.href).searchParams.get("select") === "county:placer", null, { timeout: 15000 });
  await page.waitForSelector("#back-chip", { timeout: 8000 });
  assert((await page.locator("#name-card").count()) === 1, "no card for the county on the map");
  await page.locator("#back-chip a").click();
  await page.waitForSelector("#browse-panel [data-map]", { timeout: 15000 });
  await page.waitForTimeout(600);
  const top1 = await page.locator("#browse-scroll").evaluate((e) => e.scrollTop);
  assert(Math.abs(top1 - top0) < 40, `Back to Counties landed at ${top1}, was ${top0}`);
  // Leases: paged cards, a count that equals what matches.
  await page.locator("#browse-header a[href='/explore']").click();
  await page.locator("#explore-tiles a[href='/leases']").click();
  await page.waitForSelector("#leases-cards li", { timeout: 15000 });
  assert(/4,206/.test(await page.locator("#leases-count").textContent()), "the leases count is not 4,206");
  assert((await page.locator("#leases-cards li").count()) <= 180, "every lease card is drawn at once");
  await page.locator("#leases-home input[type=search]").fill("3277");
  await page.waitForTimeout(600);
  assert((await page.locator("#leases-cards li[data-lease='3277']").count()) === 1, "search did not find PRC 3277");
  // Esc narrows the panel.
  await page.locator("#leases-home input[type=search]").fill("");
  await page.locator("#browse-header").click();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("#browse-panel"), null, { timeout: 8000 });
});

await check("start fresh clears everything that was clicked and leaves the map where it is; Undo puts it back; Shift + Esc does the same; the California button moves the map and lets go of the selection, and leaves layers and filters", async (page) => {
  await open(page);
  const home = await view(page);
  const defaults = layersOn(page).sort().join(); // (a site may add layers of its own to the default view)
  const messy = "/lease/3277?layers=state,leases,waterboards,animals&view=38.05,-121.9,10.5,0,0&first=1&kind=pipeline&era=1950s";
  await open(page, messy);
  await page.waitForSelector("#file-sheet #file-header");
  await page.waitForTimeout(2500); // (the map brings the lease into the strip beside the file)
  const was = { layers: layersOn(page).sort().join(), view: await view(page) };
  assert(was.view !== home, "the messy view is the home view");
  for (const how of ["button", "keys"]) {
    if (how === "button") await page.locator("#start-fresh").click(); else await page.keyboard.press("Shift+Escape");
    await page.waitForFunction(() => !document.querySelector("#file-sheet") && location.pathname === "/", null, { timeout: 10000 });
    await page.waitForTimeout(1500);
    assert(layersOn(page).sort().join() === defaults, `${how}: layers after start fresh are ${layersOn(page)}, the default view has ${defaults}`);
    for (const k of ["select", "prc", "first", "kind", "era", "q"]) assert(!param(page, k), `${how}: ${k}= is still in the address`);
    assert((await view(page)) === was.view, `${how}: the map moved: ${await view(page)}, was ${was.view}`);
    assert((await page.locator("#sel-chip").count()) === 0 && (await page.locator(".card-pop, .sel-pop").count()) === 0, `${how}: something is still selected, or a card is still open`);
    await page.locator("#fresh-undo").click();
    await page.waitForSelector("#file-sheet #file-header", { timeout: 10000 });
    await page.waitForTimeout(1500);
    const now = { layers: layersOn(page).sort().join(), view: await view(page) };
    assert(now.layers === was.layers && now.view === was.view && param(page, "first") === "1" && param(page, "kind") === "pipeline" && param(page, "prc") === "3277", `${how}: Undo did not put everything back: ${JSON.stringify(now)} was ${JSON.stringify(was)}, first=${param(page, "first")}, kind=${param(page, "kind")}, prc=${param(page, "prc")}`);
  }
  // The California button: the whole state, and the selection let go; layers and filters stay.
  await page.keyboard.press("Escape"); // close the file
  await page.waitForFunction(() => !document.querySelector("#file-sheet"));
  await page.waitForTimeout(800);
  const keep = { layers: layersOn(page).sort().join(), first: param(page, "first"), kind: param(page, "kind"), select: param(page, "select"), prc: param(page, "prc") };
  await page.locator("#map-home").click();
  await page.waitForTimeout(2200);
  assert((await view(page)) === home, `the California button left the view at ${await view(page)}; home is ${home}`);
  const after = { layers: layersOn(page).filter((l) => l !== "plants").sort().join(), first: param(page, "first"), kind: param(page, "kind") };
  assert(after.layers === keep.layers.split(",").filter((l) => l !== "plants").join() && after.first === keep.first && after.kind === keep.kind, `the California button changed layers or filters: ${JSON.stringify(after)} was ${JSON.stringify(keep)}`);
  assert((keep.select || keep.prc) && !param(page, "select") && !param(page, "prc") && (await page.locator("#sel-chip").count()) === 0 && (await page.locator(".card-pop, .sel-pop").count()) === 0, `the California button left the selection (${param(page, "select")}), its chip or its card`);
});

await check("phone at 390 px: card, file, Browse, the layers modules and start fresh; nothing scrolls sideways", async (page) => {
  await open(page, "/?prc=3277");
  const noSide = async (what) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${what}: the page scrolls sideways`);
  await noSide("map");
  // A card at the lease, with its pointer, on a phone too.
  await page.waitForSelector(".sel-pop .pop-hint", { timeout: 15000 });
  // (The card itself: on a phone it is slid sideways inside the popup's wrapper to stay on the screen, and it ends above the sheet.)
  await page.waitForTimeout(500);
  const pop = await page.locator(".sel-pop .maplibregl-popup-content").boundingBox();
  const sheetTop = (await page.locator('[aria-label="Results"]').boundingBox()).y;
  assert(pop && pop.x >= 0 && pop.x + pop.width <= 391 && pop.y >= 56 && pop.y + pop.height <= sheetTop, `the lease's card is not on the phone's map (${JSON.stringify(pop)})`);
  assert((await page.locator("#sheet-say").count()) === 0 && (await page.locator("#sheet-line[data-kind=selected] a[href='/lease/3277']").count()) === 1, "the sheet's line is not the lease with Open file (or the sheet shows a card)");
  await page.locator("a[href='/lease/3277']:visible").first().tap();
  await page.waitForSelector("#file-sheet #file-header", { timeout: 15000 });
  const fb = await page.locator("#file-sheet").boundingBox();
  assert(fb.y >= 60 && fb.height > 600, "the file is not a full-height sheet with a strip of map above it");
  await noSide("file");
  await page.locator("#sheet-strip").tap();
  await page.waitForFunction(() => !document.querySelector("#file-sheet"));
  await page.goto(`${BASE}/counties?debug=1`, { waitUntil: "load" });
  await page.waitForSelector("#browse-panel [data-map]", { timeout: 20000 });
  await noSide("browse");
  await page.locator("#browse-narrow").tap();
  await page.waitForFunction(() => !document.querySelector("#browse-panel"));
  await page.getByRole("button", { name: /^Layers/ }).tap();
  await page.waitForSelector("[data-module=nature] [data-module-switch]");
  assert((await page.locator("#layer-modules [data-module]").count()) === 6, "the layers sheet does not have six modules");
  await page.locator("[data-module=nature] [data-module-switch]").tap();
  await page.waitForTimeout(400);
  assert(layersOn(page).includes("animals"), "the Nature switch did nothing");
  // "Only" by press and hold.
  await page.locator("[data-module=infrastructure] [data-module-open]").tap();
  const row = await page.locator("[data-kind=pipeline] [role=switch]").boundingBox();
  await page.locator("[data-kind=pipeline] [role=switch]").dispatchEvent("pointerdown");
  await page.waitForTimeout(800);
  await page.locator("[data-kind=pipeline] [role=switch]").dispatchEvent("pointerup");
  await page.waitForTimeout(500);
  assert(row && param(page, "kind") === "pipeline", `press and hold on Pipeline gave kind=${param(page, "kind")}`);
  await page.getByRole("button", { name: "Close layers" }).tap();
  const v0 = await view(page);
  await page.locator("#map-fresh").tap();
  await page.waitForTimeout(1200);
  assert(!layersOn(page).includes("animals") && !param(page, "prc") && !param(page, "kind"), "start fresh on the phone left things on");
  assert((await view(page)) === v0, "start fresh on the phone moved the map");
}, PHONE);

// ---------------------------------------------------------------- the phone round: one card, cards and their place, the sheet's line, the buttons
/** A phone as Safari lays it out with its bottom toolbar showing: 390 wide, the short viewport. */
const SAFARI = { width: 390, height: 664 };
const popups = (page) => page.locator(".maplibregl-popup.sel-pop").count();
const boxOf = (page, sel) => page.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; });

await check("phone: a tap on a creature over a park opens one card, the creature's; with the park's card already open, the creature's replaces it", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // A view where a creature stands on public land: the first of these that has one.
  let hit = null;
  for (const view of ["37.86,-121.93,10.6", "37.6,-122.1,10", "38.58,-121.6,9.2", "37.75,-119.55,9.5", "34.2,-118.1,9.8"]) {
    await open(page, `/?${NATURE}&view=${view},0,0`);
    await page.waitForSelector(".cr-holder .cr", { timeout: 20000, state: "attached" }).catch(() => {});
    await page.waitForTimeout(1500);
    hit = await page.evaluate(() => {
      const m = window.__map, box = m.getCanvas().getBoundingClientRect();
      const sheet = document.querySelector('[aria-label="Results"]').getBoundingClientRect().top;
      for (const h of document.querySelectorAll(".cr-holder")) {
        const r = h.getBoundingClientRect();
        for (const [dx, dy] of [[0, 0], [0, -6], [6, 0], [-6, 0], [0, 6], [0, -12], [10, -8], [-10, -8]]) {
          const x = r.left + r.width / 2 + dx, y = r.top + r.height / 2 + dy;
          if (y < box.top + 70 || y > sheet - 20 || x < 20 || x > 310) continue;
          if (!document.elementFromPoint(x, y)?.closest(".cr")) continue;
          const land = m.queryRenderedFeatures([x - box.left, y - box.top], { layers: ["access-fill"] });
          if (!land.length || m.queryRenderedFeatures([[x - box.left - 14, y - box.top - 14], [x - box.left + 14, y - box.top + 14]], { layers: ["lease-pt", "cluster"] }).length) continue;
          // A point of the same park away from any creature, to open the park's card first.
          for (const [ox, oy] of [[40, 40], [-40, 40], [40, -40], [-40, -40], [60, 0], [0, 60], [-60, 0]]) {
            const px = x + ox, py = y + oy;
            if (py < box.top + 70 || py > sheet - 20 || px < 20 || px > 370 || document.elementFromPoint(px, py)?.closest(".cr, .maplibregl-ctrl, button")) continue;
            // (Not on a lease mark, and not on a name: a name under the finger opens that place's card, as it should.)
            if (m.queryRenderedFeatures([[px - box.left - 18, py - box.top - 18], [px - box.left + 18, py - box.top + 18]]).some((f) => f.layer.type === "symbol" || f.layer.type === "circle")) continue;
            if (m.queryRenderedFeatures([px - box.left, py - box.top], { layers: ["access-fill"] }).length) return { x, y, px, py };
          }
        }
      }
      return null;
    });
    if (hit) break;
  }
  assert(hit, "no view with a creature standing on public land was found (the check needs one)");
  // One tap on the creature: one card, and it is the creature's, not the park's.
  await page.touchscreen.tap(hit.x, hit.y);
  await page.waitForSelector("#species-card [data-open-file]", { timeout: 15000 });
  await page.waitForTimeout(900);
  assert((await popups(page)) === 1, `${await popups(page)} cards after one tap on a creature over a park`);
  assert(!param(page, "place") && /^species:/.test(param(page, "select") ?? ""), `the tap selected the park too (place=${param(page, "place")}, select=${param(page, "select")})`);
  await page.locator("#species-card button[aria-label^=Close]").tap();
  await page.waitForTimeout(500);
  assert((await popups(page)) === 0, "closing the creature's card left a card");
  // The park first, then the creature: the park's card goes.
  await page.touchscreen.tap(hit.px, hit.py);
  await page.waitForSelector(".sel-pop .pop-body .pop-fly", { timeout: 8000 });
  await page.touchscreen.tap(hit.x, hit.y);
  await page.waitForSelector("#species-card [data-open-file]", { timeout: 15000 });
  await page.waitForTimeout(900);
  assert((await popups(page)) === 1 && (await page.locator(".sel-pop .pop-fly").count()) === 0, `the park's card stayed under the creature's (${await popups(page)} cards)`);
  assert(!param(page, "place"), "the park is still selected beside the species");
  // And the other way: a park tapped while a species is picked leaves one card, the park's.
  // (A point of public land that the species' card does not cover.)
  const free = await page.evaluate(() => {
    const m = window.__map, box = m.getCanvas().getBoundingClientRect(), sheet = document.querySelector('[aria-label="Results"]').getBoundingClientRect().top;
    const c = document.querySelector(".card-pop .maplibregl-popup-content").getBoundingClientRect();
    for (let y = box.top + 80; y < sheet - 20; y += 24) for (let x = 24; x < 320; x += 24) {
      if (x > c.left - 12 && x < c.right + 12 && y > c.top - 24 && y < c.bottom + 24) continue;
      if (document.elementFromPoint(x, y)?.closest(".cr, .maplibregl-ctrl, button, .maplibregl-popup")) continue;
      if (m.queryRenderedFeatures([[x - box.left - 18, y - box.top - 18], [x - box.left + 18, y - box.top + 18]]).some((f) => f.layer.type === "symbol" || f.layer.type === "circle")) continue;
      if (m.queryRenderedFeatures([x - box.left, y - box.top], { layers: ["access-fill"] }).length) return { x, y };
    }
    return null;
  });
  assert(free, "no public land clear of the species' card to tap");
  await page.touchscreen.tap(free.x, free.y);
  await page.waitForSelector(".sel-pop .pop-body .pop-fly", { timeout: 8000 });
  await page.waitForTimeout(700);
  assert((await popups(page)) === 1 && (await page.locator("#species-card").count()) === 0 && !param(page, "select"), "a park tapped while a species was picked left two cards");
}, SAFARI);

await check("phone: the California button goes to the whole state and clears the selection, its card, its chip and its outline; layers and filters stay; zooming out to the state does the same", async (page) => {
  await open(page, "/?prc=3277&kind=pipeline&layers=state,leases,federal,local,counties");
  await page.waitForSelector("#sel-chip", { timeout: 15000 });
  await page.waitForSelector(".sel-pop .pop-hint", { timeout: 15000 });
  await page.waitForTimeout(1800);
  const layers = layersOn(page).sort().join();
  await page.locator("#map-home").tap();
  await page.waitForTimeout(2200);
  assert((await page.locator("#sel-chip").count()) === 0 && (await popups(page)) === 0, "the chip or the card is still there after the California button");
  assert(!param(page, "prc"), "prc= is still in the address");
  assert((await page.evaluate(() => window.__map.getSource("hl")._data?.features?.length ?? window.__map.querySourceFeatures("hl").length)) === 0, "the selection ring is still drawn");
  assert(layersOn(page).sort().join() === layers && param(page, "kind") === "pipeline", `the California button changed layers or filters (${layersOn(page)}, kind=${param(page, "kind")})`);
  assert(!param(page, "view"), "the map is not at the whole state");
  // A species picked close in, then the map zoomed out to the whole state by hand: let go as well.
  await open(page, "/?select=species:whitebark-pine&view=39.05,-120.05,9.6,0,0");
  await page.waitForSelector("#species-card [data-open-file]", { timeout: 20000 });
  await page.evaluate(() => { const m = window.__map; m.jumpTo({ zoom: m.getMinZoom() }); });
  await page.waitForTimeout(1200);
  assert((await page.locator("#sel-chip").count()) === 0 && (await page.locator("#species-card").count()) === 0 && !param(page, "select"), "zoomed out to the whole state, the species and its card stayed");
  // And a lease whose mark has left the screen.
  await open(page, "/?prc=3277");
  await page.waitForSelector(".sel-pop .pop-hint", { timeout: 15000 });
  await page.waitForTimeout(1800);
  await page.evaluate(() => { const m = window.__map; m.panBy([1200, 0], { duration: 0 }); });
  await page.waitForTimeout(1200);
  assert((await page.locator("#sel-chip").count()) === 0 && (await popups(page)) === 0 && !param(page, "prc"), "the lease stayed selected after its mark left the screen");
}, SAFARI);

await check("phone: the sheet's line says what is in view, Nature included when it is on; a tap opens the lists with a Nature tab, rarest first; with something selected the line is that thing, a fact and Open file", async (page) => {
  await open(page);
  const line = page.locator("#sheet-line");
  await page.waitForFunction(() => /Leases [\d,]+ · Public lands [\d,]+/.test(document.querySelector("#sheet-line")?.textContent ?? ""), null, { timeout: 20000 });
  assert((await line.getAttribute("data-kind")) === "view" && !/Nature/.test(await line.textContent()), `with Nature off the line is "${await line.textContent()}"`);
  // The line sits whole above the foot of the screen.
  const lb = await boxOf(page, "#sheet-line");
  assert(lb.b <= 664 && lb.t >= 664 - 80, `the line is not in the sheet's peek, clear of the foot of the screen (${Math.round(lb.t)} to ${Math.round(lb.b)} of 664)`);
  await open(page, `/?${NATURE}&${SAC}`);
  await page.waitForFunction(() => /Nature \d/.test(document.querySelector("#sheet-line")?.textContent ?? ""), null, { timeout: 25000 });
  const said = Number((await line.textContent()).match(/Nature ([\d,]+)/)[1].replace(/,/g, ""));
  await line.tap();
  await page.waitForSelector("#list-tab-species", { timeout: 8000 });
  await page.waitForTimeout(600);
  const sheetTop = (await page.locator('[aria-label="Results"]').boundingBox()).y;
  assert(sheetTop < 664 - 200, "a tap on the line did not open the lists");
  await page.locator("#list-tab-species").tap();
  await page.waitForSelector("[data-nature-row]", { timeout: 15000 });
  const rows = await page.locator("[data-nature-row]").evaluateAll((els) => els.map((e) => ({ id: e.dataset.natureRow, tier: Number(e.dataset.tier), text: e.innerText, drawn: !!e.querySelector(".cr, svg") })));
  assert(rows.length > 0 && (rows.length === said || rows.length === 30), `the Nature list has ${rows.length} rows; the line said ${said}`);
  assert(rows.every((r, i) => i === 0 || r.tier >= rows[i - 1].tier) && rows[0].tier === 1, "the Nature list is not rarest first");
  assert(rows.every((r) => /endangered|threatened|rare|candidate|proposed|protected|Listed/i.test(r.text)), "a Nature row has no status");
  await page.waitForFunction(() => document.querySelectorAll("[data-nature-row] .cr").length > 0, null, { timeout: 15000 }).catch(() => { throw new Error("no drawing in the Nature rows"); });
  // A tap on a row selects it on the map: its card, and the line becomes that species.
  await page.locator("[data-nature-row]").first().tap();
  await page.waitForSelector("#species-card [data-open-file]", { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector("#sheet-line")?.dataset.kind === "selected", null, { timeout: 8000 });
  const name = (await page.locator("#species-card p").first().innerText()).trim();
  const txt = await line.innerText();
  assert(txt.includes(name.slice(0, 12)) && /endangered|threatened|rare|candidate|proposed|protected|Listed/i.test(txt), `the line does not name the species and its status: "${txt}"`);
  assert((await line.locator(`a[href='/species/${rows[0].id}']`).innerText()).trim() === "Open file", "the line has no Open file for the species");
  assert((await popups(page)) === 1, "the species' card is not the one card on the map");
  const lb2 = await boxOf(page, "#sheet-line");
  assert(lb2.b <= 664 && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), "the selected line runs under the foot of the screen, or the page scrolls sideways");
  // Cleared: the line is the view again.
  await page.locator("#sel-chip button").tap();
  await page.waitForFunction(() => document.querySelector("#sheet-line")?.dataset.kind === "view", null, { timeout: 8000 });
}, SAFARI);

await check("phone: the California, locate and start-fresh buttons are one size, at least 44 px, in a column under Layers; the selection chip overlaps none of them and cuts a long name short; California is clear of every button at the statewide view; the Layers sheet opens on all six modules", async (page) => {
  await open(page, "/?select=species:large-flowered-fiddleneck");
  await page.waitForSelector("#sel-chip", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const chip = await boxOf(page, "#sel-chip");
  const names = { Layers: "button[aria-label^='Layers']", California: "#map-home", locate: ".maplibregl-ctrl-geolocate", "start fresh": "#map-fresh" };
  const boxes = {};
  for (const [k, sel] of Object.entries(names)) boxes[k] = await boxOf(page, sel);
  for (const [k, b] of Object.entries(boxes)) assert(chip.r <= b.l || chip.l >= b.r || chip.b <= b.t || chip.t >= b.b, `the chip overlaps the ${k} button (chip ${JSON.stringify(chip)}, button ${JSON.stringify(b)})`);
  assert(chip.l >= 0 && chip.r <= 390, "the chip runs off the screen");
  assert(await page.locator("#sel-chip span").first().evaluate((e) => getComputedStyle(e).textOverflow === "ellipsis"), "a long name in the chip is not cut short with an ellipsis");
  const three = [boxes.California, boxes.locate, boxes["start fresh"]];
  assert(three.every((b) => Math.round(b.w) === Math.round(three[0].w) && Math.round(b.h) === Math.round(three[0].h) && b.w >= 44 && b.h >= 44), `the three buttons are not one size of at least 44 px: ${three.map((b) => `${Math.round(b.w)}x${Math.round(b.h)}`).join(", ")}`);
  assert(three.every((b) => Math.abs(b.l - three[0].l) < 2 && b.t >= boxes.Layers.b), "the three buttons are not a column under Layers");
  // The statewide view: no button over California.
  await open(page);
  await page.waitForTimeout(800);
  // (California, roughly: west of 120°W below Oregon, and south-west of the slanted Nevada line east of it.)
  const covered = await page.evaluate(() => {
    const m = window.__map, box = m.getCanvas().getBoundingClientRect();
    const out = [];
    for (const el of document.querySelectorAll("button[aria-label^='Layers'], #map-home, .maplibregl-ctrl-geolocate, #map-fresh")) {
      const r = el.getBoundingClientRect();
      for (const [x, y] of [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]]) {
        const ll = m.unproject([x - box.left, y - box.top]);
        if (ll.lat < 42 && ll.lat > 32.5 && ll.lng > -124.5 && ll.lng < -114.1 && (ll.lng < -120 ? true : ll.lat < 39 - (ll.lng + 120) * (4 / 5.4))) out.push(`${el.id || el.getAttribute("aria-label")} at ${ll.lng.toFixed(2)},${ll.lat.toFixed(2)}`);
      }
    }
    const sw = m.project([-124.41, 32.53]), ne = m.project([-114.13, 42.01]);
    return { out, w: ne.x - sw.x, left: sw.x, right: box.width - ne.x, top: ne.y, bottom: box.height - sw.y, sheet: box.bottom - document.querySelector('[aria-label="Results"]').getBoundingClientRect().top };
  });
  assert(!covered.out.length, `a button covers California at the statewide view: ${covered.out.join("; ")}`);
  assert(covered.w > 350 && Math.abs(covered.left - covered.right) < 6, `California is not centred across the width (${Math.round(covered.w)} px wide, ${Math.round(covered.left)} px left, ${Math.round(covered.right)} px right)`);
  assert(Math.abs(covered.top - (covered.bottom - covered.sheet)) < 20, `California is not centred between the header and the sheet (${Math.round(covered.top)} px above, ${Math.round(covered.bottom - covered.sheet)} px below)`);
  // The Layers sheet: six module rows in view when it opens.
  await page.getByRole("button", { name: /^Layers/ }).tap();
  await page.waitForSelector("[data-module=water] [data-module-switch]");
  await page.waitForTimeout(900);
  const mods = await page.locator("#layer-modules [data-module]").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { k: e.dataset.module, t: r.top, b: r.bottom }; }));
  assert(mods.length === 6 && mods.every((m) => m.t >= 0 && m.b <= 664), `not all six modules are in view when the Layers sheet opens: ${mods.filter((m) => m.b > 664).map((m) => m.k).join(", ")} cut off`);
  // Opening a module scrolls inside the sheet.
  await page.locator("[data-module=oversight] [data-module-open]").tap();
  await page.waitForTimeout(500);
  const sc = await page.locator('[aria-label="Layers"] [data-sheet-scroll]').evaluate((e) => { e.scrollTop = 9999; return { top: e.scrollTop, bottom: e.getBoundingClientRect().bottom }; });
  assert(sc.top > 0 && sc.bottom <= 665, `with a module open the sheet does not scroll inside itself (scrolled ${sc.top}, its foot at ${Math.round(sc.bottom)})`);
}, SAFARI);

// ---------------------------------------------------------------- the cover (components/cover; site.config.json "cover")
// A site without the cover (a second site, a fork that switched it off) skips these: it has no panel at the bare address.
const hasCover = async (page) => { await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" }); return page.evaluate(() => document.documentElement.dataset.coverStage === "up"); };
/** The cover's panel bobs, so a click is sent to the element itself rather than aimed at a point. */
const tap = (page, sel) => page.evaluate((q) => document.querySelector(q).click(), sel);

await check("the cover: up at the bare address over the loading map, skipped by any address with a view; Explore hands over the chosen modules and the instruments", async (page) => {
  if (!(await hasCover(page))) { console.log("      (no cover on this site: skipped)"); return; }
  await page.waitForSelector(".cv-panel");
  await page.waitForFunction(() => document.querySelectorAll(".maplibregl-canvas").length === 1, null, { timeout: 30000 });
  const hidden = await page.evaluate(() => ["#site-header", "#left-panel"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.bottom <= 0 || r.right <= 0; }));
  assert(hidden.every(Boolean), "the header or the list is on screen while the cover is up");
  assert(new URL(page.url()).search === "", `the address changed under the cover: ${page.url()}`);
  assert((await page.locator(".cv-tile").count()) === (await page.evaluate(() => document.querySelectorAll(".cv-tile").length)) && (await page.locator(".cv-tile").count()) >= 3, "no module tiles");
  // Nature on, Lands off; then in.
  await tap(page, '.cv-tile[data-module="nature"] .cv-switch');
  await tap(page, '.cv-tile[data-module="lands"] .cv-switch');
  const chosen = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".cv-tile")].map((t) => [t.dataset.module, t.dataset.on === "1"])));
  await tap(page, "#cover-explore");
  await page.waitForFunction(() => !document.documentElement.dataset.coverStage && !document.querySelector(".cv-root"), null, { timeout: 8000 });
  await page.waitForSelector("#view-panel [data-module]");
  const panel = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#view-panel [data-module]")].map((m) => [m.dataset.module, m.dataset.on === "1"])));
  for (const [k, v] of Object.entries(chosen)) assert(panel[k] === v, `${k}: the cover said ${v ? "on" : "off"}, the layers panel shows ${panel[k] ? "on" : "off"}`);
  assert(layersOn(page).includes("animals") && !layersOn(page).includes("state"), `the address does not carry the choice: ${page.url()}`);
  assert(await page.evaluate(() => document.activeElement?.closest("#site-header") && document.activeElement.tagName === "INPUT"), "the search field does not have the keys after Explore");
  // Front brings it back without a reload; a deep link never shows it.
  await page.evaluate(() => { window.__same = true; });
  await tap(page, "#to-front");
  await page.waitForSelector(".cv-panel");
  assert(await page.evaluate(() => window.__same === true && document.querySelector('.cv-tile[data-module="nature"]').dataset.on === "1"), "Front reloaded the page, or its switches do not show what is on");
  await page.goto(`${BASE}/?layers=state,leases`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#list-scroll");
  await page.waitForTimeout(1500);
  assert(await page.evaluate(() => !document.documentElement.dataset.coverStage && !document.querySelector(".cv-root")), "a deep link showed the cover");
});

await check("the cover: four pages by pill and arrow key; Explore above the tiles and no Quick view; an Elements card leads to its tile; the form falls back to the mail app; a phone keeps Explore in reach", async (page) => {
  if (!(await hasCover(page))) { console.log("      (no cover on this site: skipped)"); return; }
  await page.waitForSelector(".cv-panel");
  const tabs = page.locator('.cv-tabs [role="tab"]');
  assert((await tabs.count()) === 4 && (await page.locator('.cv-tabs[role="tablist"]').count()) === 1, "the four pills are not a tablist of four tabs");
  const cur = () => page.evaluate(() => document.querySelector("#cover-page").dataset.page);
  await page.evaluate(() => document.querySelector('.cv-tabs [role="tab"]').focus());
  await page.keyboard.press("ArrowRight");
  assert((await cur()) === "aspirations", "ArrowRight on the pills did not turn the page");
  assert(await page.evaluate(() => document.activeElement.getAttribute("aria-selected") === "true"), "focus did not follow the selected pill");
  await page.keyboard.press("ArrowRight");
  assert((await cur()) === "elements", "the third page is not Elements");
  assert((await page.locator(".cv-el [data-count]").first().textContent()).match(/\d/), "an Elements card has no count");
  assert(!(await page.locator(".cv-el").first().textContent()).includes("…"), "the lease count did not arrive on the Elements page");
  await tap(page, '.cv-el[data-module="water"]');
  await page.waitForFunction(() => document.querySelector("#cover-page").dataset.page === "explore");
  assert(await page.evaluate(() => document.querySelector('.cv-tile[data-module="water"]').dataset.on === "1"), "the Elements card did not switch its module on");
  // The first page: Explore is the wide button above the tiles; the Quick view is the layers panel's alone.
  const first = await page.evaluate(() => { const b = document.querySelector("#cover-explore").getBoundingClientRect(), t = document.querySelector(".cv-tiles").getBoundingClientRect(); return { above: b.bottom <= t.top, wide: b.width, quick: !!document.querySelector("#cover-quick, .cv-quick") }; });
  assert(first.above && first.wide >= 400, `Explore is not the wide button above the tiles (${Math.round(first.wide)} px wide, above: ${first.above})`);
  assert(!first.quick, "the cover still has a Quick view");
  assert((await page.locator('.cv-switch[role="switch"]').count()) >= 3, "the tiles' switches are not switches");
  await page.keyboard.press("Escape");
  assert((await page.locator(".cv-panel").count()) === 1, "Escape took the cover away");
  // The form: with no key set it opens the mail app, addressed and filled in (after a person's few seconds).
  await page.evaluate(() => document.querySelectorAll('.cv-tabs [role="tab"]')[3].click());
  await page.waitForSelector("#cover-contact");
  if ((await page.locator("#cover-contact").getAttribute("data-relay")) === "mailto") {
    await page.fill('#cover-contact [name="name"]', "A Visitor");
    await page.fill('#cover-contact [name="email"]', "visitor@example.org");
    await page.fill('#cover-contact [name="message"]', "Hello from the checks");
    await page.waitForTimeout(3200);
    const asked = page.waitForRequest((r) => r.url().startsWith("mailto:"), { timeout: 4000 }).then((r) => r.url()).catch(() => null);
    await page.evaluate(() => document.querySelector("#cover-contact").requestSubmit());
    await page.waitForFunction(() => document.querySelector("#cover-contact").dataset.state === "mailto", null, { timeout: 4000 });
    const url = await asked;
    if (url) assert(/^mailto:[^?]+@[^?]+\?subject=.*body=.*Hello/.test(url), `the mail link is not addressed and filled in: ${url}`);
  }
});

await check("the cover on a phone: the panel is the screen's width and no taller than it, Explore is in the foot on every page, and the phone map opens as before", async (page) => {
  if (!(await hasCover(page))) { console.log("      (no cover on this site: skipped)"); return; }
  await page.waitForSelector(".cv-panel");
  for (const i of [3, 2, 0]) {
    await page.evaluate((n) => document.querySelectorAll('.cv-tabs [role="tab"]')[n].click(), i);
    await page.waitForTimeout(250);
    const ok = await page.evaluate(() => { const r = document.querySelector("#cover-explore-foot").getBoundingClientRect(); return r.width > 120 && r.top > 0 && r.bottom <= window.innerHeight; });
    assert(ok, `Explore is not on screen on page ${i + 1}`);
  }
  assert(await page.evaluate(() => { const r = document.querySelector(".cv-panel").getBoundingClientRect(); return r.width >= window.innerWidth - 24 && r.top >= 0 && r.bottom <= window.innerHeight; }), "the panel is not the phone's width, or runs off its screen");
  await tap(page, "#cover-explore-foot");
  await page.waitForFunction(() => !document.documentElement.dataset.coverStage, null, { timeout: 8000 });
  await page.waitForSelector("#sheet-line");
  const where = () => page.evaluate(() => { const h = document.querySelector("#site-header").getBoundingClientRect(), s = document.querySelector("#sheet-line").getBoundingClientRect(); return [Math.round(h.top), Math.round(s.top), window.innerHeight]; });
  await page.waitForFunction(() => { const h = document.querySelector("#site-header").getBoundingClientRect(), s = document.querySelector("#sheet-line").getBoundingClientRect(); return h.top >= -1 && s.top < window.innerHeight; }, null, { timeout: 4000 }).catch(async () => { throw new Error(`the phone's header or sheet did not come in (header top, sheet top, screen: ${await where()})`); });
}, PHONE);

await done("quick checks");
