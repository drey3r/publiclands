// Names along boundaries, placed by this code instead of the map library's own line labelling, which drops a name
// whenever the stretch of line inside one tile is short or crooked (so a boundary could cross the screen unnamed).
//
// Each time the map rests, for every boundary layer that is on:
//  - every boundary whose line crosses the screen gets at least one name, and one more for about every `every` pixels
//    of line on screen (so zooming in repeats the name along the line);
//  - a name goes on a stretch that is straight enough for text, just inside the line, turned to follow it;
//  - a name never lands on a place name, a lease mark or another boundary's name: a spot that is taken is skipped and
//    the next free spot along the line is used. Only if no spot on screen is free does a boundary go unnamed.
// From zoom 9.5 the names follow a finer copy of the line and say more (docs/layer-standards.md, "Better as you zoom in").
import type { Map as MLMap, GeoJSONSource } from "maplibre-gl";

/** `max`: at most this many boundaries named in a view, in the file's order (species areas: the largest first). */
export type NamesSpec = { lines: string; source: string; layer: string; from: number; every?: number; max?: number };
type Line = { s: string; l: string; z: number; pts: [number, number][]; box: [number, number, number, number] };
type Entry = { spec: NamesSpec; on: boolean; lines: Line[] | null; last: string; /** 1: placed before the others (a layer made Strong); -1: not placed (Quiet). */ rank?: number; /** Only this name is placed (one selected species). */ only?: string | null };

/** The fuller names and the finest copy of the lines start here; below MID_Z the smoothest copy is used. */
export const NEAR_Z = 9.5;
const MID_Z = 7.5;
const EVERY = 520;
const sizeAt = (z: number) => 10 + (2.5 * Math.max(0, Math.min(7, z - 5))) / 7;

