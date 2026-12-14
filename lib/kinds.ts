// The Infrastructure module: one switch per kind of lease (pipeline, cable…). The switches are part of the lease
// filter (lib/filters.ts: cats, types, oilgas, none), so a kind and a status narrow together and the match count
// reflects both. Every kind on is the same as no filter; no kind on shows no lease.
// "Only" remembers what was on, as lib/modules.ts does for layers.
import { EXPLORE_KINDS, type ExploreKind, type Filters } from "./filters";
import type { CatKey, TypeKey } from "./types";

const INFRA: ExploreKind[] = ["cable", "pipeline", "outfall", "power"];
/** The four kinds read from a lease's text: cable and telecom, pipeline, water and outfall, power. */
export const isInfra = (k: ExploreKind) => INFRA.includes(k);

/** The kinds that are switched on. */
export function kindsOn(f: Filters): Set<ExploreKind> {
  if (f.none) return new Set();
  if (!f.cats.length && !f.types.length && !f.oilgas) return new Set(EXPLORE_KINDS);
  const on = new Set<ExploreKind>();
  for (const t of f.types) if (t !== "other") on.add(t as ExploreKind);
  for (const c of f.cats) { if (c === "infra") { if (!f.types.length) INFRA.forEach((k) => on.add(k)); } else on.add(c as ExploreKind); }
  if (f.oilgas) on.add("oilgas");
  return on;
}
/** The filter with exactly these kinds on. The other filters stay. */
export function withKinds(f: Filters, on: Set<ExploreKind>): Filters {
  // (`none` is left out unless it is set, so a filter with every kind on is equal to the empty filter.)
  const { none: _none, ...g } = f;
  if (on.size === 0) return { ...g, cats: [], types: [], oilgas: false, none: true };
  if (EXPLORE_KINDS.every((k) => on.has(k))) return { ...g, cats: [], types: [], oilgas: false };
  return {
    ...g,
    types: INFRA.filter((k) => on.has(k)) as TypeKey[],
    cats: EXPLORE_KINDS.filter((k) => on.has(k) && !isInfra(k) && k !== "oilgas") as CatKey[],
    oilgas: on.has("oilgas"),
  };
}
/** Is any kind switched off (the module's "filtered" mark). */
export const kindsFiltered = (f: Filters) => kindsOn(f).size < EXPLORE_KINDS.length;

let before: ExploreKind[] | null = null;
let beforeOnly: { only: ExploreKind; was: ExploreKind[] } | null = null;
const one = (on: Set<ExploreKind>, k: ExploreKind) => on.size === 1 && on.has(k);

/** One kind's switch. */
export function toggleKind(f: Filters, k: ExploreKind): Filters {
  beforeOnly = null;
  const on = kindsOn(f);
  if (on.has(k)) on.delete(k); else on.add(k);
  return withKinds(f, on);
}
/** "Only": every other kind off. Pressed again on the same kind: what was on before comes back. */
export function onlyKind(f: Filters, k: ExploreKind): Filters {
  const on = kindsOn(f);
  if (beforeOnly && beforeOnly.only === k && one(on, k)) { const was = beforeOnly.was; beforeOnly = null; return withKinds(f, new Set(was)); }
  // (Reached with nothing to restore, as from a link: a second press shows every kind again.)
  if (one(on, k)) return withKinds(f, new Set(EXPLORE_KINDS));
  beforeOnly = { only: k, was: [...on, k] };
  return withKinds(f, new Set([k]));
}
/** Is this kind the only one on (its button reads "all"). */
export const isOnlyKind = (f: Filters, k: ExploreKind) => one(kindsOn(f), k);
/** The master switch: every kind, or none. Back on, it restores what was on (the first time, everything). */
export function switchKinds(f: Filters, to = kindsOn(f).size === 0): Filters {
  beforeOnly = null;
  const on = kindsOn(f);
  if (!to) { if (on.size) before = [...on]; return withKinds(f, new Set()); }
  if (on.size) return f;
  return withKinds(f, new Set(before?.length ? before : EXPLORE_KINDS));
}
export const allKinds = (f: Filters, to: boolean): Filters => { beforeOnly = null; return withKinds(f, new Set(to ? EXPLORE_KINDS : [])); };
/** Start fresh forgets what the switches remembered. */
export function forgetKinds() { before = null; beforeOnly = null; }
