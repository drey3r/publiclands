"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CATS, ERAS, ERA_UNKNOWN, LEASE_MARK, LEASE_TIER, SCORE_BANDS, SCORE_UNKNOWN, TYPES } from "@/lib/legend";
import type { OverlayDef } from "@/lib/types";
import type { Group, Swatch as SwatchSpec } from "@/layers/types";
import { Swatch } from "./Swatch";
import type { ColorBy } from "./MapView";
import { KindIcon } from "./KindIcon";
import { DataDates } from "./DataDates";
import { DataLabel } from "./ui";
import { EraFilter, MoreFilters, QuickFilters, StatusFilter, WhatFilter, type FilterProps } from "./FilterPanel";
import type { Dataset, KindKey } from "@/lib/types";
import type { ExploreKind } from "@/lib/filters";
import { BASEMAP_OWN_DATE, basemap } from "@/lib/basemap";

/** Key rows with an icon: the four infrastructure kinds, then roads and bridges and shoreline protection. */
export const KIND_ROWS: { key: KindKey; label: string }[] = [
  { key: "cable", label: "Cable" },
  { key: "pipeline", label: "Pipeline" },
  { key: "outfall", label: "Water / outfall" },
  { key: "power", label: "Power" },
  { key: "roads", label: "Roads and bridges" },
  { key: "shore", label: "Shoreline protection" },
];
const QUIET_ROWS: { key: ExploreKind; label: string; tier: 2 | 3 }[] = [
  { key: "agency", label: "Public agency", tier: 2 },
  { key: "commercial", label: "Commercial and industrial", tier: 2 },
  { key: "rec", label: "Recreation", tier: 3 },
  { key: "other", label: "Other", tier: 3 },
];

/** One row of the layer stack. The rows are the legend and the switches at once. */
export type LayerToggle = {
  key: string;
  label: string;
  on: boolean;
  /** "5,573 in view", "Loading…" */
  status: string;
  swatch: React.ReactNode;
  onToggle: () => void;
  /** Longer description (tooltip). */
  title?: string;
  /** A key for this layer, shown as its own fold ("<label> key") while the layer is on. */
  legend?: React.ReactNode;
  /** Kept among the chips even while off (the default view's layers). */
  pinned?: boolean;
};

/** A source of a layer, from the data catalog: who publishes it, under what terms, and where to get it. */
export type RowSource = { title: string; publisher: string | null; url: string | null; licence: string | null; edition: string | null; lastChecked: string | null };
/** A layer in the Layers panel's folds (stack rows and reference layers alike). */
export type PanelRow = { id: string; label: string; on: boolean; status: string; swatch: React.ReactNode; onToggle: () => void; title?: string; /** Lower-cased text the panel's search box matches. */ search: string; sources: RowSource[]; /** The layer's home page: a quiet "Browse all" link under its row. */ home?: { path: string; title: string } };
/** A fold of the Layers panel: Lands, Leases, Agencies, Designations, Species, Water, Reference. */
export type PanelGroup = { key: string; title: string; rows: PanelRow[] };

/** A switchable layer outside the stack: a Reference checkbox, or a switch beside 3D (group "ambient"). */
export type SideRow = { id: string; title: string; group: Group; on: boolean; swatch?: SwatchSpec; note?: string; fixture?: string | null };

/** One-click views. */
export type Preset = { key: string; label: string };

