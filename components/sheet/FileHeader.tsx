"use client";
import { useEffect, useRef, useState } from "react";
import { ShareButton } from "@/components/ShareButton";
import { useSheet } from "./ctx";

/**
 * The top of a file, which stays in place while the file scrolls: its folder tab, Fly in, sharing, Wider or Narrower,
 * and the ✕ that closes it and leaves the map as it was. The file's name is shown once: the large heading in the file
 * has it, and this row carries it only while that heading is out of view.
 */
export function FileHeader({ tab, title, kind, id, path, fly = true, children }: { tab: string; title: string; kind: string; id: string; path: string; fly?: boolean; children?: React.ReactNode }) {
  const sheet = useSheet();
  const ref = useRef<HTMLElement>(null);
  const [named, setNamed] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = el.closest<HTMLElement>("[data-sheet-kind]") ?? el.parentElement;
    // The file's own sticky parts (its row of sections) sit right under this header.
    box?.style.setProperty("--file-head", `${el.offsetHeight}px`);
    const h1 = el.parentElement?.querySelector("h1");
    if (!h1 || typeof IntersectionObserver === "undefined") { setNamed(true); return; }
    const io = new IntersectionObserver(([e]) => setNamed(!e.isIntersecting), { root: box, rootMargin: `-${el.offsetHeight}px 0px 0px 0px` });
    io.observe(h1);
    return () => io.disconnect();
  }, [title]);
  const btn = "inline-flex min-h-9 shrink-0 items-center rounded-full border border-line bg-paper px-3 text-[12.5px] font-semibold text-ink hover:border-ink-soft";
  return (
    <header ref={ref} id="file-header" data-file={`${kind}:${id}`} className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
      <div className="flex items-end gap-2 px-3 pt-2 sm:px-5">
        <span className="file-tab shrink-0 whitespace-nowrap">{tab}</span>
        <p id="file-name" aria-hidden={!named} className={`mb-[11px] min-w-0 flex-1 truncate text-[13.5px] font-semibold leading-tight text-ink transition-opacity duration-150 ${named ? "opacity-100" : "opacity-0"}`}>{title}</p>
        <span className="mb-1.5 ml-auto flex shrink-0 items-center gap-1.5">
          {children}
          {fly && sheet && <button type="button" id="file-fly" onClick={() => sheet.fly(kind, id)} className={`${btn} !border-primary !bg-primary !text-on-primary`}>Fly in</button>}
          <ShareButton path={path} title={title} compact={!!sheet?.phone} />
          {sheet && !sheet.phone && <button type="button" id="file-wide" onClick={() => sheet.setWide(!sheet.wide)} aria-pressed={sheet.wide} title={sheet.wide ? "Narrower: show the layers panel again" : "Wider: cover the layers panel too, for long reading"} className={btn}>{sheet.wide ? "Narrower" : "Wider"}</button>}
          {sheet && <button type="button" id="file-close" onClick={sheet.close} aria-label="Close the file" title="Close (Esc)" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] text-ink-soft hover:bg-sand hover:text-ink">✕</button>}
        </span>
      </div>
    </header>
  );
}
