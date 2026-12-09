# Earth mode: a photoreal 3D view of one site (written spike)

Written 2026-12-09. No prototype was built: the brief allows one only if a `GOOGLE_MAPS_API_KEY` is already in the
environment, and none is. Prices and terms below were read from Google's pages on 2026-12-08 through a fetch tool
that summarises pages; the pages showed no "last updated" date. **Check every number against the live pricing page
before committing to anything.**

## What it would be

A separate, optional view for a single site ("See this place in 3D"), opened from a lease page or a land unit's
card. It shows Google's Photorealistic 3D Tiles (textured meshes from aerial imagery) around the site, with the
site's own marker and footprint drawn on top, and a way back to the map. It is not a basemap for the main map, and
nothing in the main map would depend on it.

## How it would work

- **Source.** Google Map Tiles API, Photorealistic 3D Tiles: a 3D Tiles tileset whose root is
  `https://tile.googleapis.com/v1/3dtiles/root.json?key=…`. A root request starts a session good for at least three
  hours of tile requests; the renderer then fetches tiles as the camera moves.
- **Renderer, option A: deck.gl.** `Tile3DLayer` (from `@deck.gl/geo-layers`, with `@loaders.gl/3d-tiles`), whose
  own documentation has a "3D Tiles from Google Maps" example that sends the key in an `X-GOOG-API-KEY` header. It
  can draw inside the MapLibre canvas through `MapboxOverlay` in interleaved mode (shared WebGL2 context), which
  would let our lease marks and footprints sit in the same scene. Whether interleaved mode handles depth correctly
  between MapLibre's terrain and Google's meshes is **not confirmed**; the first hour of a prototype should test it.
  The simpler, safer shape is a deck.gl canvas of its own on a `/site/[id]/earth` page, with our GeoJSON drawn by
  deck.gl layers. This is the option that fits the stack (deck.gl is already the plan for heavy data layers).
- **Renderer, option B: CesiumJS.** The client Google documents (CesiumJS 1.91 or later). Best fidelity for 3D
  Tiles and handles attribution itself, but it is a second engine: about 4.7 MB minified, 1.3 MB gzipped
  (cesium 1.148.1), with its own camera, picking and styling. Worth it only if deck.gl's rendering proves poor.
- **Loading.** Everything (deck.gl, the loaders, the key) loads only when the visitor opens the view. The main map's
  speed budgets are untouched because the main map never imports it.
- **The key.** A browser key restricted by HTTP referrer to the site's addresses and to the Map Tiles API, with a
  daily quota cap set in the Google Cloud console so a traffic spike cannot run up a bill. Sessions could instead be
  started by a small server route so the key never reaches the browser; the tile requests still go to Google.
- **Layout.** Camera framed from the site's existing fly-in camera (`data/cameras.json`, else the automatic one).
  The site's marker, its footprint where there is one, and a label. Google's logo and the data attributions on
  screen at all times (required).

## What it would cost

Google's price list (retrieved 2026-12-08, SKU "Map Tiles API: Photorealistic 3D Tiles"), billed per root tileset
request, which is roughly one per viewing session:

| Root requests a month | Price per 1,000 |
|---|---|
| first 1,000 | free |
| to 100,000 | $6.00 |
| 100,001 to 500,000 | $5.10 |
| 500,001 to 1,000,000 | $4.20 |
| 1,000,001 to 5,000,000 | $3.30 |
| over 5,000,000 | $2.40 |

Tile requests inside a session are not billed but are rate-limited, and the documentation mentions a daily limit of
10,000 root requests. So: up to 1,000 Earth-mode sessions a month cost nothing; 10,000 sessions cost about $54; 100,000
about $594. A quota cap makes the worst case a known number. The cost follows how many people open the view, not how
many visit the map.

## What the terms forbid or require

From the Map Tiles API policies page (retrieved 2026-12-08):

- **No caching or storing.** "You must not pre-fetch, index, store, or cache any Content" beyond what the response's
  cache headers allow. So no baking tiles into our own files, and no service-worker cache.
- **No offline use.**
- **No extraction.** No exporting, scraping, tracing or digitising; no image analysis, object detection or
  "geodata extraction"; no building 3D or terrain models from it. For this project that rules out using the view to
  *find or measure* infrastructure. It is for looking, never a source of evidence. Our own overlays are allowed as
  long as they are not derived from Google's content.
- **Attribution.** The Google Maps logo (unmodified, 16 to 19 dp high, not covered by anything) and the data
  attributions from the responses' `copyright` field, shown in full. In a scene that mixes sources it must be clear
  which part is Google's.
- **Other.** Customers billed in the European Economic Area have different terms (not read for this spike). Whether
  the terms restrict showing the tiles in a non-Google renderer beside non-Google map data was not confirmed either
  way: Google's own documentation names CesiumJS and "a 3D Tiles renderer of your choice", and deck.gl documents it.

## What it conflicts with

- The project's rule that every dataset has a local, versioned copy: this one cannot have one.
- "No paid services without Evan's say": this is one, though free under 1,000 sessions a month.
- The Open-Meteo feeds are licensed for non-commercial use; adding a Google billing account does not change that, but
  it is the first part of the map with a contract behind it.

## Recommendation

**Do not build it into the map. If it is wanted, build it as an opt-in page per site, with deck.gl, behind a quota
cap, after one short prototype.** In order:

1. Decide whether a photoreal view earns its place. The map's subject is permits and public land; its own 3D terrain
   with the record's marks on it already answers "where is this". Photoreal imagery mostly adds "what does the shore
   look like", which a link to Google Maps or Earth gives for free with no terms to carry.
2. If yes: create the key (referrer-restricted, quota-capped at, say, 200 root requests a day), then a prototype
   behind `?earth=1` on a preview deployment only: one lease (Emerald Bay, PRC 944), deck.gl `Tile3DLayer` on its own
   canvas, logo and attribution in place. Half a day. The questions it must answer: does it look good at the scale of
   a pier or a cable landing, how heavy is the first load on a phone, and does attribution render correctly.
3. Ship only with the evidence rule written into the page: "Imagery: Google. For orientation only; nothing on this
   map is measured or identified from it."

The cheaper alternative worth weighing first: free statewide aerial photos (USDA NAIP, public domain) as an optional
basemap layer in the registry. It is flat, but it can be cached, cut to tiles we own, and used as evidence.
