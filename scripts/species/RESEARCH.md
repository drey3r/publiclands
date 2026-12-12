# Research: listed species in California, and how to keep the list current

Researched 2026-12-08. Sources were read from a chat session that could open
web pages but could not download datasets, so nothing here has been bulk
loaded yet. The pipeline in this package does the loading on the laptop.

## 1. What "the list" is

There is no single list. A species can be protected under state law, federal
law, or both, and the two lists disagree at the edges.

| Law | Who decides | Covers |
|---|---|---|
| California Endangered Species Act (CESA) | Fish and Game Commission | Animals and plants: endangered, threatened, candidate |
| Native Plant Protection Act (NPPA) | Fish and Game Commission | Plants: endangered, rare |
| Fully Protected statutes | Legislature | 34 animals, separate from CESA |
| Federal Endangered Species Act | USFWS (land, freshwater) and NOAA Fisheries (marine, salmon, steelhead) | Animals and plants: endangered, threatened, proposed, candidate. Often listed by population (DPS or ESU), not whole species |

CDFW publishes the one document that reconciles all of this for California,
quarterly. That is the backbone. The October 2026 editions say:

**Animals: 180 listed taxa**

| Code | Meaning | Count |
|---|---|---|
| SE | State endangered | 57 |
| ST | State threatened | 43 |
| SC | State candidate | 15 |
| FE | Federally endangered | 90 |
| FT | Federally threatened | 52 |
| FPE / FPT | Federally proposed | 4 / 9 |
| FC | Federal candidate | 2 |
| SF | State fully protected | 34 |

State-listed only 38, federally listed only 80, both 62.
Groups in the document: invertebrates, fishes, amphibians, reptiles, birds,
mammals.

**Plants: 291 listed taxa**

| Code | Meaning | Count |
|---|---|---|
| SE1 | State endangered under CESA only | 41 |
| SE2 | State endangered under CESA and NPPA | 99 |
| ST | State threatened | 22 |
| SR | State rare (NPPA) | 64 |
| SC | State candidate | 3 |
| FE | Federally endangered | 131 |
| FT | Federally threatened | 51 |

State-only 109, federal-only 65, both 117.

So the headline number today is **471 listed taxa** (180 animals plus 291
plants), before counting candidates and proposed species.

Beyond the listed species, CDFW tracks a much larger "special status" set
(Special Animals List, Special Vascular Plants, Bryophytes and Lichens List,
CNPS rare plant ranks). Those matter in CEQA review but are not "endangered"
in the legal sense. This package scopes to listed, candidate and proposed
species first, with room in the schema to add special-status later.

## 2. The Tahoe yellow cress lesson

Tahoe yellow cress (Rorippa subumbellata) is state endangered (SE2, listed
1982-04-16) and has **no federal status**. It was a federal candidate from
2004 and was removed in 2015 after the conservation strategy worked.

That matters for the design: a map built only on federal data would not show
it at all. There is no federal critical habitat for it and it does not appear
as listed in the federal system. It reaches the map only through the state
list, plus a hand-made general area (the Lake Tahoe shoreline as a whole).
109 plants and 38 animals are state-only in the same way. The state list has
to be the backbone, and state-only species need a curated "general area"
route onto the map.

## 3. Sources

Addresses and the exact layers are in `pipeline/sources.json`.

### Lists

| Source | Gives | Access | Updates | Confirmed |
|---|---|---|---|---|
| CDFW listed animals (PDF) | Reconciled state and federal status, dates, notes | Free PDF at a stable document address | Quarterly | Yes, October 2026 edition read |
| CDFW listed plants (PDF) | Same for plants, with CESA and NPPA split | Free PDF at a stable document address | Quarterly | Yes, October 2026 edition read |
| USFWS ECOS species API | Federal status per listed entity (DPS or ESU), listing date, species page id | Free JSON, filter by state | Continuous | Yes. California filter returned 1,984 rows including non-listed statuses |

The CDFW lists come only as PDF. The pipeline converts them to text and
checks its own result against the totals printed above; if the numbers do not
match, it stops instead of loading a wrong list.

### Where they are

