// npm run theme:check
// Fails if: a colour or font is hard-coded outside themes/ (beyond what themes/baseline.json records as not yet
// moved); a role the code or a layer manifest uses is missing from a theme; or text falls below normal reading
// contrast (4.5 to 1) on its background, in any theme.
//   --update          rewrite themes/baseline.json to today's counts (only ever to make them smaller)
//   --update --extra  on a branch with files of its own: record those in themes/baseline.extra.json instead
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadTheme, role, themeNames } from "./build-theme.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => path.relative(root, p);
const problems = [];

// ---- 1. colours and fonts written outside themes/
const SKIP = [/\.gen\./, /^layers\/_gen\//, /^lib\/creatures\/studio\//, /\/data\//, /^app\/favicon/];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = ["app", "components", "lib", "layers"].flatMap((d) => walk(path.join(root, d))).filter((f) => /\.(tsx?|css|json|mjs)$/.test(f) && !SKIP.some((r) => r.test(rel(f))));
const COLOUR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])|rgba?\(\s*\d/g;
const counts = {};
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  const n = (text.match(COLOUR) ?? []).length;
  if (n) counts[rel(f)] = n;
  if (/from "next\/font/.test(text)) problems.push(`${rel(f)}: loads a font itself; fonts come from the theme's fonts.json`);
  if (/font-family:(?!\s*(var\(|inherit))/.test(text) && f.endsWith(".css")) problems.push(`${rel(f)}: a font family is written in CSS; use var(--font-sans) or var(--font-serif)`);
}
const baseFile = path.join(root, "themes/baseline.json");
// A site built from another branch has files of its own: their counts are kept beside the shared list, in
// themes/baseline.extra.json (written by --update on that branch; absent here).
const extraFile = path.join(root, "themes/baseline.extra.json");
const shared = fs.existsSync(baseFile) ? JSON.parse(fs.readFileSync(baseFile, "utf8")).files : {};
const hasExtra = fs.existsSync(extraFile);
const base = { ...shared, ...(hasExtra ? JSON.parse(fs.readFileSync(extraFile, "utf8")).files : {}) };
const total = Object.values(counts).reduce((a, b) => a + b, 0);
if (process.argv.includes("--update")) {
  if (process.argv.includes("--extra")) {
    const own = Object.fromEntries(Object.entries(counts).filter(([f, n]) => !(f in shared) || n > shared[f]).sort());
    fs.writeFileSync(extraFile, JSON.stringify({ about: "This branch's own files (and any it has changed) with colours still written in code. See themes/baseline.json.", files: own }, null, 1) + "\n");
    console.log(`theme:check: ${Object.keys(own).length} files of this branch recorded in themes/baseline.extra.json`);
  } else {
    fs.writeFileSync(baseFile, JSON.stringify({ about: "Colours still written in code rather than in a theme, by file: the count theme:check holds each file to. It may only go down. The creature studio's drawings (lib/creatures/studio) are art, not theme, and are not counted.", total, files: Object.fromEntries(Object.entries(counts).sort()) }, null, 1) + "\n");
    console.log(`theme:check: baseline rewritten (${total} colours in ${Object.keys(counts).length} files still outside themes/)`);
  }
}
else for (const [f, n] of Object.entries(counts)) {
  if (!(f in base)) problems.push(`${f}: ${n} colour${n > 1 ? "s" : ""} written in code; name a role of the theme instead (THEME.… or a CSS variable)`);
  else if (n > base[f]) problems.push(`${f}: ${n} colours written in code, ${n - base[f]} more than before; name a role of the theme instead`);
}

// ---- 2. every role in use exists in every theme
const used = new Set();
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  for (const m of text.matchAll(/\bTHEME\.((?:[A-Za-z]\w*\.)*[A-Za-z]\w*)/g)) used.add(m[1]);
  if (f.endsWith("manifest.json")) for (const m of text.matchAll(/"@([A-Za-z][\w.]*)"/g)) used.add(m[1]);
}
// ---- 3. reading contrast
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const PAIRS = [["color.ink", "color.paper"], ["color.ink", "color.surface"], ["color.ink", "color.sunken"], ["color.inkSoft", "color.paper"], ["color.inkSoft", "color.surface"], ["color.muted", "color.paper"], ["color.muted", "color.surface"], ["color.onPrimary", "color.primary"], ["map.label.ink", "map.background"]];
for (const name of themeNames()) {
  let t;
  try { t = loadTheme(name).theme; } catch (e) { problems.push(String(e.message)); continue; }
  for (const u of used) if (role(t, u) === undefined) problems.push(`theme "${name}": no role "${u}" (used in code or a layer manifest)`);
  for (const [fg, bg] of PAIRS) {
    const a = role(t, fg), b = role(t, bg);
    if (!a || !b) continue;
    const r = ratio(a, b);
    if (r < 4.5) problems.push(`theme "${name}": ${fg} (${a}) on ${bg} (${b}) is ${r.toFixed(2)} to 1; normal reading needs 4.5`);
  }
}

if (problems.length) { console.error("theme:check\n  " + problems.join("\n  ")); process.exit(1); }
console.log(`theme:check: ${themeNames().length} themes (${themeNames().join(", ")}) have every role in use (${used.size}) and readable text; ${total} colours are still written in code (themes/baseline.json), none new`);
