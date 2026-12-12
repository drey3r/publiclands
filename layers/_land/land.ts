// Public land (CPAD units): one tileset and one set of style layers shared by three rows of the layer stack (State,
// Federal, Local and nonprofit; each row's manifest names its `member`). All green; the shade is the owner level.
import type { ExpressionSpecification, Map as MLMap, MapGeoJSONFeature } from "maplibre-gl";
import { LAND, NONPROFIT_COLOR } from "@/lib/legend";
import type { Place } from "@/components/PlaceCard";
import { LAYERS } from "../registry";
import { LOOKS } from "@/lib/arrange";
import type { Ctx, LayerModule } from "../types";

export const LAND_FAMILY = "land";
export const LAND_SOURCE = "ov-access";
/** The page's side: only land open to the public, and the selected unit. */
export type LandState = { openOnly: boolean; selected: Place | null };
const X = (e: unknown) => e as ExpressionSpecification;
const members = () => LAYERS.filter((l) => l.family === LAND_FAMILY);

/** Public land by owner level (CPAD AGNCY_LEV), all green: palette A. */
const LAND_OF = X(["match", ["get", "agencyLevel"], "State", "state", "Federal", "federal", "local"]);
const LAND_FILL = X(["match", ["get", "agencyLevel"], "State", LAND[0].color, "Federal", LAND[1].color, "Non Profit", NONPROFIT_COLOR, LAND[2].color]);
/** The selected unit's outline color (dark gold). */
const SEL_GOLD = "#8a6a1f";
const SEL_NONE = X(["==", ["literal", 0], 1]);
const SEL_LAYERS = ["access-sel-fill", "access-sel-halo", "access-sel-line"];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function bboxOf(g: GeoJSON.Geometry): [number, number, number, number] {
  let b: [number, number, number, number] = [180, 90, -180, -90];
  const walk = (c: unknown): void => {
    if (typeof (c as number[])[0] === "number") {
      const [x, y] = c as number[];
      b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
    } else (c as unknown[]).forEach(walk);
  };
  if ("coordinates" in g) walk(g.coordinates);
  return b;
}
const idOf = (f: { properties: Record<string, unknown> | null; id?: string | number }) => String(f.properties?.id ?? f.properties?.unitId ?? f.id ?? "");
/** A public-land feature's properties as a list item. */
function placeOf(f: { properties: Record<string, any> | null; id?: string | number; geometry: GeoJSON.Geometry }): Place | null {
  const p = f.properties ?? {};
  const id = idOf(f);
  if (!id) return null;
  return { id, name: p.name ?? "Public land", manager: p.managingAgency ?? p.manager, access: p.access, kind: p.agencyLevel ?? p.kind, visit: p.visit, url: p.url, acres: typeof p.acres === "number" ? p.acres : null, fixture: !!p.fixture, bbox: bboxOf(f.geometry) };
}

let sourceLayer: string | undefined;
const features = (m: MLMap) => (m.getSource(LAND_SOURCE) ? m.querySourceFeatures(LAND_SOURCE, sourceLayer ? { sourceLayer } : undefined) : []);
/** A unit's extent over the loaded tiles (units are split across tiles), or null when none of it is loaded. */
export function placeExtent(m: MLMap, id: string): [number, number, number, number] | null {
  let b: [number, number, number, number] | null = null;
  for (const f of features(m)) {
    if (idOf(f) !== id) continue;
    const x = bboxOf(f.geometry);
    b = b ? [Math.min(b[0], x[0]), Math.min(b[1], x[1]), Math.max(b[2], x[2]), Math.max(b[3], x[3])] : x;
  }
  return b;
}

/** Where the selected unit was clicked (its popup opens there). */
let clickedAt: { id: string; at: [number, number] } | null = null;
let dirty = true;
let lastShown = "";
let lastLook = "";
const anyOn = (ctx: Ctx) => members().some((l) => ctx.on(l.id));

/**
 * More the closer you are (docs/layer-standards.md): a unit's name from zoom 10; from zoom 12.5 who manages it, on a
 * second, smaller line.
 */
const NAME_BY_ZOOM = ["step", ["zoom"], ["get", "name"], 12.5, ["format", ["get", "name"], {}, "\n", {}, ["coalesce", ["get", "managingAgency"], ["get", "manager"], ""], { "font-scale": 0.86 }]] as unknown as ExpressionSpecification;

