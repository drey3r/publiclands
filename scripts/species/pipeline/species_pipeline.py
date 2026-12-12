#!/usr/bin/env python3
"""California listed species pipeline.

Builds db/species.sqlite and data files from public sources listed in
sources.json. Standard library only, except `pdftotext` (poppler) for the two
CDFW PDF lists.

    python3 species_pipeline.py init
    python3 species_pipeline.py cdfw            # state + federal lists (PDF)
    python3 species_pipeline.py ecos            # federal entities, ECOS ids
    python3 species_pipeline.py arcgis chab_fws # one spatial source
    python3 species_pipeline.py media           # photos with licences
    python3 species_pipeline.py export          # JSON for the app
    python3 species_pipeline.py status
    python3 species_pipeline.py all

Every fetch is saved under data/raw/ with a hash, so a later run can tell
whether the publisher changed anything. Use --offline DIR to run from saved
or fixture files instead of the network.
"""
import argparse, datetime, hashlib, json, os, re, sqlite3, subprocess, sys, time
import urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
UA = "publiclands-species-pipeline/1.0 (California public lands map; contact via publiclands.dev)"

STATUS = {  # code: (label, jurisdiction, counts as listed)
    "SE": ("State Endangered", "state", 1), "SE1": ("State Endangered (CESA)", "state", 1),
    "SE2": ("State Endangered (CESA and NPPA)", "state", 1),
    "ST": ("State Threatened", "state", 1), "SR": ("State Rare (NPPA)", "state", 1),
    "SC": ("State Candidate", "state", 0), "SCE": ("State Candidate Endangered", "state", 0),
    "SCT": ("State Candidate Threatened", "state", 0), "SCD": ("State Candidate for Delisting", "state", 1),
    "SD": ("State Delisted", "state", 0), "SDR": ("State Delisted (Recovered)", "state", 0),
    "SDE": ("State Delisted (Extinct)", "state", 0),
    "FE": ("Federally Endangered", "federal", 1), "FT": ("Federally Threatened", "federal", 1),
    "FPE": ("Federally Proposed Endangered", "federal", 0), "FPT": ("Federally Proposed Threatened", "federal", 0),
    "FC": ("Federal Candidate", "federal", 0), "FPD": ("Federally Proposed for Delisting", "federal", 1),
    "FD": ("Federally Delisted", "federal", 0), "FDR": ("Federally Delisted (Recovered)", "federal", 0),
    "FDE": ("Federally Delisted (Extinct)", "federal", 0),
}
ECOS_STATUS = {  # ECOS wording -> our code
    "endangered": "FE", "threatened": "FT", "candidate": "FC",
    "proposed endangered": "FPE", "proposed threatened": "FPT",
}
ANIMAL_GROUPS = ["Invertebrates", "Fishes", "Amphibians", "Reptiles", "Birds", "Mammals"]
CODE_RE = re.compile(r"^(SE[12]?|ST|SR|SC[ETD]?|SD[RE]?|FE|FT|FPE|FPT|FPD|FC|FD[RE]?)$")
DATE_RE = re.compile(r"^\d{8}$")
SCI_RE = re.compile(r"^[A-Z][a-z-]+ (\(=?[A-Za-z]+\) )?[a-z-]+")


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def name_key(name):
    """Normalise a scientific name so the same taxon matches across lists."""
    s = re.sub(r"\(=?[^)]*\)", " ", name or "")
    s = re.sub(r"\b(subsp|ssp|var|pop|f)\b\.?", " ", s, flags=re.I)
    s = re.sub(r"[^A-Za-z0-9 -]", " ", s).lower()
    return " ".join(s.split())


def iso_date(d):
    if not d:
        return None
    d = str(d).strip()
    if DATE_RE.match(d):
        return f"{d[:4]}-{d[4:6]}-{d[6:]}"
    m = re.match(r"^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$", d)
    return f"{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}" if m else d


