// Builds layers/registry.gen.ts from the folders under layers/: every folder with a manifest.json that lists this
// build. Run by predev, prebuild and typecheck (npm run registry). Nothing else lists the layers.
//
// The build is MAP_BUILD, else layers/build.json's "build", else "public". A manifest whose "builds" leaves the
// current build out is not imported at all, so its code and data never reach that site's bundle.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkStandards } from "./check-standards.mjs";
import { buildTheme, role, siteConfig } from "./build-theme.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "layers");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const buildFile = path.join(dir, "build.json");
const BUILD = process.env.MAP_BUILD || (fs.existsSync(buildFile) ? readJson(buildFile).build : "public");
const catalogFile = path.join(root, "data/catalog.json");
const catalog = fs.existsSync(catalogFile) ? readJson(catalogFile).datasets : [];

// The look comes first: the theme's CSS, fonts and values are written, and manifests are read through it. A colour in
// a manifest is a role of the theme ("@map.oversight.waterBoards"), never a hex value.
const { theme, name: THEME } = buildTheme();
const site = siteConfig();
// Reserved, not built: a map of one region (docs/skinning.md, "A map of one region (planned)"). Filled in, it changes
// nothing yet, and the build says so plainly rather than let someone think it did.
{
  const r = site.region ?? {};
  const filled = ["name", "bounds", "keepInside", "dataInsideOnly"].filter((k) => r[k] != null && r[k] !== false);
  if (filled.length) console.warn(`\nsite.config.json: "region" (${filled.join(", ")}) is filled in, but a map of one region is NOT ACTIVE YET.\n  Nothing reads it: this build is the whole of California, as before. See docs/skinning.md, "A map of one region (planned)".\n`);
}
const LEGACY_PANEL = { lands: "lands", leases: "leases", agencies: "oversight", designations: "oversight", species: "nature", water: "water", reference: "lands" };
/** Is this layer's module part of the site (site.config.json)? A module switched off leaves the build. */
const inSite = (m) => {
  if (m.fixed || m.group === "base" || m.group === "ambient") return true;
  let mod = m.module ?? LEGACY_PANEL[m.panel] ?? "lands";
  if (mod === "base") mod = "lands";
  if (mod === "lands" && m.section === "leases") mod = "leases";
  return site.modules?.[mod] !== false;
};
const REQUIRED = ["id", "title", "group", "order", "defaultOn", "builds"];
const found = [];
const problems = [];
const TOKEN = /^@([A-Za-z][\w.]*)$/;
/** A manifest with every "@role" string replaced by the theme's value. */
const resolve = (x, where) => {
  if (typeof x === "string") { const t = TOKEN.exec(x); if (!t) { if (/^#[0-9a-f]{3,8}$/i.test(x)) problems.push(`${where}: colour ${x} is written in the manifest; name a role of the theme instead ("@map…")`); return x; } const v = role(theme, t[1]); if (v === undefined) problems.push(`${where}: the theme "${THEME}" has no role "${t[1]}"`); return v ?? x; }
  if (Array.isArray(x)) return x.map((y) => resolve(y, where));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, resolve(v, where)]));
  return x;
};
for (const name of fs.readdirSync(dir).sort()) {
  const mf = path.join(dir, name, "manifest.json");
  if (!fs.existsSync(mf)) continue;
  const m = resolve(readJson(mf), name);
  for (const k of REQUIRED) if (m[k] === undefined) problems.push(`${name}: manifest has no "${k}"`);
  if (m.id !== name) problems.push(`${name}: manifest id "${m.id}" must equal its folder name`);
  if (!Array.isArray(m.builds) || !m.builds.includes(BUILD)) continue;
  if (!inSite(m)) continue;
  const code = ["index.ts", "index.tsx"].some((f) => fs.existsSync(path.join(dir, name, f)));
  if (!code && !m.styleLayers?.length) problems.push(`${name}: no styleLayers and no index.ts`);
  for (const k of m.catalog ?? []) if (!catalog.some((d) => d.key === k)) problems.push(`${name}: catalog key "${k}" is not in data/catalog.json`);
  found.push({ name, m, code });
}
const urlNames = new Map();
for (const { name, m } of found) {
  const u = m.urlParam ? `?${m.urlParam.name}` : `${m.group === "stack" ? "layers" : "ref"}:${m.urlName ?? m.id}`;
  if (urlNames.has(u)) problems.push(`${name}: address name ${u} is already used by ${urlNames.get(u)}`);
  urlNames.set(u, name);
}
const layerIds = new Map();
for (const { name, m } of found) for (const l of m.styleLayers ?? []) {
  if (layerIds.has(l.id)) problems.push(`${name}: style layer id "${l.id}" is already used by ${layerIds.get(l.id)}`);
  layerIds.set(l.id, name);
}
// docs/layer-standards.md: drawing language, labels, budgets, laziness (scripts/check-standards.mjs).
problems.push(...(await checkStandards(found.map((f) => f.m))));
if (problems.length) {
  console.error("layer registry:\n  " + problems.join("\n  "));
  process.exit(1);
}

