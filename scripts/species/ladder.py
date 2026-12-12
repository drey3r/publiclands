"""The ladder: one best area per listed taxon, and every rung found (specs: an area for every animal).

    1 Listed population boundary   NOAA salmon ESU and steelhead DPS boundaries
    2 Agency range                 USFWS current range for the listed entity
    3 Species range (CDFW)         CWHR range (amphibians, reptiles, birds, mammals); wider than a listed subspecies or population
    4 Critical habitat only        final critical habitat, merged
    6 County-level area            counties of the federal county list, merged
    7 General area                 drawn by hand, cited to a published document (curated-areas.json)

Rung 5 (published models) is not built. Polygons only: nothing here reads a point.
"""
import collections, gzip, json, os, re, sqlite3
from shapely.geometry import shape, mapping, Polygon, MultiPolygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid
import shapely

from build_species import DATA, RAW, ROOT, HERE, CFG, BBOX, TODAY, db, jload, jsave, name_key, species_key, slugify, LISTED

LABEL = {1: "Listed population boundary", 2: "Agency range", 3: "Species range (CDFW)", 4: "Critical habitat only", 5: "Published model", 6: "County-level area", 7: "General area",
         # USFWS also holds ranges for taxa it does not list (former candidates, species under review). Rung 2 is the
         # range "for the listed entity"; for a taxon with no federal status that range comes last, after every other rung.
         8: "Agency range (USFWS, for a taxon it does not list)"}
STOP = set("the and of in a an dps esu distinct population segment evolutionarily significant unit u s usa ca county wherever found".split())


def base_key(sci):
    return name_key(re.sub(r"\s+pop\.\s*\d+", "", sci))


def toks(s):
    return {w for w in re.findall(r"[a-z]+(?:-[a-z]+)*", (s or "").lower().replace("/", " ")) if w not in STOP and len(w) > 2}


class Matcher:
    """A scientific name (and a hint: a population's name) to the entities of the CDFW list it means."""
    def __init__(self, ents):
        self.ents = ents
        self.by_base, self.by_species = collections.defaultdict(list), collections.defaultdict(list)
        for e in ents:
            keys = {base_key(e["sci"])} | {name_key(a) for a in e.get("aliases", [])}
            for k in keys:
                self.by_base[k].append(e)
            for k in {species_key(e["sci"])} | {species_key(a) for a in e.get("aliases", [])}:
                self.by_species[k].append(e)
        self.log = []

    def match(self, sci, hint="", source="", need_hint=False):
        k = name_key(sci)
        cands, how = self.by_base.get(k, []), "name"
        if not cands:
            # the species, when the list holds it only as populations or the source names only the species
            sp = [e for e in self.by_species.get(species_key(sci), [])]
            def compatible(e):
                b = k.split()
                for nm in [e["sci"]] + e.get("aliases", []):
                    a = base_key(nm).split()
                    if a[:2] == b[:2] and (len(a) < 3 or len(b) < 3 or a[2] == b[2]):
                        return True
                return False
            cands, how = [e for e in sp if compatible(e)], "species"
        if not cands:
            self.log.append({"source": source, "name": sci, "hint": hint, "result": None, "why": "no taxon on the list has this name"})
            return []
        if len(cands) == 1 and not (how == "species" and need_hint):
            self.log.append({"source": source, "name": sci, "hint": hint, "result": [cands[0]["id"]], "why": how})
            return cands
        common = set.intersection(*[toks(e["common"]) for e in cands]) if len(cands) > 1 else set()
        h = toks(hint) - common
        scored = []
        for e in cands:
            t = toks(e["common"]) - common
            o = len(t & h)
            scored.append((o / max(1, len(t)), o, e))
        best = max(s[:2] for s in scored)
        if best[1] == 0:
            # nothing tells the populations apart: the whole species' area serves the rows listed for the species as a whole
            whole = [e for e in cands if not re.search(r"pop\.|DPS|ESU", e["sci"] + e["common"])]
            self.log.append({"source": source, "name": sci, "hint": hint, "result": [e["id"] for e in whole], "why": f"{how}; no population named, given to the row for the species as a whole" if whole else f"{how}; {len(cands)} populations on the list and nothing to tell them apart: not used"})
            return whole
        out = [s[2] for s in scored if s[:2] == best]
        self.log.append({"source": source, "name": sci, "hint": hint, "result": [e["id"] for e in out], "why": f"{how}; population by name" + ("; several rows share it" if len(out) > 1 else "")})
        return out


# ---------------------------------------------------------------- geometry
def esri_poly(g):
    """Esri rings to a valid shapely geometry (even-odd over the rings, which is what Esri's orientation rule amounts to)."""
    rings = [r for r in (g or {}).get("rings", []) if len(r) >= 4]
    if not rings:
        return None
    polys = []
    for r in rings:
        try:
            p = Polygon([(x, y) for x, y, *_ in r])
            if not p.is_valid:
                p = make_valid(p)
            if not p.is_empty:
                polys.append((p, shapely.geometry.polygon.LinearRing([(x, y) for x, y, *_ in r]).is_ccw))
        except Exception:
            continue
    shells = [p for p, ccw in polys if not ccw] or [p for p, _ in polys]
    holes = [p for p, ccw in polys if ccw] if any(not ccw for _, ccw in polys) else []
    out = unary_union(shells)
    if holes:
        out = out.difference(unary_union(holes))
    return only_polys(out)


