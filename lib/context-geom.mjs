// Geometry for "context": which published boundaries contain a point, and whether the point is near enough to the
// line that the honest answer is "at the edge of". Plain JavaScript with no imports, because three things share it:
// the build (scripts/build-context.mjs), `npm run layer:new`, and the browser's context worker.
//
// A context feature is a GeoJSON Polygon or MultiPolygon. An index holds every feature's edges in a grid, so a
// lookup reads only the edges near the point; a cell with no edge of a feature near it is wholly inside or wholly
// outside that feature, and that answer is worked out once per cell.

const M_PER_DEG = 111320;
export const metresToDeg = (m) => m / M_PER_DEG;

/** Douglas-Peucker on one ring or line, tolerance in metres (longitude scaled by the ring's latitude). */
export function simplifyRing(ring, tolM, closed = true) {
  if (ring.length <= 4) return ring;
  const k = Math.cos((ring[0][1] * Math.PI) / 180);
  const tol = metresToDeg(tolM);
  const t2 = tol * tol;
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    const ax = ring[a][0] * k, ay = ring[a][1], bx = ring[b][0] * k, by = ring[b][1];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let worst = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const px = ring[i][0] * k - ax, py = ring[i][1] - ay;
      let d2;
      if (len2 === 0) d2 = px * px + py * py;
      else {
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
        const ex = px - t * dx, ey = py - t * dy;
        d2 = ex * ex + ey * ey;
      }
      if (d2 > worst) { worst = d2; at = i; }
    }
    if (worst > t2) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  const out = [];
  for (let i = 0; i < ring.length; i++) if (keep[i]) out.push(ring[i]);
  // A closed ring needs four points to be a polygon; a ring that simplifies to less is dropped by the caller.
  return closed && out.length < 4 ? [] : out;
}

/** Every polygon of a geometry as [outer, ...holes]. */
export const polygonsOf = (g) => (!g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);

/** A geometry simplified ring by ring and rounded (default 5 decimals, about a metre). Tiny rings are dropped. */
export function simplifyGeometry(g, tolM, decimals = 5) {
  const f = 10 ** decimals;
  const round = (r) => r.map(([x, y]) => [Math.round(x * f) / f, Math.round(y * f) / f]);
  const polys = [];
  for (const poly of polygonsOf(g)) {
    const rings = [];
    for (let i = 0; i < poly.length; i++) {
      const r = round(simplifyRing(poly[i], tolM));
      if (r.length >= 4) rings.push(r);
      else if (i === 0) { rings.length = 0; break; }
    }
    if (rings.length) polys.push(rings);
  }
  return polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys };
}