/** The selected unit: its whole outline in dark gold, obvious at any zoom (above land, under the lease marks). */
function addSel(ctx: Ctx) {
  const sl = sourceLayer ? { "source-layer": sourceLayer } : {};
  const src = LAND_SOURCE;
  ctx.addLayer({ id: "access-sel-fill", type: "fill", source: src, ...sl, filter: SEL_NONE, paint: { "fill-color": SEL_GOLD, "fill-opacity": 0.16 } }, "under-marks");
  ctx.addLayer({ id: "access-sel-halo", type: "line", source: src, ...sl, filter: SEL_NONE, layout: { "line-join": "round" }, paint: { "line-color": "#faf7f0", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 4, 12, 7], "line-opacity": 0.85 } }, "under-marks");
  ctx.addLayer({ id: "access-sel-line", type: "line", source: src, ...sl, filter: SEL_NONE, layout: { "line-join": "round" }, paint: { "line-color": SEL_GOLD, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2.2, 12, 3.6] } }, "under-marks");
}

const land: LayerModule = {
  async add(ctx) {
    const m = ctx.map;
    if (m.getSource(LAND_SOURCE)) return;
    const def = ctx.dataManifest()?.access;
    if (!def) return;
    if (def.kind === "pmtiles") await ctx.pmtiles();
    if (m.getSource(LAND_SOURCE)) return; // another row of the family got here first
    const attribution = def.fixture ? "FIXTURE outlines" : def.source ?? undefined;
    sourceLayer = def.kind === "pmtiles" ? def.sourceLayer : undefined;
    m.addSource(LAND_SOURCE, def.kind === "pmtiles" ? { type: "vector", url: ctx.url(`pmtiles://{TILES}${def.url.replace(/^\/data/, "")}`), attribution } : { type: "geojson", data: ctx.url(def.url), attribution });
    const sl = sourceLayer ? { "source-layer": sourceLayer } : {};
    const src = LAND_SOURCE;
    // Land sits under county lines, bridges and every place name (labels must never be washed out).
    // On by default: light statewide so leases read first, fuller up close.
    ctx.addLayer({ id: "access-fill", type: "fill", source: src, ...sl, layout: { visibility: "none" }, paint: { "fill-color": LAND_FILL, "fill-opacity": X(["interpolate", ["linear"], ["zoom"], 5, 0.62, 10, 0.55, 13, 0.45]) as unknown as number } }, "land");
    ctx.addLayer({ id: "access-line", type: "line", source: src, ...sl, layout: { visibility: "none" }, paint: { "line-color": "#3f5e3f", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.6, 14, 1.1], "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0, 9, 0.35, 12, 0.6] } }, "land");
    // Park names rank below California's place names (placed after them).
    ctx.addLayer({ id: "access-label", type: "symbol", source: src, ...sl, minzoom: 10, layout: { visibility: "none", "text-field": NAME_BY_ZOOM, "text-font": ["Noto Sans Italic"], "text-size": ["interpolate", ["linear"], ["zoom"], 10, 10.5, 14, 12], "text-max-width": 9, "text-padding": 6 }, paint: { "text-color": "#56664f", "text-halo-color": "#f7f3ea", "text-halo-width": 1.2 } }, "labels");
    m.on("mouseenter", "access-fill", () => ctx.pointer(true));
    m.on("mouseleave", "access-fill", () => ctx.pointer(false));

    // The Public lands list = features in the rendered tiles, merged by id (tiles split big parks).
    const emitSpaces = () => {
      if (!anyOn(ctx)) return ctx.emit("land:spaces", []);
      // Not loaded yet: wait for the next idle rather than reporting zero.
      if (!m.isSourceLoaded(LAND_SOURCE)) return void (dirty = true);
      const b = m.getBounds();
      const view: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      const byId = new Map<string, Place>();
      for (const f of features(m)) {
        const id = idOf(f);
        if (!id) continue;
        const bb = bboxOf(f.geometry);
        if (bb[0] > view[2] || bb[2] < view[0] || bb[1] > view[3] || bb[3] < view[1]) continue;
        const prev = byId.get(id);
        if (prev) prev.bbox = [Math.min(prev.bbox[0], bb[0]), Math.min(prev.bbox[1], bb[1]), Math.max(prev.bbox[2], bb[2]), Math.max(prev.bbox[3], bb[3])];
        else byId.set(id, { ...placeOf(f)!, bbox: bb });
      }
      ctx.emit("land:spaces", [...byId.values()]);
    };
    dirty = true;
    lastShown = "";
    m.on("idle", () => { if (dirty) { dirty = false; emitSpaces(); } });
    m.on("moveend", () => (dirty = true));
    m.on("sourcedata", (e) => { if (e.sourceId === LAND_SOURCE && e.isSourceLoaded) dirty = true; });
  },

  sync(ctx) {
    const m = ctx.map;
    if (!m.getLayer("access-fill")) return;
    const groups = members().filter((l) => ctx.on(l.id)).map((l) => l.member);
    const st = ctx.state<LandState>(LAND_FAMILY) ?? { openOnly: false, selected: null };
    // The list of units in view is re-read only when what is drawn changed (not for a selection).
    const shown = `${groups.join(",")}|${st.openOnly}`;
    if (shown !== lastShown) {
      lastShown = shown;
      dirty = true;
      m.triggerRepaint();
    }
    // Only the owner levels that are on (and only open land for "Parks only").
    const f = X(["all", ["in", LAND_OF, ["literal", groups]], ...(st.openOnly ? [["==", ["get", "access"], "Open Access"]] : [])]);
    for (const id of ["access-fill", "access-line", "access-label"]) {
      m.setLayoutProperty(id, "visibility", groups.length ? "visible" : "none");
      m.setFilter(id, f);
    }
    // The reader's looks, row by row (State, Federal, Local share these style layers): each level's own opacity
    // scaled. With no look chosen the calibrated values are put back exactly.
    const looks = members().map((l) => [l.member, ctx.look(l.id)] as const);
    const lookKey = looks.map(([, k]) => k ?? "").join("|");
    // (Nothing is touched while no row has a look and none had one: the calibrated paint is already there.)
    if (lookKey !== lastLook && (looks.some(([, k]) => k) || lastLook.replace(/\|/g, "") !== "")) {
      lastLook = lookKey;
      const any = looks.some(([, k]) => k);
      const k = (kind: "opacity" | "width") => (base: number) => X(["match", LAND_OF, ...looks.flatMap(([member, look]) => [member, +Math.min(kind === "opacity" ? 0.92 : 99, base * (look ? LOOKS[look][kind] : 1)).toFixed(3)]), base]);
      const z = (stops: number[], f: (b: number) => unknown) => X(["interpolate", ["linear"], ["zoom"], ...stops.map((v, i) => (i % 2 ? (any ? f(v) : v) : v))]);
      m.setPaintProperty("access-fill", "fill-opacity", z([5, 0.62, 10, 0.55, 13, 0.45], k("opacity")));
      m.setPaintProperty("access-line", "line-opacity", z([5, 0, 9, 0.35, 12, 0.6], k("opacity")));
      // A quiet row's names are dropped.
      m.setPaintProperty("access-label", "text-opacity", any ? X(["match", LAND_OF, ...looks.flatMap(([member, look]) => [member, look === "quiet" ? 0 : 1]), 1]) : undefined);
    }
    // The selection: outline (hidden while no unit is selected, so the three layers cost nothing per frame) and popup.
    const sp = st.selected;
    const sel = sp ? X(["==", ["to-string", ["coalesce", ["get", "id"], ["get", "unitId"], ""]], sp.id]) : SEL_NONE;
    // The three outline layers are added the first time a unit is selected (three fewer layers in the style until then).
    if (sp && !m.getLayer(SEL_LAYERS[0])) addSel(ctx);
    for (const id of SEL_LAYERS) if (m.getLayer(id)) {
      m.setFilter(id, sel);
      m.setLayoutProperty(id, "visibility", sp ? "visible" : "none");
    }
    // Phones show the selection in the sheet, not in a popup over the map.
    if (!sp || ctx.touch()) return ctx.unpin();
    const at: [number, number] = clickedAt?.id === sp.id ? clickedAt.at : [(sp.bbox[0] + sp.bbox[2]) / 2, (sp.bbox[1] + sp.bbox[3]) / 2];
    const el = document.createElement("div");
    el.className = "pop-body";
    el.innerHTML = `<button type="button" class="pop-link pop-card" aria-label="Show ${esc(sp.name)} in the list"><span class="pop-title">${esc(sp.name)}</span><span class="pop-sub">${esc(sp.manager ?? "Manager not recorded")}</span></button><button type="button" class="pop-fly">Fly in</button>`;
    el.querySelector(".pop-card")!.addEventListener("click", () => ctx.emit("land:select", sp));
    el.querySelector(".pop-fly")!.addEventListener("click", () => ctx.emit("land:fly", sp));
    ctx.pin(at, el, () => ctx.emit("land:select", null));
  },

  hits: [
    {
      // Any green area selects its unit (outline, popup, card).
      layers: ["access-fill"],
      priority: 10,
      hit(ctx, f: MapGeoJSONFeature, e) {
        const sp = placeOf(f);
        if (!sp) return false;
        sp.bbox = placeExtent(ctx.map, sp.id) ?? sp.bbox;
        clickedAt = { id: sp.id, at: [e.lngLat.lng, e.lngLat.lat] };
        ctx.emit("land:select", sp);
      },
      describe(_ctx, f) {
        const sp = placeOf(f);
        return sp ? { title: sp.name, subtitle: [sp.manager, sp.access].filter(Boolean).join(" · ") || undefined, key: `land:${sp.id}` } : null;
      },
    },
  ],
  clear: (ctx) => ctx.emit("land:select", null),
};
export default land;
