// The delisted entries of CDFW's lists: on the State's lists (and so in the creature studio's roster and the species
// browser) but with no current listing, so the species pipeline leaves them out of data/species/species.json.
// This writes data/species/delisted.json: the same record shape, marked delisted, with no area. scripts/sync-data.mjs
// adds them to the list the map reads, so the Nature tab and the browser count the same species.
//   node scripts/species/delisted.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const load = async (f, k) => (await import(pathToFileURL(path.join(root, "lib/creatures/studio", f)).href))[k];
const ids = JSON.parse(fs.readFileSync(path.join(root, "lib/creatures/ids.json"), "utf8"));
const list = JSON.parse(fs.readFileSync(path.join(root, "data/species/species.json"), "utf8"));
const have = new Set(list.map((s) => `${s.k}:${ids[s.id] ?? s.id}`));
const out = [];
for (const [recs, k] of [[await load("animals.js", "ANIMALS"), "a"], [await load("plants.js", "PLANTS"), "p"]]) {
  for (const r of recs) {
    if (have.has(`${k}:${r.id}`)) continue;
    out.push({ id: r.id, n: r.common, sci: r.sci, k, g: k === "p" ? "Plants" : r.category, ...(r.state ? { st: r.state } : {}), ...(r.federal ? { fed: r.federal } : {}), delisted: 1 });
  }
}
out.sort((a, b) => a.n.localeCompare(b.n));
fs.writeFileSync(path.join(root, "data/species/delisted.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`delisted: ${out.length} entries (${out.filter((s) => s.k === "a").length} animals, ${out.filter((s) => s.k === "p").length} plants); the list is ${list.length} + ${out.length} = ${list.length + out.length}`);
