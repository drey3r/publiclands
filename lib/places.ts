// Places as the map's cards read them: public/data/places.json (scripts/build-places.mjs), fetched the first time a
// name is tapped. A tapped name is matched to its place by layer and by the words of the name ("Fresno Co." and
// "Fresno County"; "Lahontan Water Board · Region 6" and "Lahontan Regional Water Quality Control Board").
import { v } from "./config";

export type PlaceLite = { kind: "county" | "agency"; slug: string; href: string; layer: string; name: string; short: string; what: string; role: string | null; url: string | null; km2: number | null; bbox: [number, number, number, number] | null; counts: Record<string, number>; extraTitles?: Record<string, string>; /** The collection's home page ("All counties"). */ home?: { path: string; title: string } | null };

let all: Promise<PlaceLite[]> | null = null;
export const loadPlaces = () => (all ??= fetch(v("/data/places.json")).then((r) => (r.ok ? (r.json() as Promise<PlaceLite[]>) : [])).catch(() => []));

const words = (s: string) => new Set(s.toLowerCase().replace(/\bco\.?(?=\s|$)/g, "county").replace(/\bnms\b/g, "national marine sanctuary").split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !["the", "of", "and", "u", "s"].includes(w)));
/** The place a name on the map means, among the places of its layer. */
export function placeForName(places: PlaceLite[], layer: string, text: string): PlaceLite | null {
  const t = words(text);
  let best: PlaceLite | null = null, score = 0;
  for (const p of places) {
    if (p.layer !== layer) continue;
    const w = new Set([...words(p.name), ...words(p.short)]);
    let n = 0;
    for (const x of t) if (w.has(x)) n++;
    // The share of the tapped words the place has, then how few words the place has beyond them.
    const sc = n / Math.max(1, t.size) + n / (1000 * w.size);
    if (n > 0 && sc > score) { score = sc; best = p; }
  }
  // A layer of one area (the coastal zone, the Tahoe Region): its name is that place.
  const only = places.filter((p) => p.layer === layer);
  return best ?? (only.length === 1 ? only[0] : null);
}
/** A place by the name an Oversight list gives it. */
export const placeByName = (places: PlaceLite[], layer: string, name: string) => places.find((p) => p.layer === layer && p.name === name) ?? null;
