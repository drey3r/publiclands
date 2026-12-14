// The theme's line icons (themes/<name>/icons/*.svg, one small family, one line weight), by file name.
// The default set was drawn for this project on a 20 px grid and is released with the code under its licence.
import { ICONS } from "@/lib/theme.gen";

/** A line icon by name; an unknown name draws nothing. It takes the text colour. */
export function Icon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const i = ICONS[name];
  if (!i) return null;
  return <svg aria-hidden viewBox={i.view} width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} dangerouslySetInnerHTML={{ __html: i.body }} />;
}
