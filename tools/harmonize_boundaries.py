"""Harmonize display geometry; preserve original statistical attributes and provenance."""
from pathlib import Path
import json, csv, hashlib, shutil
from shapely.geometry import shape, mapping
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from pyproj import Geod
BASE=Path(__file__).resolve().parents[1]
EXPORT=BASE/'GIS/03_Export'
ARCHIVE=BASE/'quality/inputs'
WARD='quang_ninh_wards_population.geojson'
CITY='quang_ninh_city_boundary.geojson'
def read(p): return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,d): p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
for name in [WARD,CITY]:
    original=ARCHIVE/('original_'+name)
    if not original.exists(): shutil.copyfile(EXPORT/name,original)
wards=read(ARCHIVE/('original_'+WARD))
city=read(ARCHIVE/('original_'+CITY))
geod=Geod(ellps='WGS84')
def area(g):
    if g.geom_type=='Polygon': return abs(geod.geometry_area_perimeter(orient(g,sign=1))[0])/1e6
    if hasattr(g,'geoms'): return sum(area(x) for x in g.geoms)
    return 0
geoms=[shape(f['geometry']) for f in wards['features']]
assert len(geoms)==54 and all(g.is_valid and not g.is_empty for g in geoms)
union=unary_union(geoms)
assert union.is_valid and abs(sum(map(area,geoms))-area(union))<0.00001
source_geometry=shape(city['features'][0]['geometry'])
rows=[]
verified={'Phường Hồng Gai':5.00,'Phường Hạ Long':6.08}
official='https://quangninh.gov.vn/Trang/ChiTietBVGioiThieu.aspx?bvid=526'
for f,g in zip(wards['features'],geoms):
    p=f['properties']; a=p['areaKm2']; b=area(g)
    assert a>0
    p['geometryAreaKm2']=round(b,6)
    p['areaBasis']='source_statistical_attribute'
    if p['ward_name'] in verified:
        assert a==verified[p['ward_name']]
        p['areaReference']=official
    rows.append(dict(ward_code=p['ward_code'],ward_name=p['ward_name'],source_area_km2=a,geometry_area_km2=round(b,6),difference_km2=round(b-a,6),difference_percent=round((b-a)/a*100,2),official_reference=p.get('areaReference','')))
p=city['features'][0]['properties']
p.update(fullName='Tỉnh Quảng Ninh',fullNameEn='Quang Ninh Province',geometryAreaKm2=round(area(union),6),areaBasis='source_statistical_attribute',geometryBasis='union_of_54_ward_display_polygons')
city['features'][0]['geometry']=mapping(union)
for name,obj in [(WARD,wards),(CITY,city)]:
    write(EXPORT/name,obj);shutil.copyfile(EXPORT/name,BASE/'data'/name)
with (BASE/'quality/area_comparison.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
report={'ward_count':len(geoms),'valid_ward_geometries':len(geoms),'union_valid':union.is_valid,'sum_source_ward_area_km2':sum(r['source_area_km2'] for r in rows),'province_source_area_km2':p['areaKm2'],'union_area_km2':round(area(union),6),'old_province_geometry_area_km2':round(area(source_geometry),6),'old_province_symdiff_km2':round(area(union.symmetric_difference(source_geometry)),6),'new_province_symdiff_km2':0,'verified_area_sample':verified,'verified_area_reference':official,'method':'WGS84 geodesic, polygon ring orientation normalized; source attributes retained; display province dissolved from 54 unchanged ward geometries; no official boundary claimed'}
write(BASE/'quality/geometry_audit.json',report)
# Ward polygon coordinates did not change, so the previously clipped road metrics remain valid.
old=read(ARCHIVE/('original_'+WARD))
assert [f['geometry'] for f in old['features']]==[f['geometry'] for f in wards['features']]
m=read(BASE/'GIS/road_metrics_v5.json')
m['source_sha256'][WARD]=hashlib.sha256((EXPORT/WARD).read_bytes()).hexdigest()
write(BASE/'GIS/road_metrics_v5.json',m)
atlas=read(BASE/'GIS/atlas_metrics.json')
by={f['properties']['ward_code']:f['properties'] for f in wards['features']}
for w in atlas['wards']:
    p=by[w['code']];w['areaKm2']=p['areaKm2'];w['geometryAreaKm2']=p['geometryAreaKm2']
write(BASE/'GIS/atlas_metrics.json',atlas)
print(json.dumps(report,ensure_ascii=False))
