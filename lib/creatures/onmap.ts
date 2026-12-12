// The living things on the map: with a species layer on and the map zoomed in, small ink-line animals move (and
// plants stand and sway) inside their areas. Each is one map marker holding one element from the creature studio
// (lib/creatures/studio: a body template and a recipe per taxon); all motion is CSS on that element, local to its
// anchor, so the map does no work per frame for them.
//
// Positions are decoration, random on purpose: a point comes from the taxon's id and a coarse grid cell, never from
// a sighting, a survey or any location data (the Disclaimers page says so). Nothing is shown for an area smaller than
// about 5 km across. Fetched the first time a species layer is switched on.
import type { Map as MLMap, Marker } from "maplibre-gl";
import type { Ctx } from "@/layers/types";
import ids from "./ids.json";
import { makeAnimal, rng, type StudioAnimal } from "./studio/studio.js";
import "./studio/studio.css";
import "./onmap.css";

type Area = { id: string; n: string; box: [number, number, number, number]; polys: number[][][][]; km2: number };
type Info = { id: string; n: string; md?: string; km2: number; rung: number };
type Shown = { marker: Marker; el: HTMLElement; id: string };

/** From this zoom inward. */
const FROM_Z = 8;
/** The most on screen at once: desktop, and the low drawing tier (phones). */
const CAP = { high: 24, low: 10 };
/** How often the selection turns over when more are in view than the cap allows. */
const TURN_MS = 45000;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

function inRing(x: number, y: number, ring: number[][]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const inside = (a: Area, x: number, y: number) => a.polys.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));

