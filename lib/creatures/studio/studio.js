// Creature studio: build one moving animal from its recipe.
//
//   import { makeAnimal } from './studio.js';
//   import { ANIMALS } from './animals.js';
//   const el = makeAnimal(ANIMALS.find((a) => a.id === 'california-condor'), { seed: 7 });
//
// The element is positioned by its parent (a map marker, or left/top). All
// motion is local to that point. Styles are in studio.css.
import { TEMPLATES as ANIMAL_TEMPLATES } from './templates.js';
import { PLANT_TEMPLATES } from './plant-templates.js';

// Animals and plants share one maker. A plant is just a template that stays rooted.
export const TEMPLATES = { ...ANIMAL_TEMPLATES, ...PLANT_TEMPLATES };

// Halo colours along the risk spectrum. Tier 4 (recovered, delisted, other) gets none.
export const HALO = { 1: '#e2452f', 2: '#eda224', 3: '#e3d24a' };

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export function loopPath(reach, rand) {
  const n = 6, pts = [], turn = rand() * Math.PI * 2, f = (v) => v.toFixed(1);
  for (let i = 0; i < n; i += 1) {
    const a = turn + (i / n) * Math.PI * 2, r = reach * (0.55 + rand() * 0.45);
    pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.7]);
  }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let d = '';
  for (let i = 0; i < n; i += 1) {
    const p = pts[i], m = mid(p, pts[(i + 1) % n]);
    if (i === 0) { const m0 = mid(pts[n - 1], p); d += `M${f(m0[0])} ${f(m0[1])}`; }
    d += ` Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
  }
  return `${d} Z`;
}

// opts: seed, scale (extra), reach (override roaming distance), onClick,
//       halo (default true: a soft glow in the risk colour for tiers 1 to 3),
//       anchor ('center' default, or 'base' so a plant stands on its point),
//       drift (default true: an occasional drifting seed or falling petal),
//       override: { view, art, kind, gait } for a hand-drawn animal.
export function makeAnimal(animal, opts = {}) {
  const base = TEMPLATES[animal.template];
  if (!base) throw new Error(`no template: ${animal.template}`);
  const t = { ...base, ...(opts.override || {}) };
  const rand = rng((opts.seed || 1) * 2654435761);
  const scale = (animal.scale || 1) * (opts.scale || 1);
  const [, , vw, vh] = t.view.split(' ').map(Number);
  const glide = t.kind === 'glide';
  const w = t.size * scale;
  const drawW = glide && vh > vw ? w * (vw / vh) : w;
  const drawH = drawW * (vh / vw);
  const reach = (opts.reach != null ? opts.reach : t.reach) * Math.min(1.4, Math.max(0.7, scale));

  const root = document.createElement('div');
  root.className = `cr cr-${t.kind}`;
  if (animal.tier) root.dataset.tier = animal.tier;
  root.dataset.animal = animal.id;
  root.style.setProperty('--c1', animal.c1);
  root.style.setProperty('--c2', animal.c2);
  root.style.setProperty('--c3', animal.c3);
  root.setAttribute('aria-label', animal.common);
  root.setAttribute('role', opts.onClick ? 'button' : 'img');
  if (opts.onClick) { root.tabIndex = 0; root.addEventListener('click', () => opts.onClick(animal, root)); }

  const mover = document.createElement('div');
  mover.className = 'cr-mover';
  const secs = t.secs * (0.85 + rand() * 0.3);
  mover.style.animationDuration = `${secs.toFixed(1)}s`;
  mover.style.animationDelay = `${(-rand() * secs).toFixed(1)}s`;
  if (glide) {
    mover.style.offsetPath = `path('${loopPath(reach, rand)}')`;
    if (rand() < 0.5) mover.style.animationDirection = 'reverse';
  } else {
    const angle = (rand() - 0.5) * 0.5, dist = reach * (0.7 + rand() * 0.3);
    mover.style.setProperty('--dx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
    mover.style.setProperty('--dy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
  }

  const body = document.createElement('div');
  body.className = `cr-body cr-gait-${t.gait}`;
  body.style.width = `${drawW.toFixed(1)}px`;
  body.style.height = `${drawH.toFixed(1)}px`;
  const lift = opts.anchor === 'base' ? drawH : drawH / 2;
  body.style.margin = `${(-lift).toFixed(1)}px 0 0 ${(-drawW / 2).toFixed(1)}px`;
  body.style.animationDelay = `${(-rand() * 2).toFixed(2)}s`;
  body.innerHTML = `<svg viewBox="${t.view}" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">${t.art}</svg>`;
  if (t.kind === 'rooted') {
    // No two plants move alike: the shape sets the kind of motion, then size and setting adjust it.
    // Bigger plants swing slower. Coast and dune plants get gusts, wet places are calm, mountains brisk.
    const W = { breeze: [1, 1], gusty: [1.35, 0.85], calm: [0.6, 1.5], brisk: [1.15, 0.68], desert: [1.2, 1.7] }[animal.wind || 'breeze'];
    const amp = (t.amp || 0) * W[0] * (0.8 + rand() * 0.4);
    const swing = (t.sway || 5) * W[1] * (0.8 + rand() * 0.4) * (0.7 + 0.4 * Math.min(1.6, animal.scale || 1));
    body.style.setProperty('--amp', `${amp.toFixed(2)}deg`);
    const gusts = animal.wind === 'gusty' || animal.wind === 'desert';
    if (gusts && t.gait !== 'still') body.classList.add('cr-wind-gust');
    body.style.animationDuration = `${(gusts ? swing * 2.4 : swing).toFixed(2)}s`;
    body.style.animationDelay = `${(-rand() * swing * 2).toFixed(2)}s`;
  }
  // Keep only the marks this animal's recipe asks for.
  const want = new Set(animal.marks || []);
  body.querySelectorAll('[class^="m-"]').forEach((g) => { if (!want.has(g.getAttribute('class').slice(2))) g.remove(); });
  if (want.has('thin')) body.style.height = `${(drawH * 0.72).toFixed(1)}px`;
  // Each flower breathes on its own clock.
  body.querySelectorAll('.pl-bloom').forEach((b) => {
    b.style.animationDuration = `${(3 + rand() * 2.4).toFixed(2)}s`;
    b.style.animationDelay = `${(-rand() * 5).toFixed(2)}s`;
  });
  // Populations that share a recipe get a small hue turn so no two are identical.
  if (animal.variant) body.firstChild.style.filter = `hue-rotate(${animal.variant * 13}deg)`;

  // The halo sits behind the body and travels with it. Rarer means warmer and stronger.
  if (opts.halo !== false && HALO[animal.tier]) {
    const halo = document.createElement('div');
    const d = Math.max(drawW, drawH) * 1.45 + 8;
    halo.className = `cr-halo cr-halo-${animal.tier}`;
    halo.style.width = halo.style.height = `${d.toFixed(1)}px`;
    halo.style.margin = `${(-d / 2 - (opts.anchor === 'base' ? drawH / 2 : 0)).toFixed(1)}px 0 0 ${(-d / 2).toFixed(1)}px`;
    halo.style.setProperty('--halo', HALO[animal.tier]);
    halo.style.animationDelay = `${(-rand() * 4).toFixed(2)}s`;
    mover.appendChild(halo);
  }
  mover.appendChild(body);
  // Now and then a seed lifts off, or a petal falls.
  if (t.drift && opts.drift !== false) {
    const mote = document.createElement('div');
    mote.className = `cr-mote cr-mote-${t.drift}`;
    const top = opts.anchor === 'base' ? -drawH * 0.85 : -drawH * 0.35;
    mote.style.setProperty('--mx', `${((rand() - 0.5) * drawW * 0.4).toFixed(1)}px`);
    mote.style.setProperty('--my', `${top.toFixed(1)}px`);
    mote.style.setProperty('--fall', `${(drawH * 0.8).toFixed(1)}px`);
    mote.style.setProperty('--side', `${((rand() < 0.5 ? -1 : 1) * (8 + rand() * 10)).toFixed(1)}px`);
    const every = 9 + rand() * 9;
    mote.style.animationDuration = `${every.toFixed(1)}s`;
    mote.style.animationDelay = `${(-rand() * every).toFixed(1)}s`;
    mover.appendChild(mote);
  }
  root.appendChild(mover);
  return root;
}

// Same maker under the name a plant layer would look for.
export const makePlant = makeAnimal;

// Up to n points inside a polygon ring ([[x, y], ...]), kept apart. Deterministic.
export function pickSpots(ring, n, seed = 1, minGap = 0) {
  const rand = rng(seed * 40503 + 17);
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const inside = (x, y) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const out = [];
  for (let tries = 0; tries < n * 60 && out.length < n; tries += 1) {
    const x = x0 + rand() * (x1 - x0), y = y0 + rand() * (y1 - y0);
    if (!inside(x, y)) continue;
    if (minGap && out.some((p) => Math.hypot(p[0] - x, p[1] - y) < minGap)) continue;
    out.push([x, y]);
  }
  return out;
}
