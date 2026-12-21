// The cover's animals: four drawings from the creature studio (the same ones the map's Nature layers use), each
// given one small job. Which four: COVER_ANIMALS in ./content.ts. Fetched after the panel is up, so the studio's
// script never competes with the map. Motion is CSS (./cover.css, "animals"); the tab hidden, or a reader who
// prefers reduced motion, stops it.
import { ANIMALS } from "@/lib/creatures/studio/animals.js";
import { makeAnimal, type MakeOpts } from "@/lib/creatures/studio/studio.js";
import "@/lib/creatures/studio/studio.css";
import { COVER_ANIMALS } from "./content";

/**
 * Put the animals in: three in the strip of art (`art`), one in the sky behind the panel (`sky`). `still`: no
 * travelling (reduced motion), so only the two that have somewhere to sit are drawn. Returns the way to remove them.
 */
export function mountAnimals(art: HTMLElement, sky: HTMLElement, still: boolean): () => void {
  const made: HTMLElement[] = [];
  const add = (where: HTMLElement, cls: string, id: string, opts: MakeOpts) => {
    const a = ANIMALS.find((x) => x.id === id);
    if (!a) return;
    const holder = document.createElement("div");
    holder.className = `cv-animal ${cls}`;
    // Its name, for a pointer that rests on it and for a tap.
    holder.title = a.common;
    holder.dataset.name = a.common;
    holder.addEventListener("click", () => { holder.dataset.show = "1"; window.setTimeout(() => delete holder.dataset.show, 2400); });
    holder.appendChild(makeAnimal(a, { halo: false, drift: false, ...opts }));
    where.appendChild(holder);
    made.push(holder);
  };
  add(art, "cv-hopper", COVER_ANIMALS.hopper, { anchor: "base", reach: 0, seed: 3, scale: 1.15 });
  add(art, "cv-butterfly", COVER_ANIMALS.butterfly, { reach: still ? 0 : 26, seed: 5 });
  if (!still) {
    add(art, "cv-fish", COVER_ANIMALS.fish, { reach: 0, seed: 2, scale: 0.9 });
    add(sky, "cv-bird", COVER_ANIMALS.bird, { reach: 0, seed: 7, scale: 1.35 });
  }
  return () => made.forEach((el) => el.remove());
}
