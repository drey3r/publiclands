// Animals and Plants. Switched on, a layer draws only a handful of small creatures once the map is zoomed in
// (lib/creatures, fetched the first time the layer is on). A species' published area is drawn only when that
// species is picked (a creature, a list row, an address), and goes when the selection is cleared.
import type { LayerModule, Manifest } from "../types";
import { declarative } from "../host";

/** The page's state for a species layer: the species picked in it, and whether one is picked in either layer. */
export type SpeciesState = { selected: string | null; any?: boolean };
type Creatures = { sync(on: boolean, selected: string | null, any: boolean): void; destroy(): void };

export function speciesLayer(): LayerModule {
  let base: LayerModule | null = null;
  let creatures: Creatures | null = null;
  let loading = false;
  let was: string | null | undefined;
  const ids = (m: Manifest) => ({ selFill: `${m.id}-sel-fill`, selLine: `${m.id}-sel-line` });
  return {
    async add(ctx) {
      base = declarative(ctx.manifest);
      await base.add(ctx);
    },
    sync(ctx) {
      base?.sync?.(ctx);
      const m = ctx.map, L = ids(ctx.manifest);
      const st = ctx.state<SpeciesState>();
      const sel = st?.selected ?? null;
      const on = ctx.on();
      // Nothing is drawn for a species until it is picked: then its area alone, in the theme's species colour.
      for (const id of [L.selFill, L.selLine]) if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", on && sel ? "visible" : "none");
      if (sel !== was) {
        was = sel;
        for (const id of [L.selFill, L.selLine]) if (m.getLayer(id)) m.setFilter(id, ["==", ["get", "id"], sel ?? ""]);
      }
      // The creatures (animals that move, plants that stand and sway): fetched once the layer is first on.
      if (!creatures && on && !loading) {
        loading = true;
        import("@/lib/creatures/onmap").then((x) => { creatures = x.creaturesOn(ctx); loading = false; ctx.resync(); }).catch((e) => { loading = false; console.warn("[creatures]", e); });
      }
      creatures?.sync(on, sel, !!st?.any);
    },
    destroy() { creatures?.destroy(); },
    hits: [],
  };
}
