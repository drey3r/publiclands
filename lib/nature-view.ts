// The listed animals and plants whose published area reaches the part of the map in view: the phone sheet's Nature
// count and list. Areas are the same simplified outlines the creatures use (public/data/reg/species-*/context.geojson),
// fetched the first time Nature is on. General areas, not locations.
import { v } from "./config";
import { riskTier } from "./species";

export type NatureRow = { id: string; n: string; k: "a" | "p"; /** Status codes as the list writes them ("SE · FE"). */ st: string; tier: number };
type Area = NatureRow & { box: [number, number, number, number]; polys: number[][][][] };
const FOLDER = { a: "species-animals", p: "species-plants" } as const;
const loaded: Partial<Record<"a" | "p", Promise<Area[]>>> = {};

function load(k: "a" | "p"): Promise<Area[]> {
  return (loaded[k] ??= Promise.all([
    fetch(v(`/data/reg/${FOLDER[k]}/context.geojson`)).then((r) => r.json()),
    fetch(v(`/data/reg/${FOLDER[k]}/index.json`)).then((r) => r.json()),
  ]).then(([shapes, list]: [{ features: { properties: { id: string; n: string }; geometry: { type: string; coordinates: unknown } }[] }, { id: string; st?: string }[]]) => {
    const st = new Map(list.map((x) => [x.id, x.st ?? ""]));
    return shapes.features.map((f) => {
      const polys = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
      const box: [number, number, number, number] = [180, 90, -180, -90];
      for (const p of polys) for (const [x, y] of p[0]) { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; }
      const s = st.get(f.properties.id) ?? "";
      return { id: f.properties.id, n: f.properties.n, k, st: s, tier: riskTier(s.split(" · ")), box, polys };
    });
  }).catch(() => { delete loaded[k]; return []; }));
}

function inRing(x: number, y: number, ring: number[][]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const inside = (a: Area, x: number, y: number) => a.polys.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));

/** Does the area reach the view: a corner of its outline is in view, or a point of the view (a 4 by 4 grid) is inside it. */
function reaches(a: Area, [w, s, e, n]: [number, number, number, number]) {
  if (a.box[2] < w || a.box[0] > e || a.box[3] < s || a.box[1] > n) return false;
  for (const p of a.polys) for (const [x, y] of p[0]) if (x >= w && x <= e && y >= s && y <= n) return true;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (inside(a, w + ((e - w) * (i + 0.5)) / 4, s + ((n - s) * (j + 0.5)) / 4)) return true;
  return false;
}

/** The species of the kinds that are on with an area in view: rarest first, then by name. */
export async function natureInView(kinds: ("a" | "p")[], bounds: [number, number, number, number]): Promise<NatureRow[]> {
  const all = (await Promise.all(kinds.map(load))).flat();
  return all.filter((a) => reaches(a, bounds)).map(({ id, n, k, st, tier }) => ({ id, n, k, st, tier })).sort((p, q) => p.tier - q.tier || p.n.localeCompare(q.n));
}
