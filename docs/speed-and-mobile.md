# Speed and phones (December 2026)

What changed to make the map faster and better on a phone, and how much it moved. Nothing was taken away: the same
layers, counts, clusters, filters, cards, colours, ocean and clouds. One commit per package in the history
(`perf(S1)` … `perf(S6)`, `mobile(M1)` … `mobile(M6)`), each with its own before and after numbers.

## How it was measured

A Playwright script loads `/?layers=state,leases,federal,local`, waits until the map is loaded and still, then makes
three 2.5 s glides (statewide to the Bay Area, to Los Angeles, back) and four instant jumps. "Desktop" is a
1440x900 window at pixel ratio 2. "Phone" is an iPhone 13 frame (390 px wide, pixel ratio 3) with the CPU slowed
four times. Medians of three runs on the same Mac, against a local production build of `main` before and after.
Headless Chrome here draws on the Mac's GPU, so drawing savings show less than on a real phone; frame rates sit at
the display's cap on desktop.

| | Desktop before | Desktop after | Phone before | Phone after |
|---|---|---|---|---|
| Lease marks on screen (ms) | 1,928 | 633 | 2,417 | 1,283 |
| Map first idle (ms) | 2,186 | 881 | 2,769 | 1,646 |
| Everything loaded, effects included (ms) | 2,191 | 2,163 | 2,792 | 2,441 |
| Longest main-thread task during load (ms) | 130 | 60 | 246 | 162 |
| All long tasks during load (ms) | 362 | 60 | 1,478 | 778 |
| Long tasks while gliding (ms) | 127 | 0 | 523 | 298 |
| Worst frame while gliding (ms) | 58 | 42 | 251 | 125 |
| Glide frame rate (fps) | 118 | 119 | 106 | 110 |
| Elevation sources in the style | 3 | 1 | 3 | 1 |
| Pixel ratio | 2 | 2 | 3 | 1.5 |
| Controls under 44 px on the home screen (phone; before is the live site) | | | 13 of 14 | 1 of 7 |

## Speed

- **S1. The list no longer works while the map moves.** The view reaches the list 200 ms after the map comes to rest,
  as a low-priority update. The lease list is sorted once per filter change with one shared collator; the old code
  built a new collator for every comparison on every move (about 450 ms of a slowed load). Cards are memoised.
  Lease pages are prefetched on hover, focus or touch, not when their card scrolls into view.
- **S2. Leases stay a clustered GeoJSON source.** Measured after S1: reading the lease file costs about 20 ms on a
  slowed phone, and MapLibre clusters in its worker. Vector tiles with clusters baked in were not built because the
  map's filters re-cluster the points; baked clusters would show unfiltered counts.
- **S3. One elevation source.** The 3D terrain source is added when 3D is switched on and removed when it goes off;
  the main map no longer carries the terrain copy the lease page's locator uses for its sea floor.
- **S4. Effects rest while the map moves.** The ocean and surf animation holds during a move and carries on after;
  the close-in water effect rebuilds at most every 2 s on the move. A low quality tier (screens under 768 px, 4
  cores or fewer, or `?quality=low`) caps the pixel ratio at 1.5 and leaves out the close-in water effect;
  `?quality=high` forces the full look. The sea pictures load as lossless WebP (same pixels, 499 KB to 186 KB).
- **S5. Staged start.** Basemap, California, lease marks and land first; the hillshade, the ocean motion and the
  clouds after the map first goes idle. Only the current colouring's kind icons are drawn at load (about 20, was
  about 200). Preconnects to the basemap and elevation hosts. Files under `/data` and the MapLibre worker are
  requested with a version and served `immutable`, so a return visit reads them from cache.
- **S6. Lighter stack.** Cluster layers stop at zoom 10 (clusters end at 9), the selected-unit outline layers are
  hidden when nothing is selected, and the water effect no longer serialises the whole style on each rebuild. The
  layer count stays 52: merging or dropping layers would change the calibrated look.

## Phones (under 768 px wide)

- **M1.** The map fills the screen under one row (logo mark and search), edge to edge with safe-area insets. Held
  sideways the page takes the wide layout, and the map's panel shrinks to its button on a small map.
- **M2.** A bottom sheet with three positions: peek (one line, or the selected item's card), half and full. Drag it,
  flick it, or tap the handle. The list scrolls only at full; the page behind never moves.
- **M3.** A Layers button on the map opens a Layers sheet: one full-width row per layer with its count, then Views,
  Types, Eras, Status, Reference and Sources, as on the desktop panel.
- **M4.** Tapping the map selects into the sheet (no popup). A tap looks in a 22 px box for the nearest lease or
  cluster before the land under the finger.
- **M5.** Map buttons 44 px; no +/- buttons on touch screens (pinch and double-tap); search text 16 px so the page
  does not zoom.
- **M6.** The lease page no longer scrolls sideways on a phone. "Back to map" returns to the same view, layers and
  selection when the page was opened from the map.

## Tools

- `npm run images:webp` rebuilds the WebP copies of the sea pictures and checks their pixels against the PNGs.
- `?debug` exposes the map as `window.__map` for measurement scripts; `?quality=high|low` forces a drawing tier.
- `npm run check:ui` (against `npm run dev`) passes (31 results from 24 checks).
