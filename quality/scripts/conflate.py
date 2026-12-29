"""Resolve only unique, strongly supported pairs and retain the evidence edges."""
import json
from collections import Counter
from common import key


def resolve(rows, pairs, links, baseline):
    eligible=[]
    for p in pairs:
        a,b=(rows[p[k]] for k in ("left_id","right_id"))
        if key(a["business_name"])!=key(b["business_name"]) or a["ward_code"]!=b["ward_code"] or a["industry"]!=b["industry"]:
            continue
        if a["tax_code"] and b["tax_code"] and a["tax_code"]!=b["tax_code"]:
            continue
        if a["address_detail"]=="source_freeform" and b["address_detail"]=="source_freeform" and key(a["address"])!=key(b["address"]):
            continue
        sources={a["source_dataset"],b["source_dataset"]}
        if len(sources)==2 and p["distance_m"]<=20:
            ov=a if a["source_dataset"]=="Overture Places" else b
            origin={str(s.get("dataset")).lower() for s in json.loads(ov["source_details"]) if not s.get("property")}
            if origin and origin <= {"meta","microsoft"}:
                eligible.append((p,"same_name_industry_ward_independent_sources_20m"))
        elif sources=={"Overture Places"} and p["distance_m"]<=5 and a["address_detail"]=="source_freeform" and key(a["address"])==key(b["address"]):
            eligible.append((p,"same_name_category_address_5m"))
    multiplicity=Counter(i for p,_ in eligible for i in (p["left_id"],p["right_id"]))
    aliases={}
    for p,method in eligible:
        a,b=(rows.get(p[k]) for k in ("left_id","right_id"))
        if a is None or b is None or max(multiplicity[a["record_id"]],multiplicity[b["record_id"]])>1:
            continue
        primary,secondary=sorted((a,b),key=lambda r:(r["source_dataset"]!="OpenStreetMap",r["record_id"] not in baseline,r["record_id"]))
        if primary["category"]!=secondary["category"] and method=="same_name_category_address_5m":
            continue
        if method.startswith("same_name_industry") and primary["verification_status"]=="C":
            primary.update(verification_status="B",supplementary_id=secondary["record_id"],
                           supplementary_source="https://explore.overturemaps.org/#id="+secondary["source_record_id"])
        links.append(("Overture bbox",secondary["source_record_id"],primary["record_id"],method))
        aliases[secondary["record_id"]]=primary["record_id"]
        del rows[secondary["record_id"]]
        p.update(decision="merge_into_"+primary["record_id"])
    return aliases
