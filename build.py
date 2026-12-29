"""Tạo lại index.html từ mã nguồn và tệp GeoJSON bên trong thư mục GIS/03_Export."""
import json,hashlib
from pathlib import Path
BASE=Path(__file__).resolve().parent
FILES={
 "city":"quang_ninh_city_boundary.geojson",
 "wards":"quang_ninh_wards_population.geojson",
 "roads":"quang_ninh_roads.geojson",
 "pois":"quang_ninh_pois.geojson",
 "companies":"quang_ninh_companies.geojson",
}
data={key:json.loads((BASE/"GIS"/"03_Export"/filename).read_text(encoding="utf-8-sig")) for key,filename in FILES.items()}
import csv
def quality_rows(name):
    with open(BASE/'quality'/(name+'.csv'),encoding='utf-8-sig') as f:return list(csv.DictReader(f))
records=quality_rows('business_locations')
assert {x["record_id"] for x in records}=={x["properties"]["site_id"] for x in data["companies"]["features"]} and len(records)==len(data["companies"]["features"])
data['groupMap']={x["industry"]:x["industry_group"] for x in records}
data['links']={x['poi_url']:x['record_id'] for x in quality_rows('poi_overlap') if x['method']=='same_typed_osm_object'}
data['types']={x['record_id']:x['subcategory'] or x['category'] for x in records}
# V21: keep source archives intact, consolidate matching Overture sites in the built views.
from collections import Counter
groups={}
market_keep='overture-b9f0738b-41fd-442f-9f2d-12fa29dce376'
market_alias='overture-7293288c-8b8a-4731-a686-36ab47236010'
market_ids={market_keep,market_alias}
market_features=[f for f in data['companies']['features'] if f['properties']['site_id'] in market_ids]
assert len(market_features)==2 and market_features[0]['geometry']==market_features[1]['geometry']
assert len({(f['properties']['company_name'].casefold(),f['properties']['ward_code']) for f in market_features})==1
assert all(any(d.get('provider')=='meta' and d.get('record_id')=='264963700271698' for d in json.loads(f['properties']['source_details'])) for f in market_features)

for feat in data['companies']['features']:
 p=feat['properties']
 key=(p['source_dataset'],p['ward_code'],p['company_name'],p['industry'],str(feat['geometry'])) if p['source_dataset']=='Overture Places' else p['site_id']
 if p["site_id"] in market_ids:key="same_meta_central_market"
 groups.setdefault(key,[]).append(feat)
points=[]
aliases=[]
for group in groups.values():
 group.sort(key=lambda x: (x['properties']['site_id']!=market_keep,-(x['properties'].get('source_confidence') or 0)))
 points.append(group[0])
 for other in group[1:]:
  winner=group[0]['properties']
  winner.setdefault('alternate_ids',[]).append(other['properties']['site_id'])
  aliases.append([winner['company_name'],winner['site_id'],other['properties']['site_id']])
data['companies']['features']=points
data['aliasMap']={old:keep for _,keep,old in aliases}
data['links']={url:data['aliasMap'].get(site,site) for url,site in data['links'].items()}
# Write a separate GIS analysis view identical to the website, without mutating source records.
analysis_dir=BASE/'GIS'/'03_Export'
(analysis_dir/'quang_ninh_companies_analysis.geojson').write_text(
    json.dumps(data['companies'],ensure_ascii=False,separators=(',',':')),encoding='utf-8')
