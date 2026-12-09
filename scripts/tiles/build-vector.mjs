// Builds vector layers as PMTiles with tippecanoe, one versioned file per dataset:
//
//   npm run tiles                 every tileset in scripts/tiles/tilesets.json
//   npm run tiles -- cslc-school  one (by catalog key)
//
// Output: data/tiles/<key>.v<edition>.pmtiles and data/tiles/index.json (file, bytes, sha256, feature count in, built).
// The version in the name is the dataset's edition in data/catalog.json (its last-checked date when the publisher
// gives no edition), so a new edition is a new file and old ones can be cached forever.
// Public land (CPAD) is built by `npm run fetch:layers` from the live service; it is listed here for its version only.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const J = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const { tilesets } = J("scripts/tiles/tilesets.json");
const catalog = J("data/catalog.json").datasets;
const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const outDir = path.join(root, "data/tiles");
fs.mkdirSync(outDir, { recursive: true });
const indexFile = path.join(outDir, "index.json");
const index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, "utf8")) : {};
if (spawnSync("tippecanoe", ["--version"]).error) {
  console.error("tippecanoe is not installed (brew install tippecanoe)");
  process.exit(1);
}
const version = (d) => String(d.edition && /\d/.test(d.edition) && !/live/.test(d.edition) ? d.edition : d.lastChecked ?? "0").replace(/[^0-9A-Za-z.-]+/g, "-").toLowerCase();
let failed = 0;
for (const t of tilesets) {
  if (only.length && !only.includes(t.key)) continue;
  const d = catalog.find((x) => x.key === t.key);
  if (!d) { console.error(`${t.key}: not in data/catalog.json`); failed++; continue; }
  const src = path.join(root, t.source);
  if (!fs.existsSync(src)) { console.error(`${t.key}: ${t.source} is missing`); failed++; continue; }
  const file = `${t.key}.v${version(d)}.pmtiles`;
  const out = path.join(outDir, file);
  const r = spawnSync("tippecanoe", ["-o", out, "--force", "-l", t.layer, "--quiet", ...t.args, src], { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) { console.error(`${t.key}: tippecanoe failed`); failed++; continue; }
  const buf = fs.readFileSync(out);
  const features = JSON.parse(fs.readFileSync(src, "utf8")).features.length;
  index[t.key] = { file, layer: t.layer, bytes: buf.length, sha256: crypto.createHash("sha256").update(buf).digest("hex"), featuresIn: features, source: t.source, built: new Date().toISOString().slice(0, 10) };
  console.log(`${t.key}: ${features} features -> data/tiles/${file} (${Math.round(buf.length / 1024)} kB)`);
}
fs.writeFileSync(indexFile, JSON.stringify(index, null, 1) + "\n");
process.exit(failed ? 1 : 0);
