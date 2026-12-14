"use client";
import Link from "next/link";
import { useSheet } from "./ctx";

/** The top of a collection, open in the widened left panel: a breadcrumb back to Explore, and Narrow. */
export function BrowseHeader({ title, hub = true }: { title: string; hub?: boolean }) {
  const sheet = useSheet();
  return (
    <header id="browse-header" className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-cream/95 px-4 py-2 backdrop-blur">
      <nav aria-label="Where this is" className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-ink-soft">
        {hub ? <><Link href="/explore" className="hover:text-ink hover:underline">Explore</Link><span aria-hidden className="text-ink-faint">›</span><span className="truncate text-ink">{title}</span></> : <span className="text-ink">Explore</span>}
      </nav>
      {sheet ? (
        <button type="button" id="browse-narrow" onClick={sheet.close} title="Back to the lists (Esc)" className="ml-auto inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-line bg-paper px-3 text-[12.5px] font-semibold text-ink hover:border-ink-soft">{sheet.phone ? "Close ✕" : "‹ Narrow"}</button>
      ) : <Link href="/" className="ml-auto inline-flex min-h-9 items-center rounded-full border border-line bg-paper px-3 text-[12.5px] font-semibold text-ink">Back to map</Link>}
    </header>
  );
}
