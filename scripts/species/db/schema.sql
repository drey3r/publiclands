-- California listed species database (SQLite).
-- Geometry lives in GeoJSON / PMTiles files; this database holds the list,
-- the statuses, where each fact came from, and which areas each taxon touches.

PRAGMA foreign_keys = ON;

-- Every dataset we pull from, and every time we pulled it.
CREATE TABLE IF NOT EXISTS source (
  id          TEXT PRIMARY KEY,          -- e.g. 'ecos', 'cdfw_animals'
  name        TEXT NOT NULL,
  publisher   TEXT NOT NULL,
  url         TEXT NOT NULL,
  license     TEXT,
  cadence     TEXT,                      -- how often the publisher updates it
  notes       TEXT
);

CREATE TABLE IF NOT EXISTS source_run (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id     TEXT NOT NULL REFERENCES source(id),
  fetched_at    TEXT NOT NULL,           -- ISO 8601 UTC
  version_label TEXT,                    -- e.g. 'October 2026'
  sha256        TEXT,                    -- of the raw file, to detect change
  row_count     INTEGER,
  ok            INTEGER NOT NULL DEFAULT 1,
  message       TEXT
);

-- One row per listed entity as biologists name it (species, subspecies,
-- variety). Population-level listings (DPS / ESU) hang off `listing`.
CREATE TABLE IF NOT EXISTS taxon (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  scientific_name       TEXT NOT NULL,
  name_key              TEXT NOT NULL UNIQUE,   -- normalised scientific name
  common_name           TEXT,
  kingdom               TEXT NOT NULL CHECK (kingdom IN ('animal','plant','unknown')),
  taxon_group           TEXT,            -- Invertebrates, Fishes, Amphibians, Reptiles, Birds, Mammals, Plants
  family                TEXT,
  state_fully_protected INTEGER NOT NULL DEFAULT 0,
  ecos_id               TEXT,            -- USFWS species page id
  inat_taxon_id         INTEGER,
  cnddb_element_code    TEXT,
  summary               TEXT,            -- short description for the card
  summary_source        TEXT,
  sensitive_location    INTEGER NOT NULL DEFAULT 1,  -- 1 = never show finer than the generalised layers
  slug                  TEXT,            -- the taxon's id in the app and its page address
  is_current            INTEGER NOT NULL DEFAULT 1   -- 0 = only delisted statuses remain: kept here, not shown
);

CREATE TABLE IF NOT EXISTS taxon_alias (
  taxon_id INTEGER NOT NULL REFERENCES taxon(id) ON DELETE CASCADE,
  name     TEXT NOT NULL,
  name_key TEXT NOT NULL,
  kind     TEXT NOT NULL,                -- 'synonym', 'listed_as', 'common'
  PRIMARY KEY (taxon_id, name_key, kind)
);

-- A status under one law. A taxon can have a state row, a federal row, and
-- several federal rows when populations are listed separately.
CREATE TABLE IF NOT EXISTS listing (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  taxon_id      INTEGER NOT NULL REFERENCES taxon(id) ON DELETE CASCADE,
  jurisdiction  TEXT NOT NULL CHECK (jurisdiction IN ('state','federal')),
  status_code   TEXT NOT NULL,           -- SE, ST, SC, SR, FE, FT, FPE, FPT, FC ...
  status_label  TEXT NOT NULL,
  is_listed     INTEGER NOT NULL,        -- 1 for endangered / threatened / rare
  list_date     TEXT,                    -- ISO date
  entity_desc   TEXT,                    -- 'Wherever found', DPS or ESU name
  notes         TEXT,
  source_id     TEXT NOT NULL REFERENCES source(id),
  source_run_id INTEGER REFERENCES source_run(id),
  UNIQUE (taxon_id, jurisdiction, status_code, entity_desc, source_id)
);

-- Spatial files produced by the pipeline.
CREATE TABLE IF NOT EXISTS spatial_layer (
  id            TEXT PRIMARY KEY,        -- 'chab_fws_final', 'chab_nmfs_poly', 'range_fws', 'ace_rare_hex'
  kind          TEXT NOT NULL,           -- 'critical_habitat', 'range', 'richness', 'quad'
  file          TEXT NOT NULL,           -- path under data/species/
  feature_count INTEGER,
  precision     TEXT NOT NULL,           -- 'regulatory boundary', 'generalised range', '2.5 sq mi hexagon', '7.5-minute quad'
  source_id     TEXT NOT NULL REFERENCES source(id),
  source_run_id INTEGER REFERENCES source_run(id)
);

