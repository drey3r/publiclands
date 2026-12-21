"use client";

// The cover: a floating panel over the live map at the bare address. The map behind it is the real one, already
// loading; this only decides what to show first. Words: ./content.ts. Art: themes/<name>/cover/ (./art.gen.ts).
// Explorer owns the stage (up, leaving, arriving) and the map; this draws the panel and hands back a choice.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { PRESETS, presetOn } from "@/layers/presets";
import { BY_MODULE, STACK, type OnState } from "@/layers/registry";
import { moduleOn, switchModule } from "@/lib/modules";
import type { Module } from "@/layers/types";
import { LOGO, THEME } from "@/lib/theme.gen";
import { ART, IMAGES } from "./art.gen";
import ContactForm from "./ContactForm";
import { COVER as C } from "./content";
import "./cover.css";

/** A module as the cover's tiles and cards show it: the layers panel's own name, icon and count. */
export type CoverModule = { key: Module; title: string; icon: string; blurb: string; count: number };
/** What Explore hands the map: the layers to switch, whether any kind of lease shows, and the saved view chosen, if one was. */
export type CoverChoice = { on: OnState; infra: boolean; openOnly: boolean; preset?: string; frame?: [number, number, number, number] };
export type CoverProps = {
  stage: "up" | "leaving" | "arriving";
  modules: CoverModule[];
  on: OnState;
  infra: boolean;
  openOnly: boolean;
  counts: { leases: number | null; animals: number; plants: number; kinds: number };
  onExplore: (c: CoverChoice) => void;
};

/** A drawing from the theme's cover folder, drawn in place (so its parts can move). Nothing if the theme has none. */
export function Art({ name, className, fit }: { name: string; className: string; fit: string }) {
  const a = ART[name];
  if (!a) return null;
  return <svg aria-hidden className={className} viewBox={a.view} preserveAspectRatio={fit} dangerouslySetInnerHTML={{ __html: a.body }} />;
}

/** The name, with an ending such as ".dev" in the accent colour. */
export function Wordmark() {
  const name = THEME.brand.appName;
  const dot = name.lastIndexOf(".");
  return dot > 0 && !name.includes(" ") ? <>{name.slice(0, dot)}<em>{name.slice(dot)}</em></> : <>{name}</>;
}

/** "{leases} lease sites" with the map's own numbers. */
const fill = (t: string, n: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => n[k] ?? "");
/** Every layer a module's switch or a saved view can change. */
const MODULE_LAYERS = BY_MODULE.flatMap((g) => g.layers.map((l) => l.id));
const PAGES = C.pages;

function ExtLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return <a href={href} target="_blank" rel="noopener" className={className}>{children} <span aria-hidden>↗</span><span className="cv-sr"> ({C.aria.newTab})</span></a>;
}
function Eyebrow({ children, left = false }: { children: React.ReactNode; left?: boolean }) {
  return <p className={`cv-kick${left ? " cv-kick-left" : ""}`}>{children}</p>;
}
/** A module's icon in its roundel. */
function Disc({ m, size }: { m: CoverModule; size: number }) {
  return <span aria-hidden className="cv-disc" data-mod={m.key} style={{ width: size, height: size }}><Icon name={m.icon} size={Math.round(size * 0.52)} /></span>;
}

