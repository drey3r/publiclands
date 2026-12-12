// Creature studio: plant templates.
//
// Same idea as templates.js, for things that stay rooted. Each plant is one
// small ink-line drawing seen from the side, standing on the bottom edge of
// its box, coloured through three CSS variables:
//   --c1 flower, --c2 leaf, --c3 accent (flower centre, pods, or bark).
// Optional details are groups with class "m-<mark>", kept only when the
// plant's recipe asks for them. Anything with class "pl-bloom" breathes.
//
// kind 'rooted': does not travel. How it moves depends on what it is:
//   gait 'breeze'  trees and shrubs: the whole crown leans a little, slowly
//   gait 'bend'    stemmed flowers: the base stays put and the top swings
//   gait 'shiver'  grasses: the same, quicker and further
//   gait 'tremble' low mats: a small uneven flutter
//   gait 'still'   succulents and Joshua trees: only the flowers breathe
// amp is how far (degrees), sway is how long one swing takes (seconds).
// studio.js then adjusts both for the plant's size and its setting (wind).
// drift 'seed' lets a seed lift off now and then; 'petal' lets one fall.

const K = '#2b2a26';
const GREEN = '#5d7446';
const WOOD = '#7a5a40';
const O = `stroke="${K}" stroke-width="0.8" stroke-linejoin="round" stroke-linecap="round"`;
const OT = `stroke="${K}" stroke-width="0.55" stroke-linejoin="round" stroke-linecap="round"`;
const T = `stroke="${K}" stroke-width="0.6" stroke-linecap="round" fill="none"`;
const p1 = 'style="fill:var(--c1)"';
const p2 = 'style="fill:var(--c2)"';
const p3 = 'style="fill:var(--c3)"';
const n = (v) => Number(v.toFixed(2));

const stem = (d, w = 1, col = GREEN) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// A leaf growing from (x, y), length l, pointing along angle a (degrees; -90 is straight up).
const leaf = (x, y, l, a, w, fill = p2) => `<ellipse cx="${n(l / 2)}" cy="0" rx="${n(l / 2)}" ry="${n(w || l * 0.26)}" transform="translate(${x} ${y}) rotate(${a})" ${fill} ${OT}/>`;
const circ = (x, y, r, fill = p1, o = OT) => `<circle cx="${x}" cy="${y}" r="${r}" ${fill} ${o}/>`;
const ell = (x, y, rx, ry, fill = p1, rot = 0, o = OT) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${rot ? `transform="rotate(${rot} ${x} ${y})"` : ''} ${fill} ${o}/>`;
const dotK = (x, y, r = 0.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/>`;
const ring = (x, y, d, count, pr, fill = p1, rot = 0) => Array.from({ length: count }, (_, i) => {
  const a = ((i / count) * 360 + rot - 90) * Math.PI / 180;
  return circ(n(x + Math.cos(a) * d), n(y + Math.sin(a) * d), n(pr), fill);
}).join('');
// A simple open flower: petals round a centre.
const flower = (x, y, r, count = 5, o = {}) => `<g class="pl-bloom">${ring(x, y, r * 0.56, count, r * 0.5, o.fill || p1, o.rot || 0)}${circ(x, y, n(r * 0.3), o.eye || p3)}</g>`;
const rays = (x, y, r, count, fill = p1) => Array.from({ length: count }, (_, i) => `<ellipse cx="${n(r * 0.62)}" cy="0" rx="${n(r * 0.4)}" ry="${n(r * 0.17)}" transform="translate(${x} ${y}) rotate(${n((i / count) * 360)})" ${fill} ${OT}/>`).join('');
// A daisy head: rays are a mark, so rayless daisies simply leave it out.
const head = (x, y, r, count = 12) => `<g class="pl-bloom"><g class="m-rays">${rays(x, y, r, count)}</g>${circ(x, y, n(r * 0.42), p3, O)}</g>`;
const star = (cx, cy, arms, outer, inner, fill = p1, rot = 0) => {
  const p = [];
  for (let i = 0; i < arms * 2; i += 1) {
    const r = i % 2 ? inner : outer, a = (i / (arms * 2)) * Math.PI * 2 + rot;
    p.push(`${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r)}`);
  }
  return `<polygon points="${p.join(' ')}" ${fill} ${OT}/>`;
};
// Small leaflets in pairs along a line, as on a pea or a fern.
const pinnate = (x0, y0, x1, y1, pairs, len) => {
  const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
  let out = '';
  for (let i = 1; i <= pairs; i += 1) {
    const t = i / (pairs + 0.5), x = n(x0 + (x1 - x0) * t), y = n(y0 + (y1 - y0) * t);
    out += leaf(x, y, len, ang - 62, len * 0.3) + leaf(x, y, len, ang + 62, len * 0.3);
  }
  return out;
};
const palm = (x, y, r, count = 7) => Array.from({ length: count }, (_, i) => leaf(x, y, r, (i / count) * 360, r * 0.2)).join('');
const tri = (x, y, r) => ring(x, y, r * 0.55, 3, r * 0.55, p2);
// A grass blade or strap leaf: a coloured stroke with an ink edge under it.
const blade = (d, w = 1.2, col = 'var(--c2)') => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${n(w + 0.9)}" stroke-linecap="round"/><path d="${d}" fill="none" style="stroke:${col}" stroke-width="${w}" stroke-linecap="round"/>`;
const pom = (x, y, r) => `<g class="pl-bloom">${ring(x, y, r * 0.5, 5, r * 0.55)}${circ(x, y, n(r * 0.36), p3)}</g>`;
const peaFl = (x, y, s = 1) => `${ell(x, y, n(1.5 * s), n(1.2 * s))}<circle cx="${x}" cy="${n(y + 0.5 * s)}" r="${n(0.55 * s)}" ${p3}/>`;
const ticks = (d, col = '#f6f2e8', w = 0.6) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
const turk = (x, y) => `<g class="pl-bloom"><path d="M${x} ${y} c-2.8 .8 -4.2 3 -3.8 5.6 c1.4 -1.4 2.6 -1.9 3.8 -1.9 c1.2 0 2.4 .5 3.8 1.9 c.4 -2.6 -1 -4.8 -3.8 -5.6 Z" ${p1} ${O}/>
  <path d="M${x - 0.9} ${y + 3.7} l-.6 3.4 M${x} ${y + 3.7} l0 3.9 M${x + 0.9} ${y + 3.7} l.6 3.4" ${T}/>
  <circle cx="${x - 1.5}" cy="${y + 7.3}" r=".7" ${p3}/><circle cx="${x}" cy="${y + 7.8}" r=".7" ${p3}/><circle cx="${x + 1.5}" cy="${y + 7.3}" r=".7" ${p3}/>
  <g class="m-spots">${dotK(x - 1.6, y + 2.2, 0.4)}${dotK(x + 1.4, y + 2, 0.4)}${dotK(x - 0.2, y + 1.4, 0.4)}${dotK(x + 2.4, y + 3.6, 0.4)}${dotK(x - 2.6, y + 3.8, 0.4)}</g></g>`;
const bell = (x, y) => `<g class="pl-bloom"><path d="M${x} ${y} c-2.6 0 -3.1 3 -2.7 5.6 l1.35 -1 l1.35 1 l1.35 -1 l1.35 1 c.4 -2.6 -.1 -5.6 -2.7 -5.6 Z" ${p1} ${O}/>
  <g class="m-checks">${[[-1.3, 1.6], [0.2, 1.2], [1.4, 2], [-0.6, 3], [0.8, 3.4], [-1.6, 4]].map(([a, b]) => `<rect x="${n(x + a - 0.45)}" y="${n(y + b - 0.45)}" width=".9" height=".9" ${p3}/>`).join('')}</g>
  <g class="m-stripes"><path d="M${x - 1.3} ${y + 1} l-.3 3.6 M${x} ${y + 0.6} l0 4.2 M${x + 1.3} ${y + 1} l.3 3.6" fill="none" style="stroke:var(--c3)" stroke-width=".6" stroke-linecap="round"/></g></g>`;
