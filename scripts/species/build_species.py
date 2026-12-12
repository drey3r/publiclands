#!/usr/bin/env python3
"""Listed species of California: the list, and an area for every animal.

Builds data/species/species.sqlite and the files the map reads, from the public sources in pipeline/sources.json.
Needs Python 3 with pdfplumber (the two CDFW lists are PDF tables) and shapely (areas are merged and simplified).

    python build_species.py list        # the two CDFW lists; refuses to load unless its totals equal the PDF's own
    python build_species.py ecos        # federal entities, species page ids, counties
    python build_species.py fetch       # critical habitat, NOAA population boundaries, the CWHR lookup
    python build_species.py ranges      # USFWS current range and CDFW CWHR range, for the listed taxa only
    python build_species.py ladder      # one best area per taxon (and every rung found), written for the map
    python build_species.py media       # licensed photos and short summaries
    python build_species.py export      # species.json, meta.json, the report tables
    python build_species.py all

Every download is kept under data/species/raw/ and reused unless --refresh is given. Nothing here reads occurrence
points: polygons published as areas only (RESEARCH.md section 4).
"""
import argparse, datetime, gzip, hashlib, json, os, re, sqlite3, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
DATA = os.path.join(ROOT, "data", "species")
RAW = os.path.join(DATA, "raw")
DB = os.path.join(DATA, "species.sqlite")
UA = "publiclands-species-pipeline/1.0 (California public lands map)"
CFG = json.load(open(os.path.join(HERE, "pipeline", "sources.json")))
BBOX = CFG["california_bbox"]
TODAY = datetime.date.today().isoformat()

STATE = {"SE": "State endangered", "SE1": "State endangered (CESA)", "SE2": "State endangered (CESA and NPPA)", "ST": "State threatened", "SR": "State rare (NPPA)", "SC": "State candidate",
         "SD": "State delisted", "SDR": "State delisted (recovered)", "SDE": "State delisted (extinct)"}
FED = {"FE": "Federally endangered", "FT": "Federally threatened", "FPE": "Federally proposed endangered", "FPT": "Federally proposed threatened", "FC": "Federal candidate",
       "FD": "Federally delisted", "FDR": "Federally delisted (recovered)", "FDE": "Federally delisted (extinct)"}
LISTED = {"SE", "SE1", "SE2", "ST", "SR", "FE", "FT"}
CURRENT = LISTED | {"SC", "FPE", "FPT", "FC"}
GROUPS = ["Invertebrates", "Fishes", "Amphibians", "Reptiles", "Birds", "Mammals"]


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def name_key(name):
    s = re.sub(r"\(=?[^)]*\)", " ", name or "")
    s = re.sub(r"\b(subsp|ssp|var|pop|f)\b\.?\s*\d*", " ", s, flags=re.I)
    s = re.sub(r"[^A-Za-z0-9 -]", " ", s).lower()
    return " ".join(s.split())


def species_key(name):
    """Genus and species only (a range drawn for the species serves a listed subspecies, labelled as wider)."""
    return " ".join(name_key(name).split()[:2])


def slugify(s):
    s = s.lower().replace("’", "").replace("'", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def iso(d):
    d = (d or "").strip()
    return f"{d[:4]}-{d[4:6]}-{d[6:]}" if re.fullmatch(r"\d{8}", d) else (d or None)


def cellj(s):
    """A table cell as one line: a line ending in a hyphen joins without a space."""
    out = ""
    for part in (s or "").split("\n"):
        part = part.strip()
        # a word broken at its hyphen joins as it was ("bird's-" + "foot"); a dash between words keeps its space ("salmon -" + "central")
        out = out + part if re.search(r"\w-$", out) else (out + " " + part if out else part)
    return out.strip()


# ---------------------------------------------------------------- fetching
def fetch(key, url, params=None, refresh=False, timeout=180, tries=3, post=False):
    """Bytes for url, kept as data/species/raw/<key>. Three tries, then give up loudly."""
    path = os.path.join(RAW, key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path) and not refresh:
        return open(path, "rb").read()
    if os.path.exists(path + ".gz") and not refresh:
        return gzip.open(path + ".gz", "rb").read()
    full, body = url, None
    if params and post:
        body = urllib.parse.urlencode(params).encode()
    elif params:
        full = url + ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(full, data=body, headers={"User-Agent": UA, "Accept": "*/*"})
            b = urllib.request.urlopen(req, timeout=timeout).read()
            with open(path, "wb") as f:
                f.write(b)
            return b
        except Exception as e:
            last = e
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"fetch failed after {tries} tries: {full[:200]}: {last}")


def held(key):
    return os.path.exists(os.path.join(RAW, key)) or os.path.exists(os.path.join(RAW, key + ".gz"))


def cmd_pack(args):
    """Compress the raw downloads in place (each JSON page as .json.gz): what the repo keeps."""
    n = saved = 0
    for d, _, files in os.walk(RAW):
        for f in files:
            if not f.endswith(".json"):
                continue
            p = os.path.join(d, f)
            raw = open(p, "rb").read()
            with gzip.GzipFile(p + ".gz", "wb", mtime=0) as z:
                z.write(raw)
            saved += len(raw) - os.path.getsize(p + ".gz")
            os.remove(p)
            n += 1
    print(f"pack: {n} files compressed, {saved // 1048576} MB saved")