export default function Cover(p: CoverProps) {
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  // The map's switches as the visitor sets them here. Nothing reaches the map until Explore.
  const [on, setOn] = useState<OnState>(() => ({ ...p.on }));
  const [infra, setInfra] = useState(p.infra);
  const [openOnly, setOpenOnly] = useState(p.openOnly);
  /** The saved view the visitor chose from the menu here (it may frame the map; a view that merely matches does not). */
  const [picked, setPicked] = useState<string | null>(null);
  /** A tile lit for a moment: the module an Elements card just switched on. */
  const [lit, setLit] = useState<Module | null>(null);
  const panel = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const gone = p.stage !== "up";

  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);
  // The animals come a little after the panel (their script is the creature studio's, fetched when the page is idle).
  const root = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let off: (() => void) | undefined, dead = false;
    const start = () => { void import("./animals").then((m) => { if (!dead && art.current && sky.current) off = m.mountAnimals(art.current, sky.current, window.matchMedia("(prefers-reduced-motion: reduce)").matches); }); };
    const t = window.setTimeout(() => ("requestIdleCallback" in window ? window.requestIdleCallback(start, { timeout: 3000 }) : start()), 1800);
    // Nothing moves while the tab is hidden.
    const vis = () => root.current?.classList.toggle("cv-paused", document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => { dead = true; window.clearTimeout(t); document.removeEventListener("visibilitychange", vis); off?.(); };
  }, []);
  const go = useCallback((to: number, by?: 1 | -1) => {
    setPage((cur) => {
      const n = (to + PAGES.length) % PAGES.length;
      if (n !== cur) setDir(by ?? (n > cur ? 1 : -1));
      return n;
    });
  }, []);
  const step = useCallback((by: 1 | -1) => setPage((cur) => { setDir(by); return (cur + by + PAGES.length) % PAGES.length; }), []);
  // Left and right turn the page from anywhere on the cover but a text box or a menu (the tabs handle their own).
  useEffect(() => {
    if (gone) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest("[role=tablist]"))) return;
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gone, step]);
  const onTabKey = (e: React.KeyboardEvent) => {
    const to = e.key === "ArrowRight" ? page + 1 : e.key === "ArrowLeft" ? page - 1 : e.key === "Home" ? 0 : e.key === "End" ? PAGES.length - 1 : null;
    if (to == null) return;
    e.preventDefault();
    const n = (to + PAGES.length) % PAGES.length;
    go(n, e.key === "ArrowLeft" ? -1 : 1);
    tabs.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[n]?.focus();
  };
  // A sideways swipe turns the page.
  const touch = useRef<[number, number] | null>(null);
  const onTouchEnd = (e: React.TouchEvent) => {
    const a = touch.current;
    touch.current = null;
    if (!a) return;
    const dx = e.changedTouches[0].clientX - a[0], dy = e.changedTouches[0].clientY - a[1];
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.8) step(dx < 0 ? 1 : -1);
  };

  // ---- the switches: each is its module's master switch in the layers panel (lib/modules.ts), set aside until Explore.
  const leasesOn = !!on.leases;
  const isOn = (m: Module) => (m === "infrastructure" ? leasesOn && infra : moduleOn(m, on));
  const set = (m: Module, to = !isOn(m)) => {
    if (m === "infrastructure") {
      // As in the panel: a kind switched on brings Lease sites with it.
      setInfra(to);
      if (to && !leasesOn) setOn((v) => ({ ...v, ...switchModule("leases", v, true), leases: true }));
      return;
    }
    setOn((v) => ({ ...v, ...switchModule(m, v, to) }));
    if (m === "leases") setInfra(to);
  };
  const view = PRESETS.find((x) => !!x.openOnly === openOnly && (!leasesOn || infra) && STACK.every((l) => presetOn(x)[l.id] === !!on[l.id]))?.key ?? "";
  const pick = (key: string) => {
    const x = PRESETS.find((y) => y.key === key);
    if (!x) return;
    setOn((v) => ({ ...v, ...presetOn(x) }));
    setOpenOnly(!!x.openOnly);
    setInfra(true);
    setPicked(key);
  };
  const explore = () => {
    const chosen = picked && picked === view ? PRESETS.find((x) => x.key === picked) : undefined;
    p.onExplore({ on: Object.fromEntries(MODULE_LAYERS.map((id) => [id, !!on[id]])), infra: leasesOn && infra, openOnly, preset: chosen?.key, frame: chosen?.frame });
  };
  /** An Elements card: to the first page, with that module switched on and its tile lit for a moment. */
  const show = (m: Module) => { set(m, true); setLit(m); go(0); window.setTimeout(() => setLit((cur) => (cur === m ? null : cur)), 1800); };

  const n = { leases: p.counts.leases?.toLocaleString() ?? "…", animals: p.counts.animals.toLocaleString(), plants: p.counts.plants.toLocaleString(), kinds: String(p.counts.kinds) };
  const cur = PAGES[page].key;
  const E = C.elements, B = C.build, A = C.aspirations;

  return (
    <div ref={root} className="cv-root" data-stage={p.stage} inert={gone || undefined}>
      <div className="cv-veil" aria-hidden />
      {/* Behind the panel: whatever flies here passes behind it, never over its words. */}
      <div ref={sky} className="cv-sky" />
      <main className="cv-stage">
        <section ref={panel} className="cv-panel" aria-label={C.aria.panel} tabIndex={-1}>
          <div className="cv-art">
            <Art name="ridge" className="cv-ridge" fit="xMidYMax slice" />
            <Art name="poppies" className="cv-poppies" fit="xMinYMax meet" />
            <Art name="redwoods" className="cv-redwoods" fit="xMaxYMax meet" />
            <div ref={art} className="cv-fauna" />
            <div className="cv-title">
              <h1><span aria-hidden className="cv-logo" dangerouslySetInnerHTML={{ __html: LOGO }} /><span><Wordmark /></span></h1>
              <p>{C.tagline}</p>
            </div>
          </div>

          <div ref={tabs} className="cv-tabs" role="tablist" aria-label={C.aria.pages} onKeyDown={onTabKey}>
            {PAGES.map((t, i) => (
              <button key={t.key} type="button" role="tab" id={`cover-tab-${t.key}`} aria-selected={i === page} aria-controls="cover-page" tabIndex={i === page ? 0 : -1} onClick={() => go(i)}>
                <Icon name={t.icon} size={17} />{t.label}
              </button>
            ))}
          </div>

          <div className="cv-pages" onTouchStart={(e) => { touch.current = [e.touches[0].clientX, e.touches[0].clientY]; }} onTouchEnd={onTouchEnd}>
            <div key={cur} id="cover-page" role="tabpanel" aria-labelledby={`cover-tab-${cur}`} className="cv-page" data-page={cur} data-dir={dir}>
              {cur === "explore" && (
                <>
                  <Eyebrow>{C.explore.eyebrow}</Eyebrow>
                  <p className="cv-sub">{C.explore.line}</p>
                  <div className="cv-tiles" data-n={p.modules.length}>
                    {p.modules.map((m) => {
                      const o = isOn(m.key);
                      return (
                        <div key={m.key} className="cv-tile" data-module={m.key} data-on={o ? "1" : "0"} data-lit={lit === m.key ? "1" : undefined} onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) set(m.key); }}>
                          <Disc m={m} size={54} />
                          <b>{m.title}</b>
                          <small>{C.explore.tiles[m.key] ?? m.blurb}</small>
                          <button type="button" role="switch" aria-checked={o} aria-label={m.title} className="cv-switch" onClick={() => set(m.key)} />
                        </div>
                      );
                    })}
                  </div>
                  <div className="cv-go">
                    <label className="cv-quick">
                      <span>{C.explore.quickView}</span>
                      <select id="cover-quick" value={view} onChange={(e) => pick(e.target.value)}>
                        {!view && <option value="">{C.explore.quickViewOwn}</option>}
                        {PRESETS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                      </select>
                    </label>
                    <button type="button" id="cover-explore" className="cv-cta cv-cta-page" onClick={explore}>{C.explore.button} <span aria-hidden>→</span></button>
                  </div>
                </>
              )}

              {cur === "aspirations" && (
                <div className="cv-two">
                  <div>
                    <Eyebrow left>{A.eyebrow}</Eyebrow>
                    <h2>{A.headline}</h2>
                    {A.body.map((t) => <p key={t} className="cv-body">{t}</p>)}
                  </div>
                  <div className="cv-tahoe">
                    {IMAGES["tahoe-lead"]
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={IMAGES["tahoe-lead"]} alt={A.tahoe.logoAlt} className="cv-tahoe-logo" width={640} height={333} />
                      : <p className="cv-tahoe-word">{A.tahoe.logoAlt}</p>}
                    <h3>{A.tahoe.title}</h3>
                    <p className="cv-body cv-small">{A.tahoe.body}</p>
                    <ExtLink href={A.tahoe.link.href} className="cv-link">{A.tahoe.link.label}</ExtLink>
                  </div>
                </div>
              )}

              {cur === "elements" && (
                <>
                  <Eyebrow>{E.eyebrow}</Eyebrow>
                  <p className="cv-sub">{E.line}</p>
                  <div className="cv-els">
                    {p.modules.map((m) => (
                      <button key={m.key} type="button" className="cv-el" data-module={m.key} onClick={() => show(m.key)}>
                        <Disc m={m} size={44} />
                        <span>
                          <b>{m.title}</b>
                          <i data-count>{fill(m.key === "infrastructure" ? E.count.kinds : m.count === 1 ? E.count.one : E.count.many, { n: String(m.count) })}</i>
                          <span className="cv-el-text">{fill(E.cards[m.key] ?? m.blurb, n)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {cur === "build" && (
                <div className="cv-two cv-two-even">
                  <div className="cv-repo">
                    <Eyebrow left>{B.eyebrow}</Eyebrow>
                    <h2 className="cv-h2-small">{B.headline}</h2>
                    <p className="cv-body cv-small">{B.body}</p>
                    <code>{B.repo.text}</code>
                    <p className="cv-links"><ExtLink href={`https://${B.repo.text}`} className="cv-link">{B.repo.link}</ExtLink><ExtLink href={B.skin.href} className="cv-link">{B.skin.label}</ExtLink></p>
                    <p className="cv-body cv-small">{B.contributions}</p>
                  </div>
                  <ContactForm />
                </div>
              )}
            </div>
          </div>

          <footer className="cv-foot">
            <button type="button" className="cv-arrow" aria-label={C.aria.previous} onClick={() => step(-1)}><span aria-hidden>←</span></button>
            <div className="cv-dots" role="img" aria-label={fill(C.aria.position, { n: String(page + 1), of: String(PAGES.length) })}>{PAGES.map((t, i) => <i key={t.key} data-on={i === page ? "1" : undefined} />)}</div>
            <span className="cv-note">{C.footnote}</span>
            {/* A phone: Explore is here, on every page, so it is always within reach. */}
            <button type="button" id="cover-explore-foot" className="cv-cta cv-cta-foot" onClick={explore}>{C.explore.button} <span aria-hidden>→</span></button>
            <button type="button" className="cv-arrow" aria-label={C.aria.next} onClick={() => step(1)}><span aria-hidden>→</span></button>
          </footer>
        </section>
      </main>
    </div>
  );
}
