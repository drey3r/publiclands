// The context lookup, off the main thread: holds the simplified shapes of every context layer and answers "which of
// them contain this point". The page sends { type: "init", layers } once (on the first tap), then { type: "at" }.
import { cellFor, makeIndex, sameName, type ContextIndex } from "./context-geom.mjs";

type LayerIn = { id: string; url: string; edge: number };
type Loaded = { id: string; edge: number; index: ContextIndex };
let ready: Promise<Loaded[]> | null = null;

const load = (layers: LayerIn[]) =>
  Promise.all(layers.map(async (l): Promise<Loaded | null> => {
    try {
      const r = await fetch(l.url);
      if (!r.ok) return null;
      return { id: l.id, edge: l.edge, index: makeIndex((await r.json()).features, cellFor(l.edge)) };
    } catch { return null; }
  })).then((x) => x.filter(Boolean) as Loaded[]);

self.onmessage = async (e: MessageEvent) => {
  const m = e.data as { type: "init"; layers: LayerIn[] } | { type: "at"; id: number; x: number; y: number };
  if (m.type === "init") { ready ??= load(m.layers); return; }
  const layers = await (ready ?? Promise.resolve([] as Loaded[]));
  const t0 = performance.now();
  const hits: { layer: string; rel: "in" | "edge"; name: string; url: string | null; text?: string }[] = [];
  for (const L of layers) for (const h of sameName(L.index.at(m.x, m.y, L.edge))) hits.push({ layer: L.id, rel: h.rel, name: String(h.props.a ?? h.props.n ?? ""), url: (h.props.u as string | null) ?? null, text: (h.props.s as string | undefined) ?? undefined });
  (self as unknown as Worker).postMessage({ id: m.id, hits, ms: performance.now() - t0 });
};
