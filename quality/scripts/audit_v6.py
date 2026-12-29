"""Audit an untouched V6 archive, including field and geometry parity, before publication."""
import hashlib
import io
import sqlite3
import sys
import tempfile
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

import pyogrio
from shapely import from_wkb

from common import Geography, QUALITY, counts, key, read_csv, read_json, save_json


def audit(path):
    with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(path) as z:
        root = Path(tmp)
        files = [n for n in z.namelist() if not n.endswith("/")]
        prefix = files[0].split("/")[0]
        inventory = {}
        for n in files:
            label = n[len(prefix)+1:]
            dst = (root/label).resolve()
            if not dst.is_relative_to(root.resolve()):
                raise ValueError("Invalid archive path")
            data = z.read(n)
            inventory[label] = dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
            if label.startswith(("GIS/","data/")):
                dst.parent.mkdir(exist_ok=True,parents=True)
                dst.write_bytes(data)
        gis = root/"GIS"
        ex = gis/"03_Export"
        with zipfile.ZipFile(gis/"Quang_Ninh_FIXED.qgz") as q:
            doc = ET.fromstring(q.read(next(n for n in q.namelist() if n.endswith(".qgs"))))
            layers = [{"layer":l.findtext("layername"),"path":l.findtext("datasource"),
                       "exists":(gis/l.findtext("datasource")).is_file()} for l in doc.findall(".//projectlayers/maplayer")]
        fs = read_json(ex/"quang_ninh_companies.geojson")["features"]
        orig = {f["properties"]["site_id"]:f for f in fs}
        rows = [f["properties"] for f in fs]
        geo = Geography()
        failures = Counter()
        for f in fs:
            p, xy = f["properties"], f["geometry"]["coordinates"]
            ward, why = geo.locate(xy)
            if why or ward["ward_code"] != p["ward_code"] or ward["ward_name"] != p["ward_name"]:
                failures[why or "assigned_ward_mismatch"] += 1
            if xy != [p["longitude"],p["latitude"]]:
                failures["xy_fields_differ"] += 1

        def compare(records, geom=None):
            mismatches = Counter()
            ids = set()
            for r in records:
                sid = r.get("site_id")
                if sid in ids:
                    mismatches["duplicate_site_id"] += 1
                ids.add(sid)
                if sid not in orig:
                    continue
                f = orig[sid]
                for k,v in f["properties"].items():
                    a,b = r.get(k),v
                    if ("" if a is None else str(a)) != ("" if b is None else str(b)):
                        mismatches[k] += 1
                if geom:
                    point = from_wkb(r[geom])
                    if [point.x,point.y] != f["geometry"]["coordinates"]:
                        mismatches["geometry"] += 1
            return dict(rows=len(records),extra_ids=len(ids-orig.keys()),missing_ids=len(orig.keys()-ids),
                        unequal_fields=dict(mismatches))
        parity = {"csv":compare(read_csv(ex/"quang_ninh_companies.csv"))}
        gpkg = {}
        for p in (gis/"02_Processed").glob("*.gpkg"):
            info = pyogrio.read_info(p)
            gpkg[p.name] = dict(rows=info["features"],crs=info["crs"],type=info["geometry_type"])
            if "companies" in p.name:
                meta,tab = pyogrio.read_arrow(p)
                parity[p.name] = compare(tab.to_pylist(),meta["geometry_name"])
        baseline = dict(rows=len(fs),unique_ids=len(orig),wards=len(counts(rows,"ward_code")),
                        status=counts(rows,"verification_status"),industries=counts(rows,"industry"),
                        source=counts(rows,"source_dataset"),ward_counts=counts(rows,"ward_code"),
                        tax_codes=sum(bool(p["tax_code"]) for p in rows),
                        synthetic_addresses=sum("gan khong gian" in key(p["raw_address"]) for p in rows),
                        missing={k:sum(p.get(k) in (None,"") for p in rows) for k in rows[0]},
                        spatial_issues=dict(failures),parity=parity)
        data_counts = {p.relative_to(root).as_posix():len(read_json(p)["features"]) for p in root.rglob("*.geojson")}
        data_counts.update({p.relative_to(root).as_posix():len(read_csv(p)) for p in root.rglob("*.csv")})
        save_json(QUALITY/"inputs/v6_audit.json",dict(archive_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                  inventory=inventory,baseline=baseline,source_counts=data_counts,qgis_layers=layers,geopackages=gpkg))


if __name__ == "__main__":
    audit(Path(sys.argv[1]))
