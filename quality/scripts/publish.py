"""Serialize canonical records and reopen all three representations before release."""
import hashlib
import json
import math
import sqlite3
from contextlib import closing
from collections import Counter
from pathlib import Path

import pyarrow as pa
import pyogrio
from shapely import Point, from_wkb

from common import (INPUT, QUALITY, counts, meaningful, read_csv, read_json, save_csv, save_json, tax)
from pipeline import FIELDS, PAIR, REVIEW

REAL = {"longitude","latitude","source_confidence"}


def feature(r):
    return dict(type="Feature",geometry=dict(type="Point",coordinates=[r["longitude"],r["latitude"]]),properties=r)


def as_geojson(path,rows):
    path.write_text(json.dumps(dict(type="FeatureCollection",features=[feature(r) for r in rows]),
                               ensure_ascii=False,separators=(",",":"),allow_nan=False),encoding="utf-8")


def as_gpkg(path,rows,fields,layer):
    arrays={k:pa.array([r.get(k) for r in rows],type=pa.float64() if k in REAL else pa.string()) for k in fields}
    arrays["geom"]=pa.array([Point(r["longitude"],r["latitude"]).wkb for r in rows],type=pa.binary())
    pyogrio.write_arrow(pa.table(arrays),path,driver="GPKG",layer=layer,geometry_type="Point",
                        geometry_name="geom",crs="EPSG:4326")
    with closing(sqlite3.connect(path)) as db:
        if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("Invalid GeoPackage")


def verify(path,rows,geo):
    csv_rows=read_csv(path/"business_locations.csv")
    features=read_json(path/"business_locations.geojson")["features"]
    info,table=pyogrio.read_arrow(path/"business_locations.gpkg")
    assert info["crs"]=="EPSG:4326"
    assert len(rows)==len(csv_rows)==len(features)==table.num_rows
    assert len(set(r["record_id"] for r in rows))==len(rows)
    for r,c,f,g in zip(rows,csv_rows,features,table.to_pylist(),strict=True):
        assert meaningful(r["business_name"]) and r["source_dataset"] and r["source_url"] and r["source_record_id"]
        assert r["verification_status"] in "ABC"
        assert not r["tax_code"] or tax(r["tax_code"])==r["tax_code"]
        xy=[r["longitude"],r["latitude"]]
        ward,problem=geo.locate(xy)
        assert problem is None and (r["ward_code"],r["ward_name"])==(ward["ward_code"],ward["ward_name"])
        assert f["geometry"]["coordinates"]==xy and f["properties"]==r
        point=from_wkb(g.pop(info["geometry_name"]))
        assert [point.x,point.y]==xy
        assert all(g[k]==v and c[k]==("" if v is None else str(v)) for k,v in r.items())
    return dict(rows_checked=len(rows),csv_geojson_gpkg_property_or_geometry_mismatches=0,
                invalid_accepted_coordinates=0,ambiguous_accepted_wards=0,missing_accepted_provenance=0,
                gpkg_integrity="ok",crs=info["crs"])