def only_polys(g):
    if g is None or g.is_empty:
        return None
    if g.geom_type in ("Polygon", "MultiPolygon"):
        return g
    if g.geom_type == "GeometryCollection":
        ps = [x for x in g.geoms if x.geom_type in ("Polygon", "MultiPolygon")]
        return unary_union(ps) if ps else None
    return None


def raw_features(key):
    d = os.path.join(RAW, key)
    feats, pg = [], 0
    while True:
        p = os.path.join(d, f"p{pg}.json")
        if os.path.exists(p):
            feats += json.load(open(p)).get("features", [])
        elif os.path.exists(p + ".gz"):
            feats += json.load(gzip.open(p + ".gz", "rt")).get("features", [])
        else:
            break
        pg += 1
    return feats


def tidy(g, tol=0.0015):
    g = only_polys(g)
    if g is None:
        return None
    g = only_polys(make_valid(g.simplify(tol, preserve_topology=True)))
    if g is None:
        return None
    # drop slivers (under about a quarter square kilometre) unless that is all there is
    if g.geom_type == "MultiPolygon":
        keep = [p for p in g.geoms if p.area > 2.5e-5]
        if keep:
            g = unary_union(keep)
    return only_polys(g)


# The shapes a tap is answered from: far coarser than what is drawn (a range is a general area; the answer near its
# edge is "at the edge"). Tolerance in degrees. The layer's edge band is a little wider than the coarsest tolerance
# (animals 0.02 degrees, about 2.2 km, band 2.7 km), so a place the simplified line may have moved across is always
# "at the edge", never a wrong yes or no; not the four times of an agency boundary, which would put a salmon run "at
# the edge" nine kilometres outside its watershed.
CTX_TOL = {"animals": 0.02, "plants": 0.006, "habitat": 0.003}


def context_shape(g, tol):
    s = only_polys(make_valid(g.buffer(0).simplify(tol, preserve_topology=True)))
    if s is None:
        return None
    if s.geom_type == "MultiPolygon":
        big = [p for p in s.geoms if p.area > (tol * 2) ** 2]
        s = unary_union(big) if big else max(s.geoms, key=lambda p: p.area)
    # holes smaller than the tolerance say nothing at this scale
    def fill(p):
        return Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > (tol * 3) ** 2])
    s = fill(s) if s.geom_type == "Polygon" else MultiPolygon([fill(p) for p in s.geoms])
    return only_polys(make_valid(s))


def wash(geoms, cell=0.02):
    """How many areas cover each place, as nested shapes: "at least t areas here" for a few values of t.

    Drawn with one light tint each, they add up to a wash that is deeper where more areas overlap. (Two hundred
    overlapping fills, each almost transparent, do not add up on screen: the steps are smaller than a colour value.)
    """
    import numpy as np
    x0, y0, x1, y1 = -130.0, 32.0, -114.0, 42.1
    nx, ny = int(round((x1 - x0) / cell)), int(round((y1 - y0) / cell))
    xs = x0 + (np.arange(nx) + 0.5) * cell
    ys = y0 + (np.arange(ny) + 0.5) * cell
    count = np.zeros((ny, nx), dtype=np.int16)
    for g in geoms:
        b = g.bounds
        i0, i1 = max(0, int((b[0] - x0) / cell)), min(nx, int((b[2] - x0) / cell) + 1)
        j0, j1 = max(0, int((b[1] - y0) / cell)), min(ny, int((b[3] - y0) / cell) + 1)
        if i1 <= i0 or j1 <= j0:
            continue
        gx, gy = np.meshgrid(xs[i0:i1], ys[j0:j1])
        count[j0:j1, i0:i1] += shapely.contains_xy(g, gx, gy)
    top = int(count.max())
    if top == 0:
        return [], 0
    # thresholds: 1, then even steps to the most that overlap anywhere (seven shapes at most)
    steps = sorted({1} | {max(2, round(top * k / 7)) for k in range(1, 7)})
    feats = []
    for t in steps:
        rects = []
        for j in range(ny):
            row = count[j] >= t
            if not row.any():
                continue
            d = np.diff(np.concatenate(([0], row.view(np.int8), [0])))
            for a, b2 in zip(np.where(d == 1)[0], np.where(d == -1)[0]):
                rects.append(box(x0 + a * cell, y0 + j * cell, x0 + b2 * cell, y0 + (j + 1) * cell))
        if not rects:
            continue
        u = unary_union(rects)
        # round the stair-steps off: out and in by half a cell, then a light simplify
        u = only_polys(u.buffer(cell * 0.7, join_style=1).buffer(-cell * 0.7, join_style=1).simplify(cell * 0.2))
        if u is not None:
            feats.append({"type": "Feature", "properties": {"t": t}, "geometry": rounded(u, 3)})
    return feats, top


def km2(g):
    import math
    lat = g.centroid.y
    return g.area * 111.32 * 111.32 * math.cos(math.radians(lat))


def rounded(g, nd=4):
    return json.loads(json.dumps(mapping(g)), parse_float=lambda x: round(float(x), nd))


