import { californiaRings } from "@/lib/places-server";

/** California with every item's outline at once; each outline is a link to its card. A drawing, not a map. */
export function AllLocator({ items, label }: { items: { slug: string; name: string; rings: number[][][] }[]; label: string }) {
  const W = 300, H = 340, x0 = -124.9, x1 = -113.9, y0 = 32.2, y1 = 42.2, k = Math.cos((37.2 * Math.PI) / 180);
  const s = Math.min(W / ((x1 - x0) * k), H / (y1 - y0));
  const d = (rs: number[][][], step: number) => rs.map((r) => "M" + r.filter((_, i) => i % step === 0 || i === r.length - 1).map(([x, y]) => `${((x - x0) * k * s).toFixed(1)} ${((y1 - y) * s).toFixed(1)}`).join("L") + "Z").join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} id="home-locator" className="max-w-full shrink-0 overflow-hidden rounded-2xl border border-line bg-[#dfe9ea]">
      <path d={d(californiaRings(), 1)} fill="#f3efe4" stroke="#8a8474" strokeWidth="0.8" />
      {items.map((it) => {
        const pts = it.rings.reduce((n, r) => n + r.length, 0);
        return <a key={it.slug} href={`#card-${it.slug}`} aria-label={it.name}><path d={d(it.rings, Math.max(1, Math.floor(pts / 500)))} fill="#2f5d8a" fillOpacity="0.14" stroke="#2f5d8a" strokeWidth="0.9" strokeLinejoin="round" className="hover:fill-opacity-40"><title>{it.name}</title></path></a>;
      })}
    </svg>
  );
}
