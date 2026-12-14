"use client";
import { ShareButton } from "@/components/ShareButton";
import { useSheet } from "./ctx";

/**
 * The top of a file, which stays in place while the file scrolls: its folder tab, its name, Fly in, Copy link,
 * Wider or Narrower, and the ✕ that closes it and leaves the map as it was.
 */
export function FileHeader({ tab, title, kind, id, path, fly = true, children }: { tab: string; title: string; kind: string; id: string; path: string; fly?: boolean; children?: React.ReactNode }) {
  const sheet = useSheet();
  const btn = "inline-flex min-h-9 shrink-0 items-center rounded-full border border-line bg-paper px-3 text-[12.5px] font-semibold text-ink hover:border-ink-soft";
  return (
    <header id="file-header" data-file={`${kind}:${id}`} className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
      <div className="flex items-end gap-2 px-3 pt-2 sm:px-5">
        <span className="file-tab">{tab}</span>
        <span className="mb-1.5 ml-auto flex items-center gap-1.5">
          {children}
          {fly && sheet && <button type="button" id="file-fly" onClick={() => sheet.fly(kind, id)} className={`${btn} !border-primary !bg-primary !text-on-primary`}>Fly in</button>}
          <ShareButton path={path} title={title} />
          {sheet && !sheet.phone && <button type="button" id="file-wide" onClick={() => sheet.setWide(!sheet.wide)} aria-pressed={sheet.wide} title={sheet.wide ? "Narrower: show the layers panel again" : "Wider: cover the layers panel too, for long reading"} className={btn}>{sheet.wide ? "Narrower" : "Wider"}</button>}
          {sheet && <button type="button" id="file-close" onClick={sheet.close} aria-label="Close the file" title="Close (Esc)" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] text-ink-soft hover:bg-sand hover:text-ink">✕</button>}
        </span>
      </div>
      <p className="truncate border-t border-line bg-surface px-3 py-1.5 text-[13.5px] font-semibold text-ink sm:px-5" id="file-name">{title}</p>
    </header>
  );
}
