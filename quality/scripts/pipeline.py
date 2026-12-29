"""Rebuild the business database from immutable snapshots. Run from any directory."""
import gzip
import json
import math
import re
import tempfile
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from pathlib import Path

from common import (EXPORT, INPUT, QUALITY, RAW, ROOT, RELEASE, Geography, address, clean, counts,
                    key, meaningful, read_csv, read_json, save_csv, save_json, tax)
from sectors import business

FIELDS = """record_id business_name longitude latitude ward_code ward_name source_dataset source_record_id
verification_status industry industry_group category subcategory address address_detail location_type source_url collected_at
coordinate_method tax_code legal_company_name legal_status operating_status website registry_source enterprise_id
source_release source_updated_at source_confidence source_details business_name_raw industry_raw address_raw
tax_code_raw supplementary_source supplementary_id evidence_date legacy_company_id legacy_status legacy_scope
position_type notes""".split()
REVIEW = """input_set source_record_id business_name address longitude latitude ward_code source_url category
reason verification_status location_type related_record_id tax_code coordinate_method""".split()
PAIR = "left_id right_id method distance_m decision".split()
SOURCE_URL = "https://explore.overturemaps.org/"
EXPLICIT_FOOD = {"restaurant","cafe","fast_food","bar","ice_cream","nightclub"}
LODGING = {"hotel","motel","hostel","guest_house","chalet","resort"}
RETAIL_SERVICES = {"hairdresser","massage","photo"}


def poi_industry(cat):
    tag, _, value = (cat or "").partition(":")
    if tag == "shop" and value not in {"vacant","no","closed","yes"}:
        if value in RETAIL_SERVICES:
            return "Dịch vụ cá nhân"
        return {"car":"Ô tô và xe máy","travel_agency":"Du lịch và vận tải"}.get(value,"Bán lẻ và thương mại")
    if tag == "craft":
        return "Dịch vụ cá nhân" if value == "photographer" else "Sản xuất"
    if tag == "industrial" and value in {"site","shipyard","solar_panel_manufacturer","factory","water","oil","port"}:
        return "Vận tải và logistics" if value=="port" else "Sản xuất"
    if tag in {"tourism","leisure"} and value in LODGING:
        return "Lưu trú"
    if tag == "amenity":
        if value in EXPLICIT_FOOD:
            return "Ẩm thực"
        return {"fuel":"Xăng dầu","bank":"Tài chính và bảo hiểm","pharmacy":"Y tế và dược phẩm",
                "car_wash":"Dịch vụ cá nhân","car_rental":"Du lịch và vận tải","internet_cafe":"Dịch vụ cá nhân"}.get(value)
    if tag == "office":
        return {"company":"Dịch vụ doanh nghiệp","insurance":"Tài chính và bảo hiểm","telecommunication":"Viễn thông",
                "water_utility":"Dịch vụ doanh nghiệp"}.get(value)
    return None


def location_type(name, cat, position):
    n = key(name)
    if re.search(r"\b(tru so chinh|headquarters)\b",n):
        return "company_headquarters"
    if position in {"factory","port","mine"} or (cat or "").startswith("industrial:") or n.startswith(("nha may ","cang ")):
        return "operating_facility"
    if "chi nhanh" in n:
        return "branch"
    return "named_business_location"


def point_row(source, sid, name, xy, **attrs):
    r = dict.fromkeys(FIELDS)
    r.update(record_id=sid, source_dataset=source,business_name_raw=name,business_name=clean(name),
             longitude=xy[0],latitude=xy[1],verification_status="C",**attrs)
    r["location_type"] = location_type(name,r["category"],r["position_type"])
    return r


