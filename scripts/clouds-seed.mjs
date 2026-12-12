// A copy of the cloud grid taken at build time, so /api/clouds can answer at once even on its very first request after
// a deploy (before its own saved copy exists). Read from the live public map's feed; best effort: on any failure the
// seed from the last build is kept, or none is written (the route then answers "refreshing" until its first refresh).
//   node scripts/clouds-seed.mjs        (part of prebuild)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "data/generated/clouds-seed.json");
const from = process.env.CLOUDS_SEED_URL ?? "https://publiclands-map.vercel.app/api/clouds";
if (process.env.CLOUDS_SEED === "0") process.exit(0);
try {
  const r = await fetch(from, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const g = await r.json();
  if (!g?.nx || !Array.isArray(g.low) || g.low.length !== g.nx * g.ny) throw new Error("not a cloud grid");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ ...g, stale: undefined, fetched: g.fetched ?? Date.now() }));
  console.log(`clouds seed: grid of ${g.time} saved`);
} catch (e) {
  console.log(`clouds seed: not refreshed (${e.message})${fs.existsSync(out) ? "; the last one is kept" : "; none held"}`);
}
