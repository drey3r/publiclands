import "server-only";
import fs from "node:fs";
import path from "node:path";
import { resolveSite, type SiteFile } from "./context-shared";

const cache = new Map<string, { mtime: number; file: SiteFile }>();
/** The kinds of site a lease number is looked up in, in order (a build with more lists adds to this). */
export const SITE_KINDS: string[] = ["leases"];
export function siteContextServer(kind: string, key: string) {
  const p = path.join(process.cwd(), `data/generated/context-${kind}.json`);
  if (!fs.existsSync(p)) return [];
  const mtime = fs.statSync(p).mtimeMs;
  let c = cache.get(kind);
  if (!c || c.mtime !== mtime) cache.set(kind, (c = { mtime, file: JSON.parse(fs.readFileSync(p, "utf8")) as SiteFile }));
  return resolveSite(c.file, key);
}
