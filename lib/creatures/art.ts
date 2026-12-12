// The drawings: small ink-line animals in the manner of the map's cover illustration (a dark ink line about one
// pixel wide, flat muted fills from the map's own palette). One drawing per archetype, not per species: which
// archetype stands for which animal is in scripts/species/creature-map.json. Each is seen at 12 to 50 pixels.
//
// kind: "glide" is drawn from above, pointing right, and follows a closed loop, turning to face where it goes;
//       "stroll" is drawn from the side, facing right, and walks out and back.
// gait: the small inner motion (lib/creatures/creatures.css). reach: how far it roams, px. secs: one loop. size: drawn width, px.
export type Archetype = { kind: "glide" | "stroll"; gait: "soar" | "flutter" | "wiggle" | "sway" | "plod" | "pad" | "hop"; reach: number; secs: number; size: number; view: string; art: string };

const INK = "#2b2a26";
const S = `stroke="${INK}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"`;
const T = `stroke="${INK}" stroke-width="0.8" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x: number, y: number, r = 0.75) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;

/** A soaring bird from above: two long fingered wings, a tail, a head. */
const soarer = (wing: string, body: string, head: string, bar?: string) =>
  `<g class="cr-wing"><path d="M11 31 C8 22 7 12 9 4 L12 6 L14 2 L17 6 L20 2.5 L22 6 L25 4 C25 13 24 23 22 31 Z" fill="${wing}" ${S}/>
  <path d="M11 33 C8 42 7 52 9 60 L12 58 L14 62 L17 58 L20 61.5 L22 58 L25 60 C25 51 24 41 22 33 Z" fill="${wing}" ${S}/>
  ${bar ? `<path d="M12.5 10 C11.5 17 12 24 13.5 28.5 M12.5 54 C11.5 47 12 40 13.5 35.5" fill="none" stroke="${bar}" stroke-width="2" stroke-linecap="round"/>` : ""}</g>
  <path d="M2 32 L10 26.5 L10 37.5 Z" fill="${wing}" ${S}/>
  <ellipse cx="17" cy="32" rx="9" ry="4.2" fill="${body}" ${S}/>
  <circle cx="28.5" cy="32" r="2.6" fill="${head}" ${S}/>`;

export const ARCHETYPES: Record<string, Archetype> = {
  condor: { kind: "glide", gait: "soar", reach: 46, secs: 46, size: 46, view: "0 0 34 64", art: soarer("#3b3935", "#3b3935", "#d9a48c", "#efe6d2") },
  raptor: { kind: "glide", gait: "soar", reach: 38, secs: 36, size: 34, view: "0 0 34 64", art: soarer("#7b6a50", "#6a5a44", "#efe9da") },
  owl: {
    kind: "glide", gait: "soar", reach: 26, secs: 30, size: 26, view: "0 0 30 44",
    art: `<g class="cr-wing"><path d="M9 21 C5 15 5 8 8 3 C13 4 19 8 21 21 Z" fill="#b6a37f" ${S}/><path d="M9 23 C5 29 5 36 8 41 C13 40 19 36 21 23 Z" fill="#b6a37f" ${S}/>
      <path d="M9.5 8 C8.5 12 9 17 11 20 M9.5 36 C8.5 32 9 27 11 24" fill="none" stroke="#8a7758" stroke-width="1.4" stroke-linecap="round"/></g>
      <path d="M3 22 L9 18.5 L9 25.5 Z" fill="#9c8a68" ${S}/><ellipse cx="15" cy="22" rx="7.5" ry="4.6" fill="#c9b892" ${S}/><circle cx="24" cy="22" r="4" fill="#d9ccae" ${S}/>${eye(25.3, 20.6, 0.7)}${eye(25.3, 23.4, 0.7)}`,
  },
  songbird: {
    kind: "stroll", gait: "hop", reach: 16, secs: 14, size: 15, view: "0 0 28 20",
    art: `<path d="M7 12 L0 9 L1.5 14.5 Z" fill="#8d8a6f" ${S}/><ellipse cx="13" cy="11.5" rx="7" ry="5" fill="#b9b08a" ${S}/><circle cx="19.5" cy="8" r="3.5" fill="#b9b08a" ${S}/>
      <path d="M22.5 7.2 L27 8.4 L22.6 9.6 Z" fill="#d7a35a" ${S}/><path d="M9 10 C12 6.5 17 8 16 12.5 C13 13.5 10 12.5 9 10 Z" fill="#8d8a6f" ${S}/>${eye(20.6, 7.4, 0.7)}`,
  },
  seabird: {
    kind: "glide", gait: "soar", reach: 40, secs: 34, size: 30, view: "0 0 30 64",
    art: `<g class="cr-wing"><path d="M12 31 C10 24 8 14 9 3 C13 8 17 18 18 31 Z" fill="#f1eee6" ${S}/><path d="M12 33 C10 40 8 50 9 61 C13 56 17 46 18 33 Z" fill="#f1eee6" ${S}/>
      <path d="M9.3 4 C9 9 9.6 13 10.6 17 M9.3 60 C9 55 9.6 51 10.6 47" fill="none" stroke="#4f545a" stroke-width="2" stroke-linecap="round"/></g>
      <path d="M3 32 L9 29 L9 35 Z" fill="#dcd8cc" ${S}/><ellipse cx="15" cy="32" rx="7.5" ry="3.4" fill="#f1eee6" ${S}/><path d="M21 30.4 C24 30 26 31 29 32 C26 33 24 34 21 33.6 Z" fill="#f1eee6" ${S}/><path d="M26.5 31.4 L29 32 L26.5 32.6" fill="#d7a35a" ${T}/>`,
  },
  shorebird: {
    kind: "stroll", gait: "pad", reach: 22, secs: 18, size: 17, view: "0 0 30 24",
    art: `<path d="M12 15 L11 23 M16 15 L17 23" fill="none" ${T}/><path d="M6 11 L0 9.5 L4 14 Z" fill="#a39678" ${S}/><path d="M5 11 C8 6.5 17 6 21 9 C21 13.5 15 16 9 15 C7 14.5 5.5 13 5 11 Z" fill="#cfc4a6" ${S}/>
      <circle cx="22" cy="7" r="3" fill="#cfc4a6" ${S}/><path d="M24.6 6.6 L30 8" fill="none" ${S}/><path d="M9 10 C12 8 16 8.5 17 11.5" fill="none" stroke="#8d8a6f" stroke-width="1.2" stroke-linecap="round"/>${eye(22.8, 6.5, 0.6)}`,
  },
  butterfly: {
    kind: "glide", gait: "flutter", reach: 22, secs: 16, size: 15, view: "0 0 22 24",
    art: `<g class="cr-wing"><path d="M11 12 C7 3 15 0 19 4 C20 8 16 11 11 12 Z" fill="#d7a35a" ${S}/><path d="M11 12 C7 21 15 24 19 20 C20 16 16 13 11 12 Z" fill="#d7a35a" ${S}/>
      <path d="M11 12 C7 6 2 6 2 9 C3 11 7 12 11 12 Z" fill="#e7c78d" ${S}/><path d="M11 12 C7 18 2 18 2 15 C3 13 7 12 11 12 Z" fill="#e7c78d" ${S}/></g><path d="M5 12 L17 12" fill="none" ${S}/>`,
  },
  bee: {
    kind: "glide", gait: "flutter", reach: 16, secs: 11, size: 11, view: "0 0 20 16",
    art: `<g class="cr-wing"><ellipse cx="11" cy="3.6" rx="4.4" ry="2.8" fill="#f4f1e8" ${T}/><ellipse cx="11" cy="12.4" rx="4.4" ry="2.8" fill="#f4f1e8" ${T}/></g>
      <ellipse cx="9" cy="8" rx="6.5" ry="3.6" fill="#d9b24c" ${S}/><path d="M6.5 4.9 L6.5 11.1 M10 4.5 L10 11.5" fill="none" stroke="${INK}" stroke-width="1.5"/><circle cx="16.4" cy="8" r="2.2" fill="#4a463d" ${T}/>`,
  },
  beetle: {
    kind: "glide", gait: "plod", reach: 12, secs: 34, size: 12, view: "0 0 24 18",
    art: `<path d="M8 5 L5 1.5 M8 13 L5 16.5 M12 4.5 L12 1 M12 13.5 L12 17 M16 5 L19 1.5 M16 13 L19 16.5" fill="none" ${T}/><ellipse cx="11.5" cy="9" rx="7.5" ry="5" fill="#6f7a5c" ${S}/>
      <path d="M4.5 9 L18 9" fill="none" ${T}/><circle cx="20.5" cy="9" r="2.4" fill="#4a463d" ${T}/>`,
  },
  snail: {
    kind: "stroll", gait: "plod", reach: 9, secs: 60, size: 13, view: "0 0 26 18",
    art: `<path d="M2 15 C6 12.5 17 13 22 13.5 C24.5 13 25 10 23.5 8.5 M23.5 8.5 L25 5.5 M22.3 9 L22.6 5.8" fill="none" ${S}/><path d="M2 15.5 C8 16.5 19 16.5 23 14" fill="none" stroke="#cdbf9f" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="12" cy="8.5" r="6.5" fill="#c9a66b" ${S}/><path d="M12 8.5 C10.5 7 13.5 5.5 14.5 8 C15.5 11 10 12.5 8.5 8.5" fill="none" ${T}/>`,
  },
  seastar: {
    kind: "glide", gait: "plod", reach: 7, secs: 90, size: 17, view: "0 0 24 24",
    art: `<path d="M12 1.5 L14 8 L20.5 5 L16.6 10.6 L23 12.5 L16.4 14 L19.5 20 L13.6 16.4 L12 23 L10.4 16.4 L4.5 20 L7.6 14 L1 12.5 L7.4 10.6 L3.5 5 L10 8 Z" fill="#c98a63" ${S}/><circle cx="12" cy="12.2" r="2" fill="#e3b08c" ${T}/>`,
  },
  shrimp: {
    kind: "glide", gait: "wiggle", reach: 12, secs: 18, size: 13, view: "0 0 24 12",
    art: `<path d="M3 6 C8 1 16 1 21 5 C17 6 9 9 3 6 Z" fill="#e3c9b0" ${S}/><path d="M21 5 L23.5 2.5 M21 5 L23.5 6.5 M7 7.5 L6 10.5 M11 8 L10.5 11 M15 7.5 L15 10.5" fill="none" ${T}/>`,
  },
  fish: {
    kind: "stroll", gait: "wiggle", reach: 40, secs: 24, size: 24, view: "0 0 36 16",
    art: `<path d="M9 8 L2 3 L4 8 L2 13 Z" fill="#8fa9bd" ${S}/><path d="M8 8 C13 2 25 2 34 8 C25 14 13 14 8 8 Z" fill="#a9bfce" ${S}/><path d="M18 3.6 L22 1 L24 4.2" fill="#8fa9bd" ${S}/>${eye(29, 7, 0.9)}`,
  },
  shark: {
    kind: "stroll", gait: "wiggle", reach: 50, secs: 44, size: 38, view: "0 0 56 22",
    art: `<path d="M11 12 L1 3 C5 9 5 14 2 20 Z" fill="#7f8f99" ${S}/><path d="M9 12 C18 6 38 5 54 11 C40 17 18 17 9 12 Z" fill="#94a4ad" ${S}/><path d="M26 6.4 L32 0.8 L34 6.2" fill="#7f8f99" ${S}/>
      <path d="M36 15.6 L40 20.5 L42 15" fill="#7f8f99" ${S}/><path d="M43 9.5 L43 12.5 M45 9.8 L45 12.6" fill="none" ${T}/>${eye(49, 10, 0.8)}`,
  },
  whale: {
    kind: "stroll", gait: "sway", reach: 60, secs: 70, size: 52, view: "0 0 64 22",
    art: `<path d="M10 11 L1 4 C4 8 4 14 1 18 Z" fill="#6f8ba4" ${S}/><path d="M9 11 C16 4 40 1 58 7 C62 9 62 13 58 15 C40 21 16 18 9 11 Z" fill="#7e98ae" ${S}/>
      <path d="M36 3.5 L40 0.8 L42 3.6" fill="#6f8ba4" ${S}/><path d="M36 18.5 L40 21.2 L42 18.4" fill="#6f8ba4" ${S}/><path d="M50 8.5 C52 10 52 12 50 13.5" fill="none" ${S}/>`,
  },
  seal: {
    kind: "stroll", gait: "sway", reach: 34, secs: 36, size: 30, view: "0 0 46 20",
    art: `<path d="M8 11 L1 6.5 L3 11 L1 15.5 Z" fill="#8a8272" ${S}/><path d="M7 11 C12 5 26 4 36 6 C41 6 45 8.5 44.5 11.5 C43.5 14 39 14.5 36 14 C27 17 12 16.5 7 11 Z" fill="#a39a86" ${S}/>
      <path d="M24 14.5 L21 19 L27.5 16" fill="#8a8272" ${S}/>${eye(40.5, 9.4, 0.8)}<path d="M43 10.8 L45.5 9.8 M43 11.6 L45.6 12" fill="none" ${T}/>`,
  },
  seaturtle: {
    kind: "glide", gait: "sway", reach: 30, secs: 60, size: 26, view: "0 0 40 32",
    art: `<path d="M15 9 C12 4 7 2 3 3.5 C5 8 9 11 14 12 Z M15 23 C12 28 7 30 3 28.5 C5 24 9 21 14 20 Z" fill="#8fa089" ${S}/><path d="M27 10 L31 5.5 L32 10.5 Z M27 22 L31 26.5 L32 21.5 Z" fill="#8fa089" ${S}/>
      <ellipse cx="34.5" cy="16" rx="3.6" ry="2.8" fill="#a9b79d" ${S}/><ellipse cx="20" cy="16" rx="12" ry="9" fill="#6f8468" ${S}/><path d="M14 11.5 L20 9 L26 11.5 L26 20.5 L20 23 L14 20.5 Z M14 11.5 L9 10 M26 11.5 L31 10.5 M14 20.5 L9 22 M26 20.5 L31 21.5" fill="none" ${T}/>`,
  },
  tortoise: {
    kind: "glide", gait: "plod", reach: 12, secs: 70, size: 22, view: "0 0 34 26",
    art: `<path d="M9 7 L5 3 M9 19 L5 23 M23 7 L26 3 M23 19 L26 23" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="29.5" cy="13" rx="3.4" ry="2.6" fill="#b7a274" ${S}/>
      <ellipse cx="16" cy="13" rx="11.5" ry="9" fill="#8c8257" ${S}/><path d="M11 9 L16 6.5 L21 9 L21 17 L16 19.5 L11 17 Z M11 9 L6 8 M21 9 L26 8 M11 17 L6 18 M21 17 L26 18" fill="none" ${T}/>`,
  },
  lizard: {
    kind: "glide", gait: "wiggle", reach: 18, secs: 30, size: 24, view: "0 0 44 18",
    art: `<path d="M16 9 C10 7 6 11 1 9" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><path d="M18 6 L14 2 M18 12 L14 16 M30 6 L33 2 M30 12 L33 16" fill="none" ${S}/>
      <path d="M15 9 C18 4 30 4 35 6.5 C39 5 43 7 43 9 C43 11 39 13 35 11.5 C30 14 18 14 15 9 Z" fill="#b7a274" ${S}/>`,
  },
  snake: {
    kind: "glide", gait: "wiggle", reach: 16, secs: 34, size: 26, view: "0 0 46 16",
    art: `<path d="M2 9 C7 2 12 2 16 8 C20 14 25 14 29 8 C32 4 36 4 40 7" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="M2 9 C7 2 12 2 16 8 C20 14 25 14 29 8 C32 4 36 4 40 7" fill="none" stroke="#9a8f63" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="41.5" cy="7.6" rx="3.2" ry="2.4" fill="#9a8f63" ${S}/>`,
  },
  salamander: {
    kind: "glide", gait: "wiggle", reach: 12, secs: 40, size: 20, view: "0 0 44 18",
    art: `<path d="M16 9 C11 8 7 10.5 2 9" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M19 6 L16 2.5 M19 12 L16 15.5 M30 6 L32.5 2.5 M30 12 L32.5 15.5" fill="none" ${S}/>
      <path d="M15 9 C18 5 30 5 35 6.5 C39 5.5 43 7.2 43 9 C43 10.8 39 12.5 35 11.5 C30 13 18 13 15 9 Z" fill="#4f4c41" ${S}/><circle cx="22" cy="8" r="1.1" fill="#e2c36a"/><circle cx="28" cy="10" r="1.1" fill="#e2c36a"/><circle cx="34" cy="8.4" r="1" fill="#e2c36a"/>`,
  },
  frog: {
    kind: "stroll", gait: "hop", reach: 12, secs: 20, size: 14, view: "0 0 26 20",
    art: `<path d="M6 13 C1 12 0 16 3 18 L9 18 M17 14 L21 18 L24 18" fill="none" ${S}/><path d="M4 12 C5 6 13 4 19 6 C23 6.5 25 9 24.5 11.5 C23 14.5 12 16 6 14.5 C4.8 14 4 13 4 12 Z" fill="#8ea36f" ${S}/>
      <circle cx="20" cy="6.3" r="2" fill="#8ea36f" ${S}/>${eye(20.4, 6.1, 0.7)}`,
  },
  bigcat: {
    kind: "stroll", gait: "pad", reach: 34, secs: 40, size: 40, view: "0 0 58 28",
    art: `<path d="M11 13 C5 12 2 16 4 22" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M10 14 C14 8.5 30 8 40 9.5 C44 9.5 46 8.5 48 7 L49 4.5 L51 7 C54 8 56 10.5 55 13 C53 15.5 49 15.5 46.5 14.5 L46 24 L43 24 L42 17 C36 18.5 26 18.5 20 17.5 L19.5 24 L16.5 24 L15.5 17 C13 16.5 11 15.5 10 14 Z" fill="#c9a66b" ${S}/>${eye(51.5, 10.5, 0.8)}`,
  },
  fox: {
    kind: "stroll", gait: "pad", reach: 26, secs: 28, size: 28, view: "0 0 48 24",
    art: `<path d="M12 11 C6 6 1 8 1 13 C3 16 8 15 12 13 Z" fill="#d9c7a3" ${S}/>
      <path d="M11 12 C15 8 27 8 33 9 L36 5 L37.5 8.5 C41 9 45 11 46 13 C43 14 39 14.5 36.5 14 L36 21 L34 21 L33 15.5 C28 16.5 21 16.5 17 15.5 L16.5 21 L14.5 21 L14 15 C12.5 14.5 11.5 13.5 11 12 Z" fill="#b99769" ${S}/>${eye(41, 11.5, 0.7)}`,
  },
  weasel: {
    kind: "stroll", gait: "pad", reach: 24, secs: 22, size: 27, view: "0 0 50 20",
    art: `<path d="M11 9 C6 5 2 6 1 10 C4 12 8 11.5 11 10.5 Z" fill="#6b5a45" ${S}/>
      <path d="M10 10 C15 6 30 6.5 37 7.5 L39.5 4.5 L41 7.5 C44 8 47.5 9.5 48.5 11.5 C46 13 42 13 39.5 12.5 L39 18 L37 18 L36 13.5 C30 14.5 22 14.5 17 13.5 L16.5 18 L14.5 18 L14 13 C12 12.5 10.5 11.5 10 10 Z" fill="#84705a" ${S}/>${eye(44, 10, 0.7)}`,
  },
  sheep: {
    kind: "stroll", gait: "pad", reach: 20, secs: 50, size: 32, view: "0 0 46 30",
    art: `<path d="M8 12 C8 8 14 6.5 22 6.5 C30 6.5 33 8 34 10 L37 8 C40 7.5 43 9.5 43 12 C43 14.5 40.5 15.5 37.5 15 L36 16.5 L35.5 27 L32.5 27 L32 19 C27 20 19 20 14 19 L13.5 27 L10.5 27 L10 18 C8.5 16.5 8 14.5 8 12 Z" fill="#d6c7ad" ${S}/>
      <path d="M38.5 8.5 C34.5 5.5 31.5 9 33.5 12 C35 14 37.5 12.8 36.8 11" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>${eye(40.5, 11, 0.7)}`,
  },
  rodent: {
    kind: "stroll", gait: "hop", reach: 14, secs: 12, size: 14, view: "0 0 28 16",
    art: `<path d="M6 10 C2 9 0 12 1 15" fill="none" ${S}/><path d="M5 10 C6 5 13 3.5 18 5 L19.5 2.6 L21 5.6 C24 6.5 26.5 8.5 26.5 10.5 C24.5 12 21 12 19.5 11.5 L19.5 14.5 L17.5 14.5 L17 12.5 C13 13.5 7 13 5 10 Z" fill="#b9a583" ${S}/>${eye(23, 8.6, 0.7)}`,
  },
  rabbit: {
    kind: "stroll", gait: "hop", reach: 16, secs: 14, size: 16, view: "0 0 28 20",
    art: `<circle cx="4" cy="12" r="2.2" fill="#f1eee6" ${T}/><path d="M5 13 C5 7.5 12 6 17 7.5 L18 2 L20 2.4 L20.4 7.6 C23.5 8.4 26 10.5 25.5 13 C24 15 21 15 19.5 14.5 L19.5 18 L17 18 L16.5 15.5 C13 16.5 9 16.5 7 15.5 L7 18 L4.5 18 Z" fill="#b5a68c" ${S}/>${eye(22.4, 11, 0.7)}`,
  },
  bat: {
    kind: "glide", gait: "flutter", reach: 26, secs: 12, size: 19, view: "0 0 22 36",
    art: `<g class="cr-wing"><path d="M11 17 C9 12 6 5 9 1 L11 5 L13.5 2 L14.5 7 L17.5 6 C17 11 15 15 13 17 Z" fill="#5c564c" ${S}/><path d="M11 19 C9 24 6 31 9 35 L11 31 L13.5 34 L14.5 29 L17.5 30 C17 25 15 21 13 19 Z" fill="#5c564c" ${S}/></g>
      <ellipse cx="13" cy="18" rx="5.5" ry="2.8" fill="#6f685c" ${S}/><path d="M18 16.6 L20.5 15.4 L19.6 18 L20.5 20.6 L18 19.4" fill="#6f685c" ${T}/>`,
  },
};

/** The drawing alone, still, for a card or a list row. */
export function creatureSvg(name: string | undefined, width = 40): string {
  const a = (name && ARCHETYPES[name]) || ARCHETYPES.songbird;
  const [, , vw, vh] = a.view.split(" ").map(Number);
  // A glide drawing points right in a tall box; on a card it is turned to stand upright in a square.
  const tall = vh > vw;
  const w = tall ? width * (vw / vh) : width, h = w * (vh / vw);
  return `<svg viewBox="${a.view}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" aria-hidden="true" style="display:block;overflow:visible${tall ? ";transform:rotate(-90deg)" : ""}">${a.art}</svg>`;
}
