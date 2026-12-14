"use client";
import { createContext, useContext } from "react";

/** What a file or a collection, open over the map, can ask of the map around it. */
export type SheetApi = {
  /** Close the file (or bring the panel back to its normal width): the map is left exactly as it was. */
  close(): void;
  /** A file may cover the right panel too, for long reading. */
  wide: boolean;
  setWide(w: boolean): void;
  /** Move the real map to the item; the file stays open. */
  fly(kind: string, id: string): void;
  phone: boolean;
};
export const SheetCtx = createContext<SheetApi | null>(null);
export const useSheet = () => useContext(SheetCtx);
