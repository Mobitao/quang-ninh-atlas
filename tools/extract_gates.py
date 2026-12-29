"""Boc them co so ha tang / dia danh diem: place=island, aeroway=aerodrome, harbour, man_made=pier (co ten) trong Quang Ninh."""
import json, time
from pathlib import Path
import osmium
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parent.parent
PBF = Path(r'C:\Users\QUYEN\work\market-research\data\raw\vietnam.osm.pbf')
wards = json.loads((ROOT / 'GIS/03_Export/quang_ninh_wards_population.geojson').read_text(encoding='utf-8-sig'))['features']
prov = shape(json.loads((ROOT / 'GIS/03_Export/quang_ninh_city_boundary.geojson').read_text(encoding='utf-8-sig'))['features'][0]['geometry'])
wgeoms = [shape(w['geometry']).buffer(0) for w in wards]
tree = STRtree(wgeoms)
XMIN, YMIN, XMAX, YMAX = prov.bounds
BOX = (XMIN - 0.02, YMIN - 0.02, XMAX + 0.02, YMAX + 0.02)
KEYS = ['place', 'aeroway', 'harbour', 'man_made', 'amenity', 'name', 'seamark:type']
rows = []


class H(osmium.SimpleHandler):
    def _take(self, oid, lon, lat, tags, ptype):
        if not (BOX[0] <= lon <= BOX[2] and BOX[1] <= lat <= BOX[3]):
            return
        name = (tags.get('name') or '').strip()
        if not name:
            return
        t = tags
        if t.get('place') == 'island':
            kind = 'place:island'
        elif t.get('aeroway') in ('aerodrome', 'helipad', 'terminal'):
            kind = 'aeroway:' + t.get('aeroway')
        elif t.get('harbour'):
            kind = 'harbour'
        elif t.get('amenity') in ('ferry_terminal', 'marketplace'):
            kind = 'amenity:' + t.get('amenity')
        elif t.get('man_made') in ('pier', 'lighthouse') or (t.get('seamark:type') or '').startswith('harbour'):
            kind = 'man_made:' + (t.get('man_made') or 'seamark')
        else:
            return
        rows.append({'id': f'{ptype}/{oid}', 'name': name, 'kind': kind, 'lon': round(lon, 6), 'lat': round(lat, 6)})

    def node(self, n):
        if n.tags and n.location.valid():
            self._take(n.id, n.location.lon, n.location.lat, n.tags, 'node')

    def way(self, w):
        if not w.tags:
            return
        if w.tags.get('aeroway') or w.tags.get('harbour') or w.tags.get('amenity') == 'ferry_terminal':
            pts = [(n.location.lon, n.location.lat) for n in w.nodes if n.location.valid()]
            if pts:
                self._take(w.id, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), w.tags, 'way')


t0 = time.time()
fp = osmium.FileProcessor(str(PBF)).with_filter(osmium.filter.KeyFilter(*KEYS)).with_locations()
for o in fp:
    if o.is_node():
        loc = o.location
        if loc is not None and loc.valid():
            H()._take(o.id, loc.lon, loc.lat, dict(o.tags), 'node')
    elif o.is_way():
        tags = o.tags
        if tags.get('aeroway') or tags.get('harbour') or tags.get('man_made') in ('pier', 'lighthouse') or tags.get('amenity') == 'ferry_terminal':
            pts = []
            for nd in o.nodes:
                l = nd.location
                if l is not None and l.valid():
                    pts.append((l.lon, l.lat))
            if pts and (tags.get('aeroway') or tags.get('harbour') or tags.get('amenity') == 'ferry_terminal'):
                H()._take(o.id, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), dict(tags), 'way')

out = []
seen = set()
for r in rows:
    if r['id'] in seen:
        continue
    seen.add(r['id'])
    pt = Point(r['lon'], r['lat'])
    if not prov.contains(pt):
        continue
    idx = tree.query(pt, predicate='intersects')
    r['ward'] = wards[int(idx[0])]['properties']['ward_name'] if len(idx) else ''
    out.append(r)
(ROOT / 'data/work/heritage_gates.json').write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding='utf-8')
from collections import Counter
print('scan', round(time.time() - t0, 1), 's; features', len(out), Counter(r['kind'] for r in out).most_common(8))
kw = ('Cô Tô', 'Quan Lạn', 'Cái Lân', 'Móng Cái', 'Vân Đồn', 'Hoành Mô', 'Bắc Luân', 'Hạ Long', 'Tuần Châu', 'Bãi Cháy', 'Trà Cổ')
for r in out:
    if any(k.lower() in r['name'].lower() for k in kw) and r['kind'] in ('aeroway:aerodrome', 'harbour', 'amenity:ferry_terminal', 'amenity:marketplace', 'place:island'):
        print(' ', r['name'], '|', r['kind'], '|', r['lon'], r['lat'], '|', r['ward'])