/** Risk, from the map's own record of the status (the studio's roster is a first pass): 1 endangered … 4 none. */
function tierOf(st: string): number {
  if (/\b(SE|SE1|SE2|FE)\b/.test(st)) return 1;
  if (/\b(ST|FT)\b/.test(st)) return 2;
  if (/\b(SC|SR|FPE|FPT|FC)\b/.test(st) || /\(/.test(st)) return 3;
  return 4;
}

export function creaturesOn(ctx: Ctx) {
  const m: MLMap = ctx.map;
  const plants = ctx.id === "species-plants";
  let areas: Area[] | null = null;
  let info = new Map<string, Info & { st: string }>();
  let studio = new Map<string, StudioAnimal>();
  let on = false, selected: string | null = null, moving = true;
  const shown = new Map<string, Shown>();
  let paused: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let turn: ReturnType<typeof setInterval> | null = null;
  let dead = false;

  const load = async () => {
    const [ctxShapes, list, roster] = await Promise.all([
      fetch(ctx.url("{LAYER}/context.geojson")).then((r) => r.json()),
      fetch(ctx.url("{LAYER}/index.json")).then((r) => r.json()),
      plants ? import("./studio/plants.js").then((x) => x.PLANTS) : import("./studio/animals.js").then((x) => x.ANIMALS),
    ]);
    studio = new Map(roster.map((a) => [a.id, a]));
    info = new Map((list as (Info & { st: string })[]).map((x) => [x.id, x]));
    areas = (ctxShapes.features as { properties: { id: string; n: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[]).map((f) => {
      const polys = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
      const box: [number, number, number, number] = [180, 90, -180, -90];
      for (const p of polys) for (const [x, y] of p[0]) { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; }
      return { id: f.properties.id, n: f.properties.n, box, polys, km2: info.get(f.properties.id)?.km2 ?? 0 };
    });
    if (!dead) soon(300);
  };
  void load().catch((e) => console.warn("[creatures]", e));

  /** Is this screen point drawn as water by the background map (sea or inland)? null when it cannot be told. */
  const waterAt = (lng: number, lat: number): "sea" | "fresh" | "land" | null => {
    const layers = ["water-ocean", "water", "water-muted"].filter((id) => m.getLayer(id));
    if (!layers.length) return null;
    const hit = m.queryRenderedFeatures(m.project([lng, lat]), { layers });
    if (!hit.length) return "land";
    return hit[0].layer.id === "water-ocean" ? "sea" : "fresh";
  };

  const clear = () => { for (const s of shown.values()) s.marker.remove(); shown.clear(); paused = null; };
  const soon = (ms = 500) => { if (timer) clearTimeout(timer); timer = setTimeout(place, ms); };

  function place() {
    timer = null;
    if (dead || !areas) return;
    const z = m.getZoom();
    if (!on || !moving || z < FROM_Z) return clear();
    if (m.isMoving()) return soon(400);
    const b = m.getBounds();
    const [w, s, e, n] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    // Animals and plants share the cap when both layers are on (two thirds to the animals).
    const both = ctx.on("species-animals") && ctx.on("species-plants");
    const all = CAP[ctx.quality()];
    const cap = selected ? 6 : both ? (plants ? Math.floor(all / 3) : all - Math.floor(all / 3)) : plants ? Math.ceil(all / 2) : all;
    // The grid a point is seeded from: about a fifth of the screen, snapped to whole zoom levels so a small zoom keeps them.
    const cell = 360 / 2 ** (Math.floor(z) + 1.6);
    const cx0 = Math.floor(w / cell), cx1 = Math.floor(e / cell), cy0 = Math.floor(s / cell), cy1 = Math.floor(n / cell);
    const viewKm2 = (e - w) * (n - s) * 111 * 111 * Math.cos(((s + n) / 2) * Math.PI / 180);
    type Cand = { a: Area; pts: [number, number, string][]; tier: number; share: number };
    const cands: Cand[] = [];
    for (const a of areas) {
      if (selected && a.id !== selected) continue;
      if (a.box[2] < w || a.box[0] > e || a.box[3] < s || a.box[1] > n) continue;
      if (a.km2 && Math.sqrt(a.km2) < 5) continue; // never points at a small place
      const i = info.get(a.id);
      const md = plants ? "land" : i?.md ?? "land";
      const pts: [number, number, string][] = [];
      const want = selected ? 6 : 3;
      for (let cx = cx0; cx <= cx1 && pts.length < want; cx++) for (let cy = cy0; cy <= cy1 && pts.length < want; cy++) {
        const r = rng(hash(`${a.id}:${cx}:${cy}`));
        // Not every cell: an animal is somewhere, not everywhere. (The number is drawn either way, so a creature keeps its spot when its animal is selected.)
        const skip = r();
        if (!selected && skip > 0.34) continue;
        let got: [number, number] | null = null, fallback: [number, number] | null = null;
        for (let t = 0; t < 5 && !got; t++) {
          const x = (cx + 0.12 + r() * 0.76) * cell, y = (cy + 0.12 + r() * 0.76) * cell;
          if (x < w || x > e || y < s || y > n || !inside(a, x, y)) continue;
          const wt = waterAt(x, y);
          // Sea creatures on the sea, land creatures (and plants) on land; freshwater ones on or beside inland water
          // where one is at hand, else anywhere inside the area; air anywhere.
          const ok = wt == null || md === "air" || (md === "sea" ? wt === "sea" : md === "land" ? wt === "land" : wt === "fresh");
          if (ok) got = [x, y];
          else if (md === "freshwater" && wt === "land") fallback ??= [x, y];
        }
        got ??= fallback;
        if (got) pts.push([got[0], got[1], `${a.id}:${cx}:${cy}`]);
      }
      if (!pts.length) continue;
      const ow = Math.max(0, Math.min(a.box[2], e) - Math.max(a.box[0], w)), oh = Math.max(0, Math.min(a.box[3], n) - Math.max(a.box[1], s));
      const share = (ow * oh) / Math.max(1e-9, (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]));
      // One to three of an animal, by how much of the view its area fills.
      const many = selected ? 6 : a.km2 && a.km2 < viewKm2 * 0.25 ? 1 : a.km2 && a.km2 < viewKm2 * 2 ? 2 : 3;
      cands.push({ a, pts: pts.slice(0, many), tier: tierOf(i?.st ?? ""), share });
    }
    // More in view than the cap allows: the endangered first, then those whose area is mostly on screen; within a
    // level the choice turns over slowly so the others get their time.
    const era = Math.floor(Date.now() / TURN_MS);
    cands.sort((p, q) => p.tier - q.tier || Math.round(q.share * 4) - Math.round(p.share * 4) || (hash(`${p.a.id}:${era}`) - hash(`${q.a.id}:${era}`)));
    const next = new Map<string, { a: Area; x: number; y: number }>();
    // First one of each animal in turn, then seconds and thirds while there is room.
    for (let round = 0; round < 6 && next.size < cap; round++) for (const c of cands) {
      if (next.size >= cap) break;
      const p = c.pts[round];
      if (p) next.set(p[2], { a: c.a, x: p[0], y: p[1] });
    }
    for (const [k, sh] of shown) if (!next.has(k)) {
      shown.delete(k);
      if (paused === sh.el) paused = null;
      sh.el.classList.add("cr-leave");
      setTimeout(() => sh.marker.remove(), 600);
    }
    for (const [k, v] of next) {
      if (shown.has(k)) continue;
      const rec = studio.get((ids as Record<string, string>)[v.a.id] ?? v.a.id);
      if (!rec) continue;
      const el = makeAnimal({ ...rec, common: v.a.n, tier: tierOf(info.get(v.a.id)?.st ?? "") }, {
        seed: hash(k) % 100000,
        scale: selected ? 1.25 : 1,
        anchor: plants ? "base" : "center",
        onClick: (_a, node) => {
          // It stops; its area strengthens and its card opens. A tap elsewhere lets it move again.
          if (paused && paused !== node) paused.classList.remove("cr-paused");
          node.classList.add("cr-paused");
          paused = node;
          ctx.emit("species:select", v.a.id);
        },
      });
      el.dataset.species = v.a.id;
      el.addEventListener("click", (ev) => ev.stopPropagation()); // a tap on a creature is not a tap on the map under it
      el.title = v.a.n;
      el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); el.click(); } });
      // The marker's own element stays where the map puts it; the creature moves inside it.
      const holder = document.createElement("div");
      holder.className = "cr-holder";
      holder.appendChild(el);
      const marker = new ctx.gl.Marker({ element: holder, anchor: "center" }).setLngLat([v.x, v.y]).addTo(m);
      shown.set(k, { marker, el, id: v.a.id });
    }
  }

  const onMove = () => soon(700);
  const onClickMap = () => { if (paused) { paused.classList.remove("cr-paused"); paused = null; } };
  const onVis = () => m.getContainer().classList.toggle("cr-hidden", document.hidden);
  m.on("moveend", onMove);
  m.on("click", onClickMap);
  document.addEventListener("visibilitychange", onVis);

  return {
    sync(nowOn: boolean, sel: string | null, move: boolean) {
      const changed = nowOn !== on || sel !== selected || move !== moving;
      on = nowOn; selected = sel; moving = move;
      if (!changed) return;
      if (!on || !moving) clear();
      else soon(250); // (a selected animal: only its own show, a few more of them; the one that was tapped keeps its spot)
      if (on && moving && !turn) turn = setInterval(() => { if (!document.hidden && !selected) soon(0); }, TURN_MS);
      if ((!on || !moving) && turn) { clearInterval(turn); turn = null; }
    },
    /** For checks: what is on the map now. */
    shown: () => [...shown.values()].map((s) => s.id),
    destroy() {
      dead = true;
      clear();
      if (timer) clearTimeout(timer);
      if (turn) clearInterval(turn);
      m.off("moveend", onMove);
      m.off("click", onClickMap);
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
