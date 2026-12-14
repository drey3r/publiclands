import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import { THEME } from "./theme.gen";
import type { ExpressionSpecification } from "maplibre-gl";
import { DATA_V, ELEVATION_URL, ELEVATION_URLS, MASK_MODE, v, type MaskMode } from "./config";
import frame from "@/data/ref/ca-frame.json";
import { LAYERS } from "@/layers/registry";
import { BASEMAP_OWN_URL, type Basemap } from "./basemap";
import { slotId, type Slot } from "@/layers/types";

// Basemap: OpenFreeMap vector tiles (OpenMapTiles schema, no key).
// Terrain: AWS Open Data Terrain Tiles (Terrarium encoding), for hillshade and 3D.

/** The one elevation tileset (lib/config ELEVATION_URL): hillshade, 3D terrain, the fly-in camera and the locator's sea floor all read it. */
export const TERRARIUM = ELEVATION_URL;

export const ATTRIBUTION = [
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>',
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a>',
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>',
].join(" ");

const ATTRIBUTION_OWN = [
  '<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>',
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>',
].join(" ");

/** The map's own colours come from the theme (themes/<name>/theme.json, "map"). */
const M: { background: string; water: string; waterLine: string; waterText: string; outside: string; countyLine: string; countyName: string; label: { ink: string; soft: string; halo: string } } = THEME.map;
const C = {
  land: M.background,
  wood: "#dfe3cf",
  grass: "#e7e6d2",
  scrub: "#e9e4d1",
  sand: "#efe6d0",
  wetland: "#dce3d6",
  ice: "#f7f6f1",
  park: "#dbe2cb",
  parkLine: "#b9c4a6",
  urban: "#ece5d7",
  water: M.water,
  waterLine: M.waterLine,
  waterText: M.waterText,
  road: "#ffffff",
  roadMajor: "#e8dcc2",
  roadCase: "#d9ccb2",
  boundary: "#a59a84",
  text: M.label.soft,
  textStrong: M.label.ink,
  halo: M.label.halo,
  outside: M.outside,
  outsideLine: "#cfc6b4",
  caLine: "#8a806d",
  county: M.countyLine,
  countyText: M.countyName,
  range: "#8a7b62",
  pass: "#6f6656",
};

const FONT = ["Noto Sans Regular"];
const FONT_IT = ["Noto Sans Italic"];
const FONT_B = ["Noto Sans Bold"];
const NAME = ["coalesce", ["get", "name:en"], ["get", "name"]] as unknown as ExpressionSpecification;

/** Inside California (with its bays and coastal waters): every basemap label must be. */
const IN_CA = ["within", { type: "Polygon", coordinates: [frame.area] }] as unknown as ExpressionSpecification;
const inCA = (f?: unknown) => (f ? (["all", IN_CA, f] as unknown as ExpressionSpecification) : IN_CA);
/** Curated labels (data/ref/ca-labels.geojson): kind, and the zoom range each shows in. */
const curated = (kinds: string[]) =>
  ["all", ["match", ["get", "k"], kinds, true, false], [">=", ["zoom"], ["get", "z"]], ["<", ["zoom"], ["get", "mz"]]] as unknown as ExpressionSpecification;
/** Names the curated set already places; the basemap's copies are left out. */
const CURATED_WATER = ["Lake Tahoe", "Salton Sea", "Mono Lake", "Shasta Lake", "Clear Lake", "Lake Oroville", "Lake Almanor", "Eagle Lake", "Goose Lake", "Lake Berryessa", "Folsom Lake", "Trinity Lake", "Lake Isabella", "Honey Lake", "San Luis Reservoir", "New Melones Lake", "Don Pedro Reservoir", "Big Bear Lake", "Lake Elsinore", "Millerton Lake", "San Francisco Bay", "Monterey Bay", "San Pablo Bay", "Suisun Bay", "Humboldt Bay", "Santa Monica Bay", "San Pedro Bay", "San Diego Bay", "Tomales Bay", "Drakes Bay", "Morro Bay", "Pacific Ocean", "North Pacific Ocean"];

