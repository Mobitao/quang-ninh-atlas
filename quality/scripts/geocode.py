"""Optional address queue for a separately licensed Openmap.vn forward-geocoding account."""
import csv
import json
import os
import sys
import time
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from common import Geography, QUALITY, address, read_csv

URL="https://mapapis.openmap.vn/v1/geocode/forward"
FIELDS="source_record_id query provider queried_at status candidate_count returned_label longitude latitude ward_code ward_name provider_confidence".split()


def main():
    token=os.environ.get("OPENMAP_GEOCODING_KEY")
    if not token:
        raise SystemExit("No Openmap.vn geocoding credential supplied. Zero requests sent.")
    delay=float(os.environ.get("GEOCODING_INTERVAL_SECONDS","2"))
    if delay<=0:
        raise ValueError("Use a positive interval supported by your account")
    geo=Geography()
    out=QUALITY/"geocoding_review.csv"
    done={(r["source_record_id"],r["query"]) for r in read_csv(out)} if out.exists() else set()
    with out.open("a",newline="",encoding="utf-8-sig") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS)
        if not out.stat().st_size:
            w.writeheader()
        for c in read_csv(QUALITY/"unresolved_records.csv"):
            query=address(c["address"])
            if c["input_set"]!="V6 catalogue" or c["longitude"] or not query or (c["source_record_id"],query) in done:
                continue
            params=urlencode(dict(text=query,size=3,admin_v2="true",apikey=token))
            row=dict(source_record_id=c["source_record_id"],query=query,provider="Openmap.vn",
                     queried_at=datetime.now(timezone.utc).isoformat())
            try:
                with urlopen(URL+"?"+params,timeout=30) as response:
                    result=json.load(response)
            except HTTPError as e:
                raise SystemExit(f"Provider returned HTTP {e.code}. Batch stopped. Completed rows are saved.") from None
            except (URLError,TimeoutError,ValueError):
                raise SystemExit("Provider unavailable or unreadable. Completed rows are saved.") from None
            if result.get("errors") or not isinstance(result.get("features"),list):
                raise SystemExit("Provider returned an unsuccessful response. Batch stopped.")
            hits=result["features"]
            row["candidate_count"]=len(hits)
            row["status"]="no_match" if not hits else "ambiguous" if len(hits)>1 else "requires_premise_review"
            if len(hits)==1:
                hit=hits[0]
                xy=(hit.get("geometry") or {}).get("coordinates")
                ward,why=geo.locate(xy)
                p=hit.get("properties") or {}
                row.update(returned_label=p.get("label"),provider_confidence=p.get("confidence"))
                if isinstance(xy,list) and len(xy)==2:
                    row.update(longitude=xy[0],latitude=xy[1])
                if why:
                    row["status"]=why
                else:
                    row.update(ward_code=ward["ward_code"],ward_name=ward["ward_name"])
            w.writerow(row)
            f.flush()
            time.sleep(delay)


if __name__=="__main__":
    main()
