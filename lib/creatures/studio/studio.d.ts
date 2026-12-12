export type StudioAnimal = { id: string; common: string; sci: string; template: string; c1: string; c2: string; c3: string; marks: string[]; scale: number; variant: number; medium: string; tier: number; wind?: string; kind?: string; category?: string; group?: string; state?: string | null; federal?: string | null };
export type MakeOpts = { seed?: number; scale?: number; reach?: number; onClick?: (a: StudioAnimal, el: HTMLElement) => void; halo?: boolean; anchor?: "center" | "base"; drift?: boolean };
export function makeAnimal(animal: StudioAnimal, opts?: MakeOpts): HTMLDivElement;
export const makePlant: typeof makeAnimal;
export function rng(seed: number): () => number;
export const TEMPLATES: Record<string, { kind: string; gait: string; reach: number; secs: number; size: number; view: string; art: string }>;
export const HALO: Record<number, string>;
