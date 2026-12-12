// Shared by scripts/build-context.mjs and scripts/context-units.mjs: read the context layers of this build, and join
// sites (points or outlines) against them into one small file per kind of site.
//
// File shape (public/data/context/<kind>.json):
//   layers  ["agency-counties", …]                     context layer ids
//   feats   [[layerIndex, "Inyo County", url|null, text?], …]  every agency, designation or species any site met (a species carries its own line)
//   combos  [[3, -12], …]                              a set of feats; -(n+1) means "at the edge of" feat n
//   sites   { "<site key>": comboIndex }                most sites share a combination with many others
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { cellFor, makeIndex, relateMany, sameName } from "../../lib/context-geom.mjs";

export function contextLayers(root, build) {
  const dir = path.join(root, "layers");
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const mf = path.join(dir, name, "manifest.json");
    if (!fs.existsSync(mf)) continue;
    const m = JSON.parse(fs.readFileSync(mf, "utf8"));
    if (!m.context || !m.builds?.includes(build)) continue;
    const file = path.join(dir, name, "data", m.context.file);
    const buf = fs.readFileSync(file);
    out.push({ id: m.id, order: m.order, group: m.context.group, edge: m.context.edge, sha: crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16), index: makeIndex(JSON.parse(buf.toString("utf8")).features, cellFor(Math.max(m.context.edge, 250))) });
  }
  return out.sort((a, b) => a.order - b.order);
}

/** `sites`: [key, [[lng, lat], …]][]. `minEdge`: the least "at the edge of" distance for this kind of site, in metres. */
export function join(layers, sites, minEdge = 0) {
  const feats = [], featKey = new Map(), combos = [], comboKey = new Map(), out = {};
  let edges = 0, any = 0;
  for (const [key, pts] of sites) {
    const refs = [];
    layers.forEach((L, li) => {
      for (const r of sameName(relateMany(L.index, pts, Math.max(L.edge, minEdge)))) {
        const fk = `${li}:${r.props.a ?? r.props.n ?? r.i}`;
        let fi = featKey.get(fk);
        if (fi === undefined) { fi = feats.length; featKey.set(fk, fi); feats.push(r.props.s ? [li, r.props.a ?? r.props.n ?? L.id, r.props.u ?? null, r.props.s] : [li, r.props.a ?? r.props.n ?? L.id, r.props.u ?? null]); }
        refs.push(r.rel === "edge" ? -(fi + 1) : fi);
        if (r.rel === "edge") edges++;
      }
    });
    if (!refs.length) continue;
    any++;
    const ck = refs.join(",");
    let ci = comboKey.get(ck);
    if (ci === undefined) { ci = combos.length; comboKey.set(ck, ci); combos.push(refs); }
    out[key] = ci;
  }
  return { file: { built: new Date().toISOString().slice(0, 10), layers: layers.map((l) => l.id), from: Object.fromEntries(layers.map((l) => [l.id, l.sha])), feats, combos, sites: out }, stats: { sites: sites.length, withContext: any, edges, combos: combos.length } };
}