const v = (i) => `m${i}`;
const slim = (f) => !!f.m.lazy && !f.code && !f.m.inBaseStyle;
const eager = found.filter((f) => f.code && !f.m.lazy);
// Two files: the manifests (light; the page, the panel and the base style read them) and the code (only the map's
// host imports it, so layer code stays in the map's own chunk and lazy layers in theirs).
const manifests = [
  "// GENERATED by scripts/build-registry.mjs from layers/*/manifest.json. Do not edit; not committed.",
  `import type { Build, Manifest, Provenance } from "./types";`,
  // A lazy layer that is only a manifest keeps its drawing (sources and style layers) out of the page's script: the
  // host fetches the whole manifest the first time the layer is switched on (code.gen.ts SPECS).
  ...found.map((f, i) => (slim(f) ? `const ${v(i)} = ${JSON.stringify((({ sources: _s, styleLayers: _l, ...rest }) => rest)(f.m))};` : `import ${v(i)} from "./_gen/${f.name}.json";`)),
  "",
  `export const BUILD: Build = ${JSON.stringify(BUILD)};`,
  `export const MANIFESTS = ([${found.map((f, i) => `{ ...${v(i)}, code: ${f.code} }`).join(", ")}] as unknown) as Manifest[];`,
  `export const PROVENANCE: Record<string, Provenance> = ${JSON.stringify(Object.fromEntries(catalog.map((d) => [d.key, { key: d.key, title: d.title, publisher: d.publisher ?? null, licence: d.licence ?? null, edition: d.edition ?? null, lastChecked: d.lastChecked ?? null, url: d.url ?? null, file: d.file ?? null }])))};`,
  "",
].join("\n");
const code = [
  "// GENERATED by scripts/build-registry.mjs. Do not edit; not committed. Imported only by layers/host.ts.",
  `import type { LayerModule } from "./types";`,
  // Bundled with the map: code of layers that are on by default or always there.
  ...eager.map(({ name }, i) => `import e${i} from "./${name}/index";`),
  "",
  `export const EAGER: Record<string, LayerModule> = { ${eager.map(({ name }, i) => `${JSON.stringify(name)}: e${i}`).join(", ")} };`,
  `export const LAZY: Record<string, () => Promise<{ default: LayerModule }>> = { ${found.filter((f) => f.code && f.m.lazy).map(({ name }) => `${JSON.stringify(name)}: () => import("./${name}/index")`).join(", ")} };`,
  `export const SPECS: Record<string, () => Promise<{ default: unknown }>> = { ${found.filter(slim).map(({ name }) => `${JSON.stringify(name)}: () => import("./_gen/${name}.json")`).join(", ")} };`,
  "",
].join("\n");
const write = (file, text) => { const out = path.join(dir, file); if (!fs.existsSync(out) || fs.readFileSync(out, "utf8") !== text) fs.writeFileSync(out, text); };
// The manifests as the app reads them: theme roles resolved (layers/_gen/, generated, not committed).
fs.rmSync(path.join(dir, "_gen"), { recursive: true, force: true });
fs.mkdirSync(path.join(dir, "_gen"));
for (const f of found) fs.writeFileSync(path.join(dir, "_gen", `${f.name}.json`), JSON.stringify(f.m));
write("registry.gen.ts", manifests);
write("code.gen.ts", code);

// A layer's own files (layers/<id>/data/*) are served at /data/reg/<id>/ ({LAYER} in its manifest).
const reg = path.join(root, "public/data/reg");
fs.rmSync(reg, { recursive: true, force: true });
for (const { name } of found) {
  const src = path.join(dir, name, "data");
  if (fs.existsSync(src)) fs.cpSync(src, path.join(reg, name), { recursive: true });
}

console.log(`theme: ${THEME}`);
console.log(`layer registry (${BUILD}): ${found.map((f) => f.name).join(", ") || "none"}`);
