// Kept apart from SpeciesCard: the layers panel needs this at load, and the card brings the creature studio with it.
/** The panel rows' small drawings for Animals and Plants, in the Nature colour. */
export function NatureGlyph({ kind }: { kind: "animal" | "plant" }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="var(--color-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {kind === "animal"
        ? <><path d="M3 12.5c2-3.5 5-5 8.5-4.5l3-2.5.5 3 2 1.5-2.5 1c-.5 3-3 4.5-6 4.5H4" /><path d="M8 16v-2.5M12 15.5V13" /></>
        : <><path d="M10 17V8" /><path d="M10 11c-3 0-5-2-5-5 3 0 5 2 5 5ZM10 9c0-3 2-5 5-5 0 3-2 5-5 5Z" /></>}
    </svg>
  );
}
