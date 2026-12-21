import { ImageResponse } from "next/og";
import fs from "node:fs";
import path from "node:path";
import { COVER } from "@/lib/config";
import { LOGO, THEME } from "@/lib/theme.gen";

// The site's share image: the cover over the map where the site has one, else the theme's mark, name and line.
export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = THEME.brand.appName;

export default function OG() {
  const C = THEME.color;
  // A site with the cover shows it: the theme's picture of the panel over the map (themes/<name>/cover/social.jpg,
  // copied to public/cover by the theme build). No cover, or no picture: the mark, the name and the line.
  const card = COVER ? path.join(process.cwd(), "public/cover/social.jpg") : null;
  if (card && fs.existsSync(card)) {
    // eslint-disable-next-line @next/next/no-img-element
    return new ImageResponse(<img src={`data:image/jpeg;base64,${fs.readFileSync(card).toString("base64")}`} width={size.width} height={size.height} alt="" />, size);
  }
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: THEME.map.background, fontFamily: "serif" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;base64,${Buffer.from(LOGO).toString("base64")}`} width={220} height={220} alt="" />
        <div style={{ display: "flex", fontSize: 68, color: C.ink, marginTop: 34, fontWeight: 600 }}>{THEME.brand.appName}</div>
        <div style={{ display: "flex", fontSize: 30, color: C.inkSoft, marginTop: 14 }}>{THEME.brand.tagline}</div>
      </div>
    ),
    size,
  );
}
