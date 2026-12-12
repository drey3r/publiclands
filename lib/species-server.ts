import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Species } from "./species";

type Meta = { generated: string; editions: Record<string, { edition: string; rows: number; listed: number }>; counts: Record<string, number>; animals_by_rung: Record<string, number>; plants_by_rung: Record<string, number>; sources: Record<string, { name: string; publisher: string; url: string; licence?: string }>; fetched: Record<string, { fetched?: string; edition?: string }> };
let cache: { list: Species[]; by: Map<string, Species>; meta: Meta } | null = null;
/** The species list and its sources, read once from data/species/ (built by scripts/species/). */
export function speciesData() {
  if (cache) return cache;
  const dir = path.join(process.cwd(), "data/species");
  const list: Species[] = fs.existsSync(path.join(dir, "species.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "species.json"), "utf8")) : [];
  const meta: Meta = fs.existsSync(path.join(dir, "meta.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8")) : { generated: "", editions: {}, counts: {}, animals_by_rung: {}, plants_by_rung: {}, sources: {}, fetched: {} };
  return (cache = { list, by: new Map(list.map((s) => [s.id, s])), meta });
}
