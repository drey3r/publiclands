"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

export type SheetPos = "peek" | "half" | "full";
const ORDER: SheetPos[] = ["peek", "half", "full"];

/**
 * The phone bottom sheet: peek (a summary line), half (the top of the list) and full
 * (the list scrolls). It is always full height and slides with a transform, so moving it never lays the page out.
 *
 * - Drag the handle or the header (anything in `header`) to move it; at peek and half the whole sheet drags.
 *   A flick goes one step in its direction; a slow drag snaps to the nearest position.
 * - Tapping the handle steps peek → half → full → peek.
 * - The list (the element marked `data-sheet-scroll` inside `children`) should scroll only at full: the sheet blocks
 *   touch scrolling below full (`touch-action: none`), and `overscroll-behavior: contain` keeps the page still.
 * - `onVisible` reports how much of the sheet covers the map (for the map's padding and its buttons).
 */
export function MobileSheet({
  pos,
  setPos,
  peekPx,
  header,
  children,
  label,
  onVisible,
  z = 20,
  hidden = false,
  halfPx,
  scrollAtHalf = false,
}: {
  pos: SheetPos;
  setPos: (p: SheetPos) => void;
  /** Height of the peek position without the safe-area inset. */
  peekPx: number;
  header: React.ReactNode;
  children?: React.ReactNode;
  label: string;
  onVisible?: (px: number) => void;
  z?: number;
  /** Kept mounted (scroll position and all) but not shown, e.g. while the Layers sheet is open. */
  hidden?: boolean;
  /** The height of the middle position, when it is not half the map (the Layers sheet: as tall as its six modules). */
  halfPx?: number | null;
  /** The list scrolls at the middle position too, inside the part of the sheet that shows (the Layers sheet). */
  scrollAtHalf?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const [headH, setHeadH] = useState(0);
  const [hostH, setHostH] = useState(0);
  const [safe, setSafe] = useState(0);
  const drag = useRef<{ y0: number; off0: number; moved: boolean; pts: { y: number; t: number }[]; id: number; pull?: boolean } | null>(null);
  const [dragOff, setDragOff] = useState<number | null>(null);
  /** True for the frame in which the host was resized: the sheet moves to its place without a transition. */
  const snap = useRef(false);

  // The host (the map area) sets the full height; the safe-area inset is read once from a probe.
  useLayoutEffect(() => {
    const host = root.current?.parentElement;
    if (!host) return;
    // When the map area changes height (the cover handing over, a rotated phone) the sheet takes its new place within
    // the same frame and without sliding: otherwise it drops out of sight for a moment and slides back up.
    const ro = new ResizeObserver(() => {
      snap.current = true;
      flushSync(() => setHostH(host.clientHeight));
      requestAnimationFrame(() => { snap.current = false; });
    });
    ro.observe(host);
    setHostH(host.clientHeight);
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;bottom:0;height:env(safe-area-inset-bottom);visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
    setSafe(probe.getBoundingClientRect().height);
    probe.remove();
    return () => ro.disconnect();
  }, []);

  const fullH = Math.max(0, hostH - 8);
  const visible = useCallback(
    (p: SheetPos) => (p === "peek" ? Math.min(fullH, peekPx + safe) : p === "half" ? Math.min(fullH, halfPx ? halfPx + safe : Math.round(hostH * 0.5)) : fullH),
    [fullH, hostH, peekPx, safe, halfPx],
  );
  const offsetFor = (p: SheetPos) => fullH - visible(p);
  /** Does the list scroll at this position (so the sheet drags only by its handle and header, or by a pull from the list's top)? */
  const scrolls = pos === "full" || (scrollAtHalf && pos === "half");
  useLayoutEffect(() => { if (scrollAtHalf && head.current) setHeadH(head.current.offsetHeight); }, [scrollAtHalf, header]);
  const off = dragOff ?? offsetFor(pos);

  useEffect(() => {
    if (hostH && !hidden) onVisible?.(fullH - off);
  }, [off, fullH, hostH, onVisible, hidden]);

  // A pull from the top of the list at full height: the browser must not take the touch as a scroll (it would cancel
  // the pointer), so the first downward touchmove is claimed here. Anything else scrolls as usual.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onTouchMove = (e: TouchEvent) => {
      const d = drag.current;
      if (d?.pull && e.cancelable && e.touches[0] && e.touches[0].clientY - d.y0 > 0) e.preventDefault();
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, []);

  const nearest = (o: number): SheetPos => {
    let best: SheetPos = "peek";
    for (const p of ORDER) if (Math.abs(offsetFor(p) - o) < Math.abs(offsetFor(best) - o)) best = p;
    return best;
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const inList = (e.target as HTMLElement).closest("[data-sheet-scroll]");
    // At full the list scrolls: everything but the list (handle, header, tabs) drags. The list itself drags the sheet
    // only from its very top, and only downward (a pull): see onMove and the touchmove listener below.
    const pull = !!inList && scrolls;
    if (pull && (inList as HTMLElement).scrollTop > 0) return;
    drag.current = { y0: e.clientY, off0: off, moved: false, pts: [{ y: e.clientY, t: e.timeStamp }], id: e.pointerId, pull };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dy) < 6) return;
    // From the top of the list: an upward move is a scroll, not a drag.
    if (!d.moved && d.pull && dy < 0) { drag.current = null; return; }
    if (!d.moved) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    d.pts.push({ y: e.clientY, t: e.timeStamp });
    if (d.pts.length > 6) d.pts.shift();
    setDragOff(Math.max(0, Math.min(fullH - Math.min(fullH, 56 + safe), d.off0 + dy)));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    const a = d.pts[0];
    const b = d.pts[d.pts.length - 1];
    const v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0; // px per ms, positive = down
    const cur = d.off0 + (e.clientY - d.y0);
    // Where the sheet would coast to in a quarter second: a flick carries on to the next position, a slow drag
    // settles on the nearest one, a long fast drag lands where it was headed.
    let next = nearest(cur + v * 250);
    if (Math.abs(v) > 0.45 && next === nearest(d.off0)) next = ORDER[Math.max(0, Math.min(2, ORDER.indexOf(next) + (v < 0 ? 1 : -1)))];
    setDragOff(null);
    setPos(next);
    // Swallow the click that ends a drag.
    const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);
  };

  return (
    <div
      ref={root}
      role="region"
      aria-label={label}
      data-phone-sheet
      className="absolute inset-x-0 flex flex-col rounded-t-2xl border-t border-line bg-cream shadow-[0_-8px_30px_rgba(43,42,38,0.14)]"
      style={{
        zIndex: z,
        top: 8,
        visibility: hidden ? "hidden" : undefined,
        height: fullH || "calc(100% - 8px)",
        transform: `translate3d(0, ${off}px, 0)`,
        transition: dragOff == null && !snap.current ? "transform 220ms cubic-bezier(.2,.8,.2,1)" : "none",
        touchAction: scrolls ? "auto" : "none",
        paddingBottom: "env(safe-area-inset-bottom)",
        overscrollBehavior: "contain",
        willChange: "transform",
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => { drag.current = null; setDragOff(null); }}
    >
      <div ref={head} className="shrink-0" style={{ touchAction: "none" }}>
        <button
          type="button"
          className="flex h-6 w-full items-center justify-center"
          aria-label={`${label}: ${pos === "full" ? "collapse" : "expand"}`}
          onClick={() => setPos(ORDER[(ORDER.indexOf(pos) + 1) % 3])}
        >
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-line" />
        </button>
        {header}
      </div>
      <div className={`min-h-0 overflow-hidden ${scrollAtHalf && pos === "half" && headH ? "shrink-0" : "flex-1"}`} style={scrollAtHalf && pos === "half" && headH ? { height: Math.max(80, visible("half") - headH - safe) } : undefined} aria-hidden={pos === "peek" ? true : undefined}>
        {children}
      </div>
    </div>
  );
}