def frame():
    """California and its coastal waters (the map's own frame), and the box the sea species are kept to."""
    f = json.load(open(os.path.join(ROOT, "data/ref/ca-frame.json")))
    land = make_valid(Polygon(f["area"])).buffer(0.02)
    cur = json.load(open(os.path.join(HERE, "curated-areas.json")))
    # the sea off California (the hand-drawn general shape) with the land frame: nothing of Nevada, Oregon or Mexico
    sea = make_valid(shape(cur["shapes"]["ocean"]["geometry"])).union(land)
    return land, sea


# ---------------------------------------------------------------- creatures
def creature_for(e, rules):
    text = (e["common"] + " " + e["sci"]).lower()
    for r in rules["rules"]:
        if r.get("group") and r["group"] != e["group"]:
            continue
        if r.get("words") and not any(re.search(r"\b" + w + r"\b", text) for w in r["words"]):
            continue
        return r["creature"], r["medium"]
    return None, None


# ---------------------------------------------------------------- the ladder
def cmd_ladder(args):
    c = db()
    ents_all = jload("build/entities.json")
    ents = [e for e in ents_all if e["current"]]
    byid = {e["id"]: e for e in ents}
    M = Matcher(ents)
    ecos = jload("build/ecos.json")
    ranges = jload("build/ranges.json", {"fws": {}, "cwhr": {}})
    fetched = jload("build/fetch.json", {})
    land, sea = frame()
    rules = json.load(open(os.path.join(HERE, "creature-map.json")))
    for e in ents:
        if e["kingdom"] == "animal":
            e["creature"], e["medium"] = creature_for(e, rules)
            if not e["creature"]:
                raise SystemExit(f"no creature rule fits {e['id']} ({e['group']}): add one to creature-map.json")
    areas = collections.defaultdict(dict)  # id -> rung -> {geom, ...}

    def put(e, rung, geom, source, name, url, date, note=None, features=None):
        clip = sea if e.get("medium") == "sea" else land
        g = only_polys(geom.intersection(clip)) if geom is not None else None
        g = tidy(g) if g is not None else None
        if g is None or g.is_empty:
            return False
        cur = areas[e["id"]].get(rung)
        if cur:
            g = tidy(unary_union([cur["geom"], g]))
            features = (features or 0) + (cur.get("features") or 0)
        areas[e["id"]][rung] = {"geom": g, "source": source, "name": name, "url": url, "date": date, "note": note, "features": features}
        return True

    # ---- ECOS: species page ids and counties
    LISTY = {"FE": "Endangered", "FT": "Threatened", "FPE": "Proposed Endangered", "FPT": "Proposed Threatened", "FC": "Candidate"}
    by_name = collections.defaultdict(list)
    for r in ecos:
        if r["sn"]:
            by_name[name_key(r["sn"])].append(r)
    ecos_log = []
    for e in ents:
        keys = [base_key(e["sci"])] + [name_key(a) for a in e.get("aliases", [])]
        cands = []
        for k in keys:
            cands = cands or [r for r in by_name.get(k, []) if "Experimental" not in (r["status"] or "")]
        if not cands and re.search(r"pop\.", e["sci"]):  # a population CDFW names under a subspecies: ECOS files it under the species
            cands = [r for r in by_name.get(species_key(e["sci"]), []) if "Experimental" not in (r["status"] or "")]
        if not cands:
            if e["federal"] in LISTY:
                ecos_log.append({"id": e["id"], "sci": e["sci"], "why": "no ECOS row has this name (often a NOAA Fisheries species, or a newer name)"})
            continue
        want = LISTY.get(e["federal"])
        same = [r for r in cands if r["status"] == want] if want else []
        pool = same or cands
        if len(pool) > 1:
            h = toks(e["common"])
            sc = [(len(toks(r["desc"]) & h), r) for r in pool]
            top = max(s[0] for s in sc)
            if top > 0:
                pool = [r for s, r in sc if s == top]
            elif e["federal"] in LISTY and re.search(r"DPS|ESU|pop\.", e["common"] + e["sci"]):
                ecos_log.append({"id": e["id"], "sci": e["sci"], "why": f"{len(pool)} ECOS entities and nothing to tell them apart: none taken", "candidates": [r["id"] + " " + (r["desc"] or "") for r in pool]})
                continue
        e["ecos"] = sorted({r["id"] for r in pool}, key=int)
        e["ecos_desc"] = "; ".join(sorted({r["desc"] for r in pool if r["desc"]}))
        cty = {}
        for r in pool:
            cty.update(r["counties"])
        e["counties"] = cty
    jsave("build/ecos-unmatched.json", ecos_log)

    # ---- rung 1: NOAA salmon ESU and steelhead DPS boundaries
    SCI = {"coho": "Oncorhynchus kisutch", "Chinook": "Oncorhynchus tshawytscha", "Steelhead": "Oncorhynchus mykiss"}
    src = CFG["sources"]["range_nmfs"]
    for lid, num in src["layers"].items():
        if not fetched.get(lid, {}).get("features"):
            continue
        name = fetched[lid]["name"]
        sci = next(v for k, v in SCI.items() if k in name)
        feats = raw_features(lid)
        g = unary_union([p for p in (esri_poly(f.get("geometry")) for f in feats) if p is not None])
        for e in M.match(sci, name, "NOAA population boundaries", need_hint=True):
            put(e, 1, g, "range_nmfs", f"NOAA Fisheries ESA species ranges: {name}", f"{src['url']}/{num}", fetched[lid]["fetched"], features=len(feats))

    # ---- rung 2: USFWS current range (each listed taxon's range, by name; a population by the entity's own description)
    src = CFG["sources"]["range_fws"]
    fdate = fetched.get("range_fws", {}).get("edition") or TODAY
    def fws_feats(k):
        p = os.path.join(RAW, "range_fws", slugify(k) + ".geojson.gz")
        return json.load(gzip.open(p, "rt"))["features"] if os.path.exists(p) else []
    for e in ents:
        keys = [base_key(e["sci"])] + [name_key(a) for a in e.get("aliases", [])]
        feats = []
        for k in keys:
            feats = feats or fws_feats(k)
        via_species = False
        if not feats and re.search(r"pop\.", e["sci"]):
            feats, via_species = fws_feats(species_key(e["sci"])), True
        if not feats:
            continue
        note = None
        if len(feats) > 1 or via_species:
            descs = set((e.get("ecos_desc") or "").split("; "))
            mine = [f for f in feats if f["properties"]["POP_ABBREV"] in descs]
            if not mine:
                h = toks(e["common"])
                sc = [(len(toks(f["properties"]["POP_ABBREV"]) & h), f) for f in feats]
                top = max(x[0] for x in sc)
                if top > 0:
                    mine = [f for x, f in sc if x == top]
                elif not re.search(r"DPS|ESU|pop\.", e["common"] + e["sci"]):
                    mine, note = [f for f in feats if "xperimental" not in (f["properties"]["STATUS_ABB"] or "")] or feats, ("all listed populations of the species together" if len(feats) > 1 else None)
            if not mine:
                M.log.append({"source": "USFWS range", "name": e["sci"], "hint": e["common"], "result": None, "why": f"{len(feats)} range entities ({'; '.join(f['properties']['POP_ABBREV'] for f in feats)}) and nothing to tell which is this population: not used"})
                continue
            feats = mine
        geoms = [only_polys(make_valid(shape(f["geometry"]))) for f in feats]
        geoms = [g for g in geoms if g is not None]
        if geoms:
            pops = sorted({f["properties"]["POP_ABBREV"] for f in feats})
            federal = bool(e["federal"] in ("FE", "FT", "FPE", "FPT", "FC") or e["federal_part"])
            put(e, 2 if federal else 8, unary_union(geoms), "range_fws", "USFWS current range: " + feats[0]["properties"]["SCINAME"] + (f" ({'; '.join(pops)})" if pops and pops != ["Wherever found"] else ""), f"https://ecos.fws.gov/ecp/species/{e['ecos'][0]}" if e.get("ecos") else "https://ecos.fws.gov/ecp/", fdate, note=note, features=len(geoms))

    # ---- rung 3: CWHR
    for eid, rec in ranges["cwhr"].items():
        e = byid.get(eid)
        if not e or not rec.get("features"):
            continue
        feats = raw_features(f"cwhr/ds{rec['ds']}")
        geoms = [p for p in (esri_poly(f.get("geometry")) for f in feats) if p is not None]
        wider = (not rec.get("exact")) or bool(re.search(r"pop\.|DPS|ESU", e["sci"] + " " + e["common"]))
        if geoms:
            put(e, 3, unary_union(geoms), "cwhr_ranges", rec["title"], f"https://data-cdfw.opendata.arcgis.com/search?q=ds{rec['ds']}", rec["modified"], note="wider than the listed population" if wider else None, features=len(geoms))

    # ---- rung 4: final critical habitat, merged (and the critical habitat layer itself)
    ch_poly, ch_line = [], []
    def ch_props(e_list, common, sci, status, src_name, fr, eff, unit, url):
        return {"n": e_list[0]["common"] if len(e_list) == 1 else common, "sci": sci, "sp": ",".join(x["id"] for x in e_list), "pg": f"/species/{e_list[0]['id']}" if e_list else None, "st": status, "by": src_name, "fr": fr or "", "eff": eff, "unit": unit or "", "u": url}
    def fws_date(ms):
        import datetime
        try:
            return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).date().isoformat() if ms else None
        except Exception:
            return None
    for key, status in (("chab_fws_final", "Final"), ("chab_fws_proposed", "Proposed")):
        if not fetched.get(key, {}).get("features"):
            continue
        cache = {}
        for f in raw_features(key):
            a = f["attributes"]
            g = esri_poly(f.get("geometry"))
            if g is None:
                continue
            g = only_polys(g.intersection(sea))
            if g is None:
                continue
            ck = (a.get("sciname"), a.get("comname"))
            if ck not in cache:
                cache[ck] = M.match(a.get("sciname") or "", a.get("comname") or "", f"USFWS critical habitat ({status.lower()})")
            es = cache[ck]
            ch_poly.append((g, ch_props(es, a.get("comname"), a.get("sciname"), status, "USFWS", a.get("fedreg"), fws_date(a.get("effectdate")), a.get("unitname") or a.get("unit"), f"https://ecos.fws.gov/ecp/species/{es[0]['ecos'][0]}" if es and es[0].get("ecos") else "https://ecos.fws.gov/ecp/report/table/critical-habitat.html")))
            if status == "Final":
                for e in es:
                    put(e, 4, g, "chab_fws", "USFWS final critical habitat" + (f", {a.get('fedreg')}" if a.get("fedreg") else ""), CFG["sources"]["chab_fws"]["url"] + "/0", fetched[key]["fetched"], features=1)
    def fr_text(a):
        m = re.search(r">([^<]+)<", a.get("FR") or "")
        return m.group(1) if m else None
    def mdy(s):
        m = re.match(r"(\d\d)/(\d\d)/(\d{4})", s or "")
        return f"{m.group(3)}-{m.group(1)}-{m.group(2)}" if m else None
    cache = {}
    for key in ("chab_nmfs_poly", "chab_nmfs_line"):
        if not fetched.get(key, {}).get("features"):
            continue
        for f in raw_features(key):
            a = f["attributes"]
            ck = (a.get("SCIENAME"), a.get("LISTENTITY"))
            if ck not in cache:
                cache[ck] = M.match(a.get("SCIENAME") or "", a.get("LISTENTITY") or "", "NOAA critical habitat", need_hint="[" in (a.get("LISTENTITY") or ""))
            es = cache[ck]
            props = ch_props(es, a.get("LISTENTITY"), a.get("SCIENAME"), a.get("CHSTATUS") or "Final", "NOAA Fisheries", fr_text(a), mdy(a.get("EFFECTDATE")), a.get("UNIT"), a.get("ECFR"))
            if key.endswith("poly"):
                g = esri_poly(f.get("geometry"))
                g = only_polys(g.intersection(sea)) if g is not None else None
                if g is None:
                    continue
                ch_poly.append((g, props))
                if props["st"] == "Final":
                    for e in es:
                        put(e, 4, g, "chab_nmfs", "NOAA Fisheries final critical habitat" + (f", {props['fr']}" if props["fr"] else ""), CFG["sources"]["chab_nmfs"]["url"] + "/226", fetched[key]["fetched"], features=1)
            else:
                from shapely.geometry import MultiLineString
                ml = MultiLineString([[(x, y) for x, y, *_ in p] for p in (f.get("geometry") or {}).get("paths", []) if len(p) >= 2])
                ml = ml.intersection(sea) if not ml.is_empty else ml
                paths = [list(l.coords) for l in (ml.geoms if hasattr(ml, "geoms") else [ml]) if l.geom_type == "LineString" and len(l.coords) >= 2] if not ml.is_empty else []
                if paths:
                    ch_line.append((paths, props))

    # ---- rung 6: counties of the federal county list
    cfile = gzip.open(sorted([os.path.join(ROOT, "data/raw/agency-counties", x) for x in os.listdir(os.path.join(ROOT, "data/raw/agency-counties")) if x.endswith(".geojson.gz") and "context" not in x])[-1], "rt")
    counties = {}
    for f in json.load(cfile)["features"]:
        nm = f["properties"]["CDTFA_COUNTY"].replace(" County", "")
        counties[nm] = make_valid(shape(f["geometry"]).simplify(0.002))
    county_date = fetched.get("counties_date") or jload("build/ecos.json") and TODAY
    for e in ents:
        names = [n for n in (e.get("counties") or {}).values()]
        got = [counties[n] for n in names if n in counties]
        if got:
            put(e, 6, unary_union(got), "ecos", f"Counties USFWS lists for the species ({len(got)}): " + ", ".join(sorted(n for n in names if n in counties)), f"https://ecos.fws.gov/ecp/species/{e['ecos'][0]}", TODAY, features=len(got))

    # ---- rung 7: general areas drawn by hand, each cited
    cur = json.load(open(os.path.join(HERE, "curated-areas.json")))
    shapes = {k: shape(v["geometry"]) for k, v in cur["shapes"].items()}
    if "tahoe-shore" in cur.get("derived", {}):
        d = cur["derived"]["tahoe-shore"]
        lake = None
        for f in json.load(open(os.path.join(ROOT, d["file"])))["features"]:
            if d["match"].lower() in json.dumps(f["properties"]).lower():
                g0 = make_valid(shape(f["geometry"]))
                lake = g0 if lake is None else lake.union(g0)
        if lake is not None:
            shapes["tahoe-shore"] = lake.boundary.buffer(d["buffer_deg"]).intersection(land)
    if "ocean" in shapes:
        # the sea only: the hand-drawn box less the land
        landmass = unary_union(list(counties.values()))
        shapes["ocean"] = shapes["ocean"].difference(landmass.buffer(0.001))
    for item in cur["areas"]:
        for eid in item["taxa"]:
            e = byid.get(eid)
            if not e:
                raise SystemExit(f"curated-areas.json names {eid}, which is not on the list")
            put(e, 7, shapes[item["shape"]], "curated", item["name"] + ". " + item["cite"], item.get("url"), cur["drawn"], features=1)

    # ---- write: the best area per taxon, every rung found, the layers' files
    out_dir = os.path.join(DATA, "areas")
    os.makedirs(out_dir, exist_ok=True)
    c.execute("DELETE FROM taxon_area_geom"); c.execute("DELETE FROM taxon_map"); c.execute("DELETE FROM taxon_area WHERE source_id='ecos'")
    tid = {r["slug"]: r["id"] for r in c.execute("SELECT id, slug FROM taxon")}
    per_rung = collections.defaultdict(list)
    best_feats = {"animal": [], "plant": []}
    for e in ents:
        a = areas.get(e["id"], {})
        e["areas"] = []
        for rung in sorted(a):
            r = a[rung]
            g = r["geom"]
            b = [round(x, 3) for x in g.bounds]
            label = LABEL[rung] + (f", {r['note']}" if r.get("note") else "")
            e["areas"].append({"rung": rung, "label": label, "source": r["source"], "name": r["name"], "url": r["url"], "date": r["date"], "km2": round(km2(g)), "bbox": b})
            per_rung[(rung, r["source"])].append({"type": "Feature", "properties": {"id": e["id"], "n": e["common"], "rung": rung, "label": label}, "geometry": rounded(g)})
            c.execute("INSERT OR REPLACE INTO taxon_area_geom VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (tid[e["id"]], rung, label, r["source"], r["name"], r["url"], r["date"], f"areas/rung{rung}-{r['source']}.geojson.gz", r.get("features"), *b, round(km2(g))))
        if a:
            federal = bool(e["federal"] in ("FE", "FT", "FPE", "FPT", "FC") or e["federal_part"])
            order = sorted(a, key=lambda r: (r if federal or r not in (6, 7) else (6.5 if r == 6 else 5.5)))
            rung = order[0]
            e["areas"].sort(key=lambda x: order.index(x["rung"]))
            e["rung"], e["label"], e["bbox"], e["km2"] = rung, e["areas"][0]["label"], e["areas"][0]["bbox"], e["areas"][0]["km2"]
            best_feats[e["kingdom"]].append((e, a[rung]["geom"]))
        for fips, nm in (e.get("counties") or {}).items():
            c.execute("INSERT OR IGNORE INTO taxon_area VALUES(?,?,?,?,?)", (tid[e["id"]], "county", fips, nm, "ecos"))
        if e.get("ecos"):
            c.execute("UPDATE taxon SET ecos_id=? WHERE id=?", (e["ecos"][0], tid[e["id"]]))
        c.execute("INSERT OR REPLACE INTO taxon_map VALUES(?,?,?,?,?)", (tid[e["id"]], e.get("creature"), e.get("medium"), e.get("rung"), e.get("label")))
    for (rung, source), feats in per_rung.items():
        with gzip.open(os.path.join(out_dir, f"rung{rung}-{source}.geojson.gz"), "wt") as f:
            json.dump({"type": "FeatureCollection", "features": feats}, f)
    status = lambda e: " · ".join(x for x in [e["state"] or (f"({e['state_part'][0]})" if e["state_part"] else None), e["federal"] or (f"({e['federal_part'][0]})" if e["federal_part"] else None), "FP" if e["fully_protected"] else None] if x)
    for kingdom, name in (("animal", "animals"), ("plant", "plants")):
        # largest first, so a small area is drawn (and tapped) over a large one
        feats = sorted(best_feats[kingdom], key=lambda t: -t[0]["km2"])
        fc = [{"type": "Feature", "id": i + 1, "properties": {"id": e["id"], "n": e["common"], "sci": e["sci"], "st": status(e), "rung": e["rung"], "label": e["label"], "g": e["group"], "km2": e["km2"],
                                                              **({"cr": e["creature"], "md": e["medium"]} if kingdom == "animal" else {})}, "geometry": rounded(g)} for i, (e, g) in enumerate(feats)]
        json.dump({"type": "FeatureCollection", "features": fc}, open(os.path.join(out_dir, f"{name}.geojson"), "w"))
        wf, top = wash([g for _, g in feats])
        json.dump({"type": "FeatureCollection", "features": wf}, open(os.path.join(out_dir, f"{name}-wash.geojson"), "w"))
        print(f"{name}: wash of {len(wf)} nested shapes; the most areas over one place: {top}")
        # context shapes: coarser (about 500 m), by rung then name, each line carrying its status and how it was drawn
        ctx = []
        for e, g in sorted(best_feats[kingdom], key=lambda t: (t[0]["rung"], t[0]["common"].lower())):
            # a listed population's boundary and critical habitat are drawn precisely: finer shapes for those
            s = context_shape(g, min(CTX_TOL[name], 0.005) if e["rung"] in (1, 4) else CTX_TOL[name])
            if s is None:
                continue
            ctx.append({"type": "Feature", "properties": {"n": e["common"], "u": f"/species/{e['id']}", "s": f"{status(e)}. {e['label']}.", "id": e["id"]}, "geometry": rounded(s, 2 if name == "animals" and e["rung"] not in (1, 4) else 3)})
        json.dump({"type": "FeatureCollection", "features": ctx}, open(os.path.join(out_dir, f"{name}.context.geojson"), "w"), separators=(",", ":"))
        print(f"{name}: {len(fc)} areas; context {os.path.getsize(os.path.join(out_dir, f'{name}.context.geojson')) // 1024} kB; tiles source {os.path.getsize(os.path.join(out_dir, f'{name}.geojson')) // 1024} kB")
    # critical habitat as drawn
    chp = [{"type": "Feature", "properties": p, "geometry": rounded(only_polys(make_valid(g.simplify(0.0003))) or g, 5)} for g, p in ch_poly]
    chl = [{"type": "Feature", "properties": p, "geometry": {"type": "MultiLineString", "coordinates": [[[round(x, 4), round(y, 4)] for x, y in path] for path in paths]}} for paths, p in ch_line]
    json.dump({"type": "FeatureCollection", "features": chp}, open(os.path.join(out_dir, "critical-habitat.geojson"), "w"))
    json.dump({"type": "FeatureCollection", "features": chl}, open(os.path.join(out_dir, "critical-habitat-lines.geojson"), "w"))
    # its context: one shape per species and status (final first), polygons only
    by = collections.defaultdict(list)
    for g, p in ch_poly:
        by[(p["st"] != "Final", p["n"], p["sp"], p["st"], p["by"])].append(g)
    ctx = []
    for (prop, n, sp, st, who), gs in sorted(by.items()):
        s = context_shape(unary_union(gs), CTX_TOL["habitat"])
        if s is None:
            continue
        ctx.append({"type": "Feature", "properties": {"n": f"{n}: critical habitat" + (" (proposed)" if st != "Final" else ""), "u": f"/species/{sp.split(',')[0]}" if sp else None, "s": f"{st} critical habitat, {who}. The Federal Register rule is the legal boundary.", "id": sp.split(",")[0] if sp else None}, "geometry": rounded(s, 3)})
    json.dump({"type": "FeatureCollection", "features": ctx}, open(os.path.join(out_dir, "critical-habitat.context.geojson"), "w"), separators=(",", ":"))
    print(f"critical habitat: {len(chp)} polygons ({sum(1 for f in chp if f['properties']['st'] != 'Final')} proposed), {len(chl)} lines; context {len(ctx)} shapes, {os.path.getsize(os.path.join(out_dir, 'critical-habitat.context.geojson')) // 1024} kB")
    c.commit()
    jsave("build/matches.json", M.log)
    jsave("build/entities-areas.json", ents)
    animals = [e for e in ents if e["kingdom"] == "animal"]
    by_rung = collections.Counter(e.get("rung") for e in animals)
    print("animals by rung:", {LABEL.get(k, "none"): v for k, v in sorted(by_rung.items(), key=lambda kv: (kv[0] is None, kv[0]))})
    print("animals with no area:", [e["id"] for e in animals if not e.get("rung")])
    plants = [e for e in ents if e["kingdom"] == "plant"]
    print("plants with an area:", sum(1 for e in plants if e.get("rung")), "of", len(plants), dict(collections.Counter(e.get("rung") for e in plants)))


def cmd_export(args):
    """species.json (the list the app reads), meta.json (sources and dates), and the report's tables."""
    c = db()
    ents = jload("build/entities-areas.json")
    media = jload("build/media.json", {})
    editions = jload("build/editions.json")
    fetched = jload("build/fetch.json", {})
    c.execute("DELETE FROM media")
    tid = {r["slug"]: r["id"] for r in c.execute("SELECT id, slug FROM taxon")}
    out = []
    for e in ents:
        m = media.get(e["id"], {})
        ph = m.get("photo")
        s = (m.get("summary") or "").strip()
        if len(s) > 320:
            cut = s[:320]
            s = cut[: max(cut.rfind(". ") + 1, 0)] or cut.rsplit(" ", 1)[0] + "…"
        d = {"id": e["id"], "n": e["common"], "sci": re.sub(r"\s+pop\.\s*\d+", "", e["sci"]), "k": e["kingdom"][0], "g": e["group"],
             "st": e["state"], "sd": e["state_date"], "sp": e["state_part"] or None, "fed": e["federal"], "fd": e["federal_date"], "fedp": e["federal_part"] or None, "fp": e["fully_protected"] or None,
             "notes": e["notes"], "aka": e.get("aliases") or None, "ecos": (e.get("ecos") or [None])[0], "entity": e.get("ecos_desc") or None,
             "photo": {"u": ph["url"], "t": ph["thumb"], "c": ph["credit"], "l": ph["licence"], **({"sp": 1} if m.get("species_level") else {})} if ph else None,
             "sum": s or None, "wiki": m.get("wikipedia") if s else None, "inat": m.get("inat"),
             "cr": e.get("creature"), "md": e.get("medium"), "rung": e.get("rung"), "label": e.get("label"), "bbox": e.get("bbox"), "km2": e.get("km2"), "areas": e.get("areas") or None,
             "counties": sorted((e.get("counties") or {}).values()) or None}
        out.append({k: v for k, v in d.items() if v is not None})
        if ph:
            c.execute("INSERT OR IGNORE INTO media(taxon_id,url,thumb_url,attribution,license_code,source,is_primary) VALUES(?,?,?,?,?,?,1)", (tid[e["id"]], ph["url"], ph["thumb"], ph["credit"], ph["licence"], "inaturalist"))
        c.execute("UPDATE taxon SET inat_taxon_id=?, summary=?, summary_source=? WHERE id=?", (m.get("inat"), s or None, m.get("summary_source") if s else None, tid[e["id"]]))
    out.sort(key=lambda d: (d["k"], d["n"].lower()))
    json.dump(out, open(os.path.join(DATA, "species.json"), "w"), separators=(",", ":"), ensure_ascii=False)
    animals = [d for d in out if d["k"] == "a"]
    plants = [d for d in out if d["k"] == "p"]
    meta = {"generated": TODAY,
            "editions": {k: {"edition": v["edition"], "rows": v["rows"], "listed": v["totals"]["total_listed_taxa"], "sha256": v["sha256"]} for k, v in editions.items()},
            "counts": {"shown": len(out), "animals": len(animals), "plants": len(plants), "animals_with_area": sum(1 for d in animals if d.get("rung")), "plants_with_area": sum(1 for d in plants if d.get("rung")),
                       "animals_with_photo": sum(1 for d in animals if d.get("photo")), "plants_with_photo": sum(1 for d in plants if d.get("photo"))},
            "animals_by_rung": {LABEL[k]: v for k, v in sorted(collections.Counter(d["rung"] for d in animals if d.get("rung")).items())},
            "plants_by_rung": {LABEL[k]: v for k, v in sorted(collections.Counter(d["rung"] for d in plants if d.get("rung")).items())},
            "no_area_animals": [d["id"] for d in animals if not d.get("rung")],
            "sources": {k: {"name": s["name"], "publisher": s["publisher"], "url": s["url"], "licence": s.get("license")} for k, s in CFG["sources"].items()},
            "fetched": fetched}
    jsave("meta.json", meta)
    # the few numbers the page needs before the list itself is fetched (the Species tab's count, the edition)
    jsave("counts.json", {"shown": len(out), "animals": len(animals), "plants": len(plants), "edition": editions["cdfw_animals"]["edition"]})
    c.commit()
    print(f"export: {len(out)} taxa ({len(animals)} animals, {len(plants)} plants); animals with an area {meta['counts']['animals_with_area']}, with a photo {meta['counts']['animals_with_photo']} ({round(100 * meta['counts']['animals_with_photo'] / len(animals))}%); species.json {os.path.getsize(os.path.join(DATA, 'species.json')) // 1024} kB")


def cmd_places(args):
    """For every county and agency area on the map: the listed species whose areas overlap it, and the other agency
    areas that overlap it. Exact, from the areas as drawn (not sampled). Written to data/species/places.json, which
    scripts/build-places.mjs joins with the leases and land units inside each place."""
    from shapely.strtree import STRtree
    layers_dir = os.path.join(ROOT, "layers")
    places = []
    for lid in sorted(os.listdir(layers_dir)):
        mf = os.path.join(layers_dir, lid, "manifest.json")
        if not os.path.exists(mf):
            continue
        m = json.load(open(mf))
        if m.get("kind") != "jurisdiction" or not m.get("context"):
            continue
        by = collections.defaultdict(list)
        for f in json.load(open(os.path.join(layers_dir, lid, "data", m["context"]["file"])))["features"]:
            by[(f["properties"].get("a") or f["properties"].get("n"), f["properties"].get("n"), f["properties"].get("u"))].append(make_valid(shape(f["geometry"])))
        for (a, n, u), gs in by.items():
            places.append({"layer": lid, "a": a, "n": n, "u": u, "geom": only_polys(unary_union(gs))})
    species = []
    for name in ("animals", "plants"):
        for f in json.load(open(os.path.join(DATA, "areas", f"{name}.geojson")))["features"]:
            species.append((f["properties"]["id"], make_valid(shape(f["geometry"]))))
    tree = STRtree([g for _, g in species])
    ptree = STRtree([p["geom"] for p in places])
    out = {}
    for i, p in enumerate(places):
        g = p["geom"]
        k2 = km2(g)
        # a species (or another agency) counts when its area and the place share at least five square kilometres, or a
        # hundredth of the smaller of the two: two boundaries drawn by different agencies along one ridge leave slivers
        sp = []
        for j in tree.query(g, predicate="intersects"):
            sid, sg = species[j]
            inter = g.intersection(sg)
            if inter.is_empty:
                continue
            a = km2(inter) if inter.area > 0 else 0
            if a >= 5 or a >= 0.01 * min(k2, km2(sg)):
                sp.append(sid)
        over = []
        for j in ptree.query(g, predicate="intersects"):
            q = places[j]
            if j == i:
                continue
            inter = g.intersection(q["geom"])
            a = km2(inter) if (not inter.is_empty and inter.area > 0) else 0
            if a >= 5 or a >= 0.01 * min(k2, km2(q["geom"])):
                over.append([q["layer"], q["a"]])
        out[f"{p['layer']}|{p['a']}"] = {"layer": p["layer"], "a": p["a"], "n": p["n"], "u": p["u"], "km2": round(k2), "bbox": [round(x, 3) for x in g.bounds], "species": sorted(sp), "overlaps": sorted(over)}
    jsave("places.json", out, indent=None)
    print(f"places: {len(out)} counties and agency areas; species overlapping one: {min(len(v['species']) for v in out.values())} to {max(len(v['species']) for v in out.values())}")