class Ctx:
    def __init__(self, args):
        self.cfg = json.load(open(os.path.join(HERE, "sources.json")))
        self.db_path = args.db or os.path.join(ROOT, "db", "species.sqlite")
        self.data = args.data or os.path.join(ROOT, "data")
        self.offline = args.offline
        os.makedirs(os.path.join(self.data, "raw"), exist_ok=True)
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        self.db = sqlite3.connect(self.db_path)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys = ON")

    # ---- fetching -------------------------------------------------------
    def fetch(self, key, url, params=None, binary=False):
        """Return bytes for url. `key` names the saved copy under data/raw/."""
        path = os.path.join(self.offline or os.path.join(self.data, "raw"), key)
        if self.offline:
            return open(path, "rb").read()
        full = url + ("?" + urllib.parse.urlencode(params) if params else "")
        last = None
        for attempt in range(4):
            try:
                req = urllib.request.Request(full, headers={"User-Agent": UA, "Accept": "*/*"})
                body = urllib.request.urlopen(req, timeout=120).read()
                with open(path, "wb") as f:
                    f.write(body)
                return body
            except Exception as e:  # retry with backoff, then give up loudly
                last = e
                time.sleep(2 ** attempt)
        raise RuntimeError(f"fetch failed for {full}: {last}")

    def fetch_json(self, key, url, params=None):
        return json.loads(self.fetch(key, url, params).decode("utf-8"))

    # ---- bookkeeping ----------------------------------------------------
    def init(self):
        self.db.executescript(open(os.path.join(ROOT, "db", "schema.sql")).read())
        for sid, s in self.cfg["sources"].items():
            self.db.execute(
                "INSERT INTO source(id,name,publisher,url,license,cadence,notes) VALUES(?,?,?,?,?,?,?) "
                "ON CONFLICT(id) DO UPDATE SET name=excluded.name, url=excluded.url, "
                "license=excluded.license, cadence=excluded.cadence, notes=excluded.notes",
                (sid, s["name"], s["publisher"], s["url"], s.get("license"), s.get("cadence"), s.get("checked_note")))
        self.db.commit()

    def run(self, source_id, raw=b"", version=None, rows=0, ok=1, message=None):
        cur = self.db.execute(
            "INSERT INTO source_run(source_id,fetched_at,version_label,sha256,row_count,ok,message) VALUES(?,?,?,?,?,?,?)",
            (source_id, now(), version, hashlib.sha256(raw).hexdigest() if raw else None, rows, ok, message))
        return cur.lastrowid

    def taxon(self, sci, common=None, kingdom="unknown", group=None, create=True):
        key = name_key(sci)
        row = self.db.execute(
            "SELECT id FROM taxon WHERE name_key=? UNION "
            "SELECT taxon_id FROM taxon_alias WHERE name_key=? LIMIT 1", (key, key)).fetchone()
        if row:
            return row[0]
        if not create:
            return None
        cur = self.db.execute(
            "INSERT INTO taxon(scientific_name,name_key,common_name,kingdom,taxon_group) VALUES(?,?,?,?,?)",
            (sci.strip(), key, common, kingdom, group))
        return cur.lastrowid

    def listing(self, taxon_id, code, date, entity, notes, source_id, run_id):
        label, juris, listed = STATUS[code]
        self.db.execute(
            "INSERT INTO listing(taxon_id,jurisdiction,status_code,status_label,is_listed,list_date,entity_desc,notes,source_id,source_run_id) "
            "VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(taxon_id,jurisdiction,status_code,entity_desc,source_id) "
            "DO UPDATE SET list_date=excluded.list_date, notes=excluded.notes, source_run_id=excluded.source_run_id",
            (taxon_id, juris, code, label, listed, iso_date(date), entity or "", notes, source_id, run_id))


# ---- CDFW PDF lists ---------------------------------------------------------
def parse_cdfw_text(text, kingdom):
    """Parse `pdftotext -layout` output of a CDFW listed-species PDF.

    Heuristic: a species row has a scientific name in its first cell and at
    least one status code. Cells are separated by two or more spaces. The
    caller checks the result against the totals printed in the PDF, so a
    layout change fails loudly instead of producing a quiet wrong list.
    """
    rows, group = [], ("Plants" if kingdom == "plant" else None)
    for line in text.splitlines():
        stripped = line.strip()
        if kingdom == "animal" and stripped.rstrip(":").title() in ANIMAL_GROUPS:
            group = stripped.rstrip(":").title()
            continue
        cells = [c.strip() for c in re.split(r"\s{2,}", stripped) if c.strip()]
        if len(cells) < 2 or not SCI_RE.match(cells[0]):
            continue
        codes = [(i, c) for i, c in enumerate(cells) if CODE_RE.match(c)]
        if not codes:
            continue
        first_code = codes[0][0]
        common = cells[1] if first_code > 1 else None
        row = {"sci": cells[0], "common": common, "group": group, "fully_protected": 0,
               "state": None, "state_date": None, "federal": None, "federal_date": None, "notes": None}
        last = first_code
        for i, code in codes:
            date = cells[i + 1] if i + 1 < len(cells) and DATE_RE.match(cells[i + 1]) else None
            side = "state" if code.startswith("S") else "federal"
            if row[side] is None:
                row[side], row[side + "_date"] = code, date
            last = max(last, i + (1 if date else 0))
        tail = cells[last + 1:]
        if tail and tail[0] in ("SF", "FP"):
            row["fully_protected"], tail = 1, tail[1:]
        row["notes"] = " ".join(tail) or None
        rows.append(row)
    return rows


