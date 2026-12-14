import { THEME } from "./theme.gen";
// A selected place's outline (a county, an agency area), in the map's selected style: the same gold line with a pale
// halo that a selected land unit gets. Drawn from the place's own layer (its tiles hold each area's name), so the
// layer must be on; if it was just switched on, this waits for it.
import type * as maplibregl from "maplibre-gl";
import type { Map as MLMap } from "maplibre-gl";

const IDS = ["place-sel-halo", "place-sel-line"];
let timer: ReturnType<typeof setTimeout> | null = null;

export function highlightPlace(m: MLMap, place: { layer: string; name: string } | null) {
  if (timer) { clearTimeout(timer); timer = null; }
  for (const id of IDS) if (m.getLayer(id)) m.removeLayer(id);
  if (!place) return;
  const go = (tries: number) => {
    timer = null;
    if (!m.getSource(place.layer)) { if (tries > 0) timer = setTimeout(() => go(tries - 1), 250); return; }
    for (const id of IDS) if (m.getLayer(id)) m.removeLayer(id);
    const filter = ["==", ["get", "a"], place.name] as unknown as maplibregl.FilterSpecification;
    const base = { source: place.layer, "source-layer": place.layer, filter, layout: { "line-join": "round" as const } };
    m.addLayer({ id: IDS[0], type: "line", ...base, paint: { "line-color": THEME.map.selected.casing, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 4.5, 12, 8], "line-opacity": 0.9 } });
    m.addLayer({ id: IDS[1], type: "line", ...base, paint: { "line-color": THEME.map.selected.line, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2.4, 12, 3.8] } });
  };
  go(60);
}
