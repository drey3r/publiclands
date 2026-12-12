// Warming the next zoom level while the map rests, so zooming in finds its tiles already in the browser's cache.
// Nothing here changes what is drawn: the same tile addresses the map itself will ask for, fetched early at low
// priority (the browser's HTTP cache keeps them; the map's own request then answers from it).
//
// After the map has been still for a moment: the elevation tiles (hillshade) and the basemap tiles one level deeper,
// for the middle of the view (where a zoom most often lands). Bounded: at most 16 elevation and 6 basemap tiles a
// rest, none with Save-Data on or a slow connection, a quarter as many on phones, and never while the map moves.
import type { Map as MLMap } from "maplibre-gl";
import { ELEVATION_URLS } from "./config";

const BASEMAP_TILES = "https://tiles.openfreemap.org/planet/";
const seen = new Set<string>();
const lon2x = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (lat: number, z: number) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z; };

function tilesFor(m: MLMap, z: number, part: number, most: number): [number, number, number][] {
  const c = m.getContainer();
  const w = c.clientWidth, h = c.clientHeight;
  const a = m.unproject([(w * (1 - part)) / 2, (h * (1 - part)) / 2]), b = m.unproject([(w * (1 + part)) / 2, (h * (1 + part)) / 2]);
  const x0 = Math.floor(lon2x(Math.min(a.lng, b.lng), z)), x1 = Math.floor(lon2x(Math.max(a.lng, b.lng), z));
  const y0 = Math.floor(lat2y(Math.max(a.lat, b.lat), z)), y1 = Math.floor(lat2y(Math.min(a.lat, b.lat), z));
  const out: [number, number, number][] = [];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([z, x, y]);
  // Nearest the middle first, so a cut-off list is still the useful part.
  return out.sort((p, q) => Math.hypot(p[1] - cx, p[2] - cy) - Math.hypot(q[1] - cx, q[2] - cy)).slice(0, most);
}

/** Call once per map. `touch`: a phone (fewer tiles). */
export function warmNextZoom(m: MLMap, touch: () => boolean) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let omtBase: string | null = null;
  const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const run = () => {
    timer = null;
    if (m.isMoving() || document.hidden || conn?.saveData || /2g|3g/.test(conn?.effectiveType ?? "")) return;
    const z = m.getZoom();
    const few = touch();
    const urls: string[] = [];
    // Elevation tiles are 256 px: the map draws level round(zoom + 1) now; one deeper is what a zoom-in asks for.
    const dz = Math.round(z + 1) + 1;
    if (dz <= 15 && m.getSource("hillshadeDem")) for (const [tz, x, y] of tilesFor(m, dz, 0.5, few ? 4 : 16)) urls.push(ELEVATION_URLS[(x + y) % ELEVATION_URLS.length].replace("{z}", String(tz)).replace("{x}", String(x)).replace("{y}", String(y)));
    // Basemap tiles are 512 px: level floor(zoom) now, one deeper next (to the tileset's top level, 14).
    const bz = Math.floor(z) + 1;
    if (bz <= 14) {
      // The basemap's tile address carries a build date; read it once from a tile the map has already fetched.
      omtBase ??= (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).map((e) => e.name).find((n) => n.startsWith(BASEMAP_TILES) && /\/\d+\/\d+\/\d+\.pbf/.test(n))?.replace(/\/\d+\/\d+\/\d+\.pbf.*$/, "") ?? null;
      if (omtBase) for (const [tz, x, y] of tilesFor(m, bz, 0.5, few ? 2 : 6)) urls.push(`${omtBase}/${tz}/${x}/${y}.pbf`);
    }
    for (const u of urls) {
      if (seen.has(u)) continue;
      seen.add(u);
      if (seen.size > 4000) seen.clear();
      fetch(u, { mode: "cors", credentials: "omit", priority: "low" } as RequestInit).then((r) => void r.arrayBuffer()).catch(() => seen.delete(u));
    }
  };
  // A moment after the map stops (not on "idle": the moving water keeps the map from ever reporting it). If the
  // view's own tiles are still arriving, they go first and the warm-up waits.
  const later = (ms = 900) => { if (timer) clearTimeout(timer); timer = setTimeout(() => (m.areTilesLoaded() ? run() : later(600)), ms); };
  m.on("moveend", () => later());
  m.on("movestart", () => { if (timer) clearTimeout(timer); timer = null; });
  later(1500);
}