const lance = (x, y, l, a, w) => `<path d="M0 ${-w} C${n(l * 0.5)} ${-w} ${n(l * 0.85)} ${n(-w * 0.5)} ${l} 0 C${n(l * 0.85)} ${n(w * 0.5)} ${n(l * 0.5)} ${w} 0 ${w} Z" transform="translate(${x} ${y}) rotate(${a})" ${p2} ${OT}/>`;
const whorl4 = (x, y, r) => [45, 135, 225, 315].map((a) => leaf(x, y, r, a, r * 0.3)).join('');
const beak = (x, y, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0 C-1.6 -1 -1.8 -4 0 -5.6 C1.2 -4.6 1.8 -1.2 0 0 Z" ${p1} ${OT}/><path d="M-1.5 .4 L0 -2.2 L1.5 .4 Z" ${p3} ${OT}/></g>`;
const R = (o) => ({ kind: 'rooted', gait: 'bend', amp: 4, sway: 4.6, reach: 0, secs: 10, ...o });

export const PLANT_TEMPLATES = {
  // ---------- trees and shrubs ----------
  cypress: R({ gait: 'breeze', amp: 1, sway: 8.5, size: 15, view: '0 0 20 32',
    art: `${stem('M10 32 L10 24', 1.9, WOOD)}<path d="M10 1.6 C14 8 16.6 16 15.6 23 C14 26.6 6 26.6 4.4 23 C3.4 16 6 8 10 1.6 Z" ${p2} ${O}/>
      <path d="M8 11 l1.8 1.8 M11.4 16 l1.8 1.8 M7 19.4 l1.8 1.4 M10.4 7 l1.2 1.4 M9.4 22.6 l2 1" ${T} opacity=".45"/>
      <g class="m-cones">${[[7.8, 14.6], [12.4, 20.4], [9.2, 23], [12, 11.2]].map(([x, y]) => circ(x, y, 1.1, p3)).join('')}</g>` }),
  pine: R({ gait: 'breeze', amp: 0.9, sway: 9.5, size: 22, view: '0 0 28 30',
    art: `<g class="m-snag">${stem('M14.4 9 L20.6 1.6 M17.6 5.2 L22 5.4', 1, '#a39d8f')}</g>${stem('M13 30 C13 23 15.4 16 14.2 8', 2.1, WOOD)}${stem('M13.6 20 L8 15 M14.2 16 L20 15', 1.1, WOOD)}
      ${ell(13.4, 20, 7.6, 3.3, p2, 0, O)}${ell(8.6, 13.6, 6, 3.1, p2, -8, O)}${ell(19.4, 14.2, 6.4, 3.1, p2, 8, O)}${ell(13.8, 7.4, 6.8, 3.5, p2, 0, O)}
      <path d="M9 7 l2 .8 M15 6 l2 1 M5.6 13.6 l2 .6 M18 14 l2.2 .4 M9.6 20 l2.2 .4 M15.6 19.6 l2 .8" ${T} opacity=".45"/>
      <g class="m-cones">${[[11, 8.6], [18.6, 15], [7.6, 14.6], [15.6, 21]].map(([x, y]) => ell(x, y, 0.9, 1.3, p3)).join('')}</g>` }),
  joshua: R({ gait: 'still', size: 20, view: '0 0 28 32',
    art: `${stem('M14 32 L14 19 M14 22 C10.4 19.6 8 17 7.4 11.6 M14 20 C17.6 17.6 20 14.6 20.8 9.4 M14 20 L14 8 M9.4 17 L4.4 15.4', 2.5, WOOD)}
      ${star(7.2, 9.6, 9, 4.3, 1.5, p2)}${star(20.8, 7.6, 9, 4.3, 1.5, p2, 0.3)}${star(14, 5.6, 9, 4.5, 1.6, p2, 0.15)}${star(3.6, 14.6, 8, 3.4, 1.2, p2, 0.2)}
      <g class="m-bloom"><g class="pl-bloom">${ell(7.2, 8.4, 1, 1.6)}${ell(20.8, 6.4, 1, 1.6)}${ell(14, 4.2, 1.1, 1.8)}</g></g>` }),
  manzanita: R({ gait: 'breeze', amp: 1.2, sway: 7, size: 26, view: '0 0 32 22',
    art: `<g class="m-burl"><ellipse cx="16" cy="21" rx="3.6" ry="1.4" ${p3} ${OT}/></g>
      <path d="M16 22 C13 18 8 17.6 5 12.6 M16 22 C15 17 11.6 14.6 11 9.6 M16 22 C17 17 20.4 14.6 21 9.6 M16 22 C19 18 24 17.6 27 12.6 M16 22 C16.6 18 15.4 15 16 11 M9 16.6 C7.6 16.4 6.6 15.6 6 14.6 M23 16.6 C24.4 16.4 25.4 15.6 26 14.6" fill="none" stroke="${K}" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M16 22 C13 18 8 17.6 5 12.6 M16 22 C15 17 11.6 14.6 11 9.6 M16 22 C17 17 20.4 14.6 21 9.6 M16 22 C19 18 24 17.6 27 12.6 M16 22 C16.6 18 15.4 15 16 11 M9 16.6 C7.6 16.4 6.6 15.6 6 14.6 M23 16.6 C24.4 16.4 25.4 15.6 26 14.6" fill="none" style="stroke:var(--c3)" stroke-width="1.4" stroke-linecap="round"/>
      ${circ(4.6, 10.6, 3.5, p2, O)}${circ(27.4, 10.6, 3.5, p2, O)}${circ(8.4, 13.2, 2.5, p2, O)}${circ(23.6, 13.2, 2.5, p2, O)}${circ(10.8, 7.4, 3.8, p2, O)}${circ(21.2, 7.4, 3.8, p2, O)}${circ(16, 9.2, 3.1, p2, O)}${circ(16, 4.8, 3.3, p2, O)}
      <path d="M3.6 10 l1.4 .8 M10 6.4 l1.4 .8 M15.2 4 l1.4 .8 M20.6 6.6 l1.4 .6 M26.6 10 l1.4 .6 M15.4 9 l1.2 .6" ${T} opacity=".4"/>
      <g class="m-urns"><g class="pl-bloom">${[[3.4, 14.4], [7.6, 16], [13.2, 11.6], [18.8, 11.6], [24.4, 16], [28.6, 14.4]].map(([x, y]) => ell(x, y, 0.95, 1.3)).join('')}</g></g>
      <g class="m-berries">${[[2.6, 8.4], [8.6, 4.8], [13.6, 2.6], [23.6, 4.8], [29.6, 8.6], [18.6, 7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".95" fill="#b23a2e" ${OT}/>`).join('')}</g>` }),
  shrub: R({ gait: 'breeze', amp: 1.4, sway: 6.4, size: 25, view: '0 0 30 22',
    art: `${stem('M12.6 22 L11.4 18.6 M15 22 L15 18.6 M17.4 22 L18.6 18.6', 1.3, WOOD)}<g transform="translate(0 0.6)">
      <g class="m-plumes"><path d="M8 8 q-2 -4.4 -5.4 -3.2 M16 4 q0 -4 3.4 -3.6 M24 8 q3 -3.4 5.2 -1 M22 15.6 q4 -.2 5.4 2.6 M5.6 14 q-3.4 0 -4.4 2.6" fill="none" style="stroke:var(--c1)" stroke-width="1.1" stroke-linecap="round"/></g>
      <path d="M4 16 C2 11 6 6 10 7 C11 3 18 2 20 6 C25 5 29 10 26 15 C27 19 22 21 19 19 C16 22 11 21 10 19 C7 20 4 19 4 16 Z" ${p2} ${O}/>
      <g class="m-holly"><path d="M4 13.6 l-1.8 -1 M6 8.2 l-1.4 -1.5 M12 4.2 l-.6 -1.9 M19 4.2 l.8 -1.9 M25.6 8.6 l1.6 -1.1 M27 15 l1.9 .3 M22 20 l1.2 1.5 M8 19.6 l-1.2 1.5" ${T}/></g>
      <path d="M8 12 l1.6 .8 M13 8 l1.6 .8 M19 10 l1.8 .4 M15 16 l1.6 .6 M22.6 14 l1.2 .8" ${T} opacity=".35"/>
      <g class="m-puffs"><g class="pl-bloom">${[[9, 9, 2.4, 1.6], [16, 6, 2.6, 1.7], [22.4, 10, 2.4, 1.6], [13, 13.6, 2.4, 1.6], [20, 15.6, 2.2, 1.5], [7, 14.6, 2, 1.4]].map(([x, y, a, b]) => ell(x, y, a, b)).join('')}</g></g>
      <g class="m-heads">${[[7, 10], [10.6, 7], [14, 5], [18, 5.6], [22, 8], [24.6, 12], [12, 12], [17, 10.6], [20, 14.6], [9, 15.6], [15, 17]].map(([x, y]) => circ(x, y, 1)).join('')}</g>
      <g class="m-blooms">${flower(9, 10, 2.7)}${flower(17, 7, 2.9)}${flower(22.4, 13, 2.6)}${flower(13.4, 15.4, 2.5)}</g>
      <g class="m-berries">${[[6, 12.6], [11.6, 5.6], [20.6, 4.6], [25.6, 12.6], [17, 18.4], [9.6, 18]].map(([x, y]) => circ(x, y, 1, p3)).join('')}</g></g>` }),
  nolina: R({ gait: 'bend', amp: 2.2, sway: 5.6, drift: 'seed', size: 22, view: '0 0 26 32',
    art: `${stem('M13 30 L13 7', 1.2)}<g class="pl-bloom">${ell(13, 8.4, 3.1, 6.4, p1, 0, O)}<path d="M11.4 5 l1.4 1 M13.4 8 l1.4 1 M11.4 10 l1.4 1 M13 12.4 l1.2 .8" ${T} opacity=".45"/></g>
      ${blade('M13 30 Q4 22 1 24')}${blade('M13 30 Q22 22 25 24')}${blade('M13 30 Q6 17 3 15')}${blade('M13 30 Q20 17 23 15')}${blade('M13 30 Q9.6 19 7.6 13')}${blade('M13 30 Q16.4 19 18.4 13')}` }),

  // ---------- daisy family ----------
  daisy: R({ amp: 4.2, sway: 4.4, drift: 'seed', size: 17, view: '0 0 22 30',
    art: `${stem('M11 30 C11 22 10 16 11 9')}
      <g class="m-heads">${stem('M10.6 18 C8 15.6 6 14.6 5 13.4 M10.8 20 C14 18 16 17 17 16', 0.8)}${head(4.6, 11.6, 3.5, 9)}${head(17.4, 14.6, 3.3, 9)}</g>
      ${leaf(11, 24, 6, -150)}${leaf(10.7, 20.6, 5.6, -30)}
      <g class="m-basal">${leaf(11, 29.4, 8.4, -168, 1.5)}${leaf(11, 29.4, 8.4, -12, 1.5)}${leaf(11, 29.4, 6.4, -128, 1.3)}${leaf(11, 29.4, 6.4, -52, 1.3)}</g>
      <g class="m-woolly">${ticks('M10 26 l-1.4 -.6 M11.6 22 l1.4 -.6 M10 17.6 l-1.3 -.6 M11.6 14 l1.3 -.6 M10.2 11.6 l-1.2 -.6')}</g>
      ${head(11, 7.6, 6.2, 13)}` }),
  thistle: R({ amp: 3, sway: 5.2, drift: 'seed', size: 19, view: '0 0 24 32',
    art: `${stem('M12 32 L12 12', 1.4)}
      <g class="m-heads">${stem('M12 19 C16 17 18 15 18.8 13', 1)}${ell(19, 11, 2.6, 2.3, p2, 0, O)}<g class="pl-bloom"><path d="M17 9.6 C16.8 6.6 18 5.8 19 5.8 C20 5.8 21.2 6.6 21 9.6 Z" ${p1} ${O}/></g></g>
      <path d="M12 27 L7 26 L6 23.6 L4 24.6 L2.4 22 L5 21.4 L3.6 19 L7 20.4 L8 18.6 L12 23 Z" ${p2} ${O}/><path d="M12 23 L17 22 L18 19.6 L20 20.6 L21.6 18 L19 17.4 L20.4 15 L17 16.4 L16 14.6 L12 19 Z" ${p2} ${O}/>
      <path d="M8 9.4 l-1.6 -1 M8.4 12 l-1.8 .4 M16 9.4 l1.6 -1 M15.6 12 l1.8 .4 M9.6 13.4 l-1 1.2 M14.4 13.4 l1 1.2" ${T}/>
      ${ell(12, 10.4, 4, 3.5, p2, 0, O)}<g class="m-web">${ticks('M8.6 9.6 L15.4 11.6 M8.6 11.6 L15.4 9.4 M10 8 L14 13 M14 8 L10 13')}</g>
      <g class="pl-bloom"><path d="M8.6 8.4 C8 3.4 10 1.8 12 1.6 C14 1.8 16 3.4 15.4 8.4 Z" ${p1} ${O}/><path d="M10 7 l-.2 -3 M12 7 l0 -3.6 M14 7 l.2 -3" ${T} opacity=".4"/></g>` }),
  tarplant: R({ amp: 4.6, sway: 3.8, size: 20, view: '0 0 26 28',
    art: `${stem('M13 28 L13 12 M13 22 L6.4 14.6 M13 20 L19.6 12.6 M13 16 L9 8.6 M13 14 L18 6.6 M6.4 14.6 L3.2 10.6 M19.6 12.6 L23 9.6', 0.8)}
      <path d="M13 25 l-2 -1 M13 23.6 l2 -1 M10 18.6 l-1.8 .2 M16 16.4 l1.8 .2 M11 12.4 l-1.6 .6 M15.4 10.4 l1.6 .6 M8.6 17 l.2 -1.8 M17.4 15 l-.2 -1.8" fill="none" style="stroke:var(--c2)" stroke-width="1.1" stroke-linecap="round"/>
      ${[[13, 10.6, 3], [3, 9.6, 2.6], [9, 7.2, 2.7], [18, 5.4, 2.8], [23.2, 8.6, 2.6], [6.4, 14, 2.3], [19.8, 12, 2.3]].map(([x, y, r]) => `<g class="pl-bloom">${rays(x, y, r, 7)}${circ(x, y, n(r * 0.4), p3)}<g class="m-dark">${dotK(x, y, n(r * 0.2))}</g></g>`).join('')}` }),

  // ---------- pea family ----------
  pea: R({ gait: 'tremble', amp: 2, sway: 3.6, size: 22, view: '0 0 28 26',
    art: `${stem('M14 26 C13 20 9 16 4.6 13 M14 26 C15 19.6 19 14.6 23.4 11.4 M14 26 L14 14')}
      ${pinnate(14, 25, 4.6, 13, 5, 2.6)}${pinnate(14, 25, 23.4, 11.4, 5, 2.6)}
      <g class="m-woolly">${ticks('M7 15.6 l-.4 -1.6 M10 18.6 l-.6 -1.6 M18 17 l.6 -1.6 M21 13.6 l.4 -1.6 M13 20 l-1.4 -.6 M15 17 l1.4 -.6')}</g>
      <g class="m-pods">${ell(8.4, 19.6, 2.7, 1.7, p3, -32)}${ell(20.4, 18, 2.7, 1.7, p3, 32)}${ell(14.2, 21, 2.3, 1.5, p3, 4)}
        <g class="m-freckles">${dotK(7.8, 19.4, 0.35)}${dotK(9.2, 20, 0.35)}${dotK(20, 17.6, 0.35)}${dotK(21.2, 18.4, 0.35)}${dotK(14, 20.8, 0.35)}</g></g>
      <g class="pl-bloom">${[[14, 13], [12.4, 10.8], [15.6, 10.8], [14, 8.6], [12.8, 6.4], [15.2, 6.4]].map(([x, y]) => peaFl(x, y)).join('')}${ell(14, 4.2, 1.1, 1.3)}</g>` }),
  lupine: R({ amp: 4.6, sway: 5, size: 17, view: '0 0 22 32',
    art: `${stem('M11 32 L11 6 M11 27.4 L5 24.4 M11 25 L17 21.4')}${palm(5, 24.2, 4.4, 7)}${palm(17, 21.2, 4.2, 7)}
      <g class="pl-bloom">${[[8.4, 18], [11, 18.6], [13.6, 18], [8.6, 15], [11, 15.6], [13.4, 15], [9, 12], [11, 12.6], [13, 12], [9.6, 9.2], [12.4, 9.2], [11, 6.6]].map(([x, y]) => `${ell(x, y, 1.5, 1.25)}<g class="m-banner"><circle cx="${x}" cy="${n(y - 0.2)}" r=".6" ${p3}/></g>`).join('')}${ell(11, 4.2, 1, 1.4)}</g>` }),
  clover: R({ gait: 'tremble', amp: 2.2, sway: 3.2, size: 19, view: '0 0 24 24',
    art: `${stem('M12 24 C11 18 8 14 7 10 M12 24 C13 18 16 13 17 8.6 M12 24 L12 15 M10.4 19.6 L4.6 17.4 M13.8 18.6 L19.8 16.4', 0.9)}
      ${tri(4.4, 17.2, 2.4)}${tri(20, 16.2, 2.4)}${tri(12, 13.6, 2.6)}
      <g class="pl-bloom">${circ(7, 7.6, 3.7, p1, O)}<g class="m-base"><path d="M3.5 8.6 A3.7 3.7 0 0 0 10.5 8.6 Z" ${p3} ${OT}/></g><path d="M5 6 q1 -1.4 2 0 q1 -1.4 2 0 M4.6 8.4 q1.2 -1.4 2.4 0 q1.2 -1.4 2.4 0" ${T} opacity=".5"/></g>
      <g class="pl-bloom">${circ(17, 6, 3.9, p1, O)}<g class="m-base"><path d="M13.3 7 A3.9 3.9 0 0 0 20.7 7 Z" ${p3} ${OT}/></g><path d="M15 4.4 q1 -1.4 2 0 q1 -1.4 2 0 M14.6 6.8 q1.2 -1.4 2.4 0 q1.2 -1.4 2.4 0" ${T} opacity=".5"/></g>` }),

  // ---------- buckwheat family ----------
  buckwheat: R({ amp: 3, sway: 3.6, drift: 'seed', size: 22, view: '0 0 28 26',
    art: `${stem('M10 22 L7 9.6 M14 22 L14 6 M18 22 L21 10.6', 0.8, '#8f7a5a')}
      <g class="m-many">${stem('M12 22 L10.4 14 M16 22 L17.8 15', 0.8, '#8f7a5a')}${pom(10.2, 12.4, 2.6)}${pom(18, 13.4, 2.6)}</g>
      <g class="m-umbel">${stem('M14 9 L10.6 4.4 M14 9 L17.6 4 M7 12 L3.6 9 M21 13 L24.6 10', 0.7, '#8f7a5a')}${pom(10.2, 3.4, 2.5)}${pom(18, 3, 2.5)}${pom(3, 8, 2.4)}${pom(25, 9, 2.4)}</g>
      ${[[5.6, 23.4], [8.6, 21.6], [12, 22.8], [15.2, 21.4], [18.4, 22.8], [21.4, 21.8], [23.4, 23.6], [10.4, 24.4], [14, 24.6], [18, 24.4], [6.6, 25]].map(([x, y], i) => ell(x, y, 2.2, 1.3, p2, i % 2 ? 18 : -18)).join('')}
      ${pom(7, 8, 3.2)}${pom(14, 4.6, 3.5)}${pom(21, 9, 3.2)}` }),
  spineflower: R({ gait: 'tremble', amp: 1.6, sway: 2.8, size: 22, view: '0 0 28 18',
    art: `${stem('M14 17 C10 14 6 13 2 12 M14 17 C12 12 9 9 7 6 M14 17 L14 5 M14 17 C16 12 19 9 21 6 M14 17 C18 14 22 13 26 12', 0.8, '#9a5a4a')}
      <g class="m-leaves">${leaf(14, 17, 5.6, -172, 1)}${leaf(14, 17, 5.6, -8, 1)}${leaf(14, 17, 4.4, -140, 0.9)}${leaf(14, 17, 4.4, -40, 0.9)}</g>
      <g class="m-horns"><path d="M2 11.6 l-1.6 -2 M7 5.6 l-1.8 -2 M14 4.4 l0 -2.8 M21 5.6 l1.8 -2 M26 11.6 l1.6 -2 M7 5.6 l.4 -2.6 M21 5.6 l-.4 -2.6" ${T}/></g>
      ${[[2, 11.6, 2.5], [7, 5.6, 2.7], [14, 4.4, 2.9], [21, 5.6, 2.7], [26, 11.6, 2.5], [8.6, 12.8, 2], [19.4, 12.8, 2], [11, 9, 2.1], [17, 9, 2.1]].map(([x, y, r], i) => `<g class="pl-bloom">${star(x, y, 6, r, r * 0.45, p1, i * 0.4)}<circle cx="${x}" cy="${y}" r="${n(r * 0.26)}" ${p3}/></g>`).join('')}` }),

  // ---------- mustard family ----------
  mustard: R({ amp: 4.4, sway: 4.2, size: 17, view: '0 0 22 30',
    art: `${stem('M11 30 C11 22 11 14 11 5')}${leaf(11, 26.4, 6.6, -156, 1.3)}${leaf(11, 23.6, 6, -24, 1.3)}${leaf(11, 20.4, 4.6, -150, 1.1)}
      <g class="m-pods"><path d="M11 13 L16.2 10.6 M11 15.6 L5.8 13.4 M11 18 L16.4 15.8" fill="none" stroke="#7d8a55" stroke-width="1.2" stroke-linecap="round"/></g>
      <g class="m-discs">${stem('M11 13.6 L15 12 M11 16 L7 14.4 M11 18.4 L15 16.8', 0.6)}${circ(15.8, 11.6, 1.7, p3)}${circ(6.2, 14, 1.7, p3)}${circ(15.8, 16.4, 1.7, p3)}</g>
      <g class="m-twin">${stem('M11 13.6 L14.6 12 M11 16.6 L7.4 15', 0.6)}${circ(15.4, 10.8, 1.5, p3)}${circ(16.6, 13, 1.5, p3)}${circ(6.6, 13.8, 1.5, p3)}${circ(5.4, 16, 1.5, p3)}</g>
      <g class="m-urns">${[[7.4, 11.4, -30], [14.6, 13.4, 30], [7.6, 16.4, -30]].map(([x, y, a]) => `<path d="M0 -1.6 C-1.6 -1.2 -1.8 1.2 -.5 1.9 L.5 1.9 C1.8 1.2 1.6 -1.2 0 -1.6 Z" transform="translate(${x} ${y}) rotate(${a})" ${p3} ${OT}/>`).join('')}</g>
      ${flower(7.8, 8.4, 2.5, 4, { rot: 45 })}${flower(14.2, 8.4, 2.5, 4, { rot: 45 })}${flower(11, 4.6, 3.1, 4, { rot: 45 })}` }),
  cress: R({ gait: 'tremble', amp: 1.5, sway: 3.4, size: 24, view: '0 0 30 18',
    art: `${stem('M15 17 C11 15 7 14 3 12 M15 17 C13 13 11 10 9 7 M15 17 C17 13 19 10 21 7 M15 17 C19 15 23 14 27 12 M15 17 L15 11')}
      ${leaf(15, 17, 5, -176, 1.2)}${leaf(15, 17, 5, -4, 1.2)}${leaf(10.6, 15.2, 3.6, -120, 1)}${leaf(19.4, 15.2, 3.6, -60, 1)}${leaf(12, 11.6, 3.4, -170, 0.9)}${leaf(18, 11.6, 3.4, -10, 0.9)}${leaf(6.6, 13.4, 3, -110, 0.9)}${leaf(23.4, 13.4, 3, -70, 0.9)}
      <g class="m-pods">${ell(6.2, 10.6, 1.7, 0.8, 'fill="#8fa05e"', -30)}${ell(23.8, 10.6, 1.7, 0.8, 'fill="#8fa05e"', 30)}${ell(12.4, 7.8, 1.7, 0.8, 'fill="#8fa05e"', 40)}${ell(17.6, 7.8, 1.7, 0.8, 'fill="#8fa05e"', -40)}</g>
      ${flower(3, 11, 2.4, 4, { rot: 45 })}${flower(9, 6, 2.7, 4, { rot: 45 })}${flower(21, 6, 2.7, 4, { rot: 45 })}${flower(27, 11, 2.4, 4, { rot: 45 })}${flower(15, 9.6, 2.5, 4, { rot: 45 })}` }),

  // ---------- mints, paintbrushes, monkeyflowers ----------
  mint: R({ amp: 3.6, sway: 4.8, size: 15, view: '0 0 20 30',
    art: `${stem('M10 30 L10 4', 1.2)}${[25.6, 19.6, 13.6].map((y) => leaf(10, y, 5.2, -160, 1.4) + leaf(10, y, 5.2, -20, 1.4)).join('')}
      <g class="m-spines"><path d="M6 18.6 l-1.8 .8 M14 18.6 l1.8 .8 M6 12.6 l-1.8 .8 M14 12.6 l1.8 .8 M7 7 l-1.6 1 M13 7 l1.6 1 M7 16 l-1.4 -1.4 M13 16 l1.4 -1.4 M7 10 l-1.4 -1.4 M13 10 l1.4 -1.4" fill="none" stroke="#7d8a55" stroke-width=".8" stroke-linecap="round"/></g>
      ${[17.2, 11.2, 5.4].map((y) => `<g class="pl-bloom">${circ(7.4, y, 1.6)}${circ(12.6, y, 1.6)}${circ(10, y - 0.6, 1.7)}<g class="m-lips"><circle cx="7.4" cy="${n(y + 0.4)}" r=".55" ${p3}/><circle cx="12.6" cy="${n(y + 0.4)}" r=".55" ${p3}/><circle cx="10" cy="${n(y - 0.2)}" r=".55" ${p3}/></g></g>`).join('')}
      <g class="m-head"><g class="pl-bloom">${ell(10, 8, 4.6, 1.8, p3, 0, OT)}${circ(10, 5, 4.2, p1, O)}<path d="M7.4 4 q1 -1.6 2 0 q1 -1.6 2 0 M7 6.4 q1.4 -1.6 2.8 0 q1.4 -1.6 2.8 0" ${T} opacity=".5"/></g></g>` }),
  paintbrush: R({ amp: 3.8, sway: 4.6, size: 15, view: '0 0 20 30',
    art: `${stem('M10 30 L10 12', 1.1)}${leaf(10, 26.4, 5.4, -140, 0.9)}${leaf(10, 23.6, 5.4, -40, 0.9)}${leaf(10, 20.6, 4.8, -145, 0.9)}${leaf(10, 18, 4.8, -35, 0.9)}
      <g class="pl-bloom"><path d="M10 15.4 L4.4 10.4 L7 11.2 L5.8 7.4 L10 12 L14.2 7.4 L13 11.2 L15.6 10.4 Z" ${p1} ${O}/>
        <path d="M10 11.8 L5.8 6 L8.2 7.2 L7.8 3.4 L10 7 L12.2 3.4 L11.8 7.2 L14.2 6 Z" ${p1} ${O}/><path d="M10 7.2 L8.4 1.8 L10 3.6 L11.6 1.8 Z" ${p1} ${O}/>
        <g class="m-lips">${ell(7.2, 11, 0.8, 1.3, p3, -30)}${ell(12.8, 11, 0.8, 1.3, p3, 30)}${ell(10, 6.2, 0.8, 1.3, p3)}</g></g>` }),
  birdsbeak: R({ amp: 3.2, sway: 3.6, size: 20, view: '0 0 24 26',
    art: `${stem('M12 26 L12 9 M12 20 C9 17.6 7 15.6 5.6 12 M12 18 C15 15.6 17 13.6 18.4 10 M12 14 C10 12 9 10.6 8.4 8 M12 13 C14 11 15 9.6 15.6 7', 0.8)}
      <path d="M12 24 l-2.4 -1 M12 22.4 l2.4 -1 M9 17.6 l-2 .2 M15 15.6 l2 .2 M12 16.6 l-1.8 -1 M12 11.6 l1.8 -1 M7 14.6 l-1.8 .6 M17 12.6 l1.8 .6" fill="none" style="stroke:var(--c2)" stroke-width="1.1" stroke-linecap="round"/>
      <g class="m-salty">${[[10, 21], [14.4, 19], [8, 16], [16.4, 14], [11, 12], [13.6, 16.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".5" fill="#f6f2e8"/>`).join('')}</g>
      <g class="pl-bloom">${beak(5.4, 11.6, -20)}${beak(18.6, 9.6, 20)}${beak(8.2, 7.6, -10)}${beak(15.8, 6.6, 10)}${beak(12, 8.6)}</g>` }),
  monkeyflower: R({ amp: 3, sway: 4, size: 18, view: '0 0 22 24',
    art: `${stem('M11 24 L11 12')}${leaf(11, 20.4, 5.4, -165, 1.6)}${leaf(11, 20.4, 5.4, -15, 1.6)}${leaf(11, 15.4, 4.6, -160, 1.4)}${leaf(11, 15.4, 4.6, -20, 1.4)}
      <path d="M11 12.6 L7 8.6 M11 12.6 L15.4 9.4" fill="none" style="stroke:var(--c1)" stroke-width="2" stroke-linecap="round"/>${stem('M11 12.6 L7 8.6 M11 12.6 L15.4 9.4', 0.5, K)}
      ${[[6, 7, 3.7], [16.2, 8, 3.4]].map(([x, y, r]) => `<g class="pl-bloom">${ring(x, y, r * 0.56, 5, r * 0.5)}${circ(x, y, n(r * 0.34), p3)}<g class="m-throat">${dotK(x - 0.5, y + 1.1, 0.35)}${dotK(x + 0.6, y + 1, 0.35)}${dotK(x, y + 1.8, 0.35)}</g></g>`).join('')}` }),

  // ---------- other wildflowers ----------
  larkspur: R({ amp: 5.2, sway: 5.4, drift: 'petal', size: 15, view: '0 0 20 32',
    art: `${stem('M10 32 L10 4 M10 29 L4.6 26.4 M10 27 L15.4 24.4')}${palm(4.4, 26.2, 3.6, 6)}${palm(15.6, 24.2, 3.4, 6)}
      ${[[6.4, 19, -1], [13.6, 16.4, 1], [6.6, 13.8, -1], [13.4, 11.2, 1], [7.2, 8.8, -1], [12.6, 6.6, 1]].map(([x, y, s]) => `${stem(`M10 ${y + 1.6} L${x} ${y}`, 0.6)}<path d="M${x} ${y} l${s * -3.2} -1.8" fill="none" style="stroke:var(--c1)" stroke-width="1.1" stroke-linecap="round"/>${flower(x, y, 2.4)}`).join('')}${ell(10, 3.4, 1, 1.4)}` }),
  mallow: R({ amp: 4.8, sway: 5.2, drift: 'petal', size: 15, view: '0 0 20 32',
    art: `${stem('M10 32 L10 4 M10 30 L5 27.6 M10 29 L15 26.4', 1.1)}${circ(4.6, 27, 3.4, p2, O)}${circ(15.4, 25.8, 3.4, p2, O)}<path d="M4.6 27 l-2.4 -1.4 M4.6 27 l0 -2.8 M4.6 27 l2.2 -1.6 M15.4 25.8 l-2.2 -1.6 M15.4 25.8 l0 -2.8 M15.4 25.8 l2.4 -1.4" ${T} opacity=".45"/>
      ${palm(13.6, 21, 2.6, 5)}${flower(6.8, 19, 3.1)}${flower(13.2, 15.6, 3.1)}${flower(7.2, 12, 2.9)}${flower(12.8, 8.8, 2.6)}${flower(10, 5.6, 2.2)}${ell(10, 2.4, 0.9, 1.3)}` }),
  clarkia: R({ amp: 5, sway: 4, drift: 'petal', size: 17, view: '0 0 22 30',
    art: `${stem('M11 30 C10 22 12 14 11 7 M11 19 C8 18 6.4 16.4 5.6 14 M11 21 C14 20 16 18.6 16.6 16', 0.9)}
      <g class="m-basal">${leaf(11, 29.6, 8.4, -168, 1.6)}${leaf(11, 29.6, 8.4, -12, 1.6)}${leaf(11, 29.6, 6.4, -130, 1.3)}${leaf(11, 29.6, 6.4, -50, 1.3)}</g>
      ${leaf(11, 25, 5.6, -150, 0.9)}${leaf(11, 23, 5.4, -30, 0.9)}${leaf(11.4, 14, 4.4, -35, 0.8)}${ell(13.8, 10, 0.9, 1.7, p2, 30)}
      ${[[11, 6, 4.1], [5.4, 12.6, 3.4], [16.8, 14.6, 3.2]].map(([x, y, r]) => `<g class="pl-bloom">${ring(x, y, r * 0.56, 4, r * 0.52, p1, 45)}<g class="m-spot">${ring(x, y, r * 0.62, 4, r * 0.17, p3, 45)}</g>${circ(x, y, n(r * 0.26), p3)}</g>`).join('')}` }),
  phlox: R({ amp: 3, sway: 3.4, size: 18, view: '0 0 22 26',
    art: `${stem('M11 26 L11 13 M11 20.6 L5 12 M11 19.6 L17 11', 0.9)}
      <path d="M11 24 l-2.2 -1.2 M11 24 l2.2 -1.2 M11 17 l-2 -1.2 M11 17 l2 -1.2 M8 16.4 l-2.2 .2 M14 15.4 l2.2 .2 M7 14.6 l.6 -2 M15.2 13.6 l-.6 -2" fill="none" style="stroke:var(--c2)" stroke-width="1.1" stroke-linecap="round"/>
      <g class="m-head">${star(11, 9.6, 9, 5, 2.4, p2)}${star(5, 8.6, 8, 4.4, 2.1, p2, 0.2)}${star(17, 7.6, 8, 4.4, 2.1, p2, 0.4)}</g>
      <g class="m-woolly">${[[11, 12], [5, 10.8], [17, 9.8]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="1.7" fill="#f6f2e8" ${OT}/>`).join('')}</g>
      ${flower(11, 9.4, 3.5)}${flower(5, 8.4, 3)}${flower(17, 7.4, 3)}` }),
  cup: R({ gait: 'tremble', amp: 2, sway: 3, drift: 'petal', size: 19, view: '0 0 24 20',
    art: `${stem('M12 20 C9 16 7 13 6 9.6 M12 20 L12 8 M12 20 C15 16 17 13 18 10.6', 0.9)}${leaf(12, 19.4, 6.4, -172, 1.1)}${leaf(12, 19.4, 6.4, -8, 1.1)}${leaf(12, 18.4, 4.8, -140, 1)}${leaf(12, 18.4, 4.8, -40, 1)}${leaf(9, 14.6, 3, -170, 0.7)}${leaf(15, 14.6, 3, -10, 0.7)}
      ${[[6, 8, 3.5], [18, 9, 3.3], [12, 6.2, 3.8]].map(([x, y, r]) => `<g class="pl-bloom"><g class="m-many">${ring(x, y, r * 0.6, 5, r * 0.46, p1, 36)}</g>${ring(x, y, r * 0.56, 5, r * 0.5)}<g class="m-veins"><path d="${[0, 72, 144, 216, 288].map((a) => { const q = (a - 90) * Math.PI / 180; return `M${n(x + Math.cos(q) * r * 0.35)} ${n(y + Math.sin(q) * r * 0.35)} L${n(x + Math.cos(q) * r * 0.85)} ${n(y + Math.sin(q) * r * 0.85)}`; }).join(' ')}" ${T} opacity=".45"/></g>${circ(x, y, n(r * 0.32), p3)}</g>`).join('')}` }),
  umbel: R({ amp: 3.6, sway: 4.2, size: 19, view: '0 0 24 28',
    art: `${stem('M12 28 L12 14 M12 14 L4 8.4 M12 14 L8 5.4 M12 14 L12 4.4 M12 14 L16 5.4 M12 14 L20 8.4', 0.8)}
      <g class="m-grass">${blade('M12 28 Q8 22 5 21', 0.9)}${blade('M12 28 Q16 22 19 21', 0.9)}${blade('M12 28 Q10 21 9 18', 0.9)}</g>
      ${pinnate(12, 27.4, 3.6, 22, 3, 2.6)}${pinnate(12, 26.4, 20.4, 20, 3, 2.6)}
      <g class="m-spiny">${[[4, 8, 0], [8, 5, 0.3], [12, 4, 0.1], [16, 5, 0.5], [20, 8, 0.2]].map(([x, y, r]) => star(x, y, 7, 3.6, 1.6, p2, r)).join('')}<path d="M12 22 l-2.6 -1.4 M12 20 l2.6 -1.4 M12 17.6 l-2.2 -1.2" ${T}/></g>
      ${[[4, 8], [8, 5], [12, 4], [16, 5], [20, 8]].map(([x, y]) => `<g class="pl-bloom">${circ(x, y, 2.2)}${dotK(x - 0.7, y - 0.4, 0.3)}${dotK(x + 0.7, y - 0.3, 0.3)}<circle cx="${x}" cy="${n(y + 0.6)}" r=".6" ${p3}/></g>`).join('')}` }),
  fiddleneck: R({ amp: 4, sway: 4.4, size: 17, view: '0 0 22 28',
    art: `${stem('M10 28 C10 20 10 14 11 9 C11 4 16 2 18.6 5 C20.4 7.6 18 10 16 8.6')}${leaf(10, 24.4, 6.2, -155, 1.2)}${leaf(10, 21.4, 6, -25, 1.2)}${leaf(10, 17.6, 5, -150, 1.1)}${leaf(10.4, 14, 4.4, -28, 1)}
      <g class="m-bristles"><path d="M10 26 l-1.2 -.8 M10 23 l1.2 -.8 M10 19.6 l-1.2 -.8 M10.2 16 l1.2 -.8 M10.6 12 l-1.2 -.6" ${T}/></g>
      ${circ(16.2, 8.4, 0.9, p2)}${flower(18.8, 5.6, 1.7)}${flower(16.4, 3.2, 2)}${flower(13.4, 3.6, 2.2)}${flower(11.3, 6.2, 2.3)}` }),
  bedstraw: R({ gait: 'tremble', amp: 2.2, sway: 3.2, size: 21, view: '0 0 26 22',
    art: `<g class="m-box">${stem('M13 22 L13 17 M13 20 L9 17 M13 20 L17 17', 1.6, WOOD)}</g>${stem('M13 22 C10 17 7 13 3.6 8 M13 22 L13 5 M13 22 C16 17 19 13 22.4 8', 0.8)}
      ${[[10.4, 17.6], [7.4, 13], [13, 16], [13, 10.6], [15.6, 17.6], [18.6, 13]].map(([x, y]) => whorl4(x, y, 2.5)).join('')}
      ${[[3.4, 7.4], [13, 4.4], [22.6, 7.4]].map(([x, y]) => `<g class="pl-bloom">${circ(x - 1.1, y + 0.4, 1)}${circ(x + 1.1, y + 0.4, 1)}${circ(x, y - 0.9, 1)}<circle cx="${x}" cy="${y}" r=".5" ${p3}/></g>`).join('')}` }),
  saltbush: R({ gait: 'tremble', amp: 1.2, sway: 4.2, size: 22, view: '0 0 28 20',
    art: `${stem('M14 20 C10 17 6 15 2.6 12 M14 20 C12 15 10 11 8 7 M14 20 L14 5 M14 20 C16 15 18 11 20 7 M14 20 C18 17 22 15 25.4 12', 0.9, '#96705a')}
      ${[[10.6, 17.6, -150], [6.6, 14.8, -160], [4, 13, -110], [12, 15.4, -160], [10.4, 11.6, -170], [9, 9, -110], [14, 15, -20], [14, 11, -160], [14, 7.6, -20], [16, 15.4, -20], [17.6, 11.6, -10], [19, 9, -70], [17.4, 17.6, -30], [21.4, 14.8, -20], [24, 13, -70]].map(([x, y, a]) => leaf(x, y, 3, a, 0.9)).join('')}
      <g class="m-crowns">${[[7, 12], [12, 8], [16.4, 9], [21, 12.4]].map(([x, y], i) => star(x, y, 5, 1.5, 0.7, p3, i)).join('')}</g>
      <g class="pl-bloom">${[[2.4, 11.4], [7.8, 6.2], [14, 4.2], [20.2, 6.2], [25.6, 11.4]].map(([x, y]) => circ(x, y, 1.2)).join('')}</g>` }),
  vine: R({ gait: 'tremble', amp: 1.8, sway: 3.8, size: 24, view: '0 0 30 18',
    art: `${stem('M1 15 C6 9 10 17 15 12 C20 7 24 15 29 9 M9 11.6 L10 7.6 M19.4 9.6 L20 6')}
      ${[[5, 13.4, -20], [13, 14.6, 10], [23.4, 12.4, -10], [28, 10.4, -30]].map(([x, y, a]) => `<path d="M0 -2.6 L2.2 1.6 L0 .8 L-2.2 1.6 Z" transform="translate(${x} ${y}) rotate(${a})" ${p2} ${OT}/>`).join('')}
      ${[[10, 5.6, 3.6], [20, 4.2, 3.4]].map(([x, y, r]) => `<g class="pl-bloom">${circ(x, y, r, p1, O)}<path d="${[0, 72, 144, 216, 288].map((a) => { const q = (a - 90) * Math.PI / 180; return `M${x} ${y} L${n(x + Math.cos(q) * r * 0.9)} ${n(y + Math.sin(q) * r * 0.9)}`; }).join(' ')}" ${T} opacity=".4"/>${circ(x, y, 1, p3)}</g>`).join('')}` }),

  // ---------- bulbs, lilies, orchids ----------
  lily: R({ amp: 4, sway: 6, drift: 'petal', size: 17, view: '0 0 22 32',
    art: `${stem('M11 32 L11 5 M11 6 C8 2.6 5 3.6 4.6 6.6 M11 10 C14 6.6 17 7.6 17.4 10.6', 1.1)}
      ${[25, 18].map((y) => leaf(11, y, 6.6, -172, 1) + leaf(11, y, 6.6, -8, 1) + leaf(11, y, 4.4, -120, 0.9) + leaf(11, y, 4.4, -60, 0.9)).join('')}${ell(11, 3.6, 0.9, 1.6, p1)}
      ${turk(4.6, 6.6)}${turk(17.4, 10.6)}` }),
  fritillary: R({ amp: 4.4, sway: 5.4, size: 16, view: '0 0 20 28',
    art: `${stem('M10 28 L10 6 C10 3 6.4 2.6 5.6 5 M10 10 C11 7 14.4 7 14.6 9.6', 1)}${leaf(10, 23, 7, -160, 1.2)}${leaf(10, 20, 7, -20, 1.2)}${leaf(10, 16, 5.4, -155, 1)}
      ${bell(5.6, 5)}${bell(14.6, 9.6)}` }),
  mariposa: R({ amp: 5.4, sway: 4.2, drift: 'petal', size: 15, view: '0 0 20 28',
    art: `${blade('M10 28 C6 22 4 16 3 10', 1.3)}${stem('M10 28 C10 20 9 14 10 10')}${leaf(9.8, 18, 4.4, -40, 0.7)}
      <g class="pl-bloom"><path d="M10 10.4 C5.6 10 4 6 5.4 2.4 C7.6 2.8 9.6 5 10 10.4 Z" ${p1} ${O}/><path d="M10 10.4 C14.4 10 16 6 14.6 2.4 C12.4 2.8 10.4 5 10 10.4 Z" ${p1} ${O}/>
        <path d="M10 10.4 C7.2 6.4 8.2 2.4 10 1.2 C11.8 2.4 12.8 6.4 10 10.4 Z" ${p1} ${O}/>
        <g class="m-hairs"><path d="M5.4 2.4 l-.9 -1 M6.6 2.6 l-.3 -1.3 M14.6 2.4 l.9 -1 M13.4 2.6 l.3 -1.3 M10 1.2 l0 -1 M5 4.6 l-1.2 -.3 M15 4.6 l1.2 -.3" ${T}/></g>
        <g class="m-glands">${ell(7.6, 7.6, 0.9, 0.6, p3, 30)}${ell(12.4, 7.6, 0.9, 0.6, p3, -30)}${ell(10, 7, 0.8, 0.7, p3)}</g>
        <g class="m-blotch">${dotK(7, 5.6, 0.4)}${dotK(13, 5.6, 0.4)}${dotK(10, 4.6, 0.4)}${dotK(8.2, 4.4, 0.3)}${dotK(11.8, 4.4, 0.3)}</g></g>` }),
  brodiaea: R({ amp: 4.6, sway: 4.4, size: 17, view: '0 0 22 28',
    art: `${blade('M11 28 C7 24 4 22.6 1.6 22.6', 1)}${stem('M11 28 L11 12 M11 12 L4.6 7 M11 12 L8.4 4.6 M11 12 L13.6 4.6 M11 12 L17.4 7 M11 12 L11 7.4', 0.8)}
      <g class="m-ball">${[[6.4, 10.4, 2.2], [15.6, 10.4, 2.2], [11, 2.6, 2.2], [11, 10.8, 2]].map(([x, y, r], i) => star(x, y, 6, r, r * 0.45, p1, i)).join('')}</g>
      ${[[4.6, 6.6, 2.9], [8.4, 4, 2.9], [13.6, 4, 2.9], [17.4, 6.6, 2.9], [11, 7, 2.9]].map(([x, y, r], i) => `<g class="pl-bloom">${star(x, y, 6, r, r * 0.42, p1, i * 0.5)}<circle cx="${x}" cy="${y}" r=".8" ${p3}/></g>`).join('')}` }),
  orchid: R({ amp: 3, sway: 5.4, size: 13, view: '0 0 16 30',
    art: `${leaf(8, 29.4, 8, -152, 2.2)}${leaf(8, 29.4, 8, -28, 2.2)}${stem('M8 29 L8 4', 1.1)}
      <g class="pl-bloom">${Array.from({ length: 12 }, (_, i) => { const y = 21 - i * 1.5, x = 8 + (i % 2 ? 1.5 : -1.5); return `${circ(x, n(y), 1.3)}<g class="m-lips"><circle cx="${x}" cy="${n(y + 0.5)}" r=".5" ${p3}/></g>`; }).join('')}${ell(8, 3.4, 0.9, 1.4)}</g>` }),

  // ---------- succulents and cacti ----------
  dudleya: R({ gait: 'still', size: 20, view: '0 0 24 26',
    art: `<g class="m-pups">${stem('M10 23 C16 25 19 24 21 22.6', 0.8, '#b5805f')}${[-150, -90, -30].map((a) => lance(21.4, 22.4, 3, a, 0.8)).join('')}</g>
      ${stem('M10.6 19 C12.6 12 15.6 8 19 5', 1, '#b5805f')}<g class="pl-bloom">${[[19, 5], [21.2, 6.8], [17, 4], [20.6, 3.2], [22.4, 4.8]].map(([x, y]) => ell(x, y, 1, 1.3)).join('')}</g>
      ${[-172, -8, -150, -30, -128, -52, -106, -74, -90].map((a, i) => lance(10, 23.4, i < 2 ? 8.6 : i < 6 ? 8 : 6.6, a, 1.6)).join('')}
      <g class="m-chalk">${ticks('M8.6 21 L4 18.4 M11.4 21 L16 18.4 M9.4 20 L7 15.6 M10.6 20 L13 15.6 M10 20 L10 16', '#f6f2e8', 0.8)}</g>
      <g class="m-red">${[[1.5, 22.2], [18.5, 22.2], [3, 19.4], [17, 19.4], [5, 17], [15, 17], [8.2, 17], [11.8, 17], [10, 16.8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" ${p3}/>`).join('')}</g>` }),
  cactus: R({ gait: 'still', size: 21, view: '0 0 26 24',
    art: `${ell(13, 18, 5, 5.8, p2, 0, O)}${ell(6.6, 11, 4, 5, p2, -25, O)}${ell(19.2, 10, 4.2, 5.2, p2, 20, O)}
      ${[[11, 15.6], [14.6, 16.4], [12, 19.6], [15, 20.4], [10.6, 18], [5.6, 9.6], [7.6, 11.6], [6, 13.2], [8.4, 8.6], [18.4, 8], [20.6, 10], [18.6, 12], [21, 7.4]].map(([x, y]) => dotK(x, y, 0.35)).join('')}
      ${flower(4.6, 5, 2.7, 6)}${flower(21.2, 3.8, 2.7, 6)}${ell(13.4, 11.2, 1.1, 1.6, p1)}` }),

  // ---------- grasses and sedges ----------
  grass: R({ gait: 'shiver', amp: 6.5, sway: 2.7, drift: 'seed', size: 17, view: '0 0 22 30',
    art: `${blade('M11 30 Q4 20 2 12')}${blade('M11 30 Q18 20 20 12')}${blade('M11 30 Q8 16 6 6')}${blade('M11 30 Q14 16 16 6')}${blade('M11 30 Q11 14 11 4')}
      <g class="m-awns"><path d="M6 6 l-1.6 -4.4 M6 6 l.4 -4.6 M11 4 l-.8 -3.6 M11 4 l.8 -3.6 M16 6 l-.4 -4.6 M16 6 l1.6 -4.4 M2 12 l-1.4 -3 M20 12 l1.4 -3" ${T}/></g>
      <g class="m-plume"><path d="M6 7 l-2.2 -1 M6 7 l1.8 -1.6 M6.4 9.4 l-2.4 -.6 M6.6 9.6 l2 -1.2 M11 5 l-2 -1.4 M11 5 l2 -1.4 M11 7.6 l-2.2 -1 M11 7.6 l2.2 -1 M11 10 l-2 -.8 M11 10 l2 -.8 M16 7 l-1.8 -1.6 M16 7 l2.2 -1 M15.6 9.4 l-2 -1.2 M15.6 9.4 l2.4 -.6" fill="none" style="stroke:var(--c1)" stroke-width="1.1" stroke-linecap="round"/></g>
      <g class="m-flags">${[[11, 6, -40], [11, 9, 40], [11, 12, -40], [11, 15, 40], [6.6, 9, -50], [15.4, 9, 50], [7.4, 13, 30], [14.6, 13, -30]].map(([x, y, a]) => leaf(x, y, 3, a - 90, 0.8, p1)).join('')}</g>
      <g class="m-spike"><g class="pl-bloom">${ell(6, 6.6, 1.3, 3.7, p1, -12, O)}${ell(11, 4.6, 1.3, 3.9, p1, 0, O)}${ell(16, 6.6, 1.3, 3.7, p1, 12, O)}<path d="M5.4 5 l1.2 .6 M5.6 7.4 l1.2 .6 M10.4 3 l1.2 .6 M10.4 5.4 l1.2 .6 M15.2 5.6 l1.2 -.6 M15.4 8 l1.2 -.6" ${T} opacity=".5"/></g></g>
      <g class="m-sedge">${star(6, 6, 5, 2.6, 1.1, p3, 0.3)}${star(11, 4, 5, 2.8, 1.2, p3)}${star(16, 6, 5, 2.6, 1.1, p3, 0.6)}</g>
      <g class="m-sticky">${[[5.6, 5], [6.4, 8], [10.6, 3], [11.4, 6], [15.6, 5], [16.4, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".5" ${p3}/>`).join('')}</g>` }),
};
