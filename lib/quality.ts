/**
 * Drawing quality. "high" is the calibrated look. "low" caps the pixel ratio at 1.5 and leaves out the close-in
 * water effect (swell lines, bay ripple, glints: lib/waterfx.ts), the most expensive pass. Chosen once per page:
 * ?quality=high|low forces it; otherwise low on screens under 768 px wide or with 4 cores or fewer. A map that
 * draws under 40 frames a second in its first two seconds also drops to the capped pixel ratio (MapView).
 */
export type Quality = "high" | "low";

export function forcedQuality(): Quality | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search).get("quality");
  return q === "high" || q === "low" ? q : null;
}

export function pickQuality(): Quality {
  const forced = forcedQuality();
  if (forced) return forced;
  if (typeof window === "undefined") return "high";
  if (window.innerWidth < 768) return "low";
  const cores = navigator.hardwareConcurrency;
  if (cores && cores <= 4) return "low";
  return "high";
}

export const LOW_PIXEL_RATIO = 1.5;
export const pixelRatioFor = (q: Quality) => (q === "low" ? Math.min(window.devicePixelRatio || 1, LOW_PIXEL_RATIO) : window.devicePixelRatio || 1);