def fetch_json(key, url, params=None, **kw):
    b = fetch(key, url, params, **kw)
    d = json.loads(b.decode("utf-8", "replace"))
    if isinstance(d, dict) and "error" in d:
        try:
            os.remove(os.path.join(RAW, key))
        except OSError:
            pass
        raise RuntimeError(f"service error for {key}: {d['error']}")
    return d


def db():
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    c.executescript(open(os.path.join(HERE, "db", "schema.sql")).read())
    c.executescript(open(os.path.join(HERE, "db", "schema-entities.sql")).read())
    for sid, s in CFG["sources"].items():
        c.execute("INSERT INTO source(id,name,publisher,url,license,cadence,notes) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, publisher=excluded.publisher, url=excluded.url, license=excluded.license, cadence=excluded.cadence, notes=excluded.notes",
                  (sid, s["name"], s["publisher"], s["url"], s.get("license"), s.get("cadence"), s.get("checked_note")))
    c.commit()
    return c


def run(c, source_id, raw=b"", version=None, rows=0, ok=1, message=None):
    cur = c.execute("INSERT INTO source_run(source_id,fetched_at,version_label,sha256,row_count,ok,message) VALUES(?,?,?,?,?,?,?)",
                    (source_id, now(), version, hashlib.sha256(raw).hexdigest() if raw else None, rows, ok, message))
    return cur.lastrowid


def jload(name, default=None):
    p = os.path.join(DATA, name)
    return json.load(open(p)) if os.path.exists(p) else default


