import { BrowseHeader } from "@/components/sheet/BrowseHeader";

/** The frame every home page shares: a way to the map and to the hub, the title, two sentences, the source. */
export function HomeShell({ title, blurb, source, hub = true, children }: { title: string; blurb: string; source?: string; hub?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <BrowseHeader title={title} hub={hub} />
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-5 text-[15px] leading-relaxed text-ink-soft">
        <h1 className="display text-[34px] leading-tight text-ink">{title}</h1>
        <p className="mt-2 max-w-3xl">{blurb}</p>
        {source && <p className="mt-1 text-[12.5px] text-ink-faint">{source}</p>}
        {children}
      </main>
    </div>
  );
}
