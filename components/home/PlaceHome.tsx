"use client";
import { setAddress } from "@/lib/address";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export type HomeItem = { slug: string; kind: string; href: string; name: string; short: string; what: string; km2: number | null; url: string | null; leases: number; units: number; species: number; extra?: Record<string, number> };

const csvCell = (v: string | number | null) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** Where the reader is on this home page (address with its filters), for the map's "Back to" chip. */
/** A collection's own filters in the address (the map's own settings share the address and are left out). */
export const BROWSE_PARAMS = ["k", "t", "bq", "g"];
export const browseSearch = () => { if (typeof window === "undefined") return ""; const sp = new URLSearchParams(window.location.search); const out = new URLSearchParams(); for (const k of BROWSE_PARAMS) if (sp.get(k)) out.set(k, sp.get(k)!); const q = out.toString(); return q ? `?${q}` : ""; };
export const hereNow = () => (typeof window === "undefined" ? "" : window.location.pathname + browseSearch());
/** The map's address for one item, selected and outlined as if it had been tapped; `from` brings the reader back. */
export const mapHref = (kind: string, id: string, from = hereNow()) => `/?select=${kind}:${encodeURIComponent(id)}${from ? `&from=${encodeURIComponent(from)}` : ""}`;

/** Keeps a home page's scroll position for this address, so "Back to …" from the map lands where the reader was. */
export function useScrollMemory() {
  useEffect(() => {
    const key = () => `home:scroll:${hereNow()}`;
    const y = Number(sessionStorage.getItem(key()) ?? 0);
    const box = () => document.getElementById("browse-scroll");
    if (y > 0) requestAnimationFrame(() => { const b = box(); if (b) b.scrollTop = y; else window.scrollTo(0, y); });
    const save = () => { try { sessionStorage.setItem(key(), String(box()?.scrollTop ?? window.scrollY)); } catch {} };
    window.addEventListener("pagehide", save);
    document.addEventListener("click", save, true);
    return () => { window.removeEventListener("pagehide", save); document.removeEventListener("click", save, true); };
  }, []);
}

/**
 * A collection's home: a search box that filters as you type, a count that always equals the cards shown, a grid of
 * cards (name, a few facts that exist in the data, Open file, Map) and a CSV of the whole collection.
 */
export function PlaceHome({ items, facts, one, title, csvName, extraLabels = {} }: { items: HomeItem[]; facts: string[]; one: string; title: string; csvName: string; extraLabels?: Record<string, string> }) {
  const [q, setQ] = useState("");
  useEffect(() => { setQ(new URLSearchParams(window.location.search).get("bq") ?? ""); }, []);
  useEffect(() => { const u = new URL(window.location.href); if (q) u.searchParams.set("bq", q); else u.searchParams.delete("bq"); setAddress(u); }, [q]);
  useScrollMemory();
  const shown = useMemo(() => { const k = q.trim().toLowerCase(); return k ? items.filter((i) => `${i.name} ${i.short}`.toLowerCase().includes(k)) : items; }, [items, q]);
  const csv = () => {
    const cols = ["Name", "What it is", "Area (km2)", "Leases inside", "Land units inside", "Listed species", ...Object.values(extraLabels), "Website", "Page"];
    const rows = items.map((i) => [i.name, i.what, i.km2, i.leases, i.units, i.species, ...Object.keys(extraLabels).map((k) => i.extra?.[k] ?? 0), i.url, `${location.origin}${i.href}`]);
    const blob = new Blob([[cols, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n"], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${csvName}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <section className="mt-6" aria-label={title}>
      <div className="flex flex-wrap items-center gap-2">
        {items.length > 6 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title}`} className="min-h-11 min-w-0 flex-1 basis-56 rounded-full border border-line bg-paper px-4 text-[14.5px] text-ink placeholder:text-ink-faint focus:border-ink-soft focus:outline-none sm:max-w-sm" />}
        <p className="text-[13px] text-ink-soft" aria-live="polite" id="home-count"><b className="font-semibold text-ink" data-count>{shown.length}</b> {shown.length === 1 ? one : title.toLowerCase()}{shown.length !== items.length ? ` of ${items.length}` : ""}</p>
        <button type="button" onClick={csv} id="home-csv" className="ml-auto min-h-11 rounded-full border border-line bg-paper px-4 text-[13px] font-semibold text-ink hover:border-ink-soft sm:min-h-9">Download CSV</button>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3" id="home-cards">
        {shown.map((i) => (
          <li key={i.slug} id={`card-${i.slug}`} data-card={i.slug} className="card flex scroll-mt-20 flex-col p-4 target:ring-2 target:ring-ink/40">
            <h2 className="display text-[19px] leading-snug text-ink">{i.name}</h2>
            <p className="text-[12.5px] text-ink-faint">{facts.includes("region") && i.short !== i.name ? i.short : i.what}{facts.includes("area") && i.km2 ? ` · about ${i.km2.toLocaleString()} km²` : ""}</p>
            <p className="mt-2 text-[13.5px] text-ink-soft">
              <b className="font-semibold text-ink tabular-nums" data-fact="leases">{i.leases.toLocaleString()}</b> {i.leases === 1 ? "lease" : "leases"} · <b className="font-semibold text-ink tabular-nums" data-fact="species">{i.species.toLocaleString()}</b> listed species · <b className="font-semibold text-ink tabular-nums">{i.units.toLocaleString()}</b> land units
              {Object.entries(extraLabels).map(([k, label]) => <span key={k}> · <b className="font-semibold text-ink tabular-nums" data-fact={k}>{(i.extra?.[k] ?? 0).toLocaleString()}</b> {label.toLowerCase()}</span>)}
            </p>
            {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer" className="mt-1 text-[12.5px] text-water underline underline-offset-2">{i.kind === "county" ? "County website" : "Agency website"} ↗</a>}
            <p className="mt-auto flex gap-2 pt-3">
              <Link href={i.href} prefetch={false} className="flex min-h-11 flex-1 items-center justify-center rounded-full border border-line bg-paper text-[13.5px] font-medium text-ink hover:border-ink-soft">Open file</Link>
              <a href={mapHref(i.kind, i.slug, "")} data-map className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-primary text-[13.5px] font-semibold text-on-primary hover:bg-primary-hover">Map</a>
            </p>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="card mt-3 p-4 text-[14px]">Nothing matches “{q}”.</p>}
    </section>
  );
}
