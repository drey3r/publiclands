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
  if ((await page.title()).includes("California Public Lands Map")) {
    assert(/poppy/i.test((await page.locator("#start-fresh svg").getAttribute("aria-label")) ?? ""), "the header mark is not the poppy");
    assert(/logo\.svg/.test(icon) && /poppy/i.test(await r.text()), "the tab icon is not the poppy");
  }
  await page.locator("#start-fresh").click();
  await page.waitForTimeout(800);
  assert(!param(page, "first"), "pressing the mark did not start fresh");
  assert((await page.locator("#start-fresh").getAttribute("title")) === "Start fresh: clear everything, stay here" && (await page.locator("#map-fresh").getAttribute("title")) === "Start fresh: clear everything, stay here" && (await page.locator("#map-home").getAttribute("title")) === "Whole state", "the tooltips are not as asked");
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

await check("start fresh clears everything that was clicked and leaves the map where it is; Undo puts it back; Shift + Esc does the same; the California button moves the map and changes nothing else", async (page) => {
  await open(page);
  const home = await view(page);
  const defaults = layersOn(page).sort().join(); // (a site may add layers of its own to the default view)
  const messy = "/lease/3277?layers=state,leases,waterboards,animals&select=species:whitebark-pine&view=38.05,-121.9,10.5,0,0&first=1&kind=pipeline&era=1950s";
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
    assert(now.layers === was.layers && now.view === was.view && param(page, "first") === "1" && param(page, "kind") === "pipeline" && param(page, "select") === "species:whitebark-pine", `${how}: Undo did not put everything back: ${JSON.stringify(now)} was ${JSON.stringify(was)}, first=${param(page, "first")}, kind=${param(page, "kind")}, select=${param(page, "select")}`);
  }
  // The California button: the camera only.
  await page.keyboard.press("Escape"); // close the file
  await page.waitForFunction(() => !document.querySelector("#file-sheet"));
  await page.waitForTimeout(800);
  const keep = { layers: layersOn(page).sort().join(), first: param(page, "first"), kind: param(page, "kind"), select: param(page, "select"), prc: param(page, "prc") };
  await page.locator("#map-home").click();
  await page.waitForTimeout(2200);
  assert((await view(page)) === home, `the California button left the view at ${await view(page)}; home is ${home}`);
  const after = { layers: layersOn(page).sort().join(), first: param(page, "first"), kind: param(page, "kind"), select: param(page, "select"), prc: param(page, "prc") };
  assert(JSON.stringify(after) === JSON.stringify(keep), `the California button changed more than the view: ${JSON.stringify(after)} was ${JSON.stringify(keep)}`);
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
  assert((await page.locator('[aria-label="Results"] button', { hasText: "Details" }).count()) === 0 && (await page.locator("#sheet-say").count()) === 0, "the sheet shows the lease a second time");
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

await done("quick checks");
