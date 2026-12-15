"use client";
import { setAddress } from "@/lib/address";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ANIMALS } from "@/lib/creatures/studio/animals.js";
import { PLANTS } from "@/lib/creatures/studio/plants.js";
import { HALO, makeAnimal, type StudioAnimal } from "@/lib/creatures/studio/studio.js";
import "@/lib/creatures/studio/studio.css";
import "@/lib/creatures/onmap.css";
import { mapHref, useScrollMemory } from "./PlaceHome";

export type Join = { sid: string; id: string; kind: "animal" | "plant"; inData: boolean; tier: number; status: string; area: boolean };
type Rec = StudioAnimal & { category: string };
const TIERS = ["All", "Endangered", "Threatened", "Rare, candidate or proposed", "Other"];

/** One drawing, made when its tile nears the screen and paused whenever it is off it. */
function Pen({ rec, tier, kind, scale = 2.2 }: { rec: Rec; tier: number; kind: "animal" | "plant"; scale?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let el: HTMLElement | null = null;
    const io = new IntersectionObserver((es) => {
      const on = es.some((e) => e.isIntersecting);
      if (on && !el) { el = makeAnimal({ ...rec, tier }, { seed: rec.id.length * 7 + rec.sci.length, scale, reach: kind === "plant" ? 0 : 14, anchor: kind === "plant" ? "base" : "center" }); host.appendChild(el); }
      el?.classList.toggle("cr-paused", !on);
    }, { rootMargin: "200px" });
    io.observe(host);
    return () => { io.disconnect(); el?.remove(); };
  }, [rec, tier, kind, scale]);
  return <span ref={ref} aria-hidden className={`pointer-events-none absolute left-1/2 block h-0 w-0 ${kind === "plant" ? "top-[78%]" : "top-1/2"}`} />;
}

/**
 * The species explorer: every animal and plant of California's lists as a moving drawing with its risk halo.
 * Animals or plants, in groups, rarest first; risk filters; search. Tap a drawing for its page; Map shows its area.
 */
