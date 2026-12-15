// Small pieces of the lease file page: the quiet data mark, a citation, a quote printed once, fact rows.
import type { ReactNode } from "react";
import { LABEL_TEXT, LABEL_TITLE, type LabelKind } from "@/components/ui";
import { pageHref, sameQuote, type QuoteBook, type Src } from "./model";

/**
 * The three data labels, quiet: one small shape per item (dot = Source data, ring = Estimate, diamond = Finding),
 * linked to its explanation on the About page. `text` spells the label out next to it.
 */
export function Mark({ kind, text = false, title, plain = false }: { kind: LabelKind; text?: boolean; title?: string; /** Not a link (inside another link). */ plain?: boolean }) {
  const inner = (
    <>
      <span aria-hidden className="lf-mark-shape" />
      {text ? <span className="lf-mark-text">{LABEL_TEXT[kind]}</span> : <span className="sr-only">{LABEL_TEXT[kind]}</span>}
    </>
  );
  if (plain) return <span title={title ?? LABEL_TITLE[kind]} className={`lf-mark lf-mark-${kind}`}>{inner}</span>;
  return <a href={`/about#label-${kind}`} title={`${title ?? LABEL_TITLE[kind]} (what this label means)`} className={`lf-mark lf-mark-${kind}`}>{inner}</a>;
}

export function Cite({ s, lead }: { s: Src; lead?: string }) {
  const u = pageHref(s);
  const text = `${s.label}${s.page ? `, page ${s.page}` : ""}`;
  return (
    <span className="text-[12px] text-ink-faint">
      {lead}
      {u ? <a href={u} target="_blank" rel="noopener" className="text-water underline decoration-water/40 underline-offset-2 hover:decoration-water">{text} ↗</a> : text}
    </span>
  );
}

/** The page's quotes, numbered in reading order. A quote is printed in full once; later uses point to it. */
export class Quotes implements QuoteBook {
  private list: { text: string; n: number; section: string; title: string }[] = [];
  private cur = { id: "", title: "" };
  enter(id: string, title: string) { this.cur = { id, title }; }
  find(text: string) {
    const f = this.list.find((x) => sameQuote(x.text, text));
    return f ? { n: f.n, section: f.section, title: f.title } : null;
  }
  get count() { return this.list.length; }
  block(text: string, source: Src | null): ReactNode {
    const seen = this.find(text);
    if (seen) {
      return (
        <p className="lf-quote-ref">
          <a href={`#q${seen.n}`}>Quote {seen.n}</a>
          {seen.section === this.cur.id ? ", above" : <>, under {seen.title}</>}
          {source?.page ? <span> (page {source.page})</span> : null}
        </p>
      );
    }
    const n = this.list.length + 1;
    this.list.push({ text, n, section: this.cur.id, title: this.cur.title });
    return (
      <figure id={`q${n}`} className="lf-quote">
        <blockquote>&ldquo;{text}&rdquo;</blockquote>
        <figcaption>
          <span className="lf-quote-n">Quote {n}</span>
          {source && <Cite s={source} />}
        </figcaption>
      </figure>
    );
  }
}

/** Label and value rows. */
export function Rows({ rows, dashed = false }: { rows: { k: ReactNode; v: ReactNode; id?: string }[]; dashed?: boolean }) {
  return (
    // One grid for the whole table: the label column is as wide as its longest label needs (190 px at most), no wider.
    <dl className={`grid grid-cols-1 gap-x-5 rounded-xl border bg-paper sm:grid-cols-[fit-content(190px)_minmax(0,1fr)] ${dashed ? "border-dashed border-line" : "border-line"}`}>
      {rows.map((r, i) => (
        <div key={i} id={r.id} className={`col-span-full grid scroll-mt-28 grid-cols-subgrid gap-y-0.5 px-3.5 py-2 text-[13.5px] leading-snug ${i ? "border-t border-line" : ""}`}>
          <dt className="text-ink-faint">{r.k}</dt>
          <dd className="min-w-0 text-ink">{r.v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const H3 = ({ children, id }: { children: ReactNode; id?: string }) => <h3 id={id} className="label-caps mb-2 mt-6 scroll-mt-28 first:mt-0">{children}</h3>;
export const Note = ({ children }: { children: ReactNode }) => <p className="mt-2 text-[12px] leading-relaxed text-ink-faint">{children}</p>;
