"use client";
import { useState } from "react";
import { grouped } from "@/lib/context-shared";
import { CONTEXT_HEADING, CONTEXT_TITLE, type ContextItem } from "@/layers/types";
import { PlusRow } from "./PlusRow";

export { PlusRow };

/** How many species a short list shows before "Show all" (in a few places dozens of ranges overlap). */
const SPECIES_CAP = 8;

/**
 * Context for a place. "rows" (the "what is here" card, the phone sheet, land cards): names only, each
 * with a + that opens its one-line role and the agency's website. Species whose areas contain the place follow
 * under their own small heading, eight at most until "Show all". "full" (lease pages): grouped as Agencies,
 * Designations, Species, each with its role and a link. No caution sentence here: those are on the Disclaimers page.
 */
export function ContextList({ items, variant = "full", tall, onSpecies, onPlace }: { items: ContextItem[]; variant?: "full" | "rows"; tall?: boolean; /** "Show on map" for a species row (its id). */ onSpecies?: (id: string) => void; /** "About it" for an agency or county row: its place card (layer, name). */ onPlace?: (layer: string, name: string) => void }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  if (variant === "rows") {
    const over = items.filter((i) => i.group !== "species");
    // Critical habitat first, then the general areas (already by rung, then by name).
    const species = items.filter((i) => i.group === "species").sort((a, b) => Number(a.layer !== "species-critical-habitat") - Number(b.layer !== "species-critical-habitat"));
    const head = "pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint";
    return (
      <div data-context="rows">
        {species.length > 0 && over.length > 0 && <p className={head} data-context-head>{CONTEXT_HEADING}</p>}
        {over.length > 0 && (
          <div role="list" className="divide-y divide-line/60">
            {over.map((i) => <PlusRow key={i.layer + i.name} name={i.name} edge={i.rel === "edge"} text={i.role} href={i.url} tall={tall} action={onPlace && i.group === "agencies" ? { label: "About it", run: () => onPlace(i.layer, i.name) } : undefined} />)}
          </div>
        )}
        {species.length > 0 && (
          <div data-context-species className={over.length ? "mt-1 border-t border-line/60" : ""}>
            <p className={head} data-context-head>Species <span className="font-normal normal-case tracking-normal">· {species.length} mapped here</span></p>
            <div role="list" className="divide-y divide-line/60">
              {(all ? species : species.slice(0, SPECIES_CAP)).map((i) => <PlusRow key={i.layer + i.name} name={i.name} edge={i.rel === "edge"} text={i.role} href={i.url} tall={tall} action={onSpecies && i.url?.startsWith("/species/") && i.layer !== "species-critical-habitat" ? { label: "Show on map", run: () => onSpecies(i.url!.slice(9)) } : undefined} />)}
            </div>
            {species.length > SPECIES_CAP && (
              <button type="button" onClick={() => setAll((v) => !v)} className={`w-full text-left text-[12px] font-semibold text-ink-soft underline underline-offset-2 ${tall ? "min-h-9" : "min-h-6"}`} data-species-all>
                {all ? "Show fewer" : `Show all ${species.length}`}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  return (
    <div data-context="full">
      {grouped(items).map((g) => (
        <div key={g.group} className="mt-2 first:mt-0">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{CONTEXT_TITLE[g.group]}</h3>
          <ul className="mt-0.5 space-y-1.5">
            {g.items.map((i) => (
              <li key={i.layer + i.name} className="text-[13px] leading-snug" title={i.boundary ? `Boundary: ${i.boundary}` : undefined}>
                {i.url ? <a href={i.url} {...(i.url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })} className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">{i.name}</a> : <span className="font-semibold text-ink">{i.name}</span>}
                {i.rel === "edge" && <span className="text-ink-soft"> (at the edge of its {i.group === "species" ? "area" : "boundary"})</span>}
                {i.role && <span className="block text-[12px] text-ink-soft">{i.role}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
