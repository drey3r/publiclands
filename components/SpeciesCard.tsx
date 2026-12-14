"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import ids from "@/lib/creatures/ids.json";
import { makeAnimal } from "@/lib/creatures/studio/studio.js";
import "@/lib/creatures/studio/studio.css";
import "@/lib/creatures/onmap.css";
import { chips, generalAreaNote, type Species } from "@/lib/species";

/** Risk, as the creature studio draws it: 1 endangered, 2 threatened, 3 rare or proposed, 4 none. */
const tierOf = (s: Species) => { const st = chips(s).map((c) => c.code).join(" "); return /\b(SE|SE1|SE2|FE)\b/.test(st) ? 1 : /\b(ST|FT)\b/.test(st) ? 2 : /\b(SC|SR|FPE|FPT|FC)\b/.test(st) || /\(/.test(st) ? 3 : 4; };

/** The studio's moving drawing of one species, at full size with its halo (the map's own are smaller and fainter). */
function Moving({ s, size }: { s: Species; size: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let live = true;
    (s.k === "a" ? import("@/lib/creatures/studio/animals.js").then((x) => x.ANIMALS) : import("@/lib/creatures/studio/plants.js").then((x) => x.PLANTS)).then((list) => {
      const rec = list.find((a) => a.id === ((ids as Record<string, string>)[s.id] ?? s.id));
      if (!live || !rec) return;
      host.replaceChildren(makeAnimal({ ...rec, tier: tierOf(s) }, { seed: 7, reach: 5, scale: Math.min(1.5, size / 48), anchor: s.k === "p" ? "base" : "center" }));
    });
    return () => { live = false; host.replaceChildren(); };
  }, [s, size]);
  return (
    <span aria-hidden className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-sand/50" style={{ width: size, height: size }}>
      <span ref={ref} className="relative block h-0 w-0" style={s.k === "p" ? { top: size * 0.32 } : undefined} />
    </span>
  );
}

/**
 * The small card of a picked species, on the map: its moving drawing, names, status and "Open file". Its area is
 * drawn only while this card is open; closing it removes the area as if it had never been clicked.
 */
export function SpeciesCard({ s, onClose, compact }: { s: Species; onClose: () => void; compact?: boolean }) {
  const general = generalAreaNote(s);
  return (
    <div className={compact ? "px-4 pb-3" : ""}>
      <div className="flex items-start gap-3">
        <Moving s={s} size={compact ? 52 : 64} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug text-ink">{s.n}</p>
          <p className="truncate text-[12.5px] italic leading-snug text-ink-soft">{s.sci}</p>
          <p className="mt-1 flex flex-wrap gap-1">
            {chips(s).map((c) => (
              <span key={c.code + (c.year ?? "")} title={`${c.label}${c.year ? `, listed ${c.year}` : ""}`} className={`rounded-full border px-1.5 py-[1px] text-[10.5px] font-semibold leading-tight ${c.part || c.quiet ? "border-line text-ink-faint" : "border-poppy/50 bg-poppy/10 text-ink"}`}>{c.label.replace(/^(State|Federally|Federal) /, (m) => m)}</span>
            ))}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label={`Close ${s.n} and remove its area`} title="Close (Esc)" className={`-mr-1.5 -mt-1 flex shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-sand hover:text-ink ${compact ? "h-11 w-11 text-[17px]" : "h-8 w-8 text-[13px]"}`}>✕</button>
      </div>
      <p data-area-note className="mt-2 text-[12px] leading-snug text-ink-soft">
        {s.rung
          ? general ?? <><b className="font-semibold text-ink">Area on the map:</b> {s.label}. A general area, not a location.</>
          : "No published area for this species in our data, so nothing is drawn on the map."}
      </p>
      <div className="mt-2 flex gap-2">
        <Link href={`/species/${s.id}`} prefetch={false} data-open-file className={`flex flex-1 items-center justify-center rounded-full bg-ink font-semibold text-paper hover:bg-ink-soft ${compact ? "min-h-11 text-[14px]" : "min-h-9 text-[13px]"}`}>Open file</Link>
      </div>
    </div>
  );
}

/** The panel rows' small drawings for Animals and Plants, in the Nature colour. */
export function NatureGlyph({ kind }: { kind: "animal" | "plant" }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="var(--color-poppy)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {kind === "animal"
        ? <><path d="M3 12.5c2-3.5 5-5 8.5-4.5l3-2.5.5 3 2 1.5-2.5 1c-.5 3-3 4.5-6 4.5H4" /><path d="M8 16v-2.5M12 15.5V13" /></>
        : <><path d="M10 17V8" /><path d="M10 11c-3 0-5-2-5-5 3 0 5 2 5 5ZM10 9c0-3 2-5 5-5 0 3-2 5-5 5Z" /></>}
    </svg>
  );
}
