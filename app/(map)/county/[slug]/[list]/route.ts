import { placeBy, placeLists, placesOf, toCsv } from "@/lib/places-server";

// A place's lists as CSV: exactly the rows its page counts. Written when the site is built.
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return placesOf("county").flatMap((p) => placeLists(p).filter((l) => l.rows.length).map((l) => ({ slug: p.slug, list: `${l.key}.csv` })));
}
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; list: string }> }) {
  const { slug, list } = await params;
  const p = placeBy("county", slug);
  const l = p && placeLists(p, process.env.NEXT_PUBLIC_MAP_URL ?? "https://publiclands-map.vercel.app").find((x) => `${x.key}.csv` === list);
  if (!p || !l) return new Response("Not found", { status: 404 });
  return new Response(toCsv(l.columns, l.rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${p.slug}-${l.key}.csv"` } });
}
