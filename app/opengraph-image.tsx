import { ImageResponse } from "next/og";
import { LOGO, THEME } from "@/lib/theme.gen";

// The site's share image: the theme's mark, name and line, in the theme's colours.
export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = THEME.brand.appName;

export default function OG() {
  const C = THEME.color;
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
