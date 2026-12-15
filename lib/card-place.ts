import type { Map as MLMap, Popup } from "maplibre-gl";

// Where a card on the map sits on a phone: above the tap, or below it when there is no room above; never under the
// finger, never off the screen, never under the bottom sheet. (A wide screen leaves the placing to MapLibre.)

/** Phones: what covers the map, in px from its top (the Layers button, the chips) and its bottom (the sheet). */
const cover = { top: 60, bottom: 80 };
const live = new Set<() => void>();
export function setCardCover(c: Partial<typeof cover>) {
  if ((c.top ?? cover.top) === cover.top && (c.bottom ?? cover.bottom) === cover.bottom) return;
  Object.assign(cover, c);
  for (const f of live) f();
}

/**
 * Above the point if the card fits there, else below, else the roomier side with the card's height held to it.
 * `dx` slides the card sideways (its pointer stays on the point) so both edges are on the screen.
 */
export function cardPlace(p: { x: number; y: number }, card: { w: number; h: number }, map: { W: number; H: number }, cov = cover, gap = 26, edge = 8) {
  const above = p.y - gap - cov.top;
  const below = map.H - cov.bottom - p.y - gap;
  const h = Math.min(card.h, Math.floor((map.H - cov.bottom) * 0.5));
  const anchor: "bottom" | "top" = h <= above ? "bottom" : h <= below ? "top" : above >= below ? "bottom" : "top";
  const left = p.x - card.w / 2;
  const dx = left < edge ? edge - left : left + card.w > map.W - edge ? map.W - edge - left - card.w : 0;
  // Compact: never taller than about half the map that shows (above the sheet).
  const half = Math.floor((map.H - cov.bottom) * 0.5);
  return { anchor, maxH: Math.max(96, Math.min(half, Math.floor(anchor === "bottom" ? above : below))), dx: Math.round(dx) };
}

/** Keep a popup placed as above while the map moves, the sheet moves or the card's content changes size. */
export function keepCardInView(map: MLMap, popup: Popup, watch?: HTMLElement): { fix: () => void; stop: () => void } {
  const fix = () => {
    const at = popup.getLngLat();
    const content = popup.getElement()?.querySelector<HTMLElement>(".maplibregl-popup-content");
    if (!at || !content) return;
    const box = map.getContainer();
    const r = cardPlace(map.project(at), { w: content.offsetWidth, h: content.scrollHeight + 2 }, { W: box.clientWidth, H: box.clientHeight });
    content.style.maxHeight = `${r.maxH}px`;
    content.style.overflowY = "auto";
    content.style.transform = r.dx ? `translateX(${r.dx}px)` : "";
    if (popup.options.anchor !== r.anchor) { popup.options.anchor = r.anchor; popup.setLngLat(at); }
  };
  const ro = watch && typeof ResizeObserver !== "undefined" ? new ResizeObserver(fix) : null;
  if (watch) ro?.observe(watch);
  map.on("move", fix);
  live.add(fix);
  fix();
  return {
    fix,
    stop: () => {
      map.off("move", fix);
      live.delete(fix);
      ro?.disconnect();
      popup.options.anchor = undefined;
      const content = popup.getElement()?.querySelector<HTMLElement>(".maplibregl-popup-content");
      if (content) { content.style.maxHeight = ""; content.style.overflowY = ""; content.style.transform = ""; }
    },
  };
}
