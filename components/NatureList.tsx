"use client";
import { useState } from "react";
import { Drawing } from "./SpeciesPanel";
import { STATUS } from "@/lib/species";
import type { NatureRow } from "@/lib/nature-view";

const PAGE = 30;
/** "SE · (FT)" as words: "State endangered · Federally threatened (in part)". */
const words = (st: string) => st.split(" · ").filter(Boolean).map((c) => { const part = c.startsWith("("); const code = c.replace(/[()]/g, ""); return `${STATUS[code] ?? code}${part ? " (in part)" : ""}`; }).join(" · ");

/**
 * The phone sheet's Nature list: the listed animals and plants with a published area in view, rarest first. Each row
 * is its small drawing, its name and its status; a tap selects it on the map (its area, its card).
 */
export default function NatureList({ rows, selected, onPick }: { rows: NatureRow[]; selected: string | null; onPick: (id: string) => void }) {
  const [limit, setLimit] = useState(PAGE);
  return (
    <>
      <ul id="nature-list" className="divide-y divide-line/70 rounded-2xl border border-line bg-paper" aria-label="Listed species with an area in view">
        {rows.slice(0, limit).map((r) => (
          <li key={r.id}>
            <button type="button" data-nature-row={r.id} data-tier={r.tier} aria-pressed={selected === r.id} onClick={() => onPick(r.id)} className={`flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left ${selected === r.id ? "bg-sand/60" : ""}`}>
              <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-sand/50"><Drawing s={r} size={34} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold leading-snug text-ink">{r.n}</span>
                <span className="block truncate text-[12.5px] leading-snug text-ink-soft">{words(r.st) || "Listed"}</span>
              </span>
              <span aria-hidden className="shrink-0 text-[15px] text-ink-faint">›</span>
            </button>
          </li>
        ))}
      </ul>
      {rows.length > limit && (
        <button type="button" onClick={() => setLimit((n) => n + PAGE * 2)} className="mt-3 min-h-11 w-full rounded-full border border-line bg-paper text-[13px] font-medium text-ink-soft">Show more ({(rows.length - limit).toLocaleString()} left)</button>
      )}
    </>
  );
}
