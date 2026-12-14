// npm run theme:icons
//
// The site's small icons, drawn from the theme's mark (themes/<name>/logo.svg): public/favicon-16.png,
// public/favicon-32.png, public/apple-touch-icon.png and app/favicon.ico. The browser tab reads the SVG itself
// (public/logo.svg, written by the theme build); these are the fallbacks. Run it after changing a theme's logo and
// commit what it writes. Needs the checks' browser (tests/lib.mjs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildTheme } from "./build-theme.mjs";
import { launch } from "../tests/lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { name, theme, dirs } = buildTheme();
const logoFile = dirs.map((d) => path.join(d, theme.brand.logo ?? "logo.svg")).find((f) => fs.existsSync(f));
const svg = fs.readFileSync(logoFile, "utf8");
const browser = await launch();
const png = async (size, pad = 0, bg = "transparent") => {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:${bg};display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px"><div style="width:${size - 2 * pad}px;height:${size - 2 * pad}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body></html>`);
  const buf = await page.screenshot({ omitBackground: bg === "transparent" });
  await page.close();
  return buf;
};
const p16 = await png(16), p32 = await png(32), p48 = await png(48);
fs.writeFileSync(path.join(root, "public/favicon-16.png"), p16);
fs.writeFileSync(path.join(root, "public/favicon-32.png"), p32);
// Phones' home screens: the mark on the theme's paper, with room around it.
fs.writeFileSync(path.join(root, "public/apple-touch-icon.png"), await png(180, 14, theme.color.paper));
// favicon.ico: an ICO file whose entries are the PNGs themselves.
const imgs = [[16, p16], [32, p32], [48, p48]];
const head = Buffer.alloc(6 + 16 * imgs.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
let off = head.length;
imgs.forEach(([s, b], i) => { const o = 6 + 16 * i; head.writeUInt8(s, o); head.writeUInt8(s, o + 1); head.writeUInt8(0, o + 2); head.writeUInt8(0, o + 3); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(off, o + 12); off += b.length; });
fs.writeFileSync(path.join(root, "app/favicon.ico"), Buffer.concat([head, ...imgs.map((x) => x[1])]));
await browser.close();
console.log(`icons drawn from themes/${name}/logo.svg: public/favicon-16.png, favicon-32.png, apple-touch-icon.png, app/favicon.ico`);
