#!/bin/sh
# Offline smoke test: runs the pipeline against small fixture files.
set -e
cd "$(dirname "$0")"
T=$(mktemp -d)
P="python3 ../pipeline/species_pipeline.py --db $T/s.sqlite --data $T/data --offline fixtures"
$P cdfw
$P ecos
$P arcgis chab_fws
$P export
$P status
python3 - "$T" <<'PY'
import json, sqlite3, sys
t = sys.argv[1]
db = sqlite3.connect(t + "/s.sqlite")
one = lambda q: db.execute(q).fetchone()[0]
assert one("select count(*) from taxon where kingdom='animal'") == 10
assert one("select count(*) from taxon where kingdom='plant'") == 11
assert one("select state_status from v_species where scientific_name='Rorippa subumbellata'") == "SE2"
assert one("select federal_status from v_species where scientific_name='Rorippa subumbellata'") is None
assert one("select count(*) from listing l join taxon t on t.id=l.taxon_id where t.name_key='oncorhynchus mykiss'") == 2
assert one("select ecos_id from taxon where name_key='branchinecta lynchi'") == "498"
assert one("select count(*) from taxon where name_key like 'malacothamnus%'") == 0
assert one("select feature_count from taxon_layer where layer_id='chab_fws_final'") == 2
gj = json.load(open(t + "/data/species/chab_fws_final.geojson"))
assert len(gj["features"]) == 3 and len(gj["features"][0]["geometry"]["coordinates"][0]) == 2
assert json.load(open(t + "/data/species/chab_fws_final_unmatched.json")) == {"Gila elegans": 1}
sp = json.load(open(t + "/data/species/species.json"))
assert len(sp) == 22 and any(s["layers"] for s in sp)
print("ALL CHECKS PASSED")
PY