function inRing(x, y, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function inPolys(x, y, polys) {
  for (const poly of polys) {
    if (!inRing(x, y, poly[0])) continue;
    let hole = false;
    for (let i = 1; i < poly.length; i++) if (inRing(x, y, poly[i])) { hole = true; break; }
    if (!hole) return true;
  }
  return false;
}

/** The grid size for a layer whose "at the edge of" band is `edgeM` metres wide: never finer than 0.02 degrees. */
export const cellFor = (edgeM) => Math.max(0.02, metresToDeg(edgeM) * 1.05);

/**
 * An index over context features. `cell` is the grid size in degrees; it must be at least the widest "edge" distance
 * asked of it (0.02 degrees is about 2 km).
 */
export function makeIndex(features, cell = 0.02) {
  const feats = features.map((f) => {
    const polys = polygonsOf(f.geometry);
    const b = [180, 90, -180, -90];
    for (const p of polys) for (const [x, y] of p[0]) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
    return { polys, b, props: f.properties ?? {} };
  });
  /** cell key -> flat [feature, x1, y1, x2, y2, ...] */
  const grid = new Map();
  const key = (cx, cy) => cx * 100000 + cy;
  const put = (cx, cy, fi, x1, y1, x2, y2) => {
    const k = key(cx, cy);
    let a = grid.get(k);
    if (!a) grid.set(k, (a = []));
    a.push(fi, x1, y1, x2, y2);
  };
  feats.forEach((f, fi) => {
    for (const poly of f.polys) for (const ring of poly) for (let i = 1; i < ring.length; i++) {
      let [x1, y1] = ring[i - 1];
      const [x2, y2] = ring[i];
      // A long edge is filed piece by piece, so it only lands in the cells it passes through.
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / cell));
      for (let s = 1; s <= n; s++) {
        const nx = x1 + (x2 - x1) / (n - s + 1), ny = y1 + (y2 - y1) / (n - s + 1);
        const c0 = Math.floor(Math.min(x1, nx) / cell), c1 = Math.floor(Math.max(x1, nx) / cell);
        const r0 = Math.floor(Math.min(y1, ny) / cell), r1 = Math.floor(Math.max(y1, ny) / cell);
        for (let cx = c0; cx <= c1; cx++) for (let cy = r0; cy <= r1; cy++) put(cx, cy, fi, x1, y1, nx, ny);
        x1 = nx; y1 = ny;
      }
    }
  });
  const whole = new Map(); // "cell:feature" -> inside? (cells with no edge of that feature in them or beside them)
  /**
   * How a point relates to each feature: "in" (inside, farther than `edgeM` from its boundary), "edge" (within
   * `edgeM` of its boundary, either side). Features the point is clear of are left out.
   */
  function at(x, y, edgeM = 0) {
    const out = [];
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    const kx = Math.cos((y * Math.PI) / 180);
    const edge = metresToDeg(edgeM);
    const pad = edge + cell;
    for (let fi = 0; fi < feats.length; fi++) {
      const f = feats[fi];
      if (x < f.b[0] - pad || x > f.b[2] + pad || y < f.b[1] - pad || y > f.b[3] + pad) continue;
      let near = false, d2 = Infinity;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const a = grid.get(key(cx + dx, cy + dy));
        if (!a) continue;
        for (let i = 0; i < a.length; i += 5) {
          if (a[i] !== fi) continue;
          near = true;
          if (!edgeM) continue;
          const ax = (a[i + 1] - x) * kx, ay = a[i + 2] - y, bx = (a[i + 3] - x) * kx, by = a[i + 4] - y;
          const sx = bx - ax, sy = by - ay, l2 = sx * sx + sy * sy;
          const t = l2 ? Math.max(0, Math.min(1, -(ax * sx + ay * sy) / l2)) : 0;
          const ex = ax + t * sx, ey = ay + t * sy, e2 = ex * ex + ey * ey;
          if (e2 < d2) d2 = e2;
        }
      }
      if (near) {
        if (edgeM && d2 <= edge * edge) out.push({ i: fi, rel: "edge", props: f.props });
        else if (inPolys(x, y, f.polys)) out.push({ i: fi, rel: "in", props: f.props });
      } else {
        const wk = `${cx},${cy},${fi}`;
        let w = whole.get(wk);
        if (w === undefined) whole.set(wk, (w = inPolys((cx + 0.5) * cell, (cy + 0.5) * cell, f.polys)));
        if (w) out.push({ i: fi, rel: "in", props: f.props });
      }
    }
    return out;
  }
  return { at, count: feats.length };
}

/**
 * A site that is an area or several points (a land unit's outline, a lease's points): "in" a feature when any of its
 * points is inside and clear of the line, "edge" when the nearest it comes is within `edgeM` of the line.
 */
export function relateMany(index, pts, edgeM) {
  const best = new Map();
  for (const [x, y] of pts) for (const r of index.at(x, y, edgeM)) {
    const cur = best.get(r.i);
    if (!cur || (cur.rel === "edge" && r.rel === "in")) best.set(r.i, r);
  }
  return [...best.values()].sort((a, b) => a.i - b.i);
}

/**
 * A layer may hold one agency's area in several pieces (a county's land and its offshore waters). Hits of one name
 * are one answer: "in" if any piece says so, and also when two pieces both say "edge" (the place is on the seam
 * between them, inside the whole).
 */
export function sameName(hits) {
  const by = new Map();
  for (const h of hits) {
    const k = h.props.a ?? h.props.n ?? h.i;
    const cur = by.get(k);
    if (!cur) by.set(k, { ...h });
    else if (cur.rel === "edge" || h.rel === "in") cur.rel = "in";
  }
  return [...by.values()];
}