export function SpeciesHome({ joins }: { joins: Join[] }) {
  const [kind, setKind] = useState<"animal" | "plant">("animal");
  const [tier, setTier] = useState(0);
  /** The group shown alone (Birds, Wildflowers…), or "" for all of them. */
  const [group, setGroup] = useState("");
  const [q, setQ] = useState("");
  const [halos, setHalos] = useState(true);
  const ready = useRef(false);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("k") === "plant") setKind("plant");
    if (Number(sp.get("t")) >= 1 && Number(sp.get("t")) <= 4) setTier(Number(sp.get("t")));
    setQ(sp.get("bq") ?? "");
    setGroup(sp.get("g") ?? "");
    ready.current = true;
  }, []);
  useEffect(() => {
    if (!ready.current) return;
    const u = new URL(window.location.href);
    const set = (k: string, v: string) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    set("k", kind === "plant" ? "plant" : ""); set("t", tier ? String(tier) : ""); set("bq", q); set("g", group);
    setAddress(u);
  }, [kind, tier, q, group]);
  // The filter block stays in place under the collection's header while the tiles scroll.
  const [top, setTop] = useState(0);
  useEffect(() => { setTop(document.getElementById("browse-header")?.offsetHeight ?? 0); }, []);
  useScrollMemory();
  const join = useMemo(() => new Map(joins.map((j) => [`${j.kind}:${j.sid}`, j])), [joins]);
  const all = useMemo(() => (kind === "animal" ? (ANIMALS as Rec[]) : (PLANTS as Rec[])).map((rec) => ({ rec, j: join.get(`${kind}:${rec.id}`)! })).filter((x) => x.j), [kind, join]);
  // The groups of this kind, in the roster's order (a group kept from the other kind, or from an old link, is ignored).
  const groupNames = useMemo(() => [...new Set(all.map((x) => x.rec.category))], [all]);
  const g = groupNames.includes(group) ? group : "";
  const found = useMemo(() => { const k = q.trim().toLowerCase(); return all.filter(({ rec }) => !k || rec.common.toLowerCase().includes(k) || rec.sci.toLowerCase().includes(k)); }, [all, q]);
  const shown = useMemo(() => found.filter(({ rec, j }) => (!tier || j.tier === tier) && (!g || rec.category === g)), [found, tier, g]);
  // Groups in the roster's order; inside each, the rarest first, then by name.
  const groups = useMemo(() => {
    const out: { name: string; items: typeof shown }[] = [];
    for (const x of shown) { let g = out.find((y) => y.name === x.rec.category); if (!g) out.push((g = { name: x.rec.category, items: [] })); g.items.push(x); }
    for (const g of out) g.items.sort((a, b) => a.j.tier - b.j.tier || a.rec.common.localeCompare(b.rec.common));
    return out;
  }, [shown]);
  // Every count is what pressing its button would show, given the other filters and the search.
  const n = (t: number) => found.filter((x) => (!t || x.j.tier === t) && (!g || x.rec.category === g)).length;
  const nGroup = (name: string) => found.filter((x) => (!tier || x.j.tier === tier) && (!name || x.rec.category === name)).length;
  const btn = (on: boolean) => `min-h-11 rounded-full border px-3.5 text-[13px] font-semibold sm:min-h-9 ${on ? "border-primary bg-primary text-on-primary" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`;
  return (
    <section className={`mt-6 ${halos ? "" : "cr-layer-nohalo"}`} aria-label="Species" id="species-home">
      <div id="species-filters" className="sticky z-10 -mx-1 border-b border-line/70 bg-cream/95 px-1 pb-2 pt-2 backdrop-blur" style={{ top }}>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show">
        <button type="button" aria-pressed={kind === "animal"} onClick={() => { setKind("animal"); setGroup(""); }} className={btn(kind === "animal")} data-kind="animal">Animals {(ANIMALS as Rec[]).length}</button>
        <button type="button" aria-pressed={kind === "plant"} onClick={() => { setKind("plant"); setGroup(""); }} className={btn(kind === "plant")} data-kind="plant">Plants {(PLANTS as Rec[]).length}</button>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by common or scientific name" aria-label="Search species by common or scientific name" className="min-h-11 min-w-0 flex-1 basis-56 rounded-full border border-line bg-paper px-4 text-[14.5px] text-ink placeholder:text-ink-faint focus:border-ink-soft focus:outline-none sm:max-w-sm" />
      </div>
      <div className="mt-2 flex items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible [&>button]:shrink-0" role="group" aria-label="Risk">
        {TIERS.map((label, t) => <button key={t} type="button" aria-pressed={tier === t} onClick={() => setTier(t)} className={btn(tier === t)} data-tier={t}>{label} <span className="font-normal tabular-nums opacity-80">{n(t)}</span></button>)}
        <button type="button" aria-pressed={halos} onClick={() => setHalos((v) => !v)} className={btn(halos)} id="halo-toggle">Halos</button>
      </div>
      {/* The groups, so the reader need not scroll to the birds. */}
      <div className="mt-2 flex items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible [&>button]:shrink-0" role="group" aria-label="Group" id="species-groups">
        {["", ...groupNames].map((name) => <button key={name} type="button" aria-pressed={g === name} onClick={() => setGroup(name)} className={btn(g === name)} data-group-btn={name || "all"}>{name || "All"} <span className="font-normal tabular-nums opacity-80">{nGroup(name)}</span></button>)}
      </div>
      <p className="mt-1.5 text-right text-[12.5px] text-ink" aria-live="polite"><b className="font-semibold tabular-nums" id="species-shown" data-count>{shown.length}</b> shown</p>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-soft" id="halo-key">
        {[[1, "Endangered"], [2, "Threatened"], [3, "Rare, candidate or proposed"]].map(([t, label]) => <span key={t} className="inline-flex items-center gap-1.5"><i aria-hidden className="inline-block h-3 w-3 rounded-full" style={{ background: HALO[t as number], opacity: 0.6 }} />{label}</span>)}
        <span className="text-ink-faint">No halo: delisted or other.</span>
      </p>
      {groups.map((gr) => (
        <div key={gr.name} data-group={gr.name}>
          <h2 className="display mt-7 text-[22px] text-ink">{gr.name} <span className="font-sans text-[13px] font-normal text-ink-faint">{gr.items.length}</span></h2>
          <ul className="mt-2 grid grid-cols-2 gap-2.5 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5">
            {gr.items.map(({ rec, j }) => (
              <li key={rec.id} data-tile={j.id} data-tier={j.tier} className="card flex flex-col overflow-hidden">
                <Link href={`/species/${j.id}`} prefetch={false} aria-label={`${rec.common}: open its page`} className={`relative block h-28 overflow-hidden ${rec.medium === "sea" ? "bg-[#dce8ee]" : rec.medium === "freshwater" ? "bg-[#e3ecea]" : rec.medium === "air" ? "bg-[#eef0ea]" : "bg-[#efe9da]"}`}>
                  <Pen rec={rec} tier={j.tier} kind={kind} />
                </Link>
                <div className="flex flex-1 flex-col p-2.5">
                  <p className="text-[13.5px] font-semibold leading-snug text-ink">{rec.common}</p>
                  <p className="text-[12px] italic leading-snug text-ink-soft">{rec.sci}</p>
                  <p className="mt-0.5 text-[11.5px] text-ink-faint">{TIERS[j.tier]} · {j.status}</p>
                  <p className="mt-auto flex gap-1.5 pt-2">
                    <Link href={`/species/${j.id}`} prefetch={false} className="flex min-h-11 flex-1 items-center justify-center rounded-full border border-line bg-paper text-[12.5px] font-medium text-ink hover:border-ink-soft sm:min-h-9">Open file</Link>
                    {j.area
                      ? <a href={mapHref("species", j.id, "")} data-map className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-primary text-[12.5px] font-semibold text-on-primary hover:bg-primary-hover sm:min-h-9">Map</a>
                      : <span data-noarea className="flex min-h-11 flex-1 items-center text-[11px] leading-tight text-ink-faint sm:min-h-9">No published area in our data yet</span>}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {shown.length === 0 && <p className="card mt-4 p-4 text-[14px]">Nothing matches.</p>}
    </section>
  );
}

/** One species' drawing, large and moving, with its halo (the top of its page). */
export function BigDrawing({ sid, kind, tier, className = "h-40 w-full max-w-[260px]" }: { sid: string; kind: "animal" | "plant"; tier: number; /** Its size (the species file sets it beside the photo). */ className?: string }) {
  const rec = useMemo(() => (kind === "animal" ? (ANIMALS as Rec[]) : (PLANTS as Rec[])).find((r) => r.id === sid), [sid, kind]);
  if (!rec) return null;
  return (
    <span data-big-drawing className={`relative block ${className} shrink-0 overflow-hidden rounded-2xl border border-line ${rec.medium === "sea" ? "bg-[#dce8ee]" : rec.medium === "freshwater" ? "bg-[#e3ecea]" : "bg-[#efe9da]"}`}>
      <Pen rec={rec} tier={tier} kind={kind} scale={3} />
    </span>
  );
}
