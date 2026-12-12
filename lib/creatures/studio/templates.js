// Creature studio: body templates.
//
// Each template is one small ink-line drawing, facing right, coloured through
// three CSS variables (--c1 main, --c2 second, --c3 accent). Optional marks
// (spots, stripes, a cap...) are groups with class "m-<mark>", shown only
// when the animal's recipe asks for them. An animal = template + recipe.
//
// kind 'glide': drawn from above, follows a loop, turns to face its heading.
// kind 'stroll': drawn from the side, goes out and back, flipping.

const INK = '#2b2a26';
const S = `stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"`;
const T = `stroke="${INK}" stroke-width="0.9" stroke-linecap="round" fill="none"`;
const f1 = 'style="fill:var(--c1)"';
const f2 = 'style="fill:var(--c2)"';
const f3 = 'style="fill:var(--c3)"';
const s2 = 'style="stroke:var(--c2)"';
const s3 = 'style="stroke:var(--c3)"';
const dot = (x, y, r, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const dots3 = (pts, r) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" ${f3}/>`).join('');
const dotsInk = (pts, r) => pts.map(([x, y]) => dot(x, y, r)).join('');

function star(cx, cy, arms, outer, inner) {
  const p = [];
  for (let i = 0; i < arms * 2; i += 1) {
    const r = i % 2 ? inner : outer;
    const a = (i / (arms * 2)) * Math.PI * 2;
    p.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return p.join(' ');
}

export const TEMPLATES = {
  // ---------- invertebrates ----------
  butterfly: { kind: 'glide', gait: 'flutter', reach: 22, secs: 16, size: 16, view: '0 0 22 24',
    art: `<g class="cr-wing"><path d="M11 12 C7 3 15 0 19 4 C20 8 16 11 11 12 Z" ${f1} ${S}/>
      <path d="M11 12 C7 21 15 24 19 20 C20 16 16 13 11 12 Z" ${f1} ${S}/>
      <path d="M11 12 C7 6 2 6 2 9 C3 11 7 12 11 12 Z" ${f2} ${S}/>
      <path d="M11 12 C7 18 2 18 2 15 C3 13 7 12 11 12 Z" ${f2} ${S}/>
      <g class="m-border"><path d="M13 2.2 C16 1 18.5 2.5 19 4 C19.6 6.5 18.5 8.5 16.5 10 M13 21.8 C16 23 18.5 21.5 19 20 C19.6 17.5 18.5 15.5 16.5 14" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" opacity=".6"/></g>
      <g class="m-veins"><path d="M11 12 L17 4 M11 12 L18.5 7 M11 12 L17 20 M11 12 L18.5 17 M11 12 L4 8 M11 12 L4 16" ${T}/></g>
      <g class="m-dots">${dots3([[15.5, 5.5], [15.5, 18.5], [5.5, 9.5], [5.5, 14.5], [13, 8], [13, 16]], 0.95)}</g></g>
      <g class="m-aurora"><path d="M3 8.4 C4.6 10 4.6 14 3 15.6" fill="none" ${s3} stroke-width="1.4" stroke-linecap="round"/></g><path d="M5 12 L17 12" fill="none" ${S}/>` },
  bee: { kind: 'glide', gait: 'flutter', reach: 18, secs: 12, size: 15, view: '0 0 24 18',
    art: `<g class="cr-wing"><ellipse cx="12" cy="3.6" rx="5.5" ry="2.8" fill="#f6f2e8" fill-opacity=".8" ${S} transform="rotate(-14 12 3.6)"/>
      <ellipse cx="12" cy="14.4" rx="5.5" ry="2.8" fill="#f6f2e8" fill-opacity=".8" ${S} transform="rotate(14 12 14.4)"/></g>
      <ellipse cx="10.5" cy="9" rx="8" ry="4.6" ${f1} ${S}/>
      <path d="M7 4.9 C8.2 7.5 8.2 10.5 7 13.1 L10 13.5 C11 10.5 11 7.5 10 4.5 Z M13 4.6 C14 7.5 14 10.5 13 13.4 L15.5 12.6 C16.4 10 16.4 8 15.5 5.4 Z" ${f2}/>
      <g class="m-tip"><path d="M2.6 9 C2.6 6.6 4 5.2 6 4.9 C5 7.6 5 10.4 6 13.1 C4 12.8 2.6 11.4 2.6 9 Z" ${f3}/></g><circle cx="20.5" cy="9" r="2.6" fill="#3b3935" ${S}/>` },
  beetle: { kind: 'glide', gait: 'plod', reach: 14, secs: 34, size: 15, view: '0 0 28 18',
    art: `<path d="M8 4.5 L5 1.5 M13 3.5 L13 0.8 M18 4.5 L21 1.5 M8 13.5 L5 16.5 M13 14.5 L13 17.2 M18 13.5 L21 16.5" ${T}/>
      <ellipse cx="11.5" cy="9" rx="9.5" ry="5.8" ${f1} ${S}/><path d="M2.5 9 L20.5 9" ${T}/>
      <g class="m-spots">${dots3([[7, 6.2], [12, 6], [16, 6.6], [7, 11.8], [12, 12], [16, 11.4]], 1)}</g>
      <g class="m-stripe"><path d="M4 6.6 L18 6.2 M4 11.4 L18 11.8" fill="none" ${s3} stroke-width="1.2" stroke-linecap="round"/></g>
      <g class="m-antennae"><path d="M25.6 7.8 C28.6 4.4 26 1.4 20 0.8 M25.6 10.2 C28.6 13.6 26 16.6 20 17.2" ${T}/></g><ellipse cx="21" cy="9" rx="3" ry="4" ${f2} ${S}/><circle cx="25" cy="9" r="2" fill="#3b3935" ${S}/>` },
  snail: { kind: 'stroll', gait: 'plod', reach: 8, secs: 80, size: 15, view: '0 0 28 18',
    art: `<path d="M2 16 C6 13.5 16 14.5 22 13.5 L24.5 8.5 M22 13.5 L27 11" fill="none" ${S}/>
      <path d="M2 16 C8 13 18 14 23 13 C25 13.6 25 15.6 23 16 Z" ${f2} ${S}/>
      <circle cx="11.5" cy="9" r="7" ${f1} ${S}/><path d="M11.5 9 C13.5 7.5 15.5 9.5 14 11.5 C11.5 13.5 8 11.5 8.5 8.5 C9.2 5.5 13.5 4.5 16 7" ${T}/>
      <g class="m-band"><path d="M5.5 11.5 C8 15 15 15 17.6 11.5" fill="none" ${s3} stroke-width="1.3"/></g>` },
  abalone: { kind: 'glide', gait: 'plod', reach: 5, secs: 120, size: 16, view: '0 0 26 20',
    art: `<ellipse cx="13" cy="10" rx="11" ry="8" ${f1} ${S}/><path d="M6 12 C8 6.5 15 4.5 20.5 7.5 M8.5 13.5 C10.5 9.5 15 8 19 9.6" ${T} ${s2}/>
      ${dots3([[7, 5.6], [10.2, 4.2], [13.6, 3.7], [17, 4.3], [20, 5.9]], 0.9)}` },
  seastar: { kind: 'glide', gait: 'plod', reach: 5, secs: 140, size: 20, view: '0 0 30 30',
    art: `<polygon points="${star(15, 15, 13, 14, 7.2)}" ${f1} ${S}/><circle cx="15" cy="15" r="4.2" ${f2} ${S}/>` },
  shrimp: { kind: 'glide', gait: 'wiggle', reach: 12, secs: 18, size: 14, view: '0 0 24 12',
    art: `<path d="M3 6 C8 1 16 1 21 5 C17 6 9 9 3 6 Z" ${f1} ${S}/>
      <g class="m-shield"><path d="M11 1.6 C16 1.2 20 3 21 5 C18 5.6 14 6.6 11 7 Z" ${f2} ${S}/></g>
      <path d="M21 5 L23.5 2.5 M21 5 L23.5 6.5 M7 7.5 L6 10.5 M11 8 L10.5 11 M15 7.5 L15 10.5 M3 6 L0.6 4.4 M3 6 L0.6 7.8" ${T}/>` },
  crayfish: { kind: 'glide', gait: 'plod', reach: 10, secs: 40, size: 20, view: '0 0 34 18',
    art: `<path d="M22 6 L27 2.5 C29 1 31.5 2 31 4 L28.5 5 L31.5 5.6 M22 12 L27 15.5 C29 17 31.5 16 31 14 L28.5 13 L31.5 12.4" ${f1} ${S}/>
      <path d="M12 5.5 L10 2.5 M15 5 L14.5 2 M12 12.5 L10 15.5 M15 13 L14.5 16 M24 8 L33 7 M24 10 L33 11" ${T}/>
      <path d="M1 9 L3.5 5.5 L6 6.8 L9 6 C14 4.5 21 5 24 9 C21 13 14 13.5 9 12 L6 11.2 L3.5 12.5 Z" ${f1} ${S}/>
      <path d="M9 6 L9 12 M12 5.6 L12 12.4 M16 5.4 L16 12.6" ${T}/>` },
  // ---------- fishes ----------
  fish: { kind: 'stroll', gait: 'wiggle', reach: 40, secs: 24, size: 24, view: '0 0 36 16',
    art: `<path d="M9 8 L2 3 L4 8 L2 13 Z" ${f2} ${S}/>
      <path d="M8 8 C13 2 25 2 34 8 C25 14 13 14 8 8 Z" ${f1} ${S}/>
      <g class="m-belly"><path d="M10 9 C16 13.4 25 13 32.5 8.8 C25 10.5 16 10.6 10 9 Z" ${f3}/></g>
      <g class="m-band"><path d="M11 8.2 L30 8" fill="none" ${s3} stroke-width="2" stroke-linecap="round" opacity=".85"/></g>
      <g class="m-parr">${[13, 17, 21, 25].map((x) => `<ellipse cx="${x}" cy="8" rx="1" ry="2.6" fill="${INK}" opacity=".35"/>`).join('')}</g>
      <g class="m-spots">${dotsInk([[13, 6], [16.5, 5], [20, 4.8], [23.5, 5.2], [27, 6], [18, 6.8], [22, 6.8]], 0.55)}</g>
      <g class="m-adipose"><path d="M11.6 4.7 L13 3.2 L14.2 4.9" ${f2} ${S}/></g><g class="m-kype"><path d="M32.6 9.4 C34.4 10.2 35.6 9 34.8 7.9" ${T} stroke-width="1.2"/></g><g class="m-hump"><path d="M21 3.2 C24.6 0.4 29 1.8 31 5.6 C27 3.8 24 3.4 21 3.2 Z" ${f1} ${S}/></g><g class="m-spines"><path d="M14.6 3.6 L15.4 0.8 M17.6 3 L18.6 0.4 M20.6 3 L21.8 0.8" ${T} stroke-width="1.2"/></g><g class="m-barbels"><path d="M33.4 9 L35.4 11.2 M32.4 9.6 L33.4 12.2" ${T}/></g><path d="M27 5.4 C26 7 26 9 27 10.6" ${T} opacity=".45"/><path d="M18 3.6 L22 1 L24 4.2" ${f2} ${S}/>${dot(29, 7, 0.9)}` },
  sturgeon: { kind: 'stroll', gait: 'sway', reach: 44, secs: 46, size: 40, view: '0 0 52 16',
    art: `<path d="M9 9 L1 2 L5 8.5 L2 13 Z" ${f1} ${S}/>
      <path d="M8 9 C16 4.5 34 4.5 44 7 L51 9.5 L44 11.5 C34 13.5 16 13 8 9 Z" ${f1} ${S}/>
      <path d="M14 5.6 L18 2.6 L20 5.4 M38 12.4 L41 15 M44 11.5 L45 14" ${T}/>
      ${dots3([[14, 8.6], [18, 8.4], [22, 8.3], [26, 8.3], [30, 8.4], [34, 8.5], [38, 8.7]], 0.75)}${dot(45.5, 8.3, 0.8)}` },
  pupfish: { kind: 'stroll', gait: 'wiggle', reach: 22, secs: 16, size: 15, view: '0 0 26 16',
    art: `<path d="M7 8 L1 3.5 C2.6 6.5 2.6 9.5 1 12.5 Z" ${f2} ${S}/>
      <path d="M6 8 C9 1.5 18 1 24 7.5 C19 14.5 10 15 6 8 Z" ${f1} ${S}/>
      <g class="m-bars">${[10, 13.5, 17].map((x) => `<path d="M${x} 3.6 L${x} 12.4" stroke="${INK}" stroke-width="1.3" opacity=".4"/>`).join('')}</g>
      <path d="M11 2.6 L14 0.8 L17 2.4" ${f2} ${S}/>${dot(20.5, 6.6, 0.9)}` },
  shark: { kind: 'stroll', gait: 'sway', reach: 56, secs: 50, size: 44, view: '0 0 50 22',
    art: `<path d="M9 11 L1 2 L4 10.5 L2 17 Z" ${f1} ${S}/>
      <path d="M8 11 C16 6 34 5 46 9.5 L49 11 L46 12.6 C34 16 16 15.5 8 11 Z" ${f1} ${S}/>
      <path d="M12 12.4 C22 15.6 36 15.6 45.5 12.8 C36 13.4 22 13.4 12 12.4 Z" ${f2}/>
      <path d="M24 6.4 L28 0.8 L32 6.6 Z M30 14.4 L27 20 L35 14.8 Z" ${f1} ${S}/>
      <g class="m-tips"><path d="M27 2.2 L28 0.8 L29.4 2.8 Z M1.6 2.8 L1 2 L2.6 3.6 Z M27.6 19 L27 20 L29.5 18.4 Z" ${f3} ${S}/></g>
      <g class="m-hammer"><path d="M45 5 C48.5 5.5 49.5 9 49.2 11 C49.5 13 48.5 16.5 45 17 C46 13 46 9 45 5 Z" ${f1} ${S}/></g>
      ${dot(43.5, 9.6, 0.8)}<path d="M38 9 L38 12 M39.6 9.2 L39.6 12" ${T}/>` },
  // ---------- amphibians and reptiles ----------
  salamander: { kind: 'glide', gait: 'wiggle', reach: 14, secs: 44, size: 24, view: '0 0 44 16',
    art: `<path d="M16 8 C10 6 6 10.5 1 8.5" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M16 8 C10 6 6 10.5 1.6 8.5" fill="none" style="stroke:var(--c1)" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M18 5 L15 1.6 M18 11 L15 14.4 M30 5 L33 1.6 M30 11 L33 14.4" fill="none" ${S}/>
      <path d="M14 8 C17 3.8 30 3.8 35 5.4 C39 4.4 43 6 43 8 C43 10 39 11.6 35 10.6 C30 12.2 17 12.2 14 8 Z" ${f1} ${S}/>
      <g class="m-spots">${dots3([[18, 6.6], [22, 9.4], [26, 6.6], [30, 9.2], [34, 7], [38.5, 8.4]], 1.15)}</g>
      <g class="m-stripe"><path d="M16 8 L39 8" fill="none" ${s3} stroke-width="1.8" stroke-linecap="round"/></g>
      ${dot(40.6, 6.8, 0.6)}${dot(40.6, 9.2, 0.6)}` },
  frog: { kind: 'stroll', gait: 'hop', reach: 12, secs: 20, size: 15, view: '0 0 26 20',
    art: `<path d="M6 13 C1 12 0 16 3 18 L9 18 M17 14 L21 18 L24 18" fill="none" ${S}/>
      <path d="M4 12 C5 6 13 4 19 6 C23 6.5 25 9 24.5 11.5 C23 14.5 12 16 6 14.5 C4.8 14 4 13 4 12 Z" ${f1} ${S}/>
      <g class="m-belly"><path d="M7 14 C12 15.4 20 14.6 24 11.8 C19 13 12 13.6 7 14 Z" ${f2}/></g>
      <g class="m-spots">${dotsInk([[9, 9.5], [12.5, 8], [15.5, 10.5], [11, 12]], 0.8)}</g>
      <g class="m-warts">${dots3([[8.5, 10], [11.5, 8], [14.5, 9.4], [17, 8], [11, 11.6], [15, 12]], 0.7)}</g>
      <circle cx="20" cy="6.3" r="2" ${f1} ${S}/>${dot(20.4, 6.1, 0.7)}` },
  seaturtle: { kind: 'glide', gait: 'sway', reach: 30, secs: 60, size: 28, view: '0 0 40 32',
    art: `<path d="M24 9 C28 3 34 1 38 3 C35 6 31 9 27 11 Z M24 23 C28 29 34 31 38 29 C35 26 31 23 27 21 Z M10 10 L4 6 L8 12 Z M10 22 L4 26 L8 20 Z" ${f2} ${S}/>
      <ellipse cx="33.5" cy="16" rx="4" ry="3" ${f2} ${S}/>
      <ellipse cx="18" cy="16" rx="13" ry="9.6" ${f1} ${S}/>
      <g class="m-scutes"><path d="M12 12 L18 9.6 L24 12 L24 20 L18 22.4 L12 20 Z M12 12 L7 10.5 M24 12 L29 10.5 M12 20 L7 21.5 M24 20 L29 21.5 M18 9.6 L18 6.6 M18 22.4 L18 25.4" ${T}/></g>
      <g class="m-ridges"><path d="M6 16 L30 16 M7.5 12 C14 10.5 23 10.5 29 12.6 M7.5 20 C14 21.5 23 21.5 29 19.4" ${T}/></g>` },
  tortoise: { kind: 'glide', gait: 'plod', reach: 12, secs: 70, size: 22, view: '0 0 34 26',
    art: `<path d="M9 7 L5 3 M9 19 L5 23 M23 7 L26 3 M23 19 L26 23" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="29.5" cy="13" rx="3.4" ry="2.6" ${f2} ${S}/><ellipse cx="16" cy="13" rx="11.5" ry="9" ${f1} ${S}/>
      ${dot(30.6, 12, 0.5)}${dot(30.6, 14, 0.5)}<path d="M11 9 L16 6.5 L21 9 L21 17 L16 19.5 L11 17 Z M11 9 L6 8 M21 9 L26 8 M11 17 L6 18 M21 17 L26 18" ${T}/>` },
  lizard: { kind: 'glide', gait: 'wiggle', reach: 18, secs: 30, size: 24, view: '0 0 44 18',
    art: `<path d="M16 9 C10 7 6 11 1 9" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M18 6 L14 2 M18 12 L14 16 M30 6 L33 2 M30 12 L33 16" fill="none" ${S}/>
      <path d="M15 9 C18 4 30 4 35 6.5 C39 5 43 7 43 9 C43 11 39 13 35 11.5 C30 14 18 14 15 9 Z" ${f1} ${S}/>
      <g class="m-spots">${dotsInk([[19, 7.4], [23, 10], [27, 7.4], [31, 10], [22, 7], [28, 10.4]], 0.75)}</g>
      <g class="m-bands">${[19, 23.5, 28, 32.5].map((x) => `<path d="M${x} 5.4 L${x} 12.6" ${s2} stroke-width="1.8" opacity=".9"/>`).join('')}</g>` },
  snake: { kind: 'glide', gait: 'wiggle', reach: 20, secs: 34, size: 30, view: '0 0 48 18',
    art: `<path d="M2 10 C7 2 12 16 18 9 S28 2 34 9 S40 13 43 9" fill="none" stroke="${INK}" stroke-width="5.4" stroke-linecap="round"/>
      <path d="M2 10 C7 2 12 16 18 9 S28 2 34 9 S40 13 43 9" fill="none" style="stroke:var(--c1)" stroke-width="3.6" stroke-linecap="round"/>
      <g class="m-stripes"><path d="M3 10 C7.5 3 12 15 18 9 S28 3 34 9 S40 12.4 42.5 9.4" fill="none" ${s2} stroke-width="1.1" stroke-linecap="round"/></g>
      <g class="m-bands"><path d="M2 10 C7 2 12 16 18 9 S28 2 34 9 S40 13 43 9" fill="none" ${s2} stroke-width="3.6" stroke-dasharray="2.2 4"/></g>
      <ellipse cx="44.4" cy="8.6" rx="3" ry="2.5" ${f1} ${S}/>${dot(45.4, 7.6, 0.55)}${dot(45.4, 9.6, 0.55)}` },
  // ---------- birds ----------
  raptor: { kind: 'glide', gait: 'soar', reach: 46, secs: 46, size: 46, view: '0 0 34 64',
    art: `<g class="cr-wing"><path d="M11 31 C8 22 7 12 9 4 L12 6 L14 2 L17 6 L20 2.5 L22 6 L25 4 C25 13 24 23 22 31 Z" ${f1} ${S}/>
      <path d="M11 33 C8 42 7 52 9 60 L12 58 L14 62 L17 58 L20 61.5 L22 58 L25 60 C25 51 24 41 22 33 Z" ${f1} ${S}/>
      <g class="m-patch"><path d="M12.5 10 C11.5 17 12 24 13.5 28.5 M12.5 54 C11.5 47 12 40 13.5 35.5" fill="none" ${s2} stroke-width="2" stroke-linecap="round"/></g>
      <g class="m-bars"><path d="M10 14 L24 13 M10 22 L23.4 21.4 M10 50 L24 51 M10 42 L23.4 42.6" ${T} ${s2}/></g></g>
      <path d="M2 32 L10 26.5 L10 37.5 Z" ${f1} ${S}/><g class="m-tail"><path d="M2 32 L10 26.5 L10 37.5 Z" ${f3} ${S}/></g>
      <ellipse cx="17" cy="32" rx="9" ry="4.2" ${f1} ${S}/><circle cx="28.5" cy="32" r="2.6" ${f3} ${S}/>` },
  owl: { kind: 'glide', gait: 'soar', reach: 30, secs: 40, size: 34, view: '0 0 30 52',
    art: `<g class="cr-wing"><path d="M9 25 C6 17 6 9 10 3 C14 2 18 3 21 6 C21 13 20 20 19 25 Z" ${f1} ${S}/>
      <path d="M9 27 C6 35 6 43 10 49 C14 50 18 49 21 46 C21 39 20 32 19 27 Z" ${f1} ${S}/>
      <g class="m-bars"><path d="M8.6 9 L20.6 9.6 M7.6 15 L20 15.4 M8.6 43 L20.6 42.4 M7.6 37 L20 36.6" ${T} ${s2}/></g></g>
      <g class="m-spots">${[[11, 8], [15, 12], [11, 17], [16, 20], [11, 44], [15, 40], [11, 35], [16, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.9" fill="#f6f2e8"/>`).join("")}</g><path d="M3 26 L9 22.5 L9 29.5 Z" ${f1} ${S}/><ellipse cx="14.5" cy="26" rx="7.5" ry="4.6" ${f1} ${S}/>
      <circle cx="23" cy="26" r="5" ${f2} ${S}/><g class="m-disk"><circle cx="23.4" cy="26" r="3.5" ${T} opacity=".5"/></g><circle cx="24.6" cy="24" r="1.3" ${f3} ${S}/><circle cx="24.6" cy="28" r="1.3" ${f3} ${S}/>` },
  seabird: { kind: 'glide', gait: 'soar', reach: 44, secs: 38, size: 44, view: '0 0 26 64',
    art: `<g class="cr-wing"><path d="M10 31 C9 24 10 16 12 9 C13 5 15 2 17 1 C18 8 17.5 22 16 31 Z" ${f1} ${S}/>
      <path d="M10 33 C9 40 10 48 12 55 C13 59 15 62 17 63 C18 56 17.5 42 16 33 Z" ${f1} ${S}/></g>
      <path d="M2 32 L8 29.5 L8 34.5 Z" ${f1} ${S}/><ellipse cx="13" cy="32" rx="7" ry="3.2" ${f2} ${S}/>
      <circle cx="20.5" cy="32" r="2.4" ${f2} ${S}/><g class="m-cap"><path d="M19 30.2 C20.5 29 22.5 29.6 23 31.4 L19 31.8 Z" fill="${INK}"/></g>
      <path d="M22.6 31.4 L26 32 L22.6 32.8 Z" ${f3} ${S}/>` },
  wader: { kind: 'stroll', gait: 'pad', reach: 22, secs: 30, size: 22, view: '0 0 34 30',
    art: `<path d="M13 19 L12 28 L9.5 28 M17 19 L18.5 28 L21 28" ${T} stroke-width="1.2"/>
      <path d="M5 16 L1 14 L5 19 Z" ${f1} ${S}/><ellipse cx="14" cy="15" rx="9" ry="5.4" ${f1} ${S}/>
      <g class="m-breast"><path d="M16 19.6 C20 19 22.6 16.5 22.6 13.6 C20 16 18 17.5 16 19.6 Z" ${f2}/></g>
      <path d="M20 12 C21 9 22.5 7.5 24.5 7" fill="none" stroke="${INK}" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M20 12 C21 9 22.5 7.5 24.5 7" fill="none" style="stroke:var(--c1)" stroke-width="2" stroke-linecap="round"/>
      <circle cx="25.5" cy="6.6" r="2.7" ${f1} ${S}/><g class="m-longbill"><path d="M27.8 6.2 L33.5 7.4 L27.8 7.6 Z" ${f3} ${S}/></g><g class="m-shortbill"><path d="M27.9 6 L30.6 6.9 L27.9 7.6 Z" ${f3} ${S}/></g><g class="m-collar"><path d="M21.4 9.6 C22.4 10.6 23.8 10.8 25 10.2" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/></g>${dot(26, 6, 0.6)}` },
  crane: { kind: 'stroll', gait: 'pad', reach: 26, secs: 44, size: 34, view: '0 0 40 44',
    art: `<path d="M15 30 L14 42 L11 42 M20 30 L22 42 L25 42" ${T} stroke-width="1.3"/>
      <path d="M6 26 L1 27 L5 31 Z" ${f1} ${S}/><ellipse cx="16" cy="26" rx="10.5" ry="6" ${f1} ${S}/>
      <path d="M23 22 C27 17 25 10 29 6" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <path d="M23 22 C27 17 25 10 29 6" fill="none" style="stroke:var(--c1)" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="30" cy="5.4" r="2.8" ${f1} ${S}/><path d="M28.4 3.6 C29.6 2.6 31.6 2.8 32.4 4.2 Z" ${f3}/>
      <path d="M32.4 5 L39 6.6 L32.4 6.6 Z" fill="#8c8257" ${S}/>${dot(30.6, 5, 0.6)}` },
  songbird: { kind: 'stroll', gait: 'hop', reach: 16, secs: 14, size: 16, view: '0 0 28 20',
    art: `<path d="M7 12 L0 9 L1.5 14.5 Z" ${f2} ${S}/><ellipse cx="13" cy="11.5" rx="7" ry="5" ${f1} ${S}/>
      <g class="m-breast"><path d="M11 16 C15 16.4 19 14.6 19.6 11.4 C17 13.6 14 14.8 11 16 Z" ${f3}/></g>
      <circle cx="19.5" cy="8" r="3.5" ${f1} ${S}/>
      <g class="m-cap"><path d="M16.4 6.4 C17.4 4.4 21 4 22.6 6.2 Z" ${f3} ${S}/></g>
      <g class="m-mask"><path d="M17.5 7.6 L22.8 7.4" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></g>
      <path d="M22.5 7.2 L27 8.4 L22.6 9.6 Z" fill="#8c8257" ${S}/>
      <path d="M9 10 C12 6.5 17 8 16 12.5 C13 13.5 10 12.5 9 10 Z" ${f2} ${S}/><g class="m-crest"><path d="M17.4 5.4 L15.6 1.6 L20 4.4 Z" ${f1} ${S}/></g><g class="m-bars"><path d="M10.6 9.6 L14.8 9 M10 11.2 L15.6 10.8 M11 12.6 L14.6 12.4" ${T} ${s3}/></g><g class="m-shoulder"><path d="M9.6 9.8 C11.4 7.8 14 7.8 15.2 9.4 C13.4 10.8 11.2 10.8 9.6 9.8 Z" ${f3} ${S}/><path d="M10.4 10.9 C12 11.6 13.6 11.4 14.8 10.6" fill="none" stroke="#f6f2e8" stroke-width="1"/></g>${dot(20.6, 7.4, 0.7)}` },
  // ---------- mammals ----------
  bigcat: { kind: 'stroll', gait: 'pad', reach: 34, secs: 40, size: 40, view: '0 0 58 28',
    art: `<path d="M11 13 C5 12 2 16 4 22" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M10 14 C14 8.5 30 8 40 9.5 C44 9.5 46 8.5 48 7 L49 4.5 L51 7 C54 8 56 10.5 55 13 C53 15.5 49 15.5 46.5 14.5 L46 24 L43 24 L42 17 C36 18.5 26 18.5 20 17.5 L19.5 24 L16.5 24 L15.5 17 C13 16.5 11 15.5 10 14 Z" ${f1} ${S}/>
      ${dot(51.5, 10.5, 0.8)}` },
  fox: { kind: 'stroll', gait: 'pad', reach: 26, secs: 28, size: 28, view: '0 0 48 24',
    art: `<path d="M12 11 C6 6 1 8 1 13 C3 16 8 15 12 13 Z" ${f2} ${S}/>
      <g class="m-rings"><path d="M3.4 9 L4.4 15 M6.4 7.8 L7.6 14.8 M9.4 8.6 L10.2 13.8" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/></g>
      <g class="m-blacktip"><path d="M3 9 C1.6 10 1 11.5 1 13 C1.6 14 2.6 14.6 3.6 14.8 Z" fill="${INK}"/></g>
      <path d="M11 12 C15 8 27 8 33 9 L36 5 L37.5 8.5 C41 9 45 11 46 13 C43 14 39 14.5 36.5 14 L36 21 L34 21 L33 15.5 C28 16.5 21 16.5 17 15.5 L16.5 21 L14.5 21 L14 15 C12.5 14.5 11.5 13.5 11 12 Z" ${f1} ${S}/>
      <g class="m-belly"><path d="M17 15.5 C22 16.5 28 16.5 33 15.5 C28 14.4 22 14.4 17 15.5 Z M38 13.4 C41 14 44 13.6 46 13 C43.6 12.4 40.6 12.4 38 13.4 Z" ${f3}/></g>
      ${dot(41, 11.5, 0.7)}` },
  sheep: { kind: 'stroll', gait: 'pad', reach: 20, secs: 50, size: 32, view: '0 0 46 30',
    art: `<path d="M8 12 C8 8 14 6.5 22 6.5 C30 6.5 33 8 34 10 L37 8 C40 7.5 43 9.5 43 12 C43 14.5 40.5 15.5 37.5 15 L36 16.5 L35.5 27 L32.5 27 L32 19 C27 20 19 20 14 19 L13.5 27 L10.5 27 L10 18 C8.5 16.5 8 14.5 8 12 Z" ${f1} ${S}/>
      <path d="M8.4 10 C6.6 10.4 6 12 6.6 13.4" ${T}/>
      <path d="M38.5 8.5 C34.5 5.5 31.5 9 33.5 12 C35 14 37.5 12.8 36.8 11" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <path d="M38.5 8.5 C34.5 5.5 31.5 9 33.5 12 C35 14 37.5 12.8 36.8 11" fill="none" ${s2} stroke-width="1.5" stroke-linecap="round"/>
      ${dot(40.5, 11, 0.7)}` },
  rodent: { kind: 'stroll', gait: 'hop', reach: 14, secs: 12, size: 17, view: '0 0 34 20',
    art: `<g class="m-longtail"><path d="M9 13 C5 14 2 11 1 6" fill="none" ${S}/></g>
      <g class="m-tuft"><path d="M9 13 C5 14 2 11 1 6" fill="none" ${S}/><path d="M0.2 6.6 L1 3 L2.6 6.4 Z" fill="${INK}" ${S}/></g>
      <g class="m-bushy"><path d="M10 12 C4 13 1 8 4 3 C7 1.4 10 4 9 8 Z" ${f1} ${S}/></g>
      <path d="M8 12 C8 6.6 15 4.6 21 6 C26 5.4 31 8 32 11 C31 13.6 27 14.6 24 14 L23.4 17.6 L21 17.6 L21 15 C17 16 13 16 11.4 15.4 L10.6 17.6 L8.4 17.6 L8.8 14.6 C8.2 13.8 8 13 8 12 Z" ${f1} ${S}/>
      <g class="m-belly"><path d="M11.4 15.4 C15 16 19 15.6 23 14.4 C19 14 15 14.2 11.4 15.4 Z M25 13.8 C27.6 14.2 30.4 13.2 32 11 C29.6 12 27.2 12.8 25 13.8 Z" ${f2}/></g>
      <ellipse cx="24.4" cy="6.4" rx="1.9" ry="2.3" ${f1} ${S}/>
      <g class="m-ears"><path d="M23 6.4 C21.4 2.6 23 0.6 24.6 0.8 C26 2 25.6 4.6 25.4 6.4 Z" ${f1} ${S}/></g>
      ${dot(27.6, 9.4, 0.8)}` },
  bat: { kind: 'glide', gait: 'flutter', reach: 28, secs: 14, size: 26, view: '0 0 24 48',
    art: `<g class="cr-wing"><path d="M12 22 C10 14 12 6 16 1 C17 6 18 8 21 9 C18 11 17.6 13 19.4 15 C16.6 16 16 18 17 22 Z" ${f1} ${S}/>
      <path d="M12 26 C10 34 12 42 16 47 C17 42 18 40 21 39 C18 37 17.6 35 19.4 33 C16.6 32 16 30 17 26 Z" ${f1} ${S}/></g>
      <ellipse cx="13" cy="24" rx="6" ry="3" ${f2} ${S}/><path d="M18.6 22.6 L21.6 21 L20.4 24 L21.6 27 L18.6 25.4 Z" ${f2} ${S}/>` },
  seal: { kind: 'stroll', gait: 'sway', reach: 40, secs: 34, size: 34, view: '0 0 48 18',
    art: `<path d="M8 9 L1 4 L3.6 9 L1 14 Z" ${f1} ${S}/>
      <path d="M7 9 C13 3.6 30 2.6 39 5 C43 5.4 46.4 7.4 46.4 9.4 C46.4 11.6 43 13 39.6 12.6 C30 15.6 13 14.6 7 9 Z" ${f1} ${S}/>
      <g class="m-belly"><path d="M10 10.6 C17 14.4 30 14.6 39.6 12.6 C30 12.8 18 12.4 10 10.6 Z" ${f2}/></g>
      <path d="M27 13.6 L24 17.4 L31 14.4 Z" ${f1} ${S}/>
      <g class="m-ears"><path d="M38.6 5 L37.6 3.2" ${T} stroke-width="1.3"/></g>
      <g class="m-trunk"><path d="M45.4 7.6 C48.6 8 49 12.4 46.4 13.4 C46.6 11.4 46.4 9.4 45.4 7.6 Z" ${f1} ${S}/></g><g class="m-foreflipper"><path d="M33 12.6 L31 17.6 L38 13.4 Z" ${f1} ${S}/></g>${dot(42, 8.2, 0.8)}<path d="M45.6 9.6 L47.8 9 M45.6 10.4 L47.8 11" ${T} stroke-width="0.6"/>` },
  otter: { kind: 'stroll', gait: 'sway', reach: 24, secs: 40, size: 30, view: '0 0 44 16',
    art: `<path d="M9 9 C5 8 3 9.6 1 8" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M9 9 C5 8 3 9.6 1.4 8.2" fill="none" style="stroke:var(--c1)" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M8 9 C12 5 28 4.6 35 6.4 C36 9 36 10 35 12 C28 13.6 12 13 8 9 Z" ${f1} ${S}/>
      <path d="M22 6 L21 2.6 L23.6 3.6 Z M27 6 L27 2.6 L29.4 4 Z" ${f1} ${S}/>
      <circle cx="38" cy="8.6" r="4.4" ${f2} ${S}/>${dot(39.4, 7.4, 0.7)}${dot(42, 8.8, 0.8)}
      <path d="M40.4 10.4 L43.6 10 M40.4 11 L43.4 11.8" ${T} stroke-width="0.6"/>` },
  whale: { kind: 'stroll', gait: 'sway', reach: 60, secs: 70, size: 52, view: '0 0 66 24',
    art: `<path d="M10 12 L1 5 C4 9 4 15 1 19 Z" ${f1} ${S}/>
      <path d="M9 12 C16 5 40 2 58 8 C62 10 62 14 58 16 C40 22 16 19 9 12 Z" ${f1} ${S}/>
      <g class="m-belly"><path d="M12 13.6 C22 19.6 42 20.4 58 16 C42 17.4 24 16.6 12 13.6 Z" ${f2}/></g>
      <g class="m-blunt"><path d="M52 6.4 L61 6.6 C63.6 7.4 63.6 15.6 61 16.6 L52 17 Z" ${f1} ${S}/></g>
      <g class="m-dorsal"><path d="M30 5 L36 0.6 L38 5.4 Z" ${f1} ${S}/></g>
      <g class="m-smallfin"><path d="M36 4.5 L40 1.8 L42 4.6" ${f1} ${S}/></g>
      <g class="m-longfin"><path d="M40 17.6 L30 23.4 L44 19 Z" ${f2} ${S}/></g>
      <g class="m-flipper"><path d="M38 18.6 L41 22 L44 18.4" ${f1} ${S}/></g>
      <g class="m-orca"><ellipse cx="51" cy="9.6" rx="3" ry="1.4" ${f3}/><path d="M28 7 C31 9 35 9 37 7.4 C34 6.6 31 6.4 28 7 Z" ${f3} opacity=".8"/></g>
      <g class="m-spots">${dots3([[20, 10], [27, 8.4], [34, 10.4], [42, 8], [48, 11]], 0.8)}</g>
      <g class="m-callus">${dots3([[55, 8.6], [57.4, 10], [55.4, 11.6]], 0.9)}</g>
      <g class="m-grooves"><path d="M38 17.4 C45 17.4 52 16.2 57.4 14 M41 18.8 C47 18.6 52 17.4 56.4 15.6" ${T} opacity=".55"/></g><g class="m-knuckles">${dotsInk([[13, 9.6], [16, 8.4], [19, 7.4], [22, 6.6]], 0.7)}</g><path d="M50 9.5 C52 11 52 13 50 14.5" ${T}/>` },
  // ---------- second pass: more shapes ----------
  eagle: { kind: 'glide', gait: 'soar', reach: 44, secs: 44, size: 46, view: '0 0 38 64',
    art: `<g class="cr-wing"><path d="M10 31 C8 23 8 12 9 4 L11.5 6.5 L13 2 L15.5 6 L17.5 1.5 L20 6 L22 2 L24 6.5 L26.5 4 C27 13 26 23 24 31 Z" ${f1} ${S}/><path d="M10 33 C8 41 8 52 9 60 L11.5 57.5 L13 62 L15.5 58 L17.5 62.5 L20 58 L22 62 L24 57.5 L26.5 60 C27 51 26 41 24 33 Z" ${f1} ${S}/><path d="M10.6 13 C15 14.4 21 14.4 25.8 13 M10 22 C15 23.4 21 23.4 25 22" ${T} opacity=".45"/><path d="M10.6 51 C15 49.6 21 49.6 25.8 51 M10 42 C15 40.6 21 40.6 25 42" ${T} opacity=".45"/></g><path d="M1 32 L9 26.4 L10.4 32 L9 37.6 Z" ${f1} ${S}/><g class="m-tail"><path d="M1 32 L9 26.4 L10.4 32 L9 37.6 Z" ${f3} ${S}/></g><ellipse cx="18.5" cy="32" rx="10" ry="4.8" ${f1} ${S}/><circle cx="30.4" cy="32" r="3.4" ${f3} ${S}/><path d="M33.2 30.6 L37.4 32.2 L33.2 33.4 Z" fill="#d9a441" ${S}/>${dot(31.4, 30.6, 0.55)}${dot(31.4, 33.4, 0.55)}` },
  hawk: { kind: 'glide', gait: 'soar', reach: 36, secs: 36, size: 36, view: '0 0 34 54',
    art: `<g class="cr-wing"><path d="M10 26 C7 19 7 11 10 5 L12.4 6.6 L14 3 L16.6 6 L19 3 L21 6.4 L23.4 5.4 C24.6 12 24 20 22 26 Z" ${f1} ${S}/><path d="M10 28 C7 35 7 43 10 49 L12.4 47.4 L14 51 L16.6 48 L19 51 L21 47.6 L23.4 48.6 C24.6 42 24 34 22 28 Z" ${f1} ${S}/><g class="m-patch"><path d="M11.4 22 C10 17 10.4 12 12 8.6 C15 9.6 18 10 20.6 9.4 C21 14 20.6 18 19.6 22 Z" ${f2}/><path d="M11.4 32 C10 37 10.4 42 12 45.4 C15 44.4 18 44 20.6 44.6 C21 40 20.6 36 19.6 32 Z" ${f2}/></g><path d="M9.6 14 C14 15 19 15 23.6 14" ${T} opacity=".45"/><path d="M9.6 40 C14 39 19 39 23.6 40" ${T} opacity=".45"/></g><path d="M1 21.6 L9 24 L9 30 L1 32.4 C2.8 29 2.8 25 1 21.6 Z" ${f1} ${S}/><g class="m-tailband"><path d="M3.4 22.6 L3.4 31.4 M6.2 23.4 L6.2 30.6" fill="none" ${s3} stroke-width="1.3"/></g><ellipse cx="16.5" cy="27" rx="8.6" ry="4.2" ${f1} ${S}/><g class="m-bib"><path d="M20 23.4 C23 24 24.6 25.4 24.8 27 C24.6 28.6 23 30 20 30.6 C21 28.4 21 25.6 20 23.4 Z" ${f3}/></g><circle cx="26.6" cy="27" r="2.9" ${f1} ${S}/><path d="M29 26 L32.4 27.2 L29 28.2 Z" fill="#d9a441" ${S}/>${dot(27.6, 25.8, 0.5)}${dot(27.6, 28.2, 0.5)}` },
  falcon: { kind: 'glide', gait: 'soar', reach: 40, secs: 26, size: 30, view: '0 0 34 50',
    art: `<g class="cr-wing"><path d="M14 23 C12 17 9 10 4 2.6 C11 5 18 10 21 16 C22 19 21.6 21 20 23 Z" ${f1} ${S}/><path d="M14 27 C12 33 9 40 4 47.4 C11 45 18 40 21 34 C22 31 21.6 29 20 27 Z" ${f1} ${S}/><g class="m-bars"><path d="M9.4 9 L12.6 7.4 M12 13 L16 10.6 M14.4 17 L19 14.4" ${T} ${s2}/><path d="M9.4 41 L12.6 42.6 M12 37 L16 39.4 M14.4 33 L19 35.6" ${T} ${s2}/></g></g><path d="M0.8 22.8 L10 23.4 L10 26.6 L0.8 27.2 Z" ${f1} ${S}/><path d="M3.4 23 L3.4 27 M6 23.2 L6 26.8" ${T} opacity=".5"/><ellipse cx="17" cy="25" rx="8" ry="3.5" ${f1} ${S}/><circle cx="26.4" cy="25" r="2.7" ${f2} ${S}/><g class="m-hood"><path d="M24.2 23.2 C25.4 21.8 28 22 29 23.8 L29 26.2 C28 28 25.4 28.2 24.2 26.8 C25 25.6 25 24.4 24.2 23.2 Z" fill="${INK}" opacity=".85"/></g><path d="M28.8 24.2 L31.8 25.1 L28.8 25.9 Z" fill="#d9a441" ${S}/>` },
  kite: { kind: 'glide', gait: 'soar', reach: 30, secs: 30, size: 30, view: '0 0 32 54',
    art: `<g class="cr-wing"><path d="M12 26 C9 19 8 10 9 2 C14 5 19 11 21 18 C21.6 21 21 24 20 26 Z" ${f1} ${S}/><path d="M12 28 C9 35 8 44 9 52 C14 49 19 43 21 36 C21.6 33 21 30 20 28 Z" ${f1} ${S}/><g class="m-shoulder"><path d="M12.8 23 C12 18.6 12.6 14 14.4 11 C16.6 14 18 18.6 18.4 23 Z" fill="${INK}" opacity=".85"/><path d="M12.8 31 C12 35.4 12.6 40 14.4 43 C16.6 40 18 35.4 18.4 31 Z" fill="${INK}" opacity=".85"/></g><path d="M9.6 3.6 C10.4 6 12 9 14 11" ${T} opacity=".5"/><path d="M9.6 50.4 C10.4 48 12 45 14 43" ${T} opacity=".5"/></g><path d="M1 24 L10 24.6 L10 29.4 L1 30 Z" ${f3} ${S}/><ellipse cx="16.5" cy="27" rx="8" ry="3.8" ${f2} ${S}/><circle cx="26" cy="27" r="2.8" ${f3} ${S}/><path d="M28.4 26.2 L31.4 27.1 L28.4 27.9 Z" fill="#d9a441" ${S}/><circle cx="27" cy="25.9" r="0.6" fill="#b23a2e"/><circle cx="27" cy="28.1" r="0.6" fill="#b23a2e"/>` },
  auk: { kind: 'glide', gait: 'flutter', reach: 34, secs: 16, size: 22, view: '0 0 26 40',
    art: `<g class="cr-wing"><path d="M8 16 C8 10 10 5 13.4 1.6 C15.4 6 15.4 12 14 16 Z" ${f1} ${S}/><path d="M8 24 C8 30 10 35 13.4 38.4 C15.4 34 15.4 28 14 24 Z" ${f1} ${S}/></g><path d="M1 20 L5 17.6 L5 22.4 Z" ${f1} ${S}/><ellipse cx="11.5" cy="20" rx="8" ry="5.2" ${f1} ${S}/><g class="m-collar"><path d="M15.4 16 C17 17.4 17 22.6 15.4 24 C14.6 21.4 14.6 18.6 15.4 16 Z" ${f2}/></g><circle cx="19.6" cy="20" r="3.1" ${f1} ${S}/><path d="M22.2 19.2 L25.4 20 L22.2 20.8 Z" ${f3} ${S}/>${dot(20.6, 18.8, 0.5)}${dot(20.6, 21.2, 0.5)}` },
  pelican: { kind: 'glide', gait: 'soar', reach: 44, secs: 48, size: 46, view: '0 0 42 64',
    art: `<g class="cr-wing"><path d="M12 31 C10 22 10 12 12 3 C16 2 20 3 22 6 C23 15 22 24 20 31 Z" ${f1} ${S}/><path d="M12 33 C10 42 10 52 12 61 C16 62 20 61 22 58 C23 49 22 40 20 33 Z" ${f1} ${S}/><g class="m-tips"><path d="M11.4 8 C11.6 6 12 4.4 12 3 C16 2 20 3 22 6 C22.4 8 22.4 9.6 22.4 11 C18.6 10 14.6 9 11.4 8 Z" fill="${INK}" opacity=".75"/><path d="M11.4 56 C11.6 58 12 59.6 12 61 C16 62 20 61 22 58 C22.4 56 22.4 54.4 22.4 53 C18.6 54 14.6 55 11.4 56 Z" fill="${INK}" opacity=".75"/></g><path d="M10.8 20 C14.6 21.4 18.6 21.4 22 20" ${T} opacity=".45"/><path d="M10.8 44 C14.6 42.6 18.6 42.6 22 44" ${T} opacity=".45"/></g><path d="M2 32 L8 28.6 L8 35.4 Z" ${f1} ${S}/><ellipse cx="16" cy="32" rx="9" ry="4.6" ${f1} ${S}/><circle cx="26.4" cy="32" r="3.2" ${f2} ${S}/><path d="M29 30.4 L41 31.6 L29 34 Z" ${f3} ${S}/><path d="M29.4 32.2 L40 31.8" ${T} opacity=".5"/>${dot(27, 30.8, 0.5)}` },
  waterfowl: { kind: 'glide', gait: 'soar', reach: 44, secs: 34, size: 40, view: '0 0 46 56',
    art: `<g class="cr-wing"><path d="M12 27 C10 20 11 10 14 3 C18 4 21 9 21 16 C21 21 20 24 19 27 Z" ${f1} ${S}/><path d="M12 29 C10 36 11 46 14 53 C18 52 21 47 21 40 C21 35 20 32 19 29 Z" ${f1} ${S}/><path d="M12 14 C15 15.4 18 15.4 20.8 14.6" ${T} opacity=".45"/><path d="M12 42 C15 40.6 18 40.6 20.8 41.4" ${T} opacity=".45"/></g><path d="M2 28 L7 25.6 L7 30.4 Z" ${f1} ${S}/><ellipse cx="15" cy="28" rx="10" ry="4.6" ${f1} ${S}/><path d="M24 28 L38 28" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/><path d="M24 28 L38 28" fill="none" ${s2} stroke-width="2.4" stroke-linecap="round"/><circle cx="39.6" cy="28" r="2.6" ${f2} ${S}/><g class="m-chinstrap"><circle cx="38.6" cy="28" r="1.2" fill="#f6f2e8"/></g><path d="M41.8 27.1 L45 28 L41.8 28.9 Z" ${f3} ${S}/>` },
  grouse: { kind: 'stroll', gait: 'pad', reach: 16, secs: 34, size: 26, view: '0 0 34 27',
    art: `<path d="M13 21 L13 25.6 L15 25.6 M18 21 L18 25.6 L20 25.6" ${T} stroke-width="1.2"/><path d="M8 14 L1 5.6 L5 12.6 L0.6 10.6 L4.6 15 L1 16.6 L7 18 Z" ${f2} ${S}/><ellipse cx="15" cy="15" rx="9.6" ry="6.6" ${f1} ${S}/><path d="M9 12 L12 14 M12 10.6 L15 13 M10 16 L13.4 17.6" ${T} ${s2}/><g class="m-breast"><ellipse cx="21.6" cy="15.6" rx="4.2" ry="5" ${f3} ${S}/></g><circle cx="25.6" cy="8" r="3.1" ${f1} ${S}/><path d="M28.2 7.2 L31.4 8.3 L28.2 9.2 Z" fill="#d9a441" ${S}/>${dot(26.4, 7.4, 0.6)}<path d="M25 5 C25.8 4.2 27 4.2 27.6 5" fill="none" stroke="#e3c45a" stroke-width="1.1" stroke-linecap="round"/>` },
  wolf: { kind: 'stroll', gait: 'pad', reach: 36, secs: 44, size: 44, view: '0 0 60 34',
    art: `<path d="M12 14 C6 16 3 22 4 27.4 C7.6 25 11.4 21 13 17 Z" ${f2} ${S}/><path d="M11 13 C16 9 30 9 40 10 L43 5 L45.6 9 C50 9.6 55.6 12 57.4 14.6 C54 16.2 49 16.6 46.6 16 L46 19 L45.6 31 L42.6 31 L42 21 C36 22.6 26 22.6 20 21.6 L19.6 31 L16.6 31 L15.6 20 C13 18.6 11.4 16 11 13 Z" ${f1} ${S}/><g class="m-belly"><path d="M20 21.6 C26 22.6 36 22.6 42 21 C36 19.6 26 19.6 20 21.6 Z M48 15.6 C51 16.4 54.6 15.8 57.4 14.6 C54.6 13.8 50.6 14 48 15.6 Z" ${f3}/></g><path d="M24 11 L27 13.4 M30 10.6 L33 13" ${T} opacity=".4"/>${dot(50.6, 12.4, 0.8)}${dot(57, 14.4, 0.7)}` },
  weasel: { kind: 'stroll', gait: 'pad', reach: 28, secs: 26, size: 34, view: '0 0 54 20',
    art: `<path d="M12 10 C6 6.6 2 9 1 13 C4 15.4 9 14 13 12 Z" ${f2} ${S}/><path d="M11 11 C16 7 32 7 40 8 L41.6 5.4 L43.6 7.8 C47 8 51 9.6 52.4 11.6 C50 13.2 46.4 13.6 44 13 L43.6 17.8 L41 17.8 L40.6 14.4 C34 15.6 24 15.6 18 14.8 L17.6 17.8 L15 17.8 L14.6 14 C12.6 13.4 11.4 12.4 11 11 Z" ${f1} ${S}/><g class="m-bib"><path d="M41.6 13 C44 13.8 47.4 13.4 49.6 12.6 C47 11.6 44 11.8 41.6 13 Z" ${f3}/></g><g class="m-stripe"><path d="M17 10.4 C25 8.4 34 8.8 40 10.6" fill="none" ${s3} stroke-width="1.7" stroke-linecap="round"/></g>${dot(47, 10.2, 0.7)}${dot(52, 11.6, 0.6)}` },
  rabbit: { kind: 'stroll', gait: 'hop', reach: 14, secs: 14, size: 20, view: '0 0 30 24',
    art: `<circle cx="5.4" cy="15.4" r="2.5" ${f3} ${S}/><path d="M6 16 C6 9 13 7 19 9 C23 9 26 11.6 26.6 14.6 C26 17 23 18 21 17.6 L20.6 21.4 L17.6 21.4 L17.6 19 C14 19.6 11 19.6 9.4 19 L8.6 21.4 L6 21.4 L6.6 18 C6.2 17.4 6 16.8 6 16 Z" ${f1} ${S}/><path d="M19.4 9.4 C18 4 19 1 21 1 C23 2 22.6 6 22 9.4 Z" ${f1} ${S}/><path d="M20.4 8 C20 5 20.4 3.4 21 2.6" ${T} opacity=".5"/>${dot(23, 12.6, 0.8)}` },
  krat: { kind: 'stroll', gait: 'hop', reach: 16, secs: 10, size: 20, view: '0 0 38 24',
    art: `<path d="M10 15 C5 17 2 13 2.4 6" fill="none" ${S}/><g class="m-tuft"><path d="M1 6.6 L2.4 2.4 L4.2 6.8 Z" fill="${INK}" ${S}/></g><path d="M9 15 C9 8 15 5.4 21 7 C25.6 6.6 29.4 9 30 12 C29.4 14 27 14.8 25 14.4 L23 17 C24 19 27 20 30.6 20.4 L30.6 21.8 L20 21.8 C14 21.8 10 19.6 9 15 Z" ${f1} ${S}/><path d="M21 21.6 C16 21 12.6 19 11 16.6 C14 18.6 19 19.4 23 17 Z" ${f2}/><path d="M25 14.4 L27.8 15.8" ${T} stroke-width="1.2"/><ellipse cx="22.6" cy="6.2" rx="1.7" ry="2.1" ${f1} ${S}/>${dot(26.4, 10, 1)}` },
  hopper: { kind: 'stroll', gait: 'hop', reach: 18, secs: 9, size: 16, view: '0 0 34 18',
    art: `<path d="M22 13 L22 16.8 M25.6 13 L26.8 16.8 M29.6 10 L32.6 5.6" ${T}/><path d="M4 11 C10 8.6 20 8.6 26 9.4 C28.6 9 30.6 10.4 30.6 12 C29 13.6 26 13.6 24 13.2 C18 14 10 13.6 4 11 Z" ${f1} ${S}/><g class="m-stripe"><path d="M6 10.4 C12 9 19 9 24 9.8" fill="none" ${s3} stroke-width="1.2"/></g><path d="M12 12.4 L17 3.6 L19 4.8 L15 12.8 Z" ${f2} ${S}/><path d="M18 4.2 L22 15.6" ${T} stroke-width="1.2"/>${dot(28.4, 10.8, 0.7)}` },
  fly: { kind: 'glide', gait: 'flutter', reach: 18, secs: 10, size: 15, view: '0 0 26 22',
    art: `<g class="cr-wing"><ellipse cx="9.5" cy="5.4" rx="7.6" ry="3" fill="#f6f2e8" fill-opacity=".8" ${S} transform="rotate(-20 9.5 5.4)"/><ellipse cx="9.5" cy="16.6" rx="7.6" ry="3" fill="#f6f2e8" fill-opacity=".8" ${S} transform="rotate(20 9.5 16.6)"/></g><ellipse cx="11.5" cy="11" rx="7.4" ry="3.7" ${f1} ${S}/><path d="M8 7.8 L8 14.2 M11.6 7.4 L11.6 14.6" ${T} ${s2} stroke-width="1.3"/><circle cx="18.6" cy="11" r="3.3" ${f2} ${S}/><circle cx="22" cy="9.4" r="1.6" ${f3} ${S}/><circle cx="22" cy="12.6" r="1.6" ${f3} ${S}/>` },
  skipper: { kind: 'glide', gait: 'flutter', reach: 20, secs: 9, size: 13, view: '0 0 22 20',
    art: `<g class="cr-wing"><path d="M10 10 L16.6 1.6 L19 8 Z" ${f1} ${S}/><path d="M10 10 L16.6 18.4 L19 12 Z" ${f1} ${S}/><path d="M10 10 L4 4.6 L2.6 9.2 Z" ${f2} ${S}/><path d="M10 10 L4 15.4 L2.6 10.8 Z" ${f2} ${S}/><g class="m-dots">${dots3([[15, 5.6], [15, 14.4], [16.6, 8], [16.6, 12], [5.4, 7.6], [5.4, 12.4]], 0.8)}</g></g><path d="M4 10 L18 10" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M18.6 9.4 L21 7.4 M18.6 10.6 L21 12.6" ${T}/>` },
  moth: { kind: 'glide', gait: 'flutter', reach: 22, secs: 11, size: 18, view: '0 0 26 26',
    art: `<g class="cr-wing"><path d="M11 13 C8 10 5 9 3 10 C4 12 8 13 11 13 Z" ${f2} ${S}/><path d="M11 13 C8 16 5 17 3 16 C4 14 8 13 11 13 Z" ${f2} ${S}/><path d="M12 13 C10 8 14 3 23 1 C23 6 18 11 12 13 Z" ${f1} ${S}/><path d="M12 13 C10 18 14 23 23 25 C23 20 18 15 12 13 Z" ${f1} ${S}/><path d="M14 10 C16 7.6 19 5.6 21.6 4.4" ${T} ${s3}/><path d="M14 16 C16 18.4 19 20.4 21.6 21.6" ${T} ${s3}/></g><ellipse cx="11.5" cy="13" rx="8" ry="2.9" ${f2} ${S}/><path d="M7 10.6 L7 15.4 M10 10.2 L10 15.8 M13 10.4 L13 15.6" ${T} opacity=".6"/><path d="M19 12.4 L22 10.6 M19 13.6 L22 15.4" ${T}/>` },
};
