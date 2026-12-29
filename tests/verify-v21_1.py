"""Offline checks, with optional PyQGIS under a QGIS-enabled interpreter."""
from pathlib import Path
import json,sqlite3,csv,re,hashlib,zipfile,sys
base=Path(__file__).resolve().parents[1]
exp=base/'GIS/03_Export'
raw=json.loads((exp/'quang_ninh_companies.geojson').read_text(encoding="utf-8"))
analysis=json.loads((exp/'quang_ninh_companies_analysis.geojson').read_text(encoding="utf-8"))
web={}
for key in ['city','wards','roads','pois','companies','groupMap','links','types','aliasMap']:
    js=(base/'data/runtime'/f'{key}.js').read_text(encoding='utf-8').strip()
    prefix='window.ATLAS_DATA['+json.dumps(key)+']='
    assert js.startswith(prefix) and js.endswith(';')
    web[key]=json.loads(js[len(prefix):-1])
for f in analysis['features']: f['properties'].pop('source_details',None)
assert analysis==web['companies']
ids={f['properties']['site_id'] for f in analysis['features']}
assert len(ids)==len(analysis['features'])==5038
rawids={f['properties']['site_id'] for f in raw['features']}
aliases=json.loads((base/'V21_aliases.json').read_text(encoding="utf-8"))
assert len(rawids)==5044 and rawids-ids=={a[2] for a in aliases}
with (exp/'quang_ninh_companies_analysis.csv').open(encoding='utf-8-sig') as f:
    rows=list(csv.DictReader(f))
assert len(rows)==5038 and {r['record_id'] for r in rows}==ids
coords={f['properties']['site_id']:f['geometry']['coordinates'] for f in analysis['features']}
for r in rows:
    assert [float(r['longitude']),float(r['latitude'])]==coords[r['record_id']]
with sqlite3.connect(base/'GIS/02_Processed/quang_ninh_companies_analysis.gpkg') as db:
    assert db.execute('pragma quick_check').fetchone()==('ok',)
    assert {r[0] for r in db.execute('select site_id from quang_ninh_companies')}==ids
    assert db.execute('select count(*) from rtree_quang_ninh_companies_geom').fetchone()[0]==5038
assert len(web['wards']['features'])==54 and sum(x['properties']['avg_population_2025_preliminary'] for x in web['wards']['features'])==1411579
assert len(web['roads']['features'])==43351 and len(web['pois']['features'])==2002
assert len(web['city']['features'])==1
with zipfile.ZipFile(base/'GIS/Quang_Ninh_FIXED.qgz') as z:
    qgs=z.read(next(n for n in z.namelist() if n.endswith('.qgs')))
assert b'./02_Processed/quang_ninh_companies_analysis.gpkg' in qgs
print('PASS V21.1: source 5044, 5038 analysis in HTML/GeoJSON/CSV/GPKG, coordinate parity, spatial index, 54 wards, 43351 roads, 2002 POIs, 1411579 population, QGZ analysis reference')
if '--qgis' in sys.argv:
    from qgis.core import QgsApplication,QgsProject
    app=QgsApplication([],False);app.initQgis()
    project=QgsProject.instance()
    assert project.read(str(base/'GIS/Quang_Ninh_FIXED.qgz'))
    actual=[]
    for lyr in project.mapLayers().values():
        assert lyr.isValid(),(lyr.name(),lyr.source())
        actual.append((lyr.name(),lyr.featureCount()))
    print('QGIS loaded',actual,flush=True)
    assert sum(n==5038 for _,n in actual)==1
    assert sorted(n for _,n in actual)==[1,54,54,2002,5038,43351]
    project.clear()
    print('PASS V21.1: native QGIS actual load for all 6 layers',flush=True)
