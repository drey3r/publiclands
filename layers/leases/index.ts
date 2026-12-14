// State Lands Commission lease sites: clustered points statewide, single marks closer in, kind icons from zoom 11,
// the hover and selection ring, and invisible blockers that keep place names off the marks.
import type { ExpressionSpecification, GeoJSONSource, Map as MLMap, MapLayerMouseEvent } from "maplibre-gl";
import { kindMarker } from "@/lib/icons";
import { CATS, CAT_COLOR, CAT_LABEL, ERAS, ERA_UNKNOWN, LEASE_MARK, LEASE_TIER, SCORE_BANDS, SCORE_UNKNOWN, TYPES, TYPE_COLOR, TYPE_LABEL } from "@/lib/legend";
import type { KindKey, MiniLease } from "@/lib/types";
import type { Ctx, LayerModule } from "../types";

export type ColorBy = "lease" | "cat" | "type" | "era" | "score";
/** The page's side: the leases to draw (already filtered), how to color them, and what is hovered and selected. */
export type LeasesState = {
  leases: MiniLease[];
  colorBy: ColorBy;
  hover: string | null;
  selected: string | null;
  /** Points to ring for a selected or hovered key that is not a lease (another layer's marks sharing the ring). */
  ringFor?: (key: string) => [number, number][];
};

const X = (e: unknown) => e as ExpressionSpecification;
const TYPE_EXPR = X(["match", ["get", "t"], ...TYPES.flatMap((t) => [t.key, t.color]), "#d9d2c2"]);
const CAT_EXPR = X(["match", ["get", "k"], ...CATS.flatMap((c) => [c.key, c.color]), "#c9c2b2"]);
const ERA_EXPR = X(["step", ["coalesce", ["get", "e"], -1], ERA_UNKNOWN, ...ERAS.flatMap((e) => [e.min, e.color])]);
const SCORE_EXPR = X(["case", ["==", ["get", "s"], null], SCORE_UNKNOWN, ["step", ["get", "s"], SCORE_BANDS[0].color, ...SCORE_BANDS.slice(1).flatMap((b) => [b.min, b.color])]]);

/** Priority tier by category: 1 infrastructure, 2 public agency and commercial, 3 recreation and other. */
const TIER_OF: Record<string, 1 | 2 | 3> = Object.fromEntries(CATS.map((c) => [c.key, c.tier]));
const byTier = (pick: (t: (typeof LEASE_TIER)[1 | 2 | 3]) => unknown) => X(["match", ["get", "tier"], 1, pick(LEASE_TIER[1]), 2, pick(LEASE_TIER[2]), pick(LEASE_TIER[3])]);
const TIER_FILL = byTier((t) => t.fill);

