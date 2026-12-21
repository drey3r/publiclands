"use client";

import { setAddress } from "@/lib/address";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { Map as MLMap } from "maplibre-gl";
import { ABOUT_URL, BACK_LABEL, BACK_URL, COVER, DISCLAIMER, REPO_URL, STORIES, maskFrom, v, type MaskMode } from "@/lib/config";
import "./cover/stage.css";
import type { CoverChoice, CoverModule } from "./cover/Cover";
import { EMPTY, EXPLORE_KINDS, activeCount, applyFilters, fromQuery, inBounds, kindCounts, sortForList, toQuery, type ExploreKind, type Filters } from "@/lib/filters";
import { allKinds, forgetKinds, isOnlyKind, kindsFiltered, kindsOn, onlyKind, switchKinds, toggleKind, withKinds } from "@/lib/kinds";
import type { LayerManifest, LeasesPayload, MiniLease, OverlayDef } from "@/lib/types";
import { LeaseCard } from "./LeaseCard";
import { MapControls, type PanelModule } from "./MapControls";
import { forgetModules, isAside, layersOf, switchModule } from "@/lib/modules";
import { ContextList, PlusRow } from "./ContextList";
import { contextAt, loadSites, warmContext } from "@/lib/context";
import { resolveSite, type SiteFile } from "@/lib/context-shared";
import { Swatch } from "./Swatch";
import { BY_MODULE, LAYERS, PROVENANCE, STACK, defaultsOn, layerById, onFromQuery, onToQuery, type OnState } from "@/layers/registry";
import { PRESETS, presetByKey, presetOn } from "@/layers/presets";
import type { LeasesState } from "@/layers/leases";
import { LAND_FAMILY, placeExtent as landExtent, type LandState } from "@/layers/_land/land";
import type { OgState } from "@/layers/oilgas";
import { MODULES, MODULE_INFO, type ContextItem, type HereItem, type NameHit } from "@/layers/types";
import { NameCard } from "./NameCard";
import { MapCard } from "./MapCard";
import { setCardCover } from "@/lib/card-place";
import { SheetCtx, type SheetApi } from "./sheet/ctx";
import { BROWSE_PARAMS, hereNow } from "./home/PlaceHome";
import { Icon } from "./icons";
import { LOGO, THEME } from "@/lib/theme.gen";
import { NatureGlyph } from "./NatureGlyph";
import { loadPlaces, type PlaceLite } from "@/lib/places";
import { highlightPlace } from "@/lib/place-highlight";
import { LAND, NONPROFIT_COLOR, landOf, type LandKey } from "@/lib/legend";
import { PlaceCard, type Place } from "./PlaceCard";
import { SearchBox, type Suggestion } from "./SearchBox";
import { FixtureBadge } from "./ui";
import { MobileSheet } from "./MobileSheet";
import { saveView, savedViewFor } from "@/lib/mapReturn";
import { loadSearch, unitById, unitLink } from "@/lib/search";
import { chips, speciesById, type Species } from "@/lib/species";
import { natureInView, type NatureRow } from "@/lib/nature-view";
import { CALIBRATED, arrangeFromQuery, arrangeToQuery, isCalibrated, myViews, nextLook, rememberArrangement, removeMyView, saveMyView, savedArrangement, type Arrangement, type MyView } from "@/lib/arrange";
import type { SpeciesState } from "@/layers/_species/species";
import speciesCounts from "@/data/species/counts.json";
import delisted from "@/data/species/delisted.json";
import type { Bounds, ColorBy } from "./MapView";
import type * as maplibregl from "maplibre-gl";
import { AUTO_PITCH, AUTO_ZOOM, bearingWithin, type Camera, type CameraOverride } from "@/lib/camera";
import { homeCamera, limitToHome, roomBeside } from "@/lib/home";
import { GLYPH, MARK_GLYPH } from "@/lib/icons";
import { LABEL, MARK, OG_BASE, OG_DEFAULT, OG_FRAME, WELL_GROUPS, footprintWatch, isWatchedLease, leaseWatch, wellWatch, type FormerLease, type Footprint, type OgPart, type OgRecord, type Terminal, type WatchKey, type Well, type WellGroup } from "@/lib/oilgas";
import type { OgData } from "@/layers/oilgas";
import type { OgSel } from "./MapView";
import { MarkIcon } from "./KindIcon";
import { FootprintCard, FormerTable, OgKey, TerminalCard, WatchSummary, WatersKey, WatersSwatch, WellCard, WellDot, recordsFor } from "./OgPanel";

// The Nature tab: its list, cards and drawings are fetched the first time the tab is opened.
const SpeciesPanel = dynamic(() => import("./SpeciesPanel"), { ssr: false, loading: () => <div className="card h-[120px] animate-pulse bg-sand/40" /> });
// A picked species' card: it draws the creature, so it brings the studio's drawing code. Fetched when first needed,
// not with the page (it added about 70 kB to the first script and a tenth of a second on a phone).
const SpeciesCard = dynamic(() => import("./SpeciesCard").then((m) => m.SpeciesCard), { ssr: false, loading: () => <div className="h-[150px] animate-pulse rounded-xl bg-sand/40" /> });
// The phone sheet's Nature list (what is in view): it draws each row's creature, so it comes with the studio too.
const NatureList = dynamic(() => import("./NatureList"), { ssr: false, loading: () => <div className="card h-[120px] animate-pulse bg-sand/40" /> });
// The cover (the front panel at the bare address) is its own piece of script, fetched only when it is shown.
const Cover = dynamic(() => import("./cover/Cover"), { ssr: false });
/** Where the cover is: up over the map, lifting away, the instruments arriving, or gone (the map as it always was). */
type CoverStage = "up" | "leaving" | "arriving" | "off";
const coverUp = () => typeof document !== "undefined" && !!document.documentElement.dataset.coverStage;
const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="absolute inset-0 animate-pulse bg-sand" /> });

// (36, not 40: with the Leases module open in the layers panel the default page stays under its element budget.)
const PAGE = 36;
/** Public land's three rows of the layer stack (layers/state, federal, local). */
const LAND_KEYS = LAYERS.filter((l) => l.family === LAND_FAMILY).map((l) => l.id as LandKey);
/** A list tab's name, from the manifest of a layer that feeds it (its "list" block). */
const listLabel = (tab: string, fallback: string) => LAYERS.find((l) => l.list?.tab === tab)?.list?.label ?? fallback;
type Sheet = "peek" | "half" | "full";
/** Left panel: one list at a time (?tab=). Oil & gas appears while that family is on. */
type ListTab = "leases" | "lands" | "oilgas" | "species";
const LIST_TABS: ListTab[] = ["leases", "lands", "oilgas", "species"];
/** The two species area layers: one row each, by kingdom (a animal, p plant). */
const SPECIES_LAYER = { a: "species-animals", p: "species-plants" } as const;
const HAS_NATURE = BY_MODULE.some((g) => g.module === "nature");

/** Is the screen phone-sized; null until the page has mounted and can tell. */
function useIsMobileKnown() {
  const [m, setM] = useState<boolean | null>(null);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 767px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return m;
}

/** Width the view panel takes on the right of the map, plus a margin (desktop). */
const VIEW_W = 296;
/** Zoom levels past the statewide view at which the map counts as "zoomed in" (the Layers panel may then run to the foot of the map). */
const PAST_STATE = 0.3;
/** Bottom-sheet height at peek on phones: the handle and one summary line. */
const PEEK = 72;
/** A tap on the map: where, what the layers that are on found under it, whether one of them took it as a selection, and the nearest named place. */
type Here = { at: [number, number]; items: HereItem[]; taken: boolean; near?: string | null; /** A name was tapped (a county, an agency area, a peak): its card shows instead. */ name?: NameHit | null; /** The name came from an Oversight row, not from a label. */ byName?: boolean };
function viewPanelRight() {
  const el = document.getElementById("view-panel");
  const host = el?.parentElement;
  // Collapsed to a bar (small map, or by hand): it sits over Nevada's top corner; don't reserve a column.
  if (el?.dataset.compact || (host && (host.clientWidth < 760 || host.clientHeight < 540))) return 28;
  const w = el && el.offsetParent ? el.getBoundingClientRect().width : VIEW_W;
  return Math.round(w + 28);
}

/** The camera in the address: ?view=lat,lng,zoom[,bearing,pitch]. Written once the visitor has left Home. */
const viewToParam = (m: MLMap) => {
  const c = m.getCenter();
  const r = (n: number, d: number) => String(+n.toFixed(d));
  return [r(c.lat, 4), r(c.lng, 4), r(m.getZoom(), 2), r(m.getBearing(), 0), r(m.getPitch(), 0)].join(",");
};
const viewFromParam = (raw: string | null) => {
  const n = (raw ?? "").split(",").map(Number);
  if (n.length < 3 || n.some((x) => !Number.isFinite(x)) || Math.abs(n[0]) > 90 || Math.abs(n[1]) > 180) return null;
  return { q: "", center: [n[1], n[0]] as [number, number], zoom: n[2], bearing: n[3] ?? 0, pitch: n[4] ?? 0 };
};

/** A home page's name from its address ("/counties", "/agencies/water-boards", "/species"). */
const backTitle = (from: string) => { const p = from.split("?")[0]; return p === "/species" ? "Nature" : p === "/explore" ? "Explore" : LAYERS.find((l) => l.home?.path === p)?.home?.title ?? "the list"; };
const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function bboxOf(geom: GeoJSON.Geometry): [number, number, number, number] {
  let b: [number, number, number, number] = [180, 90, -180, -90];
  const walk = (c: unknown): void => {
    if (typeof (c as number[])[0] === "number") {
      const [x, y] = c as number[];
      b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
    } else (c as unknown[]).forEach(walk);
  };
  if ("coordinates" in geom) walk(geom.coordinates);
  return b;
}

/** Addresses that are the map itself with something open over it (app/(map)): a link to one never leaves the map. */
const IN_MAP = /^\/($|lease\/|species(\/|$)|county\/|agency\/|agencies\/|counties$|explore$|leases$)/;
type Route = { type: "file"; kind: string; id: string } | { type: "browse" } | null;
const routeOf = (pathname: string): Route => {
  const seg = pathname.split("/").filter(Boolean);
  if (!seg.length) return null;
  if (seg.length >= 2 && ["lease", "species", "county", "agency"].includes(seg[0])) return { type: "file", kind: seg[0], id: decodeURIComponent(seg[1]) };
  return { type: "browse" };
};
/** What Start fresh put away, for Undo. */
type Snapshot = { show: OnState; filters: Filters; openOnly: boolean; colorBy: ColorBy; terrain: boolean; arrange: Arrangement; tab: ListTab; selected: string | null; selPlace: Place | null; species: Species | null; here: Here | null; ogSel: OgSel | null; ogParts: Record<OgPart, boolean>; from: string | null; path: string; cam: { center: [number, number]; zoom: number; pitch: number; bearing: number } | null };

