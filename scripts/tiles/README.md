# Tiles

Everything here prepares the map to serve its own tiles. Nothing here changes what the live map reads.

| Script | What it makes | Needs |
|---|---|---|
| `npm run tiles [-- <catalog key>]` | `data/tiles/<key>.v<edition>.pmtiles` for each vector dataset in `tilesets.json`, and `data/tiles/index.json` (bytes, sha256, feature count read) | tippecanoe |
| `npm run tiles:units` | `data/layers/access-units.json`: one row per public-land unit, read back from the CPAD tiles, for the search index | tippecanoe-decode |
| `scripts/tiles/basemap-extract.sh [YYYYMMDD] [maxzoom]` | `data/tiles/basemap-ca.v<date>.z<n>.pmtiles`, a California extract of the Protomaps basemap, and a local copy that turns on `?basemap=own` | `pmtiles` CLI |
| `npm run fetch:layers` (older) | `data/layers/access.pmtiles` (CPAD) from the live service | tippecanoe |

File names carry the dataset's edition from `data/catalog.json` (the publisher's release or last-edit date; the
last-checked date when the publisher gives none). A new edition is a new file name, so tile files can be cached forever.

## Settings

| Variable | Default | Effect |
|---|---|---|
| `NEXT_PUBLIC_TILES_URL` | unset: this deploy's `/data` | Where `{TILES}` in a layer manifest points. Set it to an object-storage or CDN address to move tile files off the app deploy. |
| `NEXT_PUBLIC_BASEMAP_URL` | unset, or `/data/basemap/ca.pmtiles` when that file exists at build | Where the own basemap is. Without it `?basemap=own` does nothing. |
| `NEXT_PUBLIC_ELEVATION_URL` | the AWS open-data Terrarium tiles | The one elevation tileset (hillshade, 3D, fly-in camera). |

## Switching a layer to its tiles

In the layer's manifest, change the source from GeoJSON to
`{ "type": "vector", "url": "pmtiles://{TILES}/tiles/<file>" }`, add `"source-layer"` to its style layers, and copy
the file to where `{TILES}/tiles/` is served. Compare screenshots before and after (`npm run check:shots`).

Lease sites are a special case: the map clusters them in the browser so cluster counts follow the filters. Baked
tiles cannot do that, so leases stay GeoJSON (measured in the speed build: parsing costs about 20 ms on a slowed phone).
