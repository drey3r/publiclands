"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CATS, ERAS, ERA_UNKNOWN, LEASE_MARK, LEASE_TIER, SCORE_BANDS, SCORE_UNKNOWN, TYPES } from "@/lib/legend";
import type { OverlayDef } from "@/lib/types";
import type { Module } from "@/layers/types";
import type { OnState } from "@/layers/registry";
import { allOf, isOnly, onlyLayer, switchModule } from "@/lib/modules";
import { Icon } from "./icons";
import type { ColorBy } from "./MapView";
import { KindIcon } from "./KindIcon";
import { DataDates } from "./DataDates";
import { DataLabel } from "./ui";
import { EraFilter, MoreFilters, QuickFilters, StatusFilter, chip, type FilterProps } from "./FilterPanel";
import type { Dataset, KindKey } from "@/lib/types";
import type { ExploreKind } from "@/lib/filters";
import { BASEMAP_OWN_DATE, basemap } from "@/lib/basemap";
import { THEME } from "@/lib/theme.gen";

/** Key rows with an icon: the four infrastructure kinds, then roads and bridges and shoreline protection. */
export const KIND_ROWS: { key: KindKey; label: string }[] = [
  { key: "cable", label: "Cable and telecom" },
  { key: "pipeline", label: "Pipeline" },
  { key: "outfall", label: "Water / outfall" },
  { key: "power", label: "Power" },
  { key: "roads", label: "Roads and bridges" },
  { key: "shore", label: "Shoreline protection" },
];
/**
 * The Infrastructure module's rows, one per kind of lease, in order. `find`: other words the panel's search box
 * matches ("telecom" finds Cable and telecom).
 */
const KINDS: { key: ExploreKind; label: string; find: string; tier?: 2 | 3 }[] = [
  { key: "cable", label: "Cable and telecom", find: "cable telecom telecommunications telephone telegraph fiber fibre optic communications submarine" },
  { key: "pipeline", label: "Pipeline", find: "pipeline pipelines pipe gas oil fuel" },
  { key: "outfall", label: "Water / outfall", find: "water outfall sewer intake discharge wastewater" },
  { key: "power", label: "Power", find: "power electric electricity transmission line wire kv" },
  { key: "roads", label: "Roads and bridges", find: "roads road bridge bridges highway streets" },
  { key: "shore", label: "Shoreline protection", find: "shoreline protection seawall riprap revetment bulkhead" },
  { key: "agency", label: "Public agency", find: "public agency government", tier: 2 },
  { key: "commercial", label: "Commercial and industrial", find: "commercial industrial business", tier: 2 },
  { key: "oilgas", label: "Oil and gas", find: "oil gas petroleum drilling" },
  { key: "rec", label: "Recreation", find: "recreation pier dock marina boat", tier: 3 },
  { key: "other", label: "Other", find: "other", tier: 3 },
];
const INFRA_FOUR: ExploreKind[] = ["cable", "pipeline", "outfall", "power"];

/** A source of a layer, from the data catalog: who publishes it, under what terms, and where to get it. */
export type RowSource = { title: string; publisher: string | null; url: string | null; licence: string | null; edition: string | null; lastChecked: string | null };
/** A layer in the Layers panel: its swatch is its legend, its switch its control. */
export type PanelRow = {
  id: string; label: string; on: boolean;
  /** "5,573" (in view), "Loading…", or nothing. */
  status: string;
  swatch: React.ReactNode; title?: string;
  /** The group inside its module (Lands: ownership, leases). */
  section?: string;
  /** Lower-cased text the panel's search box matches. */
  search: string; sources: RowSource[];
  /** An option beside the module's layers (county lines in Oversight): not counted by the master switch, no "only". */
  aside?: boolean;
  /** The layer's collection: a quiet "Browse" on its row. */
  home?: { path: string; title: string };
  /** A key with parts of its own (State oil & gas, sovereign lands), opened from the row while the layer is on. */
  legend?: React.ReactNode;
  fixture?: string | null;
};
/** A module of the Layers panel: Leases, Infrastructure (the kinds of lease; it has no layer rows), Lands, Oversight, Nature, Water. */
export type PanelModule = { key: Module; title: string; letter?: string; icon: string; blurb: string; sections: { key: string; title: string }[]; rows: PanelRow[] };

/** One-click views. */
export type Preset = { key: string; label: string };

type Props = {
  /** Every layer with a control, module by module. */
  modules: PanelModule[];
  /** Which layers are on (for the master switches and "only"). */
  on: OnState;
  /** Switch several layers at once (a master switch, "only", All, None). */
  onSet: (patch: OnState) => void;
  onToggleLayer: (id: string) => void;
  presets: Preset[];
  /** Key of the preset the current layers match, or "" (custom). */
  preset: string;
  onPreset: (key: string) => void;
  /** Arrange your own map: each layer on the map quieter or stronger, one brought to the front, kept views. */
  arrange?: { look: Record<string, "quiet" | "strong">; front: string[]; calibrated: boolean; onLook: (id: string) => void; onFront: (id: string) => void; onReset: () => void; mine: string[]; onSave: (name: string) => void; onMine: (name: string) => void; onRemove: (name: string) => void };
  /** Note under the modules, e.g. "Only land open to the public". */
  stackNote?: React.ReactNode;
  colorBy: ColorBy;
  setColorBy: (c: ColorBy) => void;
  /** One line per dataset on the map: its edition and when it was last checked (data/catalog.json). */
  editions: string[];
  overlays: OverlayDef[];
  overlayVis: Record<string, boolean>;
  setOverlayVis: (v: Record<string, boolean>) => void;
  terrain: boolean;
  setTerrain: (t: boolean) => void;
  /** Live clouds (a map effect, not a layer): on or off, the switch, and their model time once loaded. */
  clouds: boolean;
  onClouds?: () => void;
  cloudsAt: string | null;
  filterCount: number;
  /** Datasets with pull dates and the source's own last-updated date. */
  datasets: Dataset[];
  /**
   * The Infrastructure module: statewide counts per kind, the kinds showing on the map (none while Lease sites is
   * off), and its switches: one kind, "only" (again: what was on before), the master switch, All and None.
   */
  kinds: { counts: Record<ExploreKind, number>; on: Set<ExploreKind>; filtered: boolean; toggle: (k: ExploreKind) => void; only: (k: ExploreKind) => void; isOnly: (k: ExploreKind) => boolean; switchAll: () => void; setAll: (to: boolean) => void; set: (ks: ExploreKind[]) => void };
  /** The lease filters (in the Leases module), the match line and Clear filters. */
  filterProps: FilterProps;
  matchText: string;
  onClearFilters: () => void;
  /** "panel": floating over the map (desktop). "sheet": inside the phone bottom sheet. */
  variant?: "panel" | "sheet";
  /** Held as the rail (a file is open beside it and the map is narrow); it opens again when the file closes. */
  rail?: boolean;
  /** Floating panel: tallest it may be (px) so it stays off California at Home; it scrolls inside. */
  maxHeight?: number | null;
  /** Worth watching (Estimate, map-wide): this map flags it; the state does not. */
  watch: { on: boolean; set: (on: boolean) => void; total: number };
};

