// Context for land units (17,930 CPAD units): which agencies and designations each unit lies in or touches. A unit is
// an area, so its outline is read back from the land tiles (zoom 10, where every unit is drawn) and every vertex is
// tested: "in" when any part of the outline is inside and clear of the line, "at the edge of" when the nearest it
// comes is within the layer's edge band. Needs tippecanoe-decode, so it runs on a developer machine; the result
// (data/context/units.json) is committed and copied into the site by scripts/build-context.mjs.
//
//   npm run context:units        after adding or rebuilding a context layer, or after new land tiles
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { contextLayers, join } from "./lib/context-join.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "data/layers/access.pmtiles");
const Z = process.env.UNITS_Z ?? "10";
// Every build's context layers: a unit's answer is the same on every site, so the file holds them all and a build
// reads the layers it has.
// Agencies and designations only: a land card lists who oversees the unit, not every species range that covers it.
const layers = contextLayers(root, process.env.MAP_BUILD ?? "public").filter((l) => l.group !== "species");
const dec = spawn("tippecanoe-decode", ["-c", "-Z", Z, "-z", Z, src], { stdio: ["ignore", "pipe", "inherit"] });
const units = new Map();
const walk = (c, out) => { if (typeof c[0] === "number") out.push(c); else for (const x of c) walk(x, out); };
for await (const line of readline.createInterface({ input: dec.stdout })) {
  const t = line.trim().replace(/,$/, "");
  if (!t.startsWith('{ "type": "Feature"')) continue;
  const f = JSON.parse(t);
  const id = String(f.properties?.id ?? f.properties?.unitId ?? "");
  if (!id) continue;
  let pts = units.get(id);
  if (!pts) units.set(id, (pts = []));
  walk(f.geometry.coordinates, pts);
}
const J = join(layers, [...units], 0);
fs.mkdirSync(path.join(root, "data/context"), { recursive: true });
fs.writeFileSync(path.join(root, "data/context/units.json"), JSON.stringify({ ...J.file, zoom: Number(Z) }));
console.log(`context for land units: ${J.stats.withContext} of ${J.stats.sites} units, ${J.stats.combos} combinations, ${J.stats.edges} at an edge -> data/context/units.json (${Math.round(fs.statSync(path.join(root, "data/context/units.json")).size / 1024)} kB)`);
