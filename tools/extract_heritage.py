"""Boc dia danh (heritage) tu OSM Viet Nam trong ranh gioi Quang Ninh.

Tags: tourism, historic, natural, heritage, man_made, leisure, amenity=place_of_worship.
Ket qua: data/work/heritage_osm.json  [{name, group, kind, lon, lat, ward, tags}]
"""
import json, sys, time
from pathlib import Path
import osmium
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parent.parent
PBF = ROOT.parent.parent / 'data/raw/vietnam.osm.pbf'
if not PBF.exists():
    PBF = Path(r'C:\Users\QUYEN\work\market-research\data\raw\vietnam.osm.pbf')
WORK = ROOT / 'data/work'
WORK.mkdir(exist_ok=True)

wards = json.loads((ROOT / 'GIS/03_Export/quang_ninh_wards_population.geojson').read_text(encoding='utf-8-sig'))['features']
wgeoms = [shape(w['geometry']).buffer(0) for w in wards]
wnames = [w['properties']['ward_name'] for w in wards]
wcode = [str(w['properties']['ward_code']) for w in wards]
tree = STRtree(wgeoms)
prov = shape(json.loads((ROOT / 'GIS/03_Export/quang_ninh_city_boundary.geojson').read_text(encoding='utf-8-sig'))['features'][0]['geometry'])
XMIN, YMIN, XMAX, YMAX = prov.bounds
BOX = (XMIN - 0.02, YMIN - 0.02, XMAX + 0.02, YMAX + 0.02)

KEYS = ['tourism', 'historic', 'natural', 'heritage', 'man_made', 'leisure', 'amenity', 'name']
SKIP_NATURAL = {'tree', 'peak_bag'}


def classify(tags):
    t = tags.get('tourism'); h = tags.get('historic'); n = tags.get('natural'); m = tags.get('man_made'); l = tags.get('leisure'); a = tags.get('amenity')
    if t in ('attraction', 'museum', 'viewpoint', 'artwork', 'theme_park', 'zoo', 'gallery'):
        return ('Di sản, danh thắng' if t in ('attraction', 'museum', 'gallery') else 'Du lịch, tham quan', 'tourism:' + t)
    if h:
        return 'Di tích lịch sử – văn hoá', 'historic:' + h
    if n in ('cave_entrance', 'beach', 'bay', 'peak', 'spring', 'waterfall', 'cape', 'island'):
        return 'Thiên nhiên', 'natural:' + n
    if m == 'lighthouse':
        return 'Thiên nhiên', 'man_made:lighthouse'
    if a == 'place_of_worship':
        rel = tags.get('religion') or ''
        return ('Tâm linh' if rel in ('buddhist', 'taoist', 'folk', '') else 'Tâm linh'), 'amenity:place_of_worship' + ((':' + rel) if rel else '')
    if l in ('park', 'nature_reserve', 'garden'):
        return 'Thiên nhiên', 'leisure:' + l
    if tags.get('heritage'):
        return 'Di sản, danh thắng', 'heritage'
    return None


class H(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.rows = []

    def _add(self, oid, lon, lat, tags, ptype):
        if not (BOX[0] <= lon <= BOX[2] and BOX[1] <= lat <= BOX[3]):
            return
        name = (tags.get('name') or tags.get('name:vi') or '').strip()
        if not name:
            return
        c = classify(tags)
        if not c:
            return
        self.rows.append({'id': f'{ptype}/{oid}', 'name': name, 'group': c[0], 'kind': c[1], 'lon': round(lon, 6), 'lat': round(lat, 6),
                          'tags': {k: tags.get(k) for k in ('tourism', 'historic', 'natural', 'religion', 'denomination', 'man_made', 'leisure', 'heritage', 'wikipedia', 'wikidata', 'website', 'start_date', 'opening_hours') if tags.get(k)}})

    def node(self, n):
        if not n.tags:
            return
        if 'tourism' not in n.tags and 'historic' not in n.tags and 'natural' not in n.tags and 'amenity' not in n.tags and 'leisure' not in n.tags and 'man_made' not in n.tags and 'heritage' not in n.tags:
            return
        if not n.location.valid():
            return
        self._add(n.id, n.location.lon, n.location.lat, n.tags, 'node')

    def way(self, w):
        if not w.tags:
            return
        if w.tags.get('amenity') == 'place_of_worship' or w.tags.get('tourism') or w.tags.get('historic'):
            pts = [(nd.location.lon, nd.location.lat) for nd in w.nodes if nd.location.valid()]
            if len(pts) >= 3:
                cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
                self._add(w.id, cx, cy, w.tags, 'way')


t0 = time.time()
fp = osmium.FileProcessor(str(PBF)).with_filter(osmium.filter.KeyFilter(*KEYS)).with_locations()
h = H()
for o in fp:
    if o.is_node():
        if 'tourism' in o.tags or 'historic' in o.tags or 'natural' in o.tags or 'amenity' in o.tags or 'leisure' in o.tags or 'man_made' in o.tags or 'heritage' in o.tags:
            loc = o.location
            if loc is not None and loc.valid():
                h._add(o.id, loc.lon, loc.lat, dict(o.tags), 'node')
    elif o.is_way():
        tags = o.tags
        if tags.get('amenity') == 'place_of_worship' or tags.get('tourism') or tags.get('historic'):
            pts = []
            for nd in o.nodes:
                l = nd.location
                if l is not None and l.valid():
                    pts.append((l.lon, l.lat))
            if len(pts) >= 3:
                h._add(o.id, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), dict(tags), 'way')
print('scan', round(time.time() - t0, 1), 's; candidates in bbox', len(h.rows), flush=True)

# loc theo ranh gioi tinh + gan xa
out = []
for r in h.rows:
    pt = Point(r['lon'], r['lat'])
    if not prov.contains(pt):
        continue
    idx = tree.query(pt, predicate='intersects')
    if not len(idx):
        continue
    i = int(idx[0])
    r['ward'] = wnames[i]; r['ward_code'] = wcode[i]
    out.append(r)
(WORK / 'heritage_osm.json').write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding='utf-8')
from collections import Counter
print('in province', len(out), Counter(r['group'] for r in out))
print('kinds', Counter(r['kind'] for r in out).most_common(12))
