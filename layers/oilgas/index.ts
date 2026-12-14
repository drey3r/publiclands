import { THEME } from "@/lib/theme.gen";
// State oil & gas: offshore lease footprints, former leases, marine oil terminals (CSLC) and wells on state leases
// (CalGEM). Fetched and added on first use; everything sits in the band under the lease marks.
import type { AddLayerObject, ExpressionSpecification, GeoJSONSource, Map as MLMap, MapLayerMouseEvent } from "maplibre-gl";
import { GLYPH, MARK_GLYPH, markImage } from "@/lib/icons";
import { hatch } from "@/lib/hatch";
import { FP, LABEL, MARK, WELL_BROWN, WELL_GROUPS, WELL_IDLE, actionLabel, compLabel, type Footprint, type OgPart, type WellGroup } from "@/lib/oilgas";
import type { Ctx, LayerModule } from "../types";

export const OG_ICON_Z = 11;
const ICON_PX = 24;
const X = (e: unknown) => e as ExpressionSpecification;

/** The data the family draws (fetched once by Explorer, shared with its lists and cards). */
export type OgData = {
  footprints: GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon, Footprint>;
  wells: GeoJSON.FeatureCollection<GeoJSON.Point>;
  terminals: GeoJSON.FeatureCollection<GeoJSON.Point>;
};
/** What is shown: the family's parts, and (Worth watching) only the flagged footprints and idle wells. */
export type OgView = { parts: Record<OgPart, boolean>; watch: boolean; watchFp: string[]; selected: { kind: string; id: string; coords?: [number, number] } | null };

/** A point inside each former lease footprint (largest ring's vertex average, nudged inside if needed). */
export function formerPoints(fc: OgData["footprints"]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
  for (const f of fc.features) {
    if (!f.properties.former) continue;
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const ring = polys.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
    const [x, y] = ring.reduce((a, c) => [a[0] + c[0] / ring.length, a[1] + c[1] / ring.length], [0, 0]);
    features.push({ type: "Feature", properties: { prc: f.properties.prc, former: f.properties.former }, geometry: { type: "Point", coordinates: [x, y] } });
  }
  return { type: "FeatureCollection", features };
}

/** Wells from zoom 11 to 13 are grouped (count marks) so dense shores such as Huntington Beach stay readable. */
export const WELL_CLUSTER_MAX = 13;
export const OG_POINT_LAYERS = ["og-well-dot", "og-well-icon", "og-well-c-icon", "og-well-cluster", "og-term-dot", "og-term-icon", "og-former-dot", "og-former-icon"];
export const OG_FILL_LAYERS = ["og-fp-fill", "og-fp-hatch"];
const OG_LAYERS = ["og-fp-fill", "og-fp-hatch", "og-fp-line", "og-fp-line-d", "og-fp-sel", ...OG_POINT_LAYERS, "og-well-cluster-n", "og-pt-sel"];

