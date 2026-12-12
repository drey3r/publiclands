import "server-only";
import fs from "node:fs";
import path from "node:path";

export type PlaceLease = { p: string; n: string; t: string; k: string; c: string | null; w: string | null; e: number | null; edge?: 1 };
export type PlaceUnit = { id: string; n: string; m: string | null; a: string | null; ac: number | null; edge?: 1 };
export type PlaceSpecies = { id: string; n: string; sci: string; k: "a" | "p"; g: string; st: string | null; fed: string | null; fp: 1 | null; label: string | null };
export type PlaceRef = { kind: string; path: string; slug: string; name: string; what: string };
export type Place = {
  kind: "county" | "agency"; path: string; slug: string; layer: string; layerTitle: string; home?: { path: string; title: string } | null; name: string; short: string; what: string;
  role: string | null; url: string | null; boundary: string | null;
  source: { publisher: string | null; edition: string | null; lastChecked: string | null; url: string | null; licence: string | null } | null;
  km2: number | null; bbox: [number, number, number, number] | null;
  leases: PlaceLease[]; units: PlaceUnit[]; species: PlaceSpecies[]; overlaps: PlaceRef[];
  /** Lists a build adds (scripts/places-extra.mjs): title, column names, rows. */
  extra: Record<string, { title: string; columns: string[]; rows: (string | number | null)[][]; href?: (string | null)[] }>;
};

let cache: { built: string; places: Place[] } | null = null;
/** Every place with its lists, built by scripts/build-places.mjs. */
export function placesData(): { built: string; places: Place[] } {
  if (cache) return cache;
  const p = path.join(process.cwd(), "data/generated/places.json");
  cache = fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as { built: string; places: Place[] }) : { built: "", places: [] };
  return cache;
}
export const placesOf = (kind: string) => placesData().places.filter((p) => p.kind === kind);
export const placeBy = (kind: string, slug: string) => placesData().places.find((p) => p.kind === kind && p.slug === slug) ?? null;

type Ring = number[][];
const shapes = new Map<string, { a: string; rings: Ring[] }[]>();
/** A place's outline (outer rings, as the map's context shapes hold it), for the small locator drawing. */
export function placeRings(p: Place): Ring[] {
  let all = shapes.get(p.layer);
  if (!all) {
    const fc = JSON.parse(fs.readFileSync(path.join(process.cwd(), "layers", p.layer, "data", "context.geojson"), "utf8"));
    all = fc.features.map((f: { properties: { a?: string; n?: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }) => ({ a: f.properties.a ?? f.properties.n ?? "", rings: (f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][])).map((poly) => poly[0]) }));
    shapes.set(p.layer, all!);
  }
  return all!.filter((x) => x.a === p.name).flatMap((x) => x.rings);
}
let outline: Ring[] | null = null;
/** California's outline, thinned for a drawing a few hundred pixels wide. */
export function californiaRings(): Ring[] {
  if (outline) return outline;
  const fc = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/ref/ca-outline.geojson"), "utf8"));
  const out: Ring[] = [];
  const walk = (g: { type: string; coordinates: unknown }) => {
    const polys = g.type === "Polygon" ? [g.coordinates as number[][][]] : g.type === "MultiPolygon" ? (g.coordinates as number[][][][]) : g.type === "LineString" ? [[g.coordinates as number[][]]] : g.type === "MultiLineString" ? (g.coordinates as number[][][]).map((l) => [l]) : [];
    for (const poly of polys) { const r = poly[0]; if (r.length > 30) out.push(r.filter((_, i) => i % Math.max(1, Math.floor(r.length / 400)) === 0)); }
  };
  for (const f of fc.features ?? [fc]) walk(f.geometry ?? f);
  return (outline = out);
}

const cell = (v: string | number | null | undefined) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (columns: string[], rows: (string | number | null | undefined)[][]) => [columns, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n";

/** The lists of a place as tables: the page shows them, and each downloads as CSV with exactly these rows. */
export function placeLists(p: Place, origin = "") {
  const lists: { key: string; title: string; columns: string[]; rows: (string | number | null)[][]; links: (string | null)[]; note?: string }[] = [
    { key: "leases", title: "Leases inside", columns: ["PRC", "Lease", "Kind", "County (State's record)", "Waterbody", "Decade", "At the edge", "Page"], rows: p.leases.map((l) => [l.p, l.n, l.t, l.c, l.w, l.e ? `${l.e}s` : null, l.edge ? "yes" : "", `${origin}/lease/${encodeURIComponent(l.p)}`]), links: p.leases.map((l) => `/lease/${encodeURIComponent(l.p)}`), note: "State Lands Commission lease sites whose mapped point is inside the boundary, or within a few hundred metres of it (marked at the edge). A lease is one approximate point." },
    { key: "land", title: "Land units inside", columns: ["CPAD unit", "Name", "Manager", "Access", "Acres", "At the edge"], rows: p.units.map((u) => [u.id, u.n, u.m, u.a, u.ac, u.edge ? "yes" : ""]), links: p.units.map((u) => `/?tab=lands&place=${encodeURIComponent(u.id)}`), note: "Public land units (California Protected Areas Database) that lie in or touch the boundary." },
    { key: "species", title: "Listed species", columns: ["Species", "Scientific name", "Group", "State status", "Federal status", "Fully protected", "How its area was drawn", "Page"], rows: p.species.map((s) => [s.n, s.sci, s.g, s.st, s.fed, s.fp ? "yes" : "", s.label, `${origin}/species/${s.id}`]), links: p.species.map((s) => `/species/${s.id}`), note: "Listed animals and plants whose general area overlaps this place. General areas, not locations; a species not listed here is not thereby absent." },
    { key: "agencies", title: "Agencies that overlap it", columns: ["Name", "What it is", "Page"], rows: p.overlaps.map((o) => [o.name, o.what, `${origin}${o.path}/${o.slug}`]), links: p.overlaps.map((o) => `${o.path}/${o.slug}`), note: "Other counties and agency areas whose published boundaries overlap this one." },
  ];
  for (const [key, x] of Object.entries(p.extra ?? {})) lists.splice(1, 0, { key, title: x.title, columns: x.columns, rows: x.rows, links: x.href ?? x.rows.map(() => null) });
  return lists;
}

const speciesShapes = new Map<string, Map<string, Ring[]>>();
/** A species' area as the map's tap shapes hold it (outer rings), for the locator drawing on its page. */
export function speciesRings(kind: "a" | "p", id: string): Ring[] {
  const layer = kind === "a" ? "species-animals" : "species-plants";
  let all = speciesShapes.get(layer);
  if (!all) {
    all = new Map();
    const f = path.join(process.cwd(), "layers", layer, "data", "context.geojson");
    if (fs.existsSync(f)) for (const x of JSON.parse(fs.readFileSync(f, "utf8")).features as { properties: { id: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[]) {
      all.set(x.properties.id, (x.geometry.type === "Polygon" ? [x.geometry.coordinates as number[][][]] : (x.geometry.coordinates as number[][][][])).map((poly) => poly[0]));
    }
    speciesShapes.set(layer, all);
  }
  return all.get(id) ?? [];
}
