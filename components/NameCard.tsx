"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { NameHit } from "@/layers/types";
import { loadPlaces, placeByName, placeForName, type PlaceLite } from "@/lib/places";
import { PlusRow } from "./PlusRow";

const LANDMARK: Record<string, string> = { peak: "Peak", pass: "Pass", lake: "Lake or bay", river: "River", range: "Mountain range", town: "City or town" };
const COUNT_LABEL: Record<string, [string, string]> = { leases: ["lease", "leases"], units: ["land unit", "land units"], species: ["listed species", "listed species"] };
const ANCHOR: Record<string, string> = { leases: "leases", units: "land", species: "species" };

/**
 * The card a tapped name opens. A county or an agency area: what it is, a fact or two, what is inside (each count a
 * link to that list on its page), its role and website behind a +, Open file and Fly in. A landmark of the
 * background map: its name and kind (and height, for a peak), then Oversight and Species for that point (`children`).
 */
export function NameCard({ hit, byName, onClose, onFly, onPlace, tall, children }: { /** Tells the page which place the card is showing (null: a landmark, or none). */ onPlace?: (p: PlaceLite | null) => void; hit: NameHit; /** The name is an agency's own, from an Oversight list (not a label on the map). */ byName?: boolean; onClose: () => void; onFly: (bbox: [number, number, number, number]) => void; tall?: boolean; children?: React.ReactNode }) {
  const [place, setPlace] = useState<PlaceLite | null | undefined>(hit.layer ? undefined : null);
  useEffect(() => {
    if (!hit.layer) return void setPlace(null);
    let live = true;
    loadPlaces().then((ps) => { if (live) setPlace((byName ? placeByName(ps, hit.layer!, hit.text) : null) ?? placeForName(ps, hit.layer!, hit.text)); });
    return () => { live = false; };
  }, [hit.layer, hit.text, byName]);
  useEffect(() => { if (place !== undefined) onPlace?.(place ?? null); }, [place, onPlace]);
  const close = <button type="button" onClick={onClose} className={`-mr-1.5 flex shrink-0 items-center justify-center rounded-full text-ink-faint hover:bg-sand hover:text-ink ${tall ? "h-11 w-11 text-[17px]" : "h-7 w-7 text-[13px]"}`} aria-label="Close">✕</button>;
  if (place === undefined) return <div className="flex items-center justify-between gap-2" data-name-card="loading"><p className="text-[13px] text-ink-soft">{hit.text}…</p>{close}</div>;
  if (!place) {
    const what = hit.landmark ? `${LANDMARK[hit.landmark] ?? "Place"}${hit.ele ? `, ${Math.round(hit.ele).toLocaleString()} m (${Math.round(hit.ele * 3.28084).toLocaleString()} ft)` : ""}` : "Place";
    return (
      <div data-name-card="landmark">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className={`font-semibold leading-snug text-ink ${tall ? "text-[16px]" : "text-[14.5px]"}`}>{hit.text}</h2>
            <p className="text-[12px] text-ink-soft" data-what>{what}</p>
          </div>
          {close}
        </div>
        {children && <div className="mt-1 border-t border-line/60">{children}</div>}
      </div>
    );
  }
  const counts = Object.entries(place.counts).filter(([, n]) => n > 0);
  return (
    <div data-name-card={place.kind} data-place={place.href}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className={`font-semibold leading-snug text-ink ${tall ? "text-[16px]" : "text-[14.5px]"}`}>{place.name}</h2>
          <p className="text-[12px] text-ink-soft" data-what>{place.what}{place.km2 && place.layer !== "agency-usace" ? ` · about ${place.km2.toLocaleString()} km²` : ""}</p>
        </div>
        {close}
      </div>
      {counts.length > 0 && (
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft" data-inside>
          <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Inside</span>
          {counts.map(([k, n], i) => (
            <span key={k}>{i > 0 && " · "}<Link href={`${place.href}#${ANCHOR[k] ?? k}`} prefetch={false} data-count={k} className="whitespace-nowrap font-medium text-water underline underline-offset-2">{n.toLocaleString()} {(COUNT_LABEL[k] ?? [place.extraTitles?.[k]?.toLowerCase() ?? k, place.extraTitles?.[k]?.toLowerCase() ?? k])[n === 1 ? 0 : 1]}</Link></span>
          ))}
        </p>
      )}
      {(place.role || place.url) && <div className="mt-1 border-t border-line/60"><PlusRow name={place.kind === "county" ? "As a permitting body" : "What it does"} text={place.role ?? undefined} href={place.url} tall={tall} /></div>}
      <p className="mt-1.5 flex gap-2">
        <Link href={place.href} prefetch={false} className={`flex flex-1 items-center justify-center rounded-full bg-primary font-semibold text-on-primary ${tall ? "min-h-11 text-[14px]" : "min-h-8 text-[12.5px]"}`}>Open file</Link>
        {place.home && <Link href={place.home.path} prefetch={false} data-all className={`flex flex-1 items-center justify-center rounded-full border border-line bg-paper font-medium text-ink ${tall ? "min-h-11 text-[14px]" : "min-h-8 text-[12.5px]"}`}>All {place.home.title.toLowerCase().replace("regional water boards", "water boards").replace("army corps districts", "districts").replace("marine sanctuaries", "sanctuaries")}</Link>}
        {place.bbox && <button type="button" onClick={() => onFly(place.bbox!)} className={`flex flex-1 items-center justify-center rounded-full border border-line bg-paper font-medium text-ink ${tall ? "min-h-11 text-[14px]" : "min-h-8 text-[12.5px]"}`}>Fly in</button>}
      </p>
    </div>
  );
}
