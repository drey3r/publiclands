// Builds the search index (public/data/search.json) at build time, after sync-data: land units statewide, operators
// (lessee names as they appear in lease titles), curated places and counties, and anything a registered layer marks
// "searchable". The browser loads it the first time the search box takes focus. Leases themselves are already in the
// page (leases.min.json) and are searched from there.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const J = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const has = (p) => fs.existsSync(path.join(root, p));
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const fill = (t, p) => t.replace(/\{([\w:]+)\}/g, (_, k) => (p[k] == null ? "" : String(p[k]))).trim();

// Land units, largest first: [id, name, manager#, level#, access#, acres, west, south, east, north]. Managers, owner
// levels and access classes repeat thousands of times, so each is a number into `dict`; extents are rounded to three
// decimals (about 100 m: they only frame the fly-to); visitor links live in their own file (search-links.json), read
// when a unit found by search is selected. Half the size of listing everything per row, with the same names in the
// same order, so the same search results. Only when the map has the tiles.
const manifest = has("public/data/layers/manifest.json") ? J("public/data/layers/manifest.json") : {};
const rawUnits = manifest.access?.kind === "pmtiles" && has("data/layers/access-units.json") ? J("data/layers/access-units.json").units : [];
const dict = { managers: [], levels: [], access: [] };
const ix = { managers: new Map(), levels: new Map(), access: new Map() };
const code = (k, val) => { if (val == null) return -1; let i = ix[k].get(val); if (i === undefined) { i = dict[k].length; ix[k].set(val, i); dict[k].push(val); } return i; };
const r3 = (n) => Math.round(n * 1e3) / 1e3;
// Stored by column (ids together, names together, ...): numbers as whole thousandths of a degree, the extent as its
// south-west corner plus width and height. Columns of like values compress far better than rows.
const units = { id: [], name: [], m: [], l: [], a: [], ac: [], w: [], s: [], dw: [], dh: [] };
for (const u of rawUnits) {
  const w = Math.floor(u[6] * 1e3), so = Math.floor(u[7] * 1e3);
  units.id.push(u[0]); units.name.push(u[1]); units.m.push(code("managers", u[2])); units.l.push(code("levels", u[3])); units.a.push(code("access", u[4]));
  units.ac.push(u[5] == null ? null : Math.round(u[5])); units.w.push(w); units.s.push(so); units.dw.push(Math.ceil(u[8] * 1e3) - w); units.dh.push(Math.ceil(u[9] * 1e3) - so);
}
const links = Object.fromEntries(rawUnits.filter((u) => u[10]).map((u) => [u[0], u[10]]));

// Operators: the lessee part of a lease title ("Lessee · Place"), with how many leases carry it.
const leases = J("public/data/leases.min.json").leases;
const ops = new Map();
for (const l of leases) {
  const i = l.n.indexOf(" · ");
  if (i > 0) ops.set(l.n.slice(0, i), (ops.get(l.n.slice(0, i)) ?? 0) + 1);
}
const operators = [...ops].sort((a, b) => b[1] - a[1]);

// Places: the map's own curated names (ranges, rivers, bays, lakes, passes) and the counties.
const center = (g) => {
  const pts = [];
  const walk = (c) => (typeof c[0] === "number" ? pts.push(c) : c.forEach(walk));
  walk(g.coordinates);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { at: [r4((Math.min(...xs) + Math.max(...xs)) / 2), r4((Math.min(...ys) + Math.max(...ys)) / 2)], box: pts.length > 1 ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(r4) : null };
};
const KIND = { range: "mountain range", river: "river", sea: "ocean", bay: "bay", lake: "lake", pass: "pass" };
const places = [];
for (const f of J("data/ref/ca-labels.geojson").features) {
  const c = center(f.geometry);
  places.push([f.properties.name, KIND[f.properties.k] ?? f.properties.k, ...c.at, c.box]);
}
for (const f of J("data/ref/ca-counties.geojson").features) {
  const c = center(f.geometry);
  places.push([`${f.properties.name} County`, "county", ...c.at, c.box]);
}

// Registered layers that mark properties searchable (GeoJSON in the layer's folder or under /data).
const extra = [];
const dir = path.join(root, "layers");
for (const name of fs.readdirSync(dir)) {
  const mf = path.join(dir, name, "manifest.json");
  if (!fs.existsSync(mf)) continue;
  const m = JSON.parse(fs.readFileSync(mf, "utf8"));
  if (!m.searchable?.text?.length || m.searchable.file) continue; // leases and land units are handled above
  for (const src of Object.values(m.sources ?? {})) {
    if (src.type !== "geojson" || typeof src.data !== "string") continue;
    const file = src.data.replace("{LAYER}", `layers/${name}/data`).replace("{DATA}", "public/data");
    if (!has(file)) continue;
    for (const f of J(file).features) {
      const p = f.properties ?? {};
      const text = m.searchable.text.map((k) => p[k]).filter(Boolean).join(" ");
      if (!text) continue;
      const c = center(f.geometry);
      extra.push([m.id, m.title, m.describe ? fill(m.describe.title, p) || text : text, m.describe?.subtitle ? fill(m.describe.subtitle, p) : "", text, ...c.at, c.box]);
    }
  }
}

// State oil and gas: every well on a state lease (by API number, lease name and well number, operator) and every
// marine oil terminal berth (by terminal, city). [kind, id, title, subtitle, lng, lat]; the search text is the title and subtitle.
const og = [];
const ogFile = (f) => (has(`public/data/state-oil-gas/${f}`) ? J(`public/data/state-oil-gas/${f}`).features : []);
for (const f of ogFile("state-lease-wells.geojson")) {
  const p = f.properties;
  const title = `Well ${p.leaseName ?? ""} ${p.wellNumber ?? ""}`.replace(/\s+/g, " ").trim();
  og.push(["well", p.api, title, [p.wellStatus, p.operator, `API ${p.api}`].filter(Boolean).join(" · "), ...f.geometry.coordinates.map(r4)]);
}
for (const f of ogFile("marine-oil-terminals.geojson")) {
  const p = f.properties;
  const title = `${p.terminal}, berth ${p.berth}`;
  og.push(["terminal", p.berth, title, [p.city, p.county ? `${p.county} County` : null, "marine oil terminal"].filter(Boolean).join(", "), ...f.geometry.coordinates.map(r4)]);
}

const out = { v: 2, dict, units, operators, places, extra, og };
fs.writeFileSync(path.join(root, "public/data/search-links.json"), JSON.stringify(links));
fs.writeFileSync(path.join(root, "public/data/search.json"), JSON.stringify(out));
console.log(`search index: ${units.id.length} land units, ${operators.length} operators, ${places.length} places, ${extra.length} from layers, ${og.length} wells and terminal berths (${Math.round(fs.statSync(path.join(root, "public/data/search.json")).size / 1024)} kB)`);
