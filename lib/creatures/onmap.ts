// The living things on the map: with a species layer on and the map zoomed in, small ink-line animals move (and
// plants stand and sway) inside their areas. Each is one map marker holding one element from the creature studio
// (lib/creatures/studio: a body template and a recipe per taxon); all motion is CSS on that element, local to its
// anchor, so the map does no work per frame for them.
//
// Positions are decoration, random on purpose: a point comes from the taxon's id and a coarse grid cell, never from
// a sighting, a survey or any location data (the Disclaimers page says so). Nothing is shown for an area smaller than
// about 5 km across. Fetched the first time a species layer is switched on.
//
// On the map they are quiet: a handful at most (CAP), only zoomed in (FROM_Z), one of a species, the rarest first and
// of different kinds, kept apart from each other and off the lease marks, and always the same ones in the same view.
import type { Map as MLMap, Marker } from "maplibre-gl";
import { slotId, type Ctx } from "@/layers/types";
import ids from "./ids.json";
import { THEME } from "@/lib/theme.gen";
import { riskTier } from "@/lib/species";
import { makeAnimal, rng, type StudioAnimal } from "./studio/studio.js";
import "./studio/studio.css";
import "./onmap.css";

type Area = { id: string; n: string; box: [number, number, number, number]; polys: number[][][][]; km2: number };
type Info = { id: string; n: string; md?: string; km2: number; rung: number };
type Shown = { marker: Marker; el: HTMLElement; id: string };

/** From this zoom inward: town-and-valley scale and closer. None at the statewide or regional view. */
export const FROM_Z: number = THEME.motion.creaturesFromZoom;
/** The most on screen at once, animals and plants together: desktop, and the low drawing tier (phones). */
export const CAP: { high: number; low: number } = { high: THEME.motion.creaturesInView, low: THEME.motion.creaturesInViewPhone };
/** Screen distance kept between two creatures, and the clear box kept around lease marks and clusters (px). */
const GAP = 120, MARK_BOX = 30;
/** On the map they are smaller than in the browser and the files. */
const MAP_SCALE: number = THEME.motion.creatureScale;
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

/** Risk, from the map's own record of the status ("ST · (FE)"): 1 endangered … 4 none (lib/species.ts). */
const tierOf = (st: string) => riskTier(st.split(" · "));

/** One species that could be shown in this view: ranked first, its point worked out only if it is reached. */
type Cand = { a: Area; tier: number; group: string; rank: number; point(): { x: number; y: number; key: string } | null };
type Member = { cands: Cand[]; render(chosen: Map<string, { a: Area; x: number; y: number }>): void };
/** Both species layers of one map choose together, so the cap and the variety hold across animals and plants. */
const pools = new WeakMap<MLMap, Map<string, Member>>();

function choose(m: MLMap, cap: number, selected: string | null) {
  const pool = pools.get(m);
  if (!pool) return;
  const all = [...pool.entries()].flatMap(([layer, mem]) => mem.cands.map((c) => ({ c, layer })));
  // Rarest first; within a level, an order that belongs to the species (the same every visit).
  all.sort((p, q) => p.c.tier - q.c.tier || p.c.rank - q.c.rank);
  const picked: { layer: string; a: Area; x: number; y: number; key: string; px: { x: number; y: number } }[] = [];
  const groups = new Set<string>();
  const take = (variety: boolean) => {
    for (const { c, layer } of all) {
      if (picked.length >= cap) return;
      if (picked.some((p) => p.a.id === c.a.id)) continue;
      if (variety && groups.has(c.group)) continue;
      const pt = c.point();
      if (!pt) continue;
      const px = m.project([pt.x, pt.y]);
      if (picked.some((p) => Math.hypot(p.px.x - px.x, p.px.y - px.y) < GAP)) continue;
      picked.push({ layer, a: c.a, ...pt, px });
      groups.add(c.group);
    }
  };
  // The selected species always has its place; then one of each kind (a bird, a fish, a plant); then whoever is left.
  if (selected) { const s = all.find((x) => x.c.a.id === selected); const pt = s?.c.point(); if (s && pt) { picked.push({ layer: s.layer, a: s.c.a, ...pt, px: m.project([pt.x, pt.y]) }); groups.add(s.c.group); } }
  take(true);
  take(false);
  for (const [layer, mem] of pool) mem.render(new Map(picked.filter((p) => p.layer === layer).map((p) => [p.key, { a: p.a, x: p.x, y: p.y }])));
}

