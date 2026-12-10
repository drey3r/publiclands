import type { ReactNode } from "react";
import type { Swatch as Spec } from "@/layers/types";

/**
 * A layer's small picture, from its manifest: in a row of the layer stack ("row") or beside a Reference checkbox
 * ("ref"). `custom` holds drawings a manifest names instead of describing (kind: "custom").
 */
export function Swatch({ spec, size = "row", custom }: { spec?: Spec; size?: "row" | "ref"; custom?: Record<string, ReactNode> }) {
  if (!spec) return <span aria-hidden className="h-3.5 w-4 rounded-[3px] border border-line" />;
  if (spec.kind === "custom") return <>{custom?.[spec.name] ?? null}</>;
  if (spec.kind === "dot") return <span aria-hidden className="inline-block shrink-0 rounded-full" style={{ width: 12, height: 12, background: spec.color, border: `1.5px solid ${spec.line ?? spec.color}` }} />;
  if (spec.kind === "line") return <span aria-hidden className="h-0 w-3.5 border-t-[1.5px]" style={{ borderTopColor: spec.color, borderTopStyle: spec.dashed ? "dashed" : "solid" }} />;
  if (spec.kind === "hatch") return <span aria-hidden className="h-3.5 w-4 rounded-[3px]" style={{ border: `1px solid ${spec.color}99`, background: `repeating-linear-gradient(135deg, ${spec.color}aa 0 1px, transparent 1px 4px)` }} />;
  if (spec.kind === "text") return <span aria-hidden className="w-3.5 text-center text-[9px] font-semibold leading-none tracking-wider" style={{ color: spec.color }}>{spec.text}</span>;
  if (size === "ref") return <span aria-hidden className="h-2.5 w-3.5 rounded-sm" style={{ background: spec.color, opacity: spec.opacity ?? 1 }} />;
  const border = spec.line ? `1px solid ${spec.line}99` : undefined;
  return spec.color2 ? (
    <span className="flex h-3.5 w-4 overflow-hidden rounded-[3px]" style={{ border }}><span className="flex-1" style={{ background: spec.color }} /><span className="flex-1" style={{ background: spec.color2 }} /></span>
  ) : (
    <span className="h-3.5 w-4 rounded-[3px]" style={{ background: spec.color, border }} />
  );
}
