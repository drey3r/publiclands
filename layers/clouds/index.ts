// Live cloud cover drifting over the state (Open-Meteo via /api/clouds), with an illustrative marine layer.
import { ambienceOf, startAmbience } from "../_ambience";
import type { LayerModule } from "../types";

const clouds: LayerModule = {
  add: (ctx) => void startAmbience(ctx),
  sync: (ctx) => ambienceOf(ctx.map)?.setClouds(ctx.on()),
};
export default clouds;
