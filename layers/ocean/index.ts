// The ocean: the sea floor (one smooth depth picture, drawn with the map) and, once the map has first rested, the
// moving water (wave marks from live currents and swell, the surf line, the close-in swell and glints).
import { addSeaFloor } from "@/lib/seafloor";
import { startAmbience, stopAmbience } from "../_ambience";
import type { LayerModule } from "../types";

const ocean: LayerModule = {
  // The sea floor first: the sovereign-lands tint and the wave marks place themselves around it.
  add: (ctx) => void addSeaFloor(ctx.map),
  sync(ctx) {
    if (ctx.rested()) startAmbience(ctx);
  },
  destroy: (ctx) => stopAmbience(ctx.map),
};
export default ocean;
