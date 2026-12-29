"""Prepare licensed OSM way and Microsoft ML footprints for five pilot areas.
Use system Python with GDAL/OGR. Run: /usr/bin/python3 tools/prepare_buildings_v16.py DATA_DIR
Data dir requires osm_buildings.json, microsoft_tiles.csv, ms_<quadkey>.geojson.
Source outputs are kept separate by provenance. No artificial footprint is generated.
"""
import sys,json,math,re,hashlib,csv
from pathlib import Path
from collections import Counter,defaultdict
from osgeo import ogr,osr
BASE=Path(__file__).resolve().parents[1]
D=Path(sys.argv[1]) if len(sys.argv)>1 else BASE/'data_work'
zones=[
 dict(id='baichay',name='Bãi Cháy',bbox=[107.012,20.947,107.061,20.971],center=[107.035,20.957]),
 dict(id='honggai',name='Hồng Gai',bbox=[107.071,20.939,107.107,20.967],center=[107.086,20.952]),
 dict(id='campha',name='Cẩm Phả',bbox=[107.266,20.996,107.299,21.022],center=[107.281,21.010]),
 dict(id='uongbi',name='Uông Bí',bbox=[106.752,21.023,106.785,21.047],center=[106.769,21.035]),
 dict(id='mongcai',name='Móng Cái',bbox=[107.951,21.514,107.987,21.541],center=[107.972,21.532])]
def contains(b,x,y):return b[0]<=x<=b[2] and b[1]<=y<=b[3]
wardj=json.load(open(BASE/'GIS/03_Export/quang_ninh_wards_population.geojson'))
wards=[]
for f in wardj['features']:
 g=ogr.CreateGeometryFromJson(json.dumps(f['geometry']));a,b,c,d=g.GetEnvelope()
 wards.append((a,c,b,d,g,f['properties']['ward_name'],str(f['properties']['ward_code'])))
def ward_for(p):
 x,y=p.GetX(),p.GetY()
 for x0,y0,x1,y1,g,n,c in wards:
  if x0<=x<=x1 and y0<=y<=y1 and g.Intersects(p):return n,c
 return None,None
# Use a local metric projection for footprint area (UTM zone 48N).
s=osr.SpatialReference();s.ImportFromEPSG(4326);s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
t=osr.SpatialReference();t.ImportFromEPSG(32648);t.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
tf=osr.CoordinateTransformation(s,t)
def metric_area(g):
 h=g.Clone();h.Transform(tf);return h.GetArea()
def parse_height(v):
 if v is None:return None
 m=re.fullmatch(r'\s*(\d+(?:[.,]\d+)?)\s*(m|metres?|meters?|ft|feet|\')?\s*',str(v),re.I)
 if not m:return None
 x=float(m[1].replace(',','.'))
 if (m[2] or '').lower() in ('ft','feet',"'"):x*=.3048
 return round(x,2) if .5<=x<=500 else None
def levels(v):
 try:
  x=float(str(v).replace(',','.'));return x if math.isfinite(x) and .5<=x<=150 else None
 except (ValueError,TypeError):return None
def round_geom(geom):
 def rec(x):
  if isinstance(x,list) and x and isinstance(x[0],(float,int)):return [round(x[0],7),round(x[1],7)]
  return [rec(v) for v in x]
 return {'type':geom['type'],'coordinates':rec(geom['coordinates'])}
def grid_keys(env):
 x0,x1,y0,y1=env
 step=.002
 return [(i,j) for i in range(math.floor(x0/step),math.floor(x1/step)+1) for j in range(math.floor(y0/step),math.floor(y1/step)+1)]
features=[];cnt=Counter();rejections=Counter();osm_grid=defaultdict(list);seen=set()
osm=json.load(open(D/'osm_buildings.json'))
if osm.get('remark'):raise RuntimeError(osm['remark'])
def make(geometry,src,record,tag):
 if not geometry or geometry.get('type') not in ('Polygon','MultiPolygon'):rejections['not_polygon']+=1;return None
 try:
  geo=round_geom(geometry)
  g=ogr.CreateGeometryFromJson(json.dumps(geo,separators=(',',':')))
  if not g or g.IsEmpty() or not g.IsValid():rejections['invalid']+=1;return None
  pt=g.PointOnSurface()
  if pt is None or pt.IsEmpty():rejections['no_point']+=1;return None
  x,y=pt.GetX(),pt.GetY()
  zone=next((z for z in zones if contains(z['bbox'],x,y)),None)
  if not zone:rejections['outside_pilot']+=1;return None
  ward,code=ward_for(pt)
  if not ward:rejections['outside_qn']+=1;return None
  area=metric_area(g)
  if not math.isfinite(area) or area<2:rejections['tiny']+=1;return None
  if src=='OSM':
   height=parse_height(tag.get('height'));lev=levels(tag.get('building:levels'))
   if height is not None:h=height;hs='osm_height'
   elif lev is not None:h=round(lev*3.2,2);hs='osm_levels'
   else:h=6;hs='illustrative'
   bid='osm-way-'+str(record)
   name=str(tag.get('name') or '')[:250];kind=str(tag.get('building') or 'yes')[:80]
   src_url='https://www.openstreetmap.org/way/'+str(record)
  else:
   height=parse_height(tag.get('height'));lev=None
   if height is not None:h=height;hs='ms_estimate'
   else:h=6;hs='illustrative'
   bid='ms-'+hashlib.sha256(json.dumps(geo,separators=(',',':')).encode()).hexdigest()[:22]
   name='';kind='unknown';src_url='https://github.com/microsoft/GlobalMLBuildingFootprints'
  if bid in seen:rejections['duplicate_id']+=1;return None
  prop={'id':bid,'source':src,'zone':zone['id'],'ward':ward,'ward_code':code,'name':name,'kind':kind,'area_m2':round(area,1),'height_m':h,'height_kind':hs,'levels':lev,'lon':round(x,7),'lat':round(y,7),'source_url':src_url}
  return {'type':'Feature','geometry':geo,'properties':prop},g
 except Exception:rejections['geometry_error']+=1;return None
