// The species layers' files, from what scripts/species/build_species.py wrote under data/species/areas/:
//
//   layers/species-animals/data/            species-animals.pmtiles, context.geojson, label-lines.geojson
//   layers/species-plants/data/             the same for plants
//   layers/species-critical-habitat/data/   polygons and river lines in one tileset, context.geojson, label-lines.geojson
//   data/catalog.json                       one entry per outside source (publisher, licence, edition, hash, rebuild)
//   public/data/species.json                is copied by scripts/sync-data.mjs from data/species/species.json
//
//   npm run species:layers
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { polygonsOf, simplifyRing } from "../../lib/context-geom.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const A = path.join(root, "data/species/areas");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const today = new Date().toISOString().slice(0, 10);
const die = (m) => { console.error(`species:layers: ${m}`); process.exit(1); };
if (spawnSync("tippecanoe", ["--version"]).error) die("tippecanoe is not installed (brew install tippecanoe)");

function tiles(id, inputs, { minzoom = 4, maxzoom = 10, tileBytes, extra = [] }) {
  const dir = path.join(root, "layers", id, "data");
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `${id}.pmtiles`);
  const args = ["-o", out, "--force", "--quiet", `-Z${minzoom}`, `-z${maxzoom}`, `--maximum-tile-bytes=${tileBytes}`, "--no-tiny-polygon-reduction", "--no-feature-limit", ...extra];
  for (const [layer, file] of inputs) args.push("-L", JSON.stringify({ file, layer }));
  const r = spawnSync("tippecanoe", args, { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) die(`tippecanoe failed for ${id}`);
  return out;
}

/** Outer rings as lines for names to follow: two levels (about 1.5 km and 400 m), rings long enough to carry a name. */
function labelLines(features, nameOf, { max = Infinity, levels = [[1, 1500, 3, 0.5], [2, 400, 3, 0.12]] } = {}) {
  const lines = [];
  for (const f of features.slice(0, max)) {
    const s = nameOf(f);
    if (!s) continue;
    for (const poly of polygonsOf(f.geometry)) for (const [z, tol, digits, min] of levels) {
      const ring = simplifyRing(poly[0], tol).map(([x, y]) => [+x.toFixed(digits), +y.toFixed(digits)]);
      let len = 0;
      for (let i = 1; i < ring.length; i++) len += Math.hypot((ring[i][0] - ring[i - 1][0]) * Math.cos((ring[i][1] * Math.PI) / 180), ring[i][1] - ring[i - 1][1]);
      if (ring.length >= 4 && len > min) lines.push({ type: "Feature", properties: { s, l: s, z }, geometry: { type: "LineString", coordinates: ring } });
    }
  }
  return { type: "FeatureCollection", features: lines };
}

