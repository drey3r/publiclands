import { THEME } from "./theme.gen";
import type { CatKey, StageKey, TypeKey } from "./types";

/**
 * Infrastructure type (Estimate from the Improvements text). Colors are used only when
 * "Color by: Type" is on; the default lease mark is gold. None of them is gold, and none is green.
 */
export const TYPES: { key: TypeKey; label: string; color: string; from: string }[] = [
  { key: "cable", label: "Cable and telecom", color: THEME.map.lease.byType.cable, from: "Telephone, fiber optic, communications, submarine cable" },
  { key: "pipeline", label: "Pipeline", color: THEME.map.lease.byType.pipeline, from: "Pipeline, petroleum, crude, natural gas" },
  { key: "outfall", label: "Water / outfall", color: THEME.map.lease.byType.outfall, from: "Outfall, sewer, wastewater, intake, water line" },
  { key: "power", label: "Power", color: THEME.map.lease.byType.power, from: "Power line or cable, transmission line, kV" },
  { key: "other", label: "Not infrastructure", color: THEME.map.lease.byType.other, from: "Recreation, public agency, commercial and other leases" },
];
export const TYPE_COLOR = Object.fromEntries(TYPES.map((t) => [t.key, t.color])) as Record<TypeKey, string>;
export const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.key, t.label])) as Record<TypeKey, string>;

/**
 * Lease category (Estimate): a grouping of the state's own lease type (TypeofLease), with
 * infrastructure found in the Improvements text. `tier` sets how strong the mark is.
 */
export const CATS: { key: CatKey; label: string; short: string; color: string; tier: 1 | 2 | 3; note: string }[] = [
  { key: "infra", label: "Infrastructure", short: "Infrastructure", color: THEME.map.lease.byCategory.infra, tier: 1, note: "Cable, pipeline, water/outfall and power lines" },
  { key: "roads", label: "Roads and bridges", short: "Roads and bridges", color: THEME.map.lease.byCategory.roads, tier: 2, note: "Streets and Highways, and Right of Way leases whose text names a road, bridge or highway" },
  { key: "shore", label: "Shoreline protection", short: "Shoreline", color: THEME.map.lease.byCategory.shore, tier: 2, note: "Protective Structure Use: seawalls, riprap, bulkheads" },
  { key: "agency", label: "Public agency", short: "Public agency", color: THEME.map.lease.byCategory.agency, tier: 2, note: "Public Agency Use without utility words" },
  { key: "commercial", label: "Commercial and industrial", short: "Commercial", color: THEME.map.lease.byCategory.commercial, tier: 2, note: "Commercial, industrial, oil and gas leases and compensatory agreements, mineral, geothermal, dredging, grazing" },
  { key: "rec", label: "Recreation", short: "Recreation", color: THEME.map.lease.byCategory.rec, tier: 3, note: "Piers, docks, marinas, buoys" },
  { key: "other", label: "Other", short: "Other", color: THEME.map.lease.byCategory.other, tier: 3, note: "Right of way with no utility or road words, surveys, other" },
];
export const CAT_LABEL = Object.fromEntries(CATS.map((c) => [c.key, c.label])) as Record<CatKey, string>;
export const CAT_COLOR = Object.fromEntries(CATS.map((c) => [c.key, c.color])) as Record<CatKey, string>;

/** Screen score bands (Estimate), for "Color by: Score". */
export const SCORE_BANDS: { min: number; label: string; color: string }[] = [
  { min: 0, label: "0–19", color: THEME.map.lease.byScore.s0 },
  { min: 20, label: "20–39", color: THEME.map.lease.byScore.s20 },
  { min: 40, label: "40–59", color: THEME.map.lease.byScore.s40 },
  { min: 60, label: "60 and up", color: THEME.map.lease.byScore.s60 },
];
export const SCORE_UNKNOWN: string = THEME.map.lease.byScore.unknown;

