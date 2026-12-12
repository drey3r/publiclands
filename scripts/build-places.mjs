// Places: every county and agency area on the map, with what is inside it. Run by predev and prebuild, after
// build-context (it reads the leases' joined context). Lists are computed here, once, not in the browser.
//
//   data/generated/places.json   everything a place page lists (leases, land units, species, overlapping agencies)
//   public/data/places.json      the light index the map's place cards read (name, what it is, counts, extent)
//
// Kinds of place, their ids and addresses: places/kinds.json. Species and agency overlaps come from
// data/species/places.json (exact, from scripts/species/build_species.py places). A lease or a land unit is "in" a
// place by the same join the Oversight lists use; one near the line is kept and marked "at the edge".
// A build with other lists of sites (scripts/places-extra.mjs, if present) adds its own counts and lists.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const exists = (p) => fs.existsSync(path.join(root, p));
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const kinds = readJson("places/kinds.json").kinds;
const overlaps = exists("data/species/places.json") ? readJson("data/species/places.json") : {};
const species = exists("data/species/species.json") ? new Map(readJson("data/species/species.json").map((s) => [s.id, s])) : new Map();

/** A place's id from its layer and names: "Placer County" -> placer; "Lahontan Water Board (Region 6)" -> lahontan-water-board. */
export function placeSlug(layer, a, n) {
  if (layer === "agency-counties") return slug(a.replace(/ County$/, ""));
  if (layer === "agency-coastal") return "coastal-zone";
  if (layer === "agency-trpa") return "tahoe-region";
  return slug(String(n ?? a).replace(/\s*\([^)]*\)/g, "").replace(/^Army Corps, /, "Army Corps "));
}

// ---- the places themselves, from the layers a kind names
const places = [];
const byKey = new Map();
for (const k of kinds) for (const layer of k.from?.layers ?? []) {
  if (!k.page || !exists(`layers/${layer}/manifest.json`) || k.kind === "lease") continue;
  const m = readJson(`layers/${layer}/manifest.json`);
  if (!m.context) continue;
  const cat = (m.catalog ?? []).map((key) => readJson("data/catalog.json").datasets.find((d) => d.key === key)).filter(Boolean)[0];
  const seen = new Set();
  for (const f of readJson(`layers/${layer}/data/${m.context.file}`).features) {
    const a = f.properties.a ?? f.properties.n;
    if (seen.has(a)) continue;
    seen.add(a);
    const o = overlaps[`${layer}|${a}`] ?? {};
    const p = {
      kind: k.kind, path: k.path, slug: placeSlug(layer, a, f.properties.n), layer, layerTitle: m.title, home: m.home ? { path: m.home.path, title: m.home.title } : null, name: a, short: f.properties.n ?? a, what: k.what?.[layer] ?? k.title,
      role: m.agency?.role ?? null, url: f.properties.u ?? null, boundary: m.agency?.boundary ?? null,
      source: cat ? { publisher: cat.publisher, edition: cat.edition, lastChecked: cat.lastChecked, url: cat.url, licence: cat.licence } : null,
      km2: o.km2 ?? null, bbox: o.bbox ?? null, leases: [], units: [], species: [], overlaps: [],
    };
    places.push(p);
    byKey.set(`${layer}|${a}`, p);
  }
}
const slugs = new Set();
for (const p of places) { const k = `${p.kind}/${p.slug}`; if (slugs.has(k)) throw new Error(`build-places: two places share the address ${p.path}/${p.slug}`); slugs.add(k); }

