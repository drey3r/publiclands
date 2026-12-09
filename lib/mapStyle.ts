import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { ExpressionSpecification } from "maplibre-gl";
import { MASK_MODE, v, type MaskMode } from "./config";
import frame from "@/data/ref/ca-frame.json";
import { LAYERS } from "@/layers/registry";
import { slotId, type Slot } from "@/layers/types";

// Basemap: OpenFreeMap vector tiles (OpenMapTiles schema, no key).
// Terrain: AWS Open Data Terrain Tiles (Terrarium encoding), for hillshade and 3D.

export const TERRARIUM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

export const ATTRIBUTION = [
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>',
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a>',
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>',
].join(" ");
const TERRAIN_ATTR =
  'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">AWS Terrain Tiles</a> (USGS 3DEP, SRTM, GMTED, ETOPO1)';

const C = {
  land: "#f4efe4",
  wood: "#dfe3cf",
  grass: "#e7e6d2",
  scrub: "#e9e4d1",
  sand: "#efe6d0",
  wetland: "#dce3d6",
  ice: "#f7f6f1",
  park: "#dbe2cb",
  parkLine: "#b9c4a6",
  urban: "#ece5d7",
  water: "#b4c7d2",
  waterLine: "#98b1c0",
  waterText: "#47657a",
  road: "#ffffff",
  roadMajor: "#e8dcc2",
  roadCase: "#d9ccb2",
  boundary: "#a59a84",
  text: "#57534a",
  textStrong: "#2b2a26",
  halo: "#f7f3ea",
  outside: "#ebe7de",
  outsideLine: "#cfc6b4",
  caLine: "#8a806d",
  county: "#4d4538",
  countyText: "#7d7360",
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

function frameLines(): LayerSpecification[] {
  return [
    {
      id: "outside-states",
      type: "line",
      source: "omt",
      "source-layer": "boundary",
      filter: ["all", ["<=", ["coalesce", ["get", "admin_level"], 99], 4], ["!=", ["coalesce", ["get", "maritime"], 0], 1]],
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

const ROAD_MAJOR = ["match", ["get", "class"], ["motorway", "trunk", "primary"], true, false] as unknown as ExpressionSpecification;
const ROAD_MINOR = ["match", ["get", "class"], ["secondary", "tertiary", "minor", "service", "track"], true, false] as unknown as ExpressionSpecification;
const BRIDGE = ["==", ["get", "brunnel"], "bridge"] as unknown as ExpressionSpecification;

function roadLayers(bridges: boolean): LayerSpecification[] {
  const id = (s: string) => (bridges ? `bridge-${s}` : `road-${s}`);
  const f = (cls: ExpressionSpecification) => (bridges ? inCA(["all", cls, BRIDGE]) : cls);
  return [
    {
      id: id("major-case"),
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: bridges ? 9 : 6,
      filter: f(ROAD_MAJOR),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.roadCase, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.6, 10, 2.2, 14, 7], "line-opacity": 0.8 },
    },
    {
      id: id("minor"),
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 10,
      filter: f(ROAD_MINOR),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.road, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.5, 14, 3], "line-opacity": 0.9 },
    },
    {
      id: id("major"),
      type: "line",
      source: "omt",
      "source-layer": "transportation",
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
function labelLayers(): LayerSpecification[] {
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
      "source-layer": "waterway",
      minzoom: 9,
      filter: inCA(["==", ["get", "class"], "river"]),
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
      "source-layer": "water_name",
      minzoom: 9,
      filter: inCA(["!", ["in", NAME, ["literal", CURATED_WATER]]]),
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
      "source-layer": "mountain_peak",
      minzoom: 10,
      filter: inCA(["has", "name"]),
      layout: { "text-field": ["concat", "▲ ", ["get", "name"]], "text-font": FONT, "text-size": 10, "text-anchor": "top", "text-optional": true },
      paint: { "text-color": "#7c6f55", "text-halo-color": C.halo, "text-halo-width": 1 },
    },
    {
      id: "place-minor",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      minzoom: 9.5,
      filter: inCA(["match", ["get", "class"], ["village", "hamlet", "suburb", "neighbourhood"], true, false]),
      layout: { "text-field": NAME, "text-font": FONT, "text-size": 11, "text-variable-anchor-offset": SLIDE },
      paint: { "text-color": C.text, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "place-town",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      minzoom: 6.5,
      filter: inCA(["==", ["get", "class"], "town"]),
      layout: { "text-field": NAME, "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 6.5, 10.5, 12, 13], "text-variable-anchor-offset": SLIDE },
      paint: { "text-color": C.text, "text-halo-color": C.halo, "text-halo-width": 1.3 },
    },
    {
      id: "place-city",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      minzoom: 4,
      filter: inCA(["==", ["get", "class"], "city"]),
      layout: {
        "text-field": NAME,
        "text-font": FONT_B,
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 10.5, 10, 15],
        "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
        "text-variable-anchor-offset": SLIDE,
      },
      paint: { "text-color": C.textStrong, "text-halo-color": C.halo, "text-halo-width": 1.5 },
    },
  ];
}

/**
 * County lines, on by default ("County lines" in the Reference tab): a fine dark line that reads at
 * statewide zoom over cream land and green public land alike, thin enough not to compete with either.
 * "County names" adds the names.
 */
function countyLayers(): LayerSpecification[] {
  return [
    {
      id: "county-line",
      type: "line",
      source: "caCounties",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C.county, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 1, 8, 1.2, 12, 1.6], "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.78, 8, 0.82, 12, 0.85] },
    },
  ];
}
const countyLabel: LayerSpecification = {
  id: "county-label",
  type: "symbol",
  source: "caCountyLabels",
  layout: {
    visibility: "none",
    "text-field": ["concat", ["get", "name"], " County"],
    "text-font": FONT,
    "text-transform": "uppercase",
    "text-size": ["interpolate", ["linear"], ["zoom"], 5, 8.5, 10, 11.5],
    "text-letter-spacing": 0.14,
    "text-max-width": 7,
    "text-padding": 4,
  },
  paint: { "text-color": C.countyText, "text-halo-color": C.halo, "text-halo-width": 1.4 },
};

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
 * The 3D terrain's elevation source. Not in the base style: it is added when 3D is switched on and removed when it
 * goes off, so a flat map never loads a third copy of the elevation tiles.
 */
export const TERRAIN_SOURCE = "terrainDem";
export function setTerrainOn(m: { getSource(id: string): unknown; addSource(id: string, s: any): unknown; removeSource(id: string): unknown; setTerrain(t: any): unknown; getTerrain(): unknown }, on: boolean, exaggeration = 1.35) {
  if (on) {
    if (!m.getSource(TERRAIN_SOURCE)) m.addSource(TERRAIN_SOURCE, { type: "raster-dem", tiles: [TERRARIUM], encoding: "terrarium", tileSize: 256, maxzoom: 14 });
    if (!m.getTerrain()) m.setTerrain({ source: TERRAIN_SOURCE, exaggeration });
  } else {
    if (m.getTerrain()) m.setTerrain(null);
    if (m.getSource(TERRAIN_SOURCE)) m.removeSource(TERRAIN_SOURCE);
  }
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
/** Sources of the registry's first-style layers. */
const baseSources = () => Object.fromEntries(LAYERS.filter((l) => l.inBaseStyle).flatMap((l) => Object.entries(l.sources ?? {}).map(([id, src]) => [id, Object.fromEntries(Object.entries(src).map(([k, x]) => [k, typeof x === "string" && x.startsWith("{DATA}") ? v(x.replace("{DATA}", "/data")) : x]))]))) as StyleSpecification["sources"];

export function baseStyle(opts: { mask?: MaskMode; seaFloor?: boolean; staged?: boolean } = {}): StyleSpecification {
  const mask = opts.mask ?? MASK_MODE;
  const staged = !!opts.staged;
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: ATTRIBUTION },
      hillshadeDem: { type: "raster-dem", tiles: [TERRARIUM], encoding: "terrarium", tileSize: 256, maxzoom: 15, attribution: TERRAIN_ATTR },
      // The sea floor reads its own copy of the terrain tiles, never past zoom 8. Deeper tiles are built
      // from land surveys near the coast: most carry no bathymetry (the sea is flat zero), a few do, and
      // the depth shading showed that as lighter rectangles and dark seams from zoom 9. Zoom 8 tiles
      // carry the ocean-wide bathymetry (about as fine as it is surveyed) everywhere, and scale up smoothly.
      // Only where the sea floor is shaded from terrain tiles (the lease page locator); the main map draws it from a picture.
      ...(opts.seaFloor === false ? {} : { depthDem: { type: "raster-dem", tiles: [TERRARIUM], encoding: "terrarium", tileSize: 256, maxzoom: DEPTH_DEM_MAX_Z } }),
      caMask: { type: "geojson", data: v("/data/ca-mask.geojson") },
      caBorder: { type: "geojson", data: v("/data/ca-border.geojson") },
      caCounties: { type: "geojson", data: v("/data/ca-county-lines.geojson") },
      caCountyLabels: { type: "geojson", data: v("/data/ca-county-labels.geojson") },
      caLabels: { type: "geojson", data: v("/data/ca-labels.geojson") },
      ...baseSources(),
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": C.land } },
      {
        id: "landcover",
        type: "fill",
        source: "omt",
        "source-layer": "landcover",
        paint: {
          "fill-color": [
            "match", ["get", "class"],
            "wood", C.wood, "forest", C.wood,
            "grass", C.grass, "farmland", C.grass,
            "scrub", C.scrub,
            "sand", C.sand,
            "wetland", C.wetland,
            "ice", C.ice,
            C.land,
          ],
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.7, 10, 0.9],
        },
      },
      {
        id: "landuse-urban",
        type: "fill",
        source: "omt",
        "source-layer": "landuse",
        filter: ["match", ["get", "class"], ["residential", "suburb", "neighbourhood", "commercial", "industrial", "retail"], true, false],
        paint: { "fill-color": C.urban, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.4, 12, 0.8] },
      },
      { id: "park", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": C.park, "fill-opacity": 0.55 } },
      { id: "park-outline", type: "line", source: "omt", "source-layer": "park", minzoom: 8, paint: { "line-color": C.parkLine, "line-width": 0.7, "line-opacity": 0.8 } },
      {
        id: "waterway",
        type: "line",
        source: "omt",
        "source-layer": "waterway",
        paint: {
          "line-color": C.waterLine,
          "line-width": ["interpolate", ["linear"], ["zoom"], 6, ["match", ["get", "class"], "river", 0.9, 0.3], 12, ["match", ["get", "class"], "river", 2.2, 0.9]],
        },
      },
      // Roads sit under the water (bridges are redrawn above) and under the outside mask.
      ...roadLayers(false),
      outsideBase(),
      {
        id: "hillshade",
        type: "hillshade",
        source: "hillshadeDem",
        paint: {
          "hillshade-shadow-color": "#5a523f",
          "hillshade-highlight-color": "#fffaf0",
          "hillshade-accent-color": "#7c6f55",
          "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 4, 0.42, 10, 0.32, 14, 0.22],
          "hillshade-illumination-direction": 315,
        },
      },
      // Major rivers again above the outside base, so they show (faintly) beyond the state line.
      {
        id: "waterway-river",
        type: "line",
        source: "omt",
        "source-layer": "waterway",
        filter: ["==", ["get", "class"], "river"],
        paint: { "line-color": C.waterLine, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.9, 12, 2.2] },
      },
      { id: "water", type: "fill", source: "omt", "source-layer": "water", filter: ["!=", ["get", "class"], "ocean"], paint: { "fill-color": C.water } },
      outsideVeil(mask),
      // Lakes and major rivers once more, part-strength: unchanged inside California (water over
      // water), muted water outside. Off for "flat".
      ...(mask === "flat"
        ? []
        : ([
            { id: "water-muted", type: "fill", source: "omt", "source-layer": "water", filter: ["!=", ["get", "class"], "ocean"], paint: { "fill-color": C.water, "fill-opacity": 0.55 } },
            {
              id: "waterway-river-muted",
              type: "line",
              source: "omt",
              "source-layer": "waterway",
              filter: ["==", ["get", "class"], "river"],
              paint: { "line-color": C.waterLine, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.9, 12, 2.2], "line-opacity": 0.5 },
            },
          ] as LayerSpecification[])),
      { id: "water-ocean", type: "fill", source: "omt", "source-layer": "water", filter: ["==", ["get", "class"], "ocean"], paint: { "fill-color": C.water } },
      ...bands(staged, "sea"),
      // The main map draws the sea floor itself (lib/seafloor.ts: smooth, banded); small maps keep this plain wash.
      ...(opts.seaFloor === false ? [] : [oceanDepth()]),
      ...bands(staged, "land"),
      ...countyLayers(),
      ...bands(staged, "lines"),
      ...roadLayers(true),
      ...frameLines(),
      ...bands(staged, "labels"),
      ...labelLayers(),
      countyLabel,
      ...bands(staged, "names", "under-marks", "marks", "above-marks", "ring", "top"),
    ],
  };
}
