// The data catalog (data/catalog.json): one entry per dataset the map shows, with who publishes it, where, under what
// terms, which edition we hold, when it was last checked against the source, the file's hash and how to rebuild it.
//
//   node scripts/catalog.mjs            check: every file exists and matches its recorded sha256 (exit 1 if not)
//   node scripts/catalog.mjs --update   rewrite the hashes and sizes from the files on disk (after a rebuild)
//
// "edition" is the publisher's own release or last-edit date; "lastChecked" is the day we pulled or compared it.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "data/catalog.json");
const cat = JSON.parse(fs.readFileSync(file, "utf8"));
const update = process.argv.includes("--update");
const NEED = ["key", "title", "publisher", "url", "licence", "edition", "lastChecked", "rebuild"];
let bad = 0;
const keys = new Set();
for (const d of cat.datasets) {
  for (const k of NEED) if (!(k in d)) { console.error(`${d.key ?? "?"}: no "${k}"`); bad++; }
  if (keys.has(d.key)) { console.error(`${d.key}: listed twice`); bad++; }
  keys.add(d.key);
  if (!d.file) continue; // a live service (tiles, weather): nothing held locally
  const p = path.join(root, d.file);
  if (!fs.existsSync(p)) { console.error(`${d.key}: ${d.file} is missing`); bad++; continue; }
  const buf = fs.readFileSync(p);
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  if (update) { d.sha256 = sha; d.bytes = buf.length; }
  else if (d.sha256 !== sha) { console.error(`${d.key}: ${d.file} does not match its recorded hash (rebuilt? run --update and set edition/lastChecked)`); bad++; }
}
if (update) fs.writeFileSync(file, JSON.stringify(cat, null, 1) + "\n");
console.log(`data catalog: ${cat.datasets.length} datasets${update ? ", hashes rewritten" : bad ? `, ${bad} problem(s)` : ", all files match"}`);
process.exit(bad ? 1 : 0);