-- Which taxa have features in which layer (drives filters and species pages).
CREATE TABLE IF NOT EXISTS taxon_layer (
  taxon_id      INTEGER NOT NULL REFERENCES taxon(id) ON DELETE CASCADE,
  layer_id      TEXT NOT NULL REFERENCES spatial_layer(id) ON DELETE CASCADE,
  feature_count INTEGER NOT NULL DEFAULT 0,
  bbox_west REAL, bbox_south REAL, bbox_east REAL, bbox_north REAL,
  PRIMARY KEY (taxon_id, layer_id)
);

-- Coarse presence: county, quad, watershed or hexagon.
CREATE TABLE IF NOT EXISTS taxon_area (
  taxon_id  INTEGER NOT NULL REFERENCES taxon(id) ON DELETE CASCADE,
  area_kind TEXT NOT NULL,               -- 'county', 'quad', 'huc12', 'hex'
  area_id   TEXT NOT NULL,
  area_name TEXT,
  source_id TEXT NOT NULL REFERENCES source(id),
  PRIMARY KEY (taxon_id, area_kind, area_id, source_id)
);

-- Photos and illustrations, with the licence that lets us show them.
CREATE TABLE IF NOT EXISTS media (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  taxon_id     INTEGER NOT NULL REFERENCES taxon(id) ON DELETE CASCADE,
  url          TEXT NOT NULL,
  thumb_url    TEXT,
  attribution  TEXT NOT NULL,
  license_code TEXT NOT NULL,
  source       TEXT NOT NULL,            -- 'inaturalist', 'wikimedia', 'usfws', 'cdfw'
  is_primary   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (taxon_id, url)
);

-- Cross-reference built in the app build: which sites (leases, or another list a build adds) sit in or
-- near which taxon's mapped area. This is the permitting value.
CREATE TABLE IF NOT EXISTS site_species (
  site_kind  TEXT NOT NULL,              -- 'lease', or another kind of site a build adds
  site_id    TEXT NOT NULL,              -- PRC number, or that list's id
  taxon_id   INTEGER NOT NULL REFERENCES taxon(id) ON DELETE CASCADE,
  layer_id   TEXT NOT NULL REFERENCES spatial_layer(id),
  relation   TEXT NOT NULL,              -- 'inside', 'within_1km', 'within_5km'
  distance_m REAL,
  PRIMARY KEY (site_kind, site_id, taxon_id, layer_id)
);

CREATE INDEX IF NOT EXISTS idx_listing_taxon ON listing(taxon_id);
CREATE INDEX IF NOT EXISTS idx_area_lookup ON taxon_area(area_kind, area_id);
CREATE INDEX IF NOT EXISTS idx_site_lookup ON site_species(site_kind, site_id);

-- One row per taxon with its headline statuses, for the list and the cards.
CREATE VIEW IF NOT EXISTS v_species AS
SELECT
  t.id, t.scientific_name, t.common_name, t.kingdom, t.taxon_group,
  t.state_fully_protected, t.ecos_id, t.inat_taxon_id, t.summary,
  (SELECT group_concat(DISTINCT l.status_code) FROM listing l
     WHERE l.taxon_id = t.id AND l.jurisdiction = 'state')   AS state_status,
  (SELECT group_concat(DISTINCT l.status_code) FROM listing l
     WHERE l.taxon_id = t.id AND l.jurisdiction = 'federal') AS federal_status,
  (SELECT max(l.is_listed) FROM listing l WHERE l.taxon_id = t.id) AS is_listed,
  (SELECT m.thumb_url FROM media m WHERE m.taxon_id = t.id
     ORDER BY m.is_primary DESC, m.id LIMIT 1)               AS photo,
  (SELECT count(*) FROM taxon_layer tl WHERE tl.taxon_id = t.id) AS mapped_layers
FROM taxon t;
