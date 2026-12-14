// One small family of line icons with a natural leaning, for the modules and collections. Drawn for this project on a
// 20 px grid, one line weight (1.5), round caps and joins. Released with the code under its licence.
import type { ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  mountain: <><path d="m2.5 16 5-9 3 5 2-3 5 7Z" /><path d="m6 9.7 1.5 1.3 1.4-1.6" /></>,
  compass: <><circle cx="10" cy="10" r="7" /><path d="m12.8 7.2-1.6 4-4 1.6 1.6-4Z" /></>,
  leaf: <><path d="M4.5 15.5C4 9 8 4.5 16 4c.4 8-4 12-10.5 11.5" /><path d="M4 16.5c2-4 4.5-6.5 8-8.5" /></>,
  layers: <><path d="M10 3 2.5 7 10 11l7.5-4Z" /><path d="m2.5 10.5 7.5 4 7.5-4" /><path d="m2.5 14 7.5 4 7.5-4" /></>,
  poppy: <><path d="M10 11c-3.5 0-6-2-6-5 2-.6 3.5 0 4.5 1C8.5 5 9 3.5 10 3c1 .5 1.5 2 1.5 4 1-1 2.5-1.6 4.5-1 0 3-2.5 5-6 5Z" /><path d="M10 11v6" /></>,
  conifer: <><path d="m10 2.5-3.5 5h2l-3.5 4.5h3l-3 3.5h10l-3-3.5h3L11.5 7.5h2Z" /><path d="M10 15.5V18" /></>,
  river: <><path d="M6 2.5c3 3-2 5 1 8s-1 4.5 2 7" /><path d="M11.5 2.5c3 3-2 5 1 8s-1 4.5 2 7" /></>,
  wave: <><path d="M2 8c2-2.5 4-2.5 6 0s4 2.5 6 0 3-2 4-1" /><path d="M2 13c2-2.5 4-2.5 6 0s4 2.5 6 0 3-2 4-1" /></>,
  binoculars: <><circle cx="5.5" cy="13" r="3" /><circle cx="14.5" cy="13" r="3" /><path d="M8.5 13h3M5 10l1.5-5h2v6M15 10l-1.5-5h-2v6" /></>,
  document: <><path d="M5 2.5h7l3.5 3.5v11.5H5Z" /><path d="M12 2.5V6h3.5M7.5 10h5M7.5 13h5" /></>,
  county: <><path d="M3.5 4.5h8v3h5v8h-9v-3h-4Z" /></>,
  drop: <><path d="M10 3c3 3.5 4.5 6 4.5 8.5a4.5 4.5 0 0 1-9 0C5.5 9 7 6.5 10 3Z" /></>,
  paw: <><circle cx="6" cy="8" r="1.3" /><circle cx="9" cy="5.5" r="1.3" /><circle cx="12.5" cy="5.8" r="1.3" /><circle cx="15" cy="8.7" r="1.3" /><path d="M7.5 14.5c0-2.5 1.5-4.5 3.3-4.5s3.2 2 3.2 4.5c0 1.5-1.5 1.8-3.2 1.8s-3.3-.3-3.3-1.8Z" /></>,
  fresh: <><path d="M4 10a6 6 0 1 0 1.8-4.3" /><path d="M3.5 3.5v3h3" /></>,
  filter: <><path d="M3 5h14M5.5 10h9M8 15h4" /></>,
  arrange: <><path d="M4 6h8M15 6h1M4 14h1M8 14h8" /><circle cx="13.5" cy="6" r="1.5" /><circle cx="6.5" cy="14" r="1.5" /></>,
  pin: <><path d="M10 12.5V18M6 12.5h8l-1.5-3.5V4.5h1v-2h-7v2h1V9Z" /></>,
};
export type IconName = keyof typeof PATHS;

/** A line icon by name; unknown names draw nothing. */
export function Icon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const p = PATHS[name];
  if (!p) return null;
  return <svg aria-hidden viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className}>{p}</svg>;
}
