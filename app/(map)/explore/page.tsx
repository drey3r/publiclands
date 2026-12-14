import type { Metadata } from "next";
import Link from "next/link";
import { HomeShell } from "@/components/home/HomeShell";
import { EXTRA_HOMES } from "@/lib/explore-extra";
import { homes } from "@/lib/homes";

export const metadata: Metadata = { title: "Explore", description: "A front door for every collection on the map: species, counties, agency areas and leases." };

/** The hub: one tile per collection that has a home page, with its count. From the registries, not a hand-written list. */
export default function ExplorePage() {
  const all = [...EXTRA_HOMES, ...homes()];
  return (
    <HomeShell title="Explore" blurb="Everything on the map with a name has a front door. Pick a collection to see all of it, open any item's page, or press Map to see it outlined on the map." hub={false}>
      <ul className="mt-6 grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3" id="explore-tiles">
        {all.map((h) => (
          <li key={h.key}>
            <Link href={h.path} data-tile={h.key} className="card flex h-full min-h-32 flex-col p-4 hover:border-ink-soft">
              <span className="flex items-baseline justify-between gap-3">
                <span className="display text-[21px] leading-snug text-ink">{h.title}</span>
                <span className="rounded-full bg-sand px-2.5 py-0.5 text-[13px] font-semibold tabular-nums text-ink" data-count>{h.count.toLocaleString()}</span>
              </span>
              <span className="mt-1.5 text-[13.5px] leading-snug text-ink-soft">{h.blurb}</span>
              <span className="mt-auto pt-2 text-[12px] text-ink-faint">{h.count.toLocaleString()} {h.unit}{h.publisher ? ` · ${h.publisher}` : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
    </HomeShell>
  );
}