| Source | Gives | Precision | Access | Confirmed |
|---|---|---|---|---|
| USFWS Critical Habitat | Final and proposed critical habitat polygons | Regulatory boundary | Free feature service | Yes (layers 0 and 2) |
| NOAA Fisheries Critical Habitat | Salmon, steelhead, green sturgeon, black abalone, whales, turtles; lines and polygons | Regulatory boundary, with caveats | Free map service | Yes (layers 226 and 2) |
| USFWS current range | "Believed to or known to occur" areas per species | Broad | Free map service | Service exists; fields not yet read |
| CDFW ACE rare species richness (ds2709) | Count of rare terrestrial species per 2.5 square mile hexagon | Generalised | Free download and service | Dataset exists; service address to resolve |
| CDFW ACE aquatic rare species (ds2748) | Same by HUC12 watershed | Generalised | Free | Named in CDFW's ACE page; not opened |
| ECOS county lists | Counties each federal species occurs in | County | Free | Not tested |

Critical habitat is the strongest layer for permitting: it is the area where
federal agencies must consult before acting. It exists only for some
federally listed species, and never for state-only species.

The NOAA service has known gaps: no spatial data for Southern Oregon/Northern
California Coast coho, and some exclusions are not clipped out. The legal
boundary is always the Federal Register rule, and the map must say so.

### Sources to treat carefully

| Source | Why |
|---|---|
| CNDDB occurrences (CDFW) | The best location data in the state, but subscription and licence only. Its guidelines say public maps may not show occurrence polygons at scales more detailed than 1:350,000. Do not ingest without a subscription and a read of the licence. |
| CNDDB QuickView | Free quad and county species lists, but a web tool with no documented API found. Check for a service and terms before automating. |
| CNPS Rare Plant Inventory | Open to browse, with quad-level locations, but its user agreement limits content to personal use without written permission. Link to it; ask CNPS before ingesting. |
| iNaturalist | Good for photos (with licence and credit) and short summaries. Observation coordinates for threatened taxa are deliberately blurred to a cell of about 0.2 degrees. Use for pictures, not for locations. |

### Photos and descriptions

iNaturalist's taxon record carries a default photo with a licence code and
attribution, and a short Wikipedia summary. The pipeline keeps only Creative
Commons or public domain photos and stores the credit line with each one.
CDFW also has 210 line drawings of listed plants by Mary Ann Showers, and
species profile pages, which are worth linking from plant cards.

## 4. Location sensitivity

Publishing where endangered species are can get them collected, poached or
trampled. Every source above already generalises for that reason. The map
should follow the same rule and never be the most precise public source.

Rules for the build:

1. Show regulatory boundaries (critical habitat) as published.
2. Show ranges, hexagons, watersheds, quads and counties as published.
3. Never show occurrence points, and never derive finer locations by
   combining layers.
4. Label every layer with its precision ("regulatory boundary",
   "generalised range", "2.5 square mile hexagon").
5. For state-only species with no public spatial data, show a hand-made
   general area sourced to a published document, not a site.
6. Keep CDFW's own suppressions: where ACE hides a species name, the map
   hides it too.

## 5. Keeping it current

| Source | How change is detected | How often to check |
|---|---|---|
| CDFW PDFs | File hash and the edition line ("October 2026") | Weekly; expect a change each quarter |
| ECOS | Hash of the sorted rows | Weekly |
| Critical habitat services | Feature count and hash per layer | Monthly |
| ACE | Hash | Quarterly |
| Photos | Only for taxa with none | With each list change |

Every fetch is recorded in `source_run` with time, hash, edition and row
count. The app reads `meta.json` and shows "CDFW list: October 2026 edition,
checked 2026-12-08" next to the layer, so the map is honest about its age.
A scheduled job re-runs the pipeline and opens a change for review when a
hash moves; it never publishes a new list unreviewed.

## 6. What was not done

- No data was downloaded. All counts above come from reading the two CDFW
  PDFs and one test call to the federal API.
- The federal API returned only five columns by default. Taxonomic group,
  family and county columns exist in the Data Explorer but their names were
  not confirmed; the build should read them from the explorer.
- The USFWS range service, the linear critical habitat service and the ACE
  service were found but their fields were not read.
- Nevada, Oregon and Arizona were not looked at. The schema does not assume
  California, so going nationwide means adding state lists, not rebuilding.
