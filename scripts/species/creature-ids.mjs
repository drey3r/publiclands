// Which drawing of the creature studio (lib/creatures/studio) stands for each taxon of the map's list. The studio's
// roster was read from the same CDFW list but names its populations differently, so a taxon is matched by id, then
// by scientific name (and, among populations of one species, by the words of the common name).
//   node scripts/species/creature-ids.mjs   ->  lib/creatures/ids.json   (fails if a taxon on the map has no drawing)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { ANIMALS } = await import("../../lib/creatures/studio/animals.js");
const { PLANTS } = await import("../../lib/creatures/studio/plants.js");
const species = JSON.parse(fs.readFileSync(path.join(root, "data/species/species.json"), "utf8"));
const key = (s) => s.toLowerCase().replace(/\(=?[^)]*\)/g, " ").replace(/\b(ssp|subsp|var|pop)\b\.?\s*\d*/g, " ").replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean).join(" ");
const words = (s) => new Set(s.toLowerCase().replace(/[’']s?\b/g, "").split(/[^a-z]+/).filter((w) => w.length > 2 && !["dps", "esu", "the", "and"].includes(w)));
const out = {}, missing = [], how = { id: 0, name: 0, words: 0, species: 0 };
for (const [list, k] of [[ANIMALS, "a"], [PLANTS, "p"]]) {
  const byId = new Map(list.map((x) => [x.id, x]));
  const used = new Set();
  for (const s of species.filter((x) => x.k === k)) {
    let hit = byId.get(s.id), via = "id";
    if (!hit) {
      const same = list.filter((x) => key(x.sci) === key(s.sci));
      const sp = same.length ? same : list.filter((x) => key(x.sci).split(" ").slice(0, 2).join(" ") === key(s.sci).split(" ").slice(0, 2).join(" "));
      via = same.length ? "name" : "species";
      if (sp.length === 1) hit = sp[0];
      else if (sp.length > 1) {
        const w = words(s.n);
        const scored = sp.map((x) => [[...words(x.common)].filter((y) => w.has(y)).length - (used.has(x.id) ? 0.5 : 0), x]).sort((a, b) => b[0] - a[0]);
        hit = scored[0][1];
        via = "words";
      }
    }
    if (!hit) { missing.push(s.id); continue; }
    used.add(hit.id);
    how[via]++;
    if (hit.id !== s.id) out[s.id] = hit.id;
  }
}
if (missing.length) { console.error(`creature-ids: no drawing for ${missing.join(", ")}`); process.exit(1); }
fs.writeFileSync(path.join(root, "lib/creatures/ids.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`creature ids: ${species.length} taxa matched (${JSON.stringify(how)}); ${Object.keys(out).length} under another id in the studio`);
