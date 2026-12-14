"use client";
import { setAddress } from "@/lib/address";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { v } from "@/lib/config";
import type { LeasesPayload, MiniLease } from "@/lib/types";
import { whatLabel } from "@/components/ui";
import { useScrollMemory } from "./PlaceHome";

const PAGE = 60;
const csvCell = (x: string | number | null) => { const s = x == null ? "" : String(x); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const TERM = { c: "Current term", e: "Term expired", n: "No expiration on file" } as const;

/** The kinds of lease, as the layers panel's Infrastructure module lists them. */
const KINDS = [
  { key: "cable", label: "Cable and telecom" }, { key: "pipeline", label: "Pipeline" }, { key: "outfall", label: "Water / outfall" }, { key: "power", label: "Power" },
  { key: "roads", label: "Roads and bridges" }, { key: "shore", label: "Shoreline protection" }, { key: "agency", label: "Public agency" }, { key: "commercial", label: "Commercial and industrial" },
  { key: "oilgas", label: "Oil and gas" }, { key: "rec", label: "Recreation" }, { key: "other", label: "Other" },
];
const isKind = (l: MiniLease, k: string) => (k === "oilgas" ? !!l.og : l.k === "infra" ? (l.ts ?? [l.t]).includes(k as never) : l.k === k);

/**
 * Every State Lands Commission lease site as a collection: search, a count that equals the cards that match, cards
 * with Open file and Map, and a CSV of the whole collection. 4,206 is a lot, so cards are drawn a page at a time as
 * the reader nears the end of what is shown.
 */
export function LeasesHome() {
  const [all, setAll] = useState<MiniLease[] | null>(null);
  const [q, setQ] = useState("");
  /** The kind shown alone (Pipeline, Cable and telecom…), or "" for all. */
  const [kind, setKind] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const dq = useDeferredValue(q.trim().toLowerCase());
  useEffect(() => { fetch(v("/data/leases.min.json")).then((r) => r.json()).then((d: LeasesPayload) => setAll([...d.leases].sort((a, b) => a.n.localeCompare(b.n)))); }, []);
  const ready = useRef(false);
  useEffect(() => { const sp = new URLSearchParams(window.location.search); setQ(sp.get("bq") ?? ""); setKind(KINDS.some((k) => k.key === sp.get("g")) ? sp.get("g")! : ""); ready.current = true; }, []);
  useEffect(() => { if (!ready.current) return; const u = new URL(window.location.href); if (q) u.searchParams.set("bq", q); else u.searchParams.delete("bq"); if (kind) u.searchParams.set("g", kind); else u.searchParams.delete("g"); setAddress(u); }, [q, kind]);
  const [top, setTop] = useState(0);
  useEffect(() => { setTop(document.getElementById("browse-header")?.offsetHeight ?? 0); }, []);
  useScrollMemory();
  const found = useMemo(() => (all ?? []).filter((l) => !dq || `${l.p} ${l.n} ${l.c ?? ""} ${l.w ?? ""} ${whatLabel(l.t, l.k, l.og)}`.toLowerCase().includes(dq)), [all, dq]);
  const shown = useMemo(() => (kind ? found.filter((l) => isKind(l, kind)) : found), [found, kind]);
  useEffect(() => setLimit(PAGE), [dq, kind]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((n) => n + PAGE); }, { rootMargin: "800px" });
    io.observe(el);
    return () => io.disconnect();
  }, [shown.length]);
  const csv = () => {
    const cols = ["PRC", "Name", "What it is", "Estimated decade", "Term", "County", "Waterbody", "Region", "Screen score", "Candidate for review", "Longitude", "Latitude", "File"];
    const rows = (all ?? []).map((l) => [l.p, l.n, whatLabel(l.t, l.k, l.og), l.e, TERM[l.xs], l.c, l.w, l.r, l.s, l.f ? "yes" : "", l.pts[0]?.[0] ?? "", l.pts[0]?.[1] ?? "", `${location.origin}/lease/${encodeURIComponent(l.p)}`]);
    const blob = new Blob([[cols, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n"], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "state-leases.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <section className="mt-5" aria-label="State leases" id="leases-home">
      <div id="leases-filters" className="sticky z-10 -mx-1 border-b border-line/70 bg-cream/95 px-1 pb-2 pt-2 backdrop-blur" style={{ top }}>
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by PRC number, name, county or water" aria-label="Search leases" className="min-h-11 min-w-0 flex-1 basis-56 rounded-full border border-line bg-paper px-4 text-[14px] text-ink placeholder:text-ink-faint focus:border-ink-soft focus:outline-none" />
        <button type="button" onClick={csv} disabled={!all} id="leases-csv" className="min-h-11 rounded-full border border-line bg-paper px-4 text-[13px] font-semibold text-ink hover:border-ink-soft disabled:opacity-50">Download CSV</button>
      </div>
      {/* What it is: every pipeline, every cable, in one press. A lease with two kinds is under both. */}
      <div className="mt-2 flex items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible [&>button]:shrink-0" role="group" aria-label="Kind of lease" id="leases-kinds">
        {[{ key: "", label: "All" }, ...KINDS].map((k) => <button key={k.key} type="button" aria-pressed={kind === k.key} onClick={() => setKind(k.key)} data-kind-btn={k.key || "all"} className={`min-h-11 rounded-full border px-3.5 text-[13px] font-semibold sm:min-h-9 ${kind === k.key ? "border-primary bg-primary text-on-primary" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>{k.label} <span className="font-normal tabular-nums opacity-80">{(k.key ? found.filter((l) => isKind(l, k.key)) : found).length.toLocaleString()}</span></button>)}
      </div>
      <p className="mt-2 text-[13px] text-ink-faint" aria-live="polite" id="leases-count">{all ? `${shown.length.toLocaleString()} of ${all.length.toLocaleString()} lease sites` : "Loading…"}</p>
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3" id="leases-cards">
        {shown.slice(0, limit).map((l) => (
          <li key={l.p} data-lease={l.p} className="card flex flex-col p-3.5">
            <p className="label-caps">PRC {l.p}</p>
            <p className="display mt-0.5 text-[17px] leading-snug text-ink">{l.n}</p>
            <p className="mt-1 text-[13px] leading-snug text-ink-soft">{[whatLabel(l.t, l.k, l.og), l.e ? `${l.e}s` : null, l.c ? `${l.c} Co.` : null, TERM[l.xs]].filter(Boolean).join(" · ")}</p>
            <p className="mt-auto flex gap-2 pt-3">
              <Link href={`/lease/${encodeURIComponent(l.p)}`} prefetch={false} className="flex min-h-10 flex-1 items-center justify-center rounded-full border border-line bg-paper text-[13px] font-semibold text-ink hover:border-ink-soft">Open file</Link>
              <a href={`/?prc=${encodeURIComponent(l.p)}`} data-map className="flex min-h-10 flex-1 items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-on-primary hover:bg-primary-hover">Map</a>
            </p>
          </li>
        ))}
      </ul>
      {all && shown.length === 0 && <p className="card mt-3 p-4 text-[14px]">Nothing matches “{q}”.</p>}
      <div ref={end} />
    </section>
  );
}
