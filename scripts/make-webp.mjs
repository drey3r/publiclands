// Lossless WebP copies of the pictures the map's shaders read (sea mask, sea depth). Same pixels, about a third
// of the bytes. Run after scripts/make-water.mjs or scripts/make-depth.mjs change a PNG; commit both files.
//   npm run images:webp        (needs cwebp and dwebp: brew install webp)
// Checks every copy: dwebp decodes it back and the pixels must equal the PNG's (python3 with Pillow), else it fails.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
for (const name of ["ocean-mask", "ocean-depth"]) {
  const png = path.join(root, "data/ref", `${name}.png`);
  const webp = path.join(root, "data/ref", `${name}.webp`);
  execFileSync("cwebp", ["-quiet", "-lossless", "-z", "9", "-exact", png, "-o", webp]);
  const same = execFileSync("python3", ["-I", "-c", "import sys; from PIL import Image; a, b = (Image.open(p).convert('RGBA').tobytes() for p in sys.argv[1:]); print('same' if a == b else 'DIFFERENT')", png, webp]).toString().trim();
  if (same !== "same") throw new Error(`${name}.webp pixels differ from the PNG`);
  console.log(`${name}: ${fs.statSync(png).size} -> ${fs.statSync(webp).size} bytes, pixels identical`);
}