export function creaturesOn(ctx: Ctx) {
  const m: MLMap = ctx.map;
  const plants = ctx.id === "species-plants";
  let areas: Area[] | null = null;
  let info = new Map<string, Info & { st: string }>();
  let studio = new Map<string, StudioAnimal>();
  let on = false, selected: string | null = null, anySelected = false;
  const shown = new Map<string, Shown>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dead = false;
  if (!pools.has(m)) pools.set(m, new Map());
  const pool = pools.get(m)!;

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
  /** The style layers of the marks bands (lease sites, clusters, any other site marks): a creature never sits on one. */
  const markLayers = () => {
    const order = m.getLayersOrder();
    const lo = order.indexOf(slotId("under-marks")), hi = order.indexOf(slotId("above-marks"));
    return lo < 0 || hi < 0 ? [] : order.slice(lo + 1, hi).filter((id) => { const t = m.getLayer(id)?.type; return (t === "circle" || t === "symbol") && !id.startsWith("slot-"); });
  };
  const onMark = (lng: number, lat: number, layers: string[]) => {
    if (!layers.length) return false;
    const p = m.project([lng, lat]);
    return m.queryRenderedFeatures([[p.x - MARK_BOX, p.y - MARK_BOX], [p.x + MARK_BOX, p.y + MARK_BOX]], { layers }).length > 0;
  };

  const clear = () => { for (const s of shown.values()) s.marker.remove(); shown.clear(); };
  const soon = (ms = 500) => { if (timer) clearTimeout(timer); timer = setTimeout(place, ms); };

  /** This layer's species with an area in view, each with a way to find its one point. */
  function candidates(): Cand[] {
    if (!areas) return [];
    const z = m.getZoom();
    const b = m.getBounds();
    const [w, s, e, n] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    // The grid a point is seeded from: about a fifth of the screen, snapped to whole zoom levels so a small zoom keeps it.
    const cell = 360 / 2 ** (Math.floor(z) + 1.6);
    const cx0 = Math.floor(w / cell), cx1 = Math.floor(e / cell), cy0 = Math.floor(s / cell), cy1 = Math.floor(n / cell);
    // Kept off the very edge of the view, so a small pan does not drop it.
    const mx = (e - w) * 0.06, my = (n - s) * 0.08;
    let marks: string[] | null = null;
    const out: Cand[] = [];
    for (const a of areas) {
      if (a.box[2] < w || a.box[0] > e || a.box[3] < s || a.box[1] > n) continue;
      if (a.km2 && Math.sqrt(a.km2) < 5) continue; // never a point at a small place
      const i = info.get(a.id);
      const rec = studio.get((ids as Record<string, string>)[a.id] ?? a.id);
      if (!rec) continue;
      const md = plants ? "land" : i?.md ?? "land";
      let memo: { x: number; y: number; key: string } | null | undefined;
      const point = () => {
        if (memo !== undefined) return memo;
        memo = null;
        marks ??= markLayers();
        // The cells of the view in an order that belongs to the species: the first that works is its place, and it
        // stays its place while that cell is on screen.
        const cells: [number, number, number][] = [];
        for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) cells.push([cx, cy, hash(`${a.id}:${cx}:${cy}`)]);
        cells.sort((p, q) => p[2] - q[2]);
        for (const [cx, cy] of cells.slice(0, 10)) {
          const r = rng(hash(`${a.id}:${cx}:${cy}`));
          let fallback: [number, number] | null = null;
          for (let t = 0; t < 4 && !memo; t++) {
            const x = (cx + 0.12 + r() * 0.76) * cell, y = (cy + 0.12 + r() * 0.76) * cell;
            if (x < w + mx || x > e - mx || y < s + my || y > n - my || !inside(a, x, y)) continue;
            if (onMark(x, y, marks)) continue;
            const wt = waterAt(x, y);
            // Sea creatures on the sea, land creatures (and plants) on land; freshwater ones on or beside inland water
            // where one is at hand, else anywhere inside the area; air anywhere.
            const ok = wt == null || md === "air" || (md === "sea" ? wt === "sea" : md === "land" ? wt === "land" : wt === "fresh");
            if (ok) memo = { x, y, key: `${a.id}:${cx}:${cy}` };
            else if (md === "freshwater" && wt === "land") fallback ??= [x, y];
          }
          if (!memo && fallback) memo = { x: fallback[0], y: fallback[1], key: `${a.id}:${cx}:${cy}` };
          if (memo) break;
        }
        return memo;
      };
      out.push({ a, tier: tierOf(i?.st ?? ""), group: plants ? "Plants" : (rec as { category?: string }).category ?? "Animals", rank: hash(a.id), point });
    }
    return out;
  }

  function place() {
    timer = null;
    if (dead || !areas) return;
    if (!on || m.getZoom() < FROM_Z) { pool.set(ctx.id, { cands: [], render }); return choose(m, CAP[ctx.quality()], selected); }
    if (m.isMoving()) return soon(400);
    pool.set(ctx.id, { cands: candidates(), render });
    choose(m, CAP[ctx.quality()], selected);
  }

  function render(next: Map<string, { a: Area; x: number; y: number }>) {
    for (const [k, sh] of shown) if (!next.has(k)) {
      shown.delete(k);
      sh.el.classList.add("cr-leave");
      setTimeout(() => sh.marker.remove(), 600);
    }
    for (const [k, v] of next) {
      if (shown.has(k)) continue;
      const rec = studio.get((ids as Record<string, string>)[v.a.id] ?? v.a.id);
      if (!rec) continue;
      const tier = tierOf(info.get(v.a.id)?.st ?? "");
      const el = makeAnimal({ ...rec, common: v.a.n, tier }, {
        seed: hash(k) % 100000,
        scale: MAP_SCALE,
        anchor: plants ? "base" : "center",
        // Halos for the endangered and the threatened only; nothing drifts on the map.
        halo: tier <= 2,
        drift: false,
        onClick: () => ctx.emit("species:select", { id: v.a.id, at: [v.x, v.y] }),
      });
      el.dataset.species = v.a.id;
      el.addEventListener("click", (ev) => ev.stopPropagation()); // a tap on a creature is not a tap on the map under it
      el.title = v.a.n;
      el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); el.click(); } });
      // The marker's own element stays where the map puts it; the creature moves inside it.
      const holder = document.createElement("div");
      holder.className = "cr-holder cr-onmap";
      holder.style.setProperty("--cr-opacity", String(THEME.motion.creatureOpacity));
      holder.style.setProperty("--cr-halo", String(THEME.motion.haloStrength));
      holder.appendChild(el);
      const marker = new ctx.gl.Marker({ element: holder, anchor: "center" }).setLngLat([v.x, v.y]).addTo(m);
      shown.set(k, { marker, el, id: v.a.id });
    }
    mark();
  }
  /** With one species picked, it stands still at full strength and the others fade back. */
  function mark() {
    for (const s of shown.values()) {
      s.el.classList.toggle("cr-picked", !!selected && s.id === selected);
      s.el.classList.toggle("cr-paused", !!selected && s.id === selected);
      s.el.classList.toggle("cr-back", anySelected && s.id !== selected);
    }
  }

  const onMove = () => soon(500);
  const onVis = () => m.getContainer().classList.toggle("cr-hidden", document.hidden);
  m.on("moveend", onMove);
  document.addEventListener("visibilitychange", onVis);

  return {
    /** `sel`: the species picked in this layer; `any`: one is picked in either layer. */
    sync(nowOn: boolean, sel: string | null, any: boolean) {
      const changed = nowOn !== on || sel !== selected || any !== anySelected;
      on = nowOn; selected = sel; anySelected = any;
      if (!changed) return;
      mark();
      soon(on ? 200 : 0);
    },
    /** For checks: what is on the map now. */
    shown: () => [...shown.values()].map((s) => s.id),
    destroy() {
      dead = true;
      clear();
      pool.delete(ctx.id);
      if (timer) clearTimeout(timer);
      m.off("moveend", onMove);
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
