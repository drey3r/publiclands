/**
 * Coming back to the map from a lease page in the same state: the map keeps its layers, filters, tab and
 * selection in its address; this keeps the camera too. The map saves its view (with the address it belongs to)
 * in sessionStorage whenever it rests; a lease page's Back goes back in history when it was opened from the map,
 * and the map then restores the saved camera because the address matches.
 */
const KEY = "map:view";
export type SavedView = { q: string; center: [number, number]; zoom: number; pitch: number; bearing: number };

export function saveView(v: SavedView) {
  try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch {}
}

/** The saved camera, if it was saved for this very address (a return), else null. */
export function savedViewFor(q: string): SavedView | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as SavedView | null;
    return v && v.q === q ? v : null;
  } catch {
    return null;
  }
}

const LEFT = "map:leftTo";
/** The map calls this for every click on a lease link: the page it opens knows the map is one step back. */
export function noteLeaving(pathname: string) {
  try { sessionStorage.setItem(LEFT, pathname); } catch {}
}
/** True when this page was opened from the map in this tab (so history.back() returns to it). */
export function cameFromMap() {
  try {
    return sessionStorage.getItem(LEFT) === location.pathname && history.length > 1;
  } catch {
    return false;
  }
}