/** A lease mark as drawn on the map. */
export function LeaseSwatch({ size = 12 }: { size?: number }) {
  return <span aria-hidden className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: LEASE_MARK.fill, border: `1.5px solid ${LEASE_MARK.line}` }} />;
}

/** A lease mark at its priority tier, as drawn at mid zoom. */
function TierSwatch({ tier }: { tier: 1 | 2 | 3 }) {
  const t = LEASE_TIER[tier];
  const d = Math.round(t.r[1] * 2);
  return (
    <span aria-hidden className="inline-flex w-5 shrink-0 items-center justify-center">
      <span className="rounded-full" style={{ width: d, height: d, background: t.fill, border: `${t.width}px solid ${t.line}` }} />
    </span>
  );
}

/** What the panel is showing: the modules, or one of the things that used to be tabs. */
type PanelView = "layers" | "arrange" | "sources";
/** The Leases module's sections, which open in place: what the old panel's tabs held. */
type LeaseSec = "status" | "era" | "color" | "reference" | "sources" | "views";
const LEASE_SECS: { key: LeaseSec; label: string; find: string }[] = [
  { key: "status", label: "Status", find: "status term current expired end date non-operational abandoned inactive candidates review worth watching score region county waterbody place" },
  { key: "era", label: "Era", find: "era decade 1940 1950 1960 1970 1980 1990 2000 authorized year" },
  { key: "color", label: "Color lease sites by", find: "color colour gold category type era score" },
  { key: "reference", label: "Reference", find: "reference key legend marks candidate completed" },
  { key: "sources", label: "Sources", find: "sources data dates editions" },
  { key: "views", label: "Views", find: "views quick filters pre-1960 candidates" },
];

