"use client";

import { ICONS } from "@/lib/theme.gen";
import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MLMap, ExpressionSpecification, MapLayerMouseEvent } from "maplibre-gl";
import { baseStyle, setTerrainOn } from "@/lib/mapStyle";
import { CA_BOUNDS, CA_PATH, v, type MaskMode } from "@/lib/config";
import type { LayerManifest, OverlayDef } from "@/lib/types";
import { LOW_PIXEL_RATIO, forcedQuality, pickQuality, pixelRatioFor, type Quality } from "@/lib/quality";
import { LayerHost, type HostInput } from "@/layers/host";
import { basemap, type Basemap } from "@/lib/basemap";

// The elevation host now answers on three names (lib/config ELEVATION_URLS): let that many downloads run at once.
maplibregl.setMaxParallelImageRequests(24);
// Served by scripts/sync-data.mjs (webpack can't bundle the v6 module worker).
maplibregl.setWorkerUrl(v("/maplibre/maplibre-gl-worker.mjs"));

export type { ColorBy } from "@/layers/leases";
export type { OgSel } from "@/layers/oilgas";
export type Bounds = [number, number, number, number];

/**
 * The map: the base style, the controls, 3D, and a host for the layer registry (layers/). It knows no layer by
 * name: which layers are on, each layer's state from the page, and what the layers report back all pass through
 * `on`, `layerState` and `onLayerEvent`.
 */
type Props = {
  /** Registry layer id -> switched on. */
  on: Record<string, boolean>;
  /** Registry layer id (or family) -> that layer's view state. Each value must keep its identity until it changes. */
  layerState: Record<string, unknown>;
  /** A layer reports a selection, a hover, what is in view ("lease:select", "land:spaces", "here", ...). */
  onLayerEvent: (layer: string, type: string, payload?: unknown) => void;
  /** The synced data manifest (which layer files this deploy has). */
  manifest: LayerManifest | null;
  /** Looks and order the reader chose for layers (lib/arrange.ts). */
  arrange?: import("@/lib/arrange").Arrangement;
  terrain: boolean;
  /** Your own overlays (OVERLAYS_DIR) and which are shown. */
  overlays: OverlayDef[];
  overlayVis: Record<string, boolean>;
  attribution: string;
  onViewport: (b: Bounds) => void;
  /** Right after the map is created, before tiles load (Home framing). */
  onCreate: (map: MLMap) => void;
  onReady: (map: MLMap) => void;
  /** Outside-California treatment. */
  mask: MaskMode;
  /** California Home button. */
  onHome: () => void;
  /** Start fresh: the small button with the zoom controls (the header's mark does the same). */
  onFresh?: () => void;
  /** Phones: no popups or hover tips (the selection shows in the sheet), and taps search a 22 px box. */
  touch?: boolean;
};

/** Map control: a California silhouette that returns to the whole state and lets go of the selection (layers and filters stay). */
class HomeControl implements maplibregl.IControl {
  private el?: HTMLDivElement;
  constructor(private onClick: () => void) {}
  onAdd() {
    const el = document.createElement("div");
    el.className = "maplibregl-ctrl maplibregl-ctrl-group ca-home";
    el.innerHTML = `<button type="button" id="map-home" title="Whole state: show all of California and clear the selection (layers and filters stay)" aria-label="Whole state: show all of California and clear the selection. Layers and filters stay as they are."><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${CA_PATH}" fill="currentColor" stroke="currentColor" stroke-width="0.8" stroke-linejoin="round"/></svg></button>`;
    el.querySelector("button")!.addEventListener("click", () => this.onClick());
    this.el = el;
    return el;
  }
  onRemove() {
    this.el?.remove();
  }
}

/** Map control: start fresh (everything that was clicked is cleared; the map stays where it is; Undo is offered). */
class FreshControl implements maplibregl.IControl {
  private el?: HTMLDivElement;
  constructor(private onClick: () => void) {}
  onAdd() {
    const el = document.createElement("div");
    el.className = "maplibregl-ctrl maplibregl-ctrl-group map-fresh";
    const i = ICONS.fresh;
    el.innerHTML = `<button type="button" id="map-fresh" title="Start fresh: clear the selection, filters and layers; the map stays here" aria-label="Start fresh: clear the selection, filters and layers; the map stays here (Shift + Esc)"><svg viewBox="${i?.view ?? "0 0 20 20"}" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i?.body ?? ""}</svg></button>`;
    el.querySelector("button")!.addEventListener("click", () => this.onClick());
    this.el = el;
    return el;
  }
  onRemove() {
    this.el?.remove();
  }
}

