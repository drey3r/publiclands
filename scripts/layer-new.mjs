// Adds a layer to the map from a GeoJSON file or the address of a public feature service, in one command:
//
//   npm run layer:new -- --spec layers/<id>/source.json            (re-run a layer from its saved recipe)
//   npm run layer:new -- --id my-layer --title "My layer" --from https://…/FeatureServer/0 \
//        --kind jurisdiction --publisher "Agency" --licence "Public domain" \
//        --agency-name "{NAME}" --agency-role "What it regulates or permits, in one line" --agency-url https://…
//   npm run layer:new -- --id my-layer --title "My layer" --from ./some.geojson --publisher … --licence …
//
// What it does, in order:
//   1. saves a raw copy            data/raw/<id>/<edition>.geojson.gz   (kept in the repo; byte-for-byte what was served)
//   2. builds tiles                layers/<id>/data/<id>.pmtiles        (tippecanoe; budgets from docs/layer-standards.md)
//   3. for a context layer, writes layers/<id>/data/context.geojson     (simplified shapes the "what applies here" answers read)
//   4. writes the manifest         layers/<id>/manifest.json            (kept if it exists, unless --restyle)
//   5. saves the recipe            layers/<id>/source.json              (so `--spec` rebuilds it)
//   6. writes the catalog entry    data/catalog.json                    (publisher, licence, edition, last checked, hash, rebuild)
//   7. adds a screenshot check     tests/layer-views.json               (npm run check:layers draws it and saves a picture)
//
// Nothing here touches another layer. Kinds: "jurisdiction" (an agency's area of authority), "designation" (a
// protected or special area), "plain" (anything else). Jurisdictions and designations are context layers: they answer
// "what applies here" for a tap, a lease or a land unit whether or not they are switched on.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { simplifyGeometry, simplifyRing, polygonsOf } from "../lib/context-geom.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true) : undefined; };
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const fill = (t, p) => String(t).replace(/\{([\w:.() ]+)\}/g, (_, k) => (p[k] == null ? "" : String(p[k]))).trim();
const today = new Date().toISOString().slice(0, 10);
const die = (m) => { console.error(`layer:new: ${m}`); process.exit(1); };

// ---------------------------------------------------------------- the recipe
let spec = {};
if (flag("spec")) spec = readJson(path.resolve(String(flag("spec"))));
const take = (k, f = k) => { const v = flag(f); if (v !== undefined && v !== true) spec[k] = v; };
for (const k of ["id", "title", "from", "kind", "publisher", "licence", "edition", "where", "module", "section", "note", "precision"]) take(k);
take("urlName", "url-name");
for (const [k, f] of [["name", "agency-name"], ["role", "agency-role"], ["url", "agency-url"], ["boundary", "boundary-source"]]) { const v = flag(f); if (v !== undefined && v !== true) (spec.agency ??= {})[k] = v; }
if (flag("expect")) spec.expect = Number(flag("expect"));
if (flag("label")) spec.label = flag("label");
const refresh = !!flag("refresh"); // fetch again even if this edition's raw copy is already held
const restyle = !!flag("restyle"); // write the manifest again from the recipe (a hand-edited manifest is otherwise kept)
for (const k of ["id", "title", "from", "publisher", "licence"]) if (!spec[k]) die(`missing --${k} (or "${k}" in the spec)`);
if (!/^[a-z][a-z0-9-]*$/.test(spec.id)) die(`id "${spec.id}" must be lower case letters, digits and hyphens`);
spec.kind ??= "plain";
if (!["jurisdiction", "designation", "plain"].includes(spec.kind)) die(`kind must be jurisdiction, designation or plain`);
const isContext = spec.kind !== "plain";
if (spec.kind === "jurisdiction" && !(spec.agency?.name && spec.agency?.role && spec.agency?.url)) die("a jurisdiction needs --agency-name, --agency-role and --agency-url (name and url may be {property} templates)");

