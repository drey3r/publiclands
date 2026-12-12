// Context, joined at build time: for every lease (and any other list of sites a build adds), which agencies and
// designations contain or touch it. Runs after sync-data. Pure JavaScript: it runs on the host's build machine too.
//
//   public/data/context/leases.json     read by the map (lazily) and, as data/generated/context-leases.json, by lease pages
//   public/data/context/<kind>.json     other lists of sites, where scripts/context-extra.mjs names them
//   public/data/context/units.json      land units: copied from data/context/units.json, which `npm run context:units`
//                                       builds on a developer machine (it reads the land tiles with tippecanoe-decode)
//
// A lease is one approximate point (or a few), so it is "at the edge of" anything within 250 m, or within the
// layer's own edge band if that is wider.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { contextLayers, join } from "./lib/context-join.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const buildFile = path.join(root, "layers/build.json");
const BUILD = process.env.MAP_BUILD || (fs.existsSync(buildFile) ? JSON.parse(fs.readFileSync(buildFile, "utf8")).build : "public");
const out = path.join(root, "public/data/context");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync(path.join(root, "data/generated"), { recursive: true });
const layers = contextLayers(root, BUILD);
const POINT_EDGE = 250;
const said = [];

const leases = readJson("public/data/leases.min.json").leases.filter((l) => l.pts?.length).map((l) => [l.p, l.pts]);
const L = join(layers, leases, POINT_EDGE);
fs.writeFileSync(path.join(out, "leases.json"), JSON.stringify(L.file));
fs.writeFileSync(path.join(root, "data/generated/context-leases.json"), JSON.stringify(L.file));
said.push(`${L.stats.withContext} of ${L.stats.sites} leases (${L.stats.edges} at an edge)`);

// Other lists of sites a build has: scripts/context-extra.mjs, if present, exports a function returning
// [{ kind, sites: [[key, [[lng, lat], …]], …] }]; each is joined the same way and written beside the leases.
const extraFile = path.join(root, "scripts/context-extra.mjs");
if (fs.existsSync(extraFile)) {
  for (const { kind, sites } of await (await import(pathToFileURL(extraFile).href)).default(root)) {
    const T = join(layers, sites, POINT_EDGE);
    fs.writeFileSync(path.join(out, `${kind}.json`), JSON.stringify(T.file));
    fs.writeFileSync(path.join(root, `data/generated/context-${kind}.json`), JSON.stringify(T.file));
    said.push(`${T.stats.withContext} of ${T.stats.sites} ${kind}`);
  }
}

// Land units: the committed file, if it was built from the context shapes this build has.
const unitsFile = path.join(root, "data/context/units.json");
if (fs.existsSync(unitsFile)) {
  const u = JSON.parse(fs.readFileSync(unitsFile, "utf8"));
  const stale = layers.filter((l) => l.group !== "species" && u.from?.[l.id] !== l.sha).map((l) => l.id);
  const extra = (u.layers ?? []).filter((id) => !layers.some((l) => l.id === id));
  if (stale.length || extra.length) console.warn(`context: data/context/units.json was built from other shapes (${[...stale, ...extra].join(", ")}): run \`npm run context:units\`. Land units answer from the older file until then.`);
  fs.copyFileSync(unitsFile, path.join(out, "units.json"));
  said.push(`${Object.keys(u.sites).length} land units${stale.length ? " (stale)" : ""}`);
} else said.push("no land-unit file (npm run context:units)");

console.log(`context (${layers.length} layers: ${layers.map((l) => l.id).join(", ") || "none"}): ${said.join(", ")}`);