def cdfw_totals(rows):
    t = {}
    for r in rows:
        for side in ("state", "federal"):
            if r[side]:
                t[r[side]] = t.get(r[side], 0) + 1
    listed = lambda r, side: bool(r[side]) and STATUS[r[side]][2] == 1
    t["state_listed"] = sum(listed(r, "state") for r in rows)
    t["federally_listed"] = sum(listed(r, "federal") for r in rows)
    t["total_listed_taxa"] = sum(listed(r, "state") or listed(r, "federal") for r in rows)
    return t


def cmd_cdfw(ctx, args):
    problems = []
    for sid, kingdom in (("cdfw_animals", "animal"), ("cdfw_plants", "plant")):
        src = ctx.cfg["sources"][sid]
        pdf = ctx.fetch(sid + ".pdf", src["url"], binary=True)
        txt_path = os.path.join(ctx.offline or os.path.join(ctx.data, "raw"), sid + ".txt")
        if not (ctx.offline and os.path.exists(txt_path)):
            pdf_path = os.path.join(ctx.data, "raw", sid + ".pdf")
            subprocess.run(["pdftotext", "-layout", pdf_path, txt_path], check=True)
        text = open(txt_path, encoding="utf-8", errors="replace").read()
        edition = re.search(r"(January|April|July|October)\s+20\d\d", text)
        rows = parse_cdfw_text(text, kingdom)
        got, want = cdfw_totals(rows), src.get("expected_totals", {})
        same_edition = edition and want.get("edition") == edition.group(0)
        diffs = {k: (got.get(k, 0), v) for k, v in want.items()
                 if k not in ("edition", "state_fully_protected") and got.get(k, 0) != v}
        ok = not (same_edition and diffs)
        msg = None
        if diffs:
            msg = f"{sid}: parsed totals differ from expected {want.get('edition')}: {diffs}"
            if same_edition:
                problems.append(msg)
            else:
                print("NOTE new edition; check totals against the PDF's own table:", msg)
        run_id = ctx.run(sid, pdf, edition.group(0) if edition else None, len(rows), int(ok), msg)
        if not ok:
            continue
        for r in rows:
            tid = ctx.taxon(r["sci"], r["common"], kingdom, r["group"])
            ctx.db.execute("UPDATE taxon SET common_name=COALESCE(common_name,?), kingdom=?, taxon_group=?, "
                           "state_fully_protected=max(state_fully_protected,?) WHERE id=?",
                           (r["common"], kingdom, r["group"], r["fully_protected"], tid))
            for side in ("state", "federal"):
                if r[side]:
                    ctx.listing(tid, r[side], r[side + "_date"], "", r["notes"], sid, run_id)
        print(f"{sid}: {len(rows)} taxa, edition {edition.group(0) if edition else 'unknown'}")
    ctx.db.commit()
    if problems:
        sys.exit("STOPPED, list not loaded:\n  " + "\n  ".join(problems)
                 + "\nCalibrate parse_cdfw_text against data/raw/*.txt until the totals match.")


# ---- ECOS -------------------------------------------------------------------
def cell(v):
    """ECOS cells are either plain values or {'value':..., 'url':...}."""
    return (v.get("value"), v.get("url")) if isinstance(v, dict) else (v, None)


