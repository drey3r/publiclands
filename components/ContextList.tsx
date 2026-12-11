import { grouped } from "@/lib/context-shared";
import { CONTEXT_NOTE, CONTEXT_TITLE, type ContextItem } from "@/layers/types";

/**
 * One name with a + that opens it in place (and closes it again): the pattern for every short list of agencies,
 * designations and things under a tap. Closed, it is the name only. A <details>, so it needs no script.
 */
export function PlusRow({ name, edge, text, href, link = "Website", sub, tall }: { name: string; edge?: boolean; /** The one line shown when open. */ text?: string; href?: string | null; link?: string; /** A quiet second line when open (which layer it is from). */ sub?: string; /** Phones: a finger-sized row. */ tall?: boolean }) {
  const open = !!(text || href || sub);
  const label = (
    <span className="min-w-0 flex-1 text-[12.5px] font-semibold leading-snug text-ink">
      {name}
      {edge && <span className="font-normal text-ink-soft"> (at the edge)</span>}
    </span>
  );
  if (!open) return <li data-row className={`flex items-center ${tall ? "min-h-9" : "min-h-6"}`}>{label}</li>;
  return (
    <li data-row>
      <details className="group/row">
        <summary className={`flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden ${tall ? "min-h-9" : "min-h-6"}`}>
          {label}
          <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line text-[13px] leading-none text-ink-soft after:content-['+'] group-open/row:after:content-['−']" />
        </summary>
        <p className="pb-1.5 pr-7 text-[12px] leading-snug text-ink-soft">
          {text}
          {sub && <span className="block text-[11px] text-ink-faint">{sub}</span>}
          {href && <a href={href} target="_blank" rel="noopener noreferrer" className="mt-0.5 block font-medium text-water underline underline-offset-2">{link} ↗</a>}
        </p>
      </details>
    </li>
  );
}

/**
 * Context for a place. "rows" (the "what is here" card, the phone sheet, land cards): names only, each
 * with a + that opens its one-line role and the agency's website; the note once, small, at the bottom. "full" (lease
 * pages): grouped as Agencies, Designations, Species, each with its role and a link.
 */
export function ContextList({ items, variant = "full", note = true, tall }: { items: ContextItem[]; variant?: "full" | "rows"; note?: boolean; tall?: boolean }) {
  if (!items.length) return null;
  if (variant === "rows") {
    return (
      <div data-context="rows">
        <ul className="divide-y divide-line/60">
          {items.map((i) => <PlusRow key={i.layer + i.name} name={i.name} edge={i.rel === "edge"} text={i.role} href={i.url} tall={tall} />)}
        </ul>
        {note && <p className="mt-1.5 text-[10.5px] leading-snug text-ink-faint">{CONTEXT_NOTE}</p>}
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
      {note && <p className="mt-1.5 text-[11px] leading-snug text-ink-faint">{CONTEXT_NOTE}</p>}
    </div>
  );
}