// ---- what is inside: a site file (scripts/lib/context-join.mjs) read back by place
function inside(file, add) {
  if (!file) return;
  for (const [key, ci] of Object.entries(file.sites)) for (const r of file.combos[ci] ?? []) {
    const f = file.feats[r < 0 ? -r - 1 : r];
    const p = f && byKey.get(`${file.layers[f[0]]}|${f[1]}`);
    if (p) add(p, key, r < 0);
  }
}
const leases = new Map(readJson("public/data/leases.min.json").leases.map((l) => [String(l.p), l]));
inside(exists("data/generated/context-leases.json") ? readJson("data/generated/context-leases.json") : null, (p, key, edge) => {
  const l = leases.get(key);
  if (l) p.leases.push({ p: l.p, n: l.n, t: l.t, k: l.k, c: l.c ?? null, w: l.w ?? null, e: l.e ?? null, ...(edge ? { edge: 1 } : {}) });
});
if (exists("data/context/units.json") && exists("data/layers/access-units.json")) {
  const u = readJson("data/layers/access-units.json");
  const col = Object.fromEntries(u.columns.map((c, i) => [c, i]));
  const rows = new Map((u.rows ?? u.units ?? []).map((r) => [String(r[col.id]), r]));
  inside(readJson("data/context/units.json"), (p, key, edge) => {
    const r = rows.get(key);
    if (r) p.units.push({ id: key, n: r[col.name], m: r[col.manager] ?? null, a: r[col.access] ?? null, ac: r[col.acres] ?? null, ...(edge ? { edge: 1 } : {}) });
  });
}
for (const p of places) {
  const o = overlaps[`${p.layer}|${p.name}`];
  p.species = (o?.species ?? []).map((id) => species.get(id)).filter(Boolean).map((s) => ({ id: s.id, n: s.n, sci: s.sci, k: s.k, g: s.g, st: s.st ?? null, fed: s.fed ?? null, fp: s.fp ?? null, label: s.label ?? null }))
    .sort((a, b) => a.k.localeCompare(b.k) || a.n.localeCompare(b.n));
  p.overlaps = (o?.overlaps ?? []).map(([layer, a]) => byKey.get(`${layer}|${a}`)).filter(Boolean).map((q) => ({ kind: q.kind, path: q.path, slug: q.slug, name: q.name, what: q.what }));
  p.leases.sort((a, b) => Number(!!a.edge) - Number(!!b.edge) || String(a.n).localeCompare(String(b.n)));
  p.units.sort((a, b) => Number(!!a.edge) - Number(!!b.edge) || (b.ac ?? 0) - (a.ac ?? 0));
  p.extra = {};
}
// Other lists of sites a build has: scripts/places-extra.mjs, if present, exports a function given (root, places, byKey,
// inside) that fills place.extra.<list> = { title, rows } for each place.
const extraFile = path.join(root, "scripts/places-extra.mjs");
if (fs.existsSync(extraFile)) await (await import(pathToFileURL(extraFile).href)).default({ root, places, byKey, inside, readJson, exists });

fs.mkdirSync(path.join(root, "data/generated"), { recursive: true });
fs.writeFileSync(path.join(root, "data/generated/places.json"), JSON.stringify({ built: new Date().toISOString().slice(0, 10), places }));
// The cards' index: counts equal the lengths of the lists above (the page lists exactly these).
const light = places.map((p) => ({ kind: p.kind, slug: p.slug, href: `${p.path}/${p.slug}`, layer: p.layer, home: p.home, name: p.name, short: p.short, what: p.what, role: p.role, url: p.url, km2: p.km2, bbox: p.bbox,
  counts: { leases: p.leases.length, units: p.units.length, species: p.species.length, ...Object.fromEntries(Object.entries(p.extra).map(([k, v]) => [k, v.rows.length])) }, extraTitles: Object.fromEntries(Object.entries(p.extra).map(([k, v]) => [k, v.title])) }));
fs.mkdirSync(path.join(root, "public/data"), { recursive: true });
fs.writeFileSync(path.join(root, "public/data/places.json"), JSON.stringify(light));
console.log(`places: ${places.length} (${kinds.filter((k) => k.page && k.from?.layers && k.kind !== "lease").map((k) => `${places.filter((p) => p.kind === k.kind).length} ${k.plural.toLowerCase()}`).join(", ")}); ${Math.round(fs.statSync(path.join(root, "data/generated/places.json")).size / 1024)} kB of lists, ${Math.round(fs.statSync(path.join(root, "public/data/places.json")).size / 1024)} kB index`);