/** From zoom 11, kinds with an icon (infrastructure, roads and bridges, shoreline protection) draw as icons. */
export const ICON_Z = 11;
export const ICON_PX = 24;
const HAS_ICON = X(["!=", ["get", "ic"], ""]);
/** Circle radius by tier, jumping to the icon's radius (hit area) at ICON_Z for kinds with an icon. */
const atIcon = (dot: unknown, icon: unknown) => X(["case", HAS_ICON, icon, dot]);
const LEASE_RADIUS = X([
  "interpolate", ["linear"], ["zoom"],
  5, byTier((t) => t.r[0]),
  10, byTier((t) => t.r[1]),
  ICON_Z - 0.01, byTier((t) => t.r[1] + (t.r[2] - t.r[1]) * 0.2),
  ICON_Z, atIcon(byTier((t) => t.r[1] + (t.r[2] - t.r[1]) * 0.2), ICON_PX / 2),
  15, atIcon(byTier((t) => t.r[2]), ICON_PX / 2),
]);
/** Hide the dot where the icon draws (the circle stays as the hit area). */
const dotOpacity = (base: unknown) => X(["step", ["zoom"], base, ICON_Z, atIcon(base, 0)]);
const iconImage = (fill: ExpressionSpecification) => X(["concat", "m|", ["get", "ic"], "|", fill]);
export const ICON_KINDS: KindKey[] = ["cable", "pipeline", "outfall", "power", "roads", "shore", "oilgas"];
/** The disc colors each Color by mode can produce. Only the current mode's icons are drawn (about 20, not 200). */
const ICON_FILLS: Record<ColorBy, string[]> = {
  lease: [LEASE_TIER[1].fill, LEASE_TIER[2].fill, LEASE_TIER[3].fill],
  cat: CATS.map((c) => c.color),
  type: TYPES.map((t) => t.color),
  era: [...ERAS.map((e) => e.color), ERA_UNKNOWN],
  score: [...SCORE_BANDS.map((b) => b.color), SCORE_UNKNOWN],
};
/** Adds the kind icons for a mode's colors. Called before the icon layer uses them (a layout change re-lays the tiles out). */
function ensureIcons(m: MLMap, c: ColorBy) {
  for (const fill of ICON_FILLS[c]) for (const k of ICON_KINDS) if (!m.hasImage(`m|${k}|${fill}`)) m.addImage(`m|${k}|${fill}`, kindMarker(k, ICON_PX, 2, fill), { pixelRatio: 2 });
}
const iconOf = (l: MiniLease) => (l.k === "infra" && l.t !== "other" ? l.t : l.k === "roads" || l.k === "shore" ? l.k : l.og ? "oilgas" : "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Kind icons for popups (data URLs from the map's own marker images). */
const iconUrls = new Map<string, string>();
function iconUrl(k: KindKey) {
  let u = iconUrls.get(k);
  if (u) return u;
  const img = kindMarker(k, 22, 2);
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")!.putImageData(img, 0, 0);
  u = c.toDataURL();
  iconUrls.set(k, u);
  return u;
}
/** A lease in a popup: name, PRC, kind icon and kind (no labels; those are on the lease page). */
function leaseHead(l: MiniLease) {
  const ic = iconOf(l) as KindKey | "";
  const kind = l.k === "infra" ? (l.ts ?? [l.t]).map((t) => TYPE_LABEL[t]).join(" + ") : l.og ? "Oil and gas" : CAT_LABEL[l.k];
  const mark = ic ? `<img src="${iconUrl(ic)}" width="22" height="22" alt="" />` : `<span class="pop-dot" style="background:${l.k === "infra" ? TYPE_COLOR[l.t] : CAT_COLOR[l.k]}"></span>`;
  return `<span class="pop-title">${esc(l.n)}</span><span class="pop-sub">PRC ${esc(l.p)}</span><span class="pop-kind">${mark}${esc(kind)}</span>`;
}

function toGeoJSON(ls: MiniLease[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
  for (const l of ls)
    for (const pt of l.pts)
      features.push({ type: "Feature", geometry: { type: "Point", coordinates: pt }, properties: { p: l.p, n: l.n, t: l.t, k: l.k, ic: iconOf(l), tier: TIER_OF[l.k] ?? 3, e: l.e, s: l.s, f: l.f, cs: l.cs, x: l.x } });
  return { type: "FeatureCollection", features };
}

const MARK_LAYERS = ["cluster", "cluster-count", "lease-flag", "lease-pt", "lease-icon"];
const RING_LAYERS = ["hl-ring", "cluster-block", "lease-block"];
const EMPTY: LeasesState = { leases: [], colorBy: "lease", hover: null, selected: null };

// What the map currently holds (one map per page).
let byPrc = new Map<string, MiniLease>();
let drawn: { leases?: MiniLease[]; colorBy?: ColorBy } = {};
/** Where the selected lease was clicked (its popup opens there). */
let clickedAt: { prc: string; at: [number, number] } | null = null;

const leases: LayerModule = {
  add(ctx) {
    const m = ctx.map;
    const st = ctx.state<LeasesState>() ?? EMPTY;
    drawn = {};
    // Kind icons: "m|<kind>|<disc color>" (the disc follows Color by). The current mode's are added before the
    // layer exists: an image added later (styleimagemissing) never reaches tiles already parsed. sync adds a new
    // mode's icons before it switches the layer over.
    ensureIcons(m, st.colorBy);
    m.addSource("leases", { type: "geojson", data: toGeoJSON([]), cluster: true, clusterRadius: 44, clusterMaxZoom: 9 });
    m.addSource("hl", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    // Clusters exist only up to clusterMaxZoom (9): skipped from zoom 10.
    ctx.addLayer({ id: "cluster", type: "circle", source: "leases", maxzoom: 10, filter: ["has", "point_count"], paint: { "circle-color": LEASE_MARK.fill, "circle-opacity": 1, "circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "point_count"]], 1, 11, 10, 22, 30, 34], "circle-stroke-color": LEASE_MARK.line, "circle-stroke-width": 1.4 } }, "marks");
    ctx.addLayer({ id: "cluster-count", type: "symbol", source: "leases", maxzoom: 10, filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-allow-overlap": true }, paint: { "text-color": LEASE_MARK.text } }, "marks");
    // Marker ring for candidates for review / case studies (behind the dot).
    ctx.addLayer({
      id: "lease-flag", type: "circle", source: "leases",
      filter: ["all", ["!", ["has", "point_count"]], ["any", ["==", ["get", "f"], 1], ["==", ["get", "cs"], 1]]],
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 7, 10, 9.5, ICON_Z - 0.01, 10, ICON_Z, atIcon(10, ICON_PX / 2 + 3.5), 15, atIcon(13, ICON_PX / 2 + 3.5)],
        "circle-color": "rgba(0,0,0,0)",
        "circle-stroke-color": ["case", ["==", ["get", "x"], 1], "#56664f", "#a4553f"],
        "circle-stroke-width": 1.6,
        "circle-stroke-opacity": 0.9,
      },
    }, "marks");
    ctx.addLayer({
      id: "lease-pt", type: "circle", source: "leases",
      filter: ["!", ["has", "point_count"]],
      // Infrastructure draws on top of the quieter categories.
      layout: { "circle-sort-key": ["-", 4, ["get", "tier"]] },
      paint: {
        "circle-color": TIER_FILL,
        "circle-radius": LEASE_RADIUS,
        "circle-opacity": dotOpacity(1),
        // Dark outline so the mark holds on cream, green and water; strength follows the category.
        "circle-stroke-color": byTier((t) => t.line),
        "circle-stroke-width": byTier((t) => t.width),
        "circle-stroke-opacity": dotOpacity(byTier((t) => t.lineOpacity)),
      },
    }, "marks");
    // Close up, infrastructure, roads and bridges and shoreline protection show their icon.
    ctx.addLayer({ id: "lease-icon", type: "symbol", source: "leases", minzoom: ICON_Z, filter: ["all", ["!", ["has", "point_count"]], HAS_ICON], layout: { "icon-image": iconImage(TIER_FILL), "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["-", 4, ["get", "tier"]] } }, "marks");
    ctx.addLayer({ id: "hl-ring", type: "circle", source: "hl", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 10, ICON_Z - 0.01, 13.5, ICON_Z, ICON_PX / 2 + 4, 15, ICON_PX / 2 + 5], "circle-color": "rgba(250,247,240,0.35)", "circle-stroke-color": "#2b2a26", "circle-stroke-width": ["case", ["==", ["get", "sel"], 1], 3, 2] } }, "ring");
    // Invisible blockers the size of each lease mark: place names slide aside or drop instead of being drawn
    // under a cluster or point.
    if (!m.hasImage("blk")) m.addImage("blk", { width: 2, height: 2, data: new Uint8Array(16) });
    const block = (id: string, filter: ExpressionSpecification, size: ExpressionSpecification, maxzoom = 24) =>
      ctx.addLayer({ id, type: "symbol", source: "leases", maxzoom, filter, layout: { "icon-image": "blk", "icon-size": size, "icon-allow-overlap": true, "icon-ignore-placement": false }, paint: { "icon-opacity": 0 } }, "ring");
    block("cluster-block", X(["has", "point_count"]), X(["interpolate", ["linear"], ["sqrt", ["get", "point_count"]], 1, 12, 10, 23, 30, 35]), 10);
    block("lease-block", X(["!", ["has", "point_count"]]), X(["interpolate", ["linear"], ["zoom"], 5, 4.5, 10, 6.5, ICON_Z - 0.01, 7, ICON_Z, atIcon(7, ICON_PX / 2 + 1), 15, atIcon(9.5, ICON_PX / 2 + 1)]));

    m.on("mouseenter", "cluster", () => ctx.pointer(true));
    m.on("mouseleave", "cluster", () => ctx.pointer(false));
    m.on("mousemove", "lease-pt", (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f || ctx.touch()) return;
      ctx.pointer(true);
      const now = ctx.state<LeasesState>() ?? EMPTY;
      const p = f.properties.p as string;
      if (now.hover !== p) ctx.emit("lease:hover", p);
      const l = byPrc.get(p);
      // The selected lease already has its popup open; no second tooltip over it.
      if (!l || now.selected === p) return ctx.tip(null);
      ctx.tip((f.geometry as GeoJSON.Point).coordinates as [number, number], `<div class="pop-body">${leaseHead(l)}</div>`, 12);
    });
    m.on("mouseleave", "lease-pt", () => {
      ctx.pointer(false);
      ctx.tip(null);
      ctx.emit("lease:hover", null);
    });
  },

  sync(ctx) {
    const m = ctx.map;
    if (!m.getSource("leases")) return;
    const st = ctx.state<LeasesState>() ?? EMPTY;
    for (const id of [...MARK_LAYERS, ...RING_LAYERS]) m.setLayoutProperty(id, "visibility", ctx.on() ? "visible" : "none");
    if (drawn.leases !== st.leases) {
      drawn.leases = st.leases;
      byPrc = new Map(st.leases.map((l) => [l.p, l]));
      (m.getSource("leases") as GeoJSONSource).setData(toGeoJSON(st.leases));
    }
    if (drawn.colorBy !== st.colorBy) {
      drawn.colorBy = st.colorBy;
      const c = st.colorBy;
      const fill = c === "era" ? ERA_EXPR : c === "type" ? TYPE_EXPR : c === "cat" ? CAT_EXPR : c === "score" ? SCORE_EXPR : TIER_FILL;
      ensureIcons(m, c);
      m.setPaintProperty("lease-pt", "circle-color", fill);
      m.setLayoutProperty("lease-icon", "icon-image", iconImage(fill));
    }
    // The ring: the selected lease (heavier) and the hovered one.
    const feats: GeoJSON.Feature[] = [];
    for (const [p, sel] of [[st.selected, 1], [st.hover, 0]] as const) {
      if (!p || (sel === 0 && p === st.selected)) continue;
      for (const pt of byPrc.get(p)?.pts ?? st.ringFor?.(p) ?? []) feats.push({ type: "Feature", geometry: { type: "Point", coordinates: pt }, properties: { sel } });
    }
    (m.getSource("hl") as GeoJSONSource).setData({ type: "FeatureCollection", features: feats });
    // The selection's card: at the marker, with its pointer; it stays open until a click elsewhere or Esc.
    // (Phones show it at the tap too; the sheet has the details.)
    const l = st.selected ? byPrc.get(st.selected) : null;
    if (!l) return ctx.unpin();
    const el = document.createElement("div");
    el.className = "pop-body";
    el.innerHTML = `<a class="pop-link" href="/lease/${encodeURIComponent(l.p)}" aria-label="Open the file for PRC ${esc(l.p)}">${leaseHead(l)}<span class="pop-hint">Open file</span></a>`;
    ctx.pin(clickedAt?.prc === l.p ? clickedAt.at : l.pts[0], el, () => ctx.emit("lease:select", null));
  },

  hits: [
    {
      layers: ["lease-pt", "cluster"],
      priority: 50,
      near: true,
      async hit(ctx, f) {
        const at = (f.geometry as GeoJSON.Point).coordinates as [number, number];
        if (f.layer.id === "cluster") {
          const z = await (ctx.map.getSource("leases") as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id);
          ctx.map.easeTo({ center: at, zoom: z + 0.2 });
          return;
        }
        const p = f.properties.p as string;
        clickedAt = { prc: p, at };
        ctx.tip(null);
        ctx.emit("lease:select", p);
      },
      describe: (_c, f) => (f.layer.id === "cluster" ? null : { title: String(f.properties.n), subtitle: `PRC ${String(f.properties.p)}`, page: `/lease/${encodeURIComponent(String(f.properties.p))}`, key: `lease:${String(f.properties.p)}` }),
    },
  ],
  clear: (ctx) => ctx.emit("lease:select", null),
};
export default leases;