const layerDir = path.join(root, "layers", spec.id);
const dataDir = path.join(layerDir, "data");
const rawDir = path.join(root, "data/raw", spec.id);
for (const d of [dataDir, rawDir]) fs.mkdirSync(d, { recursive: true });

// ---------------------------------------------------------------- 1. the raw copy
const isUrl = /^https?:\/\//.test(spec.from);
const UA = { "User-Agent": "map data refresh (open source)" };
async function getJson(u) {
  for (let i = 1; i <= 3; i++) {
    try {
      const r = await fetch(u, { headers: UA });
      if (r.ok) { const j = await r.json(); if (!j.error) return j; console.warn("  service error:", JSON.stringify(j.error).slice(0, 200)); }
      else console.warn(`  HTTP ${r.status}`);
    } catch (e) { console.warn(`  ${e.message}`); }
    await new Promise((r) => setTimeout(r, 2000 * i));
  }
  die(`could not read ${u}`);
}
async function fromService(url, where0, tag) {
  const meta = await getJson(`${url}?f=json`);
  const where = encodeURIComponent(where0 ?? "1=1");
  const count = (await getJson(`${url}/query?where=${where}&returnCountOnly=true&f=json`)).count;
  const edit = meta.editingInfo?.dataLastEditDate ?? meta.editingInfo?.lastEditDate ?? null;
  const up = { service: meta.name ?? null, count, lastEdit: edit ? new Date(edit).toISOString().slice(0, 10) : null };
  if (!tag) spec.edition ??= up.lastEdit ?? undefined;
  const stamp = spec.edition && /^\d{4}-\d{2}-\d{2}$/.test(spec.edition) ? spec.edition : today;
  let rawFile = path.join(rawDir, `${stamp}${tag}.geojson.gz`);
  let got;
  if (fs.existsSync(rawFile) && !refresh) {
    console.log(`raw copy held: ${path.relative(root, rawFile)}`);
    got = JSON.parse(zlib.gunzipSync(fs.readFileSync(rawFile)).toString("utf8"));
  } else {
    const oid = meta.objectIdField ?? meta.fields?.find((f) => f.type === "esriFieldTypeOID")?.name ?? "OBJECTID";
    const page = Math.min(meta.maxRecordCount ?? 1000, 500);
    const features = [];
    for (let off = 0; off < count; off += page) {
      const j = await getJson(`${url}/query?where=${where}&outFields=*&outSR=4326&geometryPrecision=6&orderByFields=${encodeURIComponent(oid)}&resultOffset=${off}&resultRecordCount=${page}&f=geojson`);
      features.push(...(j.features ?? []));
      process.stdout.write(`\r  fetched ${features.length} of ${count}`);
      if (!j.features?.length) break;
    }
    process.stdout.write("\n");
    got = { type: "FeatureCollection", features };
    const text = JSON.stringify(got);
    // A source with no published edition is stamped with the day it was pulled. If an earlier pull holds exactly the
    // same data, that copy stays the raw copy (no new file for an unchanged source).
    const same = fs.readdirSync(rawDir).filter((f) => f.endsWith(`${tag}.geojson.gz`) && (tag || !f.includes(".context."))).sort().find((f) => zlib.gunzipSync(fs.readFileSync(path.join(rawDir, f))).toString("utf8") === text);
    if (same) { console.log(`unchanged since ${same}: that raw copy is kept`); rawFile = path.join(rawDir, same); }
    else fs.writeFileSync(rawFile, zlib.gzipSync(text, { level: 9 }));
  }
  if (got.features.length !== count) die(`the service reports ${count} features but ${got.features.length} were read`);
  return { fc: got, rawFile: path.relative(root, rawFile), upstream: up };
}
let upstream = null;
let fc;
if (isUrl) {
  const r = await fromService(spec.from, spec.where, "");
  fc = r.fc; upstream = r.upstream; spec.rawFile = r.rawFile;
} else {
  const src = path.resolve(spec.from);
  if (!fs.existsSync(src)) die(`${spec.from} does not exist`);
  const buf = fs.readFileSync(src);
  fc = JSON.parse((src.endsWith(".gz") ? zlib.gunzipSync(buf) : buf).toString("utf8"));
  spec.edition ??= today;
  const rawFile = path.join(rawDir, `${/^\d{4}-\d{2}-\d{2}$/.test(spec.edition) ? spec.edition : today}.geojson.gz`);
  if (path.resolve(rawFile) !== src) fs.writeFileSync(rawFile, src.endsWith(".gz") ? buf : zlib.gzipSync(buf, { level: 9 }));
  spec.rawFile = path.relative(root, rawFile);
  spec.from = spec.rawFile;
}
// "contextFrom": a second service of the same publisher whose shapes answer "what applies here" better than the ones
// drawn (counties: drawn without their offshore waters, answered with them).
let ctxSrc = null;
if (spec.contextFrom) ctxSrc = await fromService(spec.contextFrom, spec.where, ".context");
if (!fc.features?.length) die("no features");
if (spec.expect != null && fc.features.length !== spec.expect) die(`expected ${spec.expect} features, found ${fc.features.length}`);
const geomTypes = [...new Set(fc.features.map((f) => f.geometry?.type).filter(Boolean))];
const polygonal = geomTypes.every((t) => /Polygon/.test(t));
const pointy = geomTypes.every((t) => /Point/.test(t));
if (isContext && !polygonal) die(`a ${spec.kind} must be polygons (context is "which area contains this place"); this source has ${geomTypes.join(", ")}`);

