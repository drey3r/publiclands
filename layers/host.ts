// The map side of the registry: adds each layer when it is first needed, keeps it in step with the page's switches
// and state, and sends every tap through the layers' hit groups in priority order. MapView owns one host.
import type * as maplibregl from "maplibre-gl";
import type { Map as MLMap, MapGeoJSONFeature, MapMouseEvent } from "maplibre-gl";
import { ELEVATION_URL, ELEVATION_URLS, TILES_URL, v } from "@/lib/config";
import type { LayerManifest as DataManifest } from "@/lib/types";
import { EAGER, LAZY, SPECS } from "./code.gen";
import { LAYERS, fill } from "./registry";
import { slotId, type Ctx, type HereItem, type HitGroup, type LayerModule, type Manifest, type NameHit, type Slot } from "./types";
import KINDS from "@/places/kinds.json";
import { keepCardInView } from "@/lib/card-place";
import { LOOKS, LOOK_PROPS, scalePaint, type Arrangement } from "@/lib/arrange";

export type HostInput = { on: Record<string, boolean>; state: Record<string, unknown>; touch: boolean; data: DataManifest | null; quality: "high" | "low"; /** Looks and order the reader chose (lib/arrange.ts); absent = the calibrated map. */ arrange?: Arrangement };
type Emit = (layer: string, type: string, payload?: unknown) => void;

/** Half the tap box on phones (22 px square). */
const TAP_SLOP = 11;
/** Names are tried after marks (leases are 50) and before land (10): marks, then names, then land units, then empty map. */
const NAME_PRIORITY = 30;
/** Labels of the background map that open a card, by kind of landmark (places/kinds.json), and the county names layer. */
const LANDMARKS: Record<string, string> = Object.fromEntries(Object.entries((KINDS.kinds.find((k) => k.kind === "landmark")?.from as { basemap: Record<string, string[]> }).basemap).flatMap(([kind, ids]) => ids.map((id) => [id, kind])));
const COUNTY_NAMES = (KINDS.kinds.find((k) => k.kind === "county")?.from as { names?: string[] }).names ?? [];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** {DATA} = this deploy's /data (versioned); {TILES} = the tile host (lib/config TILES_URL; this deploy's /data unless set). */
export function resolveUrl(u: string): string {
  if (u === "{ELEVATION}") return ELEVATION_URL;
  if (/^https?:/.test(u)) return u;
  if (u.startsWith("pmtiles://")) return `pmtiles://${resolveUrl(u.slice(10))}`;
  if (u.includes("{TILES}")) {
    const own = !TILES_URL;
    const out = u.replace("{TILES}", own ? "/data" : TILES_URL.replace(/\/$/, ""));
    return own ? `${location.origin}${v(out)}` : out;
  }
  if (u.includes("{DATA}")) return v(u.replace("{DATA}", "/data"));
  return v(u);
}

