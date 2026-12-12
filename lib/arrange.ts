// Arranging the map: any layer can be made quieter or stronger, and brought in front of the others in its band.
// Normal is the calibrated look and is never touched: a look is a scaling of the layer's own opacities and line
// widths, worked out from what the layer drew before (so Reset restores it exactly).
import { LAYERS, urlName } from "@/layers/registry";

export type Look = "quiet" | "strong";
export type Arrangement = { look: Record<string, Look>; /** Layers brought to the front, the last on top. */ front: string[] };
export const CALIBRATED: Arrangement = { look: {}, front: [] };
export const isCalibrated = (a: Arrangement) => !Object.keys(a.look).length && !a.front.length;

/** What a look does to a layer's own numbers. Names: a quiet layer's are dropped; a strong layer's are placed first. */
export const LOOKS: Record<Look, { opacity: number; width: number; names: number }> = {
  quiet: { opacity: 0.4, width: 0.7, names: 0 },
  strong: { opacity: 1.6, width: 1.5, names: 1 },
};
/** Normal, then Strong, then Quiet, then Normal again. */
export const nextLook = (l: Look | undefined): Look | undefined => (l === undefined ? "strong" : l === "strong" ? "quiet" : undefined);

const byUrl = (n: string) => LAYERS.find((l) => urlName(l) === n || l.id === n)?.id;
/** ?look=state.s,federal.q and ?front=countygov,waterboards */
export function arrangeFromQuery(sp: URLSearchParams): Arrangement | null {
  if (!sp.has("look") && !sp.has("front")) return null;
  const look: Record<string, Look> = {};
  for (const part of (sp.get("look") ?? "").split(",")) {
    const [n, k] = part.split(".");
    const id = byUrl(n);
    if (id && (k === "s" || k === "q")) look[id] = k === "s" ? "strong" : "quiet";
  }
  const front = (sp.get("front") ?? "").split(",").map(byUrl).filter(Boolean) as string[];
  return { look, front };
}
export function arrangeToQuery(next: URLSearchParams, a: Arrangement) {
  const name = (id: string) => { const l = LAYERS.find((x) => x.id === id); return l ? urlName(l) : id; };
  const look = Object.entries(a.look).map(([id, k]) => `${name(id)}.${k === "strong" ? "s" : "q"}`).join(",");
  if (look) next.set("look", look); else next.delete("look");
  if (a.front.length) next.set("front", a.front.map(name).join(",")); else next.delete("front");
}

const KEY = "map:arrange", VIEWS = "map:myviews";
export function savedArrangement(): Arrangement | null {
  try { const a = JSON.parse(localStorage.getItem(KEY) ?? "null"); return a && typeof a.look === "object" && Array.isArray(a.front) ? a : null; } catch { return null; }
}
export function rememberArrangement(a: Arrangement) {
  try { if (isCalibrated(a)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(a)); } catch {}
}
/** A view a person kept on this device: which layers are on, and how they are arranged. */
export type MyView = { name: string; on: string[]; arrange: Arrangement; openOnly?: boolean };
export function myViews(): MyView[] {
  try { const v = JSON.parse(localStorage.getItem(VIEWS) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function saveMyView(v: MyView): MyView[] {
  const all = [...myViews().filter((x) => x.name !== v.name), v].slice(-8);
  try { localStorage.setItem(VIEWS, JSON.stringify(all)); } catch {}
  return all;
}
export function removeMyView(name: string): MyView[] {
  const all = myViews().filter((x) => x.name !== name);
  try { localStorage.setItem(VIEWS, JSON.stringify(all)); } catch {}
  return all;
}

/**
 * A paint value scaled by k (numbers and the outputs of interpolate, step, case and match; a zoom expression stays the
 * outermost one, as the map requires). `max` caps the result (an opacity cannot pass 1).
 */
export function scalePaint(v: unknown, k: number, max = Infinity): unknown {
  if (v == null) return v;
  if (typeof v === "number") return Math.min(max, +(v * k).toFixed(4));
  if (!Array.isArray(v)) return v;
  const [op] = v;
  const out = (x: unknown) => scalePaint(x, k, max);
  if (op === "interpolate" || op === "interpolate-hcl" || op === "interpolate-lab") return [v[0], v[1], v[2], ...v.slice(3).map((x, i) => (i % 2 === 1 ? out(x) : x))];
  if (op === "step") return [v[0], v[1], out(v[2]), ...v.slice(3).map((x, i) => (i % 2 === 1 ? out(x) : x))];
  if (op === "case") return [v[0], ...v.slice(1).map((x, i, a) => (i % 2 === 1 || i === a.length - 1 ? out(x) : x))];
  if (op === "match") return [v[0], v[1], ...v.slice(2).map((x, i, a) => (i % 2 === 1 || i === a.length - 1 ? out(x) : x))];
  if (op === "literal") return v;
  // Any other expression that does not read the zoom: multiplied as a whole.
  return JSON.stringify(v).includes('"zoom"') ? v : max === Infinity ? ["*", k, v] : ["min", max, ["*", k, v]];
}
/** The paint properties a look scales, by kind of style layer: [property, "opacity" | "width"]. */
export const LOOK_PROPS: Record<string, [string, "opacity" | "width"][]> = {
  fill: [["fill-opacity", "opacity"]],
  line: [["line-opacity", "opacity"], ["line-width", "width"]],
  circle: [["circle-opacity", "opacity"], ["circle-stroke-opacity", "opacity"]],
  symbol: [["text-opacity", "opacity"], ["icon-opacity", "opacity"]],
};
