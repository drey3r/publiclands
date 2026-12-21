import type { Metadata, Viewport } from "next";
import { body, heading } from "./fonts.gen";
import { THEME } from "@/lib/theme.gen";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { CLOUDS_URL, COVER, MAP_URL } from "@/lib/config";


export const metadata: Metadata = {
  metadataBase: new URL(MAP_URL),
  title: { default: THEME.brand.appName, template: `%s · ${THEME.brand.appName}` },
  description: "Browse the California State Lands Commission's public lease records alongside parks and protected lands you can visit.",
  // The theme's mark (the poppy), as the header shows it: the SVG itself, with PNG and ICO fallbacks drawn from it
  // (npm run theme:icons).
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
  // Unlisted deployments (e.g. a private preview) set NEXT_PUBLIC_NOINDEX=1.
  ...(process.env.NEXT_PUBLIC_NOINDEX === "1" ? { robots: { index: false, follow: false } } : {}),
};

// viewport-fit=cover: the phone layout pads its top bar and sheet with the safe-area insets itself.
export const viewport: Viewport = { themeColor: THEME.color.paper, width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The cover (components/cover): at the bare address the instruments start off-stage, decided before the first
            paint so they never flash. Any address that carries a view opens as the map always has. Campaign tags
            alone do not count as a view. */}
        {COVER && <script dangerouslySetInnerHTML={{ __html: `try{var l=location;if(l.pathname==="/"&&l.search.replace(/[?&](utm_[a-z]+|fbclid|gclid)=[^&]*/g,"").length<2)document.documentElement.dataset.coverStage="up"}catch(e){}` }} />}
        {/* The map's other hosts: basemap tiles and fonts, elevation tiles, and (on a second deployment) clouds and ocean. */}
        <link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="anonymous" />
        {/* One early connection to the elevation host, as before. Its two other names (lib/config ELEVATION_URLS) are
            opened by the tile requests themselves once the hillshade starts, after the map's own shapes are in. */}
        <link rel="preconnect" href="https://s3.amazonaws.com" crossOrigin="anonymous" />
        {/^https?:\/\//.test(CLOUDS_URL) && <link rel="preconnect" href={new URL(CLOUDS_URL).origin} crossOrigin="anonymous" />}
      </head>
      <body className={`${body.variable} ${heading.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
