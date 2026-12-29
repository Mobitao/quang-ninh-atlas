"""Stream the pinned Overture Places release for the full extent of the supplied wards."""
from datetime import datetime, timezone
import gzip
import io
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen

import pyarrow.parquet as pq
from shapely import from_wkb
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
INPUT = ROOT / "quality/inputs"
RELEASE = "2026-12-16.0"
COLLECTION = f"https://stac.overturemaps.org/{RELEASE}/places/place/collection.json"
COLS = "id geometry bbox names confidence sources addresses websites operating_status basic_category taxonomy".split()


class RemoteFile(io.RawIOBase):
    def __init__(self, url, size):
        self.url, self.size, self.offset = url, size, 0

    def tell(self):
        return self.offset

    def seekable(self):
        return True

    def readable(self):
        return True

    def seek(self, offset, whence=0):
        self.offset = (0, self.offset, self.size)[whence] + offset
        return self.offset

    def read(self, n=-1):
        start = self.offset
        end = self.size if n < 0 else min(start + n, self.size)
        if end <= start:
            return b""
        req = Request(self.url, headers={"Range": f"bytes={start}-{end-1}"})
        with urlopen(req, timeout=120) as response:
            expected = f"bytes {start}-{end-1}/{self.size}"
            if response.status != 206 or response.headers.get("Content-Range") != expected:
                raise IOError("Server did not provide the requested range")
            data = response.read()
        if len(data) != end - start:
            raise IOError("Incomplete response")
        self.offset = end
        return data


def overlaps(a, b):
    return a[0] <= b[2] and b[0] <= a[2] and a[1] <= b[3] and b[1] <= a[3]


def collect():
    wards = json.loads((ROOT / "GIS/03_Export/quang_ninh_wards_population.geojson").read_text("utf-8"))
    bounds = [shape(f["geometry"]).bounds for f in wards["features"]]
    box = [min(x[0] for x in bounds), min(x[1] for x in bounds),
           max(x[2] for x in bounds), max(x[3] for x in bounds)]
    manifest = dict(collected_at=datetime.now(timezone.utc).date().isoformat(),release=RELEASE, bbox=box, collection=COLLECTION, items=[], rows=0)
    target = INPUT / "overture_bbox.ndjson.gz"
    tmp = target.with_suffix(".partial")
    with urlopen(COLLECTION, timeout=30) as response:
        links = json.load(response)["links"]
    with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=5) as out:
        for link in links:
            if link["rel"] != "item":
                continue
            with urlopen(link["href"], timeout=30) as response:
                item = json.load(response)
            asset = item["assets"]["aws"]
            groups = []
            detail = dict(item=link["href"], asset=asset["href"], bbox=item["bbox"], groups=groups)
            manifest["items"].append(detail)
            if not overlaps(item["bbox"], box):
                continue
            table = pq.ParquetFile(RemoteFile(asset["href"], asset["file:size"]), pre_buffer=True)
            paths = {table.schema.column(i).path:i for i in range(len(table.schema))}
            for i in range(table.num_row_groups):
                meta = table.metadata.row_group(i)
                stats = [meta.column(paths["bbox."+k]).statistics for k in ("xmin","ymin","xmax","ymax")]
                if all(s and s.has_min_max for s in stats):
                    if not overlaps([stats[0].min,stats[1].min,stats[2].max,stats[3].max], box):
                        continue
                groups.append(i)
                print("Reading", item["id"], "group", i, flush=True)
                for batch in table.iter_batches(row_groups=[i], columns=COLS, batch_size=2048, use_threads=False):
                    for row in batch.to_pylist():
                        b = row["bbox"]
                        if not b or not overlaps([b[k] for k in ("xmin","ymin","xmax","ymax")],box):
                            continue
                        g = from_wkb(row.pop("geometry"))
                        if g.geom_type == "Point" and not g.is_empty:
                            row["coordinates"] = [g.x, g.y]
                            out.write(json.dumps(row, ensure_ascii=False, default=str, separators=(",",":"))+"\n")
                            manifest["rows"] += 1
    os.replace(tmp,target)
    (INPUT/"collection.json").write_text(json.dumps(manifest,indent=2),encoding="utf-8")
    print("Saved", manifest["rows"], "source points")


if __name__ == "__main__":
    collect()