let wellsAll: GeoJSON.FeatureCollection<GeoJSON.Point> | null = null;
let wellsKey = "";
/** Add the family's sources, images and layers (once), under `before`. */
function addOg(ctx: Ctx, d: OgData) {
  const m = ctx.map;
  if (m.getSource("og-fp")) return;
  for (const [k, st] of Object.entries(MARK)) {
    const glyph = k === "terminal" ? MARK_GLYPH.terminal : k === "former" ? GLYPH.oilgas : MARK_GLYPH.well;
    m.addImage(`og|${k}`, markImage(glyph, st, ICON_PX, 2), { pixelRatio: 2 });
  }
  m.addImage("og|hatch", hatch(FP.hatch), { pixelRatio: 2 });
  m.addSource("og-fp", { type: "geojson", data: d.footprints, attribution: "Offshore leases, terminals: California State Lands Commission" });
  m.addSource("og-former", { type: "geojson", data: formerPoints(d.footprints) });
  m.addSource("og-wells", { type: "geojson", data: d.wells, attribution: "Wells: CalGEM (California Geologic Energy Management Division)" });
  // The same wells, grouped from zoom 11 to 13 (data set by syncOg to the statuses shown).
  m.addSource("og-wells-c", { type: "geojson", data: d.wells, cluster: true, clusterRadius: 40, clusterMaxZoom: WELL_CLUSTER_MAX, clusterProperties: { idle: ["+", ["case", ["==", ["get", "statusGroup"], "idle"], 1, 0]] } });
  wellsAll = d.wells;
  wellsKey = "";
  m.addSource("og-term", { type: "geojson", data: d.terminals });
  m.addSource("og-sel", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  const add = (l: AddLayerObject) => ctx.addLayer(l, "under-marks");
  const prod = ["==", ["get", "group"], "production"];
  const lineW = ["interpolate", ["linear"], ["zoom"], 6, 0.7, 12, 1.6];
  // Footprints: outline with a light fill; dashed (and fainter fill) when quitclaimed, terminated or not producing.
  add({ id: "og-fp-fill", type: "fill", source: "og-fp", filter: X(prod), paint: { "fill-color": FP.fill, "fill-opacity": X(["case", ["get", "dashed"], 0.07, 0.17]) } });
  // Compensatory agreements (4736, 1482): hatched, no solid outline.
  add({ id: "og-fp-hatch", type: "fill", source: "og-fp", filter: ["==", ["get", "group"], "compensatory"], paint: { "fill-pattern": "og|hatch", "fill-opacity": 0.9 } });
  add({ id: "og-fp-line", type: "line", source: "og-fp", filter: X(["all", prod, ["!", ["get", "dashed"]]]), paint: { "line-color": FP.line, "line-width": X(lineW) } });
  add({ id: "og-fp-line-d", type: "line", source: "og-fp", filter: X(["all", prod, ["get", "dashed"]]), paint: { "line-color": FP.line, "line-opacity": 0.85, "line-dasharray": [3, 2], "line-width": X(lineW) } });
  add({ id: "og-fp-sel", type: "line", source: "og-fp", filter: ["==", ["get", "prc"], "__none"], paint: { "line-color": THEME.map.oilgas.ink, "line-width": 2.6 } });
  // Wells: dots by status below zoom 11, the wellhead mark from zoom 11.
  const wColor = X(["match", ["get", "statusGroup"], ...WELL_GROUPS.flatMap((g) => [g.key, g.color]), THEME.map.oilgas.wellOther]);
  const wOpacity = X(["match", ["get", "statusGroup"], ...WELL_GROUPS.flatMap((g) => [g.key, g.opacity]), 0.5]);
  const hollow = X(["in", ["get", "statusGroup"], ["literal", WELL_GROUPS.filter((g) => g.hollow).map((g) => g.key)]]);
  add({
    id: "og-well-dot", type: "circle", source: "og-wells", maxzoom: OG_ICON_Z,
    paint: {
      "circle-color": wColor,
      "circle-opacity": X(["case", hollow, 0, wOpacity]),
      "circle-stroke-color": wColor,
      "circle-stroke-opacity": wOpacity,
      "circle-stroke-width": X(["case", hollow, 1, 0]),
      "circle-radius": X(["interpolate", ["linear"], ["zoom"], 5, ["case", hollow, 1.6, 2.1], 10.99, ["case", hollow, 2.8, 3.4]]),
    },
  });
  // Zoom 11-13: groups of nearby wells as one count mark; single wells as their mark.
  const isC = X(["has", "point_count"]);
  add({ id: "og-well-cluster", type: "circle", source: "og-wells-c", minzoom: OG_ICON_Z, maxzoom: WELL_CLUSTER_MAX + 1, filter: isC, paint: { "circle-color": THEME.map.oilgas.pale, "circle-opacity": 0.92, "circle-stroke-color": X(["case", [">", ["get", "idle"], 0], WELL_IDLE, WELL_BROWN]), "circle-stroke-width": 1.6, "circle-radius": X(["interpolate", ["linear"], ["sqrt", ["get", "point_count"]], 1, 10, 6, 14, 15, 19]) } });
  add({ id: "og-well-cluster-n", type: "symbol", source: "og-wells-c", minzoom: OG_ICON_Z, maxzoom: WELL_CLUSTER_MAX + 1, filter: isC, layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 10.5, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": "#5b3a1c" } });
  add({ id: "og-well-c-icon", type: "symbol", source: "og-wells-c", minzoom: OG_ICON_Z, maxzoom: WELL_CLUSTER_MAX + 1, filter: X(["!", isC]), layout: { "icon-image": X(["concat", "og|well-", ["get", "statusGroup"]]), "icon-allow-overlap": true, "icon-ignore-placement": true } });
  add({ id: "og-well-icon", type: "symbol", source: "og-wells", minzoom: WELL_CLUSTER_MAX + 1, layout: { "icon-image": X(["concat", "og|well-", ["get", "statusGroup"]]), "icon-allow-overlap": true, "icon-ignore-placement": true } });
  // Marine oil terminals and former leases: quiet dots below zoom 11, marks from zoom 11.
  const dot = (id: string, source: string, fill: string, line: string, lineOpacity: number) =>
    add({ id, type: "circle", source, maxzoom: OG_ICON_Z, paint: { "circle-color": fill, "circle-radius": X(["interpolate", ["linear"], ["zoom"], 6, 2.6, 10.99, 4.5]), "circle-stroke-color": line, "circle-stroke-width": 1, "circle-stroke-opacity": lineOpacity } });
  dot("og-term-dot", "og-term", THEME.map.oilgas.terminal, THEME.map.oilgas.ink, 0.7);
  add({ id: "og-term-icon", type: "symbol", source: "og-term", minzoom: OG_ICON_Z, layout: { "icon-image": "og|terminal", "icon-allow-overlap": true, "icon-ignore-placement": true } });
  dot("og-former-dot", "og-former", THEME.map.oilgas.pale, THEME.map.oilgas.ink, 0.55);
  add({ id: "og-former-icon", type: "symbol", source: "og-former", minzoom: OG_ICON_Z, layout: { "icon-image": "og|former", "icon-allow-overlap": true, "icon-ignore-placement": true } });
  add({ id: "og-pt-sel", type: "circle", source: "og-sel", paint: { "circle-radius": X(["step", ["zoom"], 7, OG_ICON_Z, ICON_PX / 2 + 4]), "circle-color": THEME.map.oilgas.selWash, "circle-stroke-color": THEME.map.oilgas.ink, "circle-stroke-width": 2.5 } });
}

/** Show or hide the family's parts; apply Worth watching; mark the selection. */
function syncOg(m: MLMap, on: boolean, v: OgView) {
  if (!m.getSource("og-fp")) return;
  const vis = (id: string, show: boolean) => m.getLayer(id) && m.setLayoutProperty(id, "visibility", show ? "visible" : "none");
  const p = v.parts;
  for (const id of ["og-fp-fill", "og-fp-hatch", "og-fp-line", "og-fp-line-d", "og-fp-sel"]) vis(id, on && p.footprints);
  for (const id of ["og-term-dot", "og-term-icon"]) vis(id, on && p.terminals && !v.watch);
  for (const id of ["og-former-dot", "og-former-icon"]) vis(id, on && p.former);
  vis("og-pt-sel", on);
  const groups = (WELL_GROUPS.map((g) => g.key) as WellGroup[]).filter((g) => p[`well-${g}`] && (!v.watch || g === "idle"));
  for (const id of ["og-well-dot", "og-well-icon", "og-well-cluster", "og-well-cluster-n", "og-well-c-icon"]) vis(id, on && groups.length > 0);
  for (const id of ["og-well-dot", "og-well-icon"]) m.setFilter(id, X(["in", ["get", "statusGroup"], ["literal", groups]]));
  // Groups count only the wells shown: the grouped source gets the shown statuses' wells.
  const key = groups.join(",");
  if (wellsAll && key !== wellsKey) {
    wellsKey = key;
    (m.getSource("og-wells-c") as GeoJSONSource).setData({ ...wellsAll, features: wellsAll.features.filter((f) => groups.includes(f.properties?.statusGroup)) });
  }
  const watchFp = X(["in", ["get", "prc"], ["literal", v.watchFp]]);
  for (const id of ["og-fp-fill", "og-fp-line", "og-fp-line-d"]) {
    const base = id === "og-fp-fill" ? ["==", ["get", "group"], "production"] : ["all", ["==", ["get", "group"], "production"], id === "og-fp-line" ? ["!", ["get", "dashed"]] : ["get", "dashed"]];
    m.setFilter(id, X(v.watch ? ["all", base, watchFp] : base));
  }
  vis("og-fp-hatch", on && p.footprints && !v.watch);
  for (const id of ["og-former-dot", "og-former-icon"]) m.setFilter(id, v.watch ? watchFp : null);
  const s = v.selected;
  m.setFilter("og-fp-sel", ["==", ["get", "prc"], s?.kind === "footprint" ? s.id : "__none"]);
}

/** The selected well, terminal or former lease, ringed. */
function setOgSelPoint(m: MLMap, coords: [number, number] | null) {
  (m.getSource("og-sel") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: coords ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: coords } }] : [] });
}


