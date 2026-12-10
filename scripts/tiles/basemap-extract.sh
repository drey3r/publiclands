#!/bin/bash
# Cuts a California extract of the Protomaps basemap (OpenStreetMap data, ODbL) into one PMTiles file.
#
#   scripts/tiles/basemap-extract.sh [YYYYMMDD] [maxzoom]
#
# Needs the `pmtiles` CLI (https://github.com/protomaps/go-pmtiles/releases, or `brew install pmtiles`).
# The build date is a daily planet build at https://build.protomaps.com/<date>.pmtiles (the last week is kept; see
# https://maps.protomaps.com/builds). Only the tiles inside the box are downloaded (range requests).
#
# Output: data/tiles/basemap-ca.v<date>.z<maxzoom>.pmtiles, and a copy at public/data/basemap/ca.pmtiles so
# `npm run dev` / `npm run build` on this machine offers ?basemap=own. Neither is committed (data/tiles and
# public/data are ignored): the file is too large for the repo. To serve it from a deploy, upload it to the tile host
# and set NEXT_PUBLIC_BASEMAP_URL to its address.
#
# Size guide (Protomaps docs): the whole planet to zoom 15 is about 120 GB and each zoom roughly doubles a file.
# California to zoom 12 is a few hundred megabytes; the style overzooms past the extract's top zoom.
set -euo pipefail
cd "$(dirname "$0")/../.."
DATE="${1:-$(date -u -v-1d +%Y%m%d 2>/dev/null || date -u -d yesterday +%Y%m%d)}"
MAXZOOM="${2:-12}"
# California with its coastal waters and the map's pan range (lib/config CA_BOUNDS plus a margin).
BBOX="-125.6,31.8,-113.2,42.6"
# The CLI: on PATH, or the copy in tools/ (not committed; download it from the releases page above).
[ -x tools/pmtiles ] && PATH="$PWD/tools:$PATH"
command -v pmtiles >/dev/null || { echo "pmtiles CLI not found (see the header of this script)"; exit 1; }
mkdir -p data/tiles public/data/basemap
OUT="data/tiles/basemap-ca.v${DATE}.z${MAXZOOM}.pmtiles"
pmtiles extract "https://build.protomaps.com/${DATE}.pmtiles" "$OUT" --bbox="$BBOX" --maxzoom="$MAXZOOM" 2>&1 | tr '\r' '\n' | grep -v "fetching chunks" || true
[ -s "$OUT" ] || { echo "the extract was not written"; exit 1; }
pmtiles show "$OUT" | head -20
cp "$OUT" public/data/basemap/ca.pmtiles
# The build date the Layers panel shows (next.config.ts reads it), and the same beside the versioned file.
BYTES=$(wc -c < "$OUT" | tr -d ' ')
printf '{ "build": "%s-%s-%s", "maxzoom": %s, "bytes": %s, "source": "Protomaps daily build of OpenStreetMap data" }\n' "${DATE:0:4}" "${DATE:4:2}" "${DATE:6:2}" "$MAXZOOM" "$BYTES" | tee public/data/basemap/build.json > "data/tiles/basemap-ca.json"
echo "wrote $OUT ($(du -h "$OUT" | cut -f1)); open http://localhost:3100/?basemap=own after restarting the dev server"
