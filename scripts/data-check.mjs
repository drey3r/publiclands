// Which sources have changed upstream since we last pulled them? Reads data/catalog.json, asks each publisher, and
// reports. It changes nothing: no file, no catalog entry. Rebuild a changed dataset with the command in its entry.
//
//   npm run data:check                 every dataset with a feature service address
//   npm run data:check -- cslc-leases  some, by catalog key
//
// For an ArcGIS feature service it compares the service's last data edit and feature count with what the catalog
// recorded (the "upstream" block written by `npm run layer:new`, else the entry's edition and last-checked dates).
// A count recorded for a box (`upstream.bbox`: the species sources hold only what is inside California's box) is
// compared with the service's count for the same box. A document held as a file with `checkHash` (the two CDFW species
// lists) is fetched and its hash compared. Anything else (a web page, a live tile service) is listed as "cannot be
// checked by script".
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cat = JSON.parse(fs.readFileSync(path.join(root, "data/catalog.json"), "utf8")).datasets;
const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const day = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : null);
async function getJson(u) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 25000);
    const r = await fetch(u, { signal: c.signal, headers: { "User-Agent": "map data check (open source)" } });
    clearTimeout(t);
    if (!r.ok) return { error: `HTTP ${r.status}` };
    const j = await r.json();
    return j.error ? { error: j.error.message ?? "service error" } : j;
  } catch (e) { return { error: e.name === "AbortError" ? "timed out" : e.message }; }
}
const rows = [];
for (const d of cat) {
  if (only.length && !only.includes(d.key)) continue;
  const asks = [[d.url, d.upstream, ""], ...(d.contextSource ? [[d.contextSource.url, d.contextSource.upstream, " (answer shapes)"]] : [])];
  for (const [url, held, tag] of asks) {
    const key = d.key + tag;
    if (d.checkHash && url && d.sha256) {
      try {
        const c = new AbortController();
        const t = setTimeout(() => c.abort(), 60000);
        const r = await fetch(url, { signal: c.signal, headers: { "User-Agent": "map data check (open source)" } });
        clearTimeout(t);
        const h = crypto.createHash("sha256").update(Buffer.from(await r.arrayBuffer())).digest("hex");
        rows.push([key, !r.ok ? "?" : h === d.sha256 ? "same" : "CHANGED", !r.ok ? `could not fetch the document (HTTP ${r.status})` : h === d.sha256 ? `the document is the one held (edition ${d.edition ?? "none"})` : `the document has changed since edition ${d.edition ?? "none"}`, h !== d.sha256 && r.ok ? `rebuild: ${d.rebuild}` : ""]);
      } catch (e) { rows.push([key, "?", `could not fetch the document (${e.name === "AbortError" ? "timed out" : e.message})`, ""]); }
      continue;
    }
    if (!url || !/\/(Feature|Map)Server\/\d+$/.test(url)) { rows.push([key, "—", "cannot be checked by script", d.file ? `held: edition ${d.edition ?? "none"}, checked ${d.lastChecked ?? "never"}` : "live service"]); continue; }
    const meta = await getJson(`${url}?f=json`);
    if (meta.error) { rows.push([key, "?", `could not reach the service (${meta.error})`, ""]); continue; }
    const edit = day(meta.editingInfo?.dataLastEditDate ?? meta.editingInfo?.lastEditDate);
    const box = held?.bbox ? `&geometry=${held.bbox.join(",")}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects` : "";
    const cnt = (await getJson(`${url}/query?where=1%3D1${box}&returnCountOnly=true&f=json`)).count ?? null;
    const heldEdit = held?.lastEdit ?? (d.edition && /^\d{4}-\d{2}-\d{2}$/.test(d.edition) ? d.edition : null);
    const heldCount = held?.count ?? d.features ?? null;
    const why = [];
    if (edit && heldEdit && edit > heldEdit) why.push(`edited ${edit} (held: ${heldEdit})`);
    if (edit && !heldEdit && d.lastChecked && edit > d.lastChecked) why.push(`edited ${edit}, after our last check ${d.lastChecked}`);
    if (cnt != null && heldCount != null && cnt !== heldCount) why.push(`${cnt} features (held: ${heldCount})`);
    const unknown = !edit && (cnt == null || heldCount == null);
    rows.push([key, why.length ? "CHANGED" : unknown ? "?" : "same", why.join("; ") || (unknown ? "the service publishes no edit date and no count was recorded" : `${edit ? `last edit ${edit}` : "no edit date published"}${cnt != null ? `, ${cnt} features` : ""}`), why.length ? `rebuild: ${d.rebuild}` : ""]);
  }
}
const w = Math.max(...rows.map((r) => r[0].length));
for (const r of rows) console.log(`${r[1].padEnd(8)} ${r[0].padEnd(w)}  ${r[2]}${r[3] ? `\n${" ".repeat(w + 11)}${r[3]}` : ""}`);
const n = rows.filter((r) => r[1] === "CHANGED").length;
console.log(`\n${rows.length} sources: ${n} changed upstream, ${rows.filter((r) => r[1] === "same").length} the same, ${rows.filter((r) => r[1] === "?" || r[1] === "—").length} not checkable. Nothing was changed.`);
