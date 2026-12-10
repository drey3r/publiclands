#!/bin/bash
# Re-cuts the California basemap extract from the newest Protomaps daily build. Run once a month: by hand, by the
# scheduled job in .github/workflows/basemap.yml, or from a Mac's own scheduler (crontab line below).
#
#   scripts/tiles/basemap-recut.sh [maxzoom]
#
#   0 6 1 * * cd /path/to/map && scripts/tiles/basemap-recut.sh >> data/tiles/recut.log 2>&1     (06:00 on the 1st)
#
# Protomaps keeps about a week of daily builds, so it walks back from yesterday to the newest one that exists. It then
# runs the extract (scripts/tiles/basemap-extract.sh), which writes the build date the Layers panel shows. If
# TILES_UPLOAD is set to a command, that command is run with the new file's path (e.g. an `rclone copyto` or
# `wrangler r2 object put` line for the tile host); nothing is uploaded otherwise.
set -euo pipefail
cd "$(dirname "$0")/../.."
MAXZOOM="${1:-12}"
day() { date -u -v-"$1"d +%Y%m%d 2>/dev/null || date -u -d "$1 days ago" +%Y%m%d; }
DATE=""
for back in 1 2 3 4 5 6 7; do
  d=$(day "$back")
  if curl -sfI -o /dev/null "https://build.protomaps.com/${d}.pmtiles"; then DATE="$d"; break; fi
done
[ -n "$DATE" ] || { echo "no Protomaps daily build found for the last week"; exit 1; }
echo "re-cutting from the build of ${DATE} to zoom ${MAXZOOM}"
bash scripts/tiles/basemap-extract.sh "$DATE" "$MAXZOOM"
OUT="data/tiles/basemap-ca.v${DATE}.z${MAXZOOM}.pmtiles"
if [ -n "${TILES_UPLOAD:-}" ]; then echo "uploading with TILES_UPLOAD"; $TILES_UPLOAD "$OUT"; else echo "TILES_UPLOAD is not set: the file stays here ($OUT)"; fi
