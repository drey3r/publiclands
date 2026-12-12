// Context ("what applies here") as the page reads it: the per-site files written at build time
// (scripts/build-context.mjs) turned into lines to show. No browser or server code here; both sides import it.
import { contextGroupOf, layerById } from "@/layers/registry";
import { CONTEXT_GROUPS, type ContextGroup, type ContextItem } from "@/layers/types";

/** public/data/context/<kind>.json */
export type SiteFile = { built?: string; layers: string[]; feats: [number, string, string | null, string?][]; combos: number[][]; sites: Record<string, number> };

/** One line from a layer's manifest and a feature's own name, website (or page) and, for a species, its own line of text. */
export function toItem(layerId: string, name: string, url: string | null | undefined, rel: "in" | "edge", text?: string): ContextItem | null {
  const l = layerById(layerId);
  if (!l?.context) return null; // a layer this build does not have
  return { layer: l.id, layerTitle: l.title, group: contextGroupOf(l), name, role: text ?? l.agency?.role, url: url || (l.agency?.url && !l.agency.url.includes("{") ? l.agency.url : null), rel, boundary: l.agency?.boundary };
}

/** A site's context from its file, in the file's layer order. */
export function resolveSite(file: SiteFile | null, key: string): ContextItem[] {
  const ci = file?.sites[key];
  if (file == null || ci == null) return [];
  const out: ContextItem[] = [];
  for (const r of file.combos[ci] ?? []) {
    const f = file.feats[r < 0 ? -r - 1 : r];
    const it = f && toItem(file.layers[f[0]], f[1], f[2], r < 0 ? "edge" : "in", f[3]);
    if (it) out.push(it);
  }
  return out;
}

/** Lines by group, in the order they are always shown: Agencies, Designations, Species. Empty groups are left out. */
export function grouped(items: ContextItem[]): { group: ContextGroup; items: ContextItem[] }[] {
  return CONTEXT_GROUPS.map((group) => ({ group, items: items.filter((i) => i.group === group) })).filter((g) => g.items.length);
}

/** "Inyo County · Lahontan Regional Water Quality Control Board (at the edge)" */
export const oneLine = (items: ContextItem[]) => items.map((i) => `${i.name}${i.rel === "edge" ? " (at the edge)" : ""}`).join(" · ");
