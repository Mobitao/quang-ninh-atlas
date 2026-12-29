from pathlib import Path
import json, hashlib, csv
from shapely.geometry import shape
from shapely.ops import unary_union
from pyproj import Geod
from shapely.geometry.polygon import orient
b=Path(__file__).resolve().parents[1]
e=b/'GIS/03_Export'
def read(p):return json.loads(p.read_text(encoding='utf-8'))
wards=read(e/'quang_ninh_wards_population.geojson')
original=read(b/'quality/inputs/original_quang_ninh_wards_population.geojson')
city=read(e/'quang_ninh_city_boundary.geojson')
atlas=read(b/'GIS/atlas_metrics.json')
w=wards['features'];old=original['features']
assert len(w)==len(old)==54
assert all(f['geometry']==o['geometry'] and f['properties']['areaKm2']==o['properties']['areaKm2'] for f,o in zip(w,old))
g=[shape(f['geometry']) for f in w]
assert all(x.is_valid and not x.is_empty for x in g)
u=unary_union(g)
assert u.equals(shape(city['features'][0]['geometry']))
geod=Geod(ellps='WGS84')
def area(g):
    if g.geom_type=='Polygon':return abs(geod.geometry_area_perimeter(orient(g,sign=1))[0])/1e6
    return sum(area(x) for x in g.geoms) if hasattr(g,'geoms') else 0
assert abs(area(u)-sum(map(area,g)))<1e-5
by={a['code']:a for a in atlas['wards']}
for f,geom in zip(w,g):
    p=f['properties'];a=by[p['ward_code']]
    assert p['areaKm2']==a['areaKm2']
    assert abs(p['geometryAreaKm2']-area(geom))<1e-6 and a['geometryAreaKm2']==p['geometryAreaKm2']
assert abs(city['features'][0]['properties']['geometryAreaKm2']-area(u))<1e-6
m=read(b/'GIS/road_metrics_v5.json')
for name,digest in m['source_sha256'].items():assert hashlib.sha256((e/name).read_bytes()).hexdigest()==digest
with (b/'quality/area_comparison.csv').open(encoding='utf-8-sig') as f:assert len(list(csv.DictReader(f)))==54
aliases=read(b/'V21_aliases.json')
assert len(aliases)==6
assert len([a for a in aliases if a[1]=='overture-b9f0738b-41fd-442f-9f2d-12fa29dce376' and a[2]=='overture-7293288c-8b8a-4731-a686-36ab47236010'])==1
assert sum(x['companies'] for x in atlas['wards'])==5038
for name in ('city','wards','roads','pois','companies','groupMap','links','types','aliasMap','app'):
    assert (b/'data/runtime'/f'{name}.js').is_file()
assert (b/'index.html').stat().st_size<500_000
print('PASS: 54 valid unchanged ward geometries, original area retained, geodesic area parity, province equals ward union, road input hashes, six aliases, Atlas counts, runtime files, HTML size')