/** A layer that is only a manifest: its sources and style layers, shown while it is on. (A layer with code may build on it.) */
export function declarative(l: Manifest): LayerModule {
  const describe = (f: MapGeoJSONFeature) => {
    if (!l.describe) return null;
    const p = f.properties ?? {};
    const plain = (t: string) => Object.entries(l.describe!.words ?? {}).reduce((x, [k, w]) => x.split(k).join(w), t);
    const title = plain(fill(l.describe.title, p)) || l.title;
    return { title, subtitle: l.describe.subtitle ? plain(fill(l.describe.subtitle, p)) || undefined : undefined, page: l.describe.page ? fill(l.describe.page, p) : undefined, key: `${l.id}:${f.id ?? title}`, precision: l.precision };
  };
  let named: { setOn(id: string, on: boolean): void } | null = null;
  return {
    names: () => named,
    async add(ctx) {
      if (l.inBaseStyle) return;
      const def = l.requires ? ctx.dataManifest()?.[l.requires as keyof DataManifest] : null;
      for (const [sid, spec] of Object.entries(l.sources ?? {})) {
        if (ctx.map.getSource(sid)) continue;
        const s: Record<string, unknown> = { ...spec };
        for (const k of ["url", "data"]) if (typeof s[k] === "string") s[k] = ctx.url(s[k] as string);
        if (Array.isArray(s.tiles)) s.tiles = (s.tiles as string[]).flatMap((t) => (t === "{ELEVATION}" ? ELEVATION_URLS : [ctx.url(t)]));
        if (def) s.attribution = def.fixture ? "FIXTURE outlines" : def.source ?? undefined;
        if (typeof s.url === "string" && s.url.startsWith("pmtiles://")) await ctx.pmtiles();
        ctx.map.addSource(sid, s as unknown as maplibregl.SourceSpecification);
      }
      // A designation's light hatch, as the pattern "hatch:<id>" (lib/hatch.ts).
      if (l.hatch && !ctx.map.hasImage(`hatch:${l.id}`)) {
        const { hatch } = await import("@/lib/hatch");
        ctx.map.addImage(`hatch:${l.id}`, hatch(l.hatch.color, l.hatch.gap ?? 7), { pixelRatio: 2 });
      }
      for (const sl of l.styleLayers ?? []) {
        const { slot, ...spec } = sl;
        ctx.addLayer({ ...spec, layout: { ...(spec as { layout?: object }).layout, visibility: "none" } } as maplibregl.LayerSpecification, slot ?? l.slot ?? "land");
      }
      // A boundary's names: placed each time the map rests (lib/boundary-names.ts).
      if (l.names) {
        const { boundaryNames } = await import("@/lib/boundary-names");
        boundaryNames(ctx.map).add(l.id, l.names, ctx.url(l.names.lines));
        named = boundaryNames(ctx.map);
      }
      if (l.describe) for (const id of l.interactive?.layers ?? []) {
        ctx.map.on("mousemove", id, (e) => {
          const f = e.features?.[0];
          const d = f && !ctx.touch() ? describe(f) : null;
          if (!d) return;
          ctx.pointer(true);
          ctx.tip(e.lngLat, `<div style="font-size:12px;line-height:1.35;max-width:240px"><div style="font-weight:600;color:#2b2a26">${esc(d.title)}</div>${d.subtitle ? `<div style="color:#57534a">${esc(d.subtitle)}</div>` : ""}<div style="color:#736e63">${esc(l.title)}</div></div>`);
        });
        ctx.map.on("mouseleave", id, () => { ctx.pointer(false); ctx.tip(null); });
      }
    },
    sync(ctx) {
      const hide = ctx.quality() === "low" ? l.quality?.low?.hide ?? [] : [];
      for (const sl of l.styleLayers ?? []) if (ctx.map.getLayer(sl.id)) ctx.map.setLayoutProperty(sl.id, "visibility", ctx.on() && !hide.includes(sl.id) ? "visible" : "none");
      named?.setOn(l.id, ctx.on());
    },
    // A manifest layer answers "what is here" but selects nothing of its own: the tap passes on.
    hits: l.interactive ? [{ layers: l.interactive.layers, priority: l.interactive.priority, near: l.interactive.near, hit: () => false, describe: (_c, f) => describe(f) }] : [],
  };
}

export class LayerHost {
  private mods = new Map<string, LayerModule>();
  private pending = new Set<string>();
  private seen = new Map<string, { on: boolean; state: unknown }>();
  private ctxs = new Map<string, Ctx>();
  private hover: maplibregl.Popup | null = null;
  private pinned: { owner: string; popup: maplibregl.Popup } | null = null;
  private keep: ReturnType<typeof keepCardInView> | null = null;
  private rested = false;
  private started = false;
  private dead = false;
  private pm: Promise<void> | null = null;
  private last: HostInput | null = null;
  private placed: { id: string; slot: Slot; z: number; owner: string; n: number }[] = [];
  /** A style layer's own paint values, read once before a look first changes them. */
  private base = new Map<string, Record<string, unknown>>();
  private looked = new Map<string, string>();
  private arranged: Arrangement | undefined;
  private fronted = "";

  constructor(
    private m: MLMap,
    private gl: typeof maplibregl,
    private input: () => HostInput,
    private emit: Emit,
    private layers: Manifest[] = LAYERS,
  ) {}

