import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlacePage } from "@/components/place/PlacePage";
import { placeBy, placesOf } from "@/lib/places-server";

export const dynamicParams = false;
export const generateStaticParams = () => placesOf("agency").map((p) => ({ slug: p.slug }));
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = placeBy("agency", (await params).slug);
  return p ? { title: p.name, description: `${p.what}. The leases, public land and listed species inside it, each list with a CSV.` } : {};
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = placeBy("agency", (await params).slug);
  if (!p) notFound();
  return <PlacePage p={p} />;
}