/**
 * Outside California, in two steps around the relief:
 *  outside-base  opaque neutral over land cover and roads (no roads or towns outside, ever)
 *  ...hillshade, major rivers and lakes are drawn here, everywhere...
 *  outside-veil  the same neutral again, mostly opaque: outside, the relief, lakes and rivers
 *                remain only as a faint landscape ("light"); fully opaque for "flat"
 * The ocean is drawn above the veil so it always reads as water.
 */
function outsideBase(): LayerSpecification {
  return { id: "outside-base", type: "fill", source: "caMask", paint: { "fill-color": C.outside, "fill-antialias": false } };
}
function outsideVeil(mode: MaskMode): LayerSpecification {
  return {
    id: "outside-veil",
    type: "fill",
    source: "caMask",
    paint: { "fill-color": C.outside, "fill-opacity": mode === "flat" ? 1 : ["interpolate", ["linear"], ["zoom"], 5, 0.62, 8, 0.56, 11, 0.44, 14, 0.38], "fill-antialias": false },
  };
}

const X = (e: unknown) => e as ExpressionSpecification;
const KIND = ["get", "kind"];
const DETAIL = ["get", "kind_detail"];
const LINE = ["==", ["geometry-type"], "LineString"];
const POLY = ["==", ["geometry-type"], "Polygon"];
const POINT = ["==", ["geometry-type"], "Point"];
const oneOf = (get: unknown, xs: string[]) => ["match", get, xs, true, false];
/**
 * The two tile schemas the style can be drawn from: where each thing lives and how it is told apart. Everything else
 * (colors, widths, zoom ranges, order) is shared, so the two basemaps differ only in their data.
 *  omt: OpenMapTiles (OpenFreeMap), the default.  own: Protomaps basemap v4 (a California extract).
 */
