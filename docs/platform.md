# The map as a platform

2026-12-09. What changed underneath the map, for people working on it. A visitor should notice only that search
finds more and that links carry the view.

## Layers are folders

`layers/<id>/manifest.json` (+ an optional `index.ts`) is a layer. The map component, the Layers panel on desktop and
phone, the legend, the address, taps, "what is here" and the search index all read the folders; nothing else lists
the layers. [adding-a-layer.md](adding-a-layer.md) is the ten-minute path from a GeoJSON file to a live layer.

- `scripts/build-registry.mjs` (run by `predev`, `prebuild`, `typecheck`) generates the list for the current build. A
  manifest lists the builds it belongs to; a build it leaves out never bundles the layer.
- `layers/host.ts` adds a layer when it is first switched on (its code is a separate chunk when `lazy`), keeps it in
  step with the page, and routes taps through the layers by priority.
- Drawing order is by band (`sea`, `land`, `lines`, `labels`, `names`, `under-marks`, `marks`, `above-marks`, `ring`,
  `top`) and a rank inside the band, never by naming a neighbouring layer.

## The data catalog

`data/catalog.json`: every dataset with its publisher, address, licence, edition, last-checked date, file hash and
rebuild command. `npm run catalog` verifies the hashes (part of every build). The Layers panel shows edition and
last-checked date in each row's tooltip and under Sources → "Editions and last checked".

## Search, "what is here", links

- The search box loads an index on first focus (`public/data/search.json`, built by `scripts/build-search.mjs`):
  every public-land unit in the state, operators, the map's own place and county names, and anything a layer marks
  `searchable`. Queries are answered in the browser.
- A tap lists everything under it from every layer that is on.
- The address carries the view (`?view=lat,lng,zoom,bearing,pitch`), the layers (`?layers=`, `?ref=`), the filters
  and the selection (`?prc=`, `?place=`, `?og=`), and `?3d=1`.

## Own tiles, prepared

See [../scripts/tiles/README.md](../scripts/tiles/README.md): versioned PMTiles for each vector dataset, a California
basemap extract with `?basemap=own` to compare, self-hosted label fonts, and one setting each for the tile host and
the elevation tiles. The default basemap and tile hosting are unchanged.

## 3D

3D terrain reads the same elevation source as the hillshade and draws the relief stronger while it is on. The map
stays flat and California-first at every zoom (no globe).

## Guardrails

- `npm run check:ui`: 35 functionality checks on the dev server, including one that loads every registered layer
  and fails on a console error.
- `npm run check:perf`: the speed budgets in `tests/budgets.json`, on a production build.
- `npm run check:shots`: screenshots of a base build against a head build.
- `.github/workflows/checks.yml` runs, on every change: typecheck, the data catalog's hash check, a production build,
  the count budgets (DOM elements, style layers, elevation sources, console errors), the registry test, and on pull
  requests the screenshots against the base branch.

GitHub's runners draw WebGL in software (the map takes about 24 s to settle there), so the timing budgets and the
full functionality suite are run on a developer machine before a change ships; CI enforces what does not depend on
the machine.

## Still by hand

The ocean and cloud effects are registered and staged through `layers/ocean` and `layers/clouds`, but their shaders
(`lib/ambience.ts`, `ocean.ts`, `waterfx.ts`, `seafloor.ts`) still find their place by a few basemap layer ids. The
left-hand lists (Leases, Public lands, Oil & gas) are feature code for those three layers.
