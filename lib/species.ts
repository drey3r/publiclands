// Listed species, as the page reads them: public/data/species.json, built by scripts/species/ from CDFW's two lists
// and the federal sources (DATA_SOURCES.md). Fetched the first time the Species tab or a species card is shown.
import { v } from "./config";

/** One area found for a taxon, by rung of the ladder (1 best). The map shows the lowest rung. */
export type SpeciesArea = { rung: number; label: string; source: string; name: string; url?: string | null; date?: string | null; km2: number; bbox: [number, number, number, number] };
export type Species = {
  id: string;
  /** Common name, as CDFW's list gives it. */
  n: string;
  sci: string;
  /** a animal, p plant */
  k: "a" | "p";
  /** CDFW's group: Invertebrates, Fishes, Amphibians, Reptiles, Birds, Mammals, Plants. */
  g: string;
  /** State status code and date; `sp`: a status that reaches it only in part or through a wider listing. */
  st?: string; sd?: string; sp?: string[];
  fed?: string; fd?: string; fedp?: string[];
  /** State Fully Protected. */
  fp?: 1;
  notes?: string;
  aka?: string[];
  /** USFWS species page id; the listed entity in the federal record's words. */
  ecos?: string; entity?: string;
  photo?: { u: string; t?: string; c: string; l: string; /** the photo is of the species, not this subspecies */ sp?: 1 };
  sum?: string; wiki?: string; inat?: number;
  /** The drawing that stands for it, and where it lives (land, air, freshwater, sea). */
  cr?: string; md?: string;
  rung?: number; label?: string; bbox?: [number, number, number, number]; km2?: number;
  areas?: SpeciesArea[];
  counties?: string[];
  /** On the State's lists with no current listing (kept for the record: no area, no Map button). */
  delisted?: 1;
};

export const STATUS: Record<string, string> = {
  SE: "State endangered", SE1: "State endangered (CESA)", SE2: "State endangered (CESA and NPPA)", ST: "State threatened", SR: "State rare (NPPA)", SC: "State candidate",
  FE: "Federally endangered", FT: "Federally threatened", FPE: "Federally proposed endangered", FPT: "Federally proposed threatened", FC: "Federal candidate", FP: "State fully protected",
  SD: "State delisted", SDR: "State delisted (recovered)", SDE: "State delisted (extinct)", FD: "Federally delisted", FDR: "Federally delisted (recovered)", FDE: "Federally delisted (extinct)",
};
const CURRENT = new Set(["SE", "SE1", "SE2", "ST", "SR", "SC", "FE", "FT", "FPE", "FPT", "FC"]);

export type Chip = { code: string; label: string; year?: string; part?: boolean; quiet?: boolean };
/** Status chips for a card: state, federal, fully protected; a status in part in brackets. */
export function chips(s: Species): Chip[] {
  const out: Chip[] = [];
  if (s.st) out.push({ code: s.st, label: STATUS[s.st] ?? s.st, year: s.sd?.slice(0, 4), quiet: !CURRENT.has(s.st) });
  for (const c of s.sp ?? []) out.push({ code: `(${c})`, label: `${STATUS[c] ?? c}, in part or through a wider listing`, part: true });
  if (s.fed) out.push({ code: s.fed, label: STATUS[s.fed] ?? s.fed, year: s.fd?.slice(0, 4), quiet: !CURRENT.has(s.fed) });
  for (const c of s.fedp ?? []) out.push({ code: `(${c})`, label: `${STATUS[c] ?? c}, in part or through a wider listing`, part: true });
  if (s.fp) out.push({ code: "FP", label: STATUS.FP });
  return out;
}
/** "SE · FE · FP" */
export const statusLine = (s: Species) => chips(s).map((c) => c.code).join(" · ");
export const stateCode = (s: Species) => s.st ?? (s.sp?.length ? "part" : "");
export const fedCode = (s: Species) => s.fed ?? (s.fedp?.length ? "part" : "");

export const usfwsUrl = (s: Species) => (s.ecos ? `https://ecos.fws.gov/ecp/species/${s.ecos}` : null);
/** CDFW has no stable page per taxon; its listed-species pages are the profile index. */
export const cdfwUrl = (s: Species) => (s.k === "p" ? "https://wildlife.ca.gov/Conservation/Plants/Endangered" : "https://wildlife.ca.gov/Conservation/CESA");

let all: Promise<Species[]> | null = null;
export function loadSpecies(): Promise<Species[]> {
  return (all ??= fetch(v("/data/species.json")).then((r) => (r.ok ? (r.json() as Promise<Species[]>) : [])).catch(() => []));
}
let byId: Promise<Map<string, Species>> | null = null;
export const speciesById = (id: string) => (byId ??= loadSpecies().then((a) => new Map(a.map((s) => [s.id, s])))).then((m) => m.get(id) ?? null);

/**
 * For a species whose only area is a general one (all the ocean off California, a lake's whole shore, whole
 * counties): one plain sentence saying what the outline is and that nothing finer is published. Null otherwise.
 */
export function generalAreaNote(s: Species): string | null {
  const a = s.areas?.[0];
  if (s.rung === 7) {
    const what = (a?.name ?? "").split(/\. /)[0].replace(/, as one general area$/, "").replace(/ as a whole/, "");
    const w = what ? what.charAt(0).toLowerCase() + what.slice(1) : "a general area";
    return `The outlined area is ${/^the /.test(w) ? "" : "all the "}${w}, drawn as one general area. No finer published area exists for it.`;
  }
  if (s.rung === 6) {
    const list = (a?.name ?? "").split(": ")[1];
    return `The outlined area is the whole of ${list ? `the count${list.includes(",") ? "ies" : "y"} where the U.S. Fish and Wildlife Service lists it (${list})` : "the counties where it is listed"}. No finer published area exists for it.`;
  }
  return null;
}

const LEVEL: Record<string, number> = { SE: 1, SE1: 1, SE2: 1, FE: 1, ST: 2, FT: 2, SC: 3, SR: 3, FPE: 3, FPT: 3, FC: 3 };
/**
 * Risk, one rule everywhere (the browser's filters, the halos, who is shown first on the map): 1 endangered,
 * 2 threatened, 3 rare, candidate or proposed, 4 none. Codes as the cards write them; a code in brackets reaches the
 * taxon in part or through a wider listing. A State status in brackets counts in full (the State's list protects the
 * taxon at that level through the wider entry). A federal status in brackets covers only some populations, which have
 * entries of their own, so here it counts as level 3.
 */
export function riskTier(codes: string[]): number {
  let t = 4;
  for (const raw of codes) {
    const part = raw.startsWith("(");
    const c = raw.replace(/[()]/g, "");
    const l = LEVEL[c];
    if (!l) continue;
    t = Math.min(t, part && c.startsWith("F") ? 3 : l);
  }
  return t;
}
export const riskOf = (s: Species) => riskTier(chips(s).map((c) => c.code));