def append(f,g):
 p=f['properties'];features.append(f);seen.add(p['id']);cnt[p['source']]+=1;cnt[p['height_kind']]+=1;cnt[p['zone']]+=1
 if p['source']=='OSM':
  for k in grid_keys(g.GetEnvelope()):osm_grid[k].append((p['id'],g))
for item in osm.get('elements',[]):
 if item.get('type')!='way':continue
 pp=[[o['lon'],o['lat']] for o in item.get('geometry',[]) if 'lon' in o and 'lat' in o]
 if len(pp)<4 or pp[0]!=pp[-1]:rejections['open_ring']+=1;continue
 if item.get('tags',{}).get('building') in ('no','construction','demolished','ruins'):continue
 result=make({'type':'Polygon','coordinates':[pp]},'OSM',item['id'],item.get('tags',{}))
 if result:append(*result)
print('OSM accepted',cnt['OSM'],flush=True)
ms_files=sorted(D.glob('ms_*.geojson'))
used_keys=[]
for file in ms_files:
 used_keys.append(file.stem[3:])
 ms=json.load(open(file))
 for item in ms.get('features',[]):
  result=make(item.get('geometry'),'Microsoft',None,item.get('properties',{}))
  if not result:continue
  f,g=result
  # Prefer an OSM surveyed/curated outline over overlapping ML outline.
  # Compare zone-local candidate polygons; drop substantial overlap of the smaller footprint.
  candidates={}
  for k in grid_keys(g.GetEnvelope()):
   for i,other in osm_grid.get(k,[]):candidates[i]=other
  dup=False
  for other in candidates.values():
   if not g.Intersects(other):continue
   inter=g.Intersection(other)
   if inter and not inter.IsEmpty() and inter.GetArea()>=.40*min(g.GetArea(),other.GetArea()):dup=True;break
  if dup:rejections['overlaps_osm']+=1;continue
  append(f,g)
 print('MS done',file.name,'total',len(features),flush=True)
features.sort(key=lambda f:(f['properties']['zone'],f['properties']['source'],f['properties']['id']))
for z in zones:
 fs=[f for f in features if f['properties']['zone']==z['id']]
 z['count']=len(fs);z['osm_count']=sum(f['properties']['source']=='OSM' for f in fs);z['ms_count']=len(fs)-z['osm_count'];z['height_known']=sum(f['properties']['height_kind']!='illustrative' for f in fs)
 z['sources']=['OpenStreetMap']+(['Microsoft ML'] if z['ms_count'] else [])
tiles=[r for r in csv.DictReader(open(D/'microsoft_tiles.csv')) if r['QuadKey'] in used_keys] if (D/'microsoft_tiles.csv').exists() else []
meta={'version':16,'zones':zones,'count':len(features),'sources':{'OSM':cnt['OSM'],'Microsoft':cnt['Microsoft']},'heights':{k:cnt[k] for k in ['osm_height','osm_levels','ms_estimate','illustrative']},'osm_timestamp':osm.get('osm3s',{}).get('timestamp_osm_base'),'ms_release':'2026-07-24' if tiles else None,'ms_tiles':tiles,'rejections':dict(rejections),'height_default_m':6,'note':'Mẫu hình dạng công trình ở 5 vùng thí điểm; không phải tổng kiểm kê. Microsoft ML là suy đoán đường bao từ ảnh hàng không/vệ tinh; OSM là dữ liệu cộng đồng. 6m mặc định chỉ minh họa. Chỉ dùng OSM way polygon khép kín, không dựng nhà giả.'}
out=BASE/'data'
(out/'buildings_v16.geojson').write_text(json.dumps({'type':'FeatureCollection','features':features},ensure_ascii=False,separators=(',',':')),encoding='utf8')
(out/'buildings_v16_meta.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(meta,ensure_ascii=False,indent=2),flush=True)
