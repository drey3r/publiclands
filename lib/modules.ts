// The Layers panel's modules (Leases, Lands, Oversight, Nature, Water) as switches: a module's master switch, and "only"
// on one of its layers. Both remember what was on, so switching back restores exactly that, not everything.
// The memory lives here (not in a component), so it survives the panel being collapsed or a phone sheet closed.
import { BY_MODULE, type OnState } from "@/layers/registry";
import type { Manifest, Module } from "@/layers/types";

const before = new Map<Module, string[]>();
const beforeOnly = new Map<Module, { only: string; was: string[] }>();

/**
 * The layers a module's switches act on: its rows of the layer stack. A module's other rows (Oversight's county lines
 * and county names) are options beside them: the master switch, "only", All and None leave them as they are.
 */
export const layersOf = (mod: Module): Manifest[] => { const ls = BY_MODULE.find((g) => g.module === mod)?.layers ?? []; const main = ls.filter((l) => l.group === "stack"); return main.length ? main : ls; };
export const isAside = (mod: Module, id: string) => !layersOf(mod).some((l) => l.id === id);
export const moduleOn = (mod: Module, on: OnState) => layersOf(mod).some((l) => on[l.id]);
/**
 * What a module shows the first time it is switched on: its default layers, else everything in it but designations.
 * Nature comes on whole: Animals, Plants and Critical habitat (its designation is part of the picture there).
 */
const starter = (mod: Module) => {
  const ls = layersOf(mod);
  const d = ls.filter((l) => l.defaultOn);
  // (layersOf has already chosen the rows: a module's stack rows, or all of its rows when it has none, as Water has.)
  return (d.length ? d : ls.filter((l) => mod === "nature" || l.kind !== "designation")).map((l) => l.id);
};
const set = (mod: Module, ids: string[]) => Object.fromEntries(layersOf(mod).map((l) => [l.id, ids.includes(l.id)]));

/** The master switch. Off: remembers what was on. On: restores it (the first time, the module's starting layers). */
export function switchModule(mod: Module, on: OnState, to = !moduleOn(mod, on)): OnState {
  beforeOnly.delete(mod);
  if (!to) {
    const was = layersOf(mod).filter((l) => on[l.id]).map((l) => l.id);
    if (was.length) before.set(mod, was);
    return set(mod, []);
  }
  if (moduleOn(mod, on)) return {};
  const back = (before.get(mod) ?? []).filter((id) => layersOf(mod).some((l) => l.id === id));
  return set(mod, back.length ? back : starter(mod));
}
/** "Only": every other layer of the module off. Pressed again on the same layer: what was on before comes back. */
export function onlyLayer(mod: Module, id: string, on: OnState): OnState {
  const cur = layersOf(mod).filter((l) => on[l.id]).map((l) => l.id);
  const b = beforeOnly.get(mod);
  if (b && b.only === id && cur.length === 1 && cur[0] === id) { beforeOnly.delete(mod); return set(mod, b.was); }
  beforeOnly.set(mod, { only: id, was: cur.includes(id) ? cur : [...cur, id] });
  return set(mod, [id]);
}
/** Is this layer the module's "only" one right now (the button reads "all back"). */
export const isOnly = (mod: Module, id: string, on: OnState) => { const b = beforeOnly.get(mod); const cur = layersOf(mod).filter((l) => on[l.id]); return !!b && b.only === id && cur.length === 1 && cur[0].id === id; };
export const allOf = (mod: Module, to: boolean): OnState => { beforeOnly.delete(mod); return Object.fromEntries(layersOf(mod).map((l) => [l.id, to])); };
/** Start fresh forgets what the switches remembered. */
export function forgetModules() { before.clear(); beforeOnly.clear(); }
