import Link from "next/link";
import { BackToMap } from "@/components/lease/BackToMap";
import { ShareButton } from "@/components/ShareButton";
import { ABOUT_URL } from "@/lib/config";
import { californiaRings, placeLists, placeRings, type Place } from "@/lib/places-server";

const SHOWN = 60;
const day = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : d ?? "");

/** California with the place's outline: a drawing, not a map (no tiles, no script). */
export function Locator({ rings, label }: { rings: number[][][]; label: string }) {
  const W = 220, H = 250, x0 = -124.6, x1 = -113.9, y0 = 32.3, y1 = 42.2, k = Math.cos((37.2 * Math.PI) / 180);
  const sx = W / ((x1 - x0) * k), sy = H / (y1 - y0), s = Math.min(sx, sy);
  const d = (rs: number[][][], step = 1) => rs.map((r) => "M" + r.filter((_, i) => i % step === 0 || i === r.length - 1).map(([x, y]) => `${((x - x0) * k * s).toFixed(1)} ${((y1 - y) * s).toFixed(1)}`).join("L") + "Z").join("");
  const big = rings.reduce((n, r) => n + r.length, 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Where ${label} is in California`} className="shrink-0 overflow-hidden rounded-2xl border border-line bg-[#dfe9ea]">
      <path d={d(californiaRings())} fill="#f3efe4" stroke="#8a8474" strokeWidth="0.8" />
      <path d={d(rings, Math.max(1, Math.floor(big / 1500)))} fill="#2f5d8a" fillOpacity="0.28" stroke="#2f5d8a" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

/** One template for a county or an agency area: summary first, then each list with its count and a CSV of exactly those rows. */
export function PlacePage({ p }: { p: Place }) {
  const lists = placeLists(p);
  const href = `${p.path}/${p.slug}`;
  const mapHref = `/?layers=state,leases,federal,local,${layerName(p.layer)}${p.bbox ? `&fit=${p.bbox.join(",")}` : ""}`;
  const inCalifornia = p.layer !== "agency-usace";
  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-cream/95 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-4">
        <BackToMap href={mapHref} />
        <Link href={mapHref} className="rounded-full bg-ink px-3 py-1.5 text-[13px] font-semibold text-paper hover:bg-ink-soft">Show on map</Link>
        <nav className="hidden gap-3 text-[13px] font-medium text-ink-soft sm:flex">
          <a href={ABOUT_URL} className="hover:text-ink">About</a>
          <a href="/disclaimers" className="hover:text-ink">Disclaimers</a>
        </nav>
        <span className="ml-auto"><ShareButton path={href} title={p.name} /></span>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-16 pt-8 text-[15px] leading-relaxed text-ink-soft">
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-1 basis-80">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">{p.what}</p>
            <h1 className="display text-[34px] leading-tight text-ink">{p.name}</h1>
            <p className="mt-3" id="summary">
              {p.kind === "county" ? `${p.name} is one of California's 58 counties` : `${p.name}: ${p.what.charAt(0).toLowerCase()}${p.what.slice(1)}`}
              {p.km2 && inCalifornia ? `, about ${p.km2.toLocaleString()} km² as drawn here` : ""}.
              {!inCalifornia && " The district reaches beyond California; the lists below are for the part on this map."}
              {p.role ? ` ${p.kind === "county" ? "As a permitting body: " : ""}${p.role}` : ""}
            </p>
            <p className="mt-2 text-[13px] text-ink-faint">
              {p.boundary ? `Boundary: ${p.boundary}. ` : ""}{p.source?.edition ? `Edition ${day(p.source.edition)}` : "No edition date published"}{p.source?.lastChecked ? `, checked ${day(p.source.lastChecked)}` : ""}. A published approximation, not a legal determination.
            </p>
            <p className="mt-3 flex flex-wrap gap-2">
              {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:border-ink-soft">{p.kind === "county" ? "County website" : "Agency website"} ↗</a>}
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[14px]" aria-label="Inside">
              {lists.filter((l) => l.rows.length).map((l) => <li key={l.key}><a href={`#${l.key}`} className="text-water underline underline-offset-2"><b className="font-semibold tabular-nums">{l.rows.length.toLocaleString()}</b> {l.title.toLowerCase()}</a></li>)}
            </ul>
          </div>
          <Locator rings={placeRings(p)} label={p.name} />
        </div>

        {lists.map((l) => (
          <details key={l.key} id={l.key} className="group mt-6 scroll-mt-16 rounded-2xl border border-line bg-paper" open={l.rows.length > 0 && l.rows.length <= 12}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <h2 className="display text-[20px] text-ink">{l.title} <span className="ml-1 rounded-full bg-sand px-2 py-0.5 align-middle font-sans text-[12px] font-semibold tabular-nums text-ink-soft" data-count>{l.rows.length.toLocaleString()}</span></h2>
              <span className="flex items-center gap-3">
                {l.rows.length > 0 && <a href={`${href}/${l.key}.csv`} download className="rounded-full border border-line bg-cream px-3 py-1 text-[12.5px] font-semibold text-ink hover:border-ink-soft">Download CSV</a>}
                <span aria-hidden className="text-[18px] leading-none text-ink-soft group-open:rotate-45">+</span>
              </span>
            </summary>
            <div className="border-t border-line/70 px-4 pb-4 pt-2">
              {l.note && <p className="mb-2 text-[12.5px] text-ink-faint">{l.note}</p>}
              {l.rows.length === 0 ? <p className="text-[13.5px]">None.</p> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead><tr className="border-b border-line text-[11px] uppercase tracking-wide text-ink-faint">{l.columns.filter((c) => c !== "Page").map((c) => <th key={c} className="py-1.5 pr-3 font-semibold">{c}</th>)}</tr></thead>
                    <tbody>
                      {l.rows.slice(0, SHOWN).map((r, i) => (
                        <tr key={i} className="border-b border-line/50 align-top">
                          {r.slice(0, l.columns.filter((c) => c !== "Page").length).map((v, j) => <td key={j} className="py-1 pr-3">{j === (l.key === "leases" || l.key === "land" ? 1 : 0) && l.links[i] ? <a href={l.links[i]!} className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">{v}</a> : v}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {l.rows.length > SHOWN && <p className="mt-2 text-[12.5px] text-ink-faint">The first {SHOWN} of {l.rows.length.toLocaleString()}. The CSV has them all.</p>}
            </div>
          </details>
        ))}

        <footer className="mt-12 border-t border-line pt-4 text-[12px] text-ink-faint">
          <p>Sources: {p.source?.publisher ?? "the layer's publisher"} (the boundary); California State Lands Commission (leases); California Protected Areas Database (land units); California Department of Fish and Wildlife, U.S. Fish and Wildlife Service and NOAA Fisheries (species). Each with its edition and date in the map&apos;s Layers panel, Sources.</p>
          <p className="mt-1">Lists are worked out when the site is built, from published boundaries and general areas. <a href="/disclaimers" className="underline underline-offset-2 hover:text-ink">Disclaimers</a></p>
        </footer>
      </main>
    </div>
  );
}

/** A layer's name in the map's address. */
function layerName(layer: string) {
  return ({ "agency-counties": "countygov", "agency-waterboards": "waterboards", "agency-coastal": "coastalzone", "agency-trpa": "trpa", "agency-usace": "usace", "agency-sanctuaries": "sanctuaries" } as Record<string, string>)[layer] ?? layer;
}
