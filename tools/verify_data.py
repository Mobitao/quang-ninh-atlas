"""Validate the delivered data and V6 integration. An optional V6 ZIP enables raw-file comparison."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"quality/scripts"))
import pyogrio
from common import EXPORT, PROCESSED, QUALITY, Geography, read_csv, read_json
from publish import verify

accepted=[f["properties"] for f in read_json(QUALITY/"business_locations.geojson")["features"]]
verify(QUALITY,accepted,Geography())
out={r["record_id"]:r for r in accepted}
report=read_json(QUALITY/"data_quality_report.json")
assert len(out)==report["total_accepted"]
assert report["total_source_observations"]==sum(report[k] for k in ("total_accepted","total_rejected","total_unresolved","total_linked_observations"))
for key,file in [("total_rejected","rejected_records"),("total_unresolved","unresolved_records"),
                 ("total_linked_observations","source_links"),("duplicate_candidate_pairs","duplicate_candidates")]:
    assert report[key]==len(read_csv(QUALITY/(file+".csv")))
assert all(p["record_id"] in out for p in read_csv(QUALITY/"poi_overlap.csv"))
entities=read_csv(QUALITY/"enterprises.csv")
assert len({e["record_id"] for e in entities})==len(entities)==report["registered_entities"]
assert {r["enterprise_id"] for r in accepted if r["verification_status"]=="A"}=={e["enterprise_id"] for e in entities}
for e in entities:
    assert e["registry_source"] and all(out[s]["enterprise_id"]==e["enterprise_id"] for s in e["linked_location_ids"].split("|"))

html=(root/"index.html").read_text("utf-8")
embedded=json.loads(re.search(r'<script type="application/json" id="data">(.*?)</script>',html,re.S)[1])
for key,stem in dict(city="city_boundary",wards="wards_population",roads="roads",pois="pois",companies="companies").items():
    assert embedded[key]==read_json(EXPORT/f"quang_ninh_{stem}.geojson")
compat=embedded["companies"]["features"]
assert len(compat)==len(out)
for f,c in zip(compat,read_csv(EXPORT/"quang_ninh_companies.csv"),strict=True):
    p=f["properties"]
    r=out[p["site_id"]]
    assert all(c[k]==("" if v is None else str(v)) for k,v in p.items())
    assert p["verification_level"]==r["verification_status"] and p["company_name"]==r["business_name"]
    assert f["geometry"]["coordinates"]==[r["longitude"],r["latitude"]]
    assert all(r[k]==p[k] for k in ("ward_code","ward_name","tax_code","source_record_id","location_type"))
from shapely import from_wkb
for path in PROCESSED.glob("quang_ninh_companies*.gpkg"):
    info,tab=pyogrio.read_arrow(path)
    assert info["crs"]=="EPSG:4326" and tab.num_rows==len(compat)
    for r,f in zip(tab.to_pylist(),compat,strict=True):
        p=f["properties"]
        assert all(r[k]==v for k,v in p.items())
        pt=from_wkb(r[info["geometry_name"]])
        assert f["geometry"]["coordinates"]==[pt.x,pt.y]
with zipfile.ZipFile(root/"GIS/Quang_Ninh_FIXED.qgz") as z:
    q=ET.fromstring(z.read(next(k for k in z.namelist() if k.endswith(".qgs"))))
    layers=q.findall(".//projectlayers/maplayer")
    assert len(layers)==6
    for layer in layers:
        info=pyogrio.read_info(root/"GIS"/layer.findtext("datasource"))
        assert info["crs"]=="EPSG:4326" and info["features"]>0
if len(sys.argv)>1:
    with zipfile.ZipFile(sys.argv[1]) as z:
        for n in z.namelist():
            if n.endswith("/"):continue
            rel=n.split("/",1)[1]
            if rel.startswith(("GIS/01_Raw/","data/")) or (rel.startswith("GIS/") and "companies" not in rel):
                assert (root/rel).read_bytes()==z.read(n),rel
print("Passed canonical and application data parity, registered-entity links, six GIS layer sources, and row accounting.")