class Names {
  private entries = new Map<string, Entry>();
  /** The last pass, per layer: boundaries with line on screen, names placed, and the boundaries left unnamed (for checks). */
  stats: Record<string, { crossing: number; named: number; missed: string[] }> = {};
  private pass = 0;
  /** How long the last whole pass took, start to finish (it yields between slices). */
  ms = 0;
  constructor(private m: MLMap) {
    // A pass once the map has come to rest after a move: a beat after it reports idle, or 0.9 s after the move ends where
    // the moving water keeps it from ever reporting that (desktop). Never while it moves, never before it has rested:
    // the pass must not hold up the map's own drawing. One more pass 1.2 s later, when the basemap's names and the
    // marks have settled. Nothing while the map sits still.
    m.on("moveend", () => this.soon());
    m.on("movestart", () => this.cancel());
  }
  private timers: ReturnType<typeof setTimeout>[] = [];
  private onIdle: (() => void) | null = null;
  private cancel() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    if (this.onIdle) { this.m.off("idle", this.onIdle); this.onIdle = null; }
    this.pass++; // a pass in flight stops at its next breath
  }
  private soon() {
    this.cancel();
    let started = false;
    const go = () => {
      if (started) return;
      // Never while the map is still loading its own tiles (the first load, or a view just arrived at): look again shortly.
      if (!this.m.loaded() || !this.m.areTilesLoaded()) { this.timers.push(setTimeout(go, 350)); return; }
      started = true;
      void this.place();
      this.timers.push(setTimeout(() => void this.place(), 1200));
    };
    // Not at the instant the map rests: the page does its own work then (the list catches up with the view about
    // 0.6 s after a move), and a pass started on top of it made that one frame longer. A beat later instead.
    this.onIdle = () => { this.onIdle = null; this.timers.push(setTimeout(go, 250)); };
    this.m.once("idle", this.onIdle);
    this.timers.push(setTimeout(go, 900));
  }

  add(id: string, spec: NamesSpec, url: string) {
    if (this.entries.has(id)) return;
    const e: Entry = { spec, on: false, lines: null, last: "" };
    this.entries.set(id, e);
    fetch(url).then((r) => r.json()).then((fc: { features: { properties: { s?: string; l?: string; n?: string; z?: number }; geometry: { coordinates: [number, number][] } }[] }) => {
      e.lines = fc.features.map((f) => {
        const pts = f.geometry.coordinates;
        const box: [number, number, number, number] = [180, 90, -180, -90];
        for (const [x, y] of pts) { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; }
        const s = f.properties.s ?? f.properties.n ?? "";
        return { s, l: f.properties.l ?? s, z: f.properties.z ?? 0, pts, box };
      });
      this.soon();
    }).catch((err) => console.warn(`[names ${id}]`, err));
  }
  /** A layer made Strong has its names placed first; a Quiet layer's are dropped. */
  setRank(id: string, rank: number) {
    const e = this.entries.get(id);
    if (!e || (e.rank ?? 0) === rank) return;
    e.rank = rank;
    if (e.on) this.soon();
  }
  /** Name only one boundary of a layer (a selected species' area); null names them all again. */
  setOnly(id: string, name: string | null) {
    const e = this.entries.get(id);
    if (!e || (e.only ?? null) === name) return;
    e.only = name;
    if (e.on) this.soon();
  }
  setOn(id: string, on: boolean) {
    const e = this.entries.get(id);
    if (!e || e.on === on) return;
    e.on = on;
    this.soon();
  }

  /** Style layers a boundary name must stay off: every other label and every mark drawn as a circle or an icon. */
  private blockers(own: Set<string>): string[] {
    const m = this.m;
    return m.getLayersOrder().filter((id) => {
      // The invisible "-block" layers pad lease marks generously for the basemap's labels; a boundary name keeps off
      // the marks themselves (their circle layers), which leaves it room at statewide zooms.
      if (own.has(id) || id.endsWith("-block")) return false;
      const l = m.getLayer(id);
      return !!l && (l.type === "symbol" || l.type === "circle") && m.getLayoutProperty(id, "visibility") !== "none";
    });
  }

  /** One pass. The work is done in breaths of about 6 ms so the page never stalls; a newer pass, or the map moving, drops this one. */
  async place() {
    const m = this.m;
    const token = ++this.pass;
    if (m.isMoving()) return;
    let slice = performance.now();
    const on = [...this.entries.values()].filter((e) => e.on && e.lines && (e.rank ?? 0) >= 0);
    if (!on.length) { for (const e of this.entries.values()) if (e.last !== "") this.write(e, []); return; }
    const z = m.getZoom();
    const c = m.getContainer();
    const W = c.clientWidth, H = c.clientHeight, PAD = 14;
    const b = m.getBounds();
    const view: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    const blockers = this.blockers(new Set([...this.entries.values()].map((e) => e.spec.layer)));
    const size = sizeAt(z);
    const level = z >= NEAR_Z ? 2 : z >= MID_Z ? 1 : 0;
    const near = z >= NEAR_Z;
    const covers = [...document.querySelectorAll<HTMLElement>("[data-map-cover]")].map((el) => { const r = el.getBoundingClientRect(), o = c.getBoundingClientRect(); return [r.left - o.left - 6, r.top - o.top - 6, r.right - o.left + 6, r.bottom - o.top + 6]; });
    const taken: [number, number, number][] = []; // names already placed this pass: x, y, radius
    const bearing = m.getBearing();
    const free = (x0: number, y0: number, x1: number, y1: number, w: number) => {
      const n = Math.max(2, Math.ceil(w / (size * 1.6)));
      const r = size * 0.8;
      const pts: [number, number][] = [];
      for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
      for (const [x, y] of pts) {
        for (const t of taken) if (Math.hypot(t[0] - x, t[1] - y) < t[2] + r + 4) return false;
        for (const k of covers) if (x > k[0] && x < k[2] && y > k[1] && y < k[3]) return false; // under a panel or a card
      }
      if (!blockers.length) return true;
      // A few looks along the text, each the box around one stretch of it (a look at the whole box a slanted name
      // spans is slow statewide; a look per letter is slow on a phone).
      const k = Math.min(4, Math.max(1, Math.ceil(w / (size * 5))));
      for (let i = 0; i < k; i++) {
        const ax = x0 + ((x1 - x0) * i) / k, ay = y0 + ((y1 - y0) * i) / k, bx = x0 + ((x1 - x0) * (i + 1)) / k, by = y0 + ((y1 - y0) * (i + 1)) / k;
        if (m.queryRenderedFeatures([[Math.min(ax, bx) - r, Math.min(ay, by) - r], [Math.max(ax, bx) + r, Math.max(ay, by) + r]], { layers: blockers }).length) return false;
      }
      return true;
    };
    const put = (out: GeoJSON.Feature[], text: string, x0: number, y0: number, x1: number, y1: number, w: number, ang: number) => {
      const ll = m.unproject([(x0 + x1) / 2, (y0 + y1) / 2]);
      out.push({ type: "Feature", properties: { t: text, r: Math.round(ang + bearing) }, geometry: { type: "Point", coordinates: [+ll.lng.toFixed(5), +ll.lat.toFixed(5)] } });
      const steps = Math.max(2, Math.ceil(w / (size * 1.6)));
      for (let i = 0; i <= steps; i++) taken.push([x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, size * 0.8]);
    };
    /** Level beside a small shape: below first, then above, right, left. */
    const beside = (out: GeoJSON.Feature[], text: string, w: number, runs: { p: [number, number][] }[], roomy: boolean) => {
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const r of runs) for (const [x, y] of r.p) { if (x < bx0) bx0 = x; if (y < by0) by0 = y; if (x > bx1) bx1 = x; if (y > by1) by1 = y; }
      // A speck has nothing to name. A name beside a shape is only clear for a really small one, or (up to 320 px)
      // in a layer of a few large areas; beside one county among fifty it would sit on its neighbour.
      const most = roomy ? 320 : 56;
      if ((bx1 - bx0 < 6 && by1 - by0 < 6) || bx1 - bx0 > most || by1 - by0 > most) return false;
      const mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2, g = size * 0.9;
      const hw = w / 2, G = g + size * 1.3;
      for (const [cx, cy] of [[mx, by1 + g], [mx, by0 - g], [bx1 + g + hw, my], [bx0 - g - hw, my], [bx1 + g + hw, by1], [bx1 + g + hw, by0], [bx0 - g - hw, by1], [bx0 - g - hw, by0], [mx, by1 + G], [mx, by0 - G], [bx1 + G + hw, my], [bx0 - G - hw, my]]) {
        if (cx - w / 2 < 4 || cx + w / 2 > W - 4 || cy < size || cy > H - size) continue;
        if (!free(cx - w / 2, cy, cx + w / 2, cy, w)) continue;
        put(out, text, cx - w / 2, cy, cx + w / 2, cy, w, -bearing);
        return true;
      }
      return false;
    };

    const stats: Names["stats"] = {};
    const t0 = performance.now();
    await new Promise((r) => setTimeout(r, 0));
    if (token !== this.pass || m.isMoving()) return;
    slice = performance.now();
    // Layers with the fewest lines go first (nine water boards before fifty-eight counties), so the big areas are not
    // crowded out by the many small ones.
    on.sort((a, b2) => (b2.rank ?? 0) - (a.rank ?? 0) || a.lines!.length - b2.lines!.length);
    const outs = new Map<Entry, GeoJSON.Feature[]>();
    for (const e of on) {
      const out: GeoJSON.Feature[] = [];
      const st = (stats[e.spec.layer] = { crossing: 0, named: 0, missed: [] as string[] });
      if (z >= e.spec.from) {
        const every = e.spec.every ?? EVERY;
        // Boundaries by name: every line of that name that reaches into the view, by level of detail.
        const groups = new Map<string, { short: string; by: Line[][] }>();
        const top = e.lines!.reduce((a, l) => Math.max(a, l.z), 0);
        for (const l of e.lines!) {
          if (l.box[2] < view[0] || l.box[0] > view[2] || l.box[3] < view[1] || l.box[1] > view[3]) continue;
          const k = near ? l.l : l.s;
          if (!k || (e.only && l.s !== e.only)) continue;
          const g = groups.get(k) ?? groups.set(k, { short: l.s, by: [] }).get(k)!;
          (g.by[l.z] ??= []).push(l);
        }
        // The level of detail for this zoom first; if a name finds no room on it, the smoother copies are tried
        // (their straighter stretches take text more easily), so a boundary on screen is not left unnamed.
        const order: number[] = [];
        for (let lv = Math.min(level, top); lv >= Math.max(0, Math.min(level, top) - 1); lv--) order.push(lv);
        for (const [full, grp] of groups) {
          if (e.spec.max && !e.only && st.named >= e.spec.max) break;
          if (performance.now() - slice > 6) {
            await new Promise((r) => setTimeout(r, 0));
            if (token !== this.pass || m.isMoving()) return;
            slice = performance.now();
          }
          let crossed = false; const start = out.length; const byLevel = grp.by;
          // The fuller name first; if it finds no room anywhere on screen, the short one (it fits where the long one cannot).
          for (const text of grp.short && grp.short !== full ? [full, grp.short] : [full]) { if (out.length > start) break; for (const lv of order) {
          const lines = byLevel[lv];
          if (!lines?.length) continue;
          const before = out.length;
          const last = lv === order[order.length - 1];
          const w = text.length * size * 0.56 + size;
          // The stretches of line on screen, as runs of screen points.
          const runs: { p: [number, number][]; len: number; inside: 1 | -1 }[] = [];
          for (const l of lines) {
            const sp = l.pts.map((q) => { const s = m.project(q); return [s.x, s.y] as [number, number]; });
            let area = 0;
            for (let i = 1; i < sp.length; i++) area += sp[i - 1][0] * sp[i][1] - sp[i][0] * sp[i - 1][1];
            const inside = area > 0 ? 1 : -1; // which side of the direction of travel the boundary's own area is on (screen y runs down)
            let cur: [number, number][] = [];
            const end = () => { if (cur.length > 1) { let len = 0; for (let i = 1; i < cur.length; i++) len += Math.hypot(cur[i][0] - cur[i - 1][0], cur[i][1] - cur[i - 1][1]); runs.push({ p: cur, len, inside }); } cur = []; };
            for (let i = 1; i < sp.length; i++) {
              const seg = clip(sp[i - 1], sp[i], PAD, PAD, W - PAD, H - PAD);
              if (!seg) { end(); continue; }
              if (cur.length && (cur[cur.length - 1][0] !== seg[0][0] || cur[cur.length - 1][1] !== seg[0][1])) end();
              if (!cur.length) cur.push(seg[0]);
              cur.push(seg[1]);
            }
            end();
          }
          if (runs.some((r) => r.len >= 60)) crossed = true;
          const fit = runs.filter((r) => r.len >= w * 1.05).sort((a, b2) => b2.len - a.len);
          if (!fit.length && !last) continue;
          if (!fit.length) {
            // Too small on screen for text along its line (the Tahoe Region statewide, a small county, an island).
            if (runs.length) beside(out, text, w, runs, groups.size <= 12);
            break;
          }
          const total = fit.reduce((a, r) => a + r.len, 0);
          let want = Math.max(1, Math.round(total / every));
          for (const r of fit) {
            if (want <= 0) break;
            const n = Math.max(1, Math.min(want, Math.round(r.len / every) || 1));
            want -= n;
            const cum = [0];
            for (let i = 1; i < r.p.length; i++) cum.push(cum[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]));
            const at = (d: number): [number, number] => {
              let i = 1;
              while (i < cum.length - 1 && cum[i] < d) i++;
              const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
              return [r.p[i - 1][0] + (r.p[i][0] - r.p[i - 1][0]) * t, r.p[i - 1][1] + (r.p[i][1] - r.p[i - 1][1]) * t];
            };
            const span = r.len / n;
            for (let k = 0; k < n; k++) {
              const centre = (k + 0.5) * span;
              const reach = Math.max(0, span / 2 - 8);
              // Every spot within reach of the target, measured once: how far the line strays from straight text
              // there. Tried straightest first, then nearest the target; a bent stretch only on the last level.
              const spots: { off: number; cls: number; a: [number, number]; b: [number, number]; chord: number; worst: number }[] = [];
              for (let off = 0; off <= reach; off += 16) for (const d of off ? [centre - off, centre + off] : [centre]) {
                if (d - w / 2 < 0 || d + w / 2 > r.len) continue;
                const a = at(d - w / 2), bpt = at(d + w / 2);
                const dx = bpt[0] - a[0], dy = bpt[1] - a[1], chord = Math.hypot(dx, dy);
                if (chord < w * 0.55) continue;
                let worst = 0;
                for (let i = 0; i < cum.length; i++) if (cum[i] > d - w / 2 && cum[i] < d + w / 2) worst = Math.max(worst, Math.abs((r.p[i][0] - a[0]) * dy - (r.p[i][1] - a[1]) * dx) / chord);
                const cls = worst <= size * 0.5 ? 0 : worst <= size * 1.1 ? 1 : worst <= size * 2.2 ? 2 : worst <= size * 3.5 ? 3 : 4;
                if (cls > (last ? 4 : 2)) continue;
                spots.push({ off, cls, a, b: bpt, chord, worst });
              }
              spots.sort((p, q) => p.cls - q.cls || p.off - q.off);
              for (const sp of spots.slice(0, 12)) {
                if (performance.now() - slice > 6) {
                  await new Promise((r) => setTimeout(r, 0));
                  if (token !== this.pass || m.isMoving()) return;
                  slice = performance.now();
                }
                const dx = sp.b[0] - sp.a[0], dy = sp.b[1] - sp.a[1];
                // Just inside the line (the normal on the boundary's own side), one text height in, or two if that is taken.
                const nx = (-dy / sp.chord) * r.inside, ny = (dx / sp.chord) * r.inside;
                const ux = dx / sp.chord, uy = dy / sp.chord, mx = (sp.a[0] + sp.b[0]) / 2, my = (sp.a[1] + sp.b[1]) / 2;
                let ok = false, x0 = 0, y0 = 0, x1 = 0, y1 = 0;
                for (const g of [0.95, 2.1, 3.25]) {
                  if (performance.now() - slice > 5) {
                    await new Promise((r) => setTimeout(r, 0));
                    if (token !== this.pass || m.isMoving()) return;
                    slice = performance.now();
                  }
                  const gap = size * g + Math.min(sp.worst, size * 2) * 0.5;
                  x0 = mx - (ux * w) / 2 + nx * gap; y0 = my - (uy * w) / 2 + ny * gap; x1 = mx + (ux * w) / 2 + nx * gap; y1 = my + (uy * w) / 2 + ny * gap;
                  if (Math.min(x0, x1) < 4 || Math.max(x0, x1) > W - 4 || Math.min(y0, y1) < 4 || Math.max(y0, y1) > H - 4) continue;
                  if (free(x0, y0, x1, y1, w)) { ok = true; break; }
                }
                if (!ok) continue;
                let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
                if (ang > 90) ang -= 180; else if (ang <= -90) ang += 180;
                put(out, text, x0, y0, x1, y1, w, ang);
                break;
              }
            }
          }
          // Nowhere along the line was free: a small shape wholly on screen takes its name beside it instead.
          if (last && out.length === before) beside(out, text, w, runs, groups.size <= 12);
          if (out.length > before) break;
        }
        }
        if (crossed) { st.crossing++; if (out.length > start) st.named++; else st.missed.push(full); } }
      }
      outs.set(e, out);
    }
    for (const [e, out] of outs) this.write(e, out);
    this.stats = stats;
    this.ms = Math.round(performance.now() - t0);
    for (const e of this.entries.values()) if ((!e.on || (e.rank ?? 0) < 0) && e.last !== "") this.write(e, []);
  }

  /** Only a real change reaches the map (setting the same names again would redraw it and never let it rest). */
  private write(e: Entry, feats: GeoJSON.Feature[]) {
    const key = feats.length ? JSON.stringify(feats.map((f) => [f.properties, (f.geometry as GeoJSON.Point).coordinates])) : "";
    if (key === e.last) return;
    const src = this.m.getSource(e.spec.source) as GeoJSONSource | undefined;
    if (!src) return;
    e.last = key;
    src.setData({ type: "FeatureCollection", features: feats });
  }
}

/** The part of a segment inside a box (Liang–Barsky), or null. */
function clip(a: [number, number], b: [number, number], x0: number, y0: number, x1: number, y1: number): [[number, number], [number, number]] | null {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [t0 === 0 ? a : [a[0] + dx * t0, a[1] + dy * t0], t1 === 1 ? b : [a[0] + dx * t1, a[1] + dy * t1]];
}

const hosts = new WeakMap<MLMap, Names>();
export function boundaryNames(m: MLMap): Names {
  let n = hosts.get(m);
  if (!n) {
    hosts.set(m, (n = new Names(m)));
    if (typeof window !== "undefined" && (window as unknown as { __map?: MLMap }).__map === m) (window as unknown as { __names: Names }).__names = n;
  }
  return n;
}
