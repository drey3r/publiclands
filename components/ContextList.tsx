import { grouped } from "@/lib/context-shared";
import { CONTEXT_TITLE, type ContextItem } from "@/layers/types";
import { PlusRow } from "./PlusRow";

export { PlusRow };

/**
 * Context for a place. "rows" (the "what is here" card, the phone sheet, land cards): names only, each
 * with a + that opens its one-line role and the agency's website. "full" (lease
 * pages): grouped as Agencies, Designations, Species, each with its role and a link.
 */
export function ContextList({ items, variant = "full", tall }: { items: ContextItem[]; variant?: "full" | "rows"; tall?: boolean }) {
  if (!items.length) return null;
  if (variant === "rows") {
    return (
      <div data-context="rows">
        <div role="list" className="divide-y divide-line/60">
          {items.map((i) => <PlusRow key={i.layer + i.name} name={i.name} edge={i.rel === "edge"} text={i.role} href={i.url} tall={tall} />)}
        </div>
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
                {i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">{i.name}</a> : <span className="font-semibold text-ink">{i.name}</span>}
                {i.rel === "edge" && <span className="text-ink-soft"> (at the edge of its boundary)</span>}
                {i.role && <span className="block text-[12px] text-ink-soft">{i.role}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
