// The registry test for docs/layer-standards.md: the rules a layer must keep so that fifty layers stay readable and
// fast. Run by `npm run registry` (so by dev, build, typecheck and CI) and on its own as `npm run check:standards`.
// Draw time (a layer's ceiling on milliseconds added to a frame, and the whole-map bars) needs a browser: that part
// is `npm run check:perf`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

/** Colours spoken for: public land is green, lease marks gold, and red is kept for flagged sites. A boundary or hatch may not use them. */
const RESERVED = [
  { name: "green (public land)", from: 70, to: 170, minSat: 0.25 },
  { name: "gold (lease marks)", from: 28, to: 58, minSat: 0.4 },
  { name: "red (kept for flagged sites)", from: 345, to: 20, minSat: 0.4 },
];
/** The most a boundary's own area may be tinted. */
export const MAX_TINT = 0.08;
/** The most a Nature highlight (critical habitat) may be filled. */
export const MAX_HIGHLIGHT = 0.12;
/** The simplified shapes a tap reads: one file per context layer, at most this many bytes. */
export const MAX_CONTEXT_BYTES = 600000;

function hsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex));
  if (!m) return null;
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = (max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return { h: (h + 360) % 360, s, l };
}
export function reservedHue(hex) {
  const c = hsl(hex);
  if (!c) return null;
  for (const r of RESERVED) {
    const inHue = r.from <= r.to ? c.h >= r.from && c.h <= r.to : c.h >= r.from || c.h <= r.to;
    if (inHue && c.s >= r.minSat) return r.name;
  }
  return null;
}

/** The largest tile in a PMTiles file, in bytes as stored (read from its directories; no tool needed). */
async function largestTile(file) {
  const { PMTiles } = await import("pmtiles");
  const fd = fs.openSync(file, "r");
  const source = {
    getKey: () => file,
    getBytes: async (offset, length) => { const b = Buffer.alloc(length); const n = fs.readSync(fd, b, 0, length, offset); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + n) }; },
  };
  try {
    const p = new PMTiles(source);
    const h = await p.getHeader();
    let max = 0, tiles = 0;
    const walk = async (offset, length) => {
      for (const e of await p.cache.getDirectory(source, offset, length, h)) {
        if (e.runLength === 0) await walk(h.leafDirectoryOffset + e.offset, e.length);
        else { tiles++; if (e.length > max) max = e.length; }
      }
    };
    await walk(h.rootDirectoryOffset, h.rootDirectoryLength);
    return { max, tiles, minZoom: h.minZoom, maxZoom: h.maxZoom };
  } finally { fs.closeSync(fd); }
}

