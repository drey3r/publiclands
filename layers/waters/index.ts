// State sovereign lands (public trust). Fetched and added on first use.
import type { AddLayerObject, ExpressionSpecification, MapLayerMouseEvent } from "maplibre-gl";
import { oceanFilter } from "@/lib/basemap";
import { hatch } from "@/lib/hatch";
import { LABEL, OG_BASE } from "@/lib/oilgas";
import type { Ctx, LayerModule, Slot } from "../types";
import { SOV } from "./style";

const X = (e: unknown) => e as ExpressionSpecification;
const WATER = "#b4c7d2";
const WATERS_LAYERS = ["sov-ocean", "sov-outside", "sov-wb", "sov-wb-line", "sov-granted", "sov-granted-line", "sov-sla-low", "sov-sla"];

/**
 * The basemap's own ocean (OpenStreetMap coastline via OpenFreeMap), tinted, with everything seaward of the
 * SLA line repainted in the water color; CSLC's sovereign lake and lagoon beds; granted lands hatched inside;
 * the SLA line. Stronger tint at low zoom so the 3-mile band reads at Home.
 */
function addWaters(ctx: Ctx, grantedUrl: string | null) {
  const m = ctx.map;
  const v = ctx.url;
  if (m.getSource("sov-outside")) return;
  m.addImage("sov|hatch", hatch(SOV.granted, 6), { pixelRatio: 2 });
  m.addSource("sov-outside", { type: "geojson", data: v(`${OG_BASE}/sla-outside.geojson`) });
  m.addSource("sov-wb", { type: "geojson", data: v(`${OG_BASE}/sovereign-waterbodies.geojson`), attribution: "Sovereign lands: California State Lands Commission; SLA boundary: BOEM" });
  m.addSource("sov-sla", { type: "geojson", data: v(`${OG_BASE}/sla-boundary.geojson`) });
  if (grantedUrl) m.addSource("sov-granted", { type: "geojson", data: v(grantedUrl) });
  // The tint and its seaward water go in the "sea" band, under the sea-floor depth and wave marks, so the ocean reads
  // the same with the tint on or off; the lake beds, granted hatch and SLA line are in the "land" band, under the
  // public-land fill (this layer's z is lower than land's).
  const add = (l: AddLayerObject, s: Slot = "land") => ctx.addLayer({ ...l, layout: { ...(l as { layout?: object }).layout, visibility: "none" } } as AddLayerObject, s);
  const tint = X(["interpolate", ["linear"], ["zoom"], 5, SOV.tintLow, 8, "#8db7a0", 10, SOV.tint]);
  add({ id: "sov-ocean", type: "fill", source: "omt", "source-layer": "water", filter: oceanFilter(), paint: { "fill-color": tint } }, "sea");
  add({ id: "sov-outside", type: "fill", source: "sov-outside", paint: { "fill-color": WATER, "fill-antialias": false } }, "sea");
  add({ id: "sov-wb", type: "fill", source: "sov-wb", paint: { "fill-color": tint } });
  add({ id: "sov-wb-line", type: "line", source: "sov-wb", minzoom: 7, paint: { "line-color": SOV.line, "line-width": 0.7, "line-opacity": 0.6 } });
  if (grantedUrl) {
    add({ id: "sov-granted", type: "fill", source: "sov-granted", paint: { "fill-pattern": "sov|hatch", "fill-opacity": 0.55 } });
    add({ id: "sov-granted-line", type: "line", source: "sov-granted", minzoom: 9, paint: { "line-color": SOV.granted, "line-width": 0.8, "line-opacity": 0.7 } });
  }
  // The SLA line: a thin solid edge at statewide zoom (so the band reads), dashed closer in.
  add({ id: "sov-sla-low", type: "line", source: "sov-sla", maxzoom: 8, paint: { "line-color": SOV.line, "line-width": X(["interpolate", ["linear"], ["zoom"], 5, 0.7, 8, 1]), "line-opacity": 0.75 } });
  add({ id: "sov-sla", type: "line", source: "sov-sla", minzoom: 8, paint: { "line-color": SOV.line, "line-width": 1.2, "line-dasharray": [4, 2], "line-opacity": 0.8 } });
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/'S\b/g, "'s");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const waters: LayerModule = {
  add(ctx) {
    const granted = ctx.dataManifest()?.granted;
    addWaters(ctx, granted?.kind === "geojson" ? granted.url : null);
    ctx.map.on("mousemove", "sov-wb", (e: MapLayerMouseEvent) => {
      if (ctx.touch()) return;
      const p = e.features?.[0]?.properties ?? {};
      ctx.tip(e.lngLat, `<div style="font-size:12px;line-height:1.35;max-width:240px"><div style="font-weight:600;color:#2b2a26">${esc(titleCase(String(p.name ?? "")))}</div><div style="color:#57534a">${esc(LABEL.waterbodies)}</div></div>`);
    });
    ctx.map.on("mouseleave", "sov-wb", () => ctx.tip(null));
  },
  sync(ctx) {
    for (const id of WATERS_LAYERS) if (ctx.map.getLayer(id)) ctx.map.setLayoutProperty(id, "visibility", ctx.on() ? "visible" : "none");
  },
  hits: [{ layers: ["sov-wb"], priority: 4, hit: () => false, describe: (_c, f) => ({ title: titleCase(String(f.properties?.name ?? "Sovereign waterbody")), subtitle: LABEL.waterbodies, key: `sov:${String(f.properties?.name)}` }) }],
};
export default waters;
