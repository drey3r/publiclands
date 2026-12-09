/** A diagonal hatch as a map image (fill-pattern): `gap` px between lines at pixel ratio 2. */
export function hatch(color: string, gap = 8): ImageData {
  const S = gap * 2, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  for (const o of [-S, 0, S]) { g.beginPath(); g.moveTo(o, S); g.lineTo(o + S, 0); g.stroke(); }
  return g.getImageData(0, 0, S, S);
}
