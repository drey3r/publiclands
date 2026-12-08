import type { NextConfig } from "next";

/**
 * A version for the files under public/data and public/maplibre: they are fetched with ?v=<this>, and such requests
 * are served immutable, so a return visit reads them from the browser cache instead of revalidating each one. The
 * commit on Vercel's Git builds, else the build time (each build syncs its data afresh, so either changes with it).
 */
const DATA_V = (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 10) || Date.now().toString(36);
const IMMUTABLE = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_DATA_V: DATA_V },
  async headers() {
    return ["/data/:path*", "/maplibre/:path*"].map((source) => ({ source, has: [{ type: "query" as const, key: "v" }], headers: IMMUTABLE }));
  },
  // This folder is its own project; don't infer a workspace root from a parent lockfile.
  outputFileTracingRoot: __dirname,
  // Lease pages read the generated full records at request time.
  outputFileTracingIncludes: { "/lease/[prc]": ["./data/generated/**", "./data/records/**"], "/lease/[prc]/opengraph-image": ["./data/generated/**"] },
};

export default nextConfig;
