// Builds the file for a lease from the public data alone: the State Lands Commission lease record, this map's
// estimates, Commission records linked to the lease, a case study and "What the records show" where they exist.
import Link from "next/link";
import { KindIcon } from "@/components/KindIcon";
import { ScoreRing, WhatDot, whatLabel } from "@/components/ui";
import { ABOUT_URL, CSLC_URL, DISCLAIMER } from "@/lib/config";
import { pageUrl, type Review } from "@/lib/review";
import type { SourcedRecord } from "@/lib/records-merge";
import type { DataMeta, FullLease, Inferred, KindKey } from "@/lib/types";
import { Cite, H3, Mark, Note, Rows } from "./parts";
import { fmtDate, section, type Block, type FileEvent, type LeaseFile } from "./model";

const iconKind = (l: FullLease): KindKey | null => {
  const k = l.derived.categoryKey, t = l.derived.typeKey;
  return k === "infra" && t !== "other" ? t : k === "roads" || k === "shore" ? k : /oil & gas lease|compensatory agreement/i.test(l.facts.typeOfLease ?? "") ? "oilgas" : null;
};

/**
 * What a Commission item did, read from the words of its own title (older index titles end in the action:
 * "… R/W AMENDMENT"). Newer titles carry no action word; those stay plain records.
 */
export function actionOf(title: string): { label: string; key: boolean } | null {
  const t = title.toUpperCase();
  if (/\bQUITCLAIM|\bTERMINAT/.test(t)) return { label: "Termination or quitclaim", key: true };
  if (/\bAMEND/.test(t)) return { label: "Amendment", key: true };
  if (/\bASSIGN/.test(t)) return { label: "Assignment", key: true };
  if (/\bRENEW/.test(t)) return { label: "Renewal", key: true };
  if (/\bRENT (REVISION|REVIEW)|REVISION OF RENT/.test(t)) return { label: "Rent revision", key: false };
  return null;
}

const itemOf = (r: { item?: string | number | null; pages?: string | number | null }) =>
  [r.item != null && r.item !== "" ? `Item ${r.item}` : null, r.pages != null && r.pages !== "" ? `pages ${r.pages}` : null].filter(Boolean).join(" · ");

/** Commission records as timeline events: an action named in the item's title is a key event; the rest wait behind the control. */
export function recordEvents(records: SourcedRecord[]): FileEvent[] {
  return records.filter((r) => r.date).map((r) => {
    const a = actionOf(r.title);
    return { date: r.date!.slice(0, 10), kind: a ? "action" : "record", key: !!a?.key, label: a?.label ?? "Commission item", what: [r.title], links: [{ label: itemOf(r) || "Open the record", url: r.url }], mark: "source", more: { href: "#commission", label: "All records" } } as FileEvent;
  });
}
/** The dated quotes of "What the records show" as timeline events. */
export function reviewEvents(review: Review | null): FileEvent[] {
  return (review?.evidence ?? []).filter((e) => e.date).map((e) => ({
    date: e.date!.slice(0, 10), kind: "status", key: true, label: review!.finding.value.length > 44 ? `${review!.finding.value.slice(0, 42).replace(/\s+\S*$/, "")}…` : review!.finding.value, what: [`${review!.finding.kind}: ${review!.finding.value}`],
    quotes: [{ text: e.quote, source: { label: e.label, url: e.url, page: e.page } }], links: e.url ? [{ label: e.label, url: e.url }] : [], mark: "finding", more: { href: "#records-show", label: "Status and evidence" },
  }));
}
/** "What the records show": the finding, its summary, and each quote with its page. */
export function reviewBlock(review: Review): Block {
  return (q) => (
  <div id="records-show" className="scroll-mt-28">
    <H3>{review.heading}<Mark kind="finding" text title="Finding: what this project read in the Commission's records, with each quote and its page" /></H3>
    <p className="text-[12.5px] text-ink-faint">{review.finding.kind}</p>
    <p className="text-[18px] font-semibold leading-snug text-ink">{review.finding.value}</p>
    <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink">{review.finding.summary}</p>
    {review.whatWasThere && <p className="mt-2 text-[13.5px] text-ink-soft"><b className="text-ink">What was there:</b> {review.whatWasThere}</p>}
    {review.evidence.map((e, i) => <div key={i}>{q.block(e.quote, { label: e.label, url: e.url, page: e.page })}</div>)}
    {(review.method || review.readOn) && <Note>{review.method}{review.readOn ? ` Read ${fmtDate(review.readOn)}.` : ""}</Note>}
  </div>
);
}

