// The moving animals on the map (Part 4 of the living-map build fills this in). Until then: nothing is drawn.
import type { Ctx } from "@/layers/types";

export function creaturesOn(_ctx: Ctx) {
  return { sync(_on: boolean, _selected: string | null, _moving: boolean) {}, destroy() {} };
}
