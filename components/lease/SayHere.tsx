import "server-only";
import { ContextList } from "@/components/ContextList";
import { SITE_KINDS, siteContextServer } from "@/lib/context-server";

/**
 * "Who has a say here": the agencies (and, as they are added, designations and species) whose published boundaries
 * contain or touch this lease's mapped point, joined at build time. Shown whether or not those layers are on the map.
 */
export function SayHere({ prc }: { prc: string }) {
  // The first list of sites that knows this number (the lease layer, then any other a build adds).
  let all: ReturnType<typeof siteContextServer> = [];
  for (const kind of SITE_KINDS) if (!all.length) all = siteContextServer(kind, prc);
  if (!all.length) return null;
  return (
    <section id="say-here" className="mt-8 rounded-2xl border border-line bg-paper p-5 sm:p-6" aria-labelledby="say-here-h">
      <h2 id="say-here-h" className="display text-[20px] text-ink">Who has a say here</h2>
      <p className="mt-1 text-[12.5px] text-ink-soft">By the lease&apos;s mapped point, which is approximate. A site near a boundary is listed as at its edge.</p>
      <div className="mt-3 max-w-2xl"><ContextList items={all} variant="full" /></div>
    </section>
  );
}