// ---------------------------------------------------------------- names and agencies, per feature
// Each feature gets a display name ("n"), and for a jurisdiction its agency's name and website ("a", "u").
const urlBy = spec.agency?.urlBy; // { "prop": "rb", "map": { "6": "https://…" } }
const nameIt = (f, i) => {
  const p = f.properties ?? {};
  const n = spec.label ? fill(spec.label, p) : spec.agency?.name ? fill(spec.agency.name, p) : p.name ?? p.NAME ?? p.Name ?? spec.title;
  const out = { n: n || spec.title };
  if (spec.agency) {
    const nameBy = spec.agency.nameBy; // { "prop": "rb", "map": { "7": "Colorado River Basin Regional …" } }
    out.a = nameBy?.map?.[String(p[nameBy.prop])] ?? (fill(spec.agency.name, p) || spec.title);
    let u = urlBy ? urlBy.map?.[String(p[urlBy.prop])] : null;
    u ??= fill(spec.agency.url, p);
    if (u && !/^https?:\/\//.test(u)) u = `https://${u.replace(/^\/+/, "")}`;
    out.u = u || null;
  }
  return { type: "Feature", id: i + 1, properties: out, geometry: f.geometry };
};
const named = fc.features.map(nameIt);

// ---------------------------------------------------------------- 2. tiles
const zoom = spec.zoom ?? [4, 11];
const tileBudget = spec.budget?.tileBytes ?? 200000;
const tmp = path.join(rawDir, ".build.geojson");
fs.writeFileSync(tmp, JSON.stringify({ type: "FeatureCollection", features: named }));
if (spawnSync("tippecanoe", ["--version"]).error) die("tippecanoe is not installed (brew install tippecanoe)");
const tiles = path.join(dataDir, `${spec.id}.pmtiles`);
const tArgs = ["-o", tiles, "--force", "--quiet", "-l", spec.id, `-Z${zoom[0]}`, `-z${zoom[1]}`, `--maximum-tile-bytes=${tileBudget}`];
if (polygonal) tArgs.push("--detect-shared-borders", "--simplification=4", "--no-tiny-polygon-reduction");
// Shapes are never dropped to fit: a tile over the budget stops the build (simplify the source or lower the top zoom).
if (pointy) tArgs.push("-r1", "--drop-densest-as-needed");
const tr = spawnSync("tippecanoe", [...tArgs, tmp], { stdio: ["ignore", "inherit", "inherit"] });
fs.rmSync(tmp, { force: true });
if (tr.status !== 0) die("tippecanoe failed");
const tileBytes = fs.statSync(tiles).size;

// ---------------------------------------------------------------- 3. context shapes
let contextBytes = 0;
if (isContext) {
  const tol = spec.tolerance ?? 25; // metres; the "at the edge of" band is never narrower than four times this
  const from = ctxSrc ? ctxSrc.fc.features.map(nameIt) : named;
  const feats = from.map((f) => ({ type: "Feature", properties: f.properties, geometry: simplifyGeometry(f.geometry, tol, tol >= 50 ? 4 : 5) })).filter((f) => polygonsOf(f.geometry).length);
  if (feats.length !== from.length) die(`${from.length - feats.length} feature(s) vanished when simplified to ${tol} m; lower "tolerance" in the spec`);
  const out = path.join(dataDir, "context.geojson");
  fs.writeFileSync(out, JSON.stringify({ type: "FeatureCollection", features: feats }));
  contextBytes = fs.statSync(out).size;
  spec.edge ??= Math.max(100, tol * 4);
  // Names sit along a smoothed copy of each boundary (the real line is too crooked for text): outer rings as lines, at
  // three levels of detail: z 0 smoothed to about 6 km (below zoom 7.5, where text needs long straight stretches),
  // z 1 to about a kilometre (to zoom 9.5), z 2 to about 150 m (closer in, where a coarser copy would sit visibly off
  // the drawn line). Each line carries the name for far zooms ("s", short) and
  // for near ones ("l", fuller: more is said the closer the reader is). Only read while the layer is on.
  const lines = [];
  // The names follow the shapes that are drawn (not a "contextFrom" stand-in, which may reach further).
  named.forEach((f, fi) => {
    const p = { ...(fc.features[fi]?.properties ?? {}), n: f.properties.n, a: f.properties.a };
    // "labelFarReplace": [find, put]: a shorter name for far zooms from the same property ("National Marine Sanctuary" -> "NMS").
    let s = spec.labelFar ? fill(spec.labelFar, p) : f.properties.n;
    if (spec.labelFarReplace) s = s.replace(spec.labelFarReplace[0], spec.labelFarReplace[1]).trim();
    const l = spec.labelNear ? fill(spec.labelNear, p) : f.properties.a && f.properties.a !== f.properties.n ? f.properties.a : f.properties.n;
    for (const poly of polygonsOf(f.geometry)) for (const [z, tol, digits, min] of [[0, spec.labelToleranceFar ?? 6000, 2, 0.6], [1, spec.labelTolerance ?? 1200, 3, 0.25], [2, spec.labelToleranceNear ?? 150, 4, 0.04]]) {
      const ring = simplifyRing(poly[0], tol).map(([x, y]) => [+x.toFixed(digits), +y.toFixed(digits)]);
      let len = 0;
      for (let i = 1; i < ring.length; i++) len += Math.hypot((ring[i][0] - ring[i - 1][0]) * Math.cos((ring[i][1] * Math.PI) / 180), ring[i][1] - ring[i - 1][1]);
      if (ring.length >= 4 && len > min) lines.push({ type: "Feature", properties: { s, l, z }, geometry: { type: "LineString", coordinates: ring } });
    }
  });
  fs.writeFileSync(path.join(dataDir, "label-lines.geojson"), JSON.stringify({ type: "FeatureCollection", features: lines }));
}

// ---------------------------------------------------------------- 4. the manifest
// Line styles for boundaries: colour and dash together must be unique among context layers (the registry test checks),
// and stay clear of the greens (public land), golds (leases) and reds (kept for flagged sites). docs/layer-standards.md lists them.
const STYLES = [
  { color: "#1d5fa5", dash: [6, 2, 1, 2] }, { color: "#1f8a84", dash: null }, { color: "#7b4fa3", dash: [3, 2] }, { color: "#5a4a3a", dash: null },
  { color: "#a8327e", dash: [1.5, 1.5] }, { color: "#33415c", dash: [9, 3] }, { color: "#4a55a8", dash: [2, 2, 6, 2] }, { color: "#8a4f7d", dash: [6, 2, 1, 2, 1, 2] }, { color: "#3d5a6c", dash: [12, 2, 2, 2] },
  { color: "#2a7f9e", dash: [8, 3, 2, 3] }, { color: "#5c3d8f", dash: [1, 2.5] }, { color: "#9e2a66", dash: [7, 2] },
];
const manifests = fs.readdirSync(path.join(root, "layers")).map((n) => path.join(root, "layers", n, "manifest.json")).filter((p) => fs.existsSync(p)).map(readJson);
const styleKey = (c, d) => `${String(c).toLowerCase()}|${d ? d.join(",") : "solid"}`;
const taken = new Set(manifests.filter((m) => m.id !== spec.id && m.kind && m.kind !== "plain").flatMap((m) => (m.styleLayers ?? []).filter((l) => l.type === "line").map((l) => styleKey(l.paint?.["line-color"], l.paint?.["line-dasharray"]))));
const style = spec.style ?? STYLES.find((s) => !taken.has(styleKey(s.color, s.dash))) ?? die("no free line style left: add one to STYLES in scripts/layer-new.mjs and to docs/layer-standards.md");
spec.style = style;
if (taken.has(styleKey(style.color, style.dash))) die(`line style ${styleKey(style.color, style.dash)} is already used by another boundary layer`);
/** The context group a kind answers under, and the module of the Layers panel it lands in (--module overrides). */
const PANEL = { jurisdiction: "agencies", designation: "designations", plain: "reference" };
const MODULE = { jurisdiction: "oversight", designation: "oversight", plain: "lands" };
const mfFile = path.join(layerDir, "manifest.json");
const others = manifests.filter((m) => m.id !== spec.id && (m.module ?? "") === (spec.module ?? MODULE[spec.kind]));
const order = spec.order ?? (fs.existsSync(mfFile) ? readJson(mfFile).order : 200 + others.length * 10 + (spec.kind === "designation" ? 200 : spec.kind === "plain" ? 400 : 0));
const src = { type: "vector", url: `pmtiles://{TILES}/reg/${spec.id}/${spec.id}.pmtiles`, attribution: spec.publisher };
const labelSrc = isContext && polygonal ? { [`${spec.id}-names`]: { type: "geojson", data: { type: "FeatureCollection", features: [] } } } : {};
const z0 = zoom[0];
/** Boundary names start at this zoom (docs/layer-standards.md). */
const NAMES_FROM = 5;
const styleLayers = [];
if (polygonal) {
  if (spec.kind === "designation") styleLayers.push({ id: `${spec.id}-hatch`, type: "fill", source: spec.id, "source-layer": spec.id, minzoom: z0, slot: "land", paint: { "fill-pattern": `hatch:${spec.id}`, "fill-opacity": 0.55 } });
  else if (style.tint) styleLayers.push({ id: `${spec.id}-tint`, type: "fill", source: spec.id, "source-layer": spec.id, minzoom: z0, slot: "land", paint: { "fill-color": style.color, "fill-opacity": Math.min(0.08, style.tint) } });
  styleLayers.push({
    id: `${spec.id}-line`, type: "line", source: spec.id, "source-layer": spec.id, minzoom: z0, slot: "lines",
    layout: { "line-join": "round" },
    paint: { "line-color": style.color, "line-width": ["interpolate", ["linear"], ["zoom"], 5, (style.width ?? [1.6, 2.2, 3])[0], 9, (style.width ?? [1.6, 2.2, 3])[1], 13, (style.width ?? [1.6, 2.2, 3])[2]], "line-opacity": style.opacity ?? 0.95, ...(style.dash ? { "line-dasharray": style.dash } : {}) },
  });
  // The name sits along the boundary, on the inside. Where it goes is worked out in the browser each time the map
  // rests (lib/boundary-names.ts, from the manifest's "names" block): at least one per boundary on screen, repeated at
  // intervals when zoomed in, never on a place name or a lease mark. The layer below only draws what that places.
  if (isContext) styleLayers.push({
    id: `${spec.id}-name`, type: "symbol", source: `${spec.id}-names`, minzoom: Math.max(z0, NAMES_FROM), slot: "labels",
    layout: { "text-field": ["get", "t"], "text-rotate": ["get", "r"], "text-rotation-alignment": "map", "text-pitch-alignment": "viewport", "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 5, 10, 12, 12.5], "text-letter-spacing": 0.05, "text-allow-overlap": true, "text-ignore-placement": true },
    paint: { "text-color": style.color, "text-halo-color": "#f7f3ea", "text-halo-width": 1.6, "text-opacity": 0.95 },
  });
} else if (pointy) {
  styleLayers.push({ id: `${spec.id}-pt`, type: "circle", source: spec.id, "source-layer": spec.id, minzoom: z0, slot: "above-marks", paint: { "circle-color": style.color, "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 3, 12, 6], "circle-stroke-color": "#faf7f0", "circle-stroke-width": 1.4 } });
} else {
  styleLayers.push({ id: `${spec.id}-line`, type: "line", source: spec.id, "source-layer": spec.id, minzoom: z0, slot: "lines", paint: { "line-color": style.color, "line-width": 1.6, "line-opacity": 0.9, ...(style.dash ? { "line-dasharray": style.dash } : {}) } });
}
const manifest = {
  id: spec.id,
  title: spec.title,
  group: "stack",
  module: spec.module ?? MODULE[spec.kind],
  ...(spec.section ? { section: spec.section } : {}),
  kind: spec.kind,
  order,
  urlName: spec.urlName ?? spec.id,
  defaultOn: false,
  builds: spec.builds ?? ["public", "private"],
  lazy: true,
  zoom: [z0, 22],
  note: spec.note ?? spec.agency?.role ?? undefined,
  swatch: spec.kind === "designation" ? { kind: "hatch", color: style.color } : { kind: "line", color: style.color, dashed: !!style.dash },
  ...(spec.kind === "designation" ? { hatch: { color: style.color, gap: 7 } } : {}),
  ...(spec.agency ? { agency: { name: spec.agency.name, role: spec.agency.role, url: spec.agency.url, boundary: spec.agency.boundary ?? `${spec.publisher}${spec.edition ? `, ${spec.edition}` : ""}` } } : {}),
  ...(isContext ? { context: { group: PANEL[spec.kind], file: "context.geojson", edge: spec.edge } } : {}),
  // A front door: a tile on /explore and a home page listing every named feature (docs/layer-standards.md, "Home pages").
  // A jurisdiction gets one; its page appears once the layer is added to a kind in places/kinds.json.
  ...(spec.kind === "jurisdiction" ? { home: spec.home ?? { title: spec.title, path: `/agencies/${spec.urlName ?? spec.id.replace(/^agency-/, "")}`, item: "/agency", one: "area", blurb: spec.agency?.role ?? spec.title, facts: ["area", "leases", "species", "website"] } } : {}),
  ...(isContext && polygonal ? { names: { lines: "{LAYER}/label-lines.geojson", source: `${spec.id}-names`, layer: `${spec.id}-name`, from: Math.max(z0, NAMES_FROM), ...(spec.labelEvery ? { every: spec.labelEvery } : {}) } } : {}),
  sources: { [spec.id]: src, ...labelSrc },
  styleLayers,
  ...(pointy ? { interactive: { layers: [`${spec.id}-pt`], priority: 8, near: true }, describe: { title: "{n}" } } : {}),
  precision: spec.precision ?? "Drawn from the publisher's boundary file, generalized for the map. Not a legal boundary.",
  budget: { tileBytes: tileBudget, bytes: spec.budget?.bytes ?? 2500000, drawMs: spec.budget?.drawMs ?? 2 },
  catalog: [spec.id],
};
if (!fs.existsSync(mfFile) || restyle) fs.writeFileSync(mfFile, JSON.stringify(manifest, null, 2) + "\n");
else console.log(`manifest kept as it is (use --restyle to write it again): ${path.relative(root, mfFile)}`);

// ---------------------------------------------------------------- 5. the recipe
const { rawFile, ...recipe } = spec;
fs.writeFileSync(path.join(layerDir, "source.json"), JSON.stringify({ ...recipe, rawFile }, null, 2) + "\n");

// ---------------------------------------------------------------- 6. the catalog
const catFile = path.join(root, "data/catalog.json");
const cat = readJson(catFile);
const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const entry = {
  key: spec.id,
  title: spec.title,
  publisher: spec.publisher,
  url: isUrl ? spec.from : spec.sourceUrl ?? null,
  licence: spec.licence,
  edition: spec.edition ?? null,
  lastChecked: today,
  file: rawFile,
  sha256: sha(path.join(root, rawFile)),
  bytes: fs.statSync(path.join(root, rawFile)).size,
  rebuild: `npm run layer:new -- --spec layers/${spec.id}/source.json --refresh`,
  layers: [spec.id],
  features: fc.features.length,
  ...(upstream ? { upstream } : {}),
  ...(ctxSrc ? { contextSource: { url: spec.contextFrom, file: ctxSrc.rawFile, sha256: sha(path.join(root, ctxSrc.rawFile)), features: ctxSrc.fc.features.length, upstream: ctxSrc.upstream } } : {}),
  built: { tiles: `layers/${spec.id}/data/${spec.id}.pmtiles`, tilesSha256: sha(tiles), tilesBytes: tileBytes, ...(isContext ? { context: `layers/${spec.id}/data/context.geojson`, contextBytes } : {}) },
  ...(spec.catalogNote ? { note: spec.catalogNote } : {}),
};
const at = cat.datasets.findIndex((d) => d.key === spec.id);
if (at >= 0) cat.datasets[at] = entry; else cat.datasets.push(entry);
fs.writeFileSync(catFile, JSON.stringify(cat, null, 1) + "\n");

// ---------------------------------------------------------------- 7. the screenshot check
const viewsFile = path.join(root, "tests/layer-views.json");
const views = fs.existsSync(viewsFile) ? readJson(viewsFile) : { about: "One view per layer added with `npm run layer:new`: npm run check:layers switches the layer on there, requires that it draws, and saves a picture to shots/layers/.", views: [] };
const box = [180, 90, -180, -90];
const walk = (c) => { if (typeof c[0] === "number") { if (c[0] < box[0]) box[0] = c[0]; if (c[1] < box[1]) box[1] = c[1]; if (c[0] > box[2]) box[2] = c[0]; if (c[1] > box[3]) box[3] = c[1]; } else c.forEach(walk); };
fc.features.forEach((f) => f.geometry && walk(f.geometry.coordinates));
const span = Math.max(box[2] - box[0], box[3] - box[1]);
const view = spec.view ?? { center: [+((box[0] + box[2]) / 2).toFixed(3), +((box[1] + box[3]) / 2).toFixed(3)], zoom: Math.max(5.2, Math.min(11, +(Math.log2(360 / Math.max(span, 0.01)) - 0.6).toFixed(1))) };
const vi = views.views.findIndex((x) => x.id === spec.id);
const vrow = { id: spec.id, urlName: manifest.urlName, ...view };
if (vi >= 0) views.views[vi] = vrow; else views.views.push(vrow);
fs.writeFileSync(viewsFile, JSON.stringify(views, null, 1) + "\n");

console.log(`\n${spec.title} (${spec.id}): ${fc.features.length} feature${fc.features.length === 1 ? "" : "s"}, ${geomTypes.join("/")}
  raw      ${rawFile} (${Math.round(entry.bytes / 1024)} kB)
  tiles    layers/${spec.id}/data/${spec.id}.pmtiles (${Math.round(tileBytes / 1024)} kB, z${zoom[0]}-${zoom[1]})${isContext ? `\n  context  layers/${spec.id}/data/context.geojson (${Math.round(contextBytes / 1024)} kB, edge band ${spec.edge} m)` : ""}
  edition  ${spec.edition ?? "none published"} · checked ${today}
Next: npm run dev, then open ?layers=${manifest.urlName}. npm run check:standards checks it against docs/layer-standards.md.`);
