"use client";
import Link from "next/link";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import ids from "@/lib/creatures/ids.json";
import { makeAnimal } from "@/lib/creatures/studio/studio.js";
import "@/lib/creatures/studio/studio.css";
import "@/lib/creatures/onmap.css";
import { chips, fedCode, loadSpecies, stateCode, STATUS, usfwsUrl, type Species } from "@/lib/species";

const GROUPS = ["Mammals", "Birds", "Reptiles", "Amphibians", "Fishes", "Invertebrates", "Plants"];
const STATE_CODES = ["SE", "SE1", "SE2", "ST", "SR", "SC"];
const FED_CODES = ["FE", "FT", "FPE", "FPT", "FC"];
const PAGE = 40;
type F = { q: string; kind: "" | "a" | "p"; group: string; state: string; fed: string; area: boolean };
const EMPTY: F = { q: "", kind: "", group: "", state: "", fed: "", area: false };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ’']/g, "");
function matches(s: Species, f: F, q: string) {
  if (f.kind && s.k !== f.kind) return false;
  if (f.group && s.g !== f.group) return false;
  if (f.state && (f.state === "any" ? !stateCode(s) : f.state === "none" ? !!stateCode(s) : s.st !== f.state && !(s.sp ?? []).includes(f.state))) return false;
  if (f.fed && (f.fed === "any" ? !fedCode(s) : f.fed === "none" ? !!fedCode(s) : s.fed !== f.fed && !(s.fedp ?? []).includes(f.fed))) return false;
  if (f.area && !s.rung) return false;
  if (!q) return true;
  return norm(s.n).includes(q) || norm(s.sci).includes(q) || (s.aka ?? []).some((a) => norm(a).includes(q));
}

/** The studio's drawing of one taxon, standing still. */
export function Drawing({ s, size }: { s: Pick<Species, "id" | "k">; size: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let live = true;
    (s.k === "a" ? import("@/lib/creatures/studio/animals.js").then((x) => x.ANIMALS) : import("@/lib/creatures/studio/plants.js").then((x) => x.PLANTS)).then((list) => {
      const id = (ids as Record<string, string>)[s.id] ?? s.id;
      const rec = list.find((a) => a.id === id);
      if (!live || !rec) return;
      host.replaceChildren();
      const el = makeAnimal(rec, { seed: 1, halo: false, drift: false, reach: 0, scale: Math.min(1.6, size / 46) });
      el.classList.add("cr-still");
      host.appendChild(el);
    });
    return () => { live = false; };
  }, [s.id, s.k, size]);
  return <span ref={ref} className="relative block h-0 w-0" />;
}

/** Photo with its credit, or the studio's drawing that stands for the animal or plant. */
export function SpeciesPicture({ s, size = 64 }: { s: Species; size?: number }) {
  if (s.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={size > 100 ? s.photo.u : s.photo.t ?? s.photo.u} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 rounded-xl border border-line bg-sand object-cover" style={{ width: size, height: size }} />
    );
  }
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-xl border border-line bg-sand/60" style={{ width: size, height: size }}>
      <Drawing s={s} size={size} />
    </span>
  );
}

export function Chips({ s, years = true, words = false }: { s: Species; years?: boolean; /** The status in words ("State endangered"), larger: the species file. */ words?: boolean }) {
  return (
    <span className="flex flex-wrap gap-1">
      {chips(s).map((c) => (
        <span key={c.code + (c.year ?? "")} title={`${c.label}${c.year ? `, listed ${c.year}` : ""}`} className={`whitespace-nowrap rounded-full border font-semibold leading-tight ${words ? "px-2.5 py-1 text-[12px]" : "px-1.5 py-[1px] text-[10.5px]"} ${c.part || c.quiet ? "border-line text-ink-faint" : c.code.startsWith("F") && c.code !== "FP" ? "border-water/40 bg-water/10 text-water" : "border-clay/40 bg-clay/10 text-clay"}`}>
          {words ? c.label.replace(", in part or through a wider listing", " (in part)") : c.code}{years && c.year ? <span className="font-normal"> {c.year}</span> : null}
        </span>
      ))}
    </span>
  );
}

