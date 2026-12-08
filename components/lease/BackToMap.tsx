"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cameFromMap } from "@/lib/mapReturn";

/** "Back to map": back in history (same view, layers and selection) when this page was opened from the map; else the link. */
export function BackToMap({ href }: { href: string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (!cameFromMap()) return;
        e.preventDefault();
        router.back();
      }}
      className="inline-flex min-h-11 items-center rounded-full border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:border-ink-soft sm:min-h-0 sm:py-1.5"
    >
      ← <span className="sm:hidden">Map</span><span className="hidden sm:inline">Back to map</span>
    </Link>
  );
}
