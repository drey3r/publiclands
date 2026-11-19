"use client";

// The file's index: stays in view on wide screens, collapses to one bar on phones. It also makes every in-page
// link work with the folding sections: a link to something inside a closed section opens the section first.
import { useEffect, useRef, useState } from "react";

type Item = { id: string; title: string; count?: number | null };
const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function reveal(id: string, focus = false) {
  const el = document.getElementById(id);
  if (!el) return false;
  if (el instanceof HTMLDetailsElement) el.open = true;
  for (let d = el.parentElement?.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
  requestAnimationFrame(() => {
    el.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
    el.classList.remove("lf-flash");
    void el.offsetWidth;
    el.classList.add("lf-flash");
    if (focus) (el.querySelector("summary") ?? el).focus?.({ preventScroll: true });
  });
  return true;
}

export function FileNav({ items }: { items: Item[] }) {
  const [active, setActive] = useState<string | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  const bar = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href^='#']") as HTMLAnchorElement | null;
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = decodeURIComponent(a.getAttribute("href")!.slice(1));
      if (!id || !reveal(id, true)) return;
      e.preventDefault();
      history.replaceState(null, "", `#${id}`);
      if (bar.current) bar.current.open = false;
    };
    document.addEventListener("click", onClick);
    if (location.hash.length > 1) reveal(decodeURIComponent(location.hash.slice(1)));
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id);
      },
      { rootMargin: "-90px 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  const setAll = (open: boolean) => {
    document.querySelectorAll<HTMLDetailsElement>("details.lf-fold").forEach((d) => (d.open = open));
    setAllOpen(open);
  };
  const links = (
    <ul>
      {items.map((i) => (
        <li key={i.id}>
          <a href={`#${i.id}`} aria-current={active === i.id ? "true" : undefined}>
            <span>{i.title}</span>
            {i.count != null && <span className="lf-count">{i.count}</span>}
          </a>
        </li>
      ))}
    </ul>
  );
  const control = (
    <button type="button" onClick={() => setAll(!allOpen)} aria-pressed={allOpen} className="lf-nav-all">
      {allOpen ? "Close all sections" : "Open all sections"}
    </button>
  );
  return (
    <>
      <nav aria-label="In this file" className="lf-nav hidden lg:block">
        <p className="kicker mb-2">In this file</p>
        {links}
        {control}
      </nav>
      <details ref={bar} className="lf-nav lf-nav-bar lg:hidden">
        <summary>
          <span className="kicker">In this file</span>
          <span className="text-[12.5px] text-ink-soft">{items.length} section{items.length === 1 ? "" : "s"}</span>
          <span aria-hidden className="lf-chev" />
        </summary>
        {links}
        {control}
      </details>
    </>
  );
}
