import type { Metadata } from "next";
import { HomeShell } from "@/components/home/HomeShell";
import { SpeciesHome } from "@/components/home/SpeciesHome";
import { roster } from "@/lib/species-roster";
import { speciesData } from "@/lib/species-server";
import { notFound } from "next/navigation";
import { LAYERS } from "@/layers/registry";

export const metadata: Metadata = { title: "Nature", description: "Every animal and plant on California's endangered species lists, each with its own moving drawing, its status, a page and a Map button." };

export default function SpeciesHomePage() {
  // A site built without the Nature module (site.config.json) has no Nature browser.
  if (!LAYERS.some((l) => l.kind === "species")) notFound();
  const { meta } = speciesData();
  const ed = meta.editions?.cdfw_animals?.edition;
  const joins = roster();
  const withArea = joins.filter((j) => j.area).length;
  return (
    <HomeShell title="Nature" blurb="Every animal and plant on California's endangered species lists, each with its own drawing. The halo is the risk: red for endangered, amber for threatened, pale yellow for rare, candidate or proposed. Tap a drawing for its page; Map shows the general area mapped for it." source={`List: California Department of Fish and Wildlife${ed ? `, ${ed} editions` : ""}. ${withArea} of ${joins.length} have a published area in our data; the rest say so. Drawings are original, one per species; areas are general and never show where individual animals or plants are.`}>
      <SpeciesHome joins={joins} />
    </HomeShell>
  );
}