/** Commission staff reports and meeting items for a lease (Source data), newest first. */
export function recordsBlock(records: SourcedRecord[], hint: { minuteItem: string | null; lastApproval: string | null } | null): Block {
  return () => (
    <div id="commission" className="scroll-mt-28">
      <H3>Commission records<Mark kind="source" text title="Source data: State Lands Commission staff reports and meeting items" /></H3>
      {records.length ? (
        <>
          <ol className="divide-y divide-line rounded-xl border border-line bg-paper">
            {records.map((r) => (
              <li key={r.url} className="grid grid-cols-1 gap-x-3 px-3 py-2 text-[13px] sm:grid-cols-[100px_1fr]">
                <span className="tabular-nums text-ink-faint">{fmtDate(r.date) ?? "Undated"}</span>
                <span className="min-w-0">
                  <a href={r.url} target="_blank" rel="noopener" className="font-medium text-water underline decoration-water/40 underline-offset-2">{r.title} ↗</a>
                  <span className="block text-[11.5px] text-ink-faint">{itemOf(r)}</span>
                </span>
              </li>
            ))}
          </ol>
          <Note>Staff reports and meeting items for this lease, newest first.</Note>
        </>
      ) : (
        <div className="rounded-xl border border-line bg-paper p-3.5 text-[13px] text-ink-soft">
          <p className="text-ink">No Commission records linked here yet.</p>
          {hint && (
            <p className="mt-1">
              The layer points to Commission minute item {hint.minuteItem ?? "(none listed)"}
              {hint.lastApproval ? ` from ${fmtDate(hint.lastApproval)}` : ""}. Useful next records: the original lease file, the staff report for that meeting, and any removal or abandonment conditions.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function baseFile(l: FullLease, meta: DataMeta, { review, records, near }: { review: Review | null; records: SourcedRecord[]; near: { o: FullLease; d: number }[] }): LeaseFile {
  const cs = l.caseStudy;
  const ik = iconKind(l);
  const today = new Date().toISOString().slice(0, 10);
  const prcQ = encodeURIComponent(l.prc);

  // ---------------- cover
  const badges: LeaseFile["badges"] = [];
  if (l.completed) badges.push({ text: "Completed", tone: "sage" });
  if (l.derived.firstTarget) badges.push({ text: "Candidate for review", tone: "clay", title: meta.methods.candidates });
  if (l.prcFlag) badges.push({ text: `Unusual PRC: ${l.prcFlag}`, tone: "quiet", title: l.prcFlag });

  const summary: LeaseFile["summary"] = [];
  if (cs) summary.push({ text: cs.summary, mark: "finding" });
  else if (review) summary.push({ text: `${review.finding.value}. ${review.finding.summary}`, mark: "finding" });
  if (!cs && l.facts.improvements) summary.push({ lead: "What's authorized there:", text: l.facts.improvements, mark: "source" });
  if (!cs && !review && !l.facts.improvements) summary.push({ text: "The lease record does not say what is authorized here.", mark: "source" });
  const began = l.facts.leaseStart ? fmtDate(l.facts.leaseStart) : null;
  const ends = l.facts.expiration ? `${l.facts.expiration.slice(0, 10) < today ? "expired" : "expires"} ${fmtDate(l.facts.expiration)}` : null;
  if (began || ends)
    summary.push({ text: began && ends ? `The current term began ${began} and ${ends}.` : began ? `The current term began ${began}; no expiration is on file.` : `The term ${ends}.`, mark: "source" });
  else summary.push({ text: "No term dates are on file.", mark: "source" });

  const keyFacts: LeaseFile["keyFacts"] = [
    { label: "What it is", value: whatLabel(l.derived.typeKey, l.derived.categoryKey), href: "#estimates", mark: "estimate" },
    { label: "State lease type", value: l.facts.typeOfLease ?? "Not on file", href: "#layer-facts", mark: "source" },
    { label: "Record status", value: l.facts.recordStatus ?? "Not on file", note: "the record's status in the layer, not whether it is in use", href: "#layer-facts", mark: "source" },
    { label: "Current term began", value: fmtDate(l.facts.leaseStart) ?? "Not on file", href: "#layer-facts", mark: "source" },
    { label: "Expires", value: l.facts.expiration ? fmtDate(l.facts.expiration)! : "None on file", href: "#layer-facts", mark: "source" },
    { label: "Last Commission approval", value: fmtDate(l.facts.lastSlcApproval) ?? "Not on file", href: "#layer-facts", mark: "source" },
    { label: "Commission records", value: records.length ? `${records.length} linked` : "None linked yet", href: "#records", mark: "source" },
  ];
  if (review) keyFacts.splice(1, 0, { label: "What the records show", value: review.finding.value, href: "#records-show", mark: "finding" });

  // ---------------- events
  const events: FileEvent[] = [];
  if (l.eraFromPrc) events.push({ date: String(l.eraFromPrc.year), kind: "start", key: true, label: "Original issue (estimated)", what: [`Estimated original issue: about ${l.eraFromPrc.year} (${l.eraFromPrc.value}).`, `Why: ${l.eraFromPrc.reason}`], mark: "estimate", more: { href: "#estimates", label: "Our estimates" } });
  if (l.facts.leaseStart) events.push({ date: l.facts.leaseStart.slice(0, 10), kind: "start", key: true, label: "Current term began", what: ["The current lease term began, per the lease record."], mark: "source", more: { href: "#layer-facts", label: "Facts from the lease record" } });
  if (l.facts.lastSlcApproval && l.facts.lastSlcApproval !== l.facts.leaseStart && !records.some((r) => r.date === l.facts.lastSlcApproval!.slice(0, 10)))
    events.push({ date: l.facts.lastSlcApproval.slice(0, 10), kind: "action", key: true, label: "Last Commission approval", what: [`Last Commission approval on the lease record${l.facts.minuteItem ? `, minute item ${l.facts.minuteItem}` : ""}.`], mark: "source", more: { href: "#layer-facts", label: "Facts from the lease record" } });
  if (l.facts.expiration) {
    const past = l.facts.expiration.slice(0, 10) < today;
    events.push({ date: l.facts.expiration.slice(0, 10), kind: "deadline", key: true, label: past ? "Term expired" : "Term expires", what: [`The lease record gives this expiration date.${past ? " The record is still in the active layer." : ""}`], mark: "source", more: { href: "#layer-facts", label: "Facts from the lease record" } });
  }
  for (const m of cs?.milestones ?? []) events.push({ date: m.date, kind: "status", key: true, label: m.event.length > 46 ? `${m.event.slice(0, 44).replace(/\s+\S*$/, "")}…` : m.event, what: [m.event, ...(m.source ? [`Source: ${m.source}`] : [])], mark: "finding", more: { href: "#case-study", label: "Case study" } });
  events.push(...recordEvents(records), ...reviewEvents(review));

  const file: LeaseFile = {
    prc: l.prc, title: cs?.title ?? l.name, place: l.facts.location, badges,
    lessee: l.lessee && (
      <p id="lessee" className="mt-2 text-[14px] leading-relaxed text-ink">
        <span className="text-ink-faint">Lessee: </span>
        <span className="font-semibold">{l.lessee.value}</span>
        <Mark kind="source" text title="Source data: the lessee as named by the State Lands Commission in the item cited" />
        <span className="block text-[12px] text-ink-faint">
          From the{" "}
          <a href={l.lessee.source.url} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-2 hover:text-ink">
            Commission meeting of {fmtDate(l.lessee.source.date)}{l.lessee.source.item ? `, item ${l.lessee.source.item}` : ""}
          </a>{" "}
          ({l.lessee.source.label}): the newest item on file that names this lease. A later assignment may not appear yet.
        </span>
      </p>
    ),
    icon: ik ? <KindIcon k={ik} size={30} /> : <WhatDot t={l.derived.typeKey} k={l.derived.categoryKey} className="!h-4 !w-4" />,
    what: { text: whatLabel(l.derived.typeKey, l.derived.categoryKey), mark: "estimate", title: `Why: ${l.category.reason}` },
    score: l.score.value,
    summary, keyFacts,
    stage: { stage: l.stage, completed: l.completed },
    map: { points: l.points ?? [[l.lng, l.lat]], t: l.derived.typeKey },
    backHref: `/?prc=${prcQ}`, flyHref: `/?prc=${prcQ}&fly=1`,
    events, parts: [], sections: [],
    fixture: meta.fixture,
    after: (
      <>
        <section className="mt-8 rounded-2xl bg-primary p-5 text-on-primary sm:p-6" aria-labelledby="help">
          <h2 id="help" className="display text-[22px]">{l.completed ? "How this one was resolved" : "The official record"}</h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-paper/80">
            {l.completed
              ? "The sources above document how this lease's facilities were removed. Official records are with the State Lands Commission."
              : "Official records for this lease are with the State Lands Commission. How this map reads them is on the About page."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={CSLC_URL} className="rounded-full bg-paper px-4 py-2 text-[13px] font-semibold text-ink hover:bg-sand">State Lands Commission</a>
            <a href={ABOUT_URL} className="rounded-full border border-paper/40 px-4 py-2 text-[13px] font-semibold text-paper hover:border-paper">About and methodology</a>
          </div>
        </section>
        {near.length > 0 && (
          <section className="mt-8" aria-labelledby="near">
            <h2 id="near" className="display text-[20px] text-ink">Nearby lease sites</h2>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {near.map(({ o, d }) => (
                <li key={o.prc}>
                  <Link href={`/lease/${encodeURIComponent(o.prc)}`} className="card flex items-center gap-3 p-3 hover:border-sage">
                    <ScoreRing s={o.score.value} size={30} />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold text-ink">{o.name}</span>
                      <span className="text-[12px] text-ink-faint">PRC {o.prc} · {whatLabel(o.derived.typeKey, o.derived.categoryKey)}<Mark kind="estimate" plain /> · {d < 1 ? "<1" : Math.round(d)} km</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </>
    ),
    footer: (
      <footer className="mt-10 border-t border-line pt-4 text-[11px] leading-relaxed text-ink-faint">
        <p className="text-ink-soft">{meta.source.label}.</p>
        <p>{meta.source.completeness}</p>
        <p>Map: © OpenMapTiles © OpenStreetMap contributors via OpenFreeMap. Terrain: AWS Terrain Tiles.</p>
        <p className="mt-1 font-medium text-ink-soft">{DISCLAIMER} <a href="/disclaimers" className="underline underline-offset-2 hover:text-ink">Disclaimers</a></p>
      </footer>
    ),
  };

  // ---------------- Status and evidence: the case study, "candidate for review", what the records show
  if (cs || l.derived.firstTarget || review) {
    const s = section(file, "status");
    s.mark = cs || review ? "finding" : "estimate";
    s.summary = review ? review.finding.value : cs ? (l.completed ? "Case study: completed" : "Case study") : `Candidate for review: the lease record says “${l.derived.stateText}”`;
    s.count = (review?.evidence.length ?? 0) + (cs?.sources.length ?? 0) + (l.derived.firstTarget ? 1 : 0);
    if (review) s.blocks.push(reviewBlock(review));
    if (cs)
      s.blocks.push(() => (
        <div id="case-study" className="scroll-mt-28">
          <H3>Case study<Mark kind="finding" text /></H3>
          <p className="text-[14.5px] leading-relaxed text-ink">{cs.summary}</p>
          {cs.layerCaveat && <p className="mt-2 text-[13px] text-ink-soft"><b>Note on the data:</b> {cs.layerCaveat}</p>}
          {cs.milestones.length > 0 && (
            <ol className="mt-3 space-y-1.5 border-l-2 border-sage pl-3.5">
              {cs.milestones.map((m) => (
                <li key={m.date + m.event} className="text-[13px]">
                  <span className="font-semibold tabular-nums text-ink">{fmtDate(m.date)}</span> <span className="text-ink-soft">{m.event}</span>
                  {m.source && <span className="block text-[11.5px] text-ink-faint">Source: {m.source}</span>}
                </li>
              ))}
            </ol>
          )}
        </div>
      ));
    if (l.derived.firstTarget)
      s.blocks.push((q) => (
        <div id="candidate" className="scroll-mt-28">
          <H3>Candidate for review<Mark kind="estimate" text title="Estimate: this map assigns it; the State Lands Commission does not" /></H3>
          <p className="text-[14.5px] leading-relaxed text-ink">
            The lease&apos;s own description, written by the State Lands Commission, uses the word <b>&ldquo;{l.derived.stateText}&rdquo;</b>:
          </p>
          {l.facts.improvements && q.block(l.facts.improvements, { label: "Lease record, What's authorized there" })}
          <Note>
            Why it&apos;s listed: {meta.candidates.find((c) => c.prc === l.prc)?.reason}. This map assigns &ldquo;candidate for review&rdquo;; the State Lands Commission does not. It is a reading list, not a finding: the record may already account for these facilities.
          </Note>
        </div>
      ));
  }

  // ---------------- Facts from the records: the lease record (verbatim) and this map's estimates
  const facts: [string, string | null][] = [
    ["Lease or permit", l.facts.leaseOrPermit],
    ["State lease type", l.facts.typeOfLease],
    ["Location", l.facts.location],
    ["What's authorized there", l.facts.improvements],
    ["Current term began", fmtDate(l.facts.leaseStart)],
    ["Expires", l.facts.expiration ? fmtDate(l.facts.expiration) : "None on file"],
    ["Last Commission approval", fmtDate(l.facts.lastSlcApproval)],
    ["Minute item", l.facts.minuteItem],
    ["Record status in layer", l.facts.recordStatus],
  ];
  const inferred: [string, Inferred<unknown> | null][] = [
    ["Category", l.category],
    l.kinds ? ["Infrastructure kinds", { ...l.kinds, value: l.kinds.value.map((v, i) => (i === 0 ? `${v} (primary)` : v)).join(" · ") }] : ["Infrastructure type", l.likelyType],
    ["Era (current term)", l.era],
    ["Estimated original issue", l.eraFromPrc ? { ...l.eraFromPrc, value: `~${l.eraFromPrc.year} (${l.eraFromPrc.value})` } : null],
    ["Renewed legacy lease", { ...l.renewedLegacy, value: l.renewedLegacy.value ? "Likely yes" : "No" }],
    ["Region", l.region],
    ["County", l.derived.county],
    ["Waterbody", l.derived.waterbody],
  ];
  const onFile = facts.filter(([, v]) => v && v !== "None on file").length;
  const fs = section(file, "facts");
  fs.summary = `${onFile} of ${facts.length} fields on file in the lease record; ${inferred.filter(([, v]) => v).length + 1} estimates by this map`;
  fs.count = onFile;
  fs.blocks.push(() => (
    <div id="layer-facts" className="scroll-mt-28">
      <H3>Facts from the lease record<Mark kind="source" text /></H3>
      <Rows rows={facts.map(([k, v]) => ({ k, v: v ?? <span className="text-ink-faint">Not on file</span> }))} />
      <Note>Verbatim from the State Lands Commission GIS layer (whitespace cleaned). “Active” is the record status in this layer. It does not mean the infrastructure is in use.</Note>
    </div>
  ));
  fs.blocks.push(() => (
    <div id="estimates" className="scroll-mt-28">
      <H3>Our estimates<Mark kind="estimate" text /></H3>
      <Rows
        dashed
        rows={[
          ...inferred.map(([k, v]) => ({
            k,
            v: v ? <><span>{String(v.value)}</span><span className="block text-[11.5px] text-ink-faint">Why: {v.reason}</span></> : <span className="text-ink-faint">Can&apos;t tell from the record</span>,
          })),
          {
            k: "Screen score", id: "screen-score",
            v: (
              <>
                <span>{l.score.value ?? "Not scored"}</span>
                {l.score.why.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{l.score.why.map((w) => <span key={w} className="rounded-full bg-sand px-2 text-[11px] text-ink-soft">{w}</span>)}</span>}
                <span className="mt-1 block text-[11.5px] text-ink-faint">Means “read this file first”. It is not a finding about the lessee.</span>
              </>
            ),
          },
        ]}
      />
      <Note>Estimated by this map, not stated in the record. Each shows its reason.</Note>
      <details className="mt-2 text-[12px] text-ink-soft">
        <summary className="cursor-pointer text-ink-faint">How these are estimated</summary>
        <ul className="mt-2 space-y-1.5">{Object.entries(meta.methods).map(([k, v]) => <li key={k}><b className="text-ink">{k}</b>: {v}</li>)}</ul>
      </details>
    </div>
  ));

  // ---------------- All records
  const rs = section(file, "records");
  const docs = review?.documents ?? [];
  rs.count = records.length + (cs?.sources.length ?? 0);
  rs.summary = records.length
    ? `${records.length} Commission record${records.length === 1 ? "" : "s"}${records[0].date ? `, newest ${fmtDate(records[0].date)}` : ""}`
    : cs?.sources.length ? `${cs.sources.length} source${cs.sources.length === 1 ? "" : "s"} for the case study` : "No documents gathered for this site yet";
  rs.mark = "source";
  rs.blocks.push(recordsBlock(records, { minuteItem: l.facts.minuteItem, lastApproval: l.facts.lastSlcApproval }));
  if (docs.length && !records.length)
    rs.blocks.push(() => (
      <div>
        <H3>Staff reports read<Mark kind="source" text /></H3>
        <ul className="space-y-1 text-[13px]">
          {docs.map((d) => (
            <li key={d.url}><span className="tabular-nums text-ink-faint">{fmtDate(d.date) ?? "Undated"}{d.item ? ` · Item ${d.item}` : ""}</span> <a href={pageUrl(d.url, null)} target="_blank" rel="noopener" className="text-water underline decoration-water/40 underline-offset-2">{d.title} ↗</a></li>
          ))}
        </ul>
      </div>
    ));
  if (cs?.sources.length)
    rs.blocks.push(() => (
      <div>
        <H3>Case study sources<Mark kind="finding" text /></H3>
        <ul className="space-y-1 text-[13px]">
          {cs.sources.map((s) => <li key={s.url}><Cite s={{ label: s.label, url: s.url }} /></li>)}
        </ul>
      </div>
    ));
  return file;
}
