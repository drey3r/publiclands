import type { Metadata } from "next";
import { placeHomePage } from "@/components/home/placeHomePage";
import { agencyHomes, homeByPath } from "@/lib/homes";

export const dynamicParams = false;
export const generateStaticParams = () => agencyHomes().map((h) => ({ collection: h.path.split("/").pop()! }));
export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }): Promise<Metadata> {
  const h = homeByPath(`/agencies/${(await params).collection}`);
  return h ? { title: h.title, description: h.blurb } : {};
}
export default async function Page({ params }: { params: Promise<{ collection: string }> }) { return placeHomePage(`/agencies/${(await params).collection}`); }