  /** At map load: layers that come with the map. */
  start() {
    this.started = true;
    this.m.on("click", this.onClick);
    // A pointer over a name that opens a card (desktop): looked up at most twelve times a second, and only while the map rests.
    let last = 0;
    this.m.on("mousemove", (e) => {
      if (this.input().touch || this.m.isMoving() || performance.now() - last < 80) return;
      last = performance.now();
      this.m.getCanvasContainer().classList.toggle("name-hover", !!this.nameAt(e.point));
    });
    this.update(true);
  }
  /** After the map has first rested: layers staged "idle". */
  rest() {
    this.rested = true;
    const told = new Set<LayerModule>();
    for (const [id, mod] of this.mods) if (mod.rest && !told.has(mod)) { told.add(mod); mod.rest(this.ctx(this.layers.find((x) => x.id === id)!)); }
    // Adds the staged layers; layers already in step are left alone (no second pass over lease marks and land).
    this.update();
  }
  module(id: string) {
    return this.mods.get(id);
  }

  private want(l: Manifest, inp: HostInput) {
    if (l.stage === "idle" && !this.rested) return false;
    // Already in the first style: taken over at once, so an off switch in the address hides it.
    if (l.inBaseStyle || l.preload) return true;
    if (!(l.fixed || inp.on[l.id])) return false;
    if (l.requires && !inp.data?.[l.requires as keyof DataManifest]) return false;
    return true;
  }

  /** The page's switches or state changed. */
  update(force = false) {
    if (!this.started || this.dead) return;
    const inp = this.input();
    const env = !this.last || this.last.touch !== inp.touch || this.last.data !== inp.data || this.last.quality !== inp.quality;
    this.last = inp;
    // Rows of one family share a module and its style layers: when any of them changed, the module syncs once.
    const synced = new Set<LayerModule>();
    for (const l of this.layers) {
      const mod = this.mods.get(l.id);
      if (!mod) {
        if (!this.pending.has(l.id) && this.want(l, inp)) this.add(l);
        continue;
      }
      const s = this.seen.get(l.id);
      const on = !!(l.fixed || inp.on[l.id]);
      const changed = force || env || !s || s.on !== on || s.state !== inp.state[l.family ?? l.id];
      if (!changed) continue;
      if (synced.has(mod)) this.seen.set(l.id, { on, state: inp.state[l.family ?? l.id] });
      else { synced.add(mod); this.sync(l.id); }
    }
    this.arrange(inp, synced);
  }