export default function MapView(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const popup = useRef<maplibregl.Popup | null>(null);
  const cb = useRef(props);
  cb.current = props;
  /** The layer registry's side of the map (layers/host.ts). */
  const host = useRef<LayerHost | null>(null);
  const quality = useRef<Quality>("high");
  const hostInput = useRef<HostInput | null>(null);
  /** What the registry's layers see. One object per real change, so the host can tell what moved. */
  const readInput = (): HostInput => {
    const p = cb.current;
    const prev = hostInput.current;
    if (!prev || prev.on !== p.on || prev.state !== p.layerState || prev.touch !== !!p.touch || prev.data !== p.manifest || prev.arrange !== p.arrange) hostInput.current = { on: p.on, state: p.layerState, touch: !!p.touch, data: p.manifest, quality: quality.current, arrange: p.arrange };
    return hostInput.current!;
  };

  // ---- create map once
  useEffect(() => {
    if (!el.current) return;
    let dispose: (() => void) | undefined;
    let gone = false;
    // ?basemap=own (only where a build has the California extract): the same style over our own tiles, to compare.
    // Its tiles are one PMTiles file, so the protocol must be there before the style loads.
    const base = basemap();
    const go = () => { if (!gone) dispose = create(base); };
    if (base === "own") import("pmtiles").then(({ Protocol }) => { maplibregl.addProtocol("pmtiles", new Protocol().tile); go(); });
    else go();
    return () => { gone = true; dispose?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function create(base: Basemap) {
    if (!el.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = (quality.current = pickQuality());
    // Staged start: layers the registry stages "idle" (the hillshade's elevation tiles from another host, the moving
    // water, the clouds) come once the map has first gone idle with its own shapes, marks and land.
    const style = baseStyle({ mask: cb.current.mask, seaFloor: false, staged: true, basemap: base });
    const m = new maplibregl.Map({
      pixelRatio: pixelRatioFor(q),
      container: el.current,
      style,
      bounds: CA_BOUNDS,
      renderWorldCopies: false,
      // Explorer observes the container and resizes (it re-frames Home); see onCreate.
      trackResize: false,
      maxPitch: 75,
      attributionControl: false,
      fadeDuration: reduce ? 0 : 200,
    });
    map.current = m;
    cb.current.onCreate(m);
    // Measurement hook (handoff tools): only with ?debug in the address, and always in development.
    if (process.env.NODE_ENV !== "production" || new URLSearchParams(location.search).has("debug")) (window as unknown as { __map: MLMap }).__map = m;
    m.on("error", (e) => console.warn("[map]", e.error?.message ?? e));
    // Compact (ⓘ) so credits never cover the bottom of the state; one tap opens them.
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: cb.current.attribution }), "bottom-right");
    // Top left: Home, zoom/compass, locate. The right side holds the view controls.
    m.addControl(new HomeControl(() => cb.current.onHome()), "top-left");
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-left");
    m.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: false }, trackUserLocation: false }), "top-left");
    m.addControl(new FreshControl(() => cb.current.onFresh?.()), "top-left");
    m.addControl(new maplibregl.ScaleControl({ unit: "imperial", maxWidth: 90 }), "bottom-left");
    // North-up and flat: a class the phone layout uses to put the compass away (globals.css).
    const northUp = () => el.current?.classList.toggle("north-up", Math.abs(m.getBearing()) < 0.5 && m.getPitch() < 0.5);
    m.on("rotate", northUp);
    m.on("pitch", northUp);
    northUp();
    m.getCanvas().setAttribute("aria-label", "Map of California public lands and State Lands Commission lease sites");

    m.on("load", () => {
      el.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      m.setSky({ "sky-color": "#dfe5e0", "horizon-color": "#f4efe4", "fog-color": "#f4efe4", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.25, "atmosphere-blend": 0 });

      const emitNow = () => {
        const b = m.getBounds();
        cb.current.onViewport([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
      };
      // The list hears about the view only once the map has rested for 200 ms: no React work between the
      // legs of a glide or while a pinch is still settling.
      let restTimer: ReturnType<typeof setTimeout> | null = null;
      const emit = () => {
        if (restTimer) clearTimeout(restTimer);
        restTimer = setTimeout(() => {
          restTimer = null;
          if (!m.isMoving()) emitNow();
        }, 200);
      };
      m.on("movestart", () => { if (restTimer) clearTimeout(restTimer); restTimer = null; });
      m.on("moveend", emit);
      m.once("remove", () => restTimer && clearTimeout(restTimer));
      // Esc closes the popup and clears the selection.
      // (With a file or a collection open over the map, Esc closes that first: the page handles it.)
      const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape" && !ev.shiftKey && location.pathname === "/") host.current?.clear(); };
      window.addEventListener("keydown", onKey);
      m.once("remove", () => window.removeEventListener("keydown", onKey));

      ready.current = true;
      // The registry's layers: those that come with the map now (the sea floor, lease marks, land), the rest when
      // first switched on.
      host.current = new LayerHost(m, maplibregl, readInput, (layer, type, payload) => cb.current.onLayerEvent(layer, type, payload));
      host.current.start();
      emitNow();
      syncTerrain();
      syncUserOverlays();
      cb.current.onReady(m);
      // After the first idle (when the browser is free): the layers staged "idle".
      const later = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
      m.once("idle", () => later(() => {
        if (!map.current || map.current !== m) return;
        host.current?.rest();
        // While the map rests: the next zoom level's tiles, fetched early (lib/warm.ts). Off with ?warm=0 (for measuring without it).
        if (!/[?&]warm=0/.test(location.search)) import("@/lib/warm").then(({ warmNextZoom }) => { if (map.current === m) warmNextZoom(m, () => !!cb.current.touch); });
        // A slow first two seconds (under 40 frames a second) caps the pixel ratio too, unless ?quality= says otherwise.
        if (q === "high" && !forcedQuality() && (window.devicePixelRatio || 1) > LOW_PIXEL_RATIO) {
          let frames = 0;
          const t0 = performance.now();
          const count = () => {
            frames++;
            if (performance.now() - t0 < 2000) return void requestAnimationFrame(count);
            if (frames / ((performance.now() - t0) / 1000) < 40 && map.current === m) m.setPixelRatio(LOW_PIXEL_RATIO);
          };
          requestAnimationFrame(count);
        }
      }));
    });

    return () => {
      ready.current = false;
      host.current?.destroy();
      host.current = null;
      m.remove();
      map.current = null;
    };
  }

  // ---- your own overlays (OVERLAYS_DIR): drawn above everything, added on first use
  const userAdded = useRef(new Set<string>());
  function syncUserOverlays() {
    const m = map.current;
    if (!m || !ready.current) return;
    for (const o of cb.current.overlays) {
      const on = cb.current.overlayVis[o.id] ?? o.visible;
      const src = `uo-${o.id}`;
      if (on && !userAdded.current.has(o.id)) {
        userAdded.current.add(o.id);
        m.addSource(src, { type: "geojson", data: v(o.url), attribution: o.attribution ?? undefined });
        const poly = ["==", ["geometry-type"], "Polygon"] as unknown as ExpressionSpecification;
        const line = ["any", ["==", ["geometry-type"], "LineString"], ["==", ["geometry-type"], "Polygon"]] as unknown as ExpressionSpecification;
        const pt = ["==", ["geometry-type"], "Point"] as unknown as ExpressionSpecification;
        const before = m.getLayer("slot-above-marks") ? "slot-above-marks" : undefined;
        m.addLayer({ id: `${src}-fill`, type: "fill", source: src, filter: poly, paint: { "fill-color": o.color, "fill-opacity": 0.22 } }, before);
        m.addLayer({ id: `${src}-line`, type: "line", source: src, filter: line, paint: { "line-color": o.color, "line-width": 2, "line-opacity": 0.9 } }, before);
        m.addLayer(
          {
            id: `${src}-pt`,
            type: "circle",
            source: src,
            filter: pt,
            paint: { "circle-color": o.color, "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 4.5, 12, 7], "circle-stroke-color": "#faf7f0", "circle-stroke-width": 1.8 },
          },
          before,
        );
        for (const kind of ["fill", "line", "pt"]) {
          const id = `${src}-${kind}`;
          m.on("mousemove", id, (e: MapLayerMouseEvent) => {
            const f = e.features?.[0];
            if (!f || cb.current.touch) return;
            m.getCanvas().style.cursor = "pointer";
            const p = f.properties ?? {};
            const title = p.title ?? p.name ?? o.title;
            const html = `<div style="font-size:12px;line-height:1.35;max-width:240px"><div style="font-weight:600;color:#2b2a26">${esc(String(title))}</div>${p.description ? `<div style="color:#57534a">${esc(String(p.description))}</div>` : ""}<div style="color:#736e63">${esc(o.title)}</div></div>`;
            popup.current ??= new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: "lease-tip" });
            popup.current.setLngLat(e.lngLat).setHTML(html).addTo(m);
          });
          m.on("mouseleave", id, () => {
            m.getCanvas().style.cursor = "";
            popup.current?.remove();
          });
          m.on("click", id, (e: MapLayerMouseEvent) => {
            const p = e.features?.[0]?.properties ?? {};
            if (p.prc) cb.current.onLayerEvent("overlay", "lease:select", String(p.prc));
            else if (typeof p.url === "string" && /^https?:\/\//.test(p.url)) window.open(p.url, "_blank", "noopener");
          });
        }
      }
      if (userAdded.current.has(o.id)) for (const kind of ["fill", "line", "pt"]) m.setLayoutProperty(`${src}-${kind}`, "visibility", on ? "visible" : "none");
    }
  }


  function syncTerrain() {
    const m = map.current;
    if (!m || !ready.current) return;
    setTerrainOn(m, cb.current.terrain);
  }

  useEffect(() => host.current?.update(), [props.on, props.layerState, props.manifest, props.touch, props.arrange]);
  useEffect(syncUserOverlays, [props.overlays, props.overlayVis]);
  useEffect(syncTerrain, [props.terrain]);

  // Inline position: maplibre's .maplibregl-map class sets position:relative, which would collapse it.
  return <div ref={el} style={{ position: "absolute", inset: 0 }} role="region" aria-label="Interactive map" />;
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