type Schema = {
  road: { layer: string; major: unknown; minor: unknown; bridge: unknown };
  waterway: { layer: string; all: unknown | null; river: unknown };
  water: { layer: string; ocean: unknown; inland: unknown };
  boundary: { layer: string; states: unknown };
  urban: { layer: string; filter: unknown };
  park: { layer: string; filter: unknown | null };
  waterName: { layer: string; filter: unknown | null };
  peak: { layer: string; filter: unknown };
  place: { layer: string; minor: unknown; town: unknown; city: unknown; cityRank: unknown };
  landcover: () => LayerSpecification[];
};
const landFill = (get: unknown, pairs: [string[], string][]) => X(["match", get, ...pairs.flatMap(([k, c]) => [k, c]), C.land]);
const LANDCOVER_OPACITY = X(["interpolate", ["linear"], ["zoom"], 4, 0.7, 10, 0.9]);
const OMT: Schema = {
  road: { layer: "transportation", major: oneOf(["get", "class"], ["motorway", "trunk", "primary"]), minor: oneOf(["get", "class"], ["secondary", "tertiary", "minor", "service", "track"]), bridge: ["==", ["get", "brunnel"], "bridge"] },
  waterway: { layer: "waterway", all: null, river: ["==", ["get", "class"], "river"] },
  water: { layer: "water", ocean: ["==", ["get", "class"], "ocean"], inland: ["!=", ["get", "class"], "ocean"] },
  boundary: { layer: "boundary", states: ["all", ["<=", ["coalesce", ["get", "admin_level"], 99], 4], ["!=", ["coalesce", ["get", "maritime"], 0], 1]] },
  urban: { layer: "landuse", filter: oneOf(["get", "class"], ["residential", "suburb", "neighbourhood", "commercial", "industrial", "retail"]) },
  park: { layer: "park", filter: null },
  waterName: { layer: "water_name", filter: null },
  peak: { layer: "mountain_peak", filter: ["has", "name"] },
  place: { layer: "place", minor: oneOf(["get", "class"], ["village", "hamlet", "suburb", "neighbourhood"]), town: ["==", ["get", "class"], "town"], city: ["==", ["get", "class"], "city"], cityRank: ["coalesce", ["get", "rank"], 99] },
  landcover: () => [
    { id: "landcover", type: "fill", source: "omt", "source-layer": "landcover", paint: { "fill-color": landFill(["get", "class"], [[["wood", "forest"], C.wood], [["grass", "farmland"], C.grass], [["scrub"], C.scrub], [["sand"], C.sand], [["wetland"], C.wetland], [["ice"], C.ice]]), "fill-opacity": LANDCOVER_OPACITY } },
  ],
};
const PM: Schema = {
  road: { layer: "roads", major: oneOf(DETAIL, ["motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link"]), minor: oneOf(DETAIL, ["secondary", "secondary_link", "tertiary", "tertiary_link", "residential", "unclassified", "service", "track"]), bridge: ["==", ["get", "is_bridge"], true] },
  // Seen against the extract: a river line's kind is "river" itself (kind_detail is for water polygons).
  waterway: { layer: "water", all: LINE, river: ["all", LINE, ["==", KIND, "river"]] },
  water: { layer: "water", ocean: ["all", POLY, ["==", KIND, "ocean"]], inland: ["all", POLY, ["!=", KIND, "ocean"]] },
  boundary: { layer: "boundaries", states: oneOf(KIND, ["country", "region"]) },
  urban: { layer: "landuse", filter: oneOf(KIND, ["residential", "commercial", "industrial"]) },
  park: { layer: "landuse", filter: oneOf(KIND, ["national_park", "nature_reserve", "protected_area"]) },
  waterName: { layer: "water", filter: POINT },
  peak: { layer: "pois", filter: ["all", ["==", KIND, "peak"], ["has", "name"]] },
  // Tuned against the default, side by side: the extract carries every neighbourhood and town at every zoom, where the
  // default's tiles thin them by rank. Neighbourhoods wait for zoom 13; towns show by population rank as the map closes in.
  place: { layer: "places", minor: ["any", oneOf(DETAIL, ["village", "hamlet"]), ["all", ["any", oneOf(DETAIL, ["neighbourhood", "quarter"]), ["==", KIND, "neighbourhood"]], [">=", ["zoom"], 13]]], town: ["all", ["==", DETAIL, "town"], [">=", ["coalesce", ["get", "population_rank"], 0], ["step", ["zoom"], 7, 9, 5, 10.5, 0]]], city: ["==", DETAIL, "city"], cityRank: ["-", 20, ["coalesce", ["get", "population_rank"], 0]] },
  // Land cover is its own layer up to zoom 7; from there the same classes come from land use polygons.
  landcover: () => [
    // "barren" (most of the desert at these zooms) is left the plain land colour, as on the default, which has no such
    // class statewide: tinted as sand it made the whole south-east read warmer than the default. Farmland likewise:
    // the default's statewide tiles carry none, so the Central Valley stays the plain land colour until zoom 8.
    { id: "landcover", type: "fill", source: "omt", "source-layer": "landcover", maxzoom: 8, paint: { "fill-color": landFill(KIND, [[["forest"], C.wood], [["grassland"], C.grass], [["scrub"], C.scrub], [["glacier"], C.ice]]), "fill-opacity": LANDCOVER_OPACITY } },
    { id: "landcover-near", type: "fill", source: "omt", "source-layer": "landuse", minzoom: 8, filter: X(oneOf(KIND, ["forest", "wood", "grass", "meadow", "farmland", "orchard", "scrub", "sand", "beach", "bare_rock", "wetland", "glacier"])), paint: { "fill-color": landFill(KIND, [[["forest", "wood"], C.wood], [["grass", "meadow", "farmland", "orchard"], C.grass], [["scrub"], C.scrub], [["sand", "beach", "bare_rock"], C.sand], [["wetland"], C.wetland], [["glacier"], C.ice]]), "fill-opacity": LANDCOVER_OPACITY } },
  ],
};
/** A filter, when the schema needs one. */
const flt = (f: unknown | null) => (f ? { filter: X(f) } : {});

function frameLines(S: Schema): LayerSpecification[] {
  return [
    {
      id: "outside-states",
      type: "line",
      source: "omt",
      "source-layer": S.boundary.layer,
      filter: X(S.boundary.states),
      paint: { "line-color": C.outsideLine, "line-width": 0.5, "line-opacity": 0.8 },
    },
    {
      id: "ca-outline",
      type: "line",
      source: "caBorder",
      layout: { "line-join": "round" },
      paint: {
        "line-color": C.caLine,
        "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.9, 10, 1.6],
        "line-opacity": 0.7,
      },
    },
  ];
}