def jsave(name, obj, indent=1):
    p = os.path.join(DATA, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f:
        json.dump(obj, f, indent=indent, ensure_ascii=False, sort_keys=False)
        f.write("\n")


# ---------------------------------------------------------------- 1. the CDFW lists
def pdf_tables(path):
    """Rows of the species tables with the group heading each sits under, and the PDF's text."""
    import pdfplumber
    rows, text, group = [], [], None
    with pdfplumber.open(path) as pdf:
        for pg in pdf.pages:
            text.append(pg.extract_text() or "")
            heads = []  # (top, word) for large type on this page
            for w in pg.extract_words(extra_attrs=["size"]):
                if w["size"] >= 13.5 and w["text"].strip(":").title() in GROUPS:
                    heads.append((w["top"], w["text"].strip(":").title()))
            for t in sorted(pg.find_tables(), key=lambda t: t.bbox[1]):
                cells = t.extract()
                if not cells or not (cells[0][0] or "").startswith("Taxon"):
                    continue
                above = [h for h in heads if h[0] < t.bbox[1]]
                if above:
                    group = sorted(above)[-1][1]
                for r in cells[1:]:
                    rows.append((group, r))
    return rows, "\n".join(text)


def pdf_totals(text, kingdom):
    """The totals the PDF prints for itself (its Listing Status Summary Table)."""
    t = {}
    seg = text[text.find("Listing Status Summary", text.find("Totals")) if "Totals" in text else 0:]
    seg = text[text.find("Abbreviation"):]
    for m in re.finditer(r"^\s*(SE1|SE2|SE|ST|SR|SC|SDR|SDE|SD|FE|FT|FPE|FPT|FC|FDR|FDE|FD)\s+\S.*?\s(\d+)\s*$", seg, re.M):
        t.setdefault(m.group(1), int(m.group(2)))
    for key, pat in (("fully_protected", r"State Fully Protected\s+(\d+)"), ("state_only", r"State Listed (?:Only|and not Federally Listed)\s+(\d+)"),
                     ("federal_only", r"Federally Listed (?:Only|and not State Listed)\s+(\d+)"), ("both", r"State AND Federally Listed\s+(\d+)"),
                     ("state_listed", r"Total # State Listed Taxa[^\n]*?\)\s+(\d+)"), ("federally_listed", r"Total # Federally Listed Taxa[^\n]*?\)\s+(\d+)"),
                     ("total_listed_taxa", r"Total # Listed (?:Animal|Plant) Taxa\s+(\d+)")):
        m = re.search(pat, seg)
        if m:
            t[key] = int(m.group(1))
    return t


def cmd_list(args):
    c = db()
    out, problems, editions = [], [], {}
    for sid, kingdom in (("cdfw_animals", "animal"), ("cdfw_plants", "plant")):
        src = CFG["sources"][sid]
        pdf = fetch(sid + ".pdf", src["url"], refresh=args.refresh)
        rows, text = pdf_tables(os.path.join(RAW, sid + ".pdf"))
        open(os.path.join(RAW, sid + ".txt"), "w").write(text)
        ed = re.search(r"(January|April|July|October)\s+20\d\d", text)
        edition = re.sub(r"\s+", " ", ed.group(0)) if ed else None
        ents = []
        for group, r in rows:
            r = [cellj(x) for x in r]
            if kingdom == "animal":
                sci, common, st, sd, fp, fs, fd, notes = r
            else:
                (sci, common, st, sd, fs, fd, notes), fp, group = r, "", "Plants"
            common = re.sub(r"\s-(?=\w)", " - ", common)  # "salmon -central … ESU" as "salmon - central … ESU"
            common = common[:1].upper() + common[1:]
            e = {"sci": sci, "common": common, "kingdom": kingdom, "group": group, "notes": notes or None, "fully_protected": 1 if fp else 0,
                 "state": None, "state_date": None, "state_part": [], "federal": None, "federal_date": None, "federal_part": []}
            for side, val, date, table in (("state", st, sd, STATE), ("federal", fs, fd, FED)):
                for code in [x.strip() for x in val.split(",") if x.strip()]:
                    if code.startswith("("):  # applies to only part of the taxon, or reaches it through a wider listing: not counted by CDFW
                        e[side + "_part"].append(code.strip("()"))
                    elif code in table:
                        e[side], e[side + "_date"] = code, iso(date)
                    else:
                        problems.append(f"{sid}: unknown status '{code}' for {sci}")
            ents.append(e)
        # totals, counted the way the PDF counts them
        got = {}
        for e in ents:
            for side in ("state", "federal"):
                if e[side]:
                    got[e[side]] = got.get(e[side], 0) + 1
        sl = lambda e: e["state"] in LISTED
        fl = lambda e: e["federal"] in LISTED
        got.update(state_listed=sum(map(sl, ents)), federally_listed=sum(map(fl, ents)), total_listed_taxa=sum(1 for e in ents if sl(e) or fl(e)),
                   state_only=sum(1 for e in ents if sl(e) and not fl(e)), federal_only=sum(1 for e in ents if fl(e) and not sl(e)), both=sum(1 for e in ents if sl(e) and fl(e)))
        if kingdom == "animal":
            got["fully_protected"] = sum(e["fully_protected"] for e in ents)
        want = pdf_totals(text, kingdom)
        if len(want) < 8 or "total_listed_taxa" not in want:
            problems.append(f"{sid}: could not read the PDF's own totals table ({want})")
        diffs = {k: (got.get(k, 0), v) for k, v in want.items() if got.get(k, 0) != v}
        if diffs:
            problems.append(f"{sid}: parsed totals differ from the PDF's own table (parsed, printed): {diffs}")
        # the totals written down when the edition was read by hand: a second gate while the edition is the same
        exp = src.get("expected_totals", {})
        if edition and exp.get("edition") == edition:
            d2 = {k: (got.get(k, 0), v) for k, v in exp.items() if k not in ("edition", "state_fully_protected") and got.get(k, 0) != v}
            if kingdom == "animal" and exp.get("state_fully_protected") != got.get("fully_protected"):
                d2["state_fully_protected"] = (got.get("fully_protected"), exp.get("state_fully_protected"))
            if d2:
                problems.append(f"{sid}: parsed totals differ from the {edition} totals in sources.json: {d2}")
        editions[sid] = {"edition": edition, "rows": len(ents), "totals": got, "printed": want, "sha256": hashlib.sha256(pdf).hexdigest()}
        msg = "; ".join(p for p in problems if p.startswith(sid)) or None
        editions[sid]["run"] = run(c, sid, pdf, edition, len(ents), 0 if msg else 1, msg)
        out += ents
        print(f"{sid}: {len(ents)} rows, edition {edition}; listed {got['total_listed_taxa']} (PDF says {want.get('total_listed_taxa')})")
    c.commit()
    if problems:
        sys.exit("STOPPED, list not loaded:\n  " + "\n  ".join(problems))
    # ids: the common name, made unique
    seen = {}
    for e in out:
        base = slugify(e["common"] or e["sci"])
        seen[base] = seen.get(base, 0) + 1
    used = {}
    for e in out:
        base = slugify(e["common"] or e["sci"])
        s = base if seen[base] == 1 else base + "-" + slugify(e["sci"].split()[-1])
        used[s] = used.get(s, 0) + 1
        e["id"] = s if used[s] == 1 else f"{s}-{used[s]}"
    keys = {}
    for e in out:
        keys[name_key(e["sci"])] = keys.get(name_key(e["sci"]), 0) + 1
    for e in out:
        e["name_key"] = name_key(e["sci"]) if keys[name_key(e["sci"])] == 1 else name_key(e["sci"]) + " | " + e["id"]
        # shown on the map: anything with a current status, a part-status, or Fully Protected. Delisted-only rows stay in the database.
        e["current"] = bool((e["state"] in CURRENT) or (e["federal"] in CURRENT) or e["state_part"] or e["federal_part"] or e["fully_protected"])
        e["listed"] = bool(e["state"] in LISTED or e["federal"] in LISTED)
    assert len({e["id"] for e in out}) == len(out) and len({e["name_key"] for e in out}) == len(out)
    # the database
    c.execute("DELETE FROM listing"); c.execute("DELETE FROM taxon_alias"); c.execute("DELETE FROM taxon")
    for e in out:
        cur = c.execute("INSERT INTO taxon(scientific_name,name_key,common_name,kingdom,taxon_group,state_fully_protected,slug,is_current) VALUES(?,?,?,?,?,?,?,?)",
                        (e["sci"], e["name_key"], e["common"], e["kingdom"], e["group"], e["fully_protected"], e["id"], int(e["current"])))
        tid = cur.lastrowid
        sid = "cdfw_animals" if e["kingdom"] == "animal" else "cdfw_plants"
        for side, table in (("state", STATE), ("federal", FED)):
            if e[side]:
                c.execute("INSERT INTO listing(taxon_id,jurisdiction,status_code,status_label,is_listed,list_date,entity_desc,notes,source_id,source_run_id) VALUES(?,?,?,?,?,?,?,?,?,?)",
                          (tid, side, e[side], table[e[side]], int(e[side] in LISTED), e[side + "_date"], "", e["notes"], sid, editions[sid]["run"]))
            for code in e[side + "_part"]:
                c.execute("INSERT INTO listing(taxon_id,jurisdiction,status_code,status_label,is_listed,list_date,entity_desc,notes,source_id,source_run_id) VALUES(?,?,?,?,?,?,?,?,?,?)",
                          (tid, side, code, table[code] + " (in part, or through a wider listing)", 0, None, "in part", e["notes"], sid, editions[sid]["run"]))
        # names at the time of listing and synonyms, as CDFW's notes give them
        for m in re.finditer(r"(?:Scientific name at time of [^:]*listing|Synonym|Synonymous with|Listed (?:by [^.]*? )?as|Formerly [^,]*,)[:\s]+([A-Z][a-z]+ (?:\(=?[A-Za-z]+\) )?[a-z-]+(?: (?:ssp\.|var\.|subsp\.)? ?[a-z-]+)?)", e["notes"] or ""):
            nm = m.group(1).strip()
            nm = re.sub(r"\s+(and|in|by|the|under|as|on|is|was|to|or)$", "", nm)
            if name_key(nm) != name_key(e["sci"]) and len(nm.split()) >= 2:
                c.execute("INSERT OR IGNORE INTO taxon_alias(taxon_id,name,name_key,kind) VALUES(?,?,?,?)", (tid, nm, name_key(nm), "listed_as"))
                e.setdefault("aliases", []).append(nm)
    # names another source uses, each joined on a written basis (name-aliases.json)
    extra = json.load(open(os.path.join(HERE, "name-aliases.json")))["aliases"]
    ids = {e["id"]: e for e in out}
    tids = {r["slug"]: r["id"] for r in c.execute("SELECT id, slug FROM taxon")}
    for a in extra:
        e = ids.get(a["id"])
        if not e:
            sys.exit(f"name-aliases.json names {a['id']}, which is not on the list")
        if a["name"] not in e.setdefault("aliases", []):
            e["aliases"].append(a["name"])
        c.execute("INSERT OR IGNORE INTO taxon_alias(taxon_id,name,name_key,kind) VALUES(?,?,?,?)", (tids[a["id"]], a["name"], name_key(a["name"]), "synonym"))
    c.commit()
    jsave("build/entities.json", out)
    jsave("build/editions.json", editions)
    a = [e for e in out if e["kingdom"] == "animal"]
    print(f"entities: {len(out)} rows ({len(a)} animals, {len(out) - len(a)} plants); current {sum(e['current'] for e in out)} ({sum(e['current'] for e in a)} animals); listed {sum(e['listed'] for e in out)}")


# ---------------------------------------------------------------- 2. ECOS
def cmd_ecos(args):
    c = db()
    src = CFG["sources"]["ecos"]
    def pull(tag, cols):
        rows, offset, page, total = [], 0, 0, None
        while total is None or offset < total:
            doc = fetch_json(f"ecos/{tag}_{page}.json", src["url"], {"format": "json", "columns": cols, "filter": src["query"]["filter"], "limit": 2000, "offset": offset}, refresh=args.refresh)
            ids = [x["id"] for x in doc["meta"]["columns"]]
            total = doc["meta"].get("totalCount", len(doc["data"]))
            rows += [dict(zip(ids, r)) for r in doc["data"]]
            if not doc["data"]:
                break
            offset, page = offset + len(doc["data"]), page + 1
        return rows
    val = lambda v: v.get("value") if isinstance(v, dict) else v
    ent = pull("species", "/species@cn,sn,status,desc,listing_date,gn,id")
    cty = pull("county", "/species@id;/species/current_range_county@name,state_abbrev,fips")
    counties = {}
    for r in cty:
        if r.get("state_abbrev") == "CA" and r.get("fips"):
            counties.setdefault(str(val(r["id"])), {})[r["fips"]] = r["name"]
    rid = run(c, "ecos", json.dumps(ent, sort_keys=True, default=str).encode(), None, len(ent))
    rows = [{"cn": val(r["cn"]), "sn": val(r["sn"]), "status": val(r["status"]), "desc": val(r["desc"]), "date": val(r["listing_date"]), "group": val(r["gn"]), "id": str(val(r["id"])),
             "counties": counties.get(str(val(r["id"])), {})} for r in ent]
    jsave("build/ecos.json", rows, indent=None)
    c.commit()
    print(f"ecos: {len(rows)} California rows; {sum(1 for r in rows if r['counties'])} with California counties; statuses: " + ", ".join(sorted({r['status'] or '' for r in rows})))


# ---------------------------------------------------------------- 3. spatial sources
def arcgis_all(key, base, where="1=1", bbox=True, fields="*", page=200, offset_tol=None, refresh=False, geom=True, timeout=240):
    """Every feature of a layer (inside the California box), as Esri JSON features, paged."""
    meta = fetch_json(f"{key}/meta.json", base, {"f": "json"}, refresh=refresh, timeout=timeout)
    oid = meta.get("objectIdField") or next((f["name"] for f in meta.get("fields", []) if f.get("type") == "esriFieldTypeOID"), "OBJECTID")
    q = {"where": where, "outFields": fields, "outSR": 4326, "returnGeometry": "true" if geom else "false", "orderByFields": oid, "f": "json"}
    if bbox:
        q.update(geometry=",".join(map(str, BBOX)), geometryType="esriGeometryEnvelope", inSR=4326, spatialRel="esriSpatialRelIntersects")
    if offset_tol:
        q["maxAllowableOffset"] = offset_tol
        q["geometryPrecision"] = 5
    count = fetch_json(f"{key}/count.json", base + "/query", {**{k: v for k, v in q.items() if k not in ("outFields", "orderByFields", "maxAllowableOffset", "geometryPrecision")}, "returnCountOnly": "true"}, refresh=refresh, timeout=timeout).get("count")
    feats, off, pg = [], 0, 0
    while True:
        doc = fetch_json(f"{key}/p{pg}.json", base + "/query", {**q, "resultOffset": off, "resultRecordCount": page}, refresh=refresh, timeout=timeout, post=True)
        batch = doc.get("features", [])
        feats += batch
        if not batch or (len(batch) < page and not doc.get("exceededTransferLimit")):
            break
        off, pg = off + len(batch), pg + 1
    if count and count != len(feats):  # (a table answers a count of 0 to a query with a spatial reference; rows are still checked against its own paging)
        raise RuntimeError(f"{key}: the service counts {count} features, {len(feats)} were fetched")
    return feats, meta, count


def cmd_fetch(args):
    c = db()
    report = jload("build/fetch.json", {})
    S = CFG["sources"]
    jobs = [
        ("chab_fws_final", "chab_fws", S["chab_fws"]["url"] + "/0", dict(offset_tol=0.0002, page=25)),
        ("chab_fws_proposed", "chab_fws", S["chab_fws"]["url"] + "/2", dict(offset_tol=0.0002, page=25)),
        ("chab_nmfs_poly", "chab_nmfs", S["chab_nmfs"]["url"] + "/226", dict(offset_tol=0.0002, page=50)),
        ("chab_nmfs_line", "chab_nmfs", S["chab_nmfs"]["url"] + "/2", dict(offset_tol=0.0005, page=1000)),
    ]
    for lid, num in S["range_nmfs"]["layers"].items():
        jobs.append((lid, "range_nmfs", f"{S['range_nmfs']['url']}/{num}", dict(offset_tol=0.0005, page=50, bbox=False)))
    for key, sid, base, kw in jobs:
        try:
            feats, meta, count = arcgis_all(key, base, refresh=args.refresh, **kw)
            report[key] = {"source": sid, "url": base, "features": len(feats), "service_count": count, "fetched": TODAY, "name": meta.get("name")}
            run(c, sid, json.dumps(len(feats)).encode(), None, len(feats))
            print(f"{key}: {len(feats)} features (service count {count})")
        except Exception as e:
            report[key] = {"source": sid, "url": base, "error": str(e)[:300], "fetched": TODAY}
            print(f"{key}: FAILED {e}")
        jsave("build/fetch.json", report)
    # CWHR: the species table (scientific name -> CWHR code) and the dataset list (CWHR code -> dataset number)
    cw = S["cwhr_ranges"]
    sp, _, n = arcgis_all("cwhr/species", cw["species_table"], bbox=False, geom=False, page=1000, refresh=args.refresh)
    items, start = [], 1
    while start > 0:
        d = fetch_json(f"cwhr/search_{start}.json", "https://www.arcgis.com/sharing/rest/search", {"q": cw["search"], "f": "json", "num": 100, "start": start}, refresh=args.refresh)
        items += d["results"]
        start = d.get("nextStart", -1)
    lookup = {}
    for it in items:
        m = re.search(r"CWHR ([ABMR]\d{3})\s*\[ds(\d+)\]", it["title"])
        if m and it.get("url"):
            lookup[m.group(1)] = {"ds": int(m.group(2)), "url": it["url"].rstrip("/") + "/0", "title": it["title"], "modified": datetime.date.fromtimestamp(it["modified"] / 1000).isoformat(), "item": it["id"]}
    table = [{"code": f["attributes"]["CWHR_ID"], "sci": f["attributes"]["SCI_NAME"], "common": f["attributes"]["CommonName"], "cat": f["attributes"]["TaxonCategory"], **lookup.get(f["attributes"]["CWHR_ID"], {})} for f in sp]
    jsave("build/cwhr-lookup.json", table)
    report["cwhr_lookup"] = {"source": "cwhr_ranges", "species": len(table), "with_dataset": sum(1 for t in table if t.get("ds")), "datasets_found": len(lookup), "fetched": TODAY}
    jsave("build/fetch.json", report)
    c.commit()
    print(f"cwhr lookup: {len(table)} species, {report['cwhr_lookup']['with_dataset']} with a range dataset ({len(lookup)} datasets listed)")


def fws_from_zip(args, ents, rep):
    """Each listed taxon's range out of USFWS's national range download (two shapefiles in one zip)."""
    import glob, shutil, tempfile, zipfile
    import shapefile  # pyshp
    from shapely.geometry import shape, mapping, Polygon, box
    from shapely.ops import unary_union
    from shapely.validation import make_valid
    cabox = box(*BBOX)
    src = CFG["sources"]["range_fws"]
    zpath = args.fws_zip
    tmp = None
    if not zpath:
        tmp = tempfile.mkdtemp(prefix="fwsrange-")
        zpath = os.path.join(tmp, "range.zip")
        print("downloading the national range file (2.7 GB)…", flush=True)
        req = urllib.request.Request(src["download"], headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=600) as r, open(zpath, "wb") as f:
            shutil.copyfileobj(r, f, 1 << 20)
    folder = zpath
    edition = None
    if os.path.isfile(zpath):
        folder = os.path.join(os.path.dirname(zpath), "unzipped")
        with zipfile.ZipFile(zpath) as z:
            edition = "%04d-%02d-%02d" % max(i.date_time for i in z.infolist())[:3]
            if not glob.glob(os.path.join(folder, "*.shp")):
                z.extractall(folder)
    shps = sorted(glob.glob(os.path.join(folder, "*.shp")))
    if not shps:
        raise SystemExit(f"no shapefile under {folder}")
    if not edition:
        edition = datetime.date.fromtimestamp(os.path.getmtime(shps[0])).isoformat()
    want = set()
    for e in ents:
        want.add(name_key(re.sub(r"\s+pop\.\s*\d+", "", e["sci"])))
        want.update(name_key(a) for a in e.get("aliases", []))
        if re.search(r"pop\.", e["sci"]):
            want.add(species_key(e["sci"]))
    out_dir = os.path.join(RAW, "range_fws")
    shutil.rmtree(out_dir, ignore_errors=True)
    os.makedirs(out_dir)
    by, total = {}, 0
    for shp in shps:
        r = shapefile.Reader(shp[:-4])
        total += len(r)
        for i, rec in enumerate(r.iterRecords()):
            d = rec.as_dict()
            k = name_key(d.get("SCINAME") or "")
            if k not in want:
                continue
            sh = r.shape(i)
            bb = sh.bbox
            if bb[2] < BBOX[0] or bb[0] > BBOX[2] or bb[3] < BBOX[1] or bb[1] > BBOX[3]:
                continue
            # California's box only (a national range is not needed whole), generalised to about 100 m. Ring by ring:
            # some national ranges have millions of points in thousands of rings, and assembling them whole takes
            # minutes each. Rings clear of the box are dropped first; a shapefile's outer rings run clockwise.
            pts, parts = sh.points, list(sh.parts) + [len(sh.points)]
            shells, holes = [], []
            for a, b in zip(parts, parts[1:]):
                ring = pts[a:b]
                if len(ring) < 4:
                    continue
                xs = [q[0] for q in ring]; ys = [q[1] for q in ring]
                if max(xs) < BBOX[0] or min(xs) > BBOX[2] or max(ys) < BBOX[1] or min(ys) > BBOX[3]:
                    continue
                area2 = sum(ring[k][0] * ring[k + 1][1] - ring[k + 1][0] * ring[k][1] for k in range(len(ring) - 1))
                pg = Polygon(ring).simplify(0.001, preserve_topology=False)
                if pg.is_empty:
                    continue
                if not pg.is_valid:
                    pg = make_valid(pg)
                (shells if area2 < 0 else holes).append(pg)
            if not shells:
                continue
            g = unary_union(shells)
            if holes:
                g = g.difference(unary_union(holes))
            g = make_valid(g).intersection(cabox)
            g = unary_union([x for x in (g.geoms if g.geom_type == "GeometryCollection" else [g]) if x.geom_type in ("Polygon", "MultiPolygon")]) if not g.is_empty else g
            if g.is_empty:
                continue
            print(f"  {d.get('SCINAME')} ({d.get('POP_ABBREV')})", flush=True)
            by.setdefault(k, []).append({"type": "Feature", "properties": {x: d.get(x) for x in ("RANGE_ID", "ENTITY_ID", "SPCODE", "VIPCODE", "COMNAME", "SCINAME", "POP_ABBREV", "STATUS_ABB", "RANGE_NOTE")}, "geometry": mapping(g)})
    rep["fws"] = {}
    for k, feats in sorted(by.items()):
        with gzip.open(os.path.join(out_dir, slugify(k) + ".geojson.gz"), "wt") as f:
            json.dump({"type": "FeatureCollection", "features": feats}, f)
        rep["fws"][k] = {"features": len(feats), "entities": [f["properties"]["POP_ABBREV"] for f in feats], "fetched": TODAY}
    fetched = jload("build/fetch.json", {})
    fetched["range_fws"] = {"source": "range_fws", "url": src["download"], "edition": edition, "national_ranges": total, "features": sum(len(v) for v in by.values()), "names": len(by), "fetched": TODAY}
    jsave("build/fetch.json", fetched)
    if tmp:
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"USFWS range ({edition}): {total} ranges nationally; {sum(len(v) for v in by.values())} for {len(by)} names on the list, inside California's box", flush=True)


