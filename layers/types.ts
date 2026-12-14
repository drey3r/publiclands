// The layer registry's shapes. One folder per layer under layers/: a manifest.json (this file's Manifest) and,
// when the layer needs behaviour a manifest cannot say, an index.ts exporting a LayerModule.
// docs/adding-a-layer.md walks through it.
import type * as maplibregl from "maplibre-gl";
import type { LayerSpecification, Map as MLMap, MapGeoJSONFeature, MapMouseEvent } from "maplibre-gl";
import type { LayerManifest as DataManifest } from "@/lib/types";

/** Which site a build is for. A manifest lists the builds it belongs to; other builds never bundle it. */
export type Build = "public" | "private";
/**
 * Where a layer shows in the panel: "stack" = a row in the layer stack (and in ?layers=); "reference" = a checkbox
 * on the Reference tab; "ambient" = a map effect (clouds: a switch at the foot of the panel) or no control at all; "base" = part of the basemap.
 */
export type Group = "stack" | "reference" | "ambient" | "base";
/**
 * Bands of the drawing order, bottom to top. A layer is inserted at the top of its band, so layers never name each
 * other. sea: over the ocean fill, under the sea floor · land: under county lines and every label · labels: under the
 * place names · under-marks: over the labels, under lease marks · marks · above-marks · ring (selection) · top.
 */
export type Slot = "hillshade" | "sea" | "land" | "lines" | "labels" | "names" | "under-marks" | "marks" | "above-marks" | "ring" | "top";
export const SLOTS: Slot[] = ["hillshade", "sea", "land", "lines", "labels", "names", "under-marks", "marks", "above-marks", "ring", "top"];
export const slotId = (s: Slot) => `slot-${s}`;

/** A small picture of the layer for its panel row and legend. */
export type Swatch =
  | { kind: "fill"; color: string; color2?: string; line?: string; opacity?: number }
  | { kind: "dot"; color: string; line?: string }
  | { kind: "line"; color: string; dashed?: boolean }
  | { kind: "hatch"; color: string }
  | { kind: "text"; color: string; text: string }
  | { kind: "custom"; name: string };

export type Describe = {
  /** "{name}" templates over the feature's properties. */
  title: string;
  subtitle?: string;
  /** A page for the feature, e.g. "/lease/{p}". */
  page?: string;
  /** Plain words for the source's own: each key found in the filled title or subtitle is replaced by its value ("USFWS" by the agency's name). */
  words?: Record<string, string>;
};

export type Provenance = { key: string; title: string; publisher: string | null; licence: string | null; edition: string | null; lastChecked: string | null; url: string | null; file: string | null };

/**
 * The modules of the Layers panel, in order. Leases and the infrastructure on them are the subject of the map and come
 * first; Lands, Oversight, Nature and Water are context for them. A layer names its module with `module`, so a new
 * layer lands in the right place with no panel work. A new module is one more entry here.
 * "infrastructure" has no layers of its own: its rows are the kinds of lease (pipeline, cable…), which filter Lease
 * sites. `key`: the letter that switches the whole module on and off from the keyboard.
 */
export const MODULES = ["leases", "infrastructure", "lands", "oversight", "nature", "water"] as const;
export type Module = (typeof MODULES)[number];
export const MODULE_INFO: Record<Module, { title: string; key?: string; icon: string; blurb: string }> = {
  leases: { title: "Leases", key: "L", icon: "document", blurb: "The State's leases: where they are, their status and era" },
  infrastructure: { title: "Infrastructure", key: "I", icon: "pipeline", blurb: "What each lease is for: every pipeline, every cable" },
  lands: { title: "Lands", key: "A", icon: "mountain", blurb: "Who owns the land" },
  oversight: { title: "Oversight", key: "O", icon: "compass", blurb: "The agencies with a say over a place, and county lines" },
  nature: { title: "Nature", key: "N", icon: "leaf", blurb: "Listed animals and plants, and critical habitat" },
  water: { title: "Water", key: "W", icon: "drop", blurb: "Water lines; rivers and watersheds will come here" },
};
/** Groups inside a module, in order (none at present: Leases became a module of its own). */
export const SECTIONS: Partial<Record<Module, { key: string; title: string }[]>> = {};
/** Older manifests named a fold with `panel`; this is where each fold went. */
export const LEGACY_PANEL: Record<string, { module: Module; section?: string }> = { lands: { module: "lands" }, leases: { module: "leases" }, agencies: { module: "oversight" }, designations: { module: "oversight" }, species: { module: "nature" }, water: { module: "water" }, reference: { module: "lands" } };
/**
 * What a layer is. "jurisdiction": an agency's area of authority. "designation": a protected or special area.
 * "species": a listed species' range or occurrence (the slot is here; the layers come with the species build).
 * "plain" (or left out): anything else. docs/layer-standards.md says how each kind is drawn.
 */
