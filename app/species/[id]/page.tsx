import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chips, SpeciesPicture } from "@/components/SpeciesPanel";
import { ABOUT_URL } from "@/lib/config";
import { STATUS, cdfwUrl, chips, usfwsUrl } from "@/lib/species";
import { speciesData } from "@/lib/species-server";
import { speciesRings } from "@/lib/places-server";
import { Locator } from "@/components/place/PlacePage";
import { BackToMap } from "@/components/lease/BackToMap";

export const dynamicParams = false;
export function generateStaticParams() {
  return speciesData().list.map((s) => ({ id: s.id }));
}
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const s = speciesData().by.get((await params).id);
  return s ? { title: `${s.n} (${s.sci})`, description: `${chips(s).map((c) => c.label).join("; ")}. Status, dates and the areas mapped for it, each with its source.` } : {};
}

const day = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : d ?? "");

/** A species: its statuses with dates, every area found for it with how it was drawn, links out, and credits. */
export default async function SpeciesPage({ params }: { params: Promise<{ id: string }> }) {
  const { by, meta } = speciesData();
  const s = by.get((await params).id);
  if (!s) notFound();
  const layer = s.k === "a" ? "animals" : "plants";
  const edition = meta.editions[s.k === "a" ? "cdfw_animals" : "cdfw_plants"]?.edition;
  const rows: { law: string; code: string; label: string; date?: string; note?: string }[] = [];
  if (s.st) rows.push({ law: "California", code: s.st, label: STATUS[s.st] ?? s.st, date: s.sd });
  for (const c of s.sp ?? []) rows.push({ law: "California", code: `(${c})`, label: STATUS[c] ?? c, note: "Applies in part, or through a wider listing." });
  if (s.fp) rows.push({ law: "California", code: "FP", label: STATUS.FP, note: "Fully Protected statute (Fish and Game Code)." });
  if (s.fed) rows.push({ law: "Federal", code: s.fed, label: STATUS[s.fed] ?? s.fed, date: s.fd, note: s.entity && s.entity !== "Wherever found" ? `Listed entity: ${s.entity}` : undefined });
  for (const c of s.fedp ?? []) rows.push({ law: "Federal", code: `(${c})`, label: STATUS[c] ?? c, note: "Applies in part, or through a wider listing." });
  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-cream/95 px-4 py-2.5 backdrop-blur">
        <BackToMap href={`/?tab=species&species=${s.id}`} />
        {s.rung && <Link href={`/?layers=state,leases,federal,local,${layer}&tab=species&species=${s.id}`} className="rounded-full bg-ink px-3 py-1.5 text-[13px] font-semibold text-paper hover:bg-ink-soft">Show on map</Link>}
        <nav className="ml-auto hidden gap-3 text-[13px] font-medium text-ink-soft sm:flex">
          <a href={ABOUT_URL} className="hover:text-ink">About</a>
          <a href="/disclaimers" className="hover:text-ink">Disclaimers</a>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8 text-[15px] leading-relaxed text-ink-soft">
        <div className="flex flex-wrap items-start gap-5">
          <SpeciesPicture s={s} size={148} />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">{s.k === "a" ? s.g.replace(/s$/, "").replace("Fishe", "Fish") : "Plant"} · listed species</p>
            <h1 className="display text-[34px] leading-tight text-ink">{s.n}</h1>
            <p className="text-[17px] italic text-ink-soft">{s.sci}</p>
            <div className="mt-2"><Chips s={s} /></div>
            {s.photo && <p className="mt-2 text-[11.5px] text-ink-faint">Photo{s.photo.sp ? " (of the species, not this subspecies or population)" : ""}: {s.photo.c.replace(/^\(c\)\s*/, "© ")} · {s.photo.l.toUpperCase()}{s.inat ? <> · <a href={`https://www.inaturalist.org/taxa/${s.inat}`} className="underline underline-offset-2">iNaturalist</a></> : null}</p>}
          </div>
          {s.rung ? <Locator rings={speciesRings(s.k, s.id)} label={`the general area mapped for ${s.n}`} /> : null}
        </div>
        {s.sum && <p className="mt-5">{s.sum} <span className="text-[12.5px] text-ink-faint">({s.wiki ? <a href={s.wiki} className="underline underline-offset-2">Wikipedia</a> : "Wikipedia"}, via iNaturalist)</span></p>}

        <h2 id="status" className="display mt-9 scroll-mt-16 text-[24px] text-ink">Status</h2>
        <table className="mt-2 w-full text-left text-[14px]">
          <thead><tr className="border-b border-line text-[11px] uppercase tracking-wide text-ink-faint"><th className="py-1.5 pr-3 font-semibold">Law</th><th className="py-1.5 pr-3 font-semibold">Status</th><th className="py-1.5 font-semibold">Listed</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.law + r.code} className="border-b border-line/60 align-top">
                <td className="py-1.5 pr-3">{r.law}</td>
                <td className="py-1.5 pr-3"><b className="font-semibold text-ink">{r.code}</b> · {r.label}{r.note ? <span className="block text-[12.5px] text-ink-faint">{r.note}</span> : null}</td>
                <td className="py-1.5 tabular-nums">{day(r.date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {s.notes && <p className="mt-2 text-[13.5px]"><b className="font-semibold text-ink">CDFW&apos;s note:</b> {s.notes}</p>}
        {s.aka?.length ? <p className="mt-1 text-[13.5px]">Also listed as: <i>{s.aka.join(", ")}</i>.</p> : null}
        <p className="mt-2 text-[12.5px] text-ink-faint">From the California Department of Fish and Wildlife&apos;s list{edition ? `, ${edition} edition` : ""}. Dates are the dates the listing took effect.</p>

        <h2 id="areas" className="display mt-9 scroll-mt-16 text-[24px] text-ink">Areas on the map</h2>
        {s.areas?.length ? (
          <>
            <p className="mt-1 text-[14px]">Every area found for it, best first. The map shows the first. They are general areas: they do not show where individual {s.k === "a" ? "animals" : "plants"} are.</p>
            <ol className="mt-3 space-y-3">
              {s.areas.map((a, i) => (
                <li key={a.rung + a.source} className="rounded-xl border border-line bg-paper p-3.5">
                  <p className="text-[14.5px] font-semibold text-ink">{a.label}{i === 0 ? <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold text-ink-soft">shown on the map</span> : null}</p>
                  <p className="mt-0.5 text-[13.5px]">{a.name}</p>
                  <p className="mt-0.5 text-[12.5px] text-ink-faint">
                    About {a.km2.toLocaleString()} km² within California and its waters · {a.source === "cwhr_ranges" ? `revised ${day(a.date)}` : a.source === "curated" ? `drawn ${day(a.date)}` : `as of ${day(a.date)}`}
                    {a.url ? <> · <a href={a.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Source ↗</a></> : null}
                  </p>
                  {a.rung === 3 && <p className="mt-1 text-[12.5px] text-ink-faint">CDFW&apos;s range maps are drawn at about 1:1,000,000 and are generous by design: they err toward including area.</p>}
                  {a.rung === 4 && <p className="mt-1 text-[12.5px] text-ink-faint">The Federal Register rule is the legal boundary.</p>}
                </li>
              ))}
            </ol>
          </>
        ) : <p className="mt-1 text-[14px]">No area is mapped for it yet: no published boundary, range or county list was found that the map could use. It is in the list only.</p>}
        {s.counties?.length ? <p className="mt-3 text-[13.5px]"><b className="font-semibold text-ink">Counties (federal list):</b> {s.counties.join(", ")}.</p> : null}

        <h2 id="links" className="display mt-9 scroll-mt-16 text-[24px] text-ink">More</h2>
        <ul className="mt-2 space-y-1 text-[14px]">
          {usfwsUrl(s) && <li><a href={usfwsUrl(s)!} target="_blank" rel="noopener noreferrer" className="text-water underline underline-offset-2">U.S. Fish and Wildlife Service species page ↗</a></li>}
          <li><a href={cdfwUrl(s)} target="_blank" rel="noopener noreferrer" className="text-water underline underline-offset-2">California Department of Fish and Wildlife: {s.k === "a" ? "threatened and endangered species" : "listed plants"} ↗</a></li>
          {s.inat && <li><a href={`https://www.inaturalist.org/taxa/${s.inat}`} target="_blank" rel="noopener noreferrer" className="text-water underline underline-offset-2">iNaturalist ↗</a></li>}
        </ul>

        <footer className="mt-12 border-t border-line pt-4 text-[12px] text-ink-faint">
          <p>Sources: California Department of Fish and Wildlife (the list{edition ? `, ${edition}` : ""}); U.S. Fish and Wildlife Service and NOAA Fisheries (federal detail, ranges, critical habitat); CDFW CWHR (species ranges). Built {day(meta.generated)}.</p>
          <p className="mt-1">Not a substitute for a site survey or agency consultation. <a href="/disclaimers#species" className="underline underline-offset-2 hover:text-ink">Disclaimers</a></p>
        </footer>
      </main>
    </div>
  );
}