def cmd_ecos(ctx, args):
    src = ctx.cfg["sources"]["ecos"]
    rows, offset, page, total = [], 0, 0, None
    while total is None or offset < total:
        params = dict(src["query"], limit=500, offset=offset)
        doc = ctx.fetch_json(f"ecos_{page}.json", src["url"], params)
        cols = [c.get("id") or c.get("name") for c in doc["meta"]["columns"]]
        total = doc["meta"].get("totalCount", len(doc["data"]))
        rows += [dict(zip(cols, r)) for r in doc["data"]]
        if not doc["data"]:
            break
        offset, page = offset + len(doc["data"]), page + 1
    run_id = ctx.run("ecos", json.dumps(rows, sort_keys=True, default=str).encode(), None, len(rows))
    kept = new = 0
    for r in rows:
        sci, sci_url = cell(r.get("sn"))
        common, cn_url = cell(r.get("cn"))
        status = (cell(r.get("status"))[0] or "").strip()
        code = ECOS_STATUS.get(status.lower())
        if not sci or (not code and not args.all_statuses):
            continue
        existing = ctx.taxon(sci, create=False)
        tid = existing or ctx.taxon(sci, common)
        new += 0 if existing else 1
        m = re.search(r"/species/(\d+)", sci_url or cn_url or "")
        if m:
            ctx.db.execute("UPDATE taxon SET ecos_id=COALESCE(ecos_id,?) WHERE id=?", (m.group(1), tid))
        if code:
            ctx.listing(tid, code, cell(r.get("listing_date"))[0], cell(r.get("desc"))[0], None, "ecos", run_id)
            kept += 1
    ctx.db.commit()
    print(f"ecos: {len(rows)} California rows, {kept} listed/proposed/candidate entities, {new} taxa not on the CDFW lists")


# ---- ArcGIS feature services ------------------------------------------------
def ring_is_clockwise(ring):
    return sum((x2 - x1) * (y2 + y1) for (x1, y1, *_), (x2, y2, *_) in zip(ring, ring[1:])) > 0


def esri_to_geojson(geom):
    if not geom:
        return None
    if "rings" in geom:  # Esri: clockwise rings are shells, the rest are holes
        polys = []
        for ring in geom["rings"]:
            if ring_is_clockwise(ring) or not polys:
                polys.append([ring])
            else:
                polys[-1].append(ring)
        return {"type": "MultiPolygon", "coordinates": polys}
    if "paths" in geom:
        return {"type": "MultiLineString", "coordinates": geom["paths"]}
    if "x" in geom:
        return {"type": "Point", "coordinates": [geom["x"], geom["y"]]}
    return None


def bbox_of(geom):
    xs, ys = [], []
    def walk(c):
        if c and isinstance(c[0], (int, float)):
            xs.append(c[0]); ys.append(c[1])
        else:
            for part in c:
                walk(part)
    walk(geom["coordinates"])
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def pick(props, *names):
    low = {k.lower(): v for k, v in props.items()}
    for n in names:
        if low.get(n) not in (None, ""):
            return low[n]
    return None


