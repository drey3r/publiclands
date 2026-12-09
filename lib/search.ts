// The search index (scripts/build-search.mjs): fetched once, the first time the search box takes focus, then every
// query is answered in the browser (a scan of about 20,000 lower-cased names: well under a frame).
import { v } from "./config";
import type { Place } from "@/components/PlaceCard";

type Box = [number, number, number, number];
type Raw = {
  units: [string, string, string | null, string | null, string | null, number | null, number, number, number, number, string | null][];
  operators: [string, number][];
  places: [string, string, number, number, Box | null][];
  extra: [string, string, string, string, string, number, number, Box | null][];
};
export type SearchIndex = { raw: Raw; unitText: string[]; opText: string[]; placeText: string[]; extraText: string[] };
export type SearchHits = {
  units: Place[];
  operators: { name: string; leases: number }[];
  places: { name: string; detail: string; center: [number, number]; bbox?: Box }[];
  extra: { layer: string; layerTitle: string; title: string; subtitle: string; center: [number, number]; bbox?: Box }[];
};

let loading: Promise<SearchIndex | null> | null = null;
/** Starts the download (once). Null if the file is not there. */
export function loadSearch(): Promise<SearchIndex | null> {
  return (loading ??= fetch(v("/data/search.json"))
    .then((r) => (r.ok ? (r.json() as Promise<Raw>) : null))
    .then((raw) => (raw ? { raw, unitText: raw.units.map((u) => u[1].toLowerCase()), opText: raw.operators.map((o) => o[0].toLowerCase()), placeText: raw.places.map((p) => p[0].toLowerCase()), extraText: raw.extra.map((e) => e[4].toLowerCase()) } : null))
    .catch(() => null));
}

export const unitPlace = (u: Raw["units"][number]): Place => ({ id: u[0], name: u[1], manager: u[2] ?? undefined, kind: u[3] ?? undefined, access: u[4] ?? undefined, acres: u[5], bbox: [u[6], u[7], u[8], u[9]], url: u[10] ?? undefined, fixture: false });
/** A land unit by id (for a shared link's ?place=). */
export const unitById = (ix: SearchIndex, id: string): Place | null => {
  const u = ix.raw.units.find((x) => x[0] === id);
  return u ? unitPlace(u) : null;
};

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
  if (q.length < 2) return { units: [], operators: [], places: [], extra: [] };
  const { raw } = ix;
  return {
    units: top(ix.unitText, q, n, (i) => unitPlace(raw.units[i])),
    operators: top(ix.opText, q, 3, (i) => ({ name: raw.operators[i][0], leases: raw.operators[i][1] })),
    places: top(ix.placeText, q, 3, (i) => ({ name: raw.places[i][0], detail: raw.places[i][1], center: [raw.places[i][2], raw.places[i][3]] as [number, number], bbox: raw.places[i][4] ?? undefined })),
    extra: top(ix.extraText, q, 3, (i) => ({ layer: raw.extra[i][0], layerTitle: raw.extra[i][1], title: raw.extra[i][2], subtitle: raw.extra[i][3], center: [raw.extra[i][5], raw.extra[i][6]] as [number, number], bbox: raw.extra[i][7] ?? undefined })),
  };
}
