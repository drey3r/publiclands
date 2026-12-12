import Link from "next/link";
import { ABOUT_URL } from "@/lib/config";

/** The frame every home page shares: a way to the map and to the hub, the title, two sentences, the source. */
export function HomeShell({ title, blurb, source, hub = true, children }: { title: string; blurb: string; source?: string; hub?: boolean; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-cream/95 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-4">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:border-ink-soft sm:min-h-0 sm:py-1.5">← Map</Link>
        {hub && <Link href="/explore" className="inline-flex min-h-11 items-center rounded-full border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:border-ink-soft sm:min-h-0 sm:py-1.5">Explore</Link>}
        <nav className="ml-auto hidden gap-3 text-[13px] font-medium text-ink-soft sm:flex">
          <a href={ABOUT_URL} className="hover:text-ink">About</a>
          <a href="/disclaimers" className="hover:text-ink">Disclaimers</a>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-7 text-[15px] leading-relaxed text-ink-soft">
        <h1 className="display text-[34px] leading-tight text-ink">{title}</h1>
        <p className="mt-2 max-w-3xl">{blurb}</p>
        {source && <p className="mt-1 text-[12.5px] text-ink-faint">{source}</p>}
        {children}
      </main>
    </div>
  );
}
