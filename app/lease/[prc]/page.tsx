import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileShell } from "@/components/lease/FileShell";
import { baseFile } from "@/components/lease/base";
import { extendFile, extraMetadata } from "@/lib/lease-extras";
import { loadRecords } from "@/lib/records";
import { loadReview } from "@/lib/review";
import { getLease, loadFull, nearby } from "@/lib/server";

type Params = { params: Promise<{ prc: string }> };

// Pre-render the stories and candidates for review; everything else renders on first request.
export function generateStaticParams() {
  const { data } = loadFull();
  const keep = new Set(["1579", "944", ...data.meta.candidates.map((t) => t.prc)]);
  return data.leases.filter((l) => keep.has(l.prc)).map((l) => ({ prc: l.prc }));
}
export const dynamicParams = true;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { prc } = await params;
  const { lease: l } = getLease(decodeURIComponent(prc));
  const x = l ? null : extraMetadata(decodeURIComponent(prc));
  if (!l && !x) return { title: "Lease not found" };
  const title = l ? `PRC ${l.prc} · ${l.name}` : x!.title;
  const description = l
    ? `${l.facts.leaseOrPermit ?? "Lease"} for ${l.facts.improvements ?? "unspecified improvements"} at ${l.facts.location ?? l.name}. From the California State Lands Commission public lease layer.`
    : x!.description;
  return { title, description, openGraph: { title, description, type: "article" }, twitter: { card: "summary_large_image", title, description } };
}

/** A lease as a file: a cover, a timeline, and sections that open (components/lease). */
export default async function LeasePage({ params }: Params) {
  const prc = decodeURIComponent((await params).prc);
  const { meta, lease } = getLease(prc);
  const base = lease ? baseFile(lease, meta, { review: loadReview(prc), records: loadRecords(prc), near: nearby(lease) }) : null;
  const file = extendFile(prc, base, { lease, meta });
  if (!file) notFound();
  return <FileShell file={file} />;
}
