import type { Metadata } from "next";
import Link from "next/link";
import { ABOUT_URL, CSLC_URL, REPO_URL } from "@/lib/config";
import { THEME } from "@/lib/theme.gen";

export const metadata: Metadata = {
  title: "Disclaimers",
  description: "The cautions that apply to this map, in one place: what its boundaries, locations, species areas and dates do and do not mean.",
};

/** The map's cautions, gathered in one place, in plain language. Cards, lists and sheets carry none of them. */
const A = "text-water underline underline-offset-2";
const ITEMS: { id: string; head: string; body: React.ReactNode }[] = [
  {
    id: "side-project",
    head: "A side project, not an agency",
    body: <>{THEME.brand.appName} is independent. It is not affiliated with, endorsed by or speaking for the California State Lands Commission or any other agency.</>,
  },
  {
    id: "not-official",
    head: "Not legal, survey or permitting advice, and not an official record",
    body: <>The map is a reading aid for public records. Boundaries, lease status and jurisdiction shown here are not legal determinations. Nothing here establishes ownership, rights of access or what may be done at a site. For official records, contact the <a href={CSLC_URL} className={A}>California State Lands Commission</a> or the agency that holds the record.</>,
  },
  {
    id: "dates",
    head: "Public records, as published",
    body: <>The data comes from public sources, as of the dates shown, and can be incomplete, out of date or wrong. Every layer names its publisher, edition and the date it was last checked (Layers panel, Sources; and <a href={ABOUT_URL + "#data"} className={A}>About</a>). A source may have changed since. Check the source before relying on anything here. Clouds and sea drift are a picture of the weather, part live and part illustrative, and not for navigation.</>,
  },
  {
    id: "estimates",
    head: "Screen scores are a sorting aid, and estimates are estimates",
    body: <>Any score on a lease is an automated first pass over public records. It is not a finding about a lease, a lessee or a site. Anything labelled Estimate (a lease&apos;s category, its screening score) is this map&apos;s reading of the State&apos;s text, with its reason shown. <a href={ABOUT_URL + "#methodology"} className={A}>How they are made</a>.</>,
  },
  {
    id: "boundaries",
    head: "Agency boundaries are published approximations, not legal determinations",
    body: <>The lists headed &ldquo;Oversight&rdquo; name the agencies whose published boundaries contain or touch a place. They say an agency may have a role there. They do not say that a permit is needed, or that no other agency is involved. A place near a line is listed as at its edge. The State Lands Commission&apos;s own layers (granted lands, school lands, state waters, water lines) are not legal boundary determinations either, and the Commission notes that some are incomplete.</>,
  },
  {
    id: "coastal-zone",
    head: "The coastal zone is not the same as where a coastal permit is required",
    body: <>The coastal zone line is the Coastal Commission&apos;s published boundary. Whether a coastal development permit is needed, and from whom (the Commission or a city or county with a certified local coastal program), depends on the project and the place.</>,
  },
  {
    id: "lease-locations",
    head: "Lease locations are approximate, and those of ended leases more so",
    body: <>Each lease is one point from the State&apos;s layer, not a surveyed footprint. Locations of ended leases, oil and gas lease footprints and marine oil terminals are approximate. The map makes no claim about who owns the land under a well or a terminal.</>,
  },
  {
    id: "critical-habitat",
    head: "Critical habitat is defined by its Federal Register rule, not this map",
    body: <>Critical habitat shown is from U.S. Fish and Wildlife Service and NOAA Fisheries data. The Federal Register rule is the legal boundary; the agencies&apos; map data does not always show every exclusion.</>,
  },
  {
    id: "species",
    head: "Species areas are general",
    body: <>Mapped habitat and ranges are general. They do not show where individual animals or plants are. Each area says how it was drawn (a listed population&apos;s boundary, an agency range, a species range, critical habitat only, counties); a species range from the Department of Fish and Wildlife is generous by design and, for a listed subspecies or population, wider than what is listed. The moving animals on the map are decoration placed at random inside those areas. They are never placed from sightings, surveys or any location data.</>,
  },
  {
    id: "survey",
    head: "Nothing here replaces a site survey or agency consultation",
    body: <>That a species or an agency is not listed for a place does not mean it is absent. Not a substitute for a site survey or agency consultation.</>,
  },
  {
    id: "access",
    head: "Being on the map is not permission to go there",
    body: <>Respect closures, private property and posted rules.</>,
  },
  {
    id: "as-is",
    head: "Provided as is",
    body: <>The site and the code are offered without warranty. See the <a href={REPO_URL + "/blob/main/LICENSE"} className={A}>licence in the repository</a>.</>,
  },
  {
    id: "credit",
    head: "Map data credit",
    body: <>Background map © OpenMapTiles © <a href="https://www.openstreetmap.org/copyright" className={A}>OpenStreetMap contributors</a>, served by OpenFreeMap. Terrain: AWS Terrain Tiles. Each other dataset is credited with its layer.</>,
  },
  {
    id: "corrections",
    head: "Tell us what's wrong",
    body: <>If something is inaccurate, write to <a href="mailto:evan@tahoelead.com" className={A}>evan@tahoelead.com</a> and it will be looked at.</>,
  },
];

export default function DisclaimersPage() {
  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-cream/95 px-4 py-2.5 backdrop-blur">
        <Link href="/" className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:border-ink-soft">← Back to map</Link>
        <nav className="flex gap-3 text-[13px] font-medium text-ink-soft">
          <a href={ABOUT_URL} className="hover:text-ink">About</a>
          <a href={REPO_URL} className="hover:text-ink">Source</a>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8 text-[15px] leading-relaxed text-ink-soft">
        <h1 className="display text-[36px] text-ink">Disclaimers</h1>
        <p className="mt-3">What this map does and does not tell you, in one place. It is an open source side project.</p>
        <ol className="mt-6 space-y-6">
          {ITEMS.map((it) => (
            <li key={it.id} id={it.id} className="scroll-mt-16">
              <h2 className="display text-[20px] leading-snug text-ink">{it.head}</h2>
              <p className="mt-1.5">{it.body}</p>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
