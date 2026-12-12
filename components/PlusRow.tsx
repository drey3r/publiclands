"use client";
import { useState } from "react";

/**
 * One name with a + that opens it in place (and closes it again): the pattern for every short list of agencies,
 * designations and things under a tap. Closed, it is the name only, and only that is in the page: two elements a row
 * (a card list may hold hundreds of rows). What it opens to is built when it is first opened.
 */
export function PlusRow({ name, edge, text, href, link = "Website", sub, tall }: { name: string; edge?: boolean; /** The one line shown when open. */ text?: string; href?: string | null; link?: string; /** A quiet second line when open (which layer it is from). */ sub?: string; /** Phones: a finger-sized row. */ tall?: boolean }) {
  const [open, setOpen] = useState(false);
  const label = <>{name}{edge && <span className="font-normal text-ink-soft"> (at the edge)</span>}</>;
  const row = `text-[12.5px] font-semibold leading-snug text-ink ${tall ? "min-h-9" : "min-h-6"}`;
  if (!(text || href || sub)) return <p data-row className={`flex items-center ${row}`}>{label}</p>;
  return (
    <details data-row className="group/row" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className={`flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden ${row} after:flex after:h-5 after:w-5 after:shrink-0 after:items-center after:justify-center after:rounded-full after:border after:border-line after:text-[13px] after:font-normal after:leading-none after:text-ink-soft after:content-['+'] group-open/row:after:content-['−']`}>
        <span className="min-w-0">{label}</span>
      </summary>
      {open && (
        <p className="pb-1.5 pr-7 text-[12px] font-normal leading-snug text-ink-soft">
          {text}
          {sub && <span className="block text-[11px] text-ink-faint">{sub}</span>}
          {href && <a href={href} target="_blank" rel="noopener noreferrer" className="mt-0.5 block font-medium text-water underline underline-offset-2">{link} ↗</a>}
        </p>
      )}
    </details>
  );
}
