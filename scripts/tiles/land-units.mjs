// One row per public-land unit (CPAD), read back out of the tiles the map draws: id, name, manager, owner level,
// access, acres, extent, link. The search box finds units statewide from this (the map itself only knows the units in
// the tiles on screen). Rebuild after the tiles change:
//
//   node scripts/tiles/land-units.mjs        -> data/layers/access-units.json   (needs tippecanoe-decode)
//
// Checked on write: the unit count equals the count recorded for the tileset in data/layers/index.json.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const src = path.join(root, "data/layers/access.pmtiles");
const Z = process.env.UNITS_Z ?? "10"; // every unit is in the tiles from zoom 10
const dec = spawn("tippecanoe-decode", ["-c", "-Z", Z, "-z", Z, src], { stdio: ["ignore", "pipe", "inherit"] });
const units = new Map();
const walk = (c, b) => { if (typeof c[0] === "number") { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; } else for (const x of c) walk(x, b); };
for await (const line of readline.createInterface({ input: dec.stdout })) {
  const t = line.trim().replace(/,$/, "");
  if (!t.startsWith('{ "type": "Feature"')) continue;
  const f = JSON.parse(t);
  const p = f.properties ?? {};
  const id = String(p.id ?? p.unitId ?? "");
  if (!id) continue;
  let u = units.get(id);
  if (!u) units.set(id, (u = { id, name: p.name ?? "Public land", manager: p.managingAgency ?? null, level: p.agencyLevel ?? null, access: p.access ?? null, acres: typeof p.acres === "number" ? p.acres : null, url: p.url ?? null, b: [180, 90, -180, -90] }));
  walk(f.geometry.coordinates, u.b);
}
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const rows = [...units.values()].sort((a, b) => (b.acres ?? 0) - (a.acres ?? 0)).map((u) => [u.id, u.name, u.manager, u.level, u.access, u.acres, ...u.b.map(r5), u.url]);
const index = JSON.parse(fs.readFileSync(path.join(root, "data/layers/index.json"), "utf8"));
const want = index.layers.find((l) => l.name === "access")?.count;
if (want && rows.length !== want) {
  console.error(`land units: ${rows.length} read from the tiles at zoom ${Z}, but the tileset records ${want}`);
  process.exit(1);
}
fs.writeFileSync(path.join(root, "data/layers/access-units.json"), JSON.stringify({ columns: ["id", "name", "manager", "level", "access", "acres", "west", "south", "east", "north", "url"], from: "data/layers/access.pmtiles", zoom: Number(Z), units: rows }));
console.log(`land units: ${rows.length} (matches the tileset's count) -> data/layers/access-units.json`);
