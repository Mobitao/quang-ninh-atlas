import csv
import json
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path

from shapely import Point, STRtree, prepare
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
QUALITY = ROOT / "quality"
INPUT = QUALITY / "inputs"
EXPORT = ROOT / "GIS/03_Export"
RAW = ROOT / "GIS/01_Raw"
PROCESSED = ROOT / "GIS/02_Processed"
RELEASE = "2026-12-16.0"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")


def save_csv(path, rows, fields):
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def clean(value):
    if value is None:
        return None
    s = " ".join(unicodedata.normalize("NFC", str(value)).split()).strip(" ,;")
    return None if s.casefold() in {"", "null", "none", "n/a", "unnamed", "unknown"} else s


def key(s):
    s = unicodedata.normalize("NFKD", (clean(s) or "").casefold().replace("đ","d"))
    return " ".join(re.findall(r"[^\W_]+", "".join(c for c in s if not unicodedata.combining(c))))


def address(s):
    s = clean(s)
    if not s or "gan khong gian" in key(s):
        return None
    return ", ".join(v for x in s.split(",") if (v := clean(x)))


def tax(s):
    s = re.sub(r"\s+", "", clean(s) or "")
    match = re.fullmatch(r"([0-9]{10})(?:-?([0-9]{3}))?", s)
    if not match:
        return None
    return "-".join(x for x in match.groups() if x)


GENERIC = set("""nha|toi|an vat|cafe|coffee|coffee shop|restaurant|hotel|shop|market|bakery|atm|gas station|bicycle shop|internet cafe|nha hang|nha nghi|khach san|cua hang|quan an|tap hoa|cong ty|nha toi|my home|home|nha rieng|nha o|cua hang gach da|nha phan phoi gach men|nha thuoc|pharmacy|benh vien|tram xang|karaoke|quan ca phe|spa|salon|phong kham|quan nuoc|quan bia|grocery store|abandoned building""".split("|"))


def meaningful(s):
    n = key(s)
    if len(n.replace(" ","")) < 3 or not any(c.isalpha() for c in n) or n in GENERIC:
        return False
    if re.match(r"^(xa|phuong|thi tran|nga ba|nga tu|thon|uy ban|ubnd|tru so ubnd|cong an|nha van hoa|khu cong nghiep|cum cong nghiep|quang truong|cua khau|tram khi tuong|trung tam to chuc hoi nghi|khu pho)\b", n):
        return False
    return not re.search(r"\b(closed permanently|abandoned|da dong cua|nha cua toi)\b",n)


def coords(xy):
    return (isinstance(xy,(tuple,list)) and len(xy)==2 and
            all(isinstance(x,(float,int)) and not isinstance(x,bool) and math.isfinite(x) for x in xy)
            and -180 <= xy[0] <= 180 and -90 <= xy[1] <= 90)


class Geography:
    def __init__(self):
        fs = read_json(EXPORT/"quang_ninh_wards_population.geojson")["features"]
        self.wards = [f["properties"] for f in fs]
        self.polys = [shape(f["geometry"]) for f in fs]
        self.tree = STRtree(self.polys)
        self.province = shape(read_json(EXPORT/"quang_ninh_city_boundary.geojson")["features"][0]["geometry"])
        prepare(self.province)

    def locate(self, xy):
        if not coords(xy):
            return None, "invalid_coordinates"
        p = Point(xy)
        hits = self.tree.query(p, predicate="intersects")
        if len(hits) == 0:
            return None, "outside_ward_coverage"
        if len(hits) != 1 or not self.polys[hits[0]].contains(p):
            return None, "ambiguous_ward_boundary"
        if not self.province.covers(p):
            return self.wards[hits[0]], "province_ward_disagreement"
        return self.wards[hits[0]], None


def counts(rows, field):
    return dict(sorted(Counter(r.get(field) or "(missing)" for r in rows).items()))
