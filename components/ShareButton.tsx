"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Share: "Copy link" everywhere, plus the native share sheet on phones (touch devices with
 * navigator.share). `path` is relative to this site, so both deployments share their own URL.
 */
export function ShareButton({ path, title, text, tone = "light", className = "", compact = false }: { path: string; title: string; text?: string; tone?: "light" | "dark"; className?: string; /** Phones: one share button that opens Share and Copy link. */ compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [native, setNative] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [open]);
  useEffect(() => setNative(typeof navigator !== "undefined" && !!navigator.share && window.matchMedia("(pointer: coarse)").matches), []);
  const url = () => new URL(path, window.location.origin).toString();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
    } catch {
      const t = document.createElement("textarea");
      t.value = url();
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const share = () => navigator.share({ title, text, url: url() }).catch(() => {});
  const btn =
    tone === "dark"
      ? "rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:border-ink-soft"
      : "rounded-full border border-line px-3 py-1.5 text-[13px] font-medium text-ink-soft hover:border-ink-soft hover:text-ink";
  if (compact) {
    const item = "flex min-h-11 w-full items-center rounded-lg px-3 text-left text-[14px] font-medium text-ink hover:bg-sand";
    return (
      <span ref={box} className={`relative inline-flex ${className}`}>
        <button type="button" id="file-share" aria-haspopup="menu" aria-expanded={open} aria-label="Share" title="Share" onClick={() => setOpen((v) => !v)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink hover:border-ink-soft">
          <svg aria-hidden viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10 12.5V3m0 0L6.8 6.2M10 3l3.2 3.2" /><path d="M5.5 9.5H4.8A1.3 1.3 0 0 0 3.5 10.8v5.4a1.3 1.3 0 0 0 1.3 1.3h10.4a1.3 1.3 0 0 0 1.3-1.3v-5.4a1.3 1.3 0 0 0-1.3-1.3h-.7" /></svg>
        </button>
        {open && (
          <span role="menu" id="share-menu" className="absolute right-0 top-full z-40 mt-1.5 flex w-44 flex-col rounded-xl border border-line bg-paper p-1 shadow-[0_8px_26px_rgba(43,42,38,0.18)]">
            {native && <button type="button" role="menuitem" onClick={() => { setOpen(false); share(); }} className={item}>Share…</button>}
            <button type="button" role="menuitem" onClick={async () => { await copy(); setTimeout(() => setOpen(false), 900); }} className={item} aria-live="polite">{copied ? "Link copied ✓" : "Copy link"}</button>
          </span>
        )}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      {native && (
        <button type="button" onClick={share} className={btn}>
          Share…
        </button>
      )}
      <button type="button" onClick={copy} className={btn} aria-live="polite">
        {copied ? "Link copied ✓" : "Copy link"}
      </button>
    </span>
  );
}