accepted={x['properties']['site_id'] for x in points}
with open(analysis_dir/'quang_ninh_companies_analysis.csv','w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(records[0]))
    w.writeheader();w.writerows(x for x in records if x['record_id'] in accepted)
# A native GPKG derivative keeps original schema, SRS, spatial index and styles.
import sqlite3,shutil,os
src_gpkg=BASE/'GIS'/'02_Processed'/'quang_ninh_companies.gpkg'
out_gpkg=src_gpkg.with_name('quang_ninh_companies_analysis.gpkg')
tmp=out_gpkg.with_suffix('.tmp.gpkg')
if tmp.exists():tmp.unlink()
shutil.copyfile(src_gpkg,tmp)
with sqlite3.connect(tmp) as db:
    db.executemany('DELETE FROM quang_ninh_companies WHERE site_id=?',[(old,) for _,_,old in aliases])
    ids={x[0] for x in db.execute('SELECT site_id FROM quang_ninh_companies')}
    assert ids==accepted
    bounds=db.execute('SELECT min(minx),min(miny),max(maxx),max(maxy) FROM rtree_quang_ninh_companies_geom').fetchone()
    db.execute('UPDATE gpkg_contents SET min_x=?,min_y=?,max_x=?,max_y=? WHERE table_name=?',(*bounds,'quang_ninh_companies'))
    assert db.execute('PRAGMA quick_check').fetchone()==('ok',)
db.close()
os.replace(tmp,out_gpkg)
counts=Counter(x['properties']['ward_code'] for x in points)
assert len(points)==5038 and len(aliases)==6 and len(counts)==53
(BASE/'V21_aliases.json').write_text(json.dumps(aliases,ensure_ascii=False,indent=2),encoding='utf-8')
runtime=BASE/'data/runtime'
runtime.mkdir(parents=True,exist_ok=True)
def js_json(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
data_scripts=[]
# Keep the complete source-provenance fields in the GIS analysis export, not in the browser.
# OSM road URLs are deterministically reconstructed on load from osm_id.
for key,value in data.items():
    if key=='companies':
        value={**value,'features':[{**f,'properties':{k:v for k,v in f['properties'].items() if k!='source_details'}} for f in value['features']]}
    if key=='roads':
        assert all(f['properties']['source_url']=='https://www.openstreetmap.org/way/'+str(f['properties']['osm_id']) for f in value['features'])
        value={**value,'features':[{**f,'properties':{k:v for k,v in f['properties'].items() if k!='source_url'}} for f in value['features']]}
    filename=key+'.js'
    (runtime/filename).write_text('window.ATLAS_DATA['+json.dumps(key)+']='+js_json(value)+';\n',encoding='utf-8')
    data_scripts.append('<script src="data/runtime/'+filename+'" onerror="document.getElementById(\'boot-error\').hidden=false"></script>')

shell=(BASE/"src"/"index.template.html").read_text(encoding="utf-8")
metrics=json.loads((BASE/"GIS"/"road_metrics_v5.json").read_text(encoding="utf-8"))
assert len(metrics["ward_road_km"])==54
for file,digest in metrics["source_sha256"].items():
    assert hashlib.sha256((BASE/"GIS/03_Export"/file).read_bytes()).hexdigest()==digest, f"Chạy lại tools/calculate_road_metrics.py do {file} đã thay đổi."
style=(BASE/"src"/"style.css").read_text(encoding="utf-8")
code=(BASE/"src"/"labels.js").read_text(encoding="utf-8")+"\n"+(BASE/"src"/"app.js").read_text(encoding="utf-8")+"\n"+(BASE/"src"/"v18.js").read_text(encoding="utf-8")
code += "\n"+(BASE/"src"/"interaction.js").read_text(encoding="utf-8")
code += "\n" + (BASE/"src"/"market.js").read_text(encoding="utf-8")
for module in ["anchors.js","cartography.js","workspace.js","atlas.js","v9.js","heritage.js","routing-provider.js","pages.js","pages2.js","scoring.js","project.js","recommendation.js","customers.js","finance.js","report.js","ux.js","simple.js","regions.js","buildings.js","inspect19.js","comparison21.js","panels.js"]:
    code += "\n"+(BASE/"src"/module).read_text(encoding="utf-8")
atlas=json.loads((BASE/"GIS"/"atlas_metrics.json").read_text(encoding="utf-8"))
her=json.loads((BASE/"data"/"heritage.json").read_text(encoding="utf-8"))
assert len(her["points"])==35 and len(her["groups"])==6, "heritage.json lệch số điểm/nhóm."
prof=json.loads((BASE/"data"/"business_profiles.json").read_text(encoding="utf-8"))
meta=json.loads((BASE/"data"/"source_metadata.json").read_text(encoding="utf-8"))
assert len(prof["industries"])==6 and len(prof["criteria"])==5, "business_profiles.json lệch số ngành/tiêu chí."
for _k,_v in prof["industries"].items(): assert abs(sum(_v["weights"].values())-100)<1e-6, "Trong so nganh %s khong bang 100."%_k
prof_text=json.dumps(prof,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
meta_text=json.dumps(meta,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
her_text=json.dumps(her,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
assert len(atlas["wards"])==54 and len(atlas["groups"])==11, "atlas_metrics.json lệch số đơn vị/nhóm."
for ward in atlas['wards']:ward['companies']=counts[ward['code']]
assert sum(w['companies'] for w in atlas['wards'])==len(points)
(BASE/'GIS/atlas_metrics.json').write_text(json.dumps(atlas,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
atlas_text=json.dumps(atlas,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
bmeta=json.loads((BASE/"data"/"buildings_v17"/"meta.json").read_text(encoding="utf-8"))
assert len(bmeta["zones"])==54 and sum(z["count"] for z in bmeta["zones"])==bmeta["count"]
assert sum(t["count"] for t in bmeta["tiles"])==bmeta["count"]
assert all((BASE/"data"/"buildings_v17"/"tiles"/(t["id"]+".js")).is_file() for t in bmeta["tiles"])
bmeta_text=json.dumps(bmeta,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
(runtime/'app.js').write_text(code,encoding='utf-8')
(runtime/'style.css').write_text(style.replace('url(assets/','url(../../assets/').replace('url("assets/','url("../../assets/').replace("url('assets/","url('../../assets/"),encoding='utf-8')
(BASE/"index.html").write_text(shell.replace("__DATA_SCRIPTS__",'\n'.join(data_scripts)).replace("__METRICS__",json.dumps(metrics,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")).replace("__ATLAS__",atlas_text).replace("__HERITAGE__",her_text).replace("__PROFILES__",prof_text).replace("__META__",meta_text).replace("__BUILDINGS_META__",bmeta_text),encoding="utf-8")
print("Đã tạo index.html (kèm atlas).")