export default function Explorer({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const route = useMemo(() => routeOf(pathname), [pathname]);
  /**
   * A file that was just asked for: its sheet opens at once with the item's name, and the file itself replaces that
   * when the server's answer arrives (a lease not yet built takes most of a second on its first request).
   */
  const [pending, setPending] = useState<{ path: string; tab: string; title: string } | null>(null);
  const waiting = !!pending && pending.path !== pathname;
  useEffect(() => { if (!pending) return; if (pending.path === pathname) { setPending(null); return; } const t = setTimeout(() => setPending(null), 12000); return () => clearTimeout(t); }, [pending, pathname]);
  const fileOpen = route?.type === "file" || waiting;
  const browseOpen = route?.type === "browse";
  /** A file may cover the right panel too. */
  const [wide, setWide] = useState(false);
  /** The map area's width, for the file sheet's own (it always leaves a strip of map). */
  const [mapW, setMapW] = useState(0);
  const mapBox = useRef<HTMLDivElement>(null);
  /** Start fresh: what was put away (Undo for a few seconds), and a key that empties the panels' own search boxes. */
  const [undo, setUndo] = useState<Snapshot | null>(null);
  const [freshKey, setFreshKey] = useState(0);
  const [data, setData] = useState<LeasesPayload | null>(null);
  const [manifest, setManifest] = useState<LayerManifest | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<OverlayDef[]>([]);
  const [overlayVis, setOverlayVis] = useState<Record<string, boolean>>({});

  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<string | null>(null);
  /** The public-land unit selected on the map or in the list (its card is pinned to the top of Public lands). */
  const [selPlace, setSelPlace] = useState<Place | null>(null);
  const [tab, setTab] = useState<ListTab>("leases");
  /** Lease chosen by search or link: its card is pinned to the top of the list. */
  const [pinned, setPinned] = useState<string | null>(null);
  /** ?prc= that isn't in the lease layer. */
  const [missingPrc, setMissingPrc] = useState<string | null>(null);
  /** Public spaces arrive from map tiles; until the first batch, counts read "Loading". */
  const [spacesReady, setSpacesReady] = useState(false);
  const [colorBy, setColorBy] = useState<ColorBy>("lease");
  const [terrain, setTerrain] = useState(false);
  const [cloudsAt, setCloudsAt] = useState<string | null>(null);
  /** What a tap found under it, from every layer that is on ("what is here"). */
  const [here, setHere] = useState<Here | null>(null);
  /** Oversight at that tap (agencies, designations, species), from the context layers, on or off. */
  const [hereCtx, setHereCtx] = useState<{ items: ContextItem[]; ms: number; wait: number } | null>(null);
  const hereKey = useRef("");
  /** Land units' context (public/data/context/units.json), fetched when the Public lands list is first shown. */
  const [unitsCtx, setUnitsCtx] = useState<SiteFile | null>(null);
  /** The camera as written in the address (null at Home). */
  const [viewStr, setViewStr] = useState<string | null>(null);
  /** Every switchable layer of the registry (layers/): the stack, the reference layers, the clouds. */
  const [show, setShow] = useState<OnState>(() => defaultsOn());
  /** "Parks only": public land CPAD marks Open Access. */
  const [openOnly, setOpenOnly] = useState(false);
  // ?panelw=520 tries another left-panel width (for choosing one).
  const [panelW] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const n = Number(new URLSearchParams(window.location.search).get("panelw"));
    return n >= 280 && n <= 800 ? n : null;
  });
  const [limit, setLimit] = useState(PAGE);
  const [introOpen, setIntroOpen] = useState(false);
  const [sheet, setSheet] = useState<Sheet>("peek");
  const sheetRef = useRef<Sheet>("peek");
  sheetRef.current = sheet;
  /** Phones: the Layers sheet (every map control) replaces the list sheet while open. */
  const [layersOpen, setLayersOpen] = useState(false);
  const [layersPos, setLayersPos] = useState<Sheet>("half");
  /** The Layers sheet's middle height: as tall as its six modules, so all of them show without scrolling when it opens. */
  const [layersHalf, setLayersHalf] = useState<number | null>(null);
  const sheetVisible = useRef(PEEK);
  const onSheetVisible = useCallback((px: number) => { sheetVisible.current = px; setCardCover({ bottom: px + 8 }); }, []);
  const mobileKnown = useIsMobileKnown();
  const mobile = mobileKnown === true;
  useEffect(() => {
    if (!mobile || !layersOpen) return;
    // Measured once the sheet has drawn its modules (all closed when it opens).
    const id = requestAnimationFrame(() => {
      const mods = document.querySelectorAll("#layer-modules [data-module]");
      const last = mods[mods.length - 1], sheetEl = last?.closest("[role=region]");
      if (last && sheetEl) setLayersHalf(Math.ceil(last.getBoundingClientRect().bottom - sheetEl.getBoundingClientRect().top) + 12);
    });
    return () => cancelAnimationFrame(id);
  }, [mobile, layersOpen]);
  const [findParam, setFindParam] = useState<string | null>(null);
  // ---- the cover (components/cover). Its stage is written on <html> (components/cover/stage.css lays the
  // instruments out from it, and the page's first paint already has it: app/layout.tsx) and mirrored here.
  const [cover, setCover] = useState<CoverStage>("off");
  /**
   * The mist over the map on first arrival (stage.css, #cover-mist): the panel is there first and the map comes into
   * focus behind it once it has drawn. "on" from the page's first paint, "clearing" while it lifts, then gone for good.
   * It only ever lies over the map: nothing waits for it, and Explore works through it.
   */
  const [mist, setMist] = useState<"on" | "clearing" | "off">(COVER ? "on" : "off");
  const liftMist = useCallback(() => setMist((v) => (v === "on" ? "clearing" : v)), []);
  useEffect(() => {
    if (mist === "on") { const t = window.setTimeout(liftMist, 8000); return () => window.clearTimeout(t); } // a map that never draws: no fog for ever
    if (mist === "clearing") { const t = window.setTimeout(() => setMist("off"), 1300); return () => window.clearTimeout(t); }
  }, [mist, liftMist]);
  /** "Front" (the way back to the cover), for the pieces of the page drawn before it is defined. */
  const toFrontRef = useRef<() => void>(() => {});
  /** The next resize is the cover's doing: the map keeps its place on the screen through it. */
  const holdStill = useRef(false);
  const stageTo = useCallback((s: CoverStage) => {
    const el = document.documentElement;
    const was = el.dataset.coverStage ?? "off";
    if ((was === "off") !== (s === "off")) holdStill.current = true;
    if (s === "off") delete el.dataset.coverStage;
    else { el.style.setProperty("--cover-head", `${document.getElementById("site-header")?.offsetHeight ?? 0}px`); el.dataset.coverStage = s; }
    setCover(s);
  }, []);
  // Read before the map mounts: ?mask=fade|blank|outline compares outside-California treatments.
  const [mask] = useState<MaskMode>(() => (typeof window === "undefined" ? maskFrom(null) : maskFrom(new URLSearchParams(window.location.search).get("mask"))));
  const map = useRef<MLMap | null>(null);
  /** The map, once it exists (for the cards that open on it). */
  const [mapObj, setMapObj] = useState<MLMap | null>(null);
  const initial = useRef<URLSearchParams | null>(null);
  /** A return from a lease page: "pending" until the saved camera is applied, then "done" (or "none"). */
  const restored = useRef<"pending" | "done" | "none">("none");
  /** The address as loaded (before the page rewrites it), to recognise a return from a lease page. */
  const initialSearch = useRef("");
  const backView = useRef<ReturnType<typeof savedViewFor>>(null);
  // ---- State oil & gas (fetched the first time the family is switched on)
  const [ogParts, setOgParts] = useState<Record<OgPart, boolean>>({ ...OG_DEFAULT });
  const [ogSel, setOgSel] = useState<OgSel | null>(null);
  /** One species shown alone on the map (its area, stronger), from the Species list, a card or a creature. */
  const [species, setSpecies] = useState<Species | null>(null);
  /** The place whose card is open (a county, an agency area): outlined on the map and named in the address (?select=). */
  const [placeSel, setPlaceSel] = useState<PlaceLite | null>(null);
  /** The home page the reader came from (?from=): the map offers the way back to it until dismissed. */
  const [from, setFrom] = useState<string | null>(null);
  /** Layers switched on only to show a selection that came by address or card; they go back off when it is cleared. */
  const visit = useRef<string[]>([]);
  /** How the reader arranged the layers: quieter or stronger, and which were brought to the front. Kept in the address and on the device. */
  const [arrange, setArrange] = useState<Arrangement>(CALIBRATED);
  const [mine, setMine] = useState<MyView[]>([]);
  const [og, setOg] = useState<{ data: OgData; former: FormerLease[]; records: Record<string, OgRecord[]>; terminalsCaveat: string } | null>(null);
  const ogLoading = useRef(false);

  // ---- load data
  useEffect(() => {
    initial.current = new URLSearchParams(window.location.search);
    initialSearch.current = window.location.search;
    // The bare address: the cover is up (the page was painted that way). Anything else opens as the map always has.
    if (COVER && coverUp()) stageTo("up");
    else { delete document.documentElement.dataset.coverStage; setMist("off"); }
    // A return from a lease page (the saved camera), or a shared link that carries its view.
    backView.current = savedViewFor(window.location.search) ?? viewFromParam(initial.current.get("view"));
    if (backView.current) restored.current = "pending";
    if (initial.current.get("3d") === "1") setTerrain(true);
    // A shared link's selected land unit (?place=<id>) or oil and gas item (?og=<kind>:<id>).
    const place0 = initial.current.get("place");
    if (place0) loadSearch().then((ix) => { const pl = ix && unitById(ix, place0); if (pl) selectPlaceRef.current(pl, { fit: !backView.current }); });
    const og0 = initial.current.get("og")?.split(":");
    if (og0?.length === 2 && ["well", "terminal", "footprint"].includes(og0[0])) setOgSel({ kind: og0[0] as OgSel["kind"], id: og0[1] });
    // A shared link's species (?species=<id>): its area alone, its layer switched on.
    const sp0 = initial.current.get("species");
    if (sp0) speciesById(sp0).then((s) => s && selectSpeciesRef.current(s, { fit: !backView.current, tab: false }));
    // ?select=species:<id> | county:<slug> | agency:<slug>: the item selected and outlined as if it had been tapped
    // (its layer on, the view fitted, its card open). ?from=<home page> offers the way back.
    const sel0 = (initial.current.get("select") ?? "").split(":");
    const from0 = initial.current.get("from");
    if (from0 && from0.startsWith("/") && !from0.startsWith("//")) setFrom(from0);
    if (sel0.length === 2 && sel0[0] === "species") speciesById(sel0[1]).then((s) => s && selectSpeciesRef.current(s, { fit: !backView.current, visit: true }));
    else if (sel0.length === 2 && (sel0[0] === "county" || sel0[0] === "agency")) loadPlaces().then((ps) => { const p = ps.find((x) => x.href === `/${sel0[0]}/${sel0[1]}`); if (p) openPlaceRef.current(p, !backView.current); });
    // The arrangement: the link's own, else the one this device remembers.
    setArrange(arrangeFromQuery(initial.current) ?? savedArrangement() ?? CALIBRATED);
    setMine(myViews());
    // A place page's "Show on map": ?fit=west,south,east,north frames the place once the map exists.
    const fit0 = (initial.current.get("fit") ?? "").split(",").map(Number);
    if (fit0.length === 4 && fit0.every(Number.isFinite) && !backView.current) {
      const go = (tries: number) => (map.current?.loaded() ? void map.current.fitBounds([[fit0[0], fit0[1]], [fit0[2], fit0[3]]], { padding: 60, maxZoom: 11, duration: 0 }) : tries > 0 ? void setTimeout(() => go(tries - 1), 300) : undefined);
      go(40);
    }
    // (On a collection's address, q is that collection's search, never a lease filter.)
    if (routeOf(location.pathname)?.type === "browse") initial.current.delete("q");
    setFilters(fromQuery(initial.current));
    // ?layers= (the stack), ?ref= and each layer's own parameter. Clouds start off for readers who prefer reduced motion.
    const v0 = onFromQuery(initial.current, reduceMotion());
    // A saved view by name (?preset=permitting), unless the address lists its layers itself.
    const pr = presetByKey(initial.current.get("preset"));
    if (pr && !initial.current.get("layers")) Object.assign(v0.on, presetOn(pr));
    setShow(v0.on);
    setOpenOnly(v0.flags.has("open") || (!!pr?.openOnly && !initial.current.get("layers")));
    setFindParam(initial.current.get("find"));
    const t0 = initial.current.get("tab") as ListTab | null;
    if (t0 && LIST_TABS.includes(t0)) setTab(t0);
    fetch(v("/data/cameras.json"))
      .then((r) => (r.ok ? r.json() : {}))
      .then(setCameras)
      .catch(() => setCameras({}));
    fetch(v("/data/overlays/index.json"))
      .then((r) => (r.ok ? r.json() : []))
      .then((o: OverlayDef[]) => {
        setOverlays(o);
        setOverlayVis(Object.fromEntries(o.map((x) => [x.id, x.visible])));
      })
      .catch(() => setOverlays([]));
    Promise.all([fetch(v("/data/leases.min.json")).then((r) => r.json()), fetch(v("/data/layers/manifest.json")).then((r) => r.json())])
      .then(async ([d, man]: [LeasesPayload, LayerManifest]) => {
        setData(d);
        setManifest(man);
      })
      .catch((e) => setError(String(e)));
  }, []);

  // A link to a lease, a species, a place or a collection never leaves the map: it opens over it. A link back to the
  // map with something to select ("Map" on a card) selects it here.
  const applyAddress = useRef<(sp: URLSearchParams) => void>(() => {});
  /** The name to show on a file's sheet while the file is on its way. */
  const pendingName = useRef<(kind: string, id: string) => { tab: string; title: string }>(() => ({ tab: "File", title: "Opening…" }));
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || !IN_MAP.test(u.pathname)) return;
      if (u.pathname === location.pathname && u.hash) return; // a jump inside the open file
      e.preventDefault();
      if (u.pathname === "/") {
        // "Map" on a card or a file: the way back is the collection or file the reader is in.
        if (a.hasAttribute("data-map") && !u.searchParams.has("from") && location.pathname !== "/") u.searchParams.set("from", hereNow());
        applyAddress.current(u.searchParams);
        if (location.pathname !== "/") router.push(`/${location.search}`);
      } else {
        const r = routeOf(u.pathname);
        if (r?.type === "file" && u.pathname !== location.pathname) setPending({ path: u.pathname, ...pendingName.current(r.kind, decodeURIComponent(r.id)) });
        router.push(`${u.pathname}${u.search || location.search}${u.hash}`);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);
  useEffect(() => {
    if (!show.oilgas || og || ogLoading.current) return;
    ogLoading.current = true;
    const j = (f: string) => fetch(v(`${OG_BASE}/${f}`)).then((r) => r.json());
    Promise.all([j("offshore-leases.geojson"), j("state-lease-wells.geojson"), j("marine-oil-terminals.geojson"), j("former-leases.json"), j("records.json"), j("index.json")])
      .then(([footprints, wells, terminals, former, records, index]) => setOg({ data: { footprints, wells, terminals }, former: former.leases, records, terminalsCaveat: index.terminalsCaveat ?? "" }))
      .catch((e) => { ogLoading.current = false; setError(String(e)); });
  }, [show.oilgas, og]);

  // ---- filters → URL (shareable)
  useEffect(() => {
    // (While the cover is up the address stays bare: it is the front door, and a reload shows it again.)
    // (Asked of the page, not of `cover`: on the first pass the state has not caught up with the page yet.)
    if (!initial.current || cover !== "off" || coverUp()) return;
    const qs = toQuery(filters);
    const keep = new URLSearchParams(window.location.search);
    const next = new URLSearchParams(qs);
    onToQuery(next, show, openOnly ? ["open"] : [], reduceMotion());
    for (const k of ["mask", "panelw", "debug", "quality", "basemap"]) if (keep.has(k)) next.set(k, keep.get(k) ?? "");
    // A collection open in the panel keeps its own filters in the address.
    if (routeOf(location.pathname)?.type === "browse") for (const k of BROWSE_PARAMS) if (keep.get(k)) next.set(k, keep.get(k)!);
    if (selected) next.set("prc", selected);
    else keep.delete("prc");
    if (tab !== "leases") next.set("tab", tab);
    if (selectedPlace) next.set("place", selectedPlace);
    if (ogSel && show.oilgas) next.set("og", `${ogSel.kind}:${ogSel.id}`);
    if (species) next.set("select", `species:${species.id}`);
    else if (placeSel) next.set("select", `${placeSel.kind}:${placeSel.slug}`);
    if (from && (species || placeSel)) next.set("from", from);
    arrangeToQuery(next, arrange);
    if (viewStr) next.set("view", viewStr);
    if (terrain) next.set("3d", "1");
    const q = next.toString().replace(/%2C/gi, ",").replace(/select=(\w+)%3A/i, "select=$1:"); // readable deep links: ?layers=state,leases,federal,local
    setAddress(`${location.pathname}${q ? `?${q}` : ""}`);
  }, [filters, selected, show, openOnly, tab, selectedPlace, ogSel, viewStr, terrain, species, arrange, placeSel, from, pathname, cover]);
  useEffect(() => { if (initial.current) rememberArrangement(arrange); }, [arrange]);

  const all = data?.leases ?? [];
  const hasPlaces = !!manifest?.access;
  const byPrc = useMemo(() => new Map(all.map((l) => [l.p, l])), [all]);
  const filtered = useMemo(() => applyFilters(all, filters), [all, filters]);
  const nKinds = useMemo(() => kindCounts(all), [all]);

  // ---- State oil & gas: records per footprint, Worth watching flags, counts
  const fps = useMemo(() => og?.data.footprints.features ?? [], [og]);
  const fpRecords = useMemo(() => new Map(fps.map((f) => [f.properties.prc, og ? recordsFor(f.properties, og.records) : []])), [fps, og]);
  const fpWatch = useMemo(() => new Map(fps.map((f) => [f.properties.prc, footprintWatch(f.properties, fpRecords.get(f.properties.prc) ?? [])])), [fps, fpRecords]);
  const watchFp = useMemo(() => [...fpWatch].filter(([, r]) => r.length).map(([p]) => p), [fpWatch]);
  const wells = useMemo(() => (og?.data.wells.features ?? []) as GeoJSON.Feature<GeoJSON.Point, Well>[], [og]);
  const terminals = useMemo(() => (og?.data.terminals.features ?? []) as GeoJSON.Feature<GeoJSON.Point, Terminal>[], [og]);
  const wellCounts = useMemo(() => {
    const c = Object.fromEntries(WELL_GROUPS.map((g) => [g.key, 0])) as Record<WellGroup, number>;
    for (const w of wells) c[w.properties.statusGroup]++;
    return c;
  }, [wells]);
  const watchCounts = useMemo(() => {
    const c: Record<WatchKey, number> = { nonop: 0, expired: 0, notprod: 0, idle: wellCounts.idle, disagree: 0, nodecom: 0 };
    for (const l of all) for (const r of leaseWatch(l)) c[r.key]++;
    for (const rs of fpWatch.values()) for (const r of rs) c[r.key]++;
    return c;
  }, [all, fpWatch, wellCounts]);
  /** Items Worth watching flags: leases (one in two groups counts once), plus flagged footprints and idle wells when the family is on. */
  const watchLeases = useMemo(() => all.filter(isWatchedLease).length, [all]);
  const ogView = useMemo(() => ({ parts: ogParts, watch: filters.watch, watchFp, selected: ogSel }), [ogParts, filters.watch, watchFp, ogSel]);
  const ogState = useMemo<OgState>(() => ({ data: og?.data ?? null, view: ogView }), [og, ogView]);
  /** Wells, footprints and terminals shown in view (what the State oil & gas row counts). */
  const ogInView = useMemo(() => {
    if (!og || !bounds) return { wells: [] as typeof wells, fps: [] as typeof fps, terminals: 0 };
    const [w, so, e, n] = bounds;
    const inB = ([x, y]: number[]) => x >= w && x <= e && y >= so && y <= n;
    const ws = wells.filter((f) => ogParts[`well-${f.properties.statusGroup}`] && (!filters.watch || f.properties.statusGroup === "idle") && inB(f.geometry.coordinates));
    const fs = fps.filter((f) => {
      if (!ogParts.footprints) return false;
      if (filters.watch && !watchFp.includes(f.properties.prc)) return false;
      const b = bboxOf(f.geometry);
      return b[0] <= e && b[2] >= w && b[1] <= n && b[3] >= so;
    });
    const ts = ogParts.terminals && !filters.watch ? terminals.filter((f) => inB(f.geometry.coordinates)).length : 0;
    return { wells: ws, fps: fs, terminals: ts };
  }, [og, bounds, wells, fps, terminals, ogParts, filters.watch, watchFp]);
  const ogCount = ogInView.wells.length + new Set(ogInView.fps.map((f) => f.properties.recordsKey)).size + ogInView.terminals;
  const deferredFiltered = useDeferredValue(filtered);
  // Sorted once per filter change; a map move only filters the sorted list (order is kept).
  const sortedFiltered = useMemo(() => sortForList(deferredFiltered), [deferredFiltered]);
  const inView = useMemo(() => {
    const ls = inBounds(sortedFiltered, bounds);
    const i = pinned ? ls.findIndex((l) => l.p === pinned) : -1;
    return i > 0 ? [ls[i], ...ls.slice(0, i), ...ls.slice(i + 1)] : ls;
  }, [sortedFiltered, bounds, pinned]);
  // Public spaces in view come from the map's rendered tiles; largest first.
  // Counted per kind of land (what each row of the stack would show), listed for the kinds that are on.
  const openPlaces = useMemo(() => (openOnly ? places.filter((p) => p.access === "Open Access") : places), [places, openOnly]);
  const landCount = useMemo(() => {
    const c: Record<LandKey, number> = { state: 0, federal: 0, local: 0 };
    for (const p of openPlaces) c[landOf(p.kind)]++;
    return c;
  }, [openPlaces]);
  const placesInView = useMemo(() => {
    const ls = openPlaces.filter((p) => show[landOf(p.kind)]).sort((a, b) => (b.acres ?? 0) - (a.acres ?? 0));
    // The selected unit is pinned to the top, even when its outline has moved out of view.
    return selPlace ? [selPlace, ...ls.filter((p) => p.id !== selPlace.id)] : ls;
  }, [openPlaces, show, selPlace]);
  const spacesOn = LAND_KEYS.some((k) => show[k]);
  const onSpaces = useCallback((sp: Place[]) => {
    startTransition(() => {
      setPlaces(sp);
      setSpacesReady(true);
    });
  }, []);
  useEffect(() => {
    const el = mapBox.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMapW(el.clientWidth));
    ro.observe(el);
    setMapW(el.clientWidth);
    return () => ro.disconnect();
  }, [mobileKnown]);
  const onViewport = useCallback((b: Bounds) => {
    const m = map.current;
    const keep = !!m && restored.current !== "pending";
    // The list and the address's view= follow the map at low priority (never an urgent render after a move).
    const view = keep && away.current ? viewToParam(m!) : null;
    startTransition(() => {
      setBounds(b);
      if (keep) setViewStr(view);
    });
    // Saved with the address it belongs to, so Back from a lease page restores this camera (lib/mapReturn.ts).
    if (m && keep) {
      const c = m.getCenter();
      saveView({ q: location.search, center: [c.lng, c.lat], zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() });
    }
  }, []);
  // Each layer's state for the map: one object per real change. The map's layer effect depends on them, and a fresh
  // object on every render made it repaint the map, whose `idle` then set state here again (an endless ~13 redraws
  // a second).
  const leasesState = useMemo<LeasesState>(() => ({ leases: filtered, colorBy, hover, selected }), [filtered, colorBy, hover, selected]);
  const landState = useMemo<LandState>(() => ({ openOnly, selected: selPlace }), [openOnly, selPlace]);
  // One species picked: its own layer draws its area; in both layers the other creatures fade back.
  const animalsState = useMemo<SpeciesState>(() => ({ selected: species?.k === "a" ? species.id : null, any: !!species, km2: species?.km2 }), [species]);
  const plantsState = useMemo<SpeciesState>(() => ({ selected: species?.k === "p" ? species.id : null, any: !!species, km2: species?.km2 }), [species]);
  const layerState = useMemo(() => ({ leases: leasesState, [LAND_FAMILY]: landState, oilgas: ogState, "species-animals": animalsState, "species-plants": plantsState }), [leasesState, landState, ogState, animalsState, plantsState]);
  const counties = useMemo(() => [...new Set(all.map((l) => l.c).filter(Boolean) as string[])].sort(), [all]);
  const waterbodies = useMemo(() => {
    const n = new Map<string, number>();
    all.forEach((l) => l.w && n.set(l.w, (n.get(l.w) ?? 0) + 1));
    return [...n].filter(([, c]) => c >= 2 || all.length < 200).map(([w]) => w).sort();
  }, [all]);

  useEffect(() => setLimit(PAGE), [filters, bounds, tab]);
  // Oversight, per land unit: one small file, fetched the first time the Public lands list is shown.
  useEffect(() => {
    if (tab === "lands" && !unitsCtx) loadSites("units").then((f) => f && setUnitsCtx(f));
  }, [tab, unitsCtx]);

  // Phones, with Nature on: the listed species whose area reaches the view (the sheet's count and its Nature list).
  const natureOn = HAS_NATURE && !!(show[SPECIES_LAYER.a] || show[SPECIES_LAYER.p]);
  const [natureView, setNatureView] = useState<NatureRow[] | null>(null);
  useEffect(() => {
    if (!mobile || !natureOn || !bounds) { setNatureView(null); return; }
    let live = true;
    natureInView((["a", "p"] as const).filter((k) => show[SPECIES_LAYER[k]]), bounds).then((rows) => { if (live) setNatureView(rows); });
    return () => { live = false; };
  }, [mobile, natureOn, bounds, show]);

  // ---- camera helpers
  /**
   * Home: California as large as the map allows, clear of the map buttons (top left)
   * and the bottom sheet on phones. The view panel may float over Nevada but never
   * over California. Also sets the limits: no zooming out past Home, no drifting away.
   */
  const homeView = useCallback(() => {
    const m = map.current;
    if (!m) return null;
    const phone = window.innerWidth < 768;
    // (A phone's map buttons are a column under Layers, over Nevada: California has the whole width between the header and the sheet.)
    const pad = phone ? { top: 8, bottom: PEEK + 8, left: 8, right: 8 } : { top: 18, bottom: 26, left: 58, right: 18 };
    // While the cover is up the map fills the window, behind where the header and the list will be. California is
    // framed where it will sit once they are in, so nothing moves when the map takes its usual place.
    const headH = coverUp() ? document.getElementById("site-header")?.offsetHeight ?? 0 : 0;
    if (headH) { pad.top += headH; if (!phone) pad.left += document.getElementById("left-panel")?.offsetWidth ?? 0; }
    const cam = homeCamera(m, pad);
    limitToHome(m, cam);
    homeZoom.current = cam.zoom;
    // The view panel floats over Nevada: at the statewide view it ends above California's border, and scrolls
    // inside. Zoomed in past the whole state there is no border to keep clear of: it runs to the foot of the map.
    if (!phone) {
      const W = m.getContainer().clientWidth;
      const top = 12;
      setPanelMaxH(Math.max(230, Math.round(roomBeside(m, cam, W - 12 - VIEW_W) - headH - top - 10)));
    }
    return cam;
  }, []);
  const [panelMaxH, setPanelMaxH] = useState<number | null>(null);
  const homeZoom = useRef(0);
  const [zoomedIn, setZoomedIn] = useState(false);
  /** The file sheet's width on the map right now (0 when no file is open), for framing things beside it. */
  const sheetW = useRef(0);
  const wideRef = useRef(false);
  wideRef.current = wide;
  /** False while the map shows Home; any other move sets it. A resize at Home re-frames Home. */
  const away = useRef(false);
  // ---- Fly in / fly out
  const [cameras, setCameras] = useState<Record<string, CameraOverride>>({});
  /** The view before the first fly-in, for "Back to previous view". */
  const prevView = useRef<{ center: [number, number]; zoom: number; pitch: number; bearing: number; terrain: boolean } | null>(null);
  const [flown, setFlown] = useState<string | null>(null);
  const flySeq = useRef(0);

  const goHome = useCallback(() => {
    // The whole state, and nothing picked: a card does not outlive its place. Layers and filters stay. (A file open
    // beside the map keeps its item: the file is still about it.)
    if (!routeRef.current) clearSelRef.current();
    prevView.current = null;
    setFlown(null);
    setTerrain(false);
    const cam = homeView();
    const m = map.current;
    if (!cam || !m) return;
    m.easeTo({ ...cam, pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: reduceMotion() ? 0 : 1000 });
    m.once("moveend", () => (away.current = false));
  }, [homeView]);
  const padding = useCallback(
    () => (mobile ? { top: 70, bottom: Math.min(Math.round(window.innerHeight * 0.6), sheetVisible.current + 16), left: 20, right: 20 } : { top: 40, bottom: 40, left: 40 + sheetW.current, right: wideRef.current && sheetW.current ? 20 : viewPanelRight() }),
    [mobile],
  );

  /**
   * Tilted 3D flight to a site. Camera: data/cameras.json override, then a story
   * camera, then automatic (fixed pitch and zoom, bearing clear of terrain).
   */
  const flyTo3D = useCallback(
    async (key: string, pts: [number, number][], opts: { camera?: Partial<Camera>; duration?: number; label: string }) => {
      const m = map.current;
      if (!m || !pts.length) return;
      const seq = ++flySeq.current;
      if (!prevView.current) {
        const c = m.getCenter();
        prevView.current = { center: [c.lng, c.lat], zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing(), terrain };
      }
      if (mobile) setSheet("peek");
      const pad = mobile ? { top: 70, bottom: PEEK + 16, left: 20, right: 20 } : padding();
      const ov = { ...opts.camera, ...cameras[key] };
      let center = ov.center;
      let zoom = ov.zoom;
      if (!center || zoom == null) {
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const bb: [[number, number], [number, number]] = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
        const fitCam = pts.length > 1 ? m.cameraForBounds(bb, { padding: pad, maxZoom: AUTO_ZOOM }) : null;
        const c = fitCam?.center ? (fitCam.center as maplibregl.LngLat) : null;
        center ??= c ? [c.lng, c.lat] : pts[0];
        zoom ??= Math.min(AUTO_ZOOM, fitCam?.zoom ?? AUTO_ZOOM);
      }
      const pitch = ov.pitch ?? AUTO_PITCH;
      const bearing = ov.bearing ?? (await bearingWithin(center, 900, pitch));
      if (seq !== flySeq.current) return; // a newer flight started while we looked at the terrain
      setTerrain(true);
      setFlown(opts.label);
      m.flyTo({ center, zoom, pitch, bearing, padding: pad, duration: reduceMotion() ? 0 : opts.duration ?? 4500, curve: 1.5, essential: true });
    },
    [cameras, mobile, padding, terrain],
  );

  const flyOut = useCallback(() => {
    const m = map.current;
    const v = prevView.current;
    flySeq.current++;
    prevView.current = null;
    setFlown(null);
    if (!m || !v) return;
    setTerrain(v.terrain);
    m.flyTo({ center: v.center, zoom: v.zoom, pitch: v.pitch, bearing: v.bearing, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: reduceMotion() ? 0 : 2500, essential: true });
  }, []);

  const flyInLease = useCallback(
    (l: MiniLease, duration?: number) => {
      const story = STORIES.find((x) => x.prc === l.p);
      return flyTo3D(l.p, l.pts, { camera: story?.camera, duration, label: `PRC ${l.p}` });
    },
    [flyTo3D],
  );
  const fit = useCallback(
    (b: [number, number, number, number], maxZoom = 13) => map.current?.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: padding(), maxZoom, duration: reduceMotion() ? 0 : 1200 }),
    [padding],
  );
  const focusLease = useCallback(
    (l: MiniLease, zoom = 12.5) => {
      const xs = l.pts.map((p) => p[0]), ys = l.pts.map((p) => p[1]);
      if (l.pts.length > 1) fit([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], zoom);
      else map.current?.flyTo({ center: l.pts[0], zoom: Math.max(map.current.getZoom(), zoom), padding: padding(), duration: reduceMotion() ? 0 : 1400 });
    },
    [fit, padding],
  );

  const select = useCallback(
    (p: string | null, fly = false) => {
      setSelected(p);
      // The selected lease's card goes to the top of the Leases list (map and list agree).
      setPinned(p);
      if (p) {
        // One selection at a time: a lease lets go of anything else that was picked.
        setOgSel(null);
        setSelectedPlace(null);
        setSelPlace(null);
        setSpecies(null);
        setHere(null);
        // Phones: a reader browsing a list keeps their tab.
        if (!mobile || sheetRef.current === "peek") setTab("leases");
        setShow((v) => ({ ...v, leases: true }));
        const l = byPrc.get(p);
        if (l && fly) focusLease(l);
        requestAnimationFrame(() => document.getElementById("list-scroll")?.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }));
      }
    },
    [byPrc, focusLease, mobile],
  );

  const playStory = useCallback(
    (prc: string) => {
      const s = STORIES.find((x) => x.prc === prc);
      if (!s || !map.current) return;
      setFilters(EMPTY);
      setSelected(prc);
      setShow((v) => ({ ...v, leases: true }));
      flyTo3D(prc, [s.camera.center], { camera: s.camera, duration: 7000, label: s.title });
    },
    [flyTo3D],
  );

  /** Fly in to a lease from a card or preview: select it too. */
  const flyIn = useCallback(
    (p: string) => {
      const l = byPrc.get(p);
      if (!l) return;
      setSelected(p);
      setShow((v) => ({ ...v, leases: true }));
      flyInLease(l);
    },
    [byPrc, flyInLease],
  );

  /**
   * The whole outline of a public-land unit, from the map's loaded tiles (a unit is split across tiles; tiles
   * outside the view aren't loaded, so the extent is re-read after each move until it stops growing).
   */
  const placeExtent = useCallback((id: string): [number, number, number, number] | null => {
    return map.current ? landExtent(map.current, id) : null;
  }, []);
  const fitPlace = useCallback((pl: Place) => {
    const m = map.current;
    if (!m) return;
    let box = pl.bbox;
    let tries = 0;
    const go = (b: [number, number, number, number]) => {
      fit(b, 14);
      m.once("idle", () => {
        const e = placeExtent(pl.id);
        if (!e || tries++ >= 3) return;
        const grew = e[0] < box[0] - 1e-4 || e[1] < box[1] - 1e-4 || e[2] > box[2] + 1e-4 || e[3] > box[3] + 1e-4;
        if (!grew) return;
        box = [Math.min(box[0], e[0]), Math.min(box[1], e[1]), Math.max(box[2], e[2]), Math.max(box[3], e[3])];
        setSelPlace((cur) => (cur && cur.id === pl.id ? { ...cur, bbox: box } : cur));
        go(box);
      });
    };
    go(box);
  }, [fit, placeExtent]);
  /** Select a public-land unit (map click or card): outline on the map, its card at the top of Public lands. */
  const selectPlace = useCallback(
    (pl: Place | null, opts: { fit?: boolean } = {}) => {
      setSelPlace(pl);
      setSelectedPlace(pl?.id ?? null);
      if (!pl) return;
      // A unit found by search: its visitor link is in a file of its own.
      if (pl.fromIndex && !pl.url) unitLink(pl.id).then((u) => u && setSelPlace((cur) => (cur && cur.id === pl.id ? { ...cur, url: u } : cur)));
      setSelected(null);
      setPinned(null);
      setOgSel(null);
      setSpecies(null);
      setHere(null);
      if (!mobile || sheetRef.current === "peek") setTab("lands");
      requestAnimationFrame(() => document.getElementById("list-scroll")?.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }));
      if (opts.fit) fitPlace(pl);
    },
    [fitPlace, mobile],
  );

  const selectPlaceRef = useRef(selectPlace);
  selectPlaceRef.current = selectPlace;

  /** Map created (before tiles load): frame Home and set the limits right away. */
  const onCreate = useCallback(
    (m: MLMap) => {
      map.current = m;
      setMapObj(m);
      // `away` turns on with any move that isn't Home itself or a resize (the visitor, a search, a fly-in).
      let quiet = false;
      const jumpHome = () => {
        const c = homeView();
        if (!c) return;
        quiet = true;
        m.jumpTo({ ...c, pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
        quiet = false;
        away.current = false;
      };
      m.on("movestart", () => { if (!quiet) away.current = true; });
      jumpHome();
      const zoomed = () => setZoomedIn(m.getZoom() > homeZoom.current + PAST_STATE);
      m.on("zoom", zoomed);
      m.on("resize", zoomed);
      // Resizes are handled here (trackResize is off): lift the limits so the old ones can't pin the
      // view, resize, then re-frame Home if the visitor hasn't moved, else just reset the limits.
      const boxMid = () => { const r = m.getContainer().getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      let mid = boxMid();
      const ro = new ResizeObserver(() => {
        quiet = true;
        m.setMaxBounds(null);
        m.setMinZoom(0);
        m.resize();
        // The cover going up or coming down changes the map's box, not what the visitor was looking at: a map that
        // was moved keeps every place where it was on the screen.
        const now = boxMid();
        if (holdStill.current && away.current && (now[0] !== mid[0] || now[1] !== mid[1])) { const c = m.getContainer(); m.jumpTo({ center: m.unproject([c.clientWidth / 2 - (mid[0] - now[0]), c.clientHeight / 2 - (mid[1] - now[1])]) }); }
        holdStill.current = false;
        mid = now;
        quiet = false;
        if (!away.current) jumpHome();
        else homeView();
        // Resizing empties the canvas. Draw it again now, inside this same frame, or the page shows a blank map
        // until the next one is ready (seen as a flash when the cover hands over and the map takes its place).
        m.redraw();
      });
      ro.observe(m.getContainer());
      m.once("remove", () => ro.disconnect());
    },
    [homeView],
  );
  const onReady = useCallback(
    (m: MLMap) => {
      map.current = m;
      setMapObj(m);
      // The map has drawn: the mist lifts (once the panel is up, so the panel is always there first).
      { let n = 0; const go = () => { if (document.querySelector(".cv-panel") || ++n > 15) liftMist(); else window.setTimeout(go, 100); }; go(); }
      const sp = initial.current;
      const back = backView.current;
      if (back) {
        // After this render's address rewrite and Home framing: then the saved camera, then saving resumes.
        setTimeout(() => {
          away.current = true;
          m.jumpTo({ center: back.center, zoom: back.zoom, pitch: back.pitch, bearing: back.bearing });
          restored.current = "done";
        }, 0);
      }
      const story = sp?.get("story");
      const prc = sp?.get("prc");
      if (story) setTimeout(() => playStory(story), 300);
      else if (prc) setTimeout(() => { setSelected(prc); setPinned(prc); }, 0);
    },
    [playStory],
  );

  // Fly to ?prc= once data is in.
  const flewInitial = useRef(false);
  useEffect(() => {
    const prc = initial.current?.get("prc");
    if (flewInitial.current || !prc || !map.current || !byPrc.size || initial.current?.get("story")) return;
    const l = byPrc.get(prc);
    flewInitial.current = true;
    // Back from a lease page: the saved camera is already there; keep it (the lease stays selected).
    if (l && restored.current !== "none") return void setTab((t) => t);
    // ?fly=1 (the lease page's Fly in link): straight into 3D.
    if (l) setTab("leases");
    if (l && initial.current?.get("fly") === "1") flyInLease(l, 5000);
    else if (l) focusLease(l);
    else {
      setMissingPrc(prc);
      setSelected(null);
      setPinned(null);
    }
  });

  const scrollListTop = () => requestAnimationFrame(() => document.getElementById("list-scroll")?.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }));

  const onPick = (s: Suggestion) => {
    setMissingPrc(null);
    if (s.kind === "lease") {
      select(s.l.p, true);
      setPinned(s.l.p);
      scrollListTop();
    }
    else if (s.kind === "filter") {
      const next = { ...filters, q: s.q };
      setFilters(next);
      const ls = applyFilters(all, next);
      const pts = ls.flatMap((l) => l.pts);
      if (pts.length) fit([Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))], 12);
    } else if (s.kind === "place") {
      setShow((v) => ({ ...v, [landOf(s.p.kind)]: true }));
      if (s.p.access !== "Open Access") setOpenOnly(false);
      selectPlace(s.p, { fit: true });
    } else if (s.kind === "geo") {
      if (s.layer) setShow((v) => ({ ...v, [s.layer!]: true }));
      // A well or terminal berth: every part of the family that could hide it is switched on, and it is selected.
      if (s.og) {
        setOgParts((v) => ({ ...v, terminals: true, "well-active": true, "well-idle": true, "well-plugged": true, "well-other": true } as typeof v));
        selectOg({ kind: s.og.kind, id: s.og.id, coords: s.center } as OgSel);
        map.current?.flyTo({ center: s.center, zoom: 13, padding: padding(), duration: reduceMotion() ? 0 : 1400 });
        return;
      }
      if (s.bbox) fit(s.bbox, 13);
      else map.current?.flyTo({ center: s.center, zoom: 11, padding: padding(), duration: reduceMotion() ? 0 : 1400 });
    }
  };

  const sel = selected ? byPrc.get(selected) : null;
  /** Show one species alone (its layer comes on, the map fits to its area), or null for the wash again. */
  const selectSpecies = useCallback((s: Species | null, o: { fit?: boolean; tab?: boolean; visit?: boolean } = {}) => {
    setSpecies(s);
    if (!s) return;
    // One selection at a time: a species lets go of a lease, a land unit, a well and any open place card.
    setSelected(null);
    setPinned(null);
    setSelPlace(null);
    setSelectedPlace(null);
    setOgSel(null);
    setHere(null);
    if (s.rung) setShow((v) => { if (v[SPECIES_LAYER[s.k]]) return v; if (o.visit) visit.current.push(SPECIES_LAYER[s.k]); return { ...v, [SPECIES_LAYER[s.k]]: true }; });
    if (o.tab !== false && (!mobile || sheetRef.current !== "peek")) setTab("species");
    if (o.fit !== false && s.bbox) {
      // A shared link asks before the map exists: fit once it does.
      const go = (tries: number) => (map.current?.loaded() ? void fit(s.bbox!, 9.5) : tries > 0 ? void setTimeout(() => go(tries - 1), 300) : undefined);
      go(40);
    }
  }, [fit, mobile]);
  const speciesRef = useRef<Species | null>(null);
  speciesRef.current = species;
  const selectSpeciesRef = useRef(selectSpecies);
  selectSpeciesRef.current = selectSpecies;
  const onSpeciesPick = useCallback((s: Species | null) => selectSpecies(s), [selectSpecies]);
  /** A row of the phone's Nature list: the species is selected where the map is (its card opens on its area), and the sheet steps down to show it. */
  const pickNature = useCallback((id: string) => { speciesById(id).then((sp) => { if (!sp) return; selectSpeciesRef.current(sp, { fit: false, tab: false }); setSheet("peek"); }); }, []);
  /** A species by id (a row of the "what is here" card, a creature on the map). */
  const showSpecies = useCallback((id: string, fit = true) => { speciesById(id).then((s) => s && selectSpeciesRef.current(s, { fit })); }, []);
  // ---- where a card opens: at the place clicked; else at a sensible point that is in view
  const speciesClick = useRef<{ id: string; at: [number, number] } | null>(null);
  /** The part of the map that nothing covers, in screen pixels. */
  const clearBox = useCallback(() => {
    const m = map.current!;
    const W = m.getContainer().clientWidth, H = m.getContainer().clientHeight;
    const phone = window.innerWidth < 768;
    return phone ? { l: 12, r: W - 12, t: 70, b: Math.max(200, H - sheetVisible.current - 20) } : { l: sheetW.current + 24, r: Math.max(sheetW.current + 120, W - (wideRef.current ? 0 : viewPanelRight()) - 16), t: 60, b: H - 40 };
  }, []);
  /** A clicked point as it is; any other point only if it is in clear view, else the middle of the clear map. */
  const anchorAt = useCallback((at?: [number, number] | null): [number, number] => {
    const m = map.current;
    if (!m) return at ?? [-119.5, 37.2];
    const b = clearBox();
    if (at && (at[0] || at[1])) { const p = m.project(at); if (p.x >= b.l && p.x <= b.r && p.y >= b.t && p.y <= b.b) return at; }
    const c = m.unproject([(b.l + b.r) / 2, (b.t + b.b) / 2]);
    return [c.lng, c.lat];
  }, [clearBox]);
  const [speciesAt, setSpeciesAt] = useState<[number, number] | null>(null);
  const anchoredFor = useRef("");
  /** Bumped when a card's own point has left the screen while its item is still in view: the card finds a new point. */
  const [anchorTick, setAnchorTick] = useState(0);
  // A species' card: at the creature that was clicked; chosen from a list or an address, at a point on its area
  // that is in view (the nearest to the middle of the clear map), found once the area is drawn.
  useEffect(() => {
    if (!species) { setSpeciesAt(null); anchoredFor.current = ""; return; }
    const c = speciesClick.current;
    if (c && c.id === species.id) { setSpeciesAt(c.at); return; }
    speciesClick.current = null;
    // (The same species finding a new point for its card keeps the card where it is meanwhile.)
    if (anchoredFor.current !== species.id) setSpeciesAt(null);
    anchoredFor.current = species.id;
    let live = true, tries = 0;
    const layer = `${SPECIES_LAYER[species.k]}-sel-fill`;
    const mid: [number, number] | null = species.bbox ? [(species.bbox[0] + species.bbox[2]) / 2, (species.bbox[1] + species.bbox[3]) / 2] : null;
    const look = () => {
      if (!live) return;
      const m = map.current;
      if (!m || m.isMoving()) { if (tries++ < 60) setTimeout(look, 250); else setSpeciesAt((v) => (v && anchorAt(v) === v ? v : anchorAt(mid))); return; }
      // The map is at rest but still fetching tiles: the card opens now, at a point in view, and moves onto the area once it is drawn.
      if (!m.loaded()) { setSpeciesAt((v) => (v && anchorAt(v) === v ? v : anchorAt(mid))); if (tries++ < 60) setTimeout(look, 250); return; }
      if (species.rung && m.getLayer(layer)) {
        // (A phone: a point low on the clear map, so the card has room above it and is never cut short.)
        const b = clearBox(), cx = (b.l + b.r) / 2, cy = window.innerWidth < 768 ? Math.max((b.t + b.b) / 2, b.b - 60) : (b.t + b.b) / 2;
        const pts: [number, number][] = [];
        for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) pts.push([b.l + ((b.r - b.l) * (i + 0.5)) / 9, b.t + ((b.b - b.t) * (j + 0.5)) / 7]);
        pts.sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy));
        const hit = pts.find((p) => m.queryRenderedFeatures(p, { layers: [layer] }).some((f) => f.properties?.id === species.id));
        if (hit) { const c2 = m.unproject(hit); setSpeciesAt([c2.lng, c2.lat]); return; }
      }
      setSpeciesAt((v) => (v && anchorAt(v) === v ? v : anchorAt(mid)));
      if (species.rung && tries++ < 40) setTimeout(look, 300);
    };
    look();
    return () => { live = false; };
  }, [species, anchorAt, clearBox, anchorTick]);
  // Switching a species layer off lets go of a species selected in it.
  useEffect(() => { if (species && !show[SPECIES_LAYER[species.k]] && species.rung) setSpecies(null); }, [show, species]);
  /** A place by address or from a home page: its layer on (for this visit), its card open, the view fitted. */
  const openPlaceItem = useCallback((p: PlaceLite, fitTo = true) => {
    setShow((v) => { if (v[p.layer]) return v; visit.current.push(p.layer); return { ...v, [p.layer]: true }; });
    const at: [number, number] = p.bbox ? [(p.bbox[0] + p.bbox[2]) / 2, (p.bbox[1] + p.bbox[3]) / 2] : [-119.5, 37.2];
    letGo.current();
    setHere({ at, items: [], taken: true, name: { layer: p.layer, text: p.name, at }, byName: true });
    if (fitTo && p.bbox) { const b = p.bbox; const go = (tries: number) => (map.current?.loaded() ? void fit(b, 11) : tries > 0 ? void setTimeout(() => go(tries - 1), 300) : undefined); go(40); }
  }, [fit]);
  const openPlaceRef = useRef(openPlaceItem);
  openPlaceRef.current = openPlaceItem;
  // The open place card's place: outlined in the selected style while its card is open.
  const onCardPlace = useCallback((p: PlaceLite | null) => setPlaceSel(p), []);
  useEffect(() => { if (!here?.name) setPlaceSel(null); }, [here]);
  useEffect(() => {
    // (A county tapped by its plain reference name: its agency layer comes on for the visit, so there is a line to outline.)
    if (placeSel) setShow((v) => { if (v[placeSel.layer]) return v; visit.current.push(placeSel.layer); return { ...v, [placeSel.layer]: true }; });
    // (An address with select= resolves its place before the map exists: the outline waits for the map.)
    let live = true;
    const go = (tries: number) => { if (!live) return; if (map.current?.loaded()) highlightPlace(map.current, placeSel ? { layer: placeSel.layer, name: placeSel.name } : null); else if (tries > 0) setTimeout(() => go(tries - 1), 300); };
    go(60);
    return () => { live = false; };
  }, [placeSel]);
  // Nothing selected any more: layers switched on only for the visit go back off.
  useEffect(() => {
    if (species || placeSel || here?.name || !visit.current.length) return;
    const off = visit.current;
    visit.current = [];
    setShow((v) => ({ ...v, ...Object.fromEntries(off.map((id) => [id, false])) }));
  }, [species, placeSel, here]);
  /** An agency or county named in an Oversight list: its card. */
  const openPlace = useCallback((layer: string, name: string) => { letGo.current(); setHere((h) => ({ at: h?.at ?? [0, 0], items: [], taken: true, name: { layer, text: name, at: h?.at ?? [0, 0] }, byName: true })); }, []);
  /** Let go of a picked lease, land unit, well and species (a place's card is about to open: one card at a time). */
  const letGo = useRef(() => {});
  letGo.current = () => { setSelected(null); setPinned(null); setSelPlace(null); setSelectedPlace(null); setOgSel(null); setSpecies(null); };
  const selectFly = useCallback((p: string) => select(p, true), [select]);
  const selectPlaceFit = useCallback((pl: Place) => selectPlace(pl, { fit: true }), [selectPlace]);
  const flyPlace = useCallback((pl: Place) => {
    selectPlace(pl);
    const [w, so, e, n] = pl.bbox;
    flyTo3D(`place:${pl.id}`, [[w, so], [e, n]], { label: pl.name });
  }, [selectPlace, flyTo3D]);

  // ---- State oil & gas selection: a footprint (also from a former-lease mark or the table), a well, a terminal
  const selectOg = (x: OgSel | null) => {
    setOgSel(x ? (x.kind === "former" ? { kind: "footprint", id: x.id } : x) : null);
    if (x) {
      setSelected(null);
      setSelPlace(null);
      setSelectedPlace(null);
      setSpecies(null);
      setHere(null);
      if (!mobile || sheetRef.current === "peek") setTab("oilgas");
      requestAnimationFrame(() => document.getElementById("list-scroll")?.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }));
    }
  };
  // What the map's layers report (layers/*: "lease:select", "land:spaces", ...). One stable function; the handlers
  // it calls are this render's.
  const layerEvents = useRef<Record<string, (payload: never) => void>>({});
  /** When a creature was last tapped: for a moment after, the same tap reaching the map under it selects nothing there. */
  const creatureTap = useRef(0);
  const underCreature = () => performance.now() - creatureTap.current < 600;
  /** Where the lease's or the land unit's card is pinned (their layers draw it). */
  const pinAt = useRef<[number, number] | null>(null);
  layerEvents.current = {
    "lease:hover": (p: string | null) => setHover(p),
    "lease:select": (p: string | null) => { if (p && underCreature()) return; select(p); },
    "land:select": (pl: Place | null) => { if (pl && underCreature()) return; selectPlace(pl); },
    "card:at": (at: [number, number] | null) => { pinAt.current = at; },
    "land:spaces": (sp: Place[]) => onSpaces(sp),
    "land:fly": (pl: Place) => flyPlace(pl),
    "og:select": (x: OgSel | null) => { if (x && underCreature()) return; if (x) selectOg(x); else setOgSel(null); },
    "clouds:time": (t: string | null) => setCloudsAt(t),
    // A creature on the map: its card opens at the creature.
    "species:select": (x: { id: string; at: [number, number] } | null) => { if (!x) return setSpecies(null); creatureTap.current = performance.now(); speciesClick.current = x; speciesById(x.id).then((sp) => sp && selectSpeciesRef.current(sp, { fit: false, tab: false })); },
    here: (h: Here) => {
      // (The tap that picked a creature may reach the map under it too: the creature has it.)
      if (underCreature()) return;
      // A name's card (a county, an agency area, a peak) is the one card now.
      if (h.name) letGo.current();
      // A click on empty map lets go of a picked species: its area and its card go, as if it had never been clicked.
      if (speciesRef.current && !h.taken && !h.name) { setSpecies(null); setHere(null); return; }
      setHere(h);
      setHereCtx(null);
      // Asked of a worker: the tap's own work (selection, popup) is not held up, and panning is never blocked.
      const key = (hereKey.current = h.at.join(","));
      contextAt(h.at[0], h.at[1]).then((a) => { if (hereKey.current === key) setHereCtx(a); });
    },
  };
  const onLayerEvent = useCallback((_layer: string, type: string, payload?: unknown) => layerEvents.current[type]?.(payload as never), []);
  const zoomFootprint = (prc: string) => {
    const key = fps.find((f) => f.properties.prc === prc)?.properties.recordsKey;
    const b = fps.filter((f) => f.properties.recordsKey === key).map((f) => bboxOf(f.geometry));
    if (b.length) fit([Math.min(...b.map((x) => x[0])), Math.min(...b.map((x) => x[1])), Math.max(...b.map((x) => x[2])), Math.max(...b.map((x) => x[3]))], 13);
  };
  const showFormer = (prc: string) => {
    setShow((v) => ({ ...v, oilgas: true }));
    setOgParts((v) => ({ ...v, footprints: true, former: true }));
    selectOg({ kind: "footprint", id: prc });
    zoomFootprint(prc);
  };
  const ogCard = (() => {
    if (!ogSel || !og || !show.oilgas) return null;
    const close = () => setOgSel(null);
    const zoomPt = (c?: [number, number]) => c && map.current?.flyTo({ center: c, zoom: Math.max(13, map.current.getZoom()), padding: padding(), duration: reduceMotion() ? 0 : 1200 });
    if (ogSel.kind === "footprint") {
      const f = fps.find((x) => x.properties.prc === ogSel.id)?.properties;
      if (!f) return null;
      return <FootprintCard f={f} parcels={fps.filter((x) => x.properties.recordsKey === f.recordsKey).map((x) => x.properties)} records={fpRecords.get(f.prc) ?? []} reasons={filters.watch ? fpWatch.get(f.prc) ?? [] : []} onClose={close} onZoom={() => zoomFootprint(f.prc)} />;
    }
    if (ogSel.kind === "well") {
      const w = wells.find((x) => x.properties.api === ogSel.id);
      if (!w) return null;
      return <WellCard w={w.properties} reasons={filters.watch ? wellWatch(w.properties) : []} onClose={close} onZoom={() => zoomPt(w.geometry.coordinates as [number, number])} />;
    }
    const t = terminals.find((x) => x.properties.berth === ogSel.id);
    if (!t) return null;
    return <TerminalCard berths={terminals.filter((x) => x.properties.wo === t.properties.wo).map((x) => x.properties)} caveat={og.terminalsCaveat} onClose={close} onZoom={() => zoomPt(t.geometry.coordinates as [number, number])} />;
  })();
  const meta = data?.meta;
  const nActive = activeCount(filters);
  const atStatewide = !bounds || bounds[2] - bounds[0] > 6;

  const counts: Record<string, number> = { state: landCount.state, leases: inView.length, federal: landCount.federal, local: landCount.local, oilgas: ogCount };
  const landLoaded = spacesReady || !hasPlaces || !spacesOn;
  const loaded: Record<string, boolean> = { state: landLoaded, leases: !!data && !!bounds, federal: landLoaded, local: landLoaded, oilgas: !!og && !!bounds };
  /** A row's right-hand text: the manifest's own word ("Reference"), this page's count for the layers it lists, else "On". */
  const countText = (id: string) => layerById(id)?.status ?? (id in counts ? (loaded[id] ? counts[id].toLocaleString() : "…") : "");
  const toggle = (k: string) => setShow((v) => ({ ...v, [k]: !v[k] }));
  const setLayers = (patch: OnState) => setShow((v) => ({ ...v, ...patch }));
  /** "CPAD 2026a · checked 2026-11-06", from the data catalog. */
  const editionOf = (keys: string[] = []) => keys.map((k) => PROVENANCE[k]).filter(Boolean).map((d) => `${d.title}: ${d.edition ? `edition ${d.edition}` : "no edition date published"}${d.lastChecked ? ` · checked ${d.lastChecked}` : ""}`);
  // Everything the Layers panel shows is worked out only when the panel is drawn: on a phone that is when the Layers
  // sheet opens, not on every render of the page while it loads.
  const controls = (variant: "panel" | "sheet", rail = false) => {
  // Drawings and keys a manifest names rather than describes.
  const customSwatch: Record<string, React.ReactNode> = { animal: <NatureGlyph kind="animal" />, plant: <NatureGlyph kind="plant" />, oilgas: <MarkIcon glyph={GLYPH.oilgas} st={MARK.terminal} size={16} />, waters: <WatersSwatch /> };
  const keys: Record<string, React.ReactNode> = {
    oilgas: (
      <OgKey
        parts={ogParts}
        setPart={(part, on) => setOgParts((v) => ({ ...v, [part]: on }))}
        counts={{
          footprints: fps.filter((f) => f.properties.group === "production").length,
          comp: fps.filter((f) => f.properties.group === "compensatory").length,
          former: fps.filter((f) => f.properties.former).length,
          formerAll: og?.former.length ?? 0,
          terminals: terminals.length,
          wells: wellCounts,
        }}
      />
    ),
    waters: <WatersKey />,
  };
  // The panel's modules (Lands, Oversight, Nature, Base map): every layer with a control, whichever group it is in.
  const offered = (l: (typeof LAYERS)[number]) => !l.requires || (l.group === "stack" ? !manifest || manifest[l.requires as keyof LayerManifest] : manifest?.[l.requires as keyof LayerManifest]);
  const editions = [...new Set(LAYERS.flatMap((l) => l.catalog ?? []))].flatMap((k) => editionOf([k]));
  const layerModules: PanelModule[] = BY_MODULE.map((g) => ({
    key: g.module,
    title: MODULE_INFO[g.module].title,
    letter: MODULE_INFO[g.module].key,
    icon: MODULE_INFO[g.module].icon,
    blurb: MODULE_INFO[g.module].blurb,
    sections: [],
    rows: g.layers.filter(offered).map((l) => {
      const sources = (l.catalog ?? []).map((k) => PROVENANCE[k]).filter(Boolean).map((d) => ({ title: d.title, publisher: d.publisher, url: d.url, licence: d.licence, edition: d.edition, lastChecked: d.lastChecked }));
      const def = l.requires ? manifest?.[l.requires as keyof LayerManifest] : null;
      return {
        id: l.id,
        label: l.title,
        aside: isAside(g.module, l.id),
        on: !!show[l.id],
        status: countText(l.id),
        swatch: <Swatch spec={l.swatch} custom={customSwatch} size={l.group === "stack" ? "row" : "ref"} />,
        title: [l.note, ...editionOf(l.catalog)].filter(Boolean).join("\n") || undefined,
        search: [l.title, l.note, l.agency?.name, l.agency?.role, MODULE_INFO[g.module].title, ...sources.map((d) => d.publisher)].filter(Boolean).join(" ").toLowerCase(),
        sources,
        home: l.home ? { path: l.home.path, title: l.home.title } : l.id === "leases" ? { path: "/leases", title: "State leases" } : undefined,
        fixture: def?.fixture ? def.source ?? "Fixture" : null,
        legend: keys[l.id] ?? (l.legend ? (
          <ul className="space-y-1 text-[12px] text-ink-soft">{l.legend.map((x) => <li key={x.label} className="flex items-center gap-2"><Swatch spec={x.swatch} size="ref" custom={customSwatch} />{x.label}</li>)}</ul>
        ) : undefined),
      };
    }),
  })).filter((g) => g.rows.length);
  // Infrastructure has no layers: its rows are the kinds of lease. It is there whenever Lease sites is.
  const hasLeases = LAYERS.some((l) => l.id === "leases");
  const modules: PanelModule[] = MODULES.flatMap((k) => (k === "infrastructure" ? (hasLeases ? [{ key: k, title: MODULE_INFO[k].title, letter: MODULE_INFO[k].key, icon: MODULE_INFO[k].icon, blurb: MODULE_INFO[k].blurb, sections: [], rows: [] }] : []) : layerModules.filter((g) => g.key === k)));
  // A kind switched on while Lease sites is off switches Lease sites on, so the result is never an empty map.
  const shownKinds = show.leases ? kindsOn(filters) : new Set<ExploreKind>();
  const kindSet = (next: (f: Filters) => Filters) => { setFilters((f) => next(show.leases ? f : withKinds(f, new Set()))); if (!show.leases) setShow((v) => ({ ...v, leases: true })); };
  const preset = (isCalibrated(arrange) ? PRESETS.find((x) => !!x.openOnly === openOnly && STACK.every((l) => presetOn(x)[l.id] === !!show[l.id]))?.key : "") ?? "";
  const onPreset = (key: string) => {
    const x = PRESETS.find((y) => y.key === key);
    if (!x) return;
    setShow((v) => ({ ...v, ...presetOn(x) }));
    setOpenOnly(!!x.openOnly);
    // A saved view carries its arrangement: the built-in ones are the calibrated map.
    setArrange(CALIBRATED);
    if (x.frame) fit(x.frame, 10);
  };
  const stackNote = openOnly ? (
    <p className="text-[11.5px] text-ink-soft">
      Only land open to the public (CPAD access).{" "}
      <button type="button" className="font-semibold underline underline-offset-2" onClick={() => setOpenOnly(false)}>Show all</button>
    </p>
  ) : null;

  const setTerrain3D = (t: boolean) => {
    setTerrain(t);
    if (t && map.current && map.current.getPitch() < 30) map.current.easeTo({ pitch: 55, duration: reduceMotion() ? 0 : 900 });
    if (!t && map.current) map.current.easeTo({ pitch: 0, bearing: 0, duration: reduceMotion() ? 0 : 600 });
  };

  return (
    <MapControls
      key={freshKey}
      variant={variant}
      rail={rail}
      arrange={{
        look: arrange.look,
        front: arrange.front,
        calibrated: isCalibrated(arrange),
        onLook: (id) => setArrange((a) => { const look = { ...a.look }; const n = nextLook(look[id]); if (n) look[id] = n; else delete look[id]; return { ...a, look }; }),
        onFront: (id) => setArrange((a) => ({ ...a, front: a.front[a.front.length - 1] === id ? a.front.filter((x) => x !== id) : [...a.front.filter((x) => x !== id), id] })),
        onReset: () => setArrange(CALIBRATED),
        mine: mine.map((v) => v.name),
        onSave: (name) => setMine(saveMyView({ name, on: LAYERS.filter((l) => show[l.id] && !l.fixed).map((l) => l.id), arrange, openOnly })),
        onMine: (name) => { const v = mine.find((x) => x.name === name); if (!v) return; setShow((s) => ({ ...s, ...Object.fromEntries(LAYERS.filter((l) => !l.fixed && l.group !== "ambient").map((l) => [l.id, v.on.includes(l.id)])) })); setOpenOnly(!!v.openOnly); setArrange(v.arrange); },
        onRemove: (name) => setMine(removeMyView(name)),
      }}
      modules={modules}
      on={show}
      onSet={setLayers}
      colorBy={colorBy}
      setColorBy={setColorBy}
      onToggleLayer={toggle}
      editions={editions}
      overlays={overlays}
      overlayVis={overlayVis}
      setOverlayVis={setOverlayVis}
      terrain={terrain}
      setTerrain={setTerrain3D}
      clouds={!!show.clouds}
      onClouds={LAYERS.some((l) => l.id === "clouds") ? () => toggle("clouds") : undefined}
      cloudsAt={cloudsAt}
      filterCount={nActive}
      presets={PRESETS}
      preset={preset}
      onPreset={onPreset}
      stackNote={stackNote}
      maxHeight={variant === "panel" && !zoomedIn ? panelMaxH : null}
      datasets={meta?.datasets ?? []}
      kinds={{
        counts: nKinds,
        on: shownKinds,
        filtered: show.leases && kindsFiltered(filters),
        toggle: (k) => kindSet((f) => toggleKind(f, k)),
        only: (k) => kindSet((f) => onlyKind(f, k)),
        isOnly: (k) => show.leases && isOnlyKind(filters, k),
        switchAll: () => (show.leases ? setFilters((f) => switchKinds(f)) : kindSet((f) => switchKinds(f, true))),
        setAll: (to) => (to ? kindSet((f) => allKinds(f, true)) : setFilters((f) => allKinds(f, false))),
        set: (ks) => kindSet((f) => withKinds(f, new Set(ks.length ? ks : EXPLORE_KINDS))),
      }}
      watch={{ on: filters.watch, set: (on) => setFilters((f) => ({ ...f, watch: on })), total: watchLeases + (show.oilgas ? watchFp.length + watchCounts.idle : 0) }}
      filterProps={{ f: filters, set: setFilters, counties, waterbodies, methods: meta?.methods ?? {} }}
      matchText={`${filtered.length.toLocaleString()} of ${all.length.toLocaleString()} lease sites match.`}
      onClearFilters={() => { forgetKinds(); setFilters((f) => ({ ...EMPTY, q: f.q })); }}
    />
  );
  };

  // ---- left panel: one list at a time, in tabs (shared by desktop sidebar and mobile sheet)
  const tabs: { key: ListTab; label: string; count: number | null; on: boolean }[] = [
    { key: "leases", label: listLabel("leases", "Leases"), count: loaded.leases ? inView.length : null, on: show.leases },
    { key: "lands", label: listLabel("lands", "Public lands"), count: landLoaded ? placesInView.length : null, on: spacesOn },
    ...(show.oilgas ? [{ key: "oilgas" as ListTab, label: listLabel("oilgas", "Oil & gas"), count: loaded.oilgas ? ogCount : null, on: true }] : []),
    // (No Nature tab on a site built without the Nature module: site.config.json.)
    // (A phone with Nature on counts what is in view, as the other tabs do; else every species of the lists.)
    ...(HAS_NATURE ? [{ key: "species" as ListTab, label: "Nature", count: mobile && natureOn ? natureView?.length ?? null : speciesCounts.shown + delisted.length, on: !mobile || natureOn }] : []),
  ];
  const curTab: ListTab = tab === "oilgas" && !show.oilgas ? "leases" : tab;
  const tabBar = (
    <div role="tablist" aria-label="Lists" className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-cream px-3 pt-2 md:px-4">
      {tabs.map((t) => (
        <button
          key={t.key}
          id={`list-tab-${t.key}`}
          type="button"
          role="tab"
          aria-selected={curTab === t.key}
          aria-controls="list-scroll"
          onClick={() => { setTab(t.key); scrollListTop(); }}
          className={`-mb-px flex min-h-11 items-center gap-2 whitespace-nowrap rounded-t-xl border font-semibold transition-colors ${tabs.length > 2 ? (mobile ? "min-w-0 flex-1 flex-col justify-center gap-0.5 px-1 py-1 text-[13px]" : tabs.length > 3 ? "!gap-1.5 px-1.5 text-[13px]" : "px-2.5 text-[13.5px]") : "px-3.5 text-[14.5px]"} ${curTab === t.key ? "border-line border-b-cream bg-cream text-ink" : "border-transparent text-ink-soft hover:text-ink"} ${t.on ? "" : "opacity-60"}`}
        >
          {t.label}
          <span className={`rounded-full px-2 py-0.5 text-[12px] tabular-nums ${curTab === t.key ? "bg-primary text-on-primary" : "bg-sand text-ink-soft"}`} aria-live="polite">{t.count == null ? "…" : tabs.length > 2 && mobile && t.count >= 10000 ? `${Math.round(t.count / 1000)}k` : t.count.toLocaleString()}</span>
        </button>
      ))}
    </div>
  );
  const offCard = (what: string, turnOn: () => void) => (
    <div className="card p-4 text-[13.5px] text-ink-soft">
      {what} {what.endsWith("s") ? "are" : "is"} switched off on the map.{" "}
      <button type="button" onClick={turnOn} className="font-semibold text-ink underline underline-offset-2">Turn on</button>
    </div>
  );
  // Phones: the intro is one line with "More", so the half-open sheet shows a whole card under it.
  const listNote = (t: string) => mobile ? (
    <p className="mb-2 flex items-baseline gap-2 text-[12px] text-ink-faint" data-intro>
      <span className={introOpen ? "" : "min-w-0 flex-1 truncate"}>{t}</span>
      <button type="button" onClick={() => setIntroOpen((v) => !v)} aria-expanded={introOpen} className="shrink-0 font-semibold text-ink-soft underline underline-offset-2">{introOpen ? "Less" : "More"}</button>
    </p>
  ) : <p className="mb-2.5 text-[12px] text-ink-faint">{t}</p>;
  const panel = (
    <div className="flex h-full flex-col">
      {/* Phones: the map controls live in their own Layers sheet; this sheet is tabs and cards only. */}
      {tabBar}
      <div className={`min-h-0 flex-1 overscroll-contain px-4 pb-6 pt-3 ${mobile && sheet !== "full" ? "overflow-hidden" : "overflow-y-auto"}`} id="list-scroll" data-sheet-scroll role="tabpanel" aria-labelledby={`list-tab-${curTab}`}>
        {error && <p className="rounded-lg bg-clay/10 p-3 text-sm text-clay">Could not load map data: {error}</p>}
        {missingPrc && (
          <div role="alert" className="mb-4 rounded-2xl border border-clay/40 bg-clay/5 p-3.5 text-[13px]">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-ink">PRC {missingPrc} isn&apos;t in the lease layer.</p>
              <button type="button" onClick={() => setMissingPrc(null)} className="rounded-full px-1.5 text-ink-faint hover:text-ink" aria-label="Dismiss">✕</button>
            </div>
            <p className="mt-1 text-ink-soft">
              This map shows the State Lands Commission&apos;s public lease layer{meta?.file ? ` (snapshot ${meta.file.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? ""})` : ""}. The number may be mistyped, or the lease may have ended or not be mapped. Search above for another PRC or a place.
            </p>
          </div>
        )}
        {filters.watch && curTab !== "lands" && <WatchSummary counts={watchCounts} ogOn={show.oilgas} />}

        {curTab === "leases" && (
          <section aria-label="Lease sites in view">
            {!show.leases ? offCard(layerById("leases")?.title ?? "Lease sites", () => setShow((v) => ({ ...v, leases: true }))) : (
              <>
                {listNote(`State Lands Commission lease sites in view${filtered.length !== all.length ? ` · ${filtered.length.toLocaleString()} of ${all.length.toLocaleString()} match filters` : ""}. Highest screen score first.`)}
                {!loaded.leases && !error && <ListSkeleton />}
                {inView.length === 0 && loaded.leases && (
                  <div className="card p-4 text-sm text-ink-soft">
                    No lease sites here with these filters. Zoom out or{" "}
                    <button className="underline" onClick={() => setFilters(EMPTY)}>clear filters</button>.
                  </div>
                )}
                <ul className="space-y-2" aria-label="Lease sites in view">
                  {inView.slice(0, limit).map((l) => (
                    <LeaseCard key={l.p} l={l} active={hover === l.p} selected={selected === l.p} onHover={setHover} onSelect={selectFly} onFly={flyIn} watch={filters.watch ? leaseWatch(l).map((r) => r.reason) : undefined} />
                  ))}
                </ul>
                {inView.length > limit && (
                  <button type="button" onClick={() => setLimit((n) => n + PAGE * 2)} className="mt-3 min-h-10 w-full rounded-full border border-line bg-paper text-[13px] font-medium text-ink-soft hover:border-ink-soft">
                    Show more ({(inView.length - limit).toLocaleString()} left)
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {curTab === "lands" && (
          <section aria-label="Public lands in view">
            {!spacesOn ? offCard(listLabel("lands", "Public lands"), () => setShow((v) => ({ ...v, ...Object.fromEntries(LAND_KEYS.map((k) => [k, true])) }))) : (
              <>
                {listNote(`${LAND_KEYS.filter((k) => show[k]).map((k) => (layerById(k)?.title ?? k).replace(" lands", "")).join(", ")} land in view${openOnly ? ", open to the public" : ""} (CPAD), largest first. Click any green area on the map to select it.`)}
                {!landLoaded && <ListSkeleton />}
                {landLoaded && placesInView.length === 0 && <div className="card p-3 text-[13px] text-ink-soft">None in this view yet. Pan or zoom the map.</div>}
                <ul className="space-y-2">
                  {placesInView.slice(0, limit).map((p) => (
                    <PlaceCard
                      key={p.id}
                      p={p}
                      selected={selectedPlace === p.id}
                      onSelect={selectPlaceFit}
                      onFly={flyPlace}
                      say={unitsCtx ? resolveSite(unitsCtx, p.id) : undefined}
                    />
                  ))}
                </ul>
                {placesInView.length > limit && (
                  <button type="button" onClick={() => setLimit((n) => n + PAGE * 2)} className="mt-3 min-h-10 w-full rounded-full border border-line bg-paper text-[13px] font-medium text-ink-soft hover:border-ink-soft">
                    Show more ({(placesInView.length - limit).toLocaleString()} left)
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {curTab === "species" && !mobile && <SpeciesPanel key={freshKey} selected={species?.id ?? null} onSelect={onSpeciesPick} edition={speciesCounts.edition} />}
        {/* Phones: what is in view, rarest first; the whole list is the Nature browser. */}
        {curTab === "species" && mobile && (
          <section aria-label="Nature in view" id="nature-view">
            {!natureOn ? offCard("Nature", () => setShow((v) => ({ ...v, ...switchModule("nature", v) }))) : (
              <>
                {listNote("Listed animals and plants with a published area in view, rarest first. Tap one to see its area on the map. Areas are general; they do not show where individual animals or plants are.")}
                {!natureView && <ListSkeleton />}
                {natureView && natureView.length === 0 && <div className="card p-3 text-[13px] text-ink-soft">None with a published area in this view. Pan or zoom the map.</div>}
                {natureView && natureView.length > 0 && <NatureList key={freshKey} rows={natureView} selected={species?.id ?? null} onPick={pickNature} />}
              </>
            )}
            <a href="/species" className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-line bg-paper text-[13.5px] font-semibold text-ink">Browse all {(speciesCounts.shown + delisted.length).toLocaleString()} species</a>
          </section>
        )}
        {curTab === "oilgas" && ogCard}
        {curTab === "oilgas" && show.oilgas && (
          <section id="sec-og" aria-label="State oil and gas in view" className="mb-6">
            {listNote(filters.watch ? "Worth watching: flagged footprints and idle wells in view, each with its reason." : "Offshore lease footprints, former leases and marine oil terminals (CSLC); wells on state leases (CalGEM). Click one on the map for its card.")}
            {og && (
              <>
                <ul className="mb-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] text-ink-soft">
                  <li className="flex items-center gap-1.5"><FootprintMini /> Lease footprints <b className="ml-auto tabular-nums text-ink">{new Set(ogInView.fps.map((f) => f.properties.recordsKey)).size}</b></li>
                  <li className="flex items-center gap-1.5"><MarkIcon glyph={MARK_GLYPH.terminal} st={MARK.terminal} size={14} /> Terminals <b className="ml-auto tabular-nums text-ink">{ogInView.terminals}</b></li>
                  {WELL_GROUPS.filter((g) => ogParts[`well-${g.key}`]).map((g) => (
                    <li key={g.key} className="flex items-center gap-1.5"><WellDot g={g.key} /> {g.label} wells <b className="ml-auto tabular-nums text-ink">{ogInView.wells.filter((w) => w.properties.statusGroup === g.key).length.toLocaleString()}</b></li>
                  ))}
                </ul>
                {filters.watch && (
                  <ul className="mb-3 space-y-1.5" aria-label="Worth watching: oil and gas">
                    {[...new Map(ogInView.fps.map((f) => [f.properties.recordsKey, f])).values()].map((f) => (
                      <li key={f.properties.prc}>
                        <button type="button" onClick={() => { selectOg({ kind: "footprint", id: f.properties.prc }); zoomFootprint(f.properties.prc); }} className="card w-full p-2.5 text-left hover:border-sage">
                          <span className="flex items-center text-[13px] font-semibold text-ink">PRC {f.properties.prc}</span>
                          {(fpWatch.get(f.properties.prc) ?? []).map((r) => <span key={r.key} className="block text-[12px] text-ink-soft">{r.reason}</span>)}
                        </button>
                      </li>
                    ))}
                    {ogInView.wells.slice(0, 25).map((w) => (
                      <li key={w.properties.api}>
                        <button type="button" onClick={() => selectOg({ kind: "well", id: w.properties.api, coords: w.geometry.coordinates as [number, number] })} className="card w-full p-2.5 text-left hover:border-sage">
                          <span className="flex items-center text-[13px] font-semibold text-ink">Well {w.properties.leaseName} {w.properties.wellNumber}</span>
                          <span className="block text-[12px] text-ink-soft">CalGEM lists this well as Idle. API {w.properties.api}.</span>
                        </button>
                      </li>
                    ))}
                    {ogInView.wells.length > 25 && <li className="text-[12px] text-ink-faint">{ogInView.wells.length - 25} more idle wells in view; zoom in to see them listed.</li>}
                  </ul>
                )}
                <details className="group">
                  <summary className="cursor-pointer text-[13px] font-semibold text-ink">Former state offshore oil leases ({og.former.length})<span className="ml-1 text-[11.5px] font-normal text-ink-faint">quitclaimed or terminated, from CSLC&apos;s tables</span></summary>
                  <div className="mt-2"><FormerTable former={og.former} records={og.records} onShow={showFormer} /></div>
                </details>
              </>
            )}
            {!og && <ListSkeleton />}
          </section>
        )}

        <SourceNote meta={meta} manifest={manifest} overlays={overlays} onFront={COVER ? toFrontRef : undefined} />
      </div>
    </div>
  );

  // ---- phones: the sheet's one line. Nothing selected: what is in view, for every kind that is on (a tap opens the
  // lists). Something selected: that thing, one fact about it, and the way to its file (its card stays on the map).
  const sheetParts: [string, number | null][] = [
    ...(show.leases ? [["Leases", loaded.leases ? counts.leases : null] as [string, number | null]] : []),
    ...(spacesOn ? [["Public lands", landLoaded ? placesInView.length : null] as [string, number | null]] : []),
    ...(show.oilgas ? [["Oil & gas", loaded.oilgas ? ogCount : null] as [string, number | null]] : []),
    ...(natureOn ? [["Nature", natureView ? natureView.length : null] as [string, number | null]] : []),
  ];
  const sheetTitle = sheetParts.map(([k, n]) => `${sheetParts.length > 3 ? k.replace("Public lands", "Lands") : k} ${n == null ? "…" : n.toLocaleString()}`).join(" · ") || "Nothing switched on";
  const details = (t: ListTab) => {
    setTab(t);
    setSheet("half");
    scrollListTop();
  };
  /** Let go of whatever is selected: its outline or area, its card, and any layer switched on only for it. */
  const clearSel = () => {
    select(null);
    selectPlace(null);
    setOgSel(null);
    setSpecies(null);
    setHere(null);
  };
  const clearSelRef = useRef(clearSel);
  clearSelRef.current = clearSel;
  /** What is selected, by name: shown as a chip at the top of the map, with the way out. */
  const selName = species ? species.n : sel ? sel.n : selPlace ? selPlace.name : ogSel && show.oilgas ? (ogSel.kind === "well" ? `Well API ${ogSel.id}` : ogSel.kind === "terminal" ? `Marine oil terminal, berth ${ogSel.id}` : `Offshore lease PRC ${ogSel.id}`) : here?.name ? here.name.text : null;
  const selNameRef = useRef(selName);
  selNameRef.current = selName;
  /** The phone sheet's line for the selection: its name, one fact, and its file (or its details in the list). */
  const selLine: { name: string; fact: string; href?: string; list?: ListTab } | null =
    species ? { name: species.n, fact: (chips(species).find((c) => !c.part && !c.quiet) ?? chips(species)[0])?.label.replace(/ \(.*\)$/, "") ?? "Listed species", href: `/species/${species.id}` }
    : sel ? { name: sel.n, fact: `PRC ${sel.p}`, href: `/lease/${encodeURIComponent(sel.p)}` }
    : selPlace ? { name: selPlace.name, fact: selPlace.manager ?? "Public land", list: "lands" }
    : ogSel && show.oilgas && selName ? { name: selName, fact: "State oil & gas", list: "oilgas" }
    : here?.name ? { name: here.name.text, fact: placeSel ? (placeSel.kind === "county" ? "County" : placeSel.what) : "Place", href: placeSel?.href }
    : null;
  // ---- files and collections over the map
  const closeSheet = useCallback(() => { setWide(false); if (location.pathname !== "/") router.push(`/${location.search}`); }, [router]);
  const routeRef = useRef(route);
  routeRef.current = route;
  /** Keep a point of the map in the strip beside the open file: pan only if it is hidden, never zoom. */
  const keepInStrip = useCallback((lngLat: [number, number]) => {
    const m = map.current;
    if (!m || mobile) return;
    const W = m.getContainer().clientWidth, H = m.getContainer().clientHeight;
    const left = sheetW.current, right = W - (wideRef.current ? 0 : viewPanelRight());
    if (right - left < 40) return;
    const p = m.project(lngLat);
    if (p.x > left + 24 && p.x < right - 24 && p.y > 40 && p.y < H - 40) return;
    m.panBy([p.x - (left + right) / 2, p.y > 40 && p.y < H - 40 ? 0 : p.y - H / 2], { duration: reduceMotion() ? 0 : 600 });
  }, [mobile]);
  const boxInView = (b: [number, number, number, number]) => { const v = map.current?.getBounds(); return !!v && b[0] < v.getEast() && b[2] > v.getWest() && b[1] < v.getNorth() && b[3] > v.getSouth(); };
  // The address names a file: its item is selected on the map (as its card would), and brought into view.
  const fileKey = route?.type === "file" ? `${route.kind}:${route.id}` : "";
  const firstFile = useRef(true);
  const doneFile = useRef("");
  useEffect(() => {
    if (!fileKey) { doneFile.current = ""; firstFile.current = false; return; }
    if (doneFile.current === fileKey) return;
    const [kind, id] = [fileKey.slice(0, fileKey.indexOf(":")), fileKey.slice(fileKey.indexOf(":") + 1)];
    // The first address of the visit (a pasted link): frame the item. Later: leave the view, pan only if it is hidden.
    const first = firstFile.current && !backView.current;
    const whenMap = (fn: () => void, tries = 40) => (map.current?.loaded() ? fn() : tries > 0 ? void setTimeout(() => whenMap(fn, tries - 1), 300) : undefined);
    if (kind === "lease") {
      if (!byPrc.size) return; // again when the leases are in
      doneFile.current = fileKey;
      firstFile.current = false;
      const l = byPrc.get(id);
      if (!l) return;
      if (selected !== id) select(id);
      whenMap(() => (first ? focusLease(l) : keepInStrip(l.pts[0])));
    } else if (kind === "species") {
      doneFile.current = fileKey;
      firstFile.current = false;
      speciesById(id).then((sp) => { if (!sp) return; if (speciesRef.current?.id !== id) selectSpeciesRef.current(sp, { fit: false, tab: false, visit: true }); if (sp.bbox) whenMap(() => { if (first || !boxInView(sp.bbox!)) fit(sp.bbox!, 9.5); }); });
    } else {
      doneFile.current = fileKey;
      firstFile.current = false;
      loadPlaces().then((ps) => { const pl = ps.find((x) => x.href === `/${kind}/${id}`); if (!pl) return; if (placeSelRef.current?.slug !== pl.slug) openPlaceRef.current(pl, false); if (pl.bbox) whenMap(() => { if (first || !boxInView(pl.bbox!)) fit(pl.bbox!, 11); }); });
    }
  }, [fileKey, byPrc, selected, select, focusLease, keepInStrip, fit]);
  const placeSelRef = useRef(placeSel);
  placeSelRef.current = placeSel;
  // A link back to the map that names something to select ("Map" on a card, a search result): select it here.
  applyAddress.current = (sp) => {
    const sel0 = (sp.get("select") ?? "").split(":");
    const from0 = sp.get("from");
    setFrom(from0 && from0.startsWith("/") && !from0.startsWith("//") ? from0 : null);
    if (sel0.length === 2 && sel0[0] === "species") speciesById(sel0[1]).then((x) => x && selectSpeciesRef.current(x, { visit: true, tab: false }));
    else if (sel0.length === 2 && (sel0[0] === "county" || sel0[0] === "agency")) loadPlaces().then((ps) => { const pl = ps.find((x) => x.href === `/${sel0[0]}/${sel0[1]}`); if (pl) openPlaceRef.current(pl, true); });
    else if (sp.get("prc")) { const prc = sp.get("prc")!; const l = byPrc.get(prc); select(prc, sp.get("fly") !== "1"); if (l && sp.get("fly") === "1") void flyInLease(l); }
    const t0 = sp.get("tab") as ListTab | null;
    if (t0 && LIST_TABS.includes(t0)) setTab(t0);
  };
  const sheetApi = useMemo<SheetApi>(() => ({
    close: closeSheet,
    wide,
    setWide,
    phone: mobile,
    // Fly in moves the real map; the file stays open.
    fly: (kind, id) => {
      if (kind === "lease") { const l = byPrc.get(id); if (l) void flyInLease(l); }
      else if (kind === "species") speciesById(id).then((sp) => sp?.bbox && fit(sp.bbox, 9.5));
      else loadPlaces().then((ps) => { const pl = ps.find((x) => x.href === `/${kind}/${id}`); if (pl?.bbox) fit(pl.bbox, 11); });
    },
  }), [closeSheet, wide, mobile, byPrc, flyInLease, fit]);

  // ---- start fresh: clears what was clicked (selection, cards, an open file, the widened panel, search text,
  // every lease and infrastructure filter, colour-by, layers and modules back to the default set). It does not move
  // the map; the California button with the zoom controls does that, and lets go of the selection too.
  const freshRef = useRef<() => void>(() => {});
  const startFresh = () => {
    const m = map.current;
    const c = m?.getCenter();
    setUndo({ show, filters, openOnly, colorBy, terrain, arrange, tab, selected, selPlace, species, here, ogSel, ogParts, from, path: location.pathname + location.search, cam: m && c ? { center: [c.lng, c.lat], zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() } : null });
    // Everything that was clicked is cleared; the map stays where it is (the California button moves the map).
    visit.current = [];
    forgetModules();
    forgetKinds();
    prevView.current = null;
    setFlown(null);
    setHover(null);
    setShow((v) => ({ ...defaultsOn(reduceMotion()), clouds: !!v.clouds }));
    setFilters(EMPTY);
    setOpenOnly(false);
    setColorBy("lease");
    setArrange(CALIBRATED);
    setOgParts({ ...OG_DEFAULT });
    setTab("leases");
    setFrom(null);
    setMissingPrc(null);
    setWide(false);
    clearSel();
    setFreshKey((k) => k + 1);
    if (mobile) { setSheet("peek"); setLayersOpen(false); }
    if (location.pathname !== "/") router.push("/");
  };
  freshRef.current = startFresh;
  const undoFresh = () => {
    const u = undo;
    if (!u) return;
    setUndo(null);
    setShow(u.show); setFilters(u.filters); setOpenOnly(u.openOnly); setColorBy(u.colorBy); setArrange(u.arrange); setOgParts(u.ogParts); setTab(u.tab); setFrom(u.from);
    setSelected(u.selected); setPinned(u.selected); setSelPlace(u.selPlace); setSelectedPlace(u.selPlace?.id ?? null); setSpecies(u.species); setHere(u.here); setOgSel(u.ogSel); setTerrain(u.terrain);
    if (u.cam && map.current) { away.current = true; map.current.jumpTo(u.cam); }
    if (u.path.split("?")[0] !== "/") router.push(u.path);
  };
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 6500); return () => clearTimeout(t); }, [undo]);

  /** The I key: every kind of lease, or none (Lease sites comes on with them). */
  const kindsKey = useRef<() => void>(() => {});
  kindsKey.current = () => { if (!LAYERS.some((l) => l.id === "leases")) return; if (show.leases) setFilters((f) => switchKinds(f)); else { setFilters((f) => switchKinds(withKinds(f, new Set()), true)); setShow((v) => ({ ...v, leases: true })); } };
  // Lease sites switched on while no kind is on: every kind comes on with it (never an empty layer).
  const leasesWas = useRef(show.leases);
  useEffect(() => { if (show.leases && !leasesWas.current && filters.none) setFilters((f) => allKinds(f, true)); leasesWas.current = show.leases; }, [show.leases, filters.none]);
  // Esc steps back one level: the file, then the widened panel, then the selection. Shift + Esc starts fresh.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || coverUp()) return;
      if (e.shiftKey) { e.preventDefault(); freshRef.current(); return; }
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") && (t as HTMLInputElement).value) return;
      if (routeRef.current) closeSheet();
      else if (selNameRef.current) clearSelRef.current();
    };
    // A module's letter (L, I, A, O, N, W) switches it off and on (when no text box has the keys).
    const onLetter = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || coverUp()) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const mod = MODULES.find((m) => MODULE_INFO[m].key === e.key.toUpperCase());
      if (mod === "infrastructure") kindsKey.current();
      else if (mod) setShow((v) => ({ ...v, ...switchModule(mod, v) }));
    };
    window.addEventListener("keydown", onLetter);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keydown", onLetter); };
  }, []);
  /** The rows of "what is here": what reference layers have under the tap, then oversight. */
  const hereRows = (tall: boolean) => here && (
    <>
      {here.items.length > 0 && (
        <div data-here-items role="list" className="divide-y divide-line/60">
          {here.items.slice(0, 6).map((it) => <PlusRow key={it.key} name={it.title} text={it.subtitle} sub={it.layerTitle} href={it.page} link="Open" tall={tall} />)}
        </div>
      )}
      {hereCtx && hereCtx.items.length > 0 && <div className={here.items.length ? "border-t border-line/60" : ""}><ContextList items={hereCtx.items} variant="rows" tall={tall} onSpecies={showSpecies} onPlace={openPlace} /></div>}
    </>
  );
  /** Where the card of a tap opens: at the tap (a place chosen by name: in view, at its middle if that is in view). */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hereAt = useMemo(() => (here ? anchorAt(here.name?.at ?? here.at) : null), [here, anchorAt, anchorTick]);
  /** The card of a tapped name (a county, an agency area, a landmark), in place of "what is here". */
  const nameCard = (tall: boolean) => here?.name && (
    <NameCard hit={here.name} byName={here.byName} tall={tall} onClose={() => setHere(null)} onFly={(b) => fit(b, 11)} onPlace={onCardPlace}>{hereRows(tall)}</NameCard>
  );
  /** A well, a terminal or an offshore lease: a small card at the tap that leads to its details (in the list; on a phone, the sheet). */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ogAt = useMemo(() => (ogSel && show.oilgas ? anchorAt(ogSel.coords ?? (here?.taken ? here.at : null)) : null), [ogSel, show.oilgas, here, anchorAt, anchorTick]);

  // ---- a card does not outlive its place. Each time the map comes to rest: if what is selected has left the screen,
  // or the map has been zoomed out so far that a pointer to it means nothing (back to the whole state from closer in;
  // a point from well over two zoom levels closer; an area shrunk to a speck), the selection is let go, with its
  // card, chip and outline. A file open beside the map keeps its item.
  const selKey = species ? `s:${species.id}` : sel ? `l:${sel.p}` : selPlace ? `p:${selPlace.id}` : ogSel && show.oilgas ? `o:${ogSel.kind}:${ogSel.id}` : here?.name ? `n:${here.name.text}` : here && !here.taken ? `h:${here.at.join(",")}` : "";
  /** The closest zoom the map has rested at since this selection was made. */
  const seen = useRef({ key: "", max: 0 });
  if (seen.current.key !== selKey) seen.current = { key: selKey, max: map.current?.getZoom() ?? 0 };
  const placeLook = useRef(() => {});
  placeLook.current = () => {
    const m = map.current;
    if (!m || !selKey || m.isMoving()) return;
    const z = m.getZoom(), t = seen.current;
    // (While a file is open, or a saved view is being put back, nothing is let go; the closest zoom is still noted.)
    if (routeRef.current || restored.current === "pending") { t.max = Math.max(t.max, z); return; }
    const W = m.getContainer().clientWidth, H = m.getContainer().clientHeight - (mobile ? sheetVisible.current : 0);
    const onScreen = (ll: [number, number]) => { const q = m.project(ll); return q.x >= 0 && q.x <= W && q.y >= 0 && q.y <= H; };
    const px = (b: [number, number, number, number]) => { const a = m.project([b[0], b[3]]), c = m.project([b[2], b[1]]); return { l: Math.min(a.x, c.x), r: Math.max(a.x, c.x), t: Math.min(a.y, c.y), b: Math.max(a.y, c.y) }; };
    const far = t.max - z >= 2.5;
    let gone = false;
    const point = (ll: [number, number]) => { if (!onScreen(ll) || (far && z < 9.5)) gone = true; };
    const area = (b: [number, number, number, number]) => { const q = px(b); if (q.r < 0 || q.l > W || q.b < 0 || q.t > H || (t.max - z >= 2 && Math.max(q.r - q.l, q.b - q.t) < 24)) gone = true; };
    if (species) { if (species.bbox) area(species.bbox); }
    else if (sel) { if (!sel.pts.some(onScreen) || (far && z < 9.5)) gone = true; }
    else if (selPlace) area(selPlace.bbox);
    else if (ogSel) { if (ogSel.coords) point(ogSel.coords); }
    else if (here?.name) { if (placeSel?.bbox) area(placeSel.bbox); else if (!here.byName) point(here.name.at); }
    else if (here) point(here.at);
    if (!gone && z <= homeZoom.current + PAST_STATE && t.max > homeZoom.current + 1) gone = true;
    if (gone) return clearSelRef.current();
    t.max = Math.max(t.max, z);
    // Still in view, but the card's own point is not: the card moves to a point that is.
    const at = species ? speciesAt : ogSel ? ogAt : here?.name || (here && !here.taken) ? hereAt : null;
    if (at && !onScreen(at)) { if (species) speciesClick.current = null; setAnchorTick((n) => n + 1); }
  };
  useEffect(() => {
    if (!mapObj) return;
    const f = () => placeLook.current();
    mapObj.on("moveend", f);
    return () => { mapObj.off("moveend", f); };
  }, [mapObj]);

  // The file sheet: from the left panel's edge, as wide as its content needs (920 px at most), always leaving a strip
  // of map (96 px) before the right panel. Where there is no room for that, the right panel tucks away meanwhile.
  const panelRight = VIEW_W + 24;
  // ---- the cover's first page: the layers panel's own modules, and Explore.
  const coverModules: CoverModule[] = useMemo(() => {
    if (cover === "off") return [];
    const offered = (l: (typeof LAYERS)[number]) => !l.requires || !manifest || !!manifest[l.requires as keyof LayerManifest];
    const hasLeases = LAYERS.some((l) => l.id === "leases");
    return MODULES.flatMap((k): CoverModule[] => {
      const info = MODULE_INFO[k];
      if (k === "infrastructure") return hasLeases ? [{ key: k, title: info.title, icon: info.icon, blurb: info.blurb, count: EXPLORE_KINDS.length }] : [];
      const n = layersOf(k).filter(offered).length;
      return n ? [{ key: k, title: info.title, icon: info.icon, blurb: info.blurb, count: n }] : [];
    });
  }, [cover, manifest]);
  /**
   * Explore: the cover's choices become the map's, the panel lifts away, the header drops in and the two panels
   * slide in from their sides, and then the map takes its usual place (nothing on it moves: homeView) and the pointer.
   */
  const explore = useCallback((c: CoverChoice) => {
    liftMist();
    setShow((v) => ({ ...v, ...c.on }));
    setFilters((f) => (c.infra === kindsOn(f).size > 0 ? f : allKinds(f, c.infra)));
    const live = () => {
      stageTo("off");
      // The search field takes the keys (not on a touch screen, where that would raise the keyboard over the map).
      if (!window.matchMedia("(pointer: coarse)").matches) requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#site-header input")?.focus({ preventScroll: true })));
    };
    if (reduceMotion()) { live(); return; }
    stageTo("leaving");
    window.setTimeout(() => stageTo("arriving"), 480);
    window.setTimeout(live, 480 + 900);
  }, [stageTo, liftMist]);

  /**
   * Back to the front: the cover comes up again over the map as it is (nothing reloads; the switches on its first
   * page show what is on now). An open file or collection closes, and the address is the bare one again.
   */
  const toFront = useCallback(() => {
    setWide(false);
    setSheet("peek");
    setLayersOpen(false);
    if (location.pathname !== "/") router.push("/");
    else setAddress("/");
    stageTo("up");
  }, [router, stageTo]);
  toFrontRef.current = toFront;

  const RAIL = 68;
  const tuck = fileOpen && !mobile && !wide && mapW > 0 && mapW - panelRight - 96 < 640;
  /** What the right side keeps beside a file: nothing (Wider), the rail, or the whole panel. */
  const reserve = wide ? 0 : tuck ? RAIL : panelRight;
  const fileW = !fileOpen || mobile ? 0 : Math.max(320, Math.min(wide ? 1180 : 920, mapW - reserve - (tuck ? 180 : 96)));
  sheetW.current = fileW;
  /** A click on the visible map closes the file and changes nothing else (a drag still moves the map). */
  const downAt = useRef<[number, number] | null>(null);
  pendingName.current = (kind, id) => {
    if (kind === "lease") { const l = byPrc.get(id); return { tab: `PRC ${id}`, title: l?.n ?? `PRC ${id}` }; }
    const named = kind === "species" ? (species?.id === id ? species.n : null) : placeSel?.slug === id ? placeSel.name : null;
    return { tab: kind === "species" ? "Species" : kind === "county" ? "County" : "Agency area", title: named ?? "Opening…" };
  };
  const sheetBody = (id: string) => (
    <div id={id} data-sheet-kind={waiting ? "file" : route?.type} className="@container h-full overflow-y-auto overscroll-contain">
      {waiting && pending ? (
        <header id="file-pending" aria-busy className="border-b border-line bg-paper/95">
          <div className="flex items-end gap-2 px-3 pt-2 sm:px-5">
            <span className="file-tab">{pending.tab}</span>
            <button type="button" onClick={() => { setPending(null); }} aria-label="Close the file" className="mb-1.5 ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] text-ink-soft hover:bg-sand hover:text-ink">✕</button>
          </div>
          <p className="display border-t border-line px-4 pt-6 text-[28px] leading-tight text-ink sm:px-6">{pending.title}</p>
          <div aria-hidden className="space-y-3 px-4 py-5 sm:px-6"><div className="h-4 w-1/2 animate-pulse rounded bg-sand" /><div className="h-24 animate-pulse rounded-xl bg-sand/70" /></div>
        </header>
      ) : children}
    </div>
  );

  return (
    <SheetCtx.Provider value={sheetApi}>
    <div className="fixed inset-0 flex flex-col bg-cream">
      {/* The page's heading: the map's own, unless a file or a collection is open (then theirs is the heading). */}
      {!route && <h1 className="sr-only">{THEME.brand.appName}: California State Lands Commission lease records and public spaces</h1>}
      {/* Header */}
      <header id="site-header" inert={cover !== "off" || undefined} className="relative z-30 flex items-center gap-3 border-b border-line bg-cream/95 px-3 py-2 backdrop-blur md:px-4" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <button type="button" id="start-fresh" onClick={startFresh} title="Start fresh: clear the selection, filters and layers; the map stays here" aria-label={`${THEME.brand.appName}. Start fresh: clear the selection, filters and layers; the map stays here (Shift + Esc)`} className="shrink-0 rounded-full text-left hover:opacity-85"><Brand /></button>
        <div className="min-w-0 flex-1 md:max-w-md">
          <SearchBox key={freshKey} leases={all} places={places} applied={filters.q} onPick={onPick} onClear={() => setFilters((f) => ({ ...f, q: "" }))} autoFind={findParam} />
        </div>
        {meta?.fixture && <span className="hidden lg:inline"><FixtureBadge label={`Fixture data · ${all.length} leases`} /></span>}
        <nav className="ml-auto hidden shrink-0 items-center gap-4 text-[13px] font-medium text-ink-soft md:flex" aria-label="Site">
          {BACK_URL && <a href={BACK_URL} className="underline-offset-2 hover:text-ink hover:underline">← {BACK_LABEL}</a>}
          {COVER && <button type="button" id="to-front" onClick={toFront} title="Back to the front panel" className="underline-offset-2 hover:text-ink hover:underline">Front</button>}
          <a href="/explore" className="underline-offset-2 hover:text-ink hover:underline">Explore</a>
          <a href={ABOUT_URL} className="underline-offset-2 hover:text-ink hover:underline">About</a>
          <a href="/disclaimers" className="underline-offset-2 hover:text-ink hover:underline">Disclaimers</a>
          <a href={REPO_URL} className="underline-offset-2 hover:text-ink hover:underline">Source</a>
        </nav>
      </header>

      {meta?.fixture && (
        <div className="z-20 border-b border-dashed border-clay/50 bg-clay/10 px-4 py-1 text-center text-[12px] text-clay lg:hidden">
          Fixture data: {all.length}-lease development sample, not the full dataset.
        </div>
      )}

      <div className="relative flex min-h-0 flex-1" inert={cover !== "off" || undefined}>
        {/* Desktop list */}
        {!mobile && (
          <aside
            id="left-panel"
            className="w-[360px] shrink-0 border-r border-line bg-cream lg:w-[420px] xl:w-[480px]"
            style={panelW ? { width: panelW } : undefined}
            aria-label="Stories, lease sites and places"
            inert={browseOpen || undefined}
          >
            {panel}
          </aside>
        )}
        {/* Browse: the left panel, widened over the map to two thirds of the space left of the layers panel. */}
        {!mobile && browseOpen && (
          <section id="browse-panel" aria-label="Explore" className="absolute inset-y-0 left-0 z-20 border-r border-line bg-cream shadow-[var(--shadow-sheet)]" style={{ width: `max(480px, min(1180px, calc((100vw - ${panelRight}px) * 0.667)))` }}>
            {sheetBody("browse-scroll")}
          </section>
        )}

        {/* Map */}
        <div
          ref={mapBox}
          className="relative min-w-0 flex-1"
          onPointerDown={warmContext}
          onPointerDownCapture={(e) => { downAt.current = [e.clientX, e.clientY]; }}
          onClickCapture={(e) => {
            if (!fileOpen || mobile || !(e.target as HTMLElement).closest(".maplibregl-canvas-container")) return;
            const d = downAt.current;
            if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return;
            e.stopPropagation();
            closeSheet();
          }}
        >
          {/* A file: a sheet over the map, from the left panel's edge. The map beside it is not dimmed and still moves. */}
          {!mobile && fileOpen && (
            <section id="file-sheet" data-map-cover aria-label="File" data-wide={wide ? "1" : undefined} className="file-sheet absolute inset-y-0 left-0 z-20 border-r border-line bg-paper shadow-[var(--shadow-sheet)]" style={{ width: fileW }}>
              {sheetBody("file-scroll")}
            </section>
          )}
          {undo && (
            <div id="fresh-toast" role="status" data-map-cover className="absolute bottom-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-ink/20 bg-primary px-4 py-2 text-[13px] font-medium text-on-primary shadow-[var(--shadow-sheet)]">
              Started fresh.
              <button type="button" id="fresh-undo" onClick={undoFresh} className="font-semibold underline underline-offset-2">Undo</button>
            </div>
          )}
          <MapView
            on={show}
            layerState={layerState}
            arrange={arrange}
            onLayerEvent={onLayerEvent}
            manifest={manifest}
            terrain={terrain}
            overlays={overlays}
            overlayVis={overlayVis}
            attribution={`${meta?.fixture ? "FIXTURE · " : ""}Leases: <a href="https://www.slc.ca.gov/">California State Lands Commission</a> · Not legal or survey data`}
            onViewport={onViewport}
            touch={mobile}
            onCreate={onCreate}
            onReady={onReady}
            mask={mask}
            onHome={goHome}
            onFresh={startFresh}
          />
          {/* The OpenStreetMap credit. Desktop: small quiet text in the bottom corner. Phones: inside the credits that
              the ⓘ button opens (the basemap source's own attribution), not on the map. */}
          {mobileKnown === false && <a id="osm-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="absolute bottom-[7px] right-9 z-[5] text-[10px] leading-none text-ink-soft [text-shadow:0_0_2px_#f7f3ea,0_0_2px_#f7f3ea,0_0_3px_#f7f3ea] hover:text-ink">© OpenStreetMap</a>}
          {/* Top centre of the map: what is selected (with the way out), the way back to a list, the way back from a flight. */}
          {/* (A phone: from the left edge to short of the Layers button, so a long name is cut short before it meets a button.) */}
          <div id="map-chips" className={`pointer-events-none absolute z-20 flex flex-col gap-2 ${mobile ? "left-2.5 right-[142px] top-[13px] items-start" : `top-3 -translate-x-1/2 items-center ${fileOpen ? "max-w-[40%]" : "left-1/2 max-w-[calc(100%-150px)] md:left-[calc(50%-150px)]"}`}`} style={fileOpen && !mobile ? { left: fileW + Math.max(60, (mapW - fileW - reserve) / 2) } : undefined}>
            {selName && !(fileOpen && !mobile) && (
              <span id="sel-chip" data-map-cover className="pointer-events-auto flex max-w-full items-center rounded-full border border-ink/20 bg-paper/95 text-[13px] font-semibold text-ink shadow-[0_4px_18px_rgba(43,42,38,0.14)] backdrop-blur">
                <span className="truncate py-1.5 pl-4 pr-1">{selName}</span>
                <button type="button" onClick={clearSel} aria-label={`Clear the selection: ${selName}`} title="Clear the selection (Esc)" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-sand hover:text-ink">✕</button>
              </span>
            )}
            {from && (species || placeSel) && (
              <span id="back-chip" data-map-cover className="pointer-events-auto flex max-w-full items-center rounded-full border border-ink/20 bg-paper/95 text-[13px] font-semibold text-ink shadow-[0_4px_18px_rgba(43,42,38,0.14)] backdrop-blur">
                <a href={from} onClick={(e) => { if (document.referrer && new URL(document.referrer).pathname === from.split("?")[0] && history.length > 1) { e.preventDefault(); history.back(); } }} className="truncate py-2 pl-4 pr-2 hover:underline">← Back to {backTitle(from)}</a>
                <button type="button" onClick={() => setFrom(null)} aria-label="Dismiss" className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-sand">✕</button>
              </span>
            )}
            {flown && (
              <button type="button" onClick={flyOut} className="pointer-events-auto max-w-full truncate rounded-full border border-ink/20 bg-paper/95 px-4 py-2 text-[13px] font-semibold text-ink shadow-[0_4px_18px_rgba(43,42,38,0.14)] backdrop-blur hover:bg-white">
                ← Back to previous view
              </button>
            )}
          </div>
          {/* One card for everything on the map: it opens at the place clicked, with a pointer (a lease's card is
              drawn the same way by its layer). A picked species: its area shows only while its card is open. */}
          {species && speciesAt && !(mobile && route) && (
            <MapCard map={mapObj} at={speciesAt} id="species-card" label={species.n} phone={mobile} className={mobile ? "w-[260px] p-2.5" : "w-[288px] p-3"}><SpeciesCard s={species} onClose={clearSel} /></MapCard>
          )}
          {/* A county, an agency area or a landmark tapped by its name or outline. */}
          {!species && here?.name && hereAt && !(mobile && route) && (
            <MapCard map={mapObj} at={hereAt} id="name-card" label={here.name.text} phone={mobile} className={`max-h-[60vh] overflow-y-auto overscroll-contain px-3 pb-2.5 pt-2 ${mobile ? "w-[250px]" : "w-[264px]"}`}>{nameCard(false)}</MapCard>
          )}
          {/* What is here: only after a tap on empty map (a tap that selects a lease, a land unit or a well shows that
              item's own card instead). Names only: the place, anything a reference layer has under the tap, then each
              agency or designation; a + opens a row in place. Phones show the same card. */}
          {!(mobile && route) && !species && here && hereAt && !here.name && !here.taken && (here.items.length > 0 || (hereCtx?.items.length ?? 0) > 0) && (
            <MapCard map={mapObj} at={hereAt} id="here-card" label="What is here" attrs={{ "data-context-ms": hereCtx ? hereCtx.ms.toFixed(2) : undefined, "data-context-wait": hereCtx ? String(Math.round(hereCtx.wait)) : undefined }} phone={mobile} className={`max-h-[60vh] overflow-y-auto overscroll-contain px-3 pb-2 pt-1.5 ${mobile ? "w-[250px]" : "w-[264px]"}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 truncate text-[11px] font-semibold uppercase tracking-wide text-ink-faint">What is here{here.near ? <span className="normal-case tracking-normal text-ink-soft"> · {here.near}</span> : null}</h2>
                <button type="button" onClick={() => setHere(null)} className="-mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] text-ink-faint hover:bg-sand hover:text-ink" aria-label="Close">✕</button>
              </div>
              {hereRows(false)}
            </MapCard>
          )}
          {ogSel && ogAt && !route && (
            <MapCard map={mapObj} at={ogAt} id="og-card" label={selName ?? "State oil & gas"} phone={mobile} className="w-[230px] px-3 pb-2.5 pt-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-[14.5px] font-semibold leading-snug text-ink">{selName}</h2>
                  <p className="text-[12.5px] text-ink-soft">State oil &amp; gas</p>
                </div>
                <button type="button" onClick={clearSel} className="-mr-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] text-ink-faint" aria-label="Close">✕</button>
              </div>
              <button type="button" onClick={() => details("oilgas")} className="mt-2 flex min-h-9 w-full items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-on-primary">Details</button>
            </MapCard>
          )}
          {/* View controls on the right of the map (over Nevada); content on the left. */}
          {/* Drawn once the page knows it is not a phone: a phone never builds the desktop panel, even for one render. */}
          {mobileKnown === false && controls("panel", tuck)}
        </div>

        {/* Phones: Layers button on the map, the list sheet, and the Layers sheet */}
        {mobile && !layersOpen && (
          <button
            type="button"
            onClick={() => { setLayersOpen(true); setLayersPos("half"); }}
            data-phone-layers
            className="absolute right-2.5 top-2.5 z-10 flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-paper/95 px-3 text-[14px] font-semibold text-ink shadow-[0_4px_14px_rgba(43,42,38,0.12)] backdrop-blur"
            aria-label={`Layers and filters${nActive ? `, ${nActive} filters on` : ""}`}
          >
            <LayersGlyph />
            Layers{nActive ? <span className="rounded-full bg-primary px-1.5 text-[11px] text-on-primary">{nActive}</span> : null}
          </button>
        )}
        {mobile && (
          <MobileSheet pos={sheet} setPos={setSheet} peekPx={PEEK} label="Results" onVisible={onSheetVisible} hidden={layersOpen} header={selLine ? (
            <div id="sheet-line" data-kind="selected" className="flex min-h-10 items-center gap-2 px-4 pb-2" aria-live="polite">
              <p className="flex min-w-0 flex-1 items-baseline gap-1.5 text-[14px]">
                <b className="min-w-0 truncate font-semibold text-ink">{selLine.name}</b>
                <span className="max-w-[48%] shrink-0 truncate text-[13px] text-ink-soft">{selLine.fact}</span>
              </p>
              {selLine.href
                ? <a href={selLine.href} data-open-file className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-primary px-3.5 text-[13px] font-semibold text-on-primary">Open file</a>
                : selLine.list ? <button type="button" onClick={() => details(selLine.list!)} className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-line bg-paper px-3.5 text-[13px] font-semibold text-ink">Details</button> : null}
            </div>
          ) : (
            <button type="button" id="sheet-line" data-kind="view" onClick={() => { if (sheet === "peek") setSheet("half"); }} aria-label={`In view: ${sheetTitle}. Open the lists.`} className="block min-h-10 w-full truncate px-4 pb-2 text-center text-[14px] font-semibold text-ink">{sheetTitle}</button>
          )}>{panel}</MobileSheet>
        )}
        {mobile && (route || waiting) && (
          <>
            <button type="button" id="sheet-strip" aria-label="Close and show the map" onClick={closeSheet} className="absolute inset-x-0 top-0 z-40 h-[76px]" />
            <section id={fileOpen ? "file-sheet" : "browse-panel"} aria-label={fileOpen ? "File" : "Explore"} className="absolute inset-x-0 bottom-0 top-[76px] z-40 rounded-t-2xl border-t border-line bg-paper shadow-[var(--shadow-sheet)]"
              onTouchStart={(e) => { downAt.current = [e.touches[0].clientX, e.touches[0].clientY]; }}
              onTouchEnd={(e) => { const d = downAt.current; const box = document.getElementById(fileOpen ? "file-scroll" : "browse-scroll"); if (d && e.changedTouches[0].clientY - d[1] > 90 && (box?.scrollTop ?? 0) <= 0) closeSheet(); }}>
              <div aria-hidden className="mx-auto mt-1.5 h-1 w-10 rounded-full bg-line" />
              <div className="h-[calc(100%-10px)]">{sheetBody(fileOpen ? "file-scroll" : "browse-scroll")}</div>
            </section>
          </>
        )}
        {mobile && layersOpen && (
          <MobileSheet pos={layersPos} setPos={setLayersPos} peekPx={PEEK} label="Layers" z={25} halfPx={layersHalf} scrollAtHalf header={
            <div className="flex items-center justify-between px-4 pb-1">
              <h2 className="text-[16px] font-semibold text-ink">Layers</h2>
              <button type="button" onClick={() => setLayersOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full text-[18px] text-ink-soft hover:bg-sand" aria-label="Close layers">✕</button>
            </div>
          }>
            <div className={`h-full overscroll-contain ${layersPos === "peek" ? "overflow-hidden" : "overflow-y-auto"}`} data-sheet-scroll>{controls("sheet")}</div>
          </MobileSheet>
        )}
      </div>
      {COVER && mist !== "off" && <div id="cover-mist" aria-hidden data-clear={mist === "clearing" ? "" : undefined} />}
      {COVER && cover !== "off" && (
        <Cover
          stage={cover}
          modules={coverModules}
          on={show}
          infra={!!show.leases && kindsOn(filters).size > 0}
          counts={{ leases: all.length || null, animals: speciesCounts.animals, plants: speciesCounts.plants, kinds: EXPLORE_KINDS.length }}
          onExplore={explore}
        />
      )}
    </div>
    </SheetCtx.Provider>
  );
}

function SourceNote({ meta, manifest, overlays, onFront }: { meta?: LeasesPayload["meta"]; manifest: LayerManifest | null; overlays: OverlayDef[]; onFront?: { current: () => void } }) {
  if (!meta) return null;
  const fx = manifest ? (Object.entries(manifest).filter(([, v]) => v?.fixture).map(([k]) => k) as string[]) : [];
  return (
    <footer className="mt-6 space-y-1.5 border-t border-line pt-3 text-[11px] leading-relaxed text-ink-faint">
      {meta.fixture && <FixtureBadge label={`Fixture: ${meta.counts.leases}-lease sample`} />}
      <p className="text-ink-soft">{meta.source.label}.</p>
      <p>{meta.source.completeness} “Active” is the record status in the layer, not evidence that anything is in use.</p>
      <p>Three labels: <b className="font-semibold text-ink-soft">Source data</b> is the official record; <b className="font-semibold text-ink-soft">Estimate</b> is this map&apos;s classification or score (category, kind, era, region, county, waterbody, score, candidates for review), each with its reason; <b className="font-semibold text-ink-soft">Finding</b> is an editorial determination, such as a case study. The score means “read this file first”, not a finding about any lessee.</p>
      {fx.length > 0 && <p>Placeholder layers (hand-drawn fixture outlines, not survey data): {fx.join(", ")}.</p>}
      {manifest &&
        Object.values(manifest)
          .filter((l) => l && !l.fixture)
          .map((l) => (
            <p key={l!.url}>
              <b className="font-semibold text-ink-soft">{l!.title}</b>: {l!.source}{l!.asOf ? `, ${l!.asOf}` : ""}. {l!.caveat}
            </p>
          ))}
      {overlays.map((o) => (
        <p key={o.id}>
          <b className="font-semibold text-ink-soft">{o.title}</b> (added layer){o.attribution ? `: ${o.attribution}` : ""}. {o.description}
        </p>
      ))}
      <p className="font-medium text-ink-soft">{DISCLAIMER}</p>
      <p>
        {onFront && <><button type="button" data-to-front onClick={() => onFront.current()} className="underline underline-offset-2 hover:text-ink">Front</button> ·{" "}</>}
        <a href="/explore" className="underline underline-offset-2 hover:text-ink">Explore</a> ·{" "}
        <a href={ABOUT_URL} className="underline underline-offset-2 hover:text-ink">About</a> ·{" "}
        <a href="/disclaimers" className="underline underline-offset-2 hover:text-ink">Disclaimers</a> ·{" "}
        <a href={REPO_URL} className="underline underline-offset-2 hover:text-ink">Source code</a>
        {BACK_URL && <> · <a href={BACK_URL} className="underline underline-offset-2 hover:text-ink">{BACK_LABEL}</a></>}
      </p>
      <p>Basemap © OpenMapTiles © OpenStreetMap contributors via OpenFreeMap. Terrain: AWS Terrain Tiles.</p>
    </footer>
  );
}

function LayersGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M10 3 2.5 7 10 11l7.5-4L10 3Z" />
      <path d="m2.5 10.5 7.5 4 7.5-4" />
      <path d="m2.5 14 7.5 4 7.5-4" />
    </svg>
  );
}

function FootprintMini() {
  return <span aria-hidden className="inline-block h-2.5 w-3.5 shrink-0 rounded-[2px] border border-[#7a5a1e] bg-[#d2b06a]/40" />;
}

function ListSkeleton() {
  return (
    <ul className="space-y-2" aria-hidden>
      {[0, 1, 2].map((i) => <li key={i} className="card h-[84px] animate-pulse bg-sand/60" />)}
    </ul>
  );
}

/** The header mark and name, from the theme (themes/<name>/theme.json "brand", logo.svg). */
function Brand() {
  return (
    <span className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2.5 md:min-w-0 md:justify-start">
      <span aria-hidden className="block h-9 w-9 shrink-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: LOGO }} />
      <span className="hidden min-w-0 flex-col leading-tight sm:flex">
        <span className="display text-[17px] text-ink">{THEME.brand.appName}</span>
        <span className="text-[11.5px] text-ink-faint">{THEME.brand.tagline}</span>
      </span>
    </span>
  );
}