function roadLayers(S: Schema, bridges: boolean): LayerSpecification[] {
  const id = (s: string) => (bridges ? `bridge-${s}` : `road-${s}`);
  const f = (cls: unknown) => (bridges ? inCA(["all", cls, S.road.bridge]) : X(cls));
  const ROAD_MAJOR = S.road.major;
  const ROAD_MINOR = S.road.minor;
  return [
    {
      id: id("major-case"),
      type: "line",
      source: "omt",
      "source-layer": S.road.layer,
      minzoom: bridges ? 9 : 6,
      filter: f(ROAD_MAJOR),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.roadCase, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.6, 10, 2.2, 14, 7], "line-opacity": 0.8 },
    },
    {
      id: id("minor"),
      type: "line",
      source: "omt",
      "source-layer": S.road.layer,
      minzoom: 10,
      filter: f(ROAD_MINOR),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.road, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.5, 14, 3], "line-opacity": 0.9 },
    },
    {
      id: id("major"),
      type: "line",
      source: "omt",
      "source-layer": S.road.layer,
      minzoom: bridges ? 9 : 6,
      filter: f(ROAD_MAJOR),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.roadMajor, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.3, 10, 1.4, 14, 5] },
    },
  ];
}

/** Anchors a place label may slide to when a lease mark or another label is in the way. */
const SLIDE = [
  "literal",
  ["center", [0, 0], "left", [0.9, 0], "right", [-0.9, 0], "top", [0, 0.8], "bottom", [0, -0.8], "left", [2.2, 0], "right", [-2.2, 0], "top", [0, 1.8], "bottom", [0, -1.8]],
] as unknown as ExpressionSpecification;

/**
 * California place names, in tiers by zoom:
 *   statewide  big cities, mountain ranges, the ocean, the largest bays and lakes
 *   ~7         towns, main rivers, more lakes and bays, smaller ranges, major passes
 *   ~9+        villages, the basemap's river and lake names, peaks
 * Lease marks sit above the labels and block them (see MapView), so labels slide aside or drop.
 */