def cmd_ranges(args):
    """USFWS current range and CWHR range, only for taxa on the list."""
    c = db()
    ents = [e for e in jload("build/entities.json") if e["current"]]
    S = CFG["sources"]
    rep = jload("build/ranges.json", {"fws": {}, "cwhr": {}})
    # USFWS current range. The map service answers one name in about half a minute and times out on more, so the
    # ranges are read from USFWS's own national download of the same data (2.7 GB; not kept: what is kept is each
    # listed taxon's range from it, generalised to about 100 m, under raw/range_fws/).
    if args.only in (None, "fws"):
        fws_from_zip(args, ents, rep)
        jsave("build/ranges.json", rep)
    if args.only == "fws":
        return
    # CWHR: by species (genus and species); amphibians, reptiles, birds, mammals only
    table = {species_key(t["sci"]): t for t in jload("build/cwhr-lookup.json") if t.get("url")}
    full = {name_key(t["sci"]): t for t in jload("build/cwhr-lookup.json") if t.get("url")}
    for e in ents:
        if e["kingdom"] != "animal" or e["group"] not in ("Amphibians", "Reptiles", "Birds", "Mammals"):
            continue
        t = full.get(name_key(e["sci"])) or table.get(species_key(e["sci"]))
        if not t:
            for a in e.get("aliases", []):
                t = t or full.get(name_key(a)) or table.get(species_key(a))
        if not t:
            rep["cwhr"][e["id"]] = {"match": None}
            continue
        if e["id"] in rep["cwhr"] and rep["cwhr"][e["id"]].get("features") and not args.refresh:
            continue
        try:
            feats, meta, count = arcgis_all(f"cwhr/ds{t['ds']}", t["url"], bbox=False, page=20, offset_tol=0.001, refresh=args.refresh)
            rep["cwhr"][e["id"]] = {"match": t["sci"], "code": t["code"], "ds": t["ds"], "url": t["url"], "title": t["title"], "modified": t["modified"], "features": len(feats), "fetched": TODAY,
                                    "exact": name_key(t["sci"]) == name_key(e["sci"])}
        except Exception as ex:
            rep["cwhr"][e["id"]] = {"match": t["sci"], "ds": t["ds"], "error": str(ex)[:200]}
            print(f"  cwhr {e['id']}: FAILED {str(ex)[:120]}")
    jsave("build/ranges.json", rep)
    ok = sum(1 for v in rep["fws"].values() if isinstance(v, dict) and v.get("features"))
    print(f"USFWS range: {ok} names with a range, {0} failed; CWHR: {sum(1 for v in rep['cwhr'].values() if v.get('features'))} ranges")
    c.commit()


