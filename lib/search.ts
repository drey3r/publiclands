// The search index (scripts/build-search.mjs): fetched once, the first time the search box takes focus, then every
// query is answered in the browser (a scan of about 20,000 lower-cased names: well under a frame).
import { v } from "./config";
import type { Place } from "@/components/PlaceCard";

type Box = [number, number, number, number];
type Raw = {
  dict: { managers: string[]; levels: string[]; access: string[] };
  /** [id, name, manager#, level#, access#, acres, west, south, east, north]; a # is an index into `dict`, -1 = not recorded. */
  units: [string, string, number, number, number, number | null, number, number, number, number][];
  /** Wells on state leases and marine oil terminal berths: [kind, id, title, subtitle, lng, lat]. */
  og: ["well" | "terminal", string, string, string, number, number][];
  operators: [string, number][];
  places: [string, string, number, number, Box | null][];
  extra: [string, string, string, string, string, number, number, Box | null][];
};
export type SearchIndex = { raw: Raw; unitText: string[]; opText: string[]; placeText: string[]; extraText: string[]; ogText: string[] };
export type SearchHits = {
  units: Place[];
  operators: { name: string; leases: number }[];
  places: { name: string; detail: string; center: [number, number]; bbox?: Box }[];
  extra: { layer: string; layerTitle: string; title: string; subtitle: string; center: [number, number]; bbox?: Box }[];
  og: { kind: "well" | "terminal"; id: string; title: string; subtitle: string; center: [number, number] }[];
};

/** The file as stored: land units by column, extents in whole thousandths of a degree (corner, width, height). */
type Stored = Omit<Raw, "units"> & { units: { id: string[]; name: string[]; m: number[]; l: number[]; a: number[]; ac: (number | null)[]; w: number[]; s: number[]; dw: number[]; dh: number[] } };
function unpack(st: Stored): Raw {
  const u = st.units;
  return { ...st, units: u.id.map((id, i) => [id, u.name[i], u.m[i], u.l[i], u.a[i], u.ac[i], u.w[i] / 1e3, u.s[i] / 1e3, (u.w[i] + u.dw[i]) / 1e3, (u.s[i] + u.dh[i]) / 1e3]) };
}

let loading: Promise<SearchIndex | null> | null = null;
/** Starts the download (once). Null if the file is not there. */
export function loadSearch(): Promise<SearchIndex | null> {
  return (loading ??= fetch(v("/data/search.json"))
    .then((r) => (r.ok ? (r.json() as Promise<Stored>) : null))
    .then((st) => (st ? unpack(st) : null))
    .then((raw) => (raw ? { raw, unitText: raw.units.map((u) => u[1].toLowerCase()), opText: raw.operators.map((o) => o[0].toLowerCase()), placeText: raw.places.map((p) => p[0].toLowerCase()), extraText: raw.extra.map((e) => e[4].toLowerCase()), ogText: (raw.og ?? []).map((e) => `${e[2]} ${e[3]}`.toLowerCase()) } : null))
    .catch(() => null));
}

export const unitPlace = (raw: Raw, u: Raw["units"][number]): Place => ({ id: u[0], name: u[1], manager: raw.dict.managers[u[2]], kind: raw.dict.levels[u[3]], access: raw.dict.access[u[4]], acres: u[5], bbox: [u[6], u[7], u[8], u[9]], fromIndex: true, fixture: false });
/** A land unit by id (for a shared link's ?place=). */
export const unitById = (ix: SearchIndex, id: string): Place | null => {
  const u = ix.raw.units.find((x) => x[0] === id);
  return u ? unitPlace(ix.raw, u) : null;
};
let links: Promise<Record<string, string>> | null = null;
/** A unit's visitor link (its own file: only a unit found by search needs it; the map's tiles carry the rest). */
export const unitLink = (id: string): Promise<string | null> => (links ??= fetch(v("/data/search-links.json")).then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : ({} as Record<string, string>))).catch(() => ({} as Record<string, string>))).then((m) => m[id] ?? null);

/** 0 = is the text, 1 = starts with it, 2 = a word starts with it, 3 = contains it, -1 = no match. */
function rank(text: string, q: string) {
  const i = text.indexOf(q);
  if (i < 0) return -1;
  if (i === 0) return text.length === q.length ? 0 : 1;
  return /[\s(,·/-]/.test(text[i - 1]) ? 2 : 3;
}
function top<T>(texts: string[], q: string, n: number, make: (i: number) => T): T[] {
  // Rows are stored in their tie-break order (largest unit, busiest operator first), so a stable pick by rank keeps it.
  const found: number[][] = [[], [], [], []];
  for (let i = 0; i < texts.length; i++) {
    const r = rank(texts[i], q);
    if (r >= 0 && found[r].length < n) found[r].push(i);
  }
  return found.flat().slice(0, n).map(make);
}

export function searchIndex(ix: SearchIndex, query: string, n = 4): SearchHits {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return { units: [], operators: [], places: [], extra: [], og: [] };
  const { raw } = ix;
  return {
    units: top(ix.unitText, q, n, (i) => unitPlace(raw, raw.units[i])),
    // Wells and terminals answer from three characters (an API number or a name), a few at most.
    og: q.length < 3 ? [] : top(ix.ogText, q, 3, (i) => ({ kind: raw.og[i][0], id: raw.og[i][1], title: raw.og[i][2], subtitle: raw.og[i][3], center: [raw.og[i][4], raw.og[i][5]] as [number, number] })),
    operators: top(ix.opText, q, 3, (i) => ({ name: raw.operators[i][0], leases: raw.operators[i][1] })),
    places: top(ix.placeText, q, 3, (i) => ({ name: raw.places[i][0], detail: raw.places[i][1], center: [raw.places[i][2], raw.places[i][3]] as [number, number], bbox: raw.places[i][4] ?? undefined })),
    extra: top(ix.extraText, q, 3, (i) => ({ layer: raw.extra[i][0], layerTitle: raw.extra[i][1], title: raw.extra[i][2], subtitle: raw.extra[i][3], center: [raw.extra[i][5], raw.extra[i][6]] as [number, number], bbox: raw.extra[i][7] ?? undefined })),
  };
}
