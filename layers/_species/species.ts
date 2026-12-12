// Animals and Plants: one soft area per listed taxon (the best rung found for it), drawn from the manifest. This
// adds what a manifest cannot say: with one species selected, only its area shows, stronger; and, for animals, the
// small moving creatures once the map is zoomed in (lib/creatures, fetched the first time the layer is on).
import type { LayerModule, Manifest } from "../types";
import { declarative } from "../host";

/** The page's state for a species layer. */
export type SpeciesState = { selected: string | null; selectedName?: string | null; /** Animals: the "Moving animals" switch. */ moving?: boolean };
type Creatures = { sync(on: boolean, selected: string | null, moving: boolean): void; destroy(): void };

export function speciesLayer(): LayerModule {
  let base: LayerModule | null = null;
  let creatures: Creatures | null = null;
  let loading = false;
  let was: string | null | undefined;
  const ids = (m: Manifest) => ({ fill: `${m.id}-wash`, line: `${m.id}-line`, selFill: `${m.id}-sel-fill`, selLine: `${m.id}-sel-line` });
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
      // One species selected: the wash goes, its area alone shows, stronger. Otherwise the wash.
      const show = (id: string, yes: boolean) => { if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", on && yes ? "visible" : "none"); };
      show(L.fill, !sel);
      show(L.line, !sel);
      show(L.selFill, !!sel);
      show(L.selLine, !!sel);
      if (sel !== was) {
        was = sel;
        for (const id of [L.selFill, L.selLine]) if (m.getLayer(id)) m.setFilter(id, ["==", ["get", "id"], sel ?? ""]);
      }
      (base?.names?.() as { setOnly(id: string, name: string | null): void } | null)?.setOnly(ctx.id, sel ? st?.selectedName ?? "\u0000" : null);
      // The creatures: animals only, fetched once the layer is first on.
      if (ctx.id !== "species-animals") return;
      if (!creatures && on && !loading) {
        loading = true;
        import("@/lib/creatures/onmap").then((x) => { creatures = x.creaturesOn(ctx); loading = false; ctx.resync(); }).catch((e) => { loading = false; console.warn("[creatures]", e); });
      }
      creatures?.sync(on, sel, st?.moving !== false);
    },
    destroy() { creatures?.destroy(); },
    hits: [],
  };
}