const said = [];
for (const [id, name] of [["species-animals", "animals"], ["species-plants", "plants"]]) {
  const src = path.join(A, `${name}.geojson`);
  if (!fs.existsSync(src)) die(`${src} is missing: run build_species.py ladder first`);
  const fc = readJson(src);
  const mf = readJson(path.join(root, "layers", id, "manifest.json"));
  // Two source layers in one tileset: each taxon's own area, and the wash (how many areas overlap, as nested shapes).
  const out = tiles(id, [[id, src], ["wash", path.join(A, `${name}-wash.geojson`)]], { minzoom: 4, maxzoom: 10, tileBytes: mf.budget.tileBytes, extra: ["--simplification=6", "--generate-ids"] });
  const dir = path.dirname(out);
  fs.copyFileSync(path.join(A, `${name}.context.geojson`), path.join(dir, "context.geojson"));
  // Names: largest areas first (the file's order), so the cap on names per view keeps "the few largest in view". One
  // smoothed copy of each outline (about 3 km): a general area's name does not need a finer line to follow.
  fs.writeFileSync(path.join(dir, "label-lines.geojson"), JSON.stringify(labelLines(fc.features.filter((f) => f.properties.rung !== 7), (f) => f.properties.n, { levels: [[1, 3000, 2, 0.6]] })));
  // What the creatures and the "fit to its area" need without reading tiles: one line per taxon.
  fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify(fc.features.map((f) => ({ id: f.properties.id, n: f.properties.n, cr: f.properties.cr, md: f.properties.md, km2: f.properties.km2, rung: f.properties.rung }))));
  said.push(`${id}: ${fc.features.length} areas, tiles ${Math.round(fs.statSync(out).size / 1024)} kB, context ${Math.round(fs.statSync(path.join(dir, "context.geojson")).size / 1024)} kB, names ${Math.round(fs.statSync(path.join(dir, "label-lines.geojson")).size / 1024)} kB`);
}
{
  const id = "species-critical-habitat";
  const mf = readJson(path.join(root, "layers", id, "manifest.json"));
  const poly = path.join(A, "critical-habitat.geojson"), line = path.join(A, "critical-habitat-lines.geojson");
  const out = tiles(id, [["habitat", poly], ["habitat-lines", line]], { minzoom: 4, maxzoom: 11, tileBytes: mf.budget.tileBytes, extra: ["--simplification=4", "--coalesce-densest-as-needed", "--extend-zooms-if-still-dropping"] });
  const dir = path.dirname(out);
  fs.copyFileSync(path.join(A, "critical-habitat.context.geojson"), path.join(dir, "context.geojson"));
  // One name per species and status: its merged outline (the context shapes), not every unit.
  fs.writeFileSync(path.join(dir, "label-lines.geojson"), JSON.stringify(labelLines(readJson(path.join(A, "critical-habitat.context.geojson")).features, (f) => String(f.properties.n).replace(": critical habitat", ""))));
  said.push(`${id}: ${readJson(poly).features.length} polygons, ${readJson(line).features.length} lines, tiles ${Math.round(fs.statSync(out).size / 1024)} kB, context ${Math.round(fs.statSync(path.join(dir, "context.geojson")).size / 1024)} kB`);
}

