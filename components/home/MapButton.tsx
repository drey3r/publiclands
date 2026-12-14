"use client";
import { mapHref } from "./PlaceHome";

/** "Map": opens the map with this item selected and outlined as if it had been tapped; the map offers the way back here. */
export function MapButton({ kind, id, label = "Map", className }: { kind: string; id: string; label?: string; className?: string }) {
  return <a href={mapHref(kind, id, "")} data-map className={className ?? "rounded-full bg-primary px-3.5 py-1.5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"}>{label}</a>;
}
