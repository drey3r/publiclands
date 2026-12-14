// What the app reads about layers: the list, the panel groups, and the address (?layers=, ?ref= and a layer's own
// parameter). The list itself is generated from the folders (registry.gen.ts).
import { MANIFESTS } from "./registry.gen";
import { LEGACY_PANEL, MODULES, SECTIONS, type ContextGroup, type Group, type Manifest, type Module } from "./types";

export { BUILD, PROVENANCE } from "./registry.gen";
export const LAYERS: Manifest[] = [...MANIFESTS].sort((a, b) => a.order - b.order);
export const layerById = (id: string) => LAYERS.find((l) => l.id === id);
export const inGroup = (g: Group) => LAYERS.filter((l) => l.group === g);
/** The layer stack, in panel order. */
export const STACK = inGroup("stack");
/** Layers with a control that is not a stack row. */
export const SIDE = LAYERS.filter((l) => l.group !== "stack" && !l.fixed);
export const urlName = (l: Manifest) => l.urlName ?? l.id;
/** The module of the Layers panel a layer is listed in, and its group inside it. */
export const moduleOf = (l: Manifest): Module => l.module ?? (l.panel ? LEGACY_PANEL[l.panel]?.module : undefined) ?? (l.group === "stack" ? "lands" : "base");
export const sectionOf = (l: Manifest): string | undefined => l.section ?? (l.panel ? LEGACY_PANEL[l.panel]?.section : undefined) ?? (moduleOf(l) === "lands" ? "ownership" : undefined);
/** Every layer with a control, module by module (empty modules are left out), in section order then `order`. */
export const BY_MODULE: { module: Module; layers: Manifest[] }[] = MODULES.map((module) => {
  const secs = (SECTIONS[module] ?? []).map((x) => x.key);
  const rank = (l: Manifest) => { const i = secs.indexOf(sectionOf(l) ?? ""); return i < 0 ? secs.length : i; };
  return { module, layers: LAYERS.filter((l) => !l.fixed && l.group !== "base" && moduleOf(l) === module).sort((a, b) => rank(a) - rank(b) || Number(a.group !== "stack") - Number(b.group !== "stack") || a.order - b.order) };
}).filter((g) => g.layers.length);
/** Layers that answer "what applies here" whether or not they are on. */
export const CONTEXT_LAYERS = LAYERS.filter((l) => l.context);
export const contextGroupOf = (l: Manifest): ContextGroup => l.context?.group ?? "agencies";

export type OnState = Record<string, boolean>;
/** The default view. `reduceMotion`: layers that move (clouds) start off for readers who prefer reduced motion. */
export function defaultsOn(reduceMotion = false): OnState {
  return Object.fromEntries(LAYERS.map((l) => [l.id, l.fixed ? true : l.defaultOn && !(reduceMotion && l.group === "ambient")]));
}

/**
 * The address to layers. ?layers= lists the stack (a name not in the registry is returned in `flags`: "open");
 * ?ref= lists the other switchable layers when they differ from the default; a layer with its own parameter reads that.
 */
export function onFromQuery(sp: URLSearchParams, reduceMotion = false): { on: OnState; flags: Set<string> } {
  const on = defaultsOn(reduceMotion);
  const flags = new Set<string>();
  const raw = sp.get("layers");
  if (raw != null && raw !== "") {
    const names = new Set(raw.split(",").map((x) => x.trim()).filter(Boolean));
    const known = new Set<string>();
    for (const l of STACK) {
      const mine = [urlName(l), ...(l.urlAliases ?? [])];
      on[l.id] = mine.some((n) => names.has(n));
      mine.forEach((n) => known.add(n));
    }
    for (const n of names) if (!known.has(n) && n !== "none") flags.add(n);
  }
  const ref = sp.get("ref");
  const refNames = ref == null ? null : new Set(ref.split(",").map((x) => x.trim()));
  for (const l of SIDE) {
    if (l.urlParam) {
      const val = sp.get(l.urlParam.name);
      on[l.id] = l.urlParam.on != null ? val === l.urlParam.on : val !== l.urlParam.off;
    } else if (refNames) on[l.id] = refNames.has(urlName(l));
  }
  return { on, flags };
}

/** Layers to the address (the reverse of onFromQuery). */
export function onToQuery(next: URLSearchParams, on: OnState, flags: string[] = [], reduceMotion = false) {
  next.set("layers", [...STACK.filter((l) => on[l.id]).map(urlName), ...flags].join(",") || "none");
  const def = defaultsOn(reduceMotion);
  const plain = SIDE.filter((l) => !l.urlParam);
  if (plain.some((l) => !!on[l.id] !== def[l.id])) next.set("ref", plain.filter((l) => on[l.id]).map(urlName).join(",") || "none");
  else next.delete("ref");
  for (const l of SIDE) {
    if (!l.urlParam) continue;
    const val = on[l.id] ? l.urlParam.on : l.urlParam.off;
    if (val == null) next.delete(l.urlParam.name);
    else next.set(l.urlParam.name, val);
  }
}

/** "{name}" over a feature's properties; a missing property leaves nothing. */
export const fill = (t: string, p: Record<string, unknown>) => t.replace(/\{([\w:]+)\}/g, (_, k) => (p[k] == null ? "" : String(p[k]))).trim();
