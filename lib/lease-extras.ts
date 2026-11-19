import "server-only";
import type { LeaseFile } from "@/components/lease/model";
import type { DataMeta, FullLease } from "@/lib/types";

/**
 * A place to add to a lease's file from other data sources: more sections, timeline events, key facts.
 * `file` is null when the lease number is not in the lease layer; return a file to give it a page anyway.
 * The default adds nothing.
 */
export function extendFile(_prc: string, file: LeaseFile | null, _ctx: { lease: FullLease | null; meta: DataMeta }): LeaseFile | null {
  return file;
}
/** Title and description for a lease number that is not in the lease layer (see extendFile). */
export function extraMetadata(_prc: string): { title: string; description: string } | null {
  return null;
}