# ---------------------------------------------------------------- photos
def cmd_media(args):
    c = db()
    ents = [e for e in jload("build/entities.json") if e["current"]]
    media = jload("build/media.json", {})
    allowed = set(CFG["allowed_photo_licenses"])
    url = CFG["sources"]["inat"]["url"]
    n = 0
    for e in ents:
        if e["id"] in media and not args.refresh:
            continue
        q = re.sub(r"\s*\(=?[^)]*\)", "", e["sci"])
        q = re.sub(r"\s+pop\.\s*\d+", "", q)
        q = re.sub(r"\b(ssp|subsp|var)\.\s*", "", q).strip()
        rec = {"asked": q}
        try:
            fresh = not held(f"inat/{slugify(q)}.json")
            doc = fetch_json(f"inat/{slugify(q)}.json", url, {"q": q, "per_page": 5, "is_active": "true"}, timeout=60)
            res = next((r for r in doc.get("results", []) if name_key(r.get("name", "")) == name_key(q)), None)
            if not res and len(q.split()) > 2:  # a subspecies iNaturalist does not hold: the species' picture, said so
                q2 = " ".join(q.split()[:2])
                fresh = fresh or not held(f"inat/{slugify(q2)}.json")
                doc = fetch_json(f"inat/{slugify(q2)}.json", url, {"q": q2, "per_page": 5, "is_active": "true"}, timeout=60)
                res = next((r for r in doc.get("results", []) if name_key(r.get("name", "")) == name_key(q2)), None)
                rec["species_level"] = bool(res)
            if res:
                rec.update(inat=res["id"], name=res["name"], iconic=res.get("iconic_taxon_name"))
                s = re.sub(r"<[^>]+>", "", res.get("wikipedia_summary") or "").strip()
                if s:
                    rec["summary"], rec["summary_source"], rec["wikipedia"] = s, "Wikipedia, via iNaturalist", res.get("wikipedia_url")
                p = res.get("default_photo") or {}
                lic = (p.get("license_code") or "").lower()
                if p.get("medium_url") and lic in allowed:
                    rec["photo"] = {"url": p["medium_url"], "thumb": p.get("square_url"), "credit": p.get("attribution") or "iNaturalist", "licence": lic}
                elif p.get("medium_url"):
                    rec["photo_refused"] = lic or "all rights reserved"
            if fresh:
                time.sleep(1.1)
        except Exception as ex:
            rec["error"] = str(ex)[:160]
        media[e["id"]] = rec
        n += 1
        if n % 25 == 0:
            jsave("build/media.json", media)
            print(f"  media {n}")
    jsave("build/media.json", media)
    # Second pass: where the taxon's default photo has no licence we may use, its other photos, in iNaturalist's own
    # order, until one has; and a taxon the first search missed, asked again with more results.
    n = 0
    for e in ents:
        rec = media.get(e["id"], {})
        if rec.get("photo") or rec.get("pass2"):
            continue
        try:
            if not rec.get("inat"):
                q = " ".join(rec.get("asked", "").split()[:2])
                key = f"inat/more-{slugify(q)}.json"
                fresh = not held(key)
                doc = fetch_json(key, url, {"q": q, "per_page": 30, "is_active": "true"}, timeout=60)
                res = next((r for r in doc.get("results", []) if name_key(r.get("name", "")) == name_key(q) or name_key(q) in [name_key(x) for x in (r.get("current_synonymous_taxon_ids") and [] or [])]), None)
                if res:
                    rec.update(inat=res["id"], name=res["name"], species_level=len(rec.get("asked", "").split()) > 2)
                if fresh:
                    time.sleep(1.1)
            if rec.get("inat"):
                key = f"inat/taxon-{rec['inat']}.json"
                fresh = not held(key)
                doc = fetch_json(key, f"{url}/{rec['inat']}", timeout=60)
                t = (doc.get("results") or [{}])[0]
                if not rec.get("summary"):
                    sm = re.sub(r"<[^>]+>", "", t.get("wikipedia_summary") or "").strip()
                    if sm:
                        rec["summary"], rec["summary_source"], rec["wikipedia"] = sm, "Wikipedia, via iNaturalist", t.get("wikipedia_url")
                for tp in t.get("taxon_photos", []):
                    ph = tp.get("photo") or {}
                    lic = (ph.get("license_code") or "").lower()
                    if ph.get("medium_url") and lic in allowed:
                        rec["photo"] = {"url": ph["medium_url"], "thumb": ph.get("square_url"), "credit": ph.get("attribution") or "iNaturalist", "licence": lic}
                        break
                if fresh:
                    time.sleep(1.1)
        except Exception as ex:
            rec["error2"] = str(ex)[:160]
        rec["pass2"] = True
        media[e["id"]] = rec
        n += 1
        if n % 25 == 0:
            jsave("build/media.json", media)
            print(f"  media, second pass {n}", flush=True)
    jsave("build/media.json", media)
    a = [e for e in ents if e["kingdom"] == "animal"]
    print(f"media: {sum(1 for e in ents if media.get(e['id'], {}).get('photo'))} of {len(ents)} with a licensed photo; animals {sum(1 for e in a if media.get(e['id'], {}).get('photo'))} of {len(a)}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("cmd", choices=["list", "ecos", "fetch", "ranges", "media", "ladder", "export", "places", "pack", "all"])
    p.add_argument("--refresh", action="store_true", help="download again even when a copy is held")
    p.add_argument("--retry", action="store_true", help="ask again for what failed last time")
    p.add_argument("--only", choices=["fws", "cwhr"], help="ranges: one source only")
    p.add_argument("--fws-zip", help="ranges: path to usfws_complete_species_current_range.zip (downloaded if not given)")
    args = p.parse_args()
    os.makedirs(RAW, exist_ok=True)
    if args.cmd in ("ladder", "export", "places"):
        import ladder
        return getattr(ladder, "cmd_" + args.cmd)(args)
    steps = ["list", "ecos", "fetch", "ranges", "media"] if args.cmd == "all" else [args.cmd]
    for s in steps:
        globals()["cmd_" + s](args)
    if args.cmd == "all":
        import ladder
        ladder.cmd_ladder(args); ladder.cmd_export(args); ladder.cmd_places(args); cmd_pack(args)


if __name__ == "__main__":
    main()