/** Every problem found in these manifests (objects as read from layers/<id>/manifest.json). */
export async function checkStandards(manifests) {
  const problems = [];
  const bad = (m, text) => problems.push(`${m.id}: ${text}`);
  const styles = new Map();
  for (const m of manifests) {
    const special = m.kind && m.kind !== "plain";
    const layers = m.styleLayers ?? [];
    if (special) {
      if (m.defaultOn) bad(m, "a new layer is off by default");
      if (!m.lazy) bad(m, `a ${m.kind} must be "lazy": it costs nothing until it is switched on`);
      if (!Array.isArray(m.zoom) || m.zoom.length !== 2) bad(m, `needs "zoom": [from, to]`);
      if (!m.context?.file || !(m.context.edge >= 50)) bad(m, `needs "context": { group, file, edge >= 50 }`);
      if (!m.budget) bad(m, `needs "budget": { tileBytes, bytes, drawMs }`);
      for (const l of layers) if (l.minzoom == null) bad(m, `style layer ${l.id} has no minzoom`);
    }
    if (m.kind === "jurisdiction") {
      const a = m.agency ?? {};
      for (const k of ["name", "role", "url", "boundary"]) if (!a[k]) bad(m, `agency has no "${k}"`);
      if (a.role && (a.role.length > 220 || /\n/.test(a.role))) bad(m, "agency.role is one plain line (220 characters at most)");
      if (a.url && !/^https?:\/\//.test(a.url) && !/\{/.test(a.url)) bad(m, "agency.url must be a web address");
      if (!layers.some((l) => l.type === "line")) bad(m, "an agency boundary is drawn as a line");
      for (const l of layers.filter((x) => x.type === "fill")) {
        const o = l.paint?.["fill-opacity"];
        if (typeof o !== "number" || o > MAX_TINT) bad(m, `fill ${l.id}: a boundary has a faint tint at most (fill-opacity <= ${MAX_TINT})`);
      }
    }
    // Nature (the Animals, Plants and Critical habitat layers) is quiet by rule: one colour for all of it, no wash,
    // nothing drawn for a species until it is picked, and critical habitat as a soft highlight rather than a hatch.
    const nature = m.module === "nature";
    if (m.kind === "designation" && !nature) {
      for (const l of layers.filter((x) => x.type === "fill")) if (!l.paint?.["fill-pattern"]) bad(m, `fill ${l.id}: a designation is a light hatch (fill-pattern "hatch:${m.id}"), never a solid fill`);
      if (!m.hatch?.color) bad(m, `needs "hatch": { color }`);
    }
    if (nature) {
      const maxOf = (v) => (typeof v === "number" ? v : Array.isArray(v) ? Math.max(0, ...v.flat(9).filter((x) => typeof x === "number" && x <= 1)) : 1);
      for (const l of layers.filter((x) => x.type === "fill" && !/-sel-/.test(x.id))) if (maxOf(l.paint?.["fill-opacity"]) > MAX_HIGHLIGHT) bad(m, `fill ${l.id}: Nature is a soft highlight (fill-opacity <= ${MAX_HIGHLIGHT})`);
      for (const l of layers) for (const k of ["fill-color", "line-color", "text-color"]) { const c = hsl(l.paint?.[k]); if (c && c.s > 0.2 && c.h >= 250 && c.h <= 345) bad(m, `${l.id}: no purple or pink in Nature (${l.paint[k]})`); }
      if (m.kind === "species" && layers.some((l) => !/-sel-(fill|line)$/.test(l.id))) bad(m, "a species layer draws only a picked species' area (style layers <id>-sel-fill and <id>-sel-line)");
    }
    if (special) {
      for (const l of layers.filter((x) => x.type === "line" && !nature)) {
        const color = l.paint?.["line-color"], dash = l.paint?.["line-dasharray"];
        const key = `${String(color).toLowerCase()}|${Array.isArray(dash) ? dash.join(",") : "solid"}`;
        if (styles.has(key)) bad(m, `line style ${key} is already taken by ${styles.get(key)}`);
        styles.set(key, m.id);
        const r = reservedHue(color);
        if (r) bad(m, `line colour ${color} is in a reserved range: ${r}`);
      }
      if (m.hatch?.color && reservedHue(m.hatch.color)) bad(m, `hatch colour ${m.hatch.color} is in a reserved range: ${reservedHue(m.hatch.color)}`);
      // Names: placed along the boundary by lib/boundary-names.ts (at least one per boundary on screen), drawn through
      // one symbol layer in the "labels" band, under place names and lease marks.
      const symbols = layers.filter((x) => x.type === "symbol");
      for (const l of symbols) {
        if ((l.slot ?? m.slot) !== "labels") bad(m, `label ${l.id}: goes in the "labels" band, under place names and lease marks`);
        if (!m.names || m.names.layer !== l.id || m.names.source !== l.source) bad(m, `label ${l.id}: a boundary's names are placed from the manifest's "names" block ({ lines, source, layer, from })`);
        if (l.layout?.["symbol-placement"] && l.layout["symbol-placement"] !== "point") bad(m, `label ${l.id}: names are placed as points turned along the line ("text-rotate"), not by "symbol-placement": "line" (it drops names)`);
      }
      if (layers.some((x) => x.type === "line") && !symbols.length && m.kind !== "species") bad(m, "a boundary shows its name along its line (a symbol layer and a \"names\" block)");
      if (m.names) {
        if (!(m.names.from >= 5)) bad(m, `names start at zoom 5 or later ("names.from")`);
        if (!fs.existsSync(path.join(root, "layers", m.id, "data", String(m.names.lines).replace("{LAYER}/", "")))) bad(m, `names file ${m.names.lines} is missing from its data/ folder`);
      }
      // Better as you zoom in: lines grow finer and names larger with zoom, never one fixed value.
      for (const l of layers.filter((x) => x.type === "line")) if (!Array.isArray(l.paint?.["line-width"])) bad(m, `line ${l.id}: "line-width" must change with zoom (every layer shows more the closer you get)`);
      for (const l of symbols) if (!Array.isArray(l.layout?.["text-size"])) bad(m, `label ${l.id}: "text-size" must change with zoom`);
    }
    if (m.budget) {
      const dir = path.join(root, "layers", m.id, "data");
      let total = 0;
      for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
        const p = path.join(dir, f), bytes = fs.statSync(p).size;
        total += bytes;
        if (f.endsWith(".pmtiles")) {
          const t = await largestTile(p);
          if (t.max > m.budget.tileBytes) bad(m, `largest tile in ${f} is ${t.max} bytes (budget ${m.budget.tileBytes})`);
        }
        if (m.context?.file === f && bytes > (m.budget.contextBytes ?? MAX_CONTEXT_BYTES)) bad(m, `${f} is ${bytes} bytes (context shapes: ${m.budget.contextBytes ?? MAX_CONTEXT_BYTES} at most; raise "tolerance" in source.json)`);
      }
      if (total > m.budget.bytes) bad(m, `data/ is ${total} bytes (budget ${m.budget.bytes})`);
      if (m.context?.file && !fs.existsSync(path.join(dir, m.context.file))) bad(m, `context file ${m.context.file} is missing from its data/ folder`);
      if (!(m.budget.drawMs > 0 && m.budget.drawMs <= 4)) bad(m, "budget.drawMs: a ceiling of at most 4 ms added to a frame");
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.join(root, "layers");
  const manifests = fs.readdirSync(dir).map((n) => path.join(dir, n, "manifest.json")).filter((p) => fs.existsSync(p)).map(readJson);
  const problems = await checkStandards(manifests);
  if (problems.length) { console.error("layer standards:\n  " + problems.join("\n  ")); process.exit(1); }
  console.log(`layer standards: ${manifests.length} layers keep docs/layer-standards.md`);
}
