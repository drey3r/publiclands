// Context in the browser. Two ways to ask:
//  - contextAt(lng, lat): any point, answered by a worker that holds the context layers' shapes (fetched the first
//    time anything is asked; nothing before that).
//  - siteContext("leases" | "units", key): a known site, read from the small file joined at build time.
// Neither depends on which layers are switched on.
import { CONTEXT_LAYERS } from "@/layers/registry";
import type { ContextItem } from "@/layers/types";
import { v } from "./config";
import { resolveSite, toItem, type SiteFile } from "./context-shared";

export type ContextAnswer = { items: ContextItem[]; /** The lookup itself, in the worker (ms). */ ms: number; /** Ask to answer, as the page saw it (ms). */ wait: number };

let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, (a: { hits: { layer: string; rel: "in" | "edge"; name: string; url: string | null; text?: string }[]; ms: number }) => void>();

function start(): Worker | null {
  if (worker || typeof Worker === "undefined" || !CONTEXT_LAYERS.length) return worker;
  worker = new Worker(new URL("./context.worker.ts", import.meta.url));
  worker.onmessage = (e) => { const r = waiting.get(e.data.id); waiting.delete(e.data.id); r?.(e.data); };
  worker.postMessage({ type: "init", layers: CONTEXT_LAYERS.map((l) => ({ id: l.id, url: `${location.origin}${v(`/data/reg/${l.id}/${l.context!.file}`)}`, edge: l.context!.edge })) });
  return worker;
}

/** Start fetching the shapes now (e.g. when the pointer first moves over the map), so the first tap is quick too. */
export const warmContext = () => void start();

export function contextAt(lng: number, lat: number): Promise<ContextAnswer> {
  const w = start();
  if (!w) return Promise.resolve({ items: [], ms: 0, wait: 0 });
  const id = ++seq;
  const t0 = performance.now();
  return new Promise((resolve) => {
    waiting.set(id, (a) => resolve({ items: a.hits.map((h) => toItem(h.layer, h.name, h.url, h.rel, h.text)).filter(Boolean) as ContextItem[], ms: a.ms, wait: performance.now() - t0 }));
    w.postMessage({ type: "at", id, x: lng, y: lat });
  });
}

const files = new Map<string, Promise<SiteFile | null>>();
/** The per-site file for a kind of site (fetched once, when first asked). */
export function loadSites(kind: string): Promise<SiteFile | null> {
  let p = files.get(kind);
  if (!p) files.set(kind, (p = fetch(v(`/data/context/${kind}.json`)).then((r) => (r.ok ? (r.json() as Promise<SiteFile>) : null)).catch(() => null)));
  return p;
}
export const siteContext = (kind: string, key: string) => loadSites(kind).then((f) => resolveSite(f, key));