/** A switch, drawn the same everywhere (36×20, with a 40px-tall row as its hit area). */
export function SwitchMark({ on }: { on: boolean }) {
  return (
    <span aria-hidden data-switch={on ? "on" : "off"} className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-primary" : "bg-line"}`}>
      <span className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-paper shadow-sm transition-[left] ${on ? "left-[19px]" : "left-[3px]"}`} />
    </span>
  );
}

/**
 * The Layers panel, as modules: Leases, Infrastructure, Lands, Oversight, Nature, Water. Closed, a module is one row
 * with a master switch (it remembers what was on inside). Open, it lists its layers; each has a switch and, quietly,
 * "only", "i" and "Browse". Leases is open when the page loads and holds the lease filters in sections that open in
 * place (Status, Era, Color, Reference, Sources, Views), with the match line at its foot. Infrastructure is one
 * switch per kind of lease. One module is open at a time unless one is pinned, and only an open module's rows are in
 * the page. Stacking and looks sit behind "Arrange"; clouds and 3D terrain under "Map effects". Collapsed, the panel
 * is a slim rail of module icons. On phones it fills the Layers sheet.
 */
export function MapControls(p: Props) {
  const { variant = "panel" } = p;
  const sheet = variant === "sheet";
  const ref = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(!sheet);
  const [view, setView] = useState<PanelView>("layers");
  const [sec, setSec] = useState<LeaseSec | null>(null);
  const [more, setMore] = useState(false);
  /** The module that is open, and the one pinned open (it stays when another opens). */
  // (Leases is open when the page loads. In the phone's sheet every module starts closed, so all six are in reach at half height.)
  const [openMod, setOpenMod] = useState<Module | null>(sheet ? null : "leases");
  const [pinned, setPinned] = useState<Module | null>(null);
  const [find, setFind] = useState("");
  /** Naming a view to keep on this device (null: not asked). */
  const [keep, setKeep] = useState<string | null>(null);
  /** The row whose source, licence and download link are shown; the row whose key is open. */
  const [info, setInfo] = useState<string | null>(null);
  const [keyOpen, setKeyOpen] = useState<string | null>(null);
  const [above, setAbove] = useState(false);
  const userSet = useRef(false);

  // Floating panel: collapse to the rail when the map area is too small for it.
  useEffect(() => {
    if (sheet) return;
    const host = ref.current?.parentElement;
    if (!host) return;
    const ro = new ResizeObserver(() => {
      const small = host.clientWidth < 700 || host.clientHeight < 420;
      if (!userSet.current) setOpen(!small);
    });
    ro.observe(host);
    return () => ro.disconnect();
  }, [sheet]);

  // Scroll affordance: "More below" while anything is hidden under the bottom edge.
  const checkMore = useCallback(() => {
    const el = scroller.current;
    setMore(!!el && el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    setAbove(!!el && el.scrollTop > 4);
  }, []);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    checkMore();
    const ro = new ResizeObserver(checkMore);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [checkMore, open, view, sec, openMod]);
  useEffect(() => { if (scroller.current) scroller.current.scrollTop = 0; }, [view]);

  const setOpenByUser = (v: boolean) => {
    userSet.current = true;
    setOpen(v);
  };

  const effect = (id: string, label: string, on: boolean, set: () => void, title: string) => (
    <button type="button" id={id} role="switch" onClick={set} aria-checked={on} title={title} className={`flex ${sheet ? "min-h-11" : "min-h-8"} items-center gap-2 whitespace-nowrap rounded-lg px-1.5 text-[12.5px] font-semibold text-ink-soft hover:bg-sand hover:text-ink`}>
      {label}
      <SwitchMark on={on} />
    </button>
  );
  const terrainSwitch = effect("terrain-switch", "3D terrain", p.terrain, () => p.setTerrain(!p.terrain), "Tilt the current view with 3D terrain (or right-drag / two-finger drag to tilt)");
  const cloudsSwitch = p.onClouds ? effect("clouds-switch", "Live clouds", p.clouds, p.onClouds, "Current cloud cover over the map, passed as you zoom in. The marine layer and a few light patches are illustrative.") : null;

  // Re-render once a minute while the clouds' time is shown, so its age stays true (the map is not touched).
  const [, setMinute] = useState(0);
  useEffect(() => {
    if (!p.clouds || !p.cloudsAt) return;
    const id = setInterval(() => setMinute((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, [p.clouds, p.cloudsAt]);
  // The model time of the cloud grid actually on the map (the route's `time`), and how old that is: the grid is
  // cached for three hours, so a stale one should be plain to see.
  const cloudsDate = p.cloudsAt ? new Date(p.cloudsAt) : null;
  const cloudsOk = !!cloudsDate && !Number.isNaN(cloudsDate.getTime());
  const cloudsAgeMin = cloudsOk ? Math.max(0, (Date.now() - cloudsDate!.getTime()) / 60000) : 0;
  const cloudsTime = cloudsOk
    ? `${cloudsDate!.toDateString() === new Date().toDateString() ? "" : `${cloudsDate!.toLocaleDateString([], { month: "short", day: "numeric" })}, `}${cloudsDate!.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}`
    : null;
  const cloudsAge = cloudsAgeMin < 90 ? `${Math.round(cloudsAgeMin)} min old` : `about ${Math.round(cloudsAgeMin / 60)} h old`;
  const cloudsAsOf = p.clouds && cloudsTime ? (
    <p id="clouds-asof" className={`px-1.5 text-[11px] ${cloudsAgeMin > 240 ? "font-medium text-clay" : "text-ink-faint"}`} title="The weather model's time for the live cloud cover on the map now (Open-Meteo: NOAA HRRR and GFS). The map reads a new grid every three hours. The marine layer along the coast and a few light patches over land are illustrative.">
      Clouds as of {cloudsTime} · {cloudsAge}
    </p>
  ) : null;
  const presetSelect = (
    <label className="flex items-center gap-2 text-[13px]">
      <span className="label-caps shrink-0">Quick view</span>
      <select
        value={p.preset}
        onChange={(e) => { const v = e.target.value; if (v.startsWith("my:")) p.arrange?.onMine(v.slice(3)); else if (v) p.onPreset(v); }}
        className="min-h-8 min-w-0 flex-1 rounded-full border border-line bg-paper px-2.5 text-[12.5px] text-ink hover:border-ink-soft"
      >
        {!p.preset && <option value="">Custom</option>}
        {p.presets.map((x) => (
          <option key={x.key} value={x.key}>{x.label}</option>
        ))}
        {p.arrange && p.arrange.mine.length > 0 && <optgroup label="Kept on this device">{p.arrange.mine.map((n) => <option key={n} value={`my:${n}`}>{n}</option>)}</optgroup>}
      </select>
      {/* Keep what is on and how it is arranged, on this device. */}
      {p.arrange && !p.preset && (
        keep == null
          ? <button type="button" id="save-view" onClick={() => setKeep("My view")} title="Keep what is on, and how it is arranged, on this device" className="min-h-8 shrink-0 rounded-full border border-line bg-paper px-2.5 text-[12px] font-semibold text-ink-soft hover:border-ink-soft">Save</button>
          : (
            <span className="flex shrink-0 items-center gap-1">
              <input id="save-view-name" value={keep} onChange={(e) => setKeep(e.target.value)} aria-label="Name for this view" className="min-h-9 w-24 rounded-lg border border-line bg-paper px-2 text-[12.5px] text-ink" />
              <button type="button" id="save-view-ok" onClick={() => { if (keep.trim()) p.arrange!.onSave(keep.trim()); setKeep(null); }} className="min-h-9 rounded-lg bg-primary px-2 text-[12px] font-semibold text-on-primary">Save</button>
            </span>
          )
      )}
    </label>
  );

  // ---- the modules
  const q = find.trim().toLowerCase();
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const rowBtn = (mod: Module) => (t: PanelRow) => {
    const only = isOnly(mod, t.id, p.on);
    return (
      <li key={t.id} data-row={t.id} className="group/row">
        <div className="relative flex items-stretch gap-0.5">
          <button
            type="button"
            role="switch"
            aria-checked={t.on}
            title={t.title}
            // Press and hold (phones): this layer only.
            onPointerDown={sheet && !t.aside ? () => { held.current = false; hold.current = setTimeout(() => { held.current = true; p.onSet(onlyLayer(mod, t.id, p.on)); }, 550); } : undefined}
            onPointerUp={sheet ? () => { if (hold.current) clearTimeout(hold.current); } : undefined}
            onPointerLeave={sheet ? () => { if (hold.current) clearTimeout(hold.current); } : undefined}
            onContextMenu={sheet ? (e) => e.preventDefault() : undefined}
            onClick={() => { if (held.current) { held.current = false; return; } p.onToggleLayer(t.id); }}
            className={`flex ${sheet ? "min-h-12" : "min-h-8"} min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left transition-colors hover:bg-sand/70 ${t.on ? "text-ink" : "text-ink-faint"}`}
          >
            <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center ${t.on ? "" : "opacity-40 grayscale"}`}>{t.swatch}</span>
            <span className={`min-w-0 flex-1 leading-tight ${t.on ? "font-semibold" : "font-medium"} ${sheet ? "text-[15px]" : "text-[13px]"}`}>{t.label}</span>
            {t.on && t.status && <span className={`shrink-0 tabular-nums text-ink-faint ${sheet ? "text-[12.5px]" : "text-[11px]"}`}>{t.status}</span>}
            <SwitchMark on={t.on} />
          </button>
          {!sheet && !t.aside && <button type="button" data-only={t.id} aria-pressed={only} onClick={() => p.onSet(onlyLayer(mod, t.id, p.on))} title={only ? "Bring back the other layers" : `Only ${t.label}: every other layer in this module off`} className={`absolute right-[70px] top-1/2 -translate-y-1/2 rounded-md bg-paper px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide shadow-sm ${only ? "text-primary" : "text-ink-soft opacity-0 hover:text-ink focus-visible:opacity-100 group-hover/row:opacity-100"}`}>{only ? "all" : "only"}</button>}
          {t.sources.length > 0 && <button type="button" onClick={() => setInfo(info === t.id ? null : t.id)} aria-expanded={info === t.id} aria-label={`${t.label}: source, licence and download`} title="Source, licence and download" className={`flex ${sheet ? "w-10" : "w-5"} shrink-0 items-center justify-center rounded-md text-[11.5px] font-semibold ${info === t.id ? "bg-primary text-on-primary" : "text-ink-faint hover:bg-sand hover:text-ink"}`}>i</button>}
        </div>
        {(t.home || (t.legend && t.on)) && (
          <p className={`flex flex-wrap gap-x-3 pl-9 text-[11.5px] text-ink-faint ${sheet ? "min-h-8 items-center" : ""}`}>
            {t.legend && t.on && <button type="button" onClick={() => setKeyOpen(keyOpen === t.id ? null : t.id)} aria-expanded={keyOpen === t.id} className="font-semibold text-ink-soft hover:text-ink">Key {keyOpen === t.id ? "▴" : "▾"}</button>}
            {t.home && <a href={t.home.path} data-browse={t.id} title={`Browse all ${t.home.title.toLowerCase()}`} className="hover:text-ink hover:underline">Browse</a>}
          </p>
        )}
        {t.legend && t.on && keyOpen === t.id && <div data-layer-key={t.id} className="mb-1 ml-9 mt-1">{t.legend}</div>}
        {info === t.id && (
          <div data-layer-info={t.id} className="mx-1 mb-1 space-y-1.5 rounded-lg bg-sand/70 p-2 text-[11.5px] leading-snug text-ink-soft">
            {t.sources.map((d) => (
              <p key={d.title}>
                <b className="font-semibold text-ink">{d.title}</b>{d.publisher ? `. ${d.publisher}` : ""}. {d.edition ? `Edition ${d.edition}` : "No edition date published"}{d.lastChecked ? `, checked ${d.lastChecked}` : ""}. Licence: {d.licence ?? "not stated"}{" "}
                {d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-2">Get the data ↗</a>}
              </p>
            ))}
          </div>
        )}
      </li>
    );
  };
  // Arrange: each layer on the map quieter or stronger, or brought in front of the other areas.
  const onRows = p.modules.flatMap((g) => g.rows.filter((r) => r.on));
  const arrangeBody = (
    <div id="map-legend" aria-label="Arrange the layers on the map">
      <p className="flex items-baseline justify-between gap-2 px-1 text-[12px] text-ink-faint">
        <span>How much each layer on the map stands out, and which sits in front.</span>
        {p.arrange && !p.arrange.calibrated && <button type="button" id="arrange-reset" onClick={p.arrange.onReset} className="shrink-0 font-semibold text-ink-soft underline underline-offset-2 hover:text-ink">Reset</button>}
      </p>
      {onRows.length === 0 && <p className="mt-2 px-1 text-[12.5px] text-ink-soft">Nothing is switched on.</p>}
      {p.arrange && (
        <ul className="mt-1.5 space-y-0.5" id="arrange-list">
          {onRows.map((r) => {
            const look = p.arrange!.look[r.id];
            const front = p.arrange!.front.includes(r.id);
            return (
              <li key={r.id} data-arrange={r.id} data-look={look ?? "normal"} className="flex items-center gap-1.5 px-1 text-[12.5px] text-ink-soft">
                <span aria-hidden className="flex h-4 w-4 shrink-0 items-center justify-center">{r.swatch}</span>
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <button type="button" onClick={() => p.arrange!.onLook(r.id)} title="How much this layer stands out: Normal, Strong or Quiet" aria-label={`${r.label}: ${look ?? "normal"}. Change how much it stands out`} className={`shrink-0 rounded-full border px-2 text-[11px] font-semibold ${sheet ? "min-h-9" : "min-h-6"} ${look === "strong" ? "border-primary bg-primary text-paper" : look === "quiet" ? "border-dashed border-line text-ink-faint" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>{look === "strong" ? "Strong" : look === "quiet" ? "Quiet" : "Normal"}</button>
                <button type="button" onClick={() => p.arrange!.onFront(r.id)} aria-pressed={front} title="Bring this layer in front of the other areas (marks and names stay on top)" aria-label={`${r.label}: bring to front`} className={`shrink-0 rounded-full border px-1.5 text-[11px] font-semibold ${sheet ? "min-h-9 min-w-9" : "min-h-6"} ${front ? "border-primary bg-primary text-paper" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>↑ Front</button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  // Worth watching: a map-wide filter, labeled Estimate everywhere it shows.
  const watchRow = (
    <button
      type="button"
      role="switch"
      aria-checked={p.watch.on}
      onClick={() => p.watch.set(!p.watch.on)}
      title="Estimate: this map flags it; the state does not. Each item says why."
      className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl border border-dashed px-2.5 text-left ${p.watch.on ? "border-ink/70 bg-white text-ink" : "border-line bg-paper/60 text-ink-soft hover:border-ink-soft"}`}
    >
      <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center text-[14px]">◎</span>
      <span className="min-w-0 flex-1 text-[13.5px] font-semibold leading-tight">Worth watching</span>
      <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-ink-faint">Estimate</span>
      <SwitchMark on={p.watch.on} />
    </button>
  );

  const H = ({ children }: { children: React.ReactNode }) => <h3 className="text-[12.5px] font-semibold text-ink">{children}</h3>;
  const seg = (on: boolean) => `min-h-8 flex-1 rounded-md px-1 text-[12px] font-medium ${on ? "bg-primary text-on-primary" : "text-ink-soft hover:text-ink"}`;
  const colorBy = (
    <div>
      <div className="flex gap-0.5 rounded-lg bg-sand p-0.5" role="group" aria-label="Color lease points by">
        {(
          [
            ["lease", "Gold"],
            ["cat", "Category"],
            ["type", "Type"],
            ["era", "Era"],
            ["score", "Score"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" className={seg(p.colorBy === k)} aria-pressed={p.colorBy === k} onClick={() => p.setColorBy(k)}>{label}</button>
        ))}
      </div>
      {p.colorBy !== "lease" && p.colorBy !== "era" && (
        <ul className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[12px]">
          {p.colorBy === "cat"
            ? CATS.map((c) => <Row key={c.key} color={c.color} label={c.short} />)
            : p.colorBy === "type"
              ? TYPES.map((t) => <Row key={t.key} color={t.color} label={t.label} />)
              : [...SCORE_BANDS.map((b) => <Row key={b.min} color={b.color} label={`Score ${b.label}`} />), <Row key="u" color={SCORE_UNKNOWN} label="No score" />]}
        </ul>
      )}
    </div>
  );

  const eraKey = (
    <div className="space-y-2">
      <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-[12px]">
        {[...ERAS.map((e) => <Row key={e.key} color={e.color} label={e.label} />), <Row key="u" color={ERA_UNKNOWN} label="Unknown" />]}
      </ul>
      <button type="button" aria-pressed={p.colorBy === "era"} onClick={() => p.setColorBy(p.colorBy === "era" ? "lease" : "era")} className={`min-h-8 rounded-full border px-3 text-[12.5px] font-medium ${p.colorBy === "era" ? "border-primary bg-primary text-on-primary" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>
        {p.colorBy === "era" ? "Coloring lease sites by era" : "Color lease sites by era"}
      </button>
    </div>
  );

  const matchLine = (
    <div className="mt-1.5 flex items-center justify-between gap-2 px-1.5 text-[12px] text-ink-faint" aria-live="polite">
      <span id="lease-match">{p.matchText}</span>
      {p.filterCount > 0 && <button type="button" onClick={p.onClearFilters} className="font-medium text-ink-soft underline underline-offset-2 hover:text-ink">Clear filters</button>}
    </div>
  );
  const fp = p.filterProps;
  const sourcesBody = p.datasets.length ? (
    <div>
      <DataDates datasets={p.datasets} compact />
      {p.editions.length > 0 && (
        <details id="layer-editions" className="mt-2 text-[12px] text-ink-faint">
          <summary className="cursor-pointer font-medium text-ink-soft">Editions and last checked</summary>
          <ul className="mt-1 space-y-0.5 leading-snug">{p.editions.map((e) => <li key={e}>{e}</li>)}</ul>
        </details>
      )}
      <p id="basemap-build" className="mt-2 text-[12px] leading-snug text-ink-faint">
        {basemap() === "own"
          ? `Background map: our own tiles, cut from the Protomaps build of ${BASEMAP_OWN_DATE || "an unrecorded date"} (OpenStreetMap data, re-cut monthly).`
          : "Background map: OpenFreeMap, a live service (OpenStreetMap data)."}
      </p>
      <p id="sources-ambience" className="mt-2 text-[12px] leading-snug text-ink-faint">
        Clouds blend live cloud cover (Open-Meteo) with an illustrative marine layer along the coast, fuller in the morning and lighter in the afternoon, and a few light patches and high wisps over land; the marine layer, the patches and the wisps are not data. Sea drift follows live currents and swell (Open-Meteo Marine). Close in, the swell lines along the coast, the ripple in the bays and the glints on lakes and rivers are illustrative; only the swell&apos;s direction and period are live.
      </p>
      <a href="/about#data" className="mt-2 inline-block text-[12px] font-medium text-ink-soft underline underline-offset-2 hover:text-ink">All sources and caveats</a>
    </div>
  ) : <p className="text-[12px] text-ink-faint">Loading…</p>;

  // What the lease marks mean, and the keys of the Leases module's layers that have parts of their own.
  const leaseRows = p.modules.find((g) => g.key === "leases")?.rows ?? [];
  const referenceBody = (
    <div className="space-y-2.5">
      <ul className="grid grid-cols-1 gap-y-1 text-[12px] text-ink-soft" aria-label="Lease marks">
        <li className="flex items-center gap-2"><span aria-hidden className="inline-flex w-5 justify-center"><LeaseSwatch size={15} /></span> Group of lease sites (count)</li>
        <li className="flex items-center gap-2"><TierSwatch tier={1} /> Cable, pipeline, water, power; roads; shoreline</li>
        <li className="flex items-center gap-2"><TierSwatch tier={2} /> Public agency; commercial and industrial</li>
        <li className="flex items-center gap-2"><TierSwatch tier={3} /> Recreation; other</li>
        <li className="flex items-center gap-2"><span aria-hidden className="inline-flex w-5 justify-center"><span className="h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-clay" /></span> Candidate for review<DataLabel kind="estimate" title="Estimate: this map assigns it; the State Lands Commission does not" /></li>
        <li className="flex items-center gap-2"><span aria-hidden className="inline-flex w-5 justify-center"><span className="h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-sage-deep" /></span> Completed<DataLabel kind="finding" /></li>
      </ul>
      <p className="text-[11px] text-ink-faint">Icons from zoom 11; dots and counts below that.</p>
      {leaseRows.filter((t) => t.legend).map((t) => (
        <div key={t.id}>
          <H>{t.label}{!t.on && <span className="ml-1.5 text-[11px] font-medium text-ink-faint">off</span>}</H>
          {t.on ? <div className="mt-1.5">{t.legend}</div> : <button type="button" onClick={() => p.onToggleLayer(t.id)} className="mt-1.5 min-h-8 rounded-full border border-line bg-paper px-3 text-[12.5px] font-medium text-ink-soft hover:border-ink-soft">Turn on {t.label}</button>}
        </div>
      ))}
    </div>
  );
  const secBody = (k: LeaseSec): React.ReactNode =>
    k === "status" ? (
      <>
        <StatusFilter f={fp.f} set={fp.set} methods={fp.methods} />
        <div className="space-y-1">
          {watchRow}
          <p className="text-[11px] text-ink-faint">Map-wide: shows only what this map flags, each with its reason{p.watch.total ? ` (${p.watch.total.toLocaleString()} now)` : ""}.</p>
        </div>
        <MoreFilters {...fp} startOpen />
      </>
    ) : k === "era" ? <><EraFilter f={fp.f} set={fp.set} methods={fp.methods} />{eraKey}</>
    : k === "color" ? colorBy
    : k === "reference" ? referenceBody
    : k === "sources" ? sourcesBody
    : <QuickFilters f={fp.f} set={fp.set} />;

  const toggleOpen = (k: Module) => {
    const isOpen = openMod === k || pinned === k;
    if (isOpen) { if (pinned === k) setPinned(null); if (openMod === k) setOpenMod(null); }
    else setOpenMod(k);
  };
  // ---- Infrastructure: one row per kind of lease, each a switch with "only"
  const kindMark = (r: (typeof KINDS)[number]) => (r.tier ? <TierSwatch tier={r.tier} /> : <KindIcon k={r.key as KindKey} size={20} />);
  const kindRow = (r: (typeof KINDS)[number]) => {
    const on = p.kinds.on.has(r.key);
    const only = p.kinds.isOnly(r.key);
    return (
      <li key={r.key} data-kind={r.key} className="group/row relative flex items-stretch">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          title={r.key === "oilgas" ? "The State's own lease types Oil & Gas Lease and Compensatory Agreement (source data), counted within Commercial and industrial" : undefined}
          onPointerDown={sheet ? () => { held.current = false; hold.current = setTimeout(() => { held.current = true; p.kinds.only(r.key); }, 550); } : undefined}
          onPointerUp={sheet ? () => { if (hold.current) clearTimeout(hold.current); } : undefined}
          onPointerLeave={sheet ? () => { if (hold.current) clearTimeout(hold.current); } : undefined}
          onContextMenu={sheet ? (e) => e.preventDefault() : undefined}
          onClick={() => { if (held.current) { held.current = false; return; } p.kinds.toggle(r.key); }}
          className={`flex ${sheet ? "min-h-12" : "min-h-8"} min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left transition-colors hover:bg-sand/70 ${on ? "text-ink" : "text-ink-faint"}`}
        >
          <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center ${on ? "" : "opacity-40 grayscale"}`}>{kindMark(r)}</span>
          <span className={`min-w-0 flex-1 leading-tight ${on ? "font-semibold" : "font-medium"} ${sheet ? "text-[15px]" : "text-[13px]"}`}>{r.label}</span>
          <span data-kind-count className={`shrink-0 tabular-nums text-ink-faint ${sheet ? "text-[12.5px]" : "text-[11px]"}`}>{p.kinds.counts[r.key].toLocaleString()}</span>
          <SwitchMark on={on} />
        </button>
        {!sheet && <button type="button" data-only-kind={r.key} aria-pressed={only} onClick={() => p.kinds.only(r.key)} title={only ? "Bring back the other kinds" : `Only ${r.label.toLowerCase()}: every ${r.label.toLowerCase()} lease statewide, and no other lease`} className={`absolute top-1/2 -translate-y-1/2 rounded-md bg-paper px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide shadow-sm ${only ? "right-[88px] text-primary" : "right-[50px] text-ink-soft opacity-0 hover:text-ink focus-visible:opacity-100 group-hover/row:opacity-100"}`}>{only ? "all" : "only"}</button>}
      </li>
    );
  };
  const four = INFRA_FOUR.every((k) => p.kinds.on.has(k)) && p.kinds.on.size === 4;
  const infraBody = (found: (typeof KINDS)[number][]) => (
    <>
      {!q && (
        <div className="flex flex-wrap gap-1.5 px-1.5 pb-1.5 pt-0.5" role="group" aria-label="Quick picks">
          <button type="button" data-chip="utilities" aria-pressed={four} className={chip(four)} title="Cable and telecom, pipeline, water and power together: the four kinds read from a lease's text (the old Infrastructure category)" onClick={() => p.kinds.set(four ? [] : INFRA_FOUR)}>Utilities only</button>
        </div>
      )}
      <ul role="group" aria-label="Kinds of lease">{found.map(kindRow)}</ul>
      {!q && (
        <p className="px-1.5 pt-1 text-[11px] leading-snug text-ink-faint">
          What it is <DataLabel kind="estimate" title="Estimate: category and kind are this map's reading of the state's lease type and text" />. A lease with two kinds (say, a pipeline and a cable) counts under both. Oil and gas is the state&apos;s own lease type (source data), counted within Commercial and industrial. Icons from zoom 11; dots and counts below that.
        </p>
      )}
    </>
  );
  // ---- Leases: its sections open in place
  const leaseSecs = () => {
    const state: Partial<Record<LeaseSec, string>> = {
      status: [fp.f.status.length ? `${fp.f.status.length} on` : "", fp.f.nonop || fp.f.firstOnly || p.watch.on || fp.f.minScore > 0 || fp.f.region || fp.f.county || fp.f.waterbody ? "filtered" : ""].filter(Boolean).join(" · "),
      era: fp.f.eras.length ? `${fp.f.eras.length} on` : "",
      color: p.colorBy === "lease" ? "Gold" : p.colorBy === "cat" ? "Category" : p.colorBy === "type" ? "Type" : p.colorBy === "era" ? "Era" : "Score",
    };
    // One row of small tabs; the one pressed opens in place beneath them.
    return (
      <div className="mt-1 border-t border-line/70 px-1 pt-1.5" id="lease-sections">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Lease filters and keys">
          {LEASE_SECS.map((x) => {
            const isOpen = sec === x.key;
            const mark = x.key === "color" ? (p.colorBy !== "lease" ? state.color : "") : state[x.key];
            return (
              <button key={x.key} type="button" id={`lease-sec-${x.key}`} data-lease-sec={x.key} aria-expanded={isOpen} aria-controls="lease-sec-body" title={x.key === "color" ? "Color lease sites by: Gold, Category, Type, Era or Score" : undefined} onClick={() => setSec(isOpen ? null : x.key)} className={`${sheet ? "min-h-10 px-3 text-[13.5px]" : "min-h-6 px-2 text-[11.5px]"} rounded-full border font-semibold ${isOpen ? "border-primary bg-primary text-on-primary" : mark ? "border-accent/60 bg-accent/10 text-ink" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>
                {x.key === "color" ? "Color by" : x.label}{mark ? ` · ${mark}` : ""}
              </button>
            );
          })}
        </div>
        {sec && <div id="lease-sec-body" data-lease-sec-body={sec} className="space-y-3 px-0.5 pb-1 pt-2">{sec === "color" && <p className="text-[12px] font-semibold text-ink-soft">Color lease sites by</p>}{secBody(sec)}</div>}
      </div>
    );
  };
  const mainRows = (g: PanelModule) => g.rows.filter((r) => !r.aside);
  const modOn = (g: PanelModule) => (g.key === "infrastructure" ? p.kinds.on.size > 0 : mainRows(g).some((r) => r.on));
  const modSwitch = (g: PanelModule) => (g.key === "infrastructure" ? p.kinds.switchAll() : p.onSet(switchModule(g.key, p.on)));
  const findBox = (
    <input
      type="search"
      id="find-layer"
      value={find}
      onChange={(e) => setFind(e.target.value)}
      placeholder="Find a layer"
      aria-label="Find a layer"
      className={`w-full rounded-full border border-line bg-paper px-3 ${sheet ? "min-h-11 text-[16px]" : "min-h-7 text-[12.5px]"} text-ink placeholder:text-ink-faint hover:border-ink-soft`}
    />
  );
  // In the phone's sheet the six modules come first, so all of them are in reach at half height; the search box and
  // the Quick view follow them.
  const moduleList = (
    <div className={sheet ? "space-y-1" : "space-y-1.5"} id="layer-modules">
      {!sheet && findBox}
      {p.modules.map((g) => {
        const infra = g.key === "infrastructure";
        const found = q ? g.rows.filter((r) => r.search.includes(q)) : g.rows;
        const kinds = infra ? (q ? KINDS.filter((r) => `${r.label} ${r.find} infrastructure`.toLowerCase().includes(q)) : KINDS) : [];
        if (q && !found.length && !kinds.length) return null;
        const nOn = infra ? p.kinds.on.size : mainRows(g).filter((r) => r.on).length;
        const of = infra ? KINDS.length : mainRows(g).length;
        const isOpen = q ? true : openMod === g.key || pinned === g.key;
        const tip = `${g.blurb}${g.letter && !sheet ? `. Press ${g.letter} to switch it off and on` : ""}`;
        const filtered = g.key === "leases" ? p.filterCount > 0 : infra ? p.kinds.filtered : false;
        return (
          <section key={g.key} data-module={g.key} data-on={nOn > 0 ? "1" : "0"} aria-label={g.title} className={`rounded-xl border ${isOpen ? "border-line bg-white/60" : "border-line/70 bg-paper/60"}`}>
            <div className="flex items-stretch">
              <button type="button" data-module-open onClick={() => toggleOpen(g.key)} aria-expanded={isOpen} title={tip} className={`flex ${sheet ? "min-h-11" : "min-h-10"} min-w-0 flex-1 items-center gap-2 rounded-l-xl pl-2.5 text-left hover:bg-sand/60`}>
                <Icon name={g.icon} className={nOn ? (g.key === "nature" ? "text-accent" : "text-primary") : "text-ink-faint"} />
                <span className={`min-w-0 flex-1 truncate font-semibold text-ink ${sheet ? "text-[15.5px]" : "text-[13.5px]"}`}>{g.title}</span>
                {!filtered && <span data-module-count className="shrink-0 text-[11px] tabular-nums text-ink-faint">{nOn} of {of}</span>}
                <span aria-hidden className={`shrink-0 text-[10px] text-ink-faint transition-transform ${isOpen ? "rotate-90" : ""}`}>▶</span>
              </button>
              {/* Filters are on: the mark says so, and one tap clears them. */}
              {filtered && <button type="button" data-filtered onClick={() => (infra ? p.kinds.setAll(true) : p.onClearFilters())} title={infra ? "Some kinds are off. Show every kind again" : "Lease filters are on. Clear all lease filters"} aria-label={infra ? "Filtered: show every kind again" : "Filtered: clear all lease filters"} className="my-auto ml-1 flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-semibold text-paper hover:opacity-85">filtered <span aria-hidden>✕</span></button>}
              <button type="button" role="switch" data-module-switch aria-checked={nOn > 0} aria-label={`${g.title}: whole module`} title={`${nOn ? "Switch off" : "Switch on"} ${g.title}${nOn ? "" : " (as it was)"}${g.letter && !sheet ? ` · ${g.letter}` : ""}`} onClick={() => modSwitch(g)} className={`flex ${sheet ? "min-h-11 px-3" : "min-h-10 px-2.5"} shrink-0 items-center rounded-r-xl hover:bg-sand/60`}><SwitchMark on={modOn(g)} /></button>
            </div>
            {isOpen && (
              <div className="px-1 pb-1.5">
                {!q && (
                  <p className="flex items-center justify-end gap-2.5 px-1.5 pb-0.5 text-[11px] font-semibold text-ink-faint">
                    <button type="button" data-all onClick={() => (infra ? p.kinds.setAll(true) : p.onSet(allOf(g.key, true)))} className="hover:text-ink">All</button>
                    <button type="button" data-none onClick={() => (infra ? p.kinds.setAll(false) : p.onSet(allOf(g.key, false)))} className="hover:text-ink">None</button>
                    {!sheet && <button type="button" data-pin aria-pressed={pinned === g.key} onClick={() => { if (pinned === g.key) { setPinned(null); setOpenMod(g.key); } else { setPinned(g.key); if (openMod === g.key) setOpenMod(null); } }} title={pinned === g.key ? "Unpin: let this module close when another opens" : "Pin: keep this module open while others open"} className={pinned === g.key ? "text-primary" : "hover:text-ink"}><Icon name="pin" size={13} /></button>}
                  </p>
                )}
                {infra ? infraBody(kinds) : found.length > 0 && <ul role="group" aria-label={`${g.title} layers`}>{found.map(rowBtn(g.key))}</ul>}
                {g.key === "lands" && !q && p.overlays.map((o) => (
                  <label key={o.id} className="flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-1.5 text-[13px] hover:bg-sand/70" title={o.description ?? undefined}>
                    <span aria-hidden className="flex h-5 w-5 items-center justify-center"><span className="h-2.5 w-2.5 rounded-full" style={{ background: o.color }} /></span>
                    <span className="flex-1 text-ink">{o.title}</span>
                    <span className="text-[11px] text-ink-faint">{o.count}</span>
                    <input type="checkbox" checked={p.overlayVis[o.id] ?? o.visible} onChange={(e) => p.setOverlayVis({ ...p.overlayVis, [o.id]: e.target.checked })} className="h-4 w-4" />
                  </label>
                ))}
                {g.key === "leases" && !q && leaseSecs()}
                {g.key === "leases" && !q && matchLine}
              </div>
            )}
          </section>
        );
      })}
      {q && !p.modules.some((g) => g.rows.some((r) => r.search.includes(q)) || (g.key === "infrastructure" && KINDS.some((r) => `${r.label} ${r.find} infrastructure`.toLowerCase().includes(q)))) && <p className="px-1 text-[12px] text-ink-faint">No layer matches “{find.trim()}”.</p>}
    </div>
  );

  const VIEW_TITLE: Record<PanelView, string> = { layers: "Layers", arrange: "Arrange", sources: "Sources" };
  const foot = (
    <div className={sheet ? "pt-2" : ""}>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        <button type="button" id="arrange-open" onClick={() => setView("arrange")} title="Stacking and looks: make a layer quieter or stronger, or bring it to the front" className={`inline-flex ${sheet ? "min-h-11" : "min-h-8"} items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold text-ink-soft hover:bg-sand hover:text-ink`}><Icon name="arrange" size={14} />Arrange{p.arrange && !p.arrange.calibrated && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />}</button>
        <button type="button" id="sources-open" onClick={() => setView("sources")} className={`inline-flex ${sheet ? "min-h-11" : "min-h-8"} items-center rounded-full px-2.5 text-[12.5px] font-semibold text-ink-soft hover:bg-sand hover:text-ink`}>Sources</button>
      </div>
      {/* Not layers: how the map itself is drawn. */}
      <div id="map-effects" role="group" aria-label="Map effects" className="mt-1 flex flex-wrap items-center gap-x-1 border-t border-line/70 pt-1">
        <span className="label-caps mr-auto pl-1.5">Map effects</span>
        {cloudsSwitch}
        {terrainSwitch}
      </div>
      {cloudsAsOf}
    </div>
  );
  const main = (
    <div className="space-y-2.5">
      {!sheet && presetSelect}
      {moduleList}
      {sheet && findBox}
      {sheet && presetSelect}
      {p.stackNote}
      {foot}
    </div>
  );
  const sub = (
    <div className="space-y-3">
      {view === "arrange" && arrangeBody}
      {view === "sources" && sourcesBody}
    </div>
  );
  const backBar = (
    <button type="button" id="panel-back" onClick={() => setView("layers")} className={`flex ${sheet ? "min-h-11" : "min-h-8"} items-center gap-1 rounded-full pr-2 text-[12.5px] font-semibold text-ink-soft hover:text-ink`}><span aria-hidden>‹</span> Layers</button>
  );

  // Phones: the Layers sheet. The same modules, then the same three places behind their buttons.
  if (sheet) {
    return (
      <div className="space-y-3 px-4 pb-6 pt-1" id="view-panel-body">
        {view === "layers" ? main : <><div className="flex items-center justify-between">{backBar}<h3 className="text-[15px] font-semibold text-ink">{VIEW_TITLE[view]}</h3></div>{sub}</>}
      </div>
    );
  }

  // Collapsed: a slim rail down the right edge. One icon per module, lit when the module is on; a tap toggles it.
  if (!open || p.rail) {
    return (
      <div ref={ref} id="view-panel" data-map-cover data-compact="1" role="region" aria-label="Layers (collapsed)" className="pointer-events-auto absolute right-3 top-3 z-10 flex w-11 flex-col items-center gap-1 rounded-full border border-line bg-paper/95 py-1.5 shadow-[0_6px_24px_rgba(43,42,38,0.12)] backdrop-blur">
        {!p.rail && <button type="button" id="rail-handle" onClick={() => setOpenByUser(true)} aria-expanded={false} aria-label="Open the layers panel" title="Open the layers panel" className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-sand hover:text-ink"><span aria-hidden className="text-[15px]">‹</span></button>}
        {p.modules.map((g) => {
          const isOn = modOn(g);
          return <button key={g.key} type="button" role="switch" data-rail={g.key} aria-checked={isOn} aria-label={g.title} title={`${g.title}: ${isOn ? "on" : "off"}${g.letter ? ` · ${g.letter}` : ""}`} onClick={() => modSwitch(g)} className={`flex h-9 w-9 items-center justify-center rounded-full ${isOn ? (g.key === "nature" ? "bg-accent/15 text-accent" : "bg-primary/10 text-primary") : "text-ink-faint hover:bg-sand"}`}><Icon name={g.icon} /></button>;
        })}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      id="view-panel"
      data-map-cover
      className="pointer-events-auto absolute right-3 top-3 z-10 flex max-h-[calc(100%-64px)] w-[296px] max-w-[calc(100%-24px)] flex-col rounded-2xl border border-line bg-paper/95 shadow-[0_6px_24px_rgba(43,42,38,0.12)] backdrop-blur"
      style={p.maxHeight ? { maxHeight: `min(${p.maxHeight}px, calc(100% - 24px))` } : undefined /* no limit given: to the foot of the map, clear of the credit in its corner */}
      aria-label="Layers"
      role="region"
    >
      <div className="flex shrink-0 items-center justify-between gap-1 px-3 pb-1 pt-2">
        {view === "layers" ? <h2 className="label-caps">Layers</h2> : <span className="flex items-center gap-2">{backBar}<h2 className="text-[13.5px] font-semibold text-ink">{VIEW_TITLE[view]}</h2></span>}
        <button type="button" id="panel-collapse" onClick={() => setOpenByUser(false)} aria-expanded aria-controls="view-panel-body" title="Collapse to a rail" className="min-h-8 rounded-full px-2 text-[12px] font-medium text-ink-soft hover:bg-sand hover:text-ink">Collapse ›</button>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={scroller} id="view-panel-body" onScroll={checkMore} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-2 pt-1">
          {view === "layers" ? main : sub}
        </div>
        {above && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-paper to-transparent" />}
        {more && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-10 items-end justify-center rounded-b-2xl bg-gradient-to-t from-paper via-paper/85 to-transparent pb-1">
            <button type="button" onClick={() => scroller.current?.scrollBy({ top: 160, behavior: "smooth" })} className="pointer-events-auto rounded-full border border-line bg-paper px-2.5 py-0.5 text-[11.5px] font-medium text-ink-soft shadow-sm hover:text-ink">More below ↓</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ color, label }: { color: string; label: string }) {
  return (
    <li className="flex items-center gap-2 text-ink">
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
      {label}
    </li>
  );
}

/** A small marker shape for a key (a site's own layers may draw their marks as shapes). */
export function Shape({ shape, color, hollow = false }: { shape: "triangle" | "diamond" | "square"; color: string; hollow?: boolean }) {
  const d = shape === "triangle" ? "M6 1 L11 10.5 L1 10.5 Z" : shape === "diamond" ? "M6 0.5 L11.5 6 L6 11.5 L0.5 6 Z" : "M1.5 1.5 H10.5 V10.5 H1.5 Z";
  return (
    <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" className="shrink-0">
      <path d={d} fill={hollow ? THEME.color.paper : color} stroke={hollow ? color : THEME.color.paper} strokeWidth={hollow ? 1.5 : 1} strokeDasharray={hollow ? "2.2 1.5" : undefined} strokeLinejoin="round" />
    </svg>
  );
}