def cmd_arcgis(ctx, args):
    sid = args.source
    src = ctx.cfg["sources"][sid]
    if not src.get("layers"):
        sys.exit(f"{sid}: no layer numbers in sources.json yet. List the service layers, fill them in, re-run.")
    w, s, e, n = ctx.cfg["california_bbox"]
    out_dir = os.path.join(ctx.data, "species")
    os.makedirs(out_dir, exist_ok=True)
    for layer_id, num in src["layers"].items():
        base = f"{src['url']}/{num}"
        meta = ctx.fetch_json(f"{layer_id}_meta.json", base, {"f": "json"})
        oid = meta.get("objectIdField") or "OBJECTID"
        size, offset, page, feats = src.get("page_size", 100), 0, 0, []
        while True:
            doc = ctx.fetch_json(f"{layer_id}_{page}.json", base + "/query", {
                "where": "1=1", "geometry": f"{w},{s},{e},{n}", "geometryType": "esriGeometryEnvelope",
                "inSR": 4326, "spatialRel": "esriSpatialRelIntersects", "outFields": "*", "outSR": 4326,
                "returnGeometry": "true", "orderByFields": oid, "resultOffset": offset,
                "resultRecordCount": size, "f": "json"})
            if "error" in doc:
                sys.exit(f"{layer_id}: service error {doc['error']}")
            batch = doc.get("features", [])
            feats += batch
            if not batch or (len(batch) < size and not doc.get("exceededTransferLimit")):
                break
            offset, page = offset + len(batch), page + 1
        gj, per_taxon, unmatched = [], {}, {}
        for f in feats:
            g = esri_to_geojson(f.get("geometry"))
            if not g:
                continue
            props = f.get("attributes", {})
            sci = pick(props, "sciname", "sciename", "scientific_name", "scientificname", "sci_name")
            tid = ctx.taxon(sci, create=False) if sci else None
            props["taxon_id"] = tid
            gj.append({"type": "Feature", "properties": props, "geometry": g})
            if tid:
                b, cur = bbox_of(g), per_taxon.get(tid)
                per_taxon[tid] = (1, *b) if not cur else (
                    cur[0] + 1, min(cur[1], b[0]), min(cur[2], b[1]), max(cur[3], b[2]), max(cur[4], b[3]))
            elif sci:
                unmatched[sci] = unmatched.get(sci, 0) + 1
        rel = os.path.join("species", layer_id + ".geojson")
        body = json.dumps({"type": "FeatureCollection", "features": gj}).encode()
        with open(os.path.join(ctx.data, rel), "wb") as fh:
            fh.write(body)
        run_id = ctx.run(sid, body, None, len(gj))
        kind = "range" if "range" in layer_id else "critical_habitat"
        precision = "generalised range" if kind == "range" else "regulatory boundary (see Federal Register rule)"
        ctx.db.execute("INSERT INTO spatial_layer(id,kind,file,feature_count,precision,source_id,source_run_id) "
                       "VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET file=excluded.file, "
                       "feature_count=excluded.feature_count, source_run_id=excluded.source_run_id",
                       (layer_id, kind, rel, len(gj), precision, sid, run_id))
        ctx.db.execute("DELETE FROM taxon_layer WHERE layer_id=?", (layer_id,))
        ctx.db.executemany("INSERT INTO taxon_layer VALUES(?,?,?,?,?,?,?)",
                           [(tid, layer_id, *v) for tid, v in per_taxon.items()])
        ctx.db.commit()
        print(f"{layer_id}: {len(gj)} features, {len(per_taxon)} taxa matched, {len(unmatched)} names unmatched")
        if unmatched:
            with open(os.path.join(out_dir, layer_id + "_unmatched.json"), "w") as fh:
                json.dump(unmatched, fh, indent=1, sort_keys=True)


# ---- photos -----------------------------------------------------------------
def cmd_media(ctx, args):
    src = ctx.cfg["sources"]["inat"]
    allowed = set(ctx.cfg["allowed_photo_licenses"])
    todo = ctx.db.execute("SELECT id, scientific_name FROM taxon WHERE id NOT IN (SELECT taxon_id FROM media) "
                          "ORDER BY id LIMIT ?", (args.limit,)).fetchall()
    added = 0
    for t in todo:
        q = re.sub(r"\(=?[^)]*\)", "", t["scientific_name"]).strip()
        doc = ctx.fetch_json(f"inat_{t['id']}.json", src["url"], {"q": q, "per_page": 1, "is_active": "true"})
        res = (doc.get("results") or [None])[0]
        if res and name_key(res.get("name", "")) == name_key(q):
            icon = (res.get("iconic_taxon_name") or "").lower()
            kingdom = "plant" if icon == "plantae" else ("animal" if icon and icon not in ("fungi", "chromista", "protozoa") else None)
            ctx.db.execute("UPDATE taxon SET inat_taxon_id=?, kingdom=CASE WHEN kingdom='unknown' AND ? IS NOT NULL THEN ? ELSE kingdom END, "
                           "summary=COALESCE(summary,?), summary_source=COALESCE(summary_source,?) WHERE id=?",
                           (res.get("id"), kingdom, kingdom, re.sub(r"<[^>]+>", "", res.get("wikipedia_summary") or "") or None,
                            "Wikipedia via iNaturalist" if res.get("wikipedia_summary") else None, t["id"]))
            p = res.get("default_photo") or {}
            lic = (p.get("license_code") or "").lower()
            if p.get("medium_url") and lic in allowed:
                ctx.db.execute("INSERT OR IGNORE INTO media(taxon_id,url,thumb_url,attribution,license_code,source,is_primary) "
                               "VALUES(?,?,?,?,?,?,1)", (t["id"], p["medium_url"], p.get("square_url"),
                                                         p.get("attribution") or "iNaturalist", lic, "inaturalist"))
                added += 1
        if not ctx.offline:
            time.sleep(1.1)
    ctx.db.commit()
    print(f"media: looked up {len(todo)} taxa, kept {added} licensed photos")