/** The page's side: the family's data (fetched by the page, shared with its lists and cards) and what is shown. */
export type OgState = { data: OgData | null; view: OgView };
export type OgSel = { kind: "well" | "terminal" | "footprint" | "former"; id: string; coords?: [number, number] };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const kindOf = (layerId: string): OgSel["kind"] => (layerId.startsWith("og-well") ? "well" : layerId.startsWith("og-term") ? "terminal" : layerId.startsWith("og-former") ? "former" : "footprint");
const selOf = (f: { layer: { id: string }; properties: Record<string, unknown> | null; geometry: GeoJSON.Geometry }, point: boolean): OgSel => {
  const p = f.properties ?? {};
  const kind = kindOf(f.layer.id);
  return { kind, id: String(kind === "well" ? p.api : kind === "terminal" ? p.berth : p.prc), coords: point ? ((f.geometry as GeoJSON.Point).coordinates as [number, number]) : undefined };
};
/** One line of plain text for a feature (the hover tip's first line, and "what is here"). */
function titleOf(id: string, p: Record<string, unknown>): { title: string; subtitle: string } {
  if (id === "og-well-cluster") return { title: `${p.point_count} wells`, subtitle: `${p.idle} idle · click to zoom in` };
  if (id.startsWith("og-well")) return { title: `Well ${String(p.leaseName ?? "")} ${String(p.wellNumber ?? "")}`, subtitle: `API ${String(p.api)} · ${String(p.wellStatus ?? "")}` };
  if (id.startsWith("og-term")) return { title: String(p.terminal ?? "Marine oil terminal"), subtitle: `Berth ${String(p.berth)}` };
  if (id.startsWith("og-former")) return { title: `Former lease PRC ${String(p.prc)}`, subtitle: actionLabel(String(p.former)) };
  if (id === "og-fp-hatch") return { title: `PRC ${String(p.prc)}`, subtitle: compLabel(String(p.prc)) };
  return { title: `Offshore lease PRC ${String(p.prc)}`, subtitle: `CSLC: ${String(p.cslc_stated_status ?? "")}` };
}

