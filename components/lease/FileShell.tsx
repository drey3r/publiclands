// The lease page drawn as a file: cover, timeline, the parts of a mixed lease, an index, and sections that open.
// It draws whatever the LeaseFile holds; with only the public lease record it is still a complete page.
import Link from "next/link";
import { MiniMapLazy } from "@/components/MiniMapLazy";
import { ShareButton } from "@/components/ShareButton";
import { FixtureBadge, ScoreRing, StageTracker } from "@/components/ui";
import { ABOUT_URL, BACK_LABEL, BACK_URL } from "@/lib/config";
import { STAGES } from "@/lib/legend";
import { BackToMap } from "./BackToMap";
import { FileNav } from "./FileNav";
import { Mark, Quotes } from "./parts";
import { SayHere } from "./SayHere";
import { Timeline, type TimelineEvent } from "./Timeline";
import { SECTION_ORDER, fmtDate, mergeEvents, type Badge, type LeaseFile } from "./model";

const TONE: Record<Badge["tone"], string> = {
  ink: "bg-ink text-paper", clay: "bg-clay/15 text-clay", gold: "bg-gold/25 text-ink", sage: "bg-sage-deep text-paper", quiet: "bg-sand text-ink-soft",
};

export function FileShell({ file }: { file: LeaseFile }) {
  const sections = SECTION_ORDER.map((id) => file.sections.find((s) => s.id === id)).filter((s) => s && s.blocks.length > 0) as LeaseFile["sections"];
  // Section bodies are built in reading order, so each quote is printed where a reader meets it first.
  const book = new Quotes();
  const bodies = sections.map((s) => { book.enter(s.id, s.title); return s.blocks.map((b, i) => <div key={i} className="lf-block">{b(book)}</div>); });
  const events: TimelineEvent[] = mergeEvents(file.events).map((e, i) => ({ ...e, id: `e${i}`, quotes: (e.quotes ?? []).map((q) => ({ ...q, home: book.find(q.text) })) }));
  const today = new Date().toISOString().slice(0, 10);
  const stageIdx = file.stage ? STAGES.findIndex((s) => s.key === file.stage!.stage) : -1;
  const few = sections.length <= 2;

  return (
    <div className="lf min-h-screen bg-cream">
      <header className="sticky top-0 z-30 flex items-center gap-2 overflow-x-auto whitespace-nowrap border-b border-line bg-cream/95 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-4">
        <BackToMap href={file.backHref} />
        {file.flyHref && <Link href={file.flyHref} className="rounded-full bg-ink px-3 py-1.5 text-[13px] font-semibold text-paper hover:bg-ink-soft">Fly in</Link>}
        <a href={ABOUT_URL} className="hidden text-[13px] font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline sm:inline">About</a>
        <a href="/disclaimers" className="hidden text-[13px] font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline sm:inline">Disclaimers</a>
        {BACK_URL && <a href={BACK_URL} className="shrink-0 text-[13px] font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline">{BACK_LABEL}</a>}
        <span className="ml-auto flex items-center gap-2">
          {file.fixture && <FixtureBadge />}
          <ShareButton path={`/lease/${encodeURIComponent(file.prc)}`} title={`PRC ${file.prc} · ${file.title}`} />
        </span>
      </header>

      <main className="mx-auto max-w-6xl px-3 pb-16 pt-5 sm:px-4">
        {/* ---------------- the cover */}
        <article className="lf-cover" aria-labelledby="lf-title">
          <p className="lf-tab">
            <span>PRC {file.prc}</span>
            {file.note ? <span className="font-normal text-ink-faint">· {file.note}</span> : <Mark kind="source" />}
          </p>
          <div className="grid grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0">
              {file.badges.length > 0 && (
                <p id="lf-badges" className="mb-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                  {file.badges.map((b) => <span key={b.text} title={b.title} className={`rounded-full px-2 py-0.5 font-semibold ${TONE[b.tone]}`}>{b.text}</span>)}
                </p>
              )}
              <h1 id="lf-title" className="display text-[30px] text-ink sm:text-[40px]">{file.title}</h1>
              {file.place && <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">{file.place}{file.note ? null : <Mark kind="source" />}</p>}
              {file.lessee}
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-soft">
                {file.what && <span className="inline-flex items-center gap-2" title={file.what.title}>{file.icon}<span className="font-medium text-ink">{file.what.text}</span><Mark kind={file.what.mark} /></span>}
                <a href="#screen-score" className="inline-flex items-center gap-2 no-underline hover:text-ink"><ScoreRing s={file.score} size={38} /> screen score<Mark kind="estimate" plain /></a>
              </p>
              <div id="lf-summary" className="mt-4 space-y-2 border-l-2 border-gold/60 pl-3.5">
                {file.summary.map((s, i) => (
                  <p key={i} className="text-[15px] leading-relaxed text-ink">
                    {s.lead && <span className="text-ink-faint">{s.lead} </span>}
                    {s.text}{"\u00A0"}<Mark kind={s.mark} />
                  </p>
                ))}
              </div>
            </div>
            {file.map && (
              <div className="relative h-[230px] overflow-hidden rounded-xl border border-line bg-sand lg:h-[320px]">
                <MiniMapLazy points={file.map.points} t={file.map.t} approximate={file.map.approximate} />
                {file.flyHref && <Link href={file.flyHref} className="absolute bottom-3 left-3 z-10 rounded-full bg-ink/90 px-3 py-1.5 text-[12.5px] font-semibold text-paper shadow hover:bg-ink">Fly in on the full map →</Link>}
              </div>
            )}
          </div>
          {file.keyFacts.length > 0 && (
            <dl className="lf-facts" aria-label="Key facts; each links to its evidence">
              {file.keyFacts.map((k) => {
                const inner = (
                  <>
                    <dt>{k.label}{k.mark && <Mark kind={k.mark} plain={!!k.href} />}</dt>
                    <dd>{k.value}</dd>
                    {k.note && <dd className="lf-fact-note">{k.note}</dd>}
                  </>
                );
                // (cells below fill the last row)
                return k.href ? <a key={k.label} href={k.href} className="lf-fact" aria-label={`${k.label}: ${k.value}. Go to the evidence.`}>{inner}<span aria-hidden className="lf-fact-go">↓</span></a> : <div key={k.label} className="lf-fact">{inner}</div>;
              })}
              {Array.from({ length: (4 - (file.keyFacts.length % 4)) % 4 }, (_, i) => <div key={`f${i}`} aria-hidden className={`lf-fact ${i >= file.keyFacts.length % 2 ? "lf-fact-wide" : ""}`} />)}
            </dl>
          )}
          {file.stage && (
            <div className="lf-stage" aria-labelledby="tracker">
              <p id="tracker" className="text-[12px] text-ink-soft">
                <span className="font-semibold text-ink">{file.stage.completed ? "All 7 stages done" : `Stage ${stageIdx + 1} of 7: ${STAGES[stageIdx]?.label}`}</span>
                <Mark kind="finding" title="Finding: this project's own record of the review, not the state's" />
                <span className="ml-2 text-ink-faint">{file.stage.completed ? "The infrastructure was removed." : file.stage.stage === "research" ? "Nobody has visited or assessed this site yet." : "Where this site is in the 7-stage process."}</span>
              </p>
              <div className="mt-1.5 max-w-md"><StageTracker stage={file.stage.stage} completed={file.stage.completed} compact /></div>
            </div>
          )}
          <p className="lf-legend">
            <Mark kind="source" text /> <Mark kind="estimate" text /> <Mark kind="finding" text />
            <span className="ml-2">mark where each item comes from.</span>
          </p>
        </article>

        {/* ---------------- the timeline */}
        <Timeline events={events} today={today} />

        {/* ---------------- a mixed lease: its parts side by side */}
        {file.parts.length > 0 && (
          <section aria-labelledby="parts" className="mt-8">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h2 id="parts" className="display text-[22px] text-ink">What this lease covers</h2>
              <p className="text-[12.5px] text-ink-faint">{file.parts.length} part{file.parts.length === 1 ? "" : "s"}, each with its own status<Mark kind="finding" /></p>
            </div>
            {file.partsNote && <p className="mt-1 text-[13px] text-ink-soft">{file.partsNote}</p>}
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
              {file.parts.map((p) => (
                <li key={p.name} className={`lf-part ${p.tone ? `lf-part-${p.tone}` : ""}`}>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{p.tone === "out" ? "Out of service or left in place" : p.tone === "in" ? "In use or present" : p.tone === "removed" ? "Removed" : p.tone === "unclear" ? "Not settled by the record" : "Part"}</p>
                  <h3 className="text-[15px] font-semibold leading-snug text-ink">{p.name}</h3>
                  <p className="mt-2 text-[11px] uppercase tracking-wide text-ink-faint">Status</p>
                  <p className="text-[14px] font-semibold text-ink">{p.status}{p.lastConfirmed ? <span className="font-normal text-ink-soft"> · last confirmed {p.lastConfirmed}</span> : null}</p>
                  {p.quote && (
                    <figure className="lf-quote mt-2">
                      <blockquote>&ldquo;{p.quote.text}&rdquo;</blockquote>
                      {p.quote.source && <figcaption><a href={p.quote.source.url ? `${p.quote.source.url}${p.quote.source.page ? `#page=${p.quote.source.page}` : ""}` : undefined} target="_blank" rel="noopener" className="text-water underline decoration-water/40 underline-offset-2">{p.quote.source.label}{p.quote.source.page ? `, page ${p.quote.source.page}` : ""} ↗</a></figcaption>}
                    </figure>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ---------------- index and sections */}
        <div className="mt-8 lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-8">
          <FileNav items={sections.map((s) => ({ id: s.id, title: s.title, count: s.count ?? null }))} />
          <div className="min-w-0">
            {sections.map((s, i) => (
              <details key={s.id} id={s.id} className="lf-fold" open={few && s.id === "facts" ? true : undefined}>
                <summary>
                  <span className="lf-fold-title display">{s.title}</span>
                  {s.count != null && <span className="lf-count" title={`${s.count} item${s.count === 1 ? "" : "s"}`}>{s.count}</span>}
                  <span aria-hidden className="lf-chev" />
                  <span className="lf-fold-sum">
                    {s.summary}
                    {s.mark && <Mark kind={s.mark} text plain />}
                  </span>
                </summary>
                <div className="lf-fold-body">{bodies[i]}</div>
              </details>
            ))}
            <SayHere prc={file.prc} />
            {file.after}
          </div>
        </div>
        {file.footer}
      </main>
    </div>
  );
}

export { fmtDate };