  /**
   * The reader's arrangement: each layer's look (its own opacities and widths scaled; Normal restores exactly what
   * it drew), and the layers brought to the front of their band. Marks and names are in higher bands, so an area
   * never passes them. A family that draws several rows through one style layer (public land) applies its rows'
   * looks itself (ctx.look).
   */
  private arrange(inp: HostInput, synced: Set<LayerModule>) {
    const a = inp.arrange;
    const m = this.m;
    // The calibrated map, and it was calibrated before: nothing to do (the common case, on every update).
    const plain = (x?: Arrangement) => !x || (!x.front.length && !Object.keys(x.look).length);
    if (plain(a) && plain(this.arranged) && !this.looked.size && !this.fronted.split("|")[0]) { this.arranged = a; return; }
    if (a !== this.arranged) {
      // Families read their rows' looks in their own sync.
      for (const l of this.layers) { const mod = this.mods.get(l.id); if (l.family && mod && !synced.has(mod)) { synced.add(mod); this.sync(l.id); } }
    }
    for (const l of this.layers) {
      if (l.family || !this.mods.has(l.id)) continue;
      const look = a?.look[l.id];
      const mine = this.placed.filter((p) => p.owner === l.id && m.getLayer(p.id));
      // A layer added since the last pass has its look applied too.
      const key = `${look ?? ""}|${mine.length}`;
      if (this.looked.get(l.id) === key || (!look && !this.looked.has(l.id))) continue;
      this.looked.set(l.id, key);
      for (const p of mine) {
        const type = m.getLayer(p.id)!.type;
        let base = this.base.get(p.id);
        if (!base) { base = {}; for (const [prop] of LOOK_PROPS[type] ?? []) base[prop] = m.getPaintProperty(p.id, prop as never) ?? null; this.base.set(p.id, base); }
        for (const [prop, kind] of LOOK_PROPS[type] ?? []) {
          const b = base[prop];
          const k = look ? (type === "symbol" && look === "quiet" ? LOOKS.quiet.names : type === "symbol" ? 1 : LOOKS[look][kind]) : 1;
          const def = kind === "opacity" ? 1 : null;
          const v = !look ? b : b == null ? (def == null ? null : scalePaint(def, k, 1)) : scalePaint(b, k, kind === "opacity" ? 1 : Infinity);
          if (v == null && b == null) continue;
          m.setPaintProperty(p.id, prop as never, (v ?? undefined) as never);
        }
      }
      if (l.names) void import("@/lib/boundary-names").then(({ boundaryNames }) => boundaryNames(m).setRank(l.id, look === "strong" ? 1 : look === "quiet" ? -1 : 0));
    }
    // Order: the calibrated order within each band, then each fronted layer moved to the top of its band in turn.
    const front = (a?.front ?? []).filter((id) => this.placed.some((p) => p.owner === id && m.getLayer(p.id)));
    const fkey = `${front.join(",")}|${this.placed.filter((p) => m.getLayer(p.id)).length}`;
    if (fkey !== this.fronted && (front.length || this.fronted.split("|")[0])) {
      const rank = (p: { owner: string; z: number; n: number }) => [front.indexOf(p.owner), p.z, p.n];
      const slots = new Set(this.placed.map((p) => p.slot));
      for (const s of slots) {
        if (!m.getLayer(slotId(s))) continue;
        const inBand = this.placed.filter((p) => p.slot === s && m.getLayer(p.id)).sort((p, q) => { const x = rank(p), y = rank(q); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
        // Bottom first: each goes right under the band's marker, so the last moved is on top.
        for (const p of inBand) m.moveLayer(p.id, slotId(s));
      }
    }
    this.fronted = fkey;
    this.arranged = a;
  }

  private add(l: Manifest) {
    const done = (mod: LayerModule) => {
      if (this.dead) return;
      const fin = () => {
        if (this.dead) return;
        this.pending.delete(l.id);
        this.mods.set(l.id, mod);
        this.sync(l.id);
        this.emit(l.id, "added");
      };
      try {
        const r = mod.add(this.ctx(l));
        if (r && typeof (r as Promise<void>).then === "function") (r as Promise<void>).then(fin, (e) => { this.pending.delete(l.id); console.warn(`[layer ${l.id}]`, e); });
        else fin();
      } catch (e) {
        this.pending.delete(l.id);
        console.warn(`[layer ${l.id}]`, e);
      }
    };
    this.pending.add(l.id);
    const fail = (e: unknown) => { this.pending.delete(l.id); console.warn(`[layer ${l.id}]`, e); };
    // A lazy manifest-only layer: its sources and style layers are fetched now (they are not in the page's script).
    if (!l.code && SPECS[l.id]) SPECS[l.id]().then((x) => { const full = x.default as Manifest; done(declarative({ ...l, sources: full.sources, styleLayers: full.styleLayers })); }, fail);
    else if (!l.code) done(declarative(l));
    else if (EAGER[l.id]) done(EAGER[l.id]);
    else if (LAZY[l.id]) LAZY[l.id]().then((x) => done(x.default), (e) => { this.pending.delete(l.id); console.warn(`[layer ${l.id}]`, e); });
    else this.pending.delete(l.id);
  }

  private sync(id: string) {
    const inp = this.input();
    const l = this.layers.find((x) => x.id === id)!;
    this.seen.set(id, { on: !!(l.fixed || inp.on[id]), state: inp.state[l.family ?? id] });
    this.mods.get(id)?.sync?.(this.ctx(l));
  }

  private ctx(l: Manifest): Ctx {
    let c = this.ctxs.get(l.id);
    if (c) return c;
    const m = this.m;
    c = {
      id: l.id,
      manifest: l,
      map: m,
      gl: this.gl,
      slot: (s: Slot) => (m.getLayer(slotId(s)) ? slotId(s) : undefined),
      addLayer: (spec, s) => {
        const z = l.z ?? l.order;
        // Under the lowest layer of this band that ranks above this one; else at the top of the band.
        const order = m.getLayersOrder();
        const above = this.placed.filter((x) => x.slot === s && x.z > z && m.getLayer(x.id)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))[0];
        m.addLayer(spec, above?.id ?? (m.getLayer(slotId(s)) ? slotId(s) : undefined));
        this.placed.push({ id: spec.id, slot: s, z, owner: l.family ?? l.id, n: this.placed.length });
      },
      url: (u) => resolveUrl(u.replace("{LAYER}", `{DATA}/reg/${l.id}`)),
      on: (id = l.id) => { const x = this.layers.find((y) => y.id === id); return !!(x?.fixed || this.input().on[id]); },
      state: <T,>(id = l.family ?? l.id) => this.input().state[id] as T | undefined,
      emit: (type, payload) => this.emit(l.id, type, payload),
      touch: () => this.input().touch,
      quality: () => this.input().quality,
      tip: (at, html, offset = 10) => {
        if (!at || !html) return void this.hover?.remove();
        this.hover ??= new this.gl.Popup({ closeButton: false, closeOnClick: false, offset, className: "lease-tip" });
        this.hover.setOffset(offset).setLngLat(at).setHTML(html).addTo(m);
      },
      rested: () => this.rested,
      pointer: (on) => void (m.getCanvas().style.cursor = on ? "pointer" : ""),
      pin: (at, el, onClose) => {
        this.hover?.remove();
        const popup = this.pinned?.popup ?? new this.gl.Popup({ closeButton: true, closeOnClick: false, closeOnMove: false, offset: 14, className: "sel-pop", maxWidth: "260px", focusAfterOpen: false });
        this.pinned = { owner: l.id, popup };
        popup.setLngLat(at).setDOMContent(el).addTo(m);
        // The page hears where the card is (it lets go of a selection whose place has left the screen).
        this.emit(l.id, "card:at", at);
        // A phone: above the tap, or below it, wherever the card fits and the sheet does not cover it.
        if (this.input().touch) (this.keep ??= keepCardInView(m, popup)).fix();
        else if (this.keep) { this.keep.stop(); this.keep = null; }
        // The close button clears the selection too (Esc and a click on empty map do the same).
        popup.getElement()?.querySelector(".maplibregl-popup-close-button")?.addEventListener("click", onClose, { once: true });
      },
      unpin: () => {
        if (this.pinned?.owner === l.id && this.pinned.popup.isOpen()) { this.pinned.popup.remove(); this.emit(l.id, "card:at", null); }
      },
      dataManifest: () => this.input().data,
      pmtiles: () => (this.pm ??= import("pmtiles").then(({ Protocol }) => void this.gl.addProtocol("pmtiles", new Protocol().tile))),
      resync: () => { if (this.mods.has(l.id)) this.sync(l.id); },
      look: (id = l.id) => this.input().arrange?.look[id],
    };
    this.ctxs.set(l.id, c);
    return c;
  }

  private groups(): { l: Manifest; h: HitGroup }[] {
    const inp = this.input();
    const out: { l: Manifest; h: HitGroup }[] = [];
    const seen = new Set<HitGroup>(); // rows of one family share a module: its groups count once
    for (const l of this.layers) if (l.fixed || inp.on[l.id]) for (const h of this.mods.get(l.id)?.hits ?? []) if (!seen.has(h)) { seen.add(h); out.push({ l, h }); }
    return out.sort((a, b) => b.h.priority - a.h.priority);
  }
  private shown(ids: string[]) {
    return ids.filter((id) => this.m.getLayer(id) && this.m.getLayoutProperty(id, "visibility") !== "none");
  }

  /** Everything under a point, from every layer that is on and can describe a feature. */
  here(point: maplibregl.Point): HereItem[] {
    const items: HereItem[] = [];
    const keys = new Set<string>();
    for (const { l, h } of this.groups()) {
      if (!h.describe) continue;
      const layers = this.shown(h.layers);
      if (!layers.length) continue;
      for (const f of this.m.queryRenderedFeatures(point, { layers })) {
        const d = h.describe(this.ctx(l), f);
        if (!d || keys.has(d.key)) continue;
        keys.add(d.key);
        items.push({ layer: l.id, layerTitle: l.title, precision: l.precision, ...d });
      }
    }
    return items;
  }

  /** The nearest named town or city drawn within 140 px of a point (the "place" line of the what-is-here card). */
  private placeNear(point: maplibregl.Point): string | null {
    const layers = this.shown(["place-city", "place-town", "place-minor"]);
    if (!layers.length) return null;
    const R = 140;
    let best: string | null = null, bestD = Infinity;
    for (const f of this.m.queryRenderedFeatures([[point.x - R, point.y - R], [point.x + R, point.y + R]], { layers })) {
      if (f.geometry.type !== "Point") continue;
      const name = f.properties?.["name:en"] ?? f.properties?.name;
      if (!name) continue;
      const p = this.m.project(f.geometry.coordinates as [number, number]);
      const d = Math.hypot(p.x - point.x, p.y - point.y);
      if (d < bestD) { bestD = d; best = `${d < 18 ? "" : "Near "}${name}`; }
    }
    return best;
  }

  /** Style layers whose text is a name that opens a card: boundary names of layers that are on, county names, the background map's labels. */
  private nameLayers(): string[] {
    const inp = this.input();
    const own = this.layers.filter((l) => l.names && inp.on[l.id]).map((l) => l.names!.layer);
    return this.shown([...own, ...COUNTY_NAMES, ...Object.keys(LANDMARKS)]);
  }
  /** The name under a point (a finger-sized box), if any. */
  nameAt(point: maplibregl.Point, touch = false): NameHit | null {
    const layers = this.nameLayers();
    if (!layers.length) return null;
    const r = touch ? 14 : 6;
    let best: NameHit | null = null, bestD = Infinity;
    for (const f of this.m.queryRenderedFeatures([[point.x - r, point.y - r], [point.x + r, point.y + r]], { layers })) {
      const p = f.properties ?? {};
      const text = String(p.t ?? p["name:en"] ?? p.name ?? "").trim();
      if (!text) continue;
      const at = f.geometry.type === "Point" ? (f.geometry.coordinates as [number, number]) : null;
      const q = at ? this.m.project(at) : point;
      const d = Math.hypot(q.x - point.x, q.y - point.y);
      if (d >= bestD) continue;
      const ll = this.m.unproject(point);
      const owner = this.layers.find((l) => l.names?.layer === f.layer.id);
      bestD = d;
      best = { text, at: at ?? [ll.lng, ll.lat], ...(owner ? { layer: owner.id } : COUNTY_NAMES.includes(f.layer.id) ? { layer: "agency-counties" } : { landmark: LANDMARKS[f.layer.id] }), ...(Number(p.ele) > 0 ? { ele: Number(p.ele) } : Number(p.ele_ft) > 0 ? { ele: Number(p.ele_ft) / 3.28084 } : {}) };
    }
    return best;
  }

  private onClick = async (e: MapMouseEvent) => {
    const m = this.m;
    const touch = this.input().touch;
    const items = this.here(e.point);
    let taken = false;
    let name: NameHit | null = null, namesTried = false;
    for (const { l, h } of this.groups()) {
      // Names come after marks and before land: a tap on "Placer County" or on a peak's name opens that place's card.
      if (!namesTried && h.priority < NAME_PRIORITY) {
        namesTried = true;
        if ((name = this.nameAt(e.point, touch))) { taken = true; break; }
      }
      const layers = this.shown(h.layers);
      if (!layers.length) continue;
      let f: MapGeoJSONFeature | undefined = m.queryRenderedFeatures(e.point, { layers })[0];
      // Phones: a finger is wide. The nearest point feature in a 22 px box.
      if (!f && h.near && touch) {
        const { x, y } = e.point;
        let bestD = Infinity;
        for (const g of m.queryRenderedFeatures([[x - TAP_SLOP, y - TAP_SLOP], [x + TAP_SLOP, y + TAP_SLOP]], { layers })) {
          if (g.geometry.type !== "Point") continue;
          const p = m.project(g.geometry.coordinates as [number, number]);
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bestD) { f = g; bestD = d; }
        }
      }
      if (!f) continue;
      if ((await h.hit(this.ctx(l), f, e)) !== false) { taken = true; break; }
    }
    if (this.dead) return;
    if (!taken && !namesTried && (name = this.nameAt(e.point, touch))) taken = true;
    if (!taken || name) this.clear();
    this.emit("*", "here", { at: name?.at ?? [e.lngLat.lng, e.lngLat.lat], items, taken, name, near: taken ? null : this.placeNear(e.point) });
  };

  /** Nothing is selected any more (a tap on empty map, Esc). */
  clear() {
    const done = new Set<LayerModule>();
    for (const [id, mod] of this.mods) if (!done.has(mod)) { done.add(mod); mod.clear?.(this.ctx(this.layers.find((x) => x.id === id)!)); }
  }

  destroy() {
    this.dead = true;
    this.m.off("click", this.onClick);
    for (const [id, mod] of this.mods) mod.destroy?.(this.ctx(this.layers.find((x) => x.id === id)!));
    this.hover?.remove();
    this.keep?.stop();
    this.pinned?.popup.remove();
  }
}