export type Kind = "jurisdiction" | "designation" | "species" | "plain";
/** The groups a context answer is listed under ("what applies here"). */
export const CONTEXT_GROUPS = ["agencies", "designations", "species"] as const;
export type ContextGroup = (typeof CONTEXT_GROUPS)[number];
export const CONTEXT_TITLE: Record<ContextGroup, string> = { agencies: "Oversight", designations: "Designations", species: "Nature" };
/** The heading over a context list wherever one is shown. The map's cautions are on the Disclaimers page, not on cards. */
export const CONTEXT_HEADING = "Oversight";
/** Who an area of authority belongs to. `name` and `url` may be "{property}" templates filled per feature when the layer is built. */
export type Agency = { name: string; role: string; url: string; boundary: string };
/** One line of a context answer. */
export type ContextItem = { layer: string; layerTitle: string; group: ContextGroup; name: string; role?: string; url?: string | null; rel: "in" | "edge"; boundary?: string };

export type Manifest = {
  id: string;
  title: string;
  group: Group;
  /** The module of the Layers panel it is listed in: leases, lands, oversight, nature or water. Left out: Lands. (Older values are still read: "base", and "lands" with section "leases".) */
  module?: Module | "base";
  /** A group inside its module (no module has groups at present; an older "leases" in Lands is read as the Leases module). */
  section?: string;
  /** Older name for the fold (still read: LEGACY_PANEL). */
  panel?: string;
  kind?: Kind;
  /** Position in its panel group (low first). */
  order: number;
  /** The zooms it draws at, [from, to]. Required for jurisdictions, designations and species. */
  zoom?: [number, number];
  /** A jurisdiction's agency: name, a one-line plain description of what it regulates or permits, website, boundary source. */
  agency?: Agency;
  /**
   * Marks a polygon layer as context: it answers "what applies here" for a tap, a lease, a land unit, whether or not
   * it is switched on. `file` is the simplified shapes in the layer's data/ folder (written by `npm run layer:new`);
   * `edge` is how near the line, in metres, a place is said to be "at the edge of" rather than in or out.
   */
  context?: { group: ContextGroup; file: string; edge: number };
  /**
   * A boundary's names: `lines` is the smoothed copy of the boundary the names follow (two levels of detail), `source`
   * and `layer` the empty source and the symbol layer the placed names are drawn through, `from` the first zoom with
   * names, `every` the pixels of line per name (lib/boundary-names.ts).
   */
  names?: { lines: string; source: string; layer: string; from: number; every?: number; max?: number };
  /** Limits the registry test holds the layer to: bytes per tile, bytes in all, milliseconds added to a frame. */
  budget?: { tileBytes: number; bytes: number; drawMs: number; /** Its context shapes, if it may exceed the usual 600 kB (critical habitat: a regulatory boundary wants finer answers). */ contextBytes?: number };
  /** A light diagonal hatch, available to this layer's fills as the pattern "hatch:<id>" (designations). */
  hatch?: { color: string; gap?: number };
  /** Rank inside a drawing band (higher draws on top). Defaults to `order`. */
  z?: number;
  /** Name in the address: ?layers= for the stack, ?ref= for the rest. Defaults to the id. */
  urlName?: string;
  /** Older names still accepted in ?layers= (e.g. "spaces" for all public land). */
  urlAliases?: string[];
  /** Its own address parameter instead (county lines: ?counties=0). `on`/`off` are the values written; null = left out. */
  urlParam?: { name: string; on: string | null; off: string | null };
  defaultOn: boolean;
  /** No control: always on (hillshade, the ocean). */
  fixed?: boolean;
  /** Added with the map even while switched off (hidden), so switching on is instant. */
  preload?: boolean;
  builds: Build[];
  /** Tooltip on the panel row. */
  note?: string;
  /** Shown in place of a count on the panel row ("Reference"). */
  status?: string;
  swatch?: Swatch;
  legend?: { swatch: Swatch; label: string }[];
  /**
   * Sources by id. URLs may use {LAYER} (this layer's own data/ folder), {DATA} (this deploy's /data, versioned),
   * {TILES} (the tile host setting) and {ELEVATION} (the elevation tiles).
   */
  sources?: Record<string, Record<string, unknown>>;
  styleLayers?: (LayerSpecification & { slot?: Slot })[];
  /** Band the style layers go in (a style layer may name its own). */
  slot?: Slot;
  /** The style layers are part of the first style (no flash, also on the small locator map). */
  inBaseStyle?: boolean;
  /** "load": with the map; "idle": after the map has first rested (effects and elevation come second). */
  stage?: "load" | "idle";
  /** Fetched and added the first time it is switched on. Default-on layers are bundled. */
  lazy?: boolean;
  /** Has an index.ts (set by the generator). */
  code?: boolean;
  /** Rows that share one drawing (public land: three rows, one tileset): the family's name and this row's part of it. */
  family?: string;
  member?: string;
  /** The left-hand list this layer feeds, and that list's tab name. */
  list?: { tab: string; label: string };
  /** Only offered when the synced data manifest (public/data/layers/manifest.json) lists this file. */
  requires?: string;
  /** Style layers a tap or hover answers from, and the order taps are tried in (high first). */
  interactive?: { layers: string[]; priority: number; near?: boolean };
  describe?: Describe;
  /** Property names offered to the search index (scripts/build-search.mjs) with the describe block. */
  searchable?: { file?: string; text: string[] };
  precision?: string;
  /**
   * A front door for the layer's named features: a tile on /explore and a home page at `path` listing every item as a
   * card (name, a few facts, Open page, Map). `item` is the address prefix of an item's own page, `one` the word for
   * one item, `facts` which facts a card shows (area, region, leases, species, website). `hub: false` keeps it off
   * the hub (two layers that share one home). docs/layer-standards.md, "Home pages".
   */
  home?: { title: string; path: string; item: string; one: string; blurb: string; facts?: string[]; hub?: boolean };
  /** Keys in data/catalog.json. */
  catalog?: string[];
  quality?: { low?: { hide?: string[] } };
};

