import { grouped } from "@/lib/context-shared";
import { CONTEXT_NOTE, CONTEXT_TITLE, type ContextItem } from "@/layers/types";

/**
 * Context for a place, grouped: Agencies, Designations, Species. "full": each agency with its one-line role and a
 * link (lease pages, the "what is here" card on desktop). "compact": names only, a line per group (cards, phones).
 * The note under it is the same everywhere context is shown.
 */
export function ContextList({ items, variant = "full", note = true }: { items: ContextItem[]; variant?: "full" | "compact"; note?: boolean }) {
  if (!items.length) return null;
  const name = (i: ContextItem) => (
    <>
      {i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">{i.name}</a> : <span className="font-semibold text-ink">{i.name}</span>}
      {i.rel === "edge" && <span className="text-ink-soft"> (at the edge of its boundary)</span>}
    </>
  );
  return (
    <div data-context={variant}>
      {grouped(items).map((g) => (
        <div key={g.group} className={variant === "full" ? "mt-2 first:mt-0" : "mt-1 first:mt-0"}>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{CONTEXT_TITLE[g.group]}</h3>
          {variant === "compact" ? (
            <p className="line-clamp-2 text-[12.5px] leading-snug">{g.items.map((i, n) => <span key={i.layer + i.name}>{n > 0 && " · "}{name(i)}</span>)}</p>
          ) : (
            <ul className="mt-0.5 space-y-1.5">
              {g.items.map((i) => (
                <li key={i.layer + i.name} className="text-[13px] leading-snug" title={i.boundary ? `Boundary: ${i.boundary}` : undefined}>
                  {name(i)}
                  {i.role && <span className="block text-[12px] text-ink-soft">{i.role}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {note && <p className="mt-1.5 text-[11px] leading-snug text-ink-faint">{CONTEXT_NOTE}</p>}
    </div>
  );
}
