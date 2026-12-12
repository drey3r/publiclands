-- Additions for the living-map build. One `taxon` row is one listed entity as CDFW's list gives it (a species, a
-- subspecies, or a separately listed population), so that each can carry its own area.
-- (SQLite has no ADD COLUMN IF NOT EXISTS: these tables hold what would otherwise be new columns.)
CREATE TABLE IF NOT EXISTS taxon_map (
  taxon_id   INTEGER PRIMARY KEY REFERENCES taxon(id) ON DELETE CASCADE,
  creature   TEXT,            -- the drawing that stands for it on the map (creature-map.json)
  medium     TEXT CHECK (medium IN ('land','air','freshwater','sea')),
  best_rung  INTEGER,         -- the rung of the area the map shows
  best_label TEXT
);

-- Every area found for a taxon, by rung of the ladder in specs/2-species-data.md. The map shows the lowest rung.
CREATE TABLE IF NOT EXISTS taxon_area_geom (
  taxon_id      INTEGER NOT NULL REFERENCES taxon(id) ON DELETE CASCADE,
  rung          INTEGER NOT NULL,        -- 1 listed population boundary .. 7 general area
  label         TEXT NOT NULL,           -- shown to the reader
  source_id     TEXT NOT NULL REFERENCES source(id),
  source_name   TEXT,                    -- the dataset, in the publisher's words
  source_url    TEXT,
  source_date   TEXT,
  file          TEXT NOT NULL,           -- under data/species/
  feature_count INTEGER,
  bbox_west REAL, bbox_south REAL, bbox_east REAL, bbox_north REAL,
  area_km2      REAL,
  PRIMARY KEY (taxon_id, rung, source_id)
);
