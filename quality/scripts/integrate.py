"""Publish the accepted points to V6 paths, retaining the app's labels and QGIS layer name."""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
import pyogrio
from common import EXPORT, INPUT, PROCESSED, QUALITY, ROOT, read_json, save_csv
from publish import as_geojson, as_gpkg


def integrate():
    features=read_json(QUALITY/"business_locations.geojson")["features"]
    baseline={f["properties"]["site_id"]:f["properties"] for f in read_json(INPUT/"v6_locations.geojson")["features"]}
    labels=(ROOT/"src/labels.js").read_text("utf-8")
    groups=json.loads(re.search(r"const businessGroups = (\{.*?\});",labels,re.S)[1])
    rows=[]
    for f in features:
        r=f["properties"]
        sid=r["record_id"]
        old=baseline.get(sid,{})
        ov=r["source_dataset"]=="Overture Places"
        level=r["verification_status"]
        status="matched_name_and_area" if level in ("A","B") else (
            "overture_only_not_registry_verified" if ov else "osm_only_not_registry_verified")
        industry=r["industry_raw"] if r["industry_raw"] in groups else r["industry"]
        if industry not in groups:
            raise ValueError(f"Add a display group for {industry!r} before publishing")
        # The legacy status is used for styling. Canonical evidence lives in the quality tables.
        p=dict(company_id=r["legacy_company_id"] or sid,site_id=sid,company_name=r["business_name"],
            raw_address=r["address"],industry=industry,position_type=r["position_type"],
            registry_source=(r["registry_source"] or (r["supplementary_source"] or "").split(" | ")[0] or None),
            source_url=r["source_url"],checked_date=r["collected_at"],ward_code=r["ward_code"],ward_name=r["ward_name"],
            tax_code=r["tax_code"],source_record_id=r["source_record_id"],
            osm_name=old.get("osm_name") or (None if ov else r["business_name"]),
            osm_operator=old.get("osm_operator"),osm_object_type=None if ov else r["source_record_id"].split("/")[0],
            osm_id=None if ov else r["source_record_id"].split("/")[1],coordinate_method=r["coordinate_method"],
            record_scope={"branch":"branch_or_operating_unit","operating_facility":"branch_or_operating_unit",
                          "company_headquarters":"Trụ sở chính"}.get(r["location_type"],"named_business_site"),
            verification_status=status,notes=r["notes"],longitude=r["longitude"],latitude=r["latitude"],
            source_dataset=r["source_dataset"],source_release=r["source_release"],source_category=r["subcategory"] or r["category"],
            source_confidence=r["source_confidence"],source_details=r["source_details"],source_operating_status=r["operating_status"],
            record_id=sid,verification_level=level,location_type=r["location_type"],enterprise_id=r["enterprise_id"],
            website=r["website"],address_detail=r["address_detail"])
        rows.append(p)
    with tempfile.TemporaryDirectory(dir=QUALITY) as tmp:
        stage=Path(tmp)
        stem="quang_ninh_companies"
        as_geojson(stage/(stem+".geojson"),rows)
        save_csv(stage/(stem+".csv"),rows,rows[0].keys())
        as_gpkg(stage/(stem+".gpkg"),rows,rows[0].keys(),stem)
        shutil.copyfile(stage/(stem+".gpkg"),stage/(stem+"_with_wards.gpkg"))
        for p in stage.iterdir():
            p.replace((PROCESSED if p.suffix==".gpkg" else EXPORT)/p.name)
    subprocess.run([sys.executable,str(ROOT/"build.py")],check=True)
    print("Published",len(rows),"locations")


if __name__=="__main__":
    integrate()