/** A name on the map that was tapped: a boundary's name, a county's, or a label of the background map (a peak, a lake, a town). */
export type NameHit = { /** The registry layer whose name it is (a boundary layer), if any. */ layer?: string; /** The kind of landmark, for a background label (places/kinds.json). */ landmark?: string; text: string; at: [number, number]; /** Metres, where the background map has it (peaks). */ ele?: number };
/** What a tap found, for the "what is here" answer. */
export type HereItem = { layer: string; layerTitle: string; title: string; subtitle?: string; page?: string; key: string; precision?: string };

/** What the map host gives a layer's code. */
export type Ctx<S = unknown> = {
  id: string;
  manifest: Manifest;
  map: MLMap;
  gl: typeof maplibregl;
  /** The style layer id to insert before, for a band (its marker). Prefer addLayer. */
  slot(s: Slot): string | undefined;
  /**
   * Add a style layer in a band. Within a band, layers stack by their manifest's `z` (higher on top), whichever
   * loaded first; equal `z` stacks in the order added.
   */
  addLayer(spec: maplibregl.AddLayerObject, s: Slot): void;
  /** Resolves {DATA} and {TILES} and adds the deploy's version to local files. */
  url(u: string): string;
  /** Is this layer (or another, by id) switched on. */
  on(id?: string): boolean;
  /** This layer's view state from the page (filters, selection, data), or another layer's. */
  state<T = S>(id?: string): T | undefined;
  /** Tell the page something happened (a selection, a hover, a list of what is in view). */
  emit(type: string, payload?: unknown): void;
  touch(): boolean;
  quality(): "high" | "low";
  /** The shared hover tip; null removes it. */
  tip(at: maplibregl.LngLatLike | null, html?: string, offset?: number): void;
  /** The map has rested once since it loaded (effects may start). */
  rested(): boolean;
  pointer(on: boolean): void;
  /** The selection's popup (one at a time, owned by the layer that opened it). */
  pin(at: [number, number], el: HTMLElement, onClose: () => void): void;
  unpin(): void;
  dataManifest(): DataManifest | null;
  /** Registers the pmtiles:// protocol (once). */
  pmtiles(): Promise<void>;
  /** Ask for sync() again (after an async load). */
  resync(): void;
  /** The look the reader gave this layer (or another row, by id): quiet, strong, or none for the calibrated look. */
  look(id?: string): "quiet" | "strong" | undefined;
};

export type HitGroup = {
  layers: string[];
  /** Taps are offered to groups from the highest priority down; the first group with a feature takes it. */
  priority: number;
  /** On phones, also the nearest point feature within the finger's 22 px box. `always`: on desktop too (0 px). */
  near?: boolean;
  /** Return false to pass the tap on. */
  hit(ctx: Ctx, f: MapGeoJSONFeature, e: MapMouseEvent): void | boolean | Promise<void | boolean>;
  /** The "what is here" line for a feature of this group. */
  describe?(ctx: Ctx, f: MapGeoJSONFeature): Omit<HereItem, "layer" | "layerTitle"> | null;
};

export type LayerModule = {
  /** A manifest layer's placed names, once added (lib/boundary-names.ts). */
  names?(): unknown;
  /** Add sources, images and style layers. Called once, the first time the layer is on (or at its stage). */
  add(ctx: Ctx): void | Promise<void>;
  /** Apply on/off and the page's state. Called after add and on every change. */
  sync?(ctx: Ctx): void;
  /** The map has first rested: start what was waiting for that (effects). Only layers already added are told. */
  rest?(ctx: Ctx): void;
  hits?: HitGroup[];
  /** A tap on empty map (nothing hit anywhere). */
  clear?(ctx: Ctx): void;
  destroy?(ctx: Ctx): void;
};
