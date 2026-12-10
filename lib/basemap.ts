// Which basemap the map draws on. Default: OpenFreeMap's hosted tiles (OpenMapTiles schema). "own": a California
// extract of the Protomaps basemap served from the tile host, for side-by-side comparison with ?basemap=own. It is
// offered only when a build knows where the extract is (NEXT_PUBLIC_BASEMAP_URL, set by next.config.ts when
// data/tiles/basemap-ca.pmtiles exists, or by hand to an object-storage address). Never the default.
import type { ExpressionSpecification } from "maplibre-gl";

export type Basemap = "default" | "own";
export const BASEMAP_OWN_URL = process.env.NEXT_PUBLIC_BASEMAP_URL || "";
/** The day of the Protomaps build the extract was cut from (yyyy-mm-dd), when known. */
export const BASEMAP_OWN_DATE = process.env.NEXT_PUBLIC_BASEMAP_DATE || "";
export function basemap(): Basemap {
  if (typeof window === "undefined" || !BASEMAP_OWN_URL) return "default";
  return new URLSearchParams(window.location.search).get("basemap") === "own" ? "own" : "default";
}
/** The basemap's ocean polygons (source "omt", source-layer "water") in either schema. */
export const oceanFilter = (b: Basemap = basemap()) => ["==", ["get", b === "own" ? "kind" : "class"], "ocean"] as unknown as ExpressionSpecification;
export const isOcean = (p: Record<string, unknown> | null | undefined) => (p?.class ?? p?.kind) === "ocean";
