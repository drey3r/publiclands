import { notFound } from "next/navigation";
import { EXTRA_HOMES } from "@/lib/explore-extra";
import { homeByPath, placesOfLayer } from "@/lib/homes";
import { placeRings } from "@/lib/places-server";
import { AllLocator } from "./AllLocator";
import { HomeShell } from "./HomeShell";
import { PlaceHome, type HomeItem } from "./PlaceHome";

const day = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : d ?? "");

/** The home page of one collection of places (counties, or one kind of agency area), from its layer's `home` block. */
export function placeHomePage(path: string) {
  const h = homeByPath(path);
  if (!h?.layer) notFound();
  const places = placesOfLayer(h.layer);
  const extraLabels = Object.fromEntries(Object.entries(places[0]?.extra ?? {}).map(([k, v]) => [k, v.title.replace(/ inside$/, "")]));
  const items: HomeItem[] = places.map((p) => ({ slug: p.slug, kind: p.kind, href: `${p.path}/${p.slug}`, name: p.name, short: p.short, what: p.what, km2: p.layer === "agency-usace" ? null : p.km2, url: p.url, leases: p.leases.length, units: p.units.length, species: p.species.length, extra: Object.fromEntries(Object.entries(p.extra ?? {}).map(([k, v]) => [k, v.rows.length])) }));
  void EXTRA_HOMES;
  return (
    <HomeShell title={h.title} blurb={h.blurb} source={`Boundaries: ${h.publisher ?? "the publishing agency"}${h.edition ? `, edition ${day(h.edition)}` : ""}${h.lastChecked ? `, checked ${day(h.lastChecked)}` : ""}. Published approximations, not legal determinations. Counts are worked out when the site is built.`}>
      <div className="mt-5 flex flex-wrap items-start gap-6">
        <AllLocator items={places.map((p) => ({ slug: p.slug, name: p.name, rings: placeRings(p) }))} label={`Every one of the ${h.title.toLowerCase()} on a drawing of California; each links to its card`} />
        <p className="min-w-0 flex-1 basis-64 text-[13.5px] text-ink-faint">Tap an outline to go to its card. <b className="font-semibold text-ink-soft">Map</b> opens the map with that {places[0]?.kind === "county" ? "county" : "area"} outlined; <b className="font-semibold text-ink-soft">Open page</b> lists what is inside it, with a CSV of each list.</p>
      </div>
      <PlaceHome items={items} facts={h.facts} one={items.length === 1 ? h.unit : h.unit} title={h.title} csvName={h.path.split("/").pop() ?? "collection"} extraLabels={extraLabels} />
    </HomeShell>
  );
}
