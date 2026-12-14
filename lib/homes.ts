import "server-only";
import { MANIFESTS } from "@/layers/registry.gen";
import fs from "node:fs";
import path from "node:path";
import type { Manifest } from "@/layers/types";
import { placesData, type Place } from "./places-server";
import { speciesData } from "./species-server";
import { roster } from "./species-roster";

export type Home = { key: string; title: string; path: string; blurb: string; count: number; unit: string; layer?: string; publisher?: string | null; edition?: string | null; lastChecked?: string | null; facts: string[] };

let manifests: Manifest[] | null = null;
function layerManifests(): Manifest[] {
  if (manifests) return manifests;
  const dir = path.join(process.cwd(), "layers");
  manifests = fs.readdirSync(dir).map((n) => path.join(dir, n, "manifest.json")).filter((p) => fs.existsSync(p)).map((p) => JSON.parse(fs.readFileSync(p, "utf8")) as Manifest).sort((a, b) => a.order - b.order);
  return manifests;
}
const catalog = (): { key: string; publisher?: string; edition?: string | null; lastChecked?: string | null }[] => JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/catalog.json"), "utf8")).datasets;

/** The places of a layer's home, in name order. */
export const placesOfLayer = (layer: string): Place[] => placesData().places.filter((p) => p.layer === layer).sort((a, b) => a.name.localeCompare(b.name));

/**
 * Every collection with a home page, for the hub: Species, then each layer whose manifest has a `home` block (from
 * the registry, not a hand-written list), then State leases (whose home is the map's own lease list). A build may add
 * tiles of its own (lib/explore-extra.ts).
 */
export function homes(): Home[] {
  const cat = catalog();
  const sp = speciesData();
  // (No Nature tile on a site built without the Nature module: site.config.json.)
  const out: Home[] = !MANIFESTS.some((m) => m.id === "species-animals" || m.id === "species-plants") ? [] : [{ key: "species", title: "Nature", path: "/species", blurb: "Every animal and plant on California's endangered species lists, each with its own drawing, its status, and where the law and the agencies map it.", count: roster().length, unit: "animals and plants on the State's lists", publisher: "California Department of Fish and Wildlife", edition: sp.meta.editions?.cdfw_animals?.edition ?? null, facts: [] }];
  for (const m of layerManifests()) {
    if (!m.home || m.home.hub === false) continue;
    const c = cat.find((d) => (m.catalog ?? []).includes(d.key));
    const n = placesOfLayer(m.id).length;
    out.push({ key: m.id, title: m.home.title, path: m.home.path, blurb: m.home.blurb, count: n, unit: n === 1 ? m.home.one : m.home.title.toLowerCase(), layer: m.id, publisher: c?.publisher ?? null, edition: c?.edition ?? null, lastChecked: c?.lastChecked ?? null, facts: m.home.facts ?? [] });
  }
  const leases = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/generated/leases.full.json"), "utf8")).leases.length as number;
  out.push({ key: "leases", title: "State leases", path: "/leases", blurb: "Leases the State Lands Commission has issued on state-owned land and water: every lease site, with search, files and a CSV.", count: leases, unit: "lease sites", publisher: "California State Lands Commission", facts: [] });
  return out;
}
export const homeByPath = (p: string) => homes().find((h) => h.path === p) ?? null;
/** The agency collections' addresses under /agencies/. */
export const agencyHomes = () => homes().filter((h) => h.path.startsWith("/agencies/"));