def write_outputs(out,rows,unresolved,rejected,pairs,linked,inputs,geo,old,pois):
    save_csv(out/"business_locations.csv",rows,FIELDS)
    as_geojson(out/"business_locations.geojson",rows)
    as_gpkg(out/"business_locations.gpkg",rows,FIELDS,"business_locations")
    validated=verify(out,rows,geo)
    entity_rows={}
    for r in rows:
        if not r["enterprise_id"]:
            continue
        e=entity_rows.setdefault(r["enterprise_id"],{k:r[k] for k in
                  ("enterprise_id","legal_company_name","tax_code","registry_source","evidence_date")})
        e.update(record_id=r["enterprise_id"],business_name=r["legal_company_name"],location_type="registered_enterprise",
                 verification_status="A",source_dataset="Registration disclosure",source_record_id=r["tax_code"])
        e["linked_location_ids"]="|".join(filter(None,[e.get("linked_location_ids"),r["record_id"]]))
    save_csv(out/"enterprises.csv",entity_rows.values(),"""record_id enterprise_id business_name legal_company_name tax_code
location_type verification_status source_dataset source_record_id registry_source evidence_date linked_location_ids
longitude latitude ward_code ward_name legal_status""".split())
    save_csv(out/"unresolved_records.csv",unresolved,REVIEW)
    save_csv(out/"rejected_records.csv",rejected,REVIEW)
    save_csv(out/"duplicate_candidates.csv",pairs,PAIR)
    linkfields=["input_set","source_record_id","related_record_id","method"]
    save_csv(out/"source_links.csv",[dict(zip(linkfields,t)) for t in linked],linkfields)
    # Each accepted site originating from the POI layer overlaps that layer by design.
    by_url={r["source_url"]:r for r in rows}
    overlaps=[]
    for f in pois:
        p=f["properties"]
        if p["source_url"] in by_url:
            overlaps.append(dict(poi_url=p["source_url"],record_id=by_url[p["source_url"]]["record_id"],method="same_typed_osm_object"))
    osm_urls={r["record_id"]:r["source_url"] for r in rows if r["source_dataset"]=="OpenStreetMap"}
    poi_urls={f["properties"]["source_url"] for f in pois}
    surviving={r["record_id"] for r in rows}
    for p in pairs:
        for a,b in (("left_id","right_id"),("right_id","left_id")):
            if osm_urls.get(p[a]) in poi_urls and p[b] in surviving:
                overlaps.append(dict(poi_url=osm_urls[p[a]],record_id=p[b],method=p["method"]))
    save_csv(out/"poi_overlap.csv",overlaps,["poi_url","record_id","method"])
    missing={k:sum(r[k] in (None,"") for r in rows) for k in FIELDS}
    baseline=read_json(INPUT/"v6_audit.json")["baseline"]
    wards=counts(rows,"ward_code")
    current_ids={r["record_id"] for r in rows}
    ward_table=[dict(ward_code=w["ward_code"],ward_name=w["ward_name"],before=baseline["ward_counts"].get(w["ward_code"],0),
                     after=wards.get(w["ward_code"],0)) for w in geo.wards]
    save_csv(out/"ward_coverage.csv",ward_table,["ward_code","ward_name","before","after"])
    source_dates=sorted(r["source_updated_at"] for r in rows if r["source_updated_at"])
    manifest=read_json(INPUT/"collection.json")
    assert manifest["rows"]==inputs["Overture bbox"]
    report=dict(source_inputs=dict(inputs),total_source_observations=sum(inputs.values()),supporting_registration_documents=len(read_csv(INPUT/"registration_evidence.csv")),
      total_accepted=len(rows),total_linked_observations=len(linked),total_unresolved=len(unresolved),total_rejected=len(rejected),
      duplicate_candidate_pairs=len(pairs),duplicate_candidate_methods=counts(pairs,"method"),
      within_poi_layer_same_object=sum(r["method"]=="same_typed_osm_object" for r in overlaps),cross_layer_links=len(overlaps),
      review_reasons=counts(unresolved,"reason"),rejection_reasons=counts(rejected,"reason"),
      linked_by_method=dict(Counter(r[-1] for r in linked)),accepted_by_level=counts(rows,"verification_status"),
      supporting_site_documents=len(read_csv(INPUT/"site_evidence.csv")),registered_entities=len(entity_rows),industry_groups=counts(rows,"industry_group"),industry_distribution=counts(rows,"industry"),source_distribution=counts(rows,"source_dataset"),
      location_types=counts(rows,"location_type"),address_detail=counts(rows,"address_detail"),missing_fields=missing,
      tax_code_availability=dict(count=len(rows)-missing["tax_code"],fraction=(len(rows)-missing["tax_code"])/len(rows)),
      wards_covered=len(wards),wards_total=len(geo.wards),ward_counts=wards,
      zero_coverage_wards=[w for w in ward_table if not w["after"]],admin_assignment_rate=1,coordinate_validity_rate=1,
      geocoding=dict(attempts=0,successful=0,success_rate=None,blocker="No authorized WeMap geocoding credential in the project or environment"),
      freshness=dict(release=manifest["release"],acquisition_dates=counts(rows,"collected_at"),provider_update_min=source_dates[0] if source_dates else None,
                     provider_update_max=source_dates[-1] if source_dates else None,provider_update_missing=missing["source_updated_at"]),
      comparison=dict(retained_site_ids=len(current_ids & old.keys()),new_site_ids=len(current_ids-old.keys()),
                      v6_sites_now_excluded=sorted(old.keys()-current_ids)),
      validation=validated,baseline=baseline,collection_bbox=manifest["bbox"])
    save_json(out/"data_quality_report.json", report)
