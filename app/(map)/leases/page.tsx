import type { Metadata } from "next";
import { HomeShell } from "@/components/home/HomeShell";
import { LeasesHome } from "@/components/home/LeasesHome";

export const metadata: Metadata = { title: "State leases", description: "Every lease site the California State Lands Commission publishes: search, open any lease's file, see it on the map, or download the list." };

/** The leases collection: every lease site as a card, with search, a CSV and Map buttons. */
export default function LeasesPage() {
  return (
    <HomeShell title="State leases" blurb="Leases the State Lands Commission has issued on state-owned land and water. Open any lease's file, press Map to see it on the map, or download the whole list." source="California State Lands Commission public lease layer. What it is, the decade and the county are this map's reading of the record.">
      <LeasesHome />
    </HomeShell>
  );
}