def osm_row(p, xy, poi, legacy):
    url = p["source_url"]
    m = re.fullmatch(r"https://www.openstreetmap.org/(node|way|relation)/(\d+)/?",url)
    if not m:
        raise ValueError("Invalid bundled OSM object URL")
    ident = "/".join(m.groups())
    sid = "osm-"+ident.replace("/","-")
    cat = poi.get("category") if poi else None
    name = p.get("company_name") if legacy else p.get("name")
    status = p.get("verification_status")
    if status == "matched_site_historical_operator_source":
        name = p.get("osm_name")
    label = p.get("industry") or poi_industry(cat)
    pos = p.get("position_type")
    r = point_row("OpenStreetMap",sid,name,xy,source_record_id=ident,source_url=url,
        industry=(poi_industry(label) or label),category=cat or label,subcategory=(cat or "").partition(":")[2] or None,
        address=address(p.get("raw_address")),address_raw=p.get("raw_address"),
        industry_raw=label,position_type=pos,coordinate_method=p.get("coordinate_method") or
        ("OSM node" if pos=="node" else "PointOnSurface from OSM area"),
        collected_at="2026-12-22",tax_code=tax(p.get("tax_code")),tax_code_raw=clean(p.get("tax_code")),
        supplementary_source=clean(p.get("registry_source")),supplementary_id=clean(p.get("source_record_id")),
        legacy_company_id=p.get("company_id"),legacy_status=status,legacy_scope=p.get("record_scope"),notes=clean(p.get("notes")))
    if r["address"]:
        r["address_detail"]="source_text"
    if status=="matched_name_and_area" and r["supplementary_source"]:
        r["verification_status"]="B"
    return r


def overture_row(p, old, collected_at):
    name=(p.get("names") or {}).get("primary")
    sid="overture-"+p["id"]
    taxonomy=p.get("taxonomy") or {}
    sources=p.get("sources") or []
    main=[s for s in sources if not s.get("property")]
    source_date=max((s.get("update_time") or "" for s in main), default="") or None
    a=next((a for a in (p.get("addresses") or []) if clean(a.get("freeform")) or clean(a.get("locality"))),{})
    parts=[clean(a.get(k)) for k in ("freeform","locality","region","country")]
    raw=", ".join(v for v in parts if v)
    industry=business(p,name or "")
    url=next((u for u in p.get("websites") or [] if re.match(r"^https?://",u,re.I)),None)
    r=point_row("Overture Places",sid,name,p["coordinates"],source_record_id=p["id"],source_url=SOURCE_URL,
        category=p.get("basic_category"),subcategory=taxonomy.get("primary"),industry=industry,industry_raw=(old or {}).get("industry") or p.get("basic_category"),
        address=address(raw),address_raw=raw or None,address_detail=("source_freeform" if parts[0] else "locality_only") if raw else None,
        operating_status=clean(p.get("operating_status")),website=url,source_release=RELEASE,source_updated_at=source_date,
        collected_at=collected_at,coordinate_method="Overture Places geometry (WGS84)",position_type="source_point",
        source_confidence=p.get("confidence"),source_details=json.dumps(sources,ensure_ascii=False,separators=(",",":")),
        legacy_status=(old or {}).get("verification_status"),legacy_scope=(old or {}).get("record_scope"),
        legacy_company_id=(old or {}).get("company_id"))
    if not industry:
        return r,"out_of_scope_category","reject"
    if not main or any(s.get("license")!="CDLA-Permissive-2.0" for s in sources):
        return r,"unconfirmed_source_or_license","review"
    if r["operating_status"] in {"closed","permanently_closed","temporarily_closed"}:
        return r,"source_reports_closure","reject"
    if (p.get("confidence") or 0)<.78:
        return r,"low_source_confidence","review"
    if all(abs(v-round(v,4))<1e-10 for v in p["coordinates"]):
        return r,"coarse_source_point","review"
    n=key(name)
    for pattern,sectors in (
        (r"^(nha hang|quan an|quan com|quan pho|bun cha)\b", {"Ẩm thực"}),
        (r"^(nha tho|chua|uy ban nhan dan|truong tieu hoc|truong mam non|truong trung hoc)\b", set()),
        (r"^(cua cuon|thi bang lai|lop hoc|trung tam ngoai ngu)\b", {"Xây dựng","Dịch vụ doanh nghiệp"}),
        (r"^(nha may|cong ty cong nghiep hoa chat)\b", {"Sản xuất","Công nghiệp","Dịch vụ doanh nghiệp"}),
        (r"\breview film\b",set()),
    ):
        if re.search(pattern,n) and industry not in sectors:
            return r,"name_category_conflict","review"
    return r,None,None


