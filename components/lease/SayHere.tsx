import "server-only";
import { ContextList } from "@/components/ContextList";
import { SITE_KINDS, siteContextServer } from "@/lib/context-server";
import type { ContextItem } from "@/layers/types";

/**
 * "Oversight": the agencies (and designations) whose published boundaries contain or touch this lease's mapped
 * point, joined at build time. Then "Species": critical habitat at the site, and the listed species whose general
 * areas contain it. Shown whether or not those layers are on the map.
 */
export function SayHere({ prc }: { prc: string }) {
  // The first list of sites that knows this number (the lease layer, then any other a build adds).
  let all: ReturnType<typeof siteContextServer> = [];
  for (const kind of SITE_KINDS) if (!all.length) all = siteContextServer(kind, prc);
  if (!all.length) return null;
  const over = all.filter((i) => i.group !== "species");
  const habitat = all.filter((i) => i.group === "species" && i.layer === "species-critical-habitat");
  const areas = all.filter((i) => i.group === "species" && i.layer !== "species-critical-habitat");
  const list = (items: ContextItem[]) => (
    <ul className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.layer + i.name} className="text-[13px] leading-snug">
          {i.url ? <a href={i.url} className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">{i.name}</a> : <span className="font-semibold text-ink">{i.name}</span>}
          {i.rel === "edge" && <span className="text-ink-soft"> (at the edge of its area)</span>}
          {i.role && <span className="block text-[12px] text-ink-soft">{i.role}</span>}
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {over.length > 0 && (
        <section id="say-here" className="mt-8 rounded-2xl border border-line bg-paper p-5 sm:p-6" aria-labelledby="say-here-h">
          <h2 id="say-here-h" className="display text-[20px] text-ink">Oversight</h2>
          <p className="mt-1 text-[12.5px] text-ink-soft">By the lease&apos;s mapped point, which is approximate. A site near a boundary is listed as at its edge.</p>
          <div className="mt-3 max-w-2xl"><ContextList items={over} variant="full" /></div>
        </section>
      )}
      {(habitat.length > 0 || areas.length > 0) && (
        <section id="species-here" className="mt-8 rounded-2xl border border-line bg-paper p-5 sm:p-6" aria-labelledby="species-here-h">
          <h2 id="species-here-h" className="display text-[20px] text-ink">Species</h2>
          <p className="mt-1 text-[12.5px] text-ink-soft">Listed species mapped at the lease&apos;s point: {habitat.length ? `${habitat.length} with critical habitat here, ` : ""}{areas.length} whose general area contains it. Each line says how the area was drawn.</p>
          {habitat.length > 0 && (<><h3 className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Critical habitat at the site</h3>{list(habitat)}</>)}
          {areas.length > 0 && (<><h3 className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Areas containing the site</h3>{list(areas)}</>)}
        </section>
      )}
    </>
  );
}
