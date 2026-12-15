import { FileHeader } from "@/components/sheet/FileHeader";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chips } from "@/components/SpeciesPanel";
import { ABOUT_URL } from "@/lib/config";
import { generalAreaNote, STATUS, cdfwUrl, chips, usfwsUrl } from "@/lib/species";
import { speciesData } from "@/lib/species-server";
import { speciesRings } from "@/lib/places-server";
import { Locator } from "@/components/place/PlacePage";
import { BackToMap } from "@/components/lease/BackToMap";
import { BigDrawing } from "@/components/home/SpeciesHome";
import { MapButton } from "@/components/home/MapButton";
import { roster, rosterOnly } from "@/lib/species-roster";
import { LAYERS } from "@/layers/registry";

/** A site built without the Nature module (site.config.json) has no species pages. */
const NATURE = LAYERS.some((l) => l.kind === "species");

export const dynamicParams = false;
export function generateStaticParams() {
  // Every species of the map's list, and the roster's entries it does not show (delisted only): those get the simple page.
  if (!NATURE) return [];
  return [...speciesData().list.map((s) => ({ id: s.id })), ...roster().filter((r) => !r.inData).map((r) => ({ id: r.id }))];
}
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id0 = (await params).id;
  const s = speciesData().by.get(id0);
  const ro = s ? null : rosterOnly(id0);
  if (ro) return { title: `${ro.common} (${ro.sci})`, description: "On California's list with no current status. No published area in our data yet." };
  return s ? { title: `${s.n} (${s.sci})`, description: `${chips(s).map((c) => c.label).join("; ")}. Status, dates and the areas mapped for it, each with its source.` } : {};
}

const day = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : d ?? "");

/** A species: its statuses with dates, every area found for it with how it was drawn, links out, and credits. */
export default async function SpeciesPage({ params }: { params: Promise<{ id: string }> }) {
  if (!NATURE) notFound();
  const { by, meta } = speciesData();
  const id = (await params).id;
  const s = by.get(id);
  if (!s) {
    // On the roster (CDFW's list) but with no current status: name, drawing and status only.
    const ro = rosterOnly(id);
    if (!ro) notFound();
    return (
      <div>
        <FileHeader tab="Species" title={ro.common} kind="species" id={ro.id} path={`/species/${ro.id}`} fly={false} />
        <main className="mx-auto max-w-3xl px-4 pb-16 pt-5 text-[15px] leading-relaxed text-ink-soft sm:px-6 sm:pt-7">
          <BigDrawing sid={ro.sid} kind={ro.kind} tier={4} className="h-44 w-full sm:max-w-[560px]" />
          <p className="label-caps mt-5">{ro.category}</p>
          <h1 className="display mt-1 text-[30px] leading-tight text-ink sm:text-[36px]">{ro.common}</h1>
          <p className="text-[17px] italic text-ink-soft">{ro.sci}</p>
          <p className="mt-3">On the California Department of Fish and Wildlife&apos;s list with no current listing: {ro.status || "delisted"}. It is kept here for the record.</p>
          <p className="mt-3 rounded-xl border border-line bg-paper p-3 text-[14px]" data-noarea>No published area in our data yet.</p>
        </main>
      </div>
    );
  }
  const rj = roster().find((r) => r.id === s.id);
    const edition = meta.editions[s.k === "a" ? "cdfw_animals" : "cdfw_plants"]?.edition;
  const rows: { law: string; code: string; label: string; date?: string; note?: string }[] = [];
  if (s.st) rows.push({ law: "California", code: s.st, label: STATUS[s.st] ?? s.st, date: s.sd });
  for (const c of s.sp ?? []) rows.push({ law: "California", code: `(${c})`, label: STATUS[c] ?? c, note: "Applies in part, or through a wider listing." });
  if (s.fp) rows.push({ law: "California", code: "FP", label: STATUS.FP, note: "Fully Protected statute (Fish and Game Code)." });
  if (s.fed) rows.push({ law: "Federal", code: s.fed, label: STATUS[s.fed] ?? s.fed, date: s.fd, note: s.entity && s.entity !== "Wherever found" ? `Listed entity: ${s.entity}` : undefined });
  for (const c of s.fedp ?? []) rows.push({ law: "Federal", code: `(${c})`, label: STATUS[c] ?? c, note: "Applies in part, or through a wider listing." });
  return (
    <div>
      <FileHeader tab={s.k === "a" ? "Animal" : "Plant"} title={s.n} kind="species" id={s.id} path={`/species/${s.id}`} fly={!!s.rung}>
        <Link href="/species" className="hidden min-h-9 items-center rounded-full px-2 text-[12.5px] font-semibold text-ink-soft hover:text-ink sm:inline-flex">All species</Link>
      </FileHeader>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-5 text-[15px] leading-relaxed text-ink-soft sm:px-6 sm:pt-7">
        {/* The drawing and the photo, side by side at one size, across the width (a drawing alone takes it all). */}
        {(rj || s.photo) && (
          <div id="species-pictures" className={`grid gap-3 ${rj && s.photo ? "grid-cols-2" : "grid-cols-1"} sm:max-w-[560px]`}>
            {rj && <BigDrawing sid={rj.sid} kind={rj.kind} tier={rj.tier} className={s.photo ? "aspect-[4/3] w-full" : "h-44 w-full"} />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.photo && <img src={s.photo.u} alt={`Photograph of ${s.n}`} loading="lazy" decoding="async" className={`w-full rounded-2xl border border-line bg-sand object-cover ${rj ? "aspect-[4/3]" : "aspect-[16/9]"}`} />}
          </div>
        )}
        {s.photo && <p className="mt-1.5 text-[11.5px] text-ink-faint">Photo{s.photo.sp ? " (of the species, not this subspecies or population)" : ""}: {s.photo.c.replace(/^\(c\)\s*/, "© ")} · {s.photo.l.toUpperCase()}{s.inat ? <> · <a href={`https://www.inaturalist.org/taxa/${s.inat}`} className="underline underline-offset-2">iNaturalist</a></> : null}</p>}
        <div className="mt-5">
          <p className="label-caps">{s.k === "a" ? s.g.replace(/s$/, "").replace("Fishe", "Fish") : "Plant"} · listed species</p>
          <h1 className="display mt-1 text-[30px] leading-tight text-ink sm:text-[36px]">{s.n}</h1>
          <p className="text-[16.5px] italic text-ink-soft">{s.sci}</p>
          <div className="mt-2.5" id="species-status"><Chips s={s} words /></div>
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
        {s.rung ? <div className="mt-2 flex justify-center sm:float-right sm:mb-3 sm:ml-5 sm:mt-1"><Locator rings={speciesRings(s.k, s.id)} label={`the general area mapped for ${s.n}`} /></div> : null}
        {s.areas?.length ? (
          <>
            {generalAreaNote(s) && <p className="mt-1 rounded-xl border border-line bg-paper p-3 text-[14px]" data-general-area>{generalAreaNote(s)}</p>}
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
        ) : <p className="mt-1 rounded-xl border border-line bg-paper p-3 text-[14px]" data-noarea>No published area in our data yet. No published boundary, range or county list was found that the map could use, and none is guessed.</p>}
        {s.counties?.length ? <p className="mt-3 text-[13.5px]"><b className="font-semibold text-ink">Counties (federal list):</b> {s.counties.join(", ")}.</p> : null}

        <h2 id="links" className="display mt-9 clear-both scroll-mt-16 text-[24px] text-ink">More</h2>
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