def item(dataset,id,name,addr,xy,ward,url,cat,why,other=None,review=False):
    return dict(input_set=dataset,source_record_id=id,business_name=name,address=addr,longitude=xy[0],
                latitude=xy[1],ward_code=ward,source_url=url,category=cat,reason=why,related_record_id=other,
                verification_status="D" if review else None,location_type="uncertain_candidate" if review else None)


def run(out):
    from publish import write_outputs
    geo = Geography()
    frozen = read_json(INPUT/"v6_locations.geojson")["features"]
    old = {f["properties"]["site_id"]:f["properties"] for f in frozen}
    pois = read_json(EXPORT/"quang_ninh_pois.geojson")["features"]
    by_url = {f["properties"]["source_url"]:f["properties"] for f in pois}
    evidence = {r["site_id"]:r for r in read_csv(INPUT/"registration_evidence.csv")}
    accepted, unresolved, rejected, pairs = {}, [], [], []
    linked = []
    inputs = Counter()
    seen = set()
    def process(dataset,r,why=None,outcome=None):
        inputs[dataset]+=1
        xy=[r["longitude"],r["latitude"]]
        ward,spatial=geo.locate(xy)
        if spatial:
            why,outcome=spatial,("reject" if spatial in {"outside_ward_coverage","invalid_coordinates"} else "review")
        if ward:
            r.update(ward_code=ward["ward_code"],ward_name=ward["ward_name"])
        if not why and not meaningful(r["business_name"]):
            why,outcome="missing_or_nondistinctive_name","review"
        if why:
            review=outcome=="review"
            (unresolved if review else rejected).append(item(dataset,r["source_record_id"],r["business_name"],r["address"],xy,
                r["ward_code"],r["source_url"],r["category"],why,review=review) | dict(tax_code=r["tax_code"],coordinate_method=r["coordinate_method"]))
            return
        if r["record_id"] in accepted:
            raise ValueError("Unexpected duplicate source identity")
        e=evidence.get(r["record_id"])
        if e:
            if key(e["legal_company_name"])!=key(r["business_name"]) or (r["tax_code"] and r["tax_code"]!=e["tax_code"]):
                raise ValueError("Conflicting operator evidence")
            r.update(verification_status="A",legal_company_name=e["legal_company_name"],registry_source=e["registry_source"],
                     enterprise_id="vn-"+e["tax_code"],tax_code=e["tax_code"],evidence_date=e["document_date"])
        accepted[r["record_id"]]=r

    for f in frozen:
        p=f["properties"]
        if p["site_id"].startswith("osm-"):
            r=osm_row(p,f["geometry"]["coordinates"],by_url.get(p["source_url"]),True)
            seen.add(r["record_id"])
            process("V6 OSM sites",r)
    for f in pois:
        p=f["properties"]
        r=osm_row(p,f["geometry"]["coordinates"],p,False)
        sid=r["record_id"]
        if sid in seen:
            inputs["V6 POIs"]+=1
            linked.append(("V6 POIs",r["source_record_id"],sid,"same_typed_osm_object"))
        else:
            process("V6 POIs",r,None if r["industry"] else "out_of_scope_category","reject")
        seen.add(sid)
    site_evidence={e["source_record_id"]:e for e in read_csv(INPUT/"site_evidence.csv")}
    collected_at=read_json(INPUT/"collection.json")["collected_at"]
    ov_ids=set()
    with gzip.open(INPUT/"overture_bbox.ndjson.gz","rt",encoding="utf-8") as h:
        for line in h:
            p=json.loads(line)
            r,why,outcome=overture_row(p,old.get("overture-"+p["id"]),collected_at)
            e=site_evidence.get(p["id"])
            if e and why in ("out_of_scope_category","low_source_confidence"):
                ward,problem=geo.locate(p["coordinates"])
                sources=p.get("sources") or []
                if not (sources and all(s.get("license")=="CDLA-Permissive-2.0" for s in sources)
                        and any(not s.get("property") for s in sources)
                        and not problem and ward["ward_code"]==e["ward_code"]
                        and key(e["business_name"])==key(r["business_name"])
                        and p.get("operating_status") not in {"closed","permanently_closed","temporarily_closed"}
                        and any(abs(x-round(x,4))>1e-10 for x in p["coordinates"])):
                    raise ValueError("Reviewed evidence no longer agrees with the source point")
                r.update(verification_status="B",industry=e["industry"],supplementary_source=e["supplementary_source"],
                         evidence_date=e["evidence_date"],notes=e["notes"])
                why,outcome=None,None
            if r["record_id"] in ov_ids:
                raise ValueError("Repeated Overture ID in source release")
            ov_ids.add(r["record_id"])
            process("Overture bbox",r,why,outcome)
    if not {sid for sid in old if sid.startswith("overture-")} <= ov_ids:
        raise ValueError("Pinned snapshot missing V6 source IDs")

    # Small geographic grid for nearby candidates. Coordinates alone never collapse businesses.
    grid=defaultdict(list)
    name_index=defaultdict(list)
    for sid,r in sorted(accepted.items(),key=lambda x:(x[0] not in old,x[0])):
        x,y=r["longitude"],r["latitude"]
        ix,iy=math.floor(x*500),math.floor(y*500)
        n=key(r["business_name"])
        for dx in (-1,0,1):
            for dy in (-1,0,1):
                for s in grid[ix+dx,iy+dy]:
                    meters=math.hypot((s["longitude"]-x)*111320*math.cos(math.radians(y)),(s["latitude"]-y)*111320)
                    if meters>120:
                        continue
                    other=key(s["business_name"])
                    same=n==other
                    fuzzy=min(len(n),len(other))>=7 and SequenceMatcher(None,n,other).ratio()>=.88
                    same_address=r["address_detail"] not in (None,"locality_only") and key(r["address"])==key(s["address"])
                    same_tax=bool(r["tax_code"] and r["tax_code"]==s["tax_code"])
                    if not (same or fuzzy or same_tax or (meters<5 and same_address and r["category"]==s["category"])):
                        continue
                    pairs.append(dict(left_id=s["record_id"],right_id=sid,method="same_tax_near" if same_tax else "same_name_near" if same else "similar_name_near" if fuzzy else "same_address_category_near",
                                      distance_m=round(meters,2),decision="retain_sites_pending_review"))
        grid[ix,iy].append(r)
        name_index[n].append(r)
    from conflate import resolve
    aliases=resolve(accepted,pairs,linked,old)
    name_index=defaultdict(list)
    for r in accepted.values():
        name_index[key(r["business_name"])].append(r)
    for c in read_csv(RAW/"companies_source_catalogue.csv"):
        dataset="V6 catalogue"
        inputs[dataset]+=1
        addr=address(c["raw_address"])
        n=key(c["company_name"])
        xy=[float(c[k]) if c[k] else None for k in ("longitude","latitude")]
        candidates=name_index[n]
        direct=[r for r in accepted.values() if r["supplementary_id"]==c["source_record_id"] and r["source_dataset"]=="OpenStreetMap"]
        pinned=[r for r in candidates if xy[0] is not None and xy[1] is not None and
                abs(xy[0]-r["longitude"])<.000001 and abs(xy[1]-r["latitude"])<.000001]
        matches=direct or pinned
        if len(matches)==1:
            linked.append((dataset,c["source_record_id"],matches[0]["record_id"],"legacy_source_id" if direct else "catalogue_name_and_existing_point"))
        else:
            nearby=[r for r in candidates if not c["ward_code"] or r["ward_code"]==c["ward_code"]]
            reason="possible_name_match" if nearby else "unconfirmed_catalogue_point" if xy[0] is not None else "address_without_geocode" if addr else "no_premise_address"
            unresolved.append(item(dataset,c["source_record_id"],c["company_name"],addr,xy,c["ward_code"] or None,c["source_url"],
                c["industry"] or None,reason,"|".join(r["record_id"] for r in nearby) or None,True))
    rows=list(accepted.values())
    labels=(ROOT/"src/labels.js").read_text("utf-8")
    groups=json.loads(re.search(r"const businessGroups = (\{.*?\});",labels,re.S)[1])
    for r in rows:
        r["industry_group"]=groups[r["industry"]]
    assert sum(inputs.values())==len(rows)+len(unresolved)+len(rejected)+len(linked)
    write_outputs(out,rows,unresolved,rejected,pairs,linked,inputs,geo,old,pois)


if __name__=="__main__":
    import shutil
    QUALITY.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=QUALITY) as tmp:
        run(Path(tmp))
        for path in Path(tmp).iterdir():
            path.replace(QUALITY/path.name)
