import "server-only";
import ids from "@/lib/creatures/ids.json";
import { ANIMALS } from "@/lib/creatures/studio/animals.js";
import { PLANTS } from "@/lib/creatures/studio/plants.js";
import { speciesData } from "./species-server";
import { chips } from "./species";

/** One tile of the species home: the studio's roster entry joined to the map's species data, where it has any. */
export type RosterJoin = { sid: string; /** The map's species id (its page address); the studio's own id where the map's list does not show it. */ id: string; kind: "animal" | "plant"; inData: boolean; tier: number; status: string; area: boolean };

const tierOf = (codes: string[]) => (codes.some((c) => ["SE", "SE1", "SE2", "FE"].includes(c)) ? 1 : codes.some((c) => ["ST", "FT"].includes(c)) ? 2 : codes.some((c) => ["SC", "SR", "FPE", "FPT", "FC"].includes(c) || c.startsWith("(")) ? 3 : 4);
let cache: RosterJoin[] | null = null;
/** Every animal and plant of the studio's roster (225 and 305), joined to the species data by id. */
export function roster(): RosterJoin[] {
  if (cache) return cache;
  const { list } = speciesData();
  const toStudio = ids as Record<string, string>;
  const byStudio = new Map(list.map((s) => [toStudio[s.id] ?? s.id, s]));
  const one = (r: { id: string; tier: number; state?: string | null; federal?: string | null }, kind: "animal" | "plant"): RosterJoin => {
    const s = byStudio.get(r.id);
    if (!s || (s.k === "a") !== (kind === "animal")) return { sid: r.id, id: r.id, kind, inData: false, tier: 4, status: [r.state, r.federal].filter(Boolean).join(" · ") || "No current status", area: false };
    const c = chips(s);
    return { sid: r.id, id: s.id, kind, inData: true, tier: tierOf(c.map((x) => x.code)), status: c.map((x) => x.code).join(" · "), area: !!s.rung };
  };
  cache = [...ANIMALS.map((a) => one(a, "animal")), ...PLANTS.map((p) => one(p, "plant"))];
  return cache;
}
/** A roster entry the map's list does not show (delisted only): its page is the simple one. */
export const rosterOnly = (id: string) => { const j = roster().find((r) => r.id === id && !r.inData); if (!j) return null; const rec = [...ANIMALS, ...PLANTS].find((r) => r.id === j.sid)!; return { ...j, common: rec.common, sci: rec.sci, category: rec.category ?? "" }; };