function labelLayers(S: Schema): LayerSpecification[] {
  return [
    {
      id: "label-range",
      type: "symbol",
      source: "caLabels",
      filter: curated(["range"]),
      layout: {
        "symbol-placement": "line-center",
        "text-field": ["get", "name"],
        "text-font": FONT,
        "text-transform": "uppercase",
        "text-size": ["interpolate", ["linear"], ["zoom"], 5, 9.5, 9, 12],
        "text-letter-spacing": 0.32,
        "text-max-angle": 30,
        "text-keep-upright": true,
      },
      paint: { "text-color": C.range, "text-opacity": 0.85, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "label-river",
      type: "symbol",
      source: "caLabels",
      filter: curated(["river"]),
      layout: { "symbol-placement": "line-center", "text-field": ["get", "name"], "text-font": FONT_IT, "text-size": 10.5, "text-letter-spacing": 0.04, "text-max-angle": 35 },
      paint: { "text-color": C.waterText, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "water-name-line",
      type: "symbol",
      source: "omt",
      "source-layer": S.waterway.layer,
      minzoom: 9,
      filter: inCA(S.waterway.river),
      layout: { "symbol-placement": "line", "text-field": NAME, "text-font": FONT_IT, "text-size": 11, "text-letter-spacing": 0.05 },
      paint: { "text-color": C.waterText, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "label-water",
      type: "symbol",
      source: "caLabels",
      filter: curated(["sea", "bay", "lake"]),
      layout: {
        "text-field": ["get", "name"],
        "text-font": FONT_IT,
        "text-size": ["interpolate", ["linear"], ["zoom"], 5, ["match", ["get", "k"], "sea", 13, 10.5], 10, 13],
        "text-letter-spacing": ["match", ["get", "k"], "sea", 0.3, 0.06],
        "text-max-width": 7,
      },
      paint: { "text-color": C.waterText, "text-halo-color": "rgba(247,243,234,0.7)", "text-halo-width": 1 },
    },
    {
      id: "water-name",
      type: "symbol",
      source: "omt",
      "source-layer": S.waterName.layer,
      minzoom: 9,
      filter: inCA(S.waterName.filter ? ["all", S.waterName.filter, ["has", "name"], ["!", ["in", NAME, ["literal", CURATED_WATER]]]] : ["!", ["in", NAME, ["literal", CURATED_WATER]]]),
      layout: { "text-field": NAME, "text-font": FONT_IT, "text-size": ["interpolate", ["linear"], ["zoom"], 9, 11, 13, 13], "text-letter-spacing": 0.06, "text-max-width": 8 },
      paint: { "text-color": C.waterText, "text-halo-color": "rgba(247,243,234,0.7)", "text-halo-width": 1 },
    },
    {
      id: "label-pass",
      type: "symbol",
      source: "caLabels",
      filter: curated(["pass"]),
      layout: {
        "text-field": ["concat", "⌒ ", ["get", "name"]],
        "text-font": FONT,
        "text-size": 10,
        "text-variable-anchor-offset": ["literal", ["left", [0.4, 0], "right", [-0.4, 0], "top", [0, 0.4]]],
        "text-optional": true,
      },
      paint: { "text-color": C.pass, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "peak",
      type: "symbol",
      source: "omt",
      "source-layer": S.peak.layer,
      minzoom: 10,
      filter: inCA(S.peak.filter),
      layout: { "text-field": ["concat", "▲ ", ["get", "name"]], "text-font": FONT, "text-size": 10, "text-anchor": "top", "text-optional": true },
      paint: { "text-color": "#7c6f55", "text-halo-color": C.halo, "text-halo-width": 1 },
    },
    {
      id: "place-minor",
      type: "symbol",
      source: "omt",
      "source-layer": S.place.layer,
      minzoom: 9.5,
      filter: inCA(S.place.minor),
      layout: { "text-field": NAME, "text-font": FONT, "text-size": 11, "text-variable-anchor-offset": SLIDE },
      paint: { "text-color": C.text, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "place-town",
      type: "symbol",
      source: "omt",
      "source-layer": S.place.layer,
      minzoom: 6.5,
      filter: inCA(S.place.town),
      layout: { "text-field": NAME, "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 6.5, 10.5, 12, 13], "text-variable-anchor-offset": SLIDE },
      paint: { "text-color": C.text, "text-halo-color": C.halo, "text-halo-width": 1.3 },
    },
    {
      id: "place-city",
      type: "symbol",
      source: "omt",
      "source-layer": S.place.layer,
      minzoom: 4,
      filter: inCA(S.place.city),
      layout: {
        "text-field": NAME,
        "text-font": FONT_B,
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 10.5, 10, 15],
        "symbol-sort-key": X(S.place.cityRank),
        "text-variable-anchor-offset": SLIDE,
      },
      paint: { "text-color": C.textStrong, "text-halo-color": C.halo, "text-halo-width": 1.5 },
    },
  ];
}


/**
 * The sea floor, from the same terrain tiles (their bathymetry: ETOPO1 and GMTED): the shelf keeps
 * the plain water color, and past the shelf edge a faint translucent ink deepens whatever is beneath
 * (plain water, or the State sovereign lands tint), so Monterey Canyon and the basins off Southern
 * California read faintly without changing the tint's color on the shelf. Transparent above -150 m,
 * so land below sea level (Death Valley, -86 m; the Salton Sea floor) is never tinted.
 */
export const DEPTH_DEM_MAX_Z = 8;
function oceanDepth(): LayerSpecification {
  return {
    id: "ocean-depth",
    type: "color-relief",
    source: "depthDem",
    paint: {
      "color-relief-color": [
        "interpolate", ["linear"], ["elevation"],
        -5000, "rgba(38,70,96,0.26)",
        -3000, "rgba(38,70,96,0.22)",
        -1500, "rgba(38,70,96,0.17)",
        -600, "rgba(38,70,96,0.11)",
        -250, "rgba(38,70,96,0.05)",
        -150, "rgba(38,70,96,0)",
      ],
      "color-relief-opacity": ["interpolate", ["linear"], ["zoom"], 4, 1, 12, 0.8],
    },
  } as unknown as LayerSpecification;
}

/**
 * 3D terrain. It reads the same elevation source the hillshade already has (one set of elevation tiles for both), or
 * adds one where the style has none. While 3D is on the hillshade is drawn stronger, so slopes read when seen from the
 * side; it goes back to its calibrated strength when 3D goes off.
 */
export const TERRAIN_SOURCE = "terrainDem";
const HILLSHADE_3D = 1.7;
type TerrainMap = {
  getSource(id: string): unknown; addSource(id: string, s: any): unknown; removeSource(id: string): unknown; setTerrain(t: any): unknown; getTerrain(): unknown;
  getStyle(): { sources: Record<string, { type: string }>; layers: { id: string; type: string; paint?: Record<string, unknown> }[] };
  setPaintProperty(id: string, name: string, value: unknown): unknown;
};
const flat = new WeakMap<object, Map<string, unknown>>();
export function setTerrainOn(m: TerrainMap, on: boolean, exaggeration = 1.35, relief = true) {
  const style = m.getStyle();
  const shared = Object.entries(style.sources).find(([id, x]) => x.type === "raster-dem" && id !== TERRAIN_SOURCE)?.[0];
  const hills = style.layers.filter((l) => l.type === "hillshade");
  if (on) {
    if (m.getTerrain()) return;
    if (!shared && !m.getSource(TERRAIN_SOURCE)) m.addSource(TERRAIN_SOURCE, { type: "raster-dem", tiles: [TERRARIUM], encoding: "terrarium", tileSize: 256, maxzoom: 14 });
    m.setTerrain({ source: shared ?? TERRAIN_SOURCE, exaggeration });
    const saved = new Map<string, unknown>();
    for (const l of relief ? hills : []) {
      const base = l.paint?.["hillshade-exaggeration"] ?? 0.5;
      saved.set(l.id, base);
      m.setPaintProperty(l.id, "hillshade-exaggeration", stronger(base));
    }
    flat.set(m, saved);
  } else {
    if (m.getTerrain()) m.setTerrain(null);
    if (m.getSource(TERRAIN_SOURCE)) m.removeSource(TERRAIN_SOURCE);
    for (const [id, base] of flat.get(m) ?? []) m.setPaintProperty(id, "hillshade-exaggeration", base);
    flat.delete(m);
  }
}
/** The hillshade's strength for 3D: every stop of a zoom curve (or the plain number) scaled, capped at 0.85. */
function stronger(v: unknown): unknown {
  if (typeof v === "number") return Math.min(0.85, +(v * HILLSHADE_3D).toFixed(3));
  if (Array.isArray(v) && v[0] === "interpolate") return v.map((x, i) => (i >= 4 && i % 2 === 0 && typeof x === "number" ? Math.min(0.85, +(x * HILLSHADE_3D).toFixed(3)) : x));
  return v;
}

/**
 * A band of the drawing order (layers/types.ts Slot): the registry's style layers that belong to the first style
 * (`inBaseStyle`), then an empty, never-drawn marker layer. Layers added later go in right under their band's marker,
 * so no layer has to name another.
 */
function band(s: Slot, staged: boolean): LayerSpecification[] {
  const own = LAYERS.filter((l) => l.inBaseStyle).flatMap((l) =>
    (l.styleLayers ?? []).filter((sl) => (sl.slot ?? l.slot) === s).map(({ slot: _slot, ...spec }) => {
      // On the main map a layer staged "idle" (the hillshade) waits, hidden, for the map's first rest.
      const hide = !l.defaultOn || (staged && l.stage === "idle");
      return (hide ? { ...spec, layout: { ...(spec as { layout?: object }).layout, visibility: "none" } } : spec) as LayerSpecification;
    }),
  );
  return [...own, { id: slotId(s), type: "background", layout: { visibility: "none" }, paint: { "background-opacity": 0 } }];
}
const bands = (staged: boolean, ...ss: Slot[]) => ss.flatMap((s) => band(s, staged));
const token = (x: string) => (x === "{ELEVATION}" ? ELEVATION_URL : x.startsWith("{DATA}") ? v(x.replace("{DATA}", "/data")) : x);
/** Sources of the registry's first-style layers. */
const baseSources = () => Object.fromEntries(LAYERS.filter((l) => l.inBaseStyle).flatMap((l) => Object.entries(l.sources ?? {}).map(([id, src]) => [id, Object.fromEntries(Object.entries(src).map(([k, x]) => [k, typeof x === "string" ? token(x) : Array.isArray(x) ? x.flatMap((y) => (y === "{ELEVATION}" ? ELEVATION_URLS : [typeof y === "string" ? token(y) : y])) : x]))]))) as StyleSpecification["sources"];

/**
 * ?basemap=own only: what the California extract (cut at zoom 12) lacks beside the default, from one small file
 * (data/ref/own-basemap-extra.geojson). Below zoom 7 the cities named are the default's own statewide set, by its
 * rank (the extract's low-zoom tiles carry a different selection); from zoom 10 to 12 the extract's named peaks show
 * as they do on the default (in the extract they exist only in the zoom-12 tiles).
 */
function ownExtras(style: StyleSpecification): StyleSpecification {
  const layers = [...style.layers];
  const at = (id: string) => layers.findIndex((l) => l.id === id);
  const city = layers[at("place-city")] as (LayerSpecification & { layout?: Record<string, unknown> }) | undefined;
  if (city) {
    const { "source-layer": _sl, ...rest } = city as unknown as Record<string, unknown>;
    layers[at("place-city")] = { ...city, minzoom: 7 } as LayerSpecification;
    layers.splice(at("place-city") + 1, 0, { ...rest, id: "place-city-far", source: "ownExtra", minzoom: 4, maxzoom: 7, filter: X(["all", ["==", ["get", "kind"], "city"], ["<=", ["get", "rank"], ["step", ["zoom"], 6, 6.2, 7]]]), layout: { ...city.layout, "symbol-sort-key": X(["get", "rank"]) } } as unknown as LayerSpecification);
  }
  const peak = layers[at("peak")];
  if (peak) {
    const { "source-layer": _sl, ...rest } = peak as unknown as Record<string, unknown>;
    layers.splice(at("peak") + 1, 0, { ...rest, id: "peak-far", source: "ownExtra", minzoom: 10, maxzoom: 12, filter: X(["==", ["get", "kind"], "peak"]) } as unknown as LayerSpecification);
  }
  return { ...style, sources: { ...style.sources, ownExtra: { type: "geojson", data: v("/data/own-basemap-extra.geojson") } }, layers };
}

export function baseStyle(opts: { mask?: MaskMode; seaFloor?: boolean; staged?: boolean; basemap?: Basemap } = {}): StyleSpecification {
  const st = baseStyleOf(opts);
  return opts.basemap === "own" && !!BASEMAP_OWN_URL ? ownExtras(st) : st;
}
function baseStyleOf(opts: { mask?: MaskMode; seaFloor?: boolean; staged?: boolean; basemap?: Basemap } = {}): StyleSpecification {
  const mask = opts.mask ?? MASK_MODE;
  const own = opts.basemap === "own" && !!BASEMAP_OWN_URL;
  const S = own ? PM : OMT;
  const staged = !!opts.staged;
  return {
    version: 8,
    // Self-hosted (public/fonts: the Latin, punctuation and symbol ranges the labels use); any other range is passed
    // on to OpenFreeMap by a fallback rewrite (next.config.ts), so an unusual character still draws.
    glyphs: `${typeof window === "undefined" ? "" : location.origin}/fonts/{fontstack}/{range}.pbf${DATA_V ? `?v=${DATA_V}` : ""}`,
    sources: {
      // One source id for either basemap, so effects and layers that read the basemap's water find it under the same name.
      omt: own ? { type: "vector", url: `pmtiles://${BASEMAP_OWN_URL.startsWith("/") && typeof window !== "undefined" ? location.origin : ""}${BASEMAP_OWN_URL}`, attribution: ATTRIBUTION_OWN } : { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: ATTRIBUTION },
      // The sea floor reads its own copy of the terrain tiles, never past zoom 8. Deeper tiles are built
      // from land surveys near the coast: most carry no bathymetry (the sea is flat zero), a few do, and
      // the depth shading showed that as lighter rectangles and dark seams from zoom 9. Zoom 8 tiles
      // carry the ocean-wide bathymetry (about as fine as it is surveyed) everywhere, and scale up smoothly.
      // Only where the sea floor is shaded from terrain tiles (the lease page locator); the main map draws it from a picture.
      ...(opts.seaFloor === false ? {} : { depthDem: { type: "raster-dem", tiles: [TERRARIUM], encoding: "terrarium", tileSize: 256, maxzoom: DEPTH_DEM_MAX_Z } }),
      caMask: { type: "geojson", data: v("/data/ca-mask.geojson") },
      caBorder: { type: "geojson", data: v("/data/ca-border.geojson") },
      caLabels: { type: "geojson", data: v("/data/ca-labels.geojson") },
      ...baseSources(),
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": C.land } },
      ...S.landcover(),
      {
        id: "landuse-urban",
        type: "fill",
        source: "omt",
        "source-layer": S.urban.layer,
        filter: X(S.urban.filter),
        paint: { "fill-color": C.urban, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.4, 12, 0.8] },
      },
      { id: "park", type: "fill", source: "omt", "source-layer": S.park.layer, ...flt(S.park.filter), paint: { "fill-color": C.park, "fill-opacity": 0.55 } },
      { id: "park-outline", type: "line", source: "omt", "source-layer": S.park.layer, ...flt(S.park.filter), minzoom: 8, paint: { "line-color": C.parkLine, "line-width": 0.7, "line-opacity": 0.8 } },
      {
        id: "waterway",
        type: "line",
        source: "omt",
        "source-layer": S.waterway.layer,
        ...flt(S.waterway.all),
        paint: {
          "line-color": C.waterLine,
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, X(["case", S.waterway.river, 0.9, 0.3]), 12, X(["case", S.waterway.river, 2.2, 0.9])],
        },
      },
      // Roads sit under the water (bridges are redrawn above) and under the outside mask.
      ...roadLayers(S, false),
      outsideBase(),
      ...bands(staged, "hillshade"),
      // Major rivers again above the outside base, so they show (faintly) beyond the state line.
      {
        id: "waterway-river",
        type: "line",
        source: "omt",
        "source-layer": S.waterway.layer,
        filter: X(S.waterway.river),
        paint: { "line-color": C.waterLine, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.9, 12, 2.2] },
      },
      { id: "water", type: "fill", source: "omt", "source-layer": S.water.layer, filter: X(S.water.inland), paint: { "fill-color": C.water } },
      outsideVeil(mask),
      // Lakes and major rivers once more, part-strength: unchanged inside California (water over
      // water), muted water outside. Off for "flat".
      ...(mask === "flat"
        ? []
        : ([
            { id: "water-muted", type: "fill", source: "omt", "source-layer": S.water.layer, filter: X(S.water.inland), paint: { "fill-color": C.water, "fill-opacity": 0.55 } },
            {
              id: "waterway-river-muted",
              type: "line",
              source: "omt",
              "source-layer": S.waterway.layer,
              filter: X(S.waterway.river),
              paint: { "line-color": C.waterLine, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.9, 12, 2.2], "line-opacity": 0.5 },
            },
          ] as LayerSpecification[])),
      { id: "water-ocean", type: "fill", source: "omt", "source-layer": S.water.layer, filter: X(S.water.ocean), paint: { "fill-color": C.water } },
      ...bands(staged, "sea"),
      // The main map draws the sea floor itself (lib/seafloor.ts: smooth, banded); small maps keep this plain wash.
      ...(opts.seaFloor === false ? [] : [oceanDepth()]),
      // County lines (layers/counties) sit in "lines"; clouds are kept right under them, land in the band below.
      ...bands(staged, "land", "lines"),
      ...roadLayers(S, true),
      ...frameLines(S),
      ...bands(staged, "labels"),
      ...labelLayers(S),
      ...bands(staged, "names", "under-marks", "marks", "above-marks", "ring", "top"),
    ],
  };
}
