"use client";

// The lease's life on one line: horizontal on wide screens, a vertical list on phones. Key events are labeled;
// the other records appear with one control. Selecting an event (click, tap, Enter or Space) opens its detail:
// what happened, the quote, and the document at its page. Arrow keys move between events. Nothing needs hover.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LABEL_TEXT, type LabelKind } from "@/components/ui";
import type { EventKind, FileEvent, Src } from "./model";

export type TimelineEvent = Omit<FileEvent, "quotes"> & { id: string; quotes: { text: string; source: Src | null; home?: { n: number; title: string } | null }[] };

const T = (d: string) => Date.UTC(+d.slice(0, 4), d.length >= 7 ? +d.slice(5, 7) - 1 : 6, d.length >= 10 ? +d.slice(8, 10) : d.length >= 7 ? 15 : 1);
const fmt = (d: string) =>
  d.length === 4 ? d
  : new Date(T(d)).toLocaleDateString("en-US", d.length === 7 ? { year: "numeric", month: "short", timeZone: "UTC" } : { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const KIND_WORD: Record<EventKind, string> = { start: "Start", action: "Commission action", status: "Status", removal: "Removal", bond: "Bond", deadline: "Date set by the record", end: "End", record: "Record" };
const when = (e: { date: string; dateLabel?: string }) => e.dateLabel ?? fmt(e.date);
const dotClass = (e: TimelineEvent, today: string) => `lf-dot lf-k-${e.kind} ${e.key ? "" : "lf-dot-minor"} ${e.date > today ? "lf-dot-ahead" : ""} ${e.state === "passed" ? "lf-dot-passed" : ""} ${e.unchecked ? "lf-dot-unchecked" : ""}`;
const pageHref = (s: Src) => (s.url ? (s.page ? `${s.url}#page=${s.page}` : s.url) : null);

const LANES = [-1, 1, -2, 2]; // above, below, further above, further below
const LABEL_W = 132;

export function Timeline({ events, today }: { events: TimelineEvent[]; today: string }) {
  const [sel, setSel] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [width, setWidth] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const lesser = events.filter((e) => !e.key).length;
  const shown = useMemo(() => events.filter((e) => e.key || all), [events, all]);
  const cur = shown.find((e) => e.id === sel) ?? null;

  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!cur) return;
    // Esc closes the open event, and only that: the file it is in stays open (the map's own Esc steps back a level).
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.shiftKey) { e.preventDefault(); setSel(null); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [cur]);

  // ---- horizontal layout: positions by date over the whole life (so the scale does not jump with the control)
  const lay = useMemo(() => {
    const W = width || 960;
    const ts = [...events.map((e) => T(e.date)), T(today)];
    const t0 = Math.min(...ts), t1 = Math.max(...ts);
    const span = Math.max(t1 - t0, 365 * 864e5);
    const pad = 22;
    const xOf = (d: string) => pad + ((T(d) - t0) / span) * (W - 2 * pad);
    const pts = shown.map((e) => ({ e, x: xOf(e.date) }));
    // Markers never sit on top of each other: push right, then pull back from the right edge.
    for (let i = 1; i < pts.length; i++) pts[i].x = Math.max(pts[i].x, pts[i - 1].x + (pts[i].e.key && pts[i - 1].e.key ? 19 : 12));
    for (let i = pts.length - 1; i >= 0; i--) pts[i].x = Math.min(pts[i].x, (i === pts.length - 1 ? W - pad : pts[i + 1].x - (pts[i].e.key && pts[i + 1].e.key ? 19 : 12)));
    // Labels: the first lane with room; none left means the marker goes without (its detail still opens).
    const right: number[] = LANES.map(() => -Infinity);
    const labels = new Map<string, { lane: number; left: number }>();
    for (const p of pts) {
      if (!p.e.key) continue;
      const left = Math.min(Math.max(p.x - LABEL_W / 2, 0), W - LABEL_W);
      const lane = LANES.findIndex((_, i) => left >= right[i] + 6);
      if (lane < 0) continue;
      right[lane] = left + LABEL_W;
      labels.set(p.e.id, { lane: LANES[lane], left });
    }
    const y0 = new Date(t0).getUTCFullYear(), y1 = new Date(t1).getUTCFullYear();
    const step = y1 - y0 > 60 ? 20 : y1 - y0 > 24 ? 10 : y1 - y0 > 8 ? 5 : 1;
    const ticks: { x: number; y: number }[] = [];
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) ticks.push({ y, x: xOf(`${y}-01-01`) });
    // Only as tall as the labels need: a thin file gets a short line.
    const lanes = [...labels.values()].map((l) => l.lane);
    const railY = lanes.includes(-2) ? 112 : lanes.includes(-1) ? 64 : 22;
    const H = railY + (lanes.includes(2) ? 108 : lanes.includes(1) ? 62 : 14) + 22;
    const todayX = xOf(today);
    return { W, pts, labels, ticks: ticks.filter((t) => t.x >= pad - 1 && t.x <= W - pad + 1 && Math.abs(t.x - todayX) > 44), todayX, pad, railY, H };
  }, [events, shown, width, today]);

  const move = (id: string, by: number) => {
    const i = shown.findIndex((e) => e.id === id);
    const next = shown[Math.min(shown.length - 1, Math.max(0, i + by))];
    if (!next) return;
    document.querySelectorAll<HTMLElement>(`[data-ev="${next.id}"]`).forEach((el) => { if (el.offsetParent) el.focus(); });
    if (sel) setSel(next.id);
  };
  const onKey = (id: string) => (k: React.KeyboardEvent) => {
    if (k.key === "ArrowRight" || k.key === "ArrowDown") { k.preventDefault(); move(id, 1); }
    if (k.key === "ArrowLeft" || k.key === "ArrowUp") { k.preventDefault(); move(id, -1); }
  };
  const toggle = (id: string) => setSel((s) => (s === id ? null : id));
  const future = (e: { date: string }) => e.date > today;
  const first = events[0]?.date, last = events[events.length - 1]?.date;

  if (!events.length) return null;
  return (
    <section aria-labelledby="timeline" className="lf-timeline">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="timeline" className="display text-[22px] text-ink">Timeline</h2>
        <p className="text-[12.5px] text-ink-faint">
          {first && last ? `${first.slice(0, 4)} to ${last.slice(0, 4)}` : null} · {events.filter((e) => e.key).length} key event{events.filter((e) => e.key).length === 1 ? "" : "s"}
        </p>
        {lesser > 0 && (
          <button type="button" aria-pressed={all} onClick={() => setAll((v) => !v)} className="ml-auto rounded-full border border-line bg-paper px-3 py-1 text-[12.5px] font-medium text-ink-soft hover:border-ink-soft hover:text-ink">
            {all ? "Key events only" : `Show all records (${lesser} more)`}
          </button>
        )}
      </div>

      {/* ---- wide screens: the line */}
      <div className="lf-axis hidden md:block" ref={rail} style={{ height: lay.H }} role="group" aria-label="Events, oldest to newest. Arrow keys move between them.">
        <div className="lf-rail" style={{ top: lay.railY - 1, left: lay.pad - 8, width: Math.max(0, Math.min(lay.todayX, lay.W - lay.pad + 8) - lay.pad + 8) }} />
        {lay.todayX < lay.W - lay.pad && <div className="lf-rail lf-rail-ahead" style={{ top: lay.railY - 1, left: lay.todayX, right: lay.pad - 8 }} />}
        {lay.ticks.map((t) => (
          <span key={t.y} className="lf-tick" style={{ left: t.x }}><i style={{ bottom: lay.H - lay.railY - 9 }} />{t.y}</span>
        ))}
        <span className="lf-today" style={{ left: Math.min(lay.todayX, lay.W - 20) }}><i style={{ height: lay.H - lay.railY - 20 }} />Today</span>
        {lay.pts.map(({ e, x }) => {
          const lab = lay.labels.get(e.id);
          const on = sel === e.id;
          return (
            <div key={e.id}>
              {lab && <i aria-hidden className="lf-stem" style={{ left: x, height: Math.abs(lab.lane) === 2 ? 52 : 6, top: lab.lane < 0 ? lay.railY - 8 - (Math.abs(lab.lane) === 2 ? 52 : 6) : lay.railY + 8 }} />}
              <button
                type="button"
                data-ev={e.id}
                aria-expanded={on}
                aria-controls="lf-detail"
                aria-label={`${when(e)}: ${e.label}${e.state ? ` (${e.state})` : ""}`}
                onClick={() => toggle(e.id)}
                onKeyDown={onKey(e.id)}
                className={`${dotClass(e, today)} ${on ? "lf-on" : ""}`}
                style={{ left: x, top: lay.railY }}
              />
              {lab && (
                <button type="button" tabIndex={-1} aria-hidden onClick={() => toggle(e.id)} className={`lf-label ${on ? "lf-on" : ""}`} style={{ left: lab.left, width: LABEL_W, ...(lab.lane < 0 ? { bottom: lay.H - lay.railY + 14 + (lab.lane === -2 ? 46 : 0) } : { top: lay.railY + 14 + (lab.lane === 2 ? 46 : 0) }) }}>
                  <b>{e.date.slice(0, 4)}{e.state ? <em> · {e.state}</em> : null}</b>
                  <span>{e.label}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
      {shown.some((e) => e.unchecked) && <p className="lf-hint hidden md:block"><i aria-hidden className="lf-dot lf-dot-unchecked lf-dot-key" /> Dashed ring: the date was found in the records by a script and is not yet checked by a person.</p>}
      <div id="lf-detail" className="hidden md:block" aria-live="polite">
        {cur ? <Detail e={cur} onClose={() => setSel(null)} /> : <p className="lf-hint">Select an event to read what the record says.</p>}
      </div>

      {/* ---- phones: a list down the page */}
      <ol className="lf-list md:hidden">
        {shown.map((e, i) => {
          const on = sel === e.id;
          const crossing = future(e) && (i === 0 || !future(shown[i - 1]));
          return (
            <li key={e.id} className={`${future(e) ? "lf-li-ahead" : ""}`}>
              {crossing && <span className="lf-list-today">Today</span>}
              <button type="button" data-ev={e.id} aria-expanded={on} onClick={() => toggle(e.id)} onKeyDown={onKey(e.id)} className={`lf-row ${e.key ? "" : "lf-row-minor"} ${on ? "lf-on" : ""}`}>
                <i aria-hidden className={`${dotClass(e, today)} ${on ? "lf-on" : ""}`} />
                <b>{when(e)}</b>
                <span>{e.label}</span>
              </button>
              {on && <Detail e={e} onClose={() => setSel(null)} />}
            </li>
          );
        })}
      </ol>
      {shown.some((e) => e.unchecked) && <p className="lf-hint md:hidden">Dashed ring: the date was found in the records by a script and is not yet checked by a person.</p>}
    </section>
  );
}

function Shape({ kind }: { kind: LabelKind }) {
  return <span className={`lf-mark lf-mark-${kind}`}><span aria-hidden className="lf-mark-shape" /><span className="lf-mark-text">{LABEL_TEXT[kind]}</span></span>;
}

function Detail({ e, onClose }: { e: TimelineEvent; onClose: () => void }) {
  return (
    <div className="lf-detail">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-faint">
            <b className="text-[13px] font-semibold tabular-nums text-ink">{when(e)}</b>
            <span>{KIND_WORD[e.kind]}{e.state ? ` · ${e.state}` : ""}</span>
            <Shape kind={e.mark} />
          </p>
          <h3 className="display mt-0.5 text-[19px] text-ink">{e.label}</h3>
        </div>
        <button type="button" onClick={onClose} className="rounded-full px-2 py-0.5 text-[13px] text-ink-faint hover:bg-sand hover:text-ink" aria-label="Close this event">✕</button>
      </div>
      {e.what.map((w, i) => <p key={i} className="mt-2 text-[14px] leading-relaxed text-ink">{w}</p>)}
      {e.note && <p className="mt-2 text-[12px] text-ink-faint">{e.note}</p>}
      {e.quotes.map((q, i) => (
        <figure key={i} className="lf-quote mt-3">
          <blockquote>&ldquo;{q.text}&rdquo;</blockquote>
          <figcaption>
            {q.source && (pageHref(q.source)
              ? <a href={pageHref(q.source)!} target="_blank" rel="noopener" className="text-water underline decoration-water/40 underline-offset-2">{q.source.label}{q.source.page ? `, page ${q.source.page}` : ""} ↗</a>
              : <span>{q.source.label}{q.source.page ? `, page ${q.source.page}` : ""}</span>)}
            {q.home && <a href={`#q${q.home.n}`} className="text-ink-faint underline decoration-line underline-offset-2 hover:text-ink">Quote {q.home.n}, under {q.home.title}</a>}
          </figcaption>
        </figure>
      ))}
      {(e.links?.length || e.more) && (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
          {e.links?.map((s, i) => pageHref(s) && (
            <a key={i} href={pageHref(s)!} target="_blank" rel="noopener" className="font-medium text-water underline decoration-water/40 underline-offset-2">{s.label}{s.page ? `, page ${s.page}` : ""} ↗</a>
          ))}
          {e.more && <a href={e.more.href} className="text-ink-soft underline decoration-line underline-offset-2 hover:text-ink">{e.more.label} ↓</a>}
        </p>
      )}
    </div>
  );
}
