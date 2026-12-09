// One-click views ("Quick view"): which rows of the layer stack each turns on. A layer not named is off; "default"
// is whatever the manifests say; "all" is every row.
import { OG_FRAME } from "@/lib/oilgas";
import { STACK, type OnState } from "./registry";

export type PresetDef = { key: string; label: string; on: string[] | "default" | "all"; openOnly?: boolean; frame?: [number, number, number, number] };
export const PRESETS: PresetDef[] = [
  { key: "default", label: "Lands and leases", on: "default" },
  { key: "leases", label: "Leases only", on: ["leases"] },
  { key: "public", label: "Public lands only", on: ["state", "federal", "local"] },
  { key: "parks", label: "Parks only", on: ["state", "federal", "local"], openOnly: true },
  { key: "state", label: "State lands only", on: ["state"] },
  // Turns the family on and frames the coast (Point Conception to Huntington Beach).
  { key: "oilgas", label: "Oil & gas", on: ["leases", "oilgas", "waters"], frame: OG_FRAME },
  { key: "everything", label: "Everything", on: "all" },
];
/** The stack a preset shows. */
export const presetOn = (p: PresetDef): OnState => Object.fromEntries(STACK.map((l) => [l.id, p.on === "all" ? true : p.on === "default" ? l.defaultOn : p.on.includes(l.id)]));