const Card = memo(function Card({ s, selected, onShow, onClear }: { s: Species; selected: boolean; onShow: (s: Species) => void; onClear: () => void }) {
  return (
    <li id={`species-${s.id}`} data-species={s.id} className={`card p-3 [contain-intrinsic-size:auto_132px] [content-visibility:auto] ${selected ? "border-ink/50 ring-1 ring-ink/20" : ""}`}>
      <div className="flex gap-3">
        <SpeciesPicture s={s} />
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-semibold leading-snug text-ink">{s.n}</p>
          <p className="text-[12.5px] italic leading-snug text-ink-soft">{s.sci}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">{s.delisted && <span data-delisted className="rounded-full border border-line bg-sand px-1.5 py-[1px] text-[10.5px] font-semibold leading-tight text-ink-soft">Delisted</span>}<Chips s={s} /></div>
        </div>
      </div>
      {s.sum && <p className="mt-2 line-clamp-2 text-[12.5px] leading-snug text-ink-soft">{s.sum}</p>}
      {selected && s.label && <p className="mt-1.5 text-[12px] leading-snug text-ink-soft"><b className="font-semibold text-ink">On the map:</b> {s.label}. General area, not locations.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {s.rung ? (
          selected
            ? <button type="button" onClick={onClear} className="rounded-full border border-line bg-paper px-3 py-1.5 text-[12.5px] font-semibold text-ink hover:border-ink-soft">Clear from map</button>
            : <button type="button" onClick={() => onShow(s)} className="rounded-full bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-on-primary hover:bg-primary-hover">Show on map</button>
        ) : <span className="text-[12px] text-ink-faint">{s.delisted ? "Delisted · no area" : "No area mapped yet"}</span>}
        <Link href={`/species/${s.id}`} prefetch={false} className="rounded-full border border-line bg-paper px-3 py-1.5 text-[12.5px] font-medium text-ink hover:border-ink-soft">Open file</Link>
        <Link href="/species" prefetch={false} className="text-[12px] text-water underline underline-offset-2">All species</Link>
        {usfwsUrl(s) && <a href={usfwsUrl(s)!} target="_blank" rel="noopener noreferrer" className="text-[12px] text-water underline underline-offset-2">USFWS ↗</a>}
      </div>
      {s.photo && <p className="mt-1.5 truncate text-[10px] text-ink-faint" title={`${s.photo.c} · ${s.photo.l.toUpperCase()}`}>Photo{s.photo.sp ? " (of the species)" : ""}: {s.photo.c.replace(/^\(c\)\s*/, "© ")}</p>}
    </li>
  );
});

/**
 * The Species tab: every listed animal and plant, with search and filters. "Show on map" selects one species: its
 * area alone shows, stronger, and the map fits to it.
 */
export default function SpeciesPanel({ selected, onSelect, edition, onCount }: { selected: string | null; onSelect: (s: Species | null) => void; edition?: string; onCount?: (n: number) => void }) {
  const [all, setAll] = useState<Species[] | null>(null);
  const [f, setF] = useState<F>(EMPTY);
  const [more, setMore] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const q = useDeferredValue(norm(f.q.trim()));
  useEffect(() => { loadSpecies().then(setAll); }, []);
  const list = useMemo(() => {
    const out = (all ?? []).filter((s) => matches(s, f, q));
    // The selected species first.
    return selected ? [...out.filter((s) => s.id === selected), ...out.filter((s) => s.id !== selected)] : out;
  }, [all, f, q, selected]);
  const sel = useMemo(() => (selected ? all?.find((s) => s.id === selected) ?? null : null), [all, selected]);
  useEffect(() => setLimit(PAGE), [f, q]);
  useEffect(() => { if (all) onCount?.(all.length); }, [all, onCount]);
  // More cards as the reader nears the end of what is drawn.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((n) => n + PAGE); }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list.length]);
  const n = { a: all?.filter((s) => s.k === "a").length ?? 0, p: all?.filter((s) => s.k === "p").length ?? 0 };
  const active = !!(f.group || f.state || f.fed || f.area);
  const sel0 = "rounded-lg border border-line bg-paper px-2 py-1.5 text-[12.5px] text-ink";
  const shown = sel && !list.includes(sel) ? [sel, ...list] : list;
  return (
    <section aria-label="Listed species" id="species-panel">
      <p className="mb-2 text-[12px] text-ink-faint">
        Every animal and plant on California&apos;s endangered species lists{edition ? ` (CDFW, ${edition} edition)` : ""}, the delisted included. Pick one to see its area on the map. Areas are general; they do not show where individual animals or plants are.
      </p>
      <div className="mb-2 flex items-center gap-2">
        <input type="search" value={f.q} onChange={(e) => setF((v) => ({ ...v, q: e.target.value }))} placeholder="Search species by name" aria-label="Search species by common or scientific name" className="min-w-0 flex-1 rounded-full border border-line bg-paper px-3.5 py-2 text-[13.5px] text-ink placeholder:text-ink-faint focus:border-ink-soft focus:outline-none" />
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className={`shrink-0 rounded-full border px-3 py-2 text-[12.5px] font-semibold ${active ? "border-primary bg-primary text-on-primary" : "border-line bg-paper text-ink"}`}>Filters{active ? " ·" : ""}</button>
      </div>
      <div className="mb-2 flex gap-1.5" role="group" aria-label="Animals or plants">
        {([["", `All ${all ? all.length : ""}`], ["a", `Animals ${all ? n.a : ""}`], ["p", `Plants ${all ? n.p : ""}`]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => setF((v) => ({ ...v, kind: k, group: k === "p" ? "" : v.group === "Plants" && k === "a" ? "" : v.group }))} className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold ${f.kind === k ? "border-primary bg-primary text-on-primary" : "border-line bg-paper text-ink-soft hover:border-ink-soft"}`}>{label}</button>
        ))}
      </div>
      {more && (
        <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-line bg-paper/60 p-2.5" id="species-filters">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Group
            <select value={f.group} onChange={(e) => setF((v) => ({ ...v, group: e.target.value }))} className={`mt-0.5 block w-full ${sel0}`}><option value="">Any</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select>
          </label>
          <label className="flex items-end gap-2 pb-1.5 text-[12.5px] text-ink">
            <input type="checkbox" checked={f.area} onChange={(e) => setF((v) => ({ ...v, area: e.target.checked }))} /> Has an area on the map
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">State status
            <select value={f.state} onChange={(e) => setF((v) => ({ ...v, state: e.target.value }))} className={`mt-0.5 block w-full ${sel0}`}><option value="">Any or none</option><option value="any">Any state status</option>{STATE_CODES.map((c) => <option key={c} value={c}>{c} · {STATUS[c]}</option>)}<option value="none">No state status</option></select>
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Federal status
            <select value={f.fed} onChange={(e) => setF((v) => ({ ...v, fed: e.target.value }))} className={`mt-0.5 block w-full ${sel0}`}><option value="">Any or none</option><option value="any">Any federal status</option>{FED_CODES.map((c) => <option key={c} value={c}>{c} · {STATUS[c]}</option>)}<option value="none">No federal status</option></select>
          </label>
          {active && <button type="button" onClick={() => setF((v) => ({ ...EMPTY, q: v.q, kind: v.kind }))} className="col-span-2 text-left text-[12px] font-semibold text-ink-soft underline underline-offset-2">Clear filters</button>}
        </div>
      )}
      {!all && <div className="space-y-2" aria-hidden>{[0, 1, 2, 3].map((i) => <div key={i} className="card h-[120px] animate-pulse bg-sand/40" />)}</div>}
      {all && <p className="mb-2 text-[12px] text-ink-faint" aria-live="polite" id="species-count">{list.length.toLocaleString()} of {all.length.toLocaleString()} species{selected && sel ? ` · showing ${sel.n} on the map` : ""}</p>}
      {all && list.length === 0 && !sel && <div className="card p-3 text-[13px] text-ink-soft">No species match. Try a shorter name or clear the filters.</div>}
      <ul className="space-y-2">
        {shown.slice(0, limit).map((s) => <Card key={s.id} s={s} selected={s.id === selected} onShow={onSelect} onClear={() => onSelect(null)} />)}
      </ul>
      <div ref={end} />
      <p className="mt-4 text-[11px] leading-relaxed text-ink-faint">
        List: California Department of Fish and Wildlife. Federal detail: U.S. Fish and Wildlife Service. Photos and summaries: iNaturalist contributors and Wikipedia, each under its own licence. <a href="/disclaimers#species" className="underline underline-offset-2">What the areas mean</a>.
      </p>
    </section>
  );
}