# ---- export for the app -----------------------------------------------------
def cmd_export(ctx, args):
    out = os.path.join(ctx.data, "species")
    os.makedirs(out, exist_ok=True)
    species = []
    for r in ctx.db.execute("SELECT * FROM v_species ORDER BY kingdom, taxon_group, common_name"):
        d = dict(r)
        d["listings"] = [dict(x) for x in ctx.db.execute(
            "SELECT jurisdiction, status_code, status_label, list_date, entity_desc, notes, source_id "
            "FROM listing WHERE taxon_id=? ORDER BY jurisdiction, list_date", (r["id"],))]
        d["layers"] = [dict(x) for x in ctx.db.execute(
            "SELECT layer_id, feature_count, bbox_west, bbox_south, bbox_east, bbox_north "
            "FROM taxon_layer WHERE taxon_id=?", (r["id"],))]
        m = ctx.db.execute("SELECT url, thumb_url, attribution, license_code FROM media WHERE taxon_id=? "
                           "ORDER BY is_primary DESC LIMIT 1", (r["id"],)).fetchone()
        d["media"] = dict(m) if m else None
        species.append(d)
    meta = {"generated_at": now(),
            "sources": [dict(x) for x in ctx.db.execute(
                "SELECT s.id, s.name, s.publisher, s.url, s.license, s.cadence, "
                "(SELECT max(fetched_at) FROM source_run r WHERE r.source_id=s.id AND r.ok=1) AS last_fetched, "
                "(SELECT version_label FROM source_run r WHERE r.source_id=s.id AND r.ok=1 ORDER BY id DESC LIMIT 1) AS version "
                "FROM source s")],
            "layers": [dict(x) for x in ctx.db.execute("SELECT * FROM spatial_layer")],
            "counts": {"taxa": len(species), "listed": sum(1 for s in species if s["is_listed"])}}
    json.dump(species, open(os.path.join(out, "species.json"), "w"), separators=(",", ":"))
    json.dump(meta, open(os.path.join(out, "meta.json"), "w"), indent=1)
    print(f"export: {len(species)} taxa -> {out}/species.json, meta.json")


def cmd_status(ctx, args):
    q = lambda sql: ctx.db.execute(sql).fetchone()[0]
    print("taxa:", q("SELECT count(*) FROM taxon"), "| listed:", q("SELECT count(*) FROM v_species WHERE is_listed=1"),
          "| animals:", q("SELECT count(*) FROM taxon WHERE kingdom='animal'"),
          "| plants:", q("SELECT count(*) FROM taxon WHERE kingdom='plant'"),
          "| unknown kingdom:", q("SELECT count(*) FROM taxon WHERE kingdom='unknown'"))
    for r in ctx.db.execute("SELECT status_code, count(DISTINCT taxon_id) n FROM listing GROUP BY 1 ORDER BY 1"):
        print(f"  {r['status_code']:4} {r['n']}")
    for r in ctx.db.execute("SELECT id, feature_count FROM spatial_layer"):
        print(f"  layer {r['id']}: {r['feature_count']} features")
    print("photos:", q("SELECT count(DISTINCT taxon_id) FROM media"))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--db"); p.add_argument("--data"); p.add_argument("--offline", help="read fetches from this folder")
    sub = p.add_subparsers(dest="cmd", required=True)
    for name in ("init", "cdfw", "export", "status", "all"):
        sub.add_parser(name)
    e = sub.add_parser("ecos"); e.add_argument("--all-statuses", action="store_true")
    a = sub.add_parser("arcgis"); a.add_argument("source")
    m = sub.add_parser("media"); m.add_argument("--limit", type=int, default=2000)
    args = p.parse_args()
    ctx = Ctx(args)
    ctx.init()
    if args.cmd == "all":
        args.all_statuses, args.limit = False, 2000
        cmd_cdfw(ctx, args); cmd_ecos(ctx, args)
        for sid, s in ctx.cfg["sources"].items():
            if s["format"] == "arcgis" and s.get("layers"):
                args.source = sid
                cmd_arcgis(ctx, args)
        cmd_media(ctx, args); cmd_export(ctx, args); cmd_status(ctx, args)
    elif args.cmd != "init":
        {"cdfw": cmd_cdfw, "ecos": cmd_ecos, "arcgis": cmd_arcgis, "media": cmd_media,
         "export": cmd_export, "status": cmd_status}[args.cmd](ctx, args)


if __name__ == "__main__":
    main()
