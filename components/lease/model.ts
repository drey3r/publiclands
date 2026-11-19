// The lease page as a file: a cover, a timeline of dated events, and sections that open. This is the shape the
// page shell draws. lib/lease-extras.ts may add to it (more sections, events and key facts from other data sources).
import type { ReactNode } from "react";
import type { LabelKind } from "@/components/ui";
import type { StageKey, TypeKey } from "@/lib/types";
import { urlKey } from "@/lib/records-merge";

export type Src = { label: string; url?: string | null; page?: number | null };
export type Quote = { text: string; source: Src | null };
/** What an event is, for its marker. "record" is a plain record with nothing else known about it. */
export type EventKind = "start" | "action" | "status" | "removal" | "bond" | "deadline" | "end" | "record";
export type FileEvent = {
  /** yyyy, yyyy-mm or yyyy-mm-dd. */
  date: string;
  kind: EventKind;
  /** Key events are labeled on the timeline; the rest sit behind one control. */
  key: boolean;
  /** Short label on the timeline. */
  label: string;
  /** What happened, as the data words it; one line each. */
  what: string[];
  quotes?: Quote[];
  /** The documents: each opens at its page. */
  links?: Src[];
  mark: LabelKind;
  /** Where the page says more about it. */
  more?: { href: string; label: string };
  /** The date as the record words it, when it is not a plain date ("the late 1980's", "about 2017"). */
  dateLabel?: string;
  /** A date the record sets: already passed, or still coming. */
  state?: "passed" | "coming";
  /** A quiet caveat shown with the event (e.g. the date was found by a script and not yet checked by a person). */
  note?: string;
  /** True when that caveat applies: the marker is drawn with a dashed ring. */
  unchecked?: boolean;
  /** Entries with the same date and the same mergeKey are one event (dates coarser than a day). */
  mergeKey?: string;
};
export type KeyFact = { label: string; value: string; note?: string; href?: string; mark?: LabelKind };
/** One structure under a lease that covers several, with its own status. */
export type Part = { name: string; status: string; lastConfirmed?: string | null; quote?: Quote | null; /** How the part reads: out of service or left in place, in use, removed, or not settled by the record. */ tone?: "out" | "in" | "removed" | "unclear" };
export type Badge = { text: string; tone: "ink" | "clay" | "gold" | "sage" | "quiet"; title?: string };
/** A block of a section's body. It is given the page's quote book, so a quote is printed once and pointed to after. */
export type Block = (q: QuoteBook) => ReactNode;
export type Section = { id: SectionId; title: string; summary: string; count?: number | null; mark?: LabelKind; blocks: Block[] };
export const SECTION_ORDER = ["status", "removal", "facts", "bond", "questions", "records"] as const;
export type SectionId = (typeof SECTION_ORDER)[number];
export const SECTION_TITLE: Record<SectionId, string> = {
  status: "Status and evidence", removal: "Removal terms", facts: "Facts from the records", bond: "Bond and cost", questions: "Open questions", records: "All records",
};

export type LeaseFile = {
  prc: string;
  title: string;
  place: string | null;
  /** A line under the PRC number, e.g. "not in the active lease layer". */
  note?: string | null;
  badges: Badge[];
  lessee: ReactNode | null;
  icon: ReactNode;
  what: { text: string; mark: LabelKind; title?: string } | null;
  score: number | null;
  /** Two or three sentences, each paragraph with its label. */
  summary: { text: string; mark: LabelKind; lead?: string }[];
  keyFacts: KeyFact[];
  stage: { stage: StageKey; completed: boolean } | null;
  map: { points: [number, number][]; t: TypeKey; approximate?: boolean } | null;
  backHref: string;
  flyHref: string | null;
  events: FileEvent[];
  parts: Part[];
  partsNote?: string | null;
  sections: Section[];
  /** Under the sections: the official-record note, nearby leases. */
  after: ReactNode;
  footer: ReactNode;
  fixture?: boolean;
};

export interface QuoteBook {
  /** Entering a section: quotes printed from here on live in it. */
  enter(id: string, title: string): void;
  /** The quote in full the first time; a pointer to it afterwards. */
  block(text: string, source: Src | null): ReactNode;
  find(text: string): { n: number; section: string; title: string } | null;
}

const norm = (s: string) => s.toLowerCase().replace(/[“”"'’‘]/g, "").replace(/\s+/g, " ").trim();
/** Same quote: the same words, or one a cut of the other. */
export function sameQuote(a: string, b: string) {
  const x = norm(a), y = norm(b);
  if (x === y) return true;
  const [s, l] = x.length < y.length ? [x, y] : [y, x];
  return s.length >= 60 && l.includes(s);
}

const KIND_RANK: EventKind[] = ["end", "status", "removal", "bond", "deadline", "action", "start", "record"];
const MARK_RANK: LabelKind[] = ["finding", "estimate", "source"];
const docKey = (e: FileEvent) => (e.links?.[0]?.url ? urlKey(e.links[0].url) : e.quotes?.[0] ? norm(e.quotes[0].text) : `${e.kind}|${e.label}`);

/**
 * Entries that share a day become one event (one Commission meeting, one point on the line); entries dated only
 * to a year or month merge when they share a document or a quote. Lines, quotes and links are joined, each kept
 * once. Oldest first.
 */
export function mergeEvents(list: FileEvent[]): FileEvent[] {
  const out = new Map<string, FileEvent>();
  for (const e of list) {
    if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(e.date)) continue;
    const k = e.date.length === 10 ? e.date : `${e.date}|${e.mergeKey ?? docKey(e)}`;
    const have = out.get(k);
    if (!have) { out.set(k, { ...e, what: [...e.what], quotes: [...(e.quotes ?? [])], links: [...(e.links ?? [])] }); continue; }
    for (const w of e.what) if (!have.what.some((x) => norm(x) === norm(w))) have.what.push(w);
    for (const q of e.quotes ?? []) if (!have.quotes!.some((x) => sameQuote(x.text, q.text))) have.quotes!.push(q);
    for (const s of e.links ?? []) if (s.url && !have.links!.some((x) => x.url && urlKey(x.url) === urlKey(s.url!) && (x.page ?? null) === (s.page ?? null))) have.links!.push(s);
    // The event is named for its key entry; among equals, for the weightier kind.
    if ((e.key && !have.key) || (e.key === have.key && KIND_RANK.indexOf(e.kind) < KIND_RANK.indexOf(have.kind))) { have.kind = e.kind; have.label = e.label; }
    if (MARK_RANK.indexOf(e.mark) < MARK_RANK.indexOf(have.mark)) have.mark = e.mark;
    have.key ||= e.key;
    have.more ??= e.more;
    have.state ??= e.state;
    have.dateLabel ??= e.dateLabel;
    if (e.note && e.note !== have.note) have.note = have.note ? `${have.note} ${e.note}` : e.note;
    have.unchecked ||= e.unchecked;
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function section(file: LeaseFile, id: SectionId): Section {
  let s = file.sections.find((x) => x.id === id);
  if (!s) { s = { id, title: SECTION_TITLE[id], summary: "", blocks: [] }; file.sections.push(s); }
  return s;
}

export const fmtDate = (d: string | null | undefined) => {
  if (!d) return null;
  if (/^\d{4}$/.test(d)) return d;
  if (/^\d{4}-\d{2}$/.test(d)) return new Date(d + "-15T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "short", timeZone: "UTC" });
  if (/^\d{4}-\d{2}-\d{2}/.test(d)) return new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  return d;
};
export const pageHref = (s: Src) => (s.url ? (s.page ? `${s.url}#page=${s.page}` : s.url) : null);