// ---------------------------------------------------------------- the catalog
const meta = readJson(path.join(root, "data/species/meta.json"));
const S = readJson(path.join(root, "scripts/species/pipeline/sources.json")).sources;
const catFile = path.join(root, "data/catalog.json");
const cat = readJson(catFile);
const put = (entry) => { const at = cat.datasets.findIndex((d) => d.key === entry.key); if (at >= 0) cat.datasets[at] = { ...cat.datasets[at], ...entry }; else cat.datasets.push(entry); };
const rebuild = "python scripts/species/build_species.py all --refresh && npm run species:layers";
const fileEntry = (p) => (fs.existsSync(path.join(root, p)) ? { file: p, sha256: sha(path.join(root, p)), bytes: fs.statSync(path.join(root, p)).size } : {});
for (const [key, sid, title] of [["species-cdfw-animals", "cdfw_animals", "State and federally listed animals of California (CDFW list)"], ["species-cdfw-plants", "cdfw_plants", "State and federally listed plants of California (CDFW list)"]]) {
  const e = meta.editions[sid];
  put({ key, title, publisher: S[sid].publisher, url: S[sid].url, licence: S[sid].license, edition: e.edition, lastChecked: meta.generated, ...fileEntry(`data/species/raw/${sid}.pdf`), checkHash: true, rebuild, layers: ["species-animals", "species-plants"], features: e.rows, note: `${e.listed} listed taxa in this edition; the loader refuses a list whose counts differ from the PDF's own totals table.` });
}
const F = meta.fetched;
const svc = (key, title, sid, url, parts, layers, note) => {
  const n = parts.reduce((a, k) => a + (F[k]?.features ?? 0), 0);
  put({ key, title, publisher: S[sid].publisher, url, licence: S[sid].license, edition: null, lastChecked: parts.map((k) => F[k]?.fetched).filter(Boolean).sort().pop() ?? meta.generated, file: null, rebuild, layers, features: n, upstream: { count: n, bbox: [-126, 32, -114, 42.1] }, ...(note ? { note } : {}) });
};
svc("species-chab-fws", "Critical habitat, final (USFWS)", "chab_fws", `${S.chab_fws.url}/0`, ["chab_fws_final"], ["species-critical-habitat", "species-animals", "species-plants"], "The Federal Register rule is the legal boundary.");
svc("species-chab-fws-proposed", "Critical habitat, proposed (USFWS)", "chab_fws", `${S.chab_fws.url}/2`, ["chab_fws_proposed"], ["species-critical-habitat"]);
svc("species-chab-nmfs", "Critical habitat, polygons (NOAA Fisheries)", "chab_nmfs", `${S.chab_nmfs.url}/226`, ["chab_nmfs_poly"], ["species-critical-habitat", "species-animals"], "No spatial data for Southern Oregon/Northern California Coast coho; some exclusions are not clipped out. The Federal Register rule is the legal boundary.");
svc("species-chab-nmfs-lines", "Critical habitat, rivers and coast (NOAA Fisheries)", "chab_nmfs", `${S.chab_nmfs.url}/2`, ["chab_nmfs_line"], ["species-critical-habitat"]);
svc("species-range-nmfs", "Salmon ESU and steelhead DPS boundaries (NOAA Fisheries)", "range_nmfs", S.range_nmfs.url, Object.keys(S.range_nmfs.layers), ["species-animals"], "Ten layers, one per listed population in California.");
put({ key: "species-range-fws", title: "Current range of listed species (USFWS)", publisher: S.range_fws.publisher, url: "https://ecos.fws.gov/docs/species/shapefiles/usfws_complete_species_current_range.zip", licence: S.range_fws.license, edition: F.range_fws?.edition ?? null, lastChecked: F.range_fws?.fetched ?? meta.generated, file: null, rebuild, layers: ["species-animals", "species-plants"], features: F.range_fws?.features ?? null, note: "Read from USFWS's national download (2.7 GB, not kept); each listed taxon's range from it is kept under data/species/raw/range_fws/, generalised to about 100 m. Broad 'believed to or known to occur' areas." });
put({ key: "species-cwhr", title: "CWHR range maps (CDFW)", publisher: S.cwhr_ranges.publisher, url: S.cwhr_ranges.url, licence: S.cwhr_ranges.license, edition: null, lastChecked: F.cwhr_lookup?.fetched ?? meta.generated, file: null, rebuild, layers: ["species-animals"], features: meta.animals_by_rung?.["Species range (CDFW)"] ?? null, note: "One dataset per species, each with its own revision date (shown on the species page). Drawn at about 1:1,000,000 and generous by design; species level only." });
put({ key: "species-ecos", title: "ECOS species data: federal entities and counties (USFWS)", publisher: S.ecos.publisher, url: S.ecos.url, licence: S.ecos.license, edition: null, lastChecked: meta.generated, file: null, rebuild, layers: ["species-animals", "species-plants"], features: null });
put({ key: "species-photos", title: "Photos and short summaries (iNaturalist, Wikipedia)", publisher: "iNaturalist contributors; Wikipedia", url: "https://www.inaturalist.org/", licence: "Per photo: Creative Commons or public domain only, credited on each card", edition: null, lastChecked: meta.generated, file: null, rebuild, layers: ["species-animals", "species-plants"], features: (meta.counts.animals_with_photo ?? 0) + (meta.counts.plants_with_photo ?? 0) });
// what was built
for (const d of cat.datasets) if (String(d.key).startsWith("species-")) d.built = Object.fromEntries((d.layers ?? []).map((id) => [id, { tiles: `layers/${id}/data/${id}.pmtiles`, tilesSha256: sha(path.join(root, "layers", id, "data", `${id}.pmtiles`)) }]));
fs.writeFileSync(catFile, JSON.stringify(cat, null, 1) + "\n");
console.log(said.join("\n") + `\ncatalog: ${cat.datasets.filter((d) => String(d.key).startsWith("species-")).length} species sources · ${today}`);