/** Era buckets: older is darker and warmer. `min` is inclusive decade. */
export const ERAS: { key: string; label: string; min: number; max: number; color: string }[] = [
  { key: "pre1940", label: "Before 1940", min: 0, max: 1939, color: THEME.map.lease.byEra["pre1940"] },
  { key: "1940s", label: "1940s", min: 1940, max: 1949, color: THEME.map.lease.byEra["1940s"] },
  { key: "1950s", label: "1950s", min: 1950, max: 1959, color: THEME.map.lease.byEra["1950s"] },
  { key: "1960s", label: "1960s", min: 1960, max: 1969, color: THEME.map.lease.byEra["1960s"] },
  { key: "1970s", label: "1970s", min: 1970, max: 1979, color: THEME.map.lease.byEra["1970s"] },
  { key: "1980s", label: "1980s–90s", min: 1980, max: 1999, color: THEME.map.lease.byEra["1980s"] },
  { key: "2000s", label: "2000 and later", min: 2000, max: 9999, color: THEME.map.lease.byEra["2000s"] },
];
export const ERA_UNKNOWN: string = THEME.map.lease.byEra.unknown;
export const eraOf = (decade: number | null) => (decade == null ? null : ERAS.find((e) => decade >= e.min && decade <= e.max) ?? null);

export const REGIONS = [
  "North Coast",
  "Bay Area",
  "Delta & Central Valley",
  "Sierra & Tahoe",
  "Central Coast",
  "Southern California",
  "Desert & Colorado River",
] as const;

export const STAGES: { key: StageKey; label: string }[] = [
  { key: "research", label: "Research" },
  { key: "site-visit", label: "Site visit" },
  { key: "assess", label: "Assess" },
  { key: "share", label: "Share" },
  { key: "engage-gov", label: "Engage gov" },
  { key: "plan", label: "Plan" },
  { key: "execute", label: "Execute" },
];

/**
 * Public land, all green; the shade is the owner level (palette A, picked after Round 1).
 * Groups follow CPAD's AGNCY_LEV. "Local and nonprofit" also holds CPAD's small Joint,
 * Tribal, Private and Home Owners Association groups.
 */
export type LandKey = "state" | "federal" | "local";
export const LAND: { key: LandKey; label: string; color: string; note: string }[] = [
  { key: "state", label: "State lands", color: THEME.map.land.state, note: "State Parks, Fish & Wildlife, conservancies, State Lands Commission and other state agencies" },
  { key: "federal", label: "Federal lands", color: THEME.map.land.federal, note: "National forests, parks, BLM, wildlife refuges and other federal agencies" },
  { key: "local", label: "Local and nonprofit", color: THEME.map.land.local, note: "Counties, cities, special districts, nonprofits (and CPAD's few joint, tribal and private holdings)" },
];
export const NONPROFIT_COLOR: string = THEME.map.land.nonprofit;
export const landOf = (agencyLevel: string | null | undefined): LandKey => (agencyLevel === "State" ? "state" : agencyLevel === "Federal" ? "federal" : "local");

/** Lease marks: muted gold with a dark outline (treatment a, picked after Round 1). */
export const LEASE_MARK: { fill: string; line: string; text: string } = { fill: THEME.map.lease.marker, line: THEME.map.lease.ring, text: THEME.map.lease.text };
/**
 * Priority by strength, not hue: infrastructure is full gold with a dark outline and a little
 * larger; public agency and commercial are the standard mark; recreation and other are smaller
 * and paler but still outlined.
 */
export const LEASE_TIER = {
  1: { fill: LEASE_MARK.fill, line: LEASE_MARK.line, lineOpacity: 1, width: 2, r: [4.8, 7.2, 10.5] },
  2: { fill: THEME.map.lease.second as string, line: LEASE_MARK.line, lineOpacity: 0.7, width: 1, r: [3.3, 5, 7.5] },
  3: { fill: THEME.map.lease.third as string, line: THEME.map.lease.thirdRing as string, lineOpacity: 0.65, width: 0.9, r: [2.5, 3.8, 6] },
};
