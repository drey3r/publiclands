"use client";

// The cover: a floating panel over the live map at the bare address. The map behind it is the real one, already
// loading; this only decides what to show first. Words: ./content.ts. Art: themes/<name>/cover/ (./art.gen.ts).
// Explorer owns the stage (up, leaving, arriving) and the map; this draws the panel and hands back a choice.
import { useEffect, useRef } from "react";
import type { OnState } from "@/layers/registry";
import type { Module } from "@/layers/types";
import { LOGO, THEME } from "@/lib/theme.gen";
import { ART } from "./art.gen";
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

export default function Cover(p: CoverProps) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => { go.current?.focus({ preventScroll: true }); }, []);
  const gone = p.stage !== "up";
  return (
    <div className="cv-root" data-stage={p.stage} inert={gone || undefined}>
      <div className="cv-veil" aria-hidden />
      <main className="cv-stage">
        <section className="cv-panel" aria-label={C.aria.panel}>
          <div className="cv-art">
            <Art name="ridge" className="cv-ridge" fit="xMidYMax slice" />
            <Art name="poppies" className="cv-poppies" fit="xMinYMax meet" />
            <Art name="redwoods" className="cv-redwoods" fit="xMaxYMax meet" />
            <div className="cv-title">
              <h1><span aria-hidden className="cv-logo" dangerouslySetInnerHTML={{ __html: LOGO }} /><span><Wordmark /></span></h1>
              <p>{C.tagline}</p>
            </div>
          </div>
          <div className="cv-pages">
            <div className="cv-go">
              <button ref={go} type="button" id="cover-explore" className="cv-cta" onClick={() => p.onExplore({ on: {}, infra: p.infra, openOnly: p.openOnly })}>{C.explore.button} <span aria-hidden>→</span></button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
