import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";

/**
 * A version for the files under public/data and public/maplibre: they are fetched with ?v=<this>, and such requests
 * are served immutable, so a return visit reads them from the browser cache instead of revalidating each one. The
 * commit on Vercel's Git builds, else the build time (each build syncs its data afresh, so either changes with it).
 */
const DATA_V = (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 10) || Date.now().toString(36);
const IMMUTABLE = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

// The own basemap (a California extract, scripts/tiles/basemap-extract.sh) is offered at ?basemap=own only where a
// build can reach it: an address given by hand, or the file the sync step copied into public/data/basemap.
const BASEMAP = process.env.NEXT_PUBLIC_BASEMAP_URL || (fs.existsSync(path.join(__dirname, "public/data/basemap/ca.pmtiles")) ? "/data/basemap/ca.pmtiles" : "");

// The extract's build date (the day of the Protomaps build it was cut from), shown in the Layers panel: set by hand
// with the address, or read from the note the extract script leaves beside the file.
const buildNote = path.join(__dirname, "public/data/basemap/build.json");
const BASEMAP_DATE = process.env.NEXT_PUBLIC_BASEMAP_DATE || (BASEMAP && fs.existsSync(buildNote) ? JSON.parse(fs.readFileSync(buildNote, "utf8")).build : "");

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_DATA_V: DATA_V, NEXT_PUBLIC_BASEMAP_URL: BASEMAP, NEXT_PUBLIC_BASEMAP_DATE: BASEMAP_DATE },
  async headers() {
    return ["/data/:path*", "/maplibre/:path*", "/fonts/:path*"].map((source) => ({ source, has: [{ type: "query" as const, key: "v" }], headers: IMMUTABLE }));
  },
  // Label fonts are served from public/fonts (the ranges the map uses). A range that is not there (a rare script in a
  // place name) is fetched from OpenFreeMap instead, after the file system has been checked.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/fonts/:stack/:range", destination: "https://tiles.openfreemap.org/fonts/:stack/:range" }] };
  },
  // This folder is its own project; don't infer a workspace root from a parent lockfile.
  outputFileTracingRoot: __dirname,
  // Lease pages read the generated full records at request time.
  outputFileTracingIncludes: { "/lease/[prc]": ["./data/generated/**", "./data/records/**"], "/lease/[prc]/opengraph-image": ["./data/generated/**"], "/api/clouds": ["./data/generated/clouds-seed.json"] },
};

export default nextConfig;
