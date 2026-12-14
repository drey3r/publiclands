"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Map as MLMap, Popup } from "maplibre-gl";
import { keepCardInView } from "@/lib/card-place";

/**
 * The one card of the map: it opens at the place that was clicked, with a small pointer to it, and stays on that
 * place while the map moves (a lease's card is the same kind of popup, drawn by its layer). Species, counties, agency
 * areas and "what is here" all use it, so nothing opens in a corner of the map.
 */
export function MapCard({ map, at, id, label, className = "", attrs, phone = false, children }: { map: MLMap | null; at: [number, number]; id: string; label: string; className?: string; attrs?: Record<string, string | undefined>; /** A phone: the card goes above the tap, or below it, wherever it fits (lib/card-place.ts). */ phone?: boolean; children: React.ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const popup = useRef<Popup | null>(null);
  const where = useRef(at);
  where.current = at;
  useEffect(() => {
    if (!map) return;
    let live = true;
    const el = document.createElement("div");
    import("maplibre-gl").then((gl) => {
      if (!live) return;
      popup.current = new gl.Popup({ closeButton: false, closeOnClick: false, closeOnMove: false, offset: 12, className: "sel-pop card-pop", maxWidth: "none", focusAfterOpen: false }).setLngLat(where.current).setDOMContent(el).addTo(map);
      setHost(el);
    });
    return () => { live = false; popup.current?.remove(); popup.current = null; setHost(null); };
  }, [map]);
  useEffect(() => { popup.current?.setLngLat(at); }, [at[0], at[1], host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!phone || !map || !host || !popup.current) return;
    return keepCardInView(map, popup.current, host).stop;
  }, [phone, map, host]);
  if (!host) return null;
  // The card's own element carries the id and the label (the popup's wrappers are MapLibre's).
  host.id = id;
  host.className = `map-card ${className}`;
  host.setAttribute("role", "region");
  host.setAttribute("aria-label", label);
  host.setAttribute("data-map-cover", "");
  for (const [k, v] of Object.entries(attrs ?? {})) { if (v == null) host.removeAttribute(k); else host.setAttribute(k, v); }
  return createPortal(children, host);
}
