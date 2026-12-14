// The moving sea and the clouds share one animation ticker (lib/ambience.ts). The ocean layer starts it once the map
// has first rested; the clouds layer is its switch.
import type { Map as MLMap } from "maplibre-gl";
import { addAmbience, type Ambience } from "@/lib/ambience";
import { CLOUDS_URL, OCEAN_URL } from "@/lib/config";
import type { Ctx } from "./types";

const made = new WeakMap<MLMap, Ambience>();
export const CLOUDS = "clouds";
export const ambienceOf = (m: MLMap) => made.get(m) ?? null;
export function startAmbience(ctx: Ctx): Ambience {
  let a = made.get(ctx.map);
  if (a) return a;
  a = addAmbience(ctx.map, { clouds: ctx.on(CLOUDS), cloudsUrl: CLOUDS_URL, oceanUrl: OCEAN_URL, onClouds: (t) => ctx.emit("clouds:time", t), quality: ctx.quality() });
  made.set(ctx.map, a);
  // For the browser checks: in development, and on any build opened with ?debug in the address (as window.__map is).
  if (process.env.NODE_ENV !== "production" || new URLSearchParams(location.search).has("debug")) (window as unknown as { __ambience: Ambience }).__ambience = a;
  return a;
}
export function stopAmbience(m: MLMap) {
  made.get(m)?.destroy();
  made.delete(m);
}