function bindTips(ctx: Ctx) {
  const m = ctx.map;
  // Plain HTML; full details are in the card.
  const tip = (e: MapLayerMouseEvent) => {
    const f = e.features?.[0];
    if (!f || ctx.touch()) return;
    ctx.pointer(true);
    const id = f.layer.id;
    const t = titleOf(id, f.properties ?? {});
    const line = (x: string) => `<div style="color:#57534a">${esc(x)}</div>`;
    const extra = id.startsWith("og-well") && id !== "og-well-cluster" ? line(LABEL.wells) : id.startsWith("og-term") ? line(LABEL.terminals) : "";
    ctx.tip(e.lngLat, `<div style="font-size:12px;line-height:1.35;max-width:240px"><div style="font-weight:600;color:#2b2a26">${esc(t.title)}</div>${line(t.subtitle)}${extra}</div>`);
  };
  for (const id of [...OG_POINT_LAYERS, ...OG_FILL_LAYERS]) {
    m.on("mousemove", id, tip);
    m.on("mouseleave", id, () => { ctx.pointer(false); ctx.tip(null); });
  }
}

const oilgas: LayerModule = {
  // The data arrives from the page a moment after the switch; sync adds the layers when it is there.
  add() {},
  sync(ctx) {
    const m = ctx.map;
    const st = ctx.state<OgState>();
    if (!st) return;
    if (ctx.on() && st.data && !m.getSource("og-fp")) {
      addOg(ctx, st.data);
      bindTips(ctx);
    }
    syncOg(m, ctx.on(), st.view);
    const s = st.view.selected;
    setOgSelPoint(m, s && s.kind !== "footprint" ? (s.coords ?? null) : null);
  },
  hits: [
    {
      // Points first (wells, terminals, former leases), then footprints.
      layers: OG_POINT_LAYERS,
      priority: 40,
      near: true,
      async hit(ctx, f) {
        if (f.layer.id === "og-well-cluster") {
          const z = await (ctx.map.getSource("og-wells-c") as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id);
          ctx.map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z + 0.2 });
          return;
        }
        ctx.emit("og:select", selOf(f, true));
      },
      describe: (_c, f) => (f.layer.id === "og-well-cluster" ? null : { ...titleOf(f.layer.id, f.properties ?? {}), key: `og:${kindOf(f.layer.id)}:${selOf(f, true).id}` }),
    },
    {
      layers: OG_FILL_LAYERS,
      priority: 30,
      hit: (ctx, f) => ctx.emit("og:select", selOf(f, false)),
      describe: (_c, f) => ({ ...titleOf(f.layer.id, f.properties ?? {}), key: `og:footprint:${String(f.properties?.prc)}` }),
    },
  ],
  clear: (ctx) => ctx.emit("og:select", null),
};
export default oilgas;