type Props = {
  toggles: LayerToggle[];
  /** Every layer with a control, fold by fold. */
  groups: PanelGroup[];
  presets: Preset[];
  /** Key of the preset the current layers match, or "" (custom). */
  preset: string;
  onPreset: (key: string) => void;
  /** Arrange your own map: each layer on the map quieter or stronger, one brought to the front, kept views. */
  arrange?: { look: Record<string, "quiet" | "strong">; front: string[]; calibrated: boolean; onLook: (id: string) => void; onFront: (id: string) => void; onReset: () => void; mine: string[]; onSave: (name: string) => void; onMine: (name: string) => void; onRemove: (name: string) => void };
  /** Note under the layer stack, e.g. "Only land open to the public". */
  stackNote?: React.ReactNode;
  colorBy: ColorBy;
  setColorBy: (c: ColorBy) => void;
  leasesOn: boolean;
  /** The registry's other switchable layers, and the switch. */
  side: SideRow[];
  onToggleLayer: (id: string) => void;
  /** One line per dataset on the map: its edition and when it was last checked (data/catalog.json). */
  editions: string[];
  overlays: OverlayDef[];
  overlayVis: Record<string, boolean>;
  setOverlayVis: (v: Record<string, boolean>) => void;
  terrain: boolean;
  setTerrain: (t: boolean) => void;
  /** Live clouds are on; their model time once loaded. */
  clouds: boolean;
  cloudsAt: string | null;
  filterCount: number;
  /** Datasets with pull dates and the source's own last-updated date (map key). */
  datasets: Dataset[];
  /** Explore by kind: counts per key row, the kind shown alone (if any), and the row click. */
  kinds: { counts: Record<ExploreKind, number>; active: ExploreKind | null; onPick: (k: ExploreKind) => void };
  /** The lease filters (shown in the Views, Types, Eras and Status tabs), the match line and Clear filters. */
  filterProps: FilterProps;
  matchText: string;
  onClearFilters: () => void;
  /** "panel": floating over the map (desktop). "sheet": inside the phone bottom sheet. */
  variant?: "panel" | "sheet";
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

export type PanelTab = "views" | "types" | "eras" | "status" | "reference" | "sources";
const TABS: { key: PanelTab; label: string }[] = [
  { key: "views", label: "Views" },
  { key: "types", label: "Types" },
  { key: "eras", label: "Eras" },
  { key: "status", label: "Status" },
  { key: "reference", label: "Reference" },
  { key: "sources", label: "Sources" },
];

/** A switch, drawn the same everywhere (36×20, with a 40px-tall row as its hit area). */
export function SwitchMark({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-ink" : "bg-line"}`}>
      <span className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-paper shadow-sm transition-[left] ${on ? "left-[19px]" : "left-[3px]"}`} />
    </span>
  );
}

/**
 * The view controls, in tabs: Views (quick view, layers, 3D) · Types (what it is, kinds, color by) · Eras ·
 * Status (term, non-operational, Worth watching) · Reference (reference layers, keys for State oil & gas and
 * sovereign lands) · Sources (data sources and dates). The layers are one click away on every tab (chips above
 * the other tabs). Floats on the right of the map (over Nevada and Arizona, never over California at Home);
 * collapses to a bar when the map is small; lives in the bottom sheet on phones.
 */
export function MapControls(p: Props) {
  const { variant = "panel" } = p;
  const sheet = variant === "sheet";
  const ref = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(!sheet);
  const [tab, setTab] = useState<PanelTab>("views");
  const [more, setMore] = useState(false);
  /** Folds opened or closed by hand; until then a fold is open while any of its layers is on. */
  const [folds, setFolds] = useState<Record<string, boolean>>({});
  const [find, setFind] = useState("");
  /** Naming a view to keep on this device (null: not asked). */
  const [keep, setKeep] = useState<string | null>(null);
  /** The row whose source, licence and download link are shown. */
  const [info, setInfo] = useState<string | null>(null);
  const [above, setAbove] = useState(false);
  /** A very small map (a phone held sideways): collapsed to its header alone, no chips over the map. */
  const [tiny, setTiny] = useState(false);
  const userSet = useRef(false);

  // Floating panel: collapse to a bar when the map area is too small for it.
  useEffect(() => {
    if (sheet) return;
    const host = ref.current?.parentElement;
    if (!host) return;
    const ro = new ResizeObserver(() => {
      const small = host.clientWidth < 700 || host.clientHeight < 420;
      setTiny(host.clientWidth < 560 || host.clientHeight < 360);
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
    el.scrollTop = 0;
    const ro = new ResizeObserver(checkMore);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [checkMore, open, tab]);

  const setOpenByUser = (v: boolean) => {
    userSet.current = true;
    setOpen(v);
  };

  const reference = p.side.filter((r) => r.group === "reference");
  const refOn = reference.filter((r) => r.on).length + p.overlays.filter((o) => p.overlayVis[o.id] ?? o.visible).length;

  const terrainSwitch = (
    <button
      type="button"
      role="switch"
      onClick={() => p.setTerrain(!p.terrain)}
      aria-checked={p.terrain}
      className="flex min-h-9 items-center gap-2 whitespace-nowrap rounded-lg px-2 text-[13px] font-semibold text-ink-soft hover:bg-sand hover:text-ink"
      title="Tilt the current view with 3D terrain (or right-drag / two-finger drag to tilt)"
    >
      3D terrain
      <SwitchMark on={p.terrain} />
    </button>
  );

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
    <p id="clouds-asof" className={`-mt-2 text-right text-[11px] ${cloudsAgeMin > 240 ? "font-medium text-clay" : "text-ink-faint"}`} title="The weather model's time for the live cloud cover on the map now (Open-Meteo: NOAA HRRR and GFS). The map reads a new grid every three hours. The marine layer along the coast and a few light patches over land are illustrative.">
      Live clouds as of {cloudsTime} · {cloudsAge}
    </p>
  ) : null;
  // Switches beside 3D: the registry's "ambient" layers (the clouds).
  const ambientSwitches = p.side.filter((r) => r.group === "ambient").map((r) => (
    <button
      key={r.id}
      type="button"
      role="switch"
      onClick={() => p.onToggleLayer(r.id)}
      aria-checked={r.on}
      className="flex min-h-9 items-center gap-2 whitespace-nowrap rounded-lg px-2 text-[13px] font-semibold text-ink-soft hover:bg-sand hover:text-ink"
      title={`${r.note ?? r.title}${cloudsTime ? `. Model time ${cloudsTime}` : ""}`}
    >
      {r.title}
      <SwitchMark on={r.on} />
    </button>
  ));

  const presetSelect = (
    <label className="flex items-center gap-2 text-[13px]">
      <span className="shrink-0 font-semibold text-ink">Quick view</span>
      <select
        value={p.preset}
        onChange={(e) => { const v = e.target.value; if (v.startsWith("my:")) p.arrange?.onMine(v.slice(3)); else if (v) p.onPreset(v); }}
        className="min-h-9 min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 text-[13px] text-ink hover:border-ink-soft"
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
          ? <button type="button" id="save-view" onClick={() => setKeep("My view")} className="shrink-0 rounded-lg border border-line bg-paper px-2 text-[12px] font-semibold text-ink-soft hover:border-ink-soft min-h-9">Save this view</button>
          : (
            <span className="flex shrink-0 items-center gap-1">
              <input id="save-view-name" value={keep} onChange={(e) => setKeep(e.target.value)} aria-label="Name for this view" className="min-h-9 w-24 rounded-lg border border-line bg-paper px-2 text-[12.5px] text-ink" />
              <button type="button" id="save-view-ok" onClick={() => { if (keep.trim()) p.arrange!.onSave(keep.trim()); setKeep(null); }} className="min-h-9 rounded-lg bg-ink px-2 text-[12px] font-semibold text-paper">Save</button>
            </span>
          )
      )}
    </label>
  );

  // Every layer, in folds that collapse, with a search box: built for fifty layers. A fold's header counts what is on.
  const q = find.trim().toLowerCase();
  const rowBtn = (t: PanelRow) => (
    <li key={t.id} className="flex flex-wrap items-stretch gap-1">
        <button
          type="button"
          role="switch"
          aria-checked={t.on}
          onClick={t.onToggle}
          title={t.title}
          className={`flex ${sheet ? "min-h-12" : "min-h-9"} min-w-0 flex-1 items-center gap-2.5 rounded-xl border px-2.5 py-1 text-left transition-colors ${t.on ? "border-ink/70 bg-white text-ink" : "border-line bg-paper/60 text-ink-faint hover:border-ink-soft"}`}
        >
          <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center ${t.on ? "" : "opacity-40 grayscale"}`}>{t.swatch}</span>
          <span className={`min-w-0 flex-1 font-semibold leading-tight ${sheet ? "text-[15px]" : "text-[13px]"}`}>{t.label}</span>
          <span className={`shrink-0 tabular-nums ${sheet ? "text-[13px]" : "text-[11.5px]"} ${t.on ? "text-ink-soft" : "text-ink-faint"}`}>{t.on ? t.status.replace(/ in view$/, "") : "Off"}</span>
          <SwitchMark on={t.on} />
        </button>
        {t.sources.length > 0 && (
          <button type="button" onClick={() => setInfo(info === t.id ? null : t.id)} aria-expanded={info === t.id} aria-label={`${t.label}: source, licence and download`} title="Source, licence and download" className={`flex ${sheet ? "w-11" : "w-7"} shrink-0 items-center justify-center rounded-lg text-[12px] font-semibold ${info === t.id ? "bg-ink text-paper" : "text-ink-faint hover:bg-sand hover:text-ink"}`}>i</button>
        )}
      {t.home && <a href={t.home.path} data-browse={t.id} className={`w-full pl-9 text-[11.5px] text-ink-faint underline underline-offset-2 hover:text-ink ${sheet ? "min-h-9" : ""}`}>Browse all {t.home.title.toLowerCase()}</a>}
      {info === t.id && (
        <div data-layer-info={t.id} className="mx-1 w-full space-y-1.5 rounded-lg bg-sand/70 p-2 text-[11.5px] leading-snug text-ink-soft">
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
  const onRows = p.groups.flatMap((g) => g.rows.filter((r) => r.on));
  const layerList = (
    <div className="space-y-2" id="layer-folds">
      <input
        type="search"
        value={find}
        onChange={(e) => setFind(e.target.value)}
        placeholder="Find a layer"
        aria-label="Find a layer"
        className={`w-full rounded-lg border border-line bg-paper px-2.5 ${sheet ? "min-h-11 text-[16px]" : "min-h-8 text-[13px]"} text-ink placeholder:text-ink-faint hover:border-ink-soft`}
      />
      {p.groups.map((g) => {
        const rows = q ? g.rows.filter((r) => r.search.includes(q)) : g.rows;
        if (q && !rows.length) return null;
        const nOn = g.rows.filter((r) => r.on).length;
        const open = q ? true : folds[g.key] ?? nOn > 0;
        return (
          <section key={g.key} data-fold={g.key} aria-label={g.title}>
            <button type="button" onClick={() => setFolds((f) => ({ ...f, [g.key]: !open }))} aria-expanded={open} className={`flex ${sheet ? "min-h-11" : "min-h-8"} w-full items-center gap-2 rounded-lg px-1 text-left text-[12.5px] font-semibold text-ink hover:bg-sand`}>
              <span className="flex-1">{open ? "▾" : "▸"}  {g.title}</span>
              <span className="text-[11px] font-medium tabular-nums text-ink-faint">{nOn ? `${nOn} of ${g.rows.length} on` : `${g.rows.length}`}</span>
            </button>
            {open && <ul className="mt-1 space-y-1.5" role="group" aria-label={`${g.title} layers`}>{rows.map(rowBtn)}</ul>}
          </section>
        );
      })}
      {q && !p.groups.some((g) => g.rows.some((r) => r.search.includes(q))) && <p className="px-1 text-[12px] text-ink-faint">No layer matches “{find.trim()}”.</p>}
      {/* The legend: only what is on. */}
      {!q && onRows.length > 0 && (
        <div id="map-legend" aria-label="Legend: layers on the map">
          <p className="flex items-baseline justify-between gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
            <span>On the map now</span>
            {p.arrange && !p.arrange.calibrated && <button type="button" id="arrange-reset" onClick={p.arrange.onReset} className="font-semibold normal-case tracking-normal text-ink-soft underline underline-offset-2 hover:text-ink">Reset</button>}
          </p>
          {!p.arrange ? (
            <p className="mt-0.5 flex flex-wrap gap-x-2.5 gap-y-1 px-1 text-[12px] text-ink-soft">
              {onRows.map((r) => <span key={r.id} className="inline-flex items-center gap-1.5">{r.swatch}{r.label}</span>)}
            </p>
          ) : (
            // Each layer on the map: its look (one tap cycles Normal, Strong, Quiet) and "to front" (above the other areas; marks and names stay on top).
            <ul className="mt-0.5 space-y-0.5" id="arrange-list">
              {onRows.map((r) => {
                const look = p.arrange!.look[r.id];
                const front = p.arrange!.front.includes(r.id);
                return (
                  <li key={r.id} data-arrange={r.id} data-look={look ?? "normal"} className="flex items-center gap-1.5 px-1 text-[12px] text-ink-soft">
                    <span aria-hidden className="flex h-4 w-4 shrink-0 items-center justify-center">{r.swatch}</span>
                    <span className="min-w-0 flex-1 truncate">{r.label}</span>
                    <button type="button" onClick={() => p.arrange!.onLook(r.id)} title="How much this layer stands out: Normal, Strong or Quiet" aria-label={`${r.label}: ${look ?? "normal"}. Change how much it stands out`} className={`shrink-0 rounded-full border px-2 text-[11px] font-semibold ${sheet ? "min-h-9" : "min-h-6"} ${look === "strong" ? "border-ink bg-ink text-paper" : look === "quiet" ? "border-dashed border-line text-ink-faint" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>{look === "strong" ? "Strong" : look === "quiet" ? "Quiet" : "Normal"}</button>
                    <button type="button" onClick={() => p.arrange!.onFront(r.id)} aria-pressed={front} title="Bring this layer in front of the other areas (marks and names stay on top)" aria-label={`${r.label}: bring to front`} className={`shrink-0 rounded-full border px-1.5 text-[11px] font-semibold ${sheet ? "min-h-9 min-w-9" : "min-h-6"} ${front ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>↑ Front</button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
  // The layers that are on, as chips: one click away on every other tab (and the legend there).
  const chips = (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Layers on the map">
      {p.toggles.filter((t) => t.on || t.pinned).map((t) => (
        <button
          key={t.key}
          type="button"
          role="switch"
          aria-checked={t.on}
          onClick={t.onToggle}
          title={t.title}
          className={`flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold ${t.on ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}
        >
          <span aria-hidden className={`flex h-3.5 w-3.5 items-center justify-center ${t.on ? "" : "opacity-50 grayscale"}`}>{t.swatch}</span>
          {t.label}
        </button>
      ))}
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
  const seg = (on: boolean) => `min-h-8 flex-1 rounded-md px-1 text-[12px] font-medium ${on ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`;
  const colorBy = (
    <div>
      <p className="mb-1 text-[12px] font-semibold text-ink-soft">Color lease sites by</p>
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

  const kindsKey = (
    <div className="space-y-1.5">
      <H>What it is <DataLabel kind="estimate" title="Estimate: category and kind are this map's reading of the state's lease type and text" /></H>
      <p className="text-[11.5px] text-ink-faint">Click a row to show only that kind{p.kinds.active ? "; click it again to show all" : ""}.</p>
      <ul className="-mx-1 text-[12.5px] text-ink" aria-label="Explore by kind">
        {[
          ...KIND_ROWS.map((r) => ({ key: r.key as ExploreKind, label: r.label, mark: <KindIcon k={r.key} size={20} /> })),
          ...QUIET_ROWS.flatMap((r) => [
            { key: r.key, label: r.label, mark: <TierSwatch tier={r.tier} /> },
            // Oil and gas: the state's lease types Oil & Gas Lease and Compensatory Agreement, a kind under Commercial and industrial.
            ...(r.key === "commercial" ? [{ key: "oilgas" as ExploreKind, label: " Oil and gas", mark: <KindIcon k="oilgas" size={20} /> }] : []),
          ]),
        ].map((r) => {
          const on = p.kinds.active === r.key;
          const dim = !!p.kinds.active && !on;
          return (
            <li key={r.key}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => p.kinds.onPick(r.key)}
                title={on ? "Show all kinds again" : `Show only ${r.label.trim().toLowerCase()}`}
                className={`flex min-h-8 w-full items-center gap-2 rounded-md px-1 text-left ${on ? "bg-ink/10 font-semibold" : "hover:bg-sand"} ${dim ? "opacity-55" : ""}`}
              >
                {r.mark}
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="tabular-nums text-ink-faint">{p.kinds.counts[r.key].toLocaleString()}</span>
              </button>
            </li>
          );
        })}
        <li className="flex min-h-8 items-center gap-2 px-1"><span aria-hidden className="inline-flex w-5 justify-center"><LeaseSwatch size={15} /></span> Group of lease sites (count)</li>
      </ul>
      <p className="text-[11px] text-ink-faint">Icons from zoom 11; dots and counts below that. A lease with two kinds (say, a pipeline and a cable) counts under both. Oil and gas is the state&apos;s own lease type (source data), counted within Commercial and industrial.</p>
      <ul className="grid grid-cols-1 gap-y-1 pt-1 text-[12px] text-ink-soft">
        <li className="flex items-center gap-2"><span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-clay" /> Candidate for review<DataLabel kind="estimate" title="Estimate: this map assigns it; the State Lands Commission does not" /></li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-sage-deep" /> Completed<DataLabel kind="finding" /></li>
      </ul>
    </div>
  );

  const eraKey = (
    <div className="space-y-2">
      <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-[12px]">
        {[...ERAS.map((e) => <Row key={e.key} color={e.color} label={e.label} />), <Row key="u" color={ERA_UNKNOWN} label="Unknown" />]}
      </ul>
      <button type="button" aria-pressed={p.colorBy === "era"} onClick={() => p.setColorBy(p.colorBy === "era" ? "lease" : "era")} className={`min-h-8 rounded-full border px-3 text-[12.5px] font-medium ${p.colorBy === "era" ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>
        {p.colorBy === "era" ? "Coloring lease sites by era" : "Color lease sites by era"}
      </button>
    </div>
  );

  const referenceList = (
    <div className="space-y-0.5 text-[12.5px]">
      {reference.map((r) => (
        <label key={r.id} className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-1 hover:bg-sand" title={r.note}>
          <input type="checkbox" checked={r.on} onChange={() => p.onToggleLayer(r.id)} className="h-4 w-4 accent-[#2f6b3a]" />
          <Swatch spec={r.swatch} size="ref" />
          <span className="text-ink">{r.title}</span>
          {r.fixture && <span className="ml-auto rounded border border-dashed border-clay/60 px-1 text-[10px] text-clay" title={r.fixture}>fixture</span>}
        </label>
      ))}
      {p.overlays.map((o) => (
        <label key={o.id} className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-1 hover:bg-sand" title={o.description ?? undefined}>
          <input type="checkbox" checked={p.overlayVis[o.id] ?? o.visible} onChange={(e) => p.setOverlayVis({ ...p.overlayVis, [o.id]: e.target.checked })} className="h-4 w-4 accent-[#2f6b3a]" />
          <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: o.color }} />
          <span className="text-ink">{o.title}</span>
          <span className="ml-auto text-ink-faint">{o.count}</span>
        </label>
      ))}
    </div>
  );

  const matchLine = (
    <div className="flex items-center justify-between gap-2 text-[12px] text-ink-faint" aria-live="polite">
      <span>{p.matchText}</span>
      {p.filterCount > 0 && <button type="button" onClick={p.onClearFilters} className="font-medium text-ink-soft underline underline-offset-2 hover:text-ink">Clear filters</button>}
    </div>
  );
  const fp = p.filterProps;
  const body: Record<PanelTab, React.ReactNode> = {
    views: (
      <div className="space-y-3">
        {presetSelect}
        {!sheet && layerList}
        {p.stackNote}
        <div className="flex justify-end gap-1">{ambientSwitches}{terrainSwitch}</div>
        {cloudsAsOf}
        <QuickFilters f={fp.f} set={fp.set} />
        {matchLine}
      </div>
    ),
    types: (
      <div className="space-y-4">
        {kindsKey}
        <WhatFilter f={fp.f} set={fp.set} methods={fp.methods} />
        {colorBy}
        {matchLine}
      </div>
    ),
    eras: (
      <div className="space-y-4">
        <EraFilter f={fp.f} set={fp.set} methods={fp.methods} />
        {eraKey}
        {matchLine}
      </div>
    ),
    status: (
      <div className="space-y-4">
        <StatusFilter f={fp.f} set={fp.set} methods={fp.methods} />
        <div className="space-y-1">
          {watchRow}
          <p className="text-[11px] text-ink-faint">Map-wide: shows only what this map flags, each with its reason{p.watch.total ? ` (${p.watch.total.toLocaleString()} now)` : ""}.</p>
        </div>
        <MoreFilters {...fp} />
        {matchLine}
      </div>
    ),
    reference: (
      <div className="space-y-4">
        <div>
          <H>Reference layers{refOn > 0 && <span className="ml-1.5 text-[11px] font-medium text-ink-faint">{refOn} on</span>}</H>
          <div className="mt-1">{referenceList}</div>
        </div>
        {p.toggles.filter((t) => t.legend).map((t) => (
          <div key={t.key}>
            <H>{t.label}{!t.on && <span className="ml-1.5 text-[11px] font-medium text-ink-faint">off</span>}</H>
            {t.on ? <div className="mt-1.5">{t.legend}</div> : (
              <button type="button" onClick={t.onToggle} className="mt-1.5 min-h-8 rounded-full border border-line bg-paper px-3 text-[12.5px] font-medium text-ink-soft hover:border-ink-soft">Turn on {t.label}</button>
            )}
          </div>
        ))}
      </div>
    ),
    sources: p.datasets.length ? (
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
          Clouds blend live cloud cover (Open-Meteo) with an illustrative marine layer along the coast, fuller in the morning and lighter in the afternoon, and a few light patches and high wisps over land; the marine layer, the patches and the wisps are not data. Sea drift follows live currents and swell (Open-Meteo Marine). Close in, the swell lines along the coast, the ripple in the bays and the glints on lakes and rivers are illustrative; only the swell's direction and period are live.
        </p>
        <a href="/about#data" className="mt-2 inline-block text-[12px] font-medium text-ink-soft underline underline-offset-2 hover:text-ink">All sources and caveats</a>
      </div>
    ) : <p className="text-[12px] text-ink-faint">Loading…</p>,
  };

  const tabBar = (
    <div role="tablist" aria-label="View panel" className="grid grid-cols-3 gap-1 rounded-xl bg-sand p-1">
      {TABS.map((x) => (
        <button
          key={x.key}
          id={`vp-tab-${x.key}`}
          type="button"
          role="tab"
          aria-selected={tab === x.key}
          aria-controls="view-panel-body"
          onClick={() => setTab(x.key)}
          className={`${sheet ? "min-h-11 text-[14px]" : "min-h-8 text-[12.5px]"} rounded-lg px-1 font-semibold ${tab === x.key ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}
        >
          {x.label}
          {x.key === "status" && p.filterCount > 0 ? <span className="ml-1 rounded-full bg-ink px-1.5 text-[10.5px] text-paper">{p.filterCount}</span> : null}
        </button>
      ))}
    </div>
  );

  // Phones: the Layers sheet. One full-width row per layer, then every desktop tab (Views with Quick view, 3D and
  // the quick filters; Types; Eras; Status; Reference; Sources), always open.
  if (sheet) {
    return (
      <div className="space-y-3 px-4 pb-6 pt-1">
        {layerList}
        {tabBar}
        <div id="view-panel-body" role="tabpanel" aria-labelledby={`vp-tab-${tab}`}>{body[tab]}</div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      id="view-panel"
      data-map-cover
      data-compact={!open ? "1" : undefined}
      className={`pointer-events-auto absolute right-3 top-3 z-10 flex max-h-[calc(100%-24px)] ${tiny && !open ? "w-auto" : "w-[312px]"} max-w-[calc(100%-24px)] flex-col rounded-2xl border border-line bg-paper/95 shadow-[0_6px_24px_rgba(43,42,38,0.12)] backdrop-blur`}
      style={p.maxHeight ? { maxHeight: `min(${p.maxHeight}px, calc(100% - 24px))` } : undefined}
      aria-label="Map view controls"
      role="region"
    >
      <div className="flex shrink-0 items-center justify-between gap-1 px-3 pb-1 pt-2">
        <h2 className="text-[14px] font-semibold text-ink">Show on map</h2>
        <button type="button" onClick={() => setOpenByUser(!open)} aria-expanded={open} aria-controls="view-panel-body" className="min-h-8 rounded-lg px-2 text-[12.5px] font-medium text-ink-soft hover:bg-sand hover:text-ink">
          {open ? "Collapse ▴" : `Layers${p.filterCount ? ` · ${p.filterCount} filters` : ""} ▾`}
        </button>
      </div>
      {open ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 space-y-2 px-3 pb-2">
            {tabBar}
            {tab !== "views" && chips}
          </div>
          <div ref={scroller} id="view-panel-body" role="tabpanel" aria-labelledby={`vp-tab-${tab}`} onScroll={checkMore} className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line px-3 pb-2 pt-3">
            {body[tab]}
          </div>
          {above && <div aria-hidden className="pointer-events-none absolute inset-x-0 h-4 bg-gradient-to-b from-paper to-transparent" style={{ top: scroller.current?.offsetTop ?? 0 }} />}
          {more && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-10 items-end justify-center rounded-b-2xl bg-gradient-to-t from-paper via-paper/85 to-transparent pb-1">
              <button
                type="button"
                onClick={() => scroller.current?.scrollBy({ top: 160, behavior: "smooth" })}
                className="pointer-events-auto rounded-full border border-line bg-paper px-2.5 py-0.5 text-[11.5px] font-medium text-ink-soft shadow-sm hover:text-ink"
              >
                More below ↓
              </button>
            </div>
          )}
        </div>
      ) : (
        // Compact bar: the layers as chips (on a very small map, the header alone).
        !tiny && <div className="px-3 pb-2.5">{chips}</div>
      )}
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
