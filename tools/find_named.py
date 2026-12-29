"""Tim doi tuong OSM co ten chua tu khoa (cua khau, cang, dao, cho) trong Quang Ninh."""
import json, time
from pathlib import Path
import osmium
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parent.parent
PBF = Path(r'C:\Users\QUYEN\work\market-research\data\raw\vietnam.osm.pbf')
prov = shape(json.loads((ROOT / 'GIS/03_Export/quang_ninh_city_boundary.geojson').read_text(encoding='utf-8-sig'))['features'][0]['geometry'])
wards = json.loads((ROOT / 'GIS/03_Export/quang_ninh_wards_population.geojson').read_text(encoding='utf-8-sig'))['features']
wg = [shape(w['geometry']).buffer(0) for w in wards]
tree = STRtree(wg)
X0, Y0, X1, Y1 = prov.bounds
BOX = (X0 - 0.02, Y0 - 0.02, X1 + 0.02, Y1 + 0.02)
KW = ['cửa khẩu', 'cảng cái lân', 'cô tô', 'quan lạn', 'cái rồng', 'hoành mô', 'bắc luân', 'vân đồn', 'bạch đằng', 'yên tử', 'ngọa vân', 'tiên yên']
KEEP_TAGS = ('place', 'amenity', 'tourism', 'harbour', 'industrial', 'man_made', 'barrier', 'natural', 'leisure', 'aeroway', 'historic')

hits = {}
_H = None


class H(osmium.SimpleHandler):
    def check(self, oid, lon, lat, tags, ptype):
        if not (BOX[0] <= lon <= BOX[2] and BOX[1] <= lat <= BOX[3]):
            return
        name = (tags.get('name') or '').strip()
        low = name.lower()
        if not any(k in low for k in KW):
            return
        key = (name, round(lon, 4), round(lat, 4))
        if key in hits:
            return
        info = {t: tags.get(t) for t in KEEP_TAGS if tags.get(t)}
        if not info:
            return
        hits[key] = {'id': f'{ptype}/{oid}', 'name': name, 'lon': round(lon, 6), 'lat': round(lat, 6), 'tags': info}

    def node(self, n):
        if n.tags and ('name' in n.tags) and n.location.valid():
            self.check(n.id, n.location.lon, n.location.lat, n.tags, 'node')

    def way(self, w):
        if w.tags and 'name' in w.tags:
            pts = [(n.location.lon, n.location.lat) for n in w.nodes if n.location.valid()]
            if len(pts) >= 3 and any(n.tags.get(k) for k in ('place', 'tourism', 'harbour', 'amenity', 'natural', 'leisure', 'barrier')):
                self.check(w.id, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), w.tags, 'way')


t0 = time.time()
_H = H()
fp = osmium.FileProcessor(str(PBF)).with_filter(osmium.filter.KeyFilter('name', 'place', 'amenity', 'tourism', 'harbour', 'natural', 'leisure', 'barrier')).with_locations()
for o in fp:
    if o.is_node():
        loc = o.location
        if loc is not None and loc.valid() and 'name' in o.tags:
            _H.check(o.id, loc.lon, loc.lat, dict(o.tags), 'node')
    elif o.is_way():
        tags = o.tags
        if 'name' in tags and any(tags.get(k) for k in ('place', 'tourism', 'harbour', 'amenity', 'natural', 'leisure', 'barrier')):
            pts = []
            for nd in o.nodes:
                l = nd.location
                if l is not None and l.valid():
                    pts.append((l.lon, l.lat))
            if len(pts) >= 3:
                _H.check(o.id, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), dict(tags), 'way')

out = []
for k, r in hits.items():
    pt = Point(r['lon'], r['lat'])
    if not prov.contains(pt):
        continue
    idx = tree.query(pt, predicate='intersects')
    r['ward'] = wards[int(idx[0])]['properties']['ward_name'] if len(idx) else ''
    out.append(r)
(ROOT / 'data/work/heritage_keywords.json').write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding='utf-8')
print('scan', round(time.time() - t0, 1), 's; hits', len(out))
for r in sorted(out, key=lambda x: x['name']):
    print(f"  {r['name'][:44]:46s} {r['lon']},{r['lat']} | {json.dumps(r['tags'], ensure_ascii=False)[:90]} | {r['ward']}")
