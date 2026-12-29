"""Tinh bo chi tieu atlas kieu Hue cho Quang Ninh (54 xa/phuong).

Nguon: GIS/03_Export/{wards_population,pois,roads,companies}.geojson + src/labels.js (nhom POI).
Ket qua: GIS/atlas_metrics.json
"""
import json, subprocess, collections
from pathlib import Path
from shapely.geometry import shape, LineString
from shapely.strtree import STRtree
from pyproj import Geod

ROOT = Path(__file__).resolve().parent.parent
EXPORT = ROOT / 'GIS/03_Export'
GEOD = Geod(ellps='WGS84')

SRC_STREET = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'motorway_link', 'trunk_link',
              'primary_link', 'secondary_link', 'tertiary_link'}
SRC_ALLEY = {'residential', 'service', 'living_street', 'track', 'path', 'footway', 'steps', 'pedestrian', 'cycleway',
             'services', 'elevator', 'corridor'}

wards = json.loads((EXPORT / 'quang_ninh_wards_population.geojson').read_text(encoding='utf-8-sig'))['features']
pois = json.loads((EXPORT / 'quang_ninh_pois.geojson').read_text(encoding='utf-8-sig'))['features']
roads = json.loads((EXPORT / 'quang_ninh_roads.geojson').read_text(encoding='utf-8-sig'))['features']
companies = json.loads((EXPORT / 'quang_ninh_companies.geojson').read_text(encoding='utf-8-sig'))['features']

# nhom POI: doc labels.js qua node
js = """
const fs=require('fs');const code=fs.readFileSync(process.argv[1],'utf8');
const {poiGroups}=new Function(code+'; return {poiGroups};')();
console.log(JSON.stringify(poiGroups));
"""
poiGroups = json.loads(subprocess.run(['node', '-e', js, str(ROOT / 'src/labels.js')], capture_output=True, text=True, check=True).stdout)
GROUPS = sorted(set(poiGroups.values()))
GID = {g: 'g%02d' % i for i, g in enumerate(GROUPS)}
print('groups', len(GROUPS), GROUPS)

# POI group counts per ward
gcount = collections.defaultdict(lambda: collections.Counter())
poi_total = collections.Counter()
for p in pois:
    pr = p['properties']
    code = str(pr['ward_code'])
    poi_total[code] += 1
    gcount[code][poiGroups.get(pr['category'], 'Tiện ích và cộng đồng')] += 1

# company counts per ward
ccount = collections.Counter(str(c['properties']['ward_code']) for c in companies)

# road km per ward, split by class
wgeoms = [shape(w['geometry']).buffer(0) for w in wards]
wcode = [str(w['properties']['ward_code']) for w in wards]
lines = []
meta = []
for f in roads:
    hw = f['properties']['highway']
    if hw in ('construction', 'proposed'):
        continue
    geom_line = shape(f['geometry'])
    if geom_line.is_empty:
        continue
    lines.append(geom_line)
    meta.append(hw)
tree = STRtree(lines)
street = collections.Counter(); alley = collections.Counter(); other = collections.Counter()
for i, (code, geom) in enumerate(zip(wcode, wgeoms)):
    for j in tree.query(geom):
        g = lines[int(j)]
        if not g.intersects(geom):
            continue
        clipped = g.intersection(geom)
        if clipped.is_empty:
            continue
        km = abs(GEOD.geometry_length(clipped)) / 1000
        hw = meta[int(j)]
        if hw in SRC_STREET:
            street[code] += km
        elif hw in SRC_ALLEY:
            alley[code] += km
        else:
            other[code] += km

rows = []
for w in wards:
    pr = w['properties']; code = str(pr['ward_code'])
    groups = [{'id': GID[g], 'name': g, 'count': int(gcount[code].get(g, 0))} for g in GROUPS]
    total = sum(g['count'] for g in groups)
    leader = max(groups, key=lambda g: (g['count'], -ord(g['name'][0])))
    present = sum(1 for g in groups if g['count'] > 0)
    rows.append({
        'code': code, 'name': pr['ward_name'], 'kind': 'Đặc khu' if pr['ward_name'].startswith('Đặc khu') else pr['ward_name'].split()[0],
        'population': int(pr['avg_population_2025_preliminary']), 'areaKm2': pr['areaKm2'],
        'pois': int(poi_total[code]), 'companies': int(ccount[code]),
        'streetKm': round(street[code], 3), 'alleyKm': round(alley[code], 3), 'otherKm': round(other[code], 3),
        'roadsKm': round(street[code] + alley[code] + other[code], 3),
        'groups': groups, 'sector': leader['name'] if total and leader['count'] > 0 else None,
        'sectorShare': round(leader['count'] / total * 100, 1) if total else None,
        'coverage': round(present / len(GROUPS) * 100, 1), 'gaps': [g['name'] for g in groups if g['count'] == 0],
    })

out = {
    'generated_from': 'GIS/03_Export (Quang Ninh v7)',
    'groups': [{'id': GID[g], 'name': g} for g in GROUPS],
    'classification_rule': {
        'street': sorted(SRC_STREET), 'alley': sorted(SRC_ALLEY),
        'note': 'street = motorway..tertiary/unclassified (+link); alley = residential, service, living_street, track, path, footway, steps, pedestrian, cycleway, services, elevator, corridor; construction/proposed excluded; WGS84 geodesic length clipped to ward; boundary lines may count in both wards.',
        'name_based_alley_segments': 133,
        'name_based_note': 'Chi 133/43.351 doan duong Quang Ninh co ten khop "kiet/ngo/ngach/hem" (3.888 doan co ten), qua it de do theo ten nhu ban Hue; vi vay tach theo lop highway.',
    },
    'wards': rows,
}
(ROOT / 'GIS/atlas_metrics.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
tot_street = sum(r['streetKm'] for r in rows); tot_alley = sum(r['alleyKm'] for r in rows); tot_other = sum(r['otherKm'] for r in rows)
print('rows', len(rows), 'street km', round(tot_street, 1), 'alley km', round(tot_alley, 1), 'other km', round(tot_other, 1))
print('check vs v5 road_metrics total', round(sum(json.loads((ROOT / 'GIS/road_metrics_v5.json').read_text(encoding='utf-8'))['ward_road_km'].values()), 1))
print('sample', json.dumps(rows[0], ensure_ascii=False)[:500])
