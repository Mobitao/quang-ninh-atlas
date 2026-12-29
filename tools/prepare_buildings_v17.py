"""Prepare all Microsoft tiles overlapping the existing Quang Ninh ward geometry.
Usage: /usr/bin/python3 tools/prepare_buildings_v17.py RAW_DIRECTORY
RAW_DIRECTORY contains microsoft_tiles.csv and <QuadKey>.csv.gz; OSM v16 extract
provided separately at data/building_sources/osm_buildings.json.
Write portable, lazy-load script tiles plus an administrative aggregate manifest.
"""
import csv,gzip,json,math,hashlib,sys,time,re
from pathlib import Path
from collections import defaultdict,Counter
from osgeo import ogr,osr
BASE=Path(__file__).resolve().parents[1]
D=Path(sys.argv[1])
OUT=BASE/'data/buildings_v17';OUT.mkdir(exist_ok=True)
TD=OUT/'tiles';TD.mkdir(exist_ok=True)
for f in TD.glob('*.js'):f.unlink()
CELL=.02
def key(x,y):return (math.floor(x/CELL),math.floor(y/CELL))
def keys(b,step=CELL):
 a,c,d,e=b
 return [(i,j) for i in range(math.floor(a/step),math.floor(d/step)+1) for j in range(math.floor(c/step),math.floor(e/step)+1)]
def bbox(g):
 a,b,c,d=g.GetEnvelope();return [a,c,b,d]
def rect(b):
 r=ogr.Geometry(ogr.wkbLinearRing)
 for x,y in [(b[0],b[1]),(b[2],b[1]),(b[2],b[3]),(b[0],b[3]),(b[0],b[1])]:r.AddPoint_2D(x,y)
 p=ogr.Geometry(ogr.wkbPolygon);p.AddGeometry(r);return p
def tile_bbox(k):
 x=y=0
 for v in k:x=x*2+(int(v)&1);y=y*2+((int(v)>>1)&1)
 n=2**len(k)
 lon=lambda x:x/n*360-180
 lat=lambda y:math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n))))
 return [lon(x),lat(y+1),lon(x+1),lat(y)]
def point(x,y):
 p=ogr.Geometry(ogr.wkbPoint);p.AddPoint_2D(x,y);return p
def height(v):
 try:
  m=re.fullmatch(r'\s*(\d+(?:[.,]\d+)?)\s*(m|metres?|meters?|ft|feet|\')?\s*',str(v),re.I)
  if not m:return None
  n=float(m[1].replace(',','.'))*(.3048 if (m[2] or '').lower() in ('ft','feet',"'") else 1)
  return round(n,2) if .5<=n<=500 else None
 except:return None
def level(v):
 try:n=float(str(v).replace(',','.'));return n if .5<=n<=150 else None
 except:return None
def roundc(c):
 return [round(c[0],7),round(c[1],7)] if c and isinstance(c[0],(int,float)) else [roundc(x) for x in c]
def j(x):return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
rows=list(csv.DictReader(open(D/'microsoft_tiles.csv')))
wardsrc=json.load(open(BASE/'GIS/03_Export/quang_ninh_wards_population.geojson'))
wards={};grid=defaultdict(list);wstat={}
coverage=None
for row in rows:
 rg=rect(tile_bbox(row['QuadKey']))
 coverage=rg if coverage is None else coverage.Union(rg)
for f in wardsrc['features']:
 code=str(f['properties']['ward_code'])
 g=ogr.CreateGeometryFromJson(j(f['geometry']))
 if not g.IsValid():g=g.MakeValid()
 p=g.PointOnSurface();b=bbox(g)
 cov=g.Intersection(coverage).GetArea()/max(g.GetArea(),1e-30)
 wstat[code]=dict(id=code,name=f['properties']['ward_name'],bbox=b,center=[p.GetX(),p.GetY()],count=0,osm_count=0,ms_count=0,height_known=0,area_m2=0,source_extent_pct=round(min(cov,1)*100,2))
 wards[code]=(g,g.CreatePreparedGeometry(),b)
 for k in keys(b):
  a,c=k[0]*CELL,k[1]*CELL
  if g.Intersects(rect([a,c,a+CELL,c+CELL])):grid[k].append(code)
print('Grid',len(grid),'wards',len(wards),flush=True)
s=osr.SpatialReference();s.ImportFromEPSG(4326);s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
t=osr.SpatialReference();t.ImportFromEPSG(32648);t.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);tf=osr.CoordinateTransformation(s,t)
def locate(p):
 x,y=p.GetX(),p.GetY()
 for code in grid.get(key(x,y),[]):
  _,pg,_=wards[code]
  if pg.Intersects(p):return code
 return None
# stream each output record to a file; close between write batches, avoid holding all geometry in RAM.
handles={};tiles={};seen=set();stats=Counter();reject=Counter();osm_grid=defaultdict(list);wardcells=defaultdict(Counter)
def tile_append(code,g,p,coords,typ,src,bid,h,hs,lev,name,kind):
 x,y=round(p.GetX(),7),round(p.GetY(),7)
 a=g.Clone();a.Transform(tf);area=round(a.GetArea(),1)
 if not math.isfinite(area) or area<2:reject['tiny']+=1;return
 if bid in seen:reject['duplicate_id']+=1;return
 seen.add(bid)
 ix,iy=key(x,y);k=f'{ix}_{iy}'
 if k not in tiles:
  tiles[k]=dict(id=k,bbox=bbox(g),count=0);handles[k]=open(TD/(k+'.js'),'w',encoding='utf8');handles[k].write('buildingRegister('+j(k)+',[\n')
 tile=tiles[k]
 if tile['count']:handles[k].write(',\n')
 # Fields: id, ward code, x,y, plan area, height, height kind, geometry type, coordinates, name, kind, levels.
 handles[k].write(j([bid,code,x,y,area,h,hs,typ,coords,name,kind,lev]))
 bb=bbox(g);tile['bbox']=[min(tile['bbox'][0],bb[0]),min(tile['bbox'][1],bb[1]),max(tile['bbox'][2],bb[2]),max(tile['bbox'][3],bb[3])]
 tile['count']+=1;w=wstat[code];w['count']+=1;w['area_m2']+=area;w['osm_count' if src=='OSM' else 'ms_count']+=1
 w['height_known']+=hs!='illustrative';stats[src]+=1;stats[hs]+=1;wardcells[code][k]+=1
 if src=='OSM':
  for kk in keys(bb,.002):osm_grid[kk].append(g)
def make(geo,src,tag,bid=None):
 if not geo or geo.get('type') not in ('Polygon','MultiPolygon'):reject['invalid_type']+=1;return
 typ=geo['type'];co=geo['coordinates'];pp=co[0][0] if typ=='Polygon' else co[0][0][0]
 # Only a broad, padded test. Exact representative point in polygon checked below.
 ix,iy=key(*pp[:2])
 if not any((ix+i,iy+j) in grid for i in (-1,0,1) for j in (-1,0,1)):
  reject['outside_coarse']+=1;return
 coords=roundc(co);gg={'type':typ,'coordinates':coords}
 g=ogr.CreateGeometryFromJson(j(gg))
 if not g or g.IsEmpty():reject['invalid']+=1;return
 p=g.PointOnSurface()
 if not p or p.IsEmpty():reject['invalid']+=1;return
 code=locate(p)
 if not code:reject['outside_ward']+=1;return
 if not g.IsValid():reject['invalid']+=1;return
 if src=='Microsoft':
  cand={}
  for kk in keys(bbox(g),.002):
   for o in osm_grid.get(kk,[]):cand[id(o)]=o
  for o in cand.values():
   if g.Intersects(o):
    it=g.Intersection(o)
    if it and not it.IsEmpty() and it.GetArea()>=.4*min(g.GetArea(),o.GetArea()):
     reject['overlaps_osm']+=1;return
  h=height(tag.get('height'));hs='ms_estimate' if h else 'illustrative';lev=None
  bid='ms-'+hashlib.sha256(j(gg).encode()).hexdigest()[:22];name='';kind='unknown'
 else:
  h=height(tag.get('height'));lev=level(tag.get('building:levels'))
  if h:hs='osm_height'
  elif lev:h=round(lev*3.2,2);hs='osm_levels'
  else:hs='illustrative'
  name=str(tag.get('name') or '')[:250];kind=str(tag.get('building') or 'yes')[:80]
 # Polygon code P; multipolygon M.
 tile_append(code,g,p,coords,'P' if typ=='Polygon' else 'M',src,bid,h or 6,hs,lev,name,kind)
osm=json.load(open(BASE/'data/building_sources/osm_buildings.json'))
for o in osm.get('elements',[]):
 if o.get('type')!='way' or o.get('tags',{}).get('building') in ('no','construction','ruins','demolished'):continue
 pp=[[p['lon'],p['lat']] for p in o.get('geometry',[]) if 'lon' in p and 'lat' in p]
 if len(pp)<4 or pp[0]!=pp[-1]:continue
 make({'type':'Polygon','coordinates':[pp]},'OSM',o.get('tags',{}),'osm-way-'+str(o['id']))
print('OSM',stats['OSM'],flush=True)
for row in rows:
 k=row['QuadKey'];n=0;t0=time.time();before=stats['Microsoft']
 with gzip.open(D/(k+'.csv.gz'),'rt',encoding='utf8') as f:
  for line in f:
   if not line.strip():continue
   d=json.loads(line);make(d.get('geometry'),'Microsoft',d.get('properties',{}));n+=1
   if n%100000==0:print(k,n,'accepted in tile',stats['Microsoft']-before,'seconds',round(time.time()-t0,1),flush=True)
 print('DONE',k,n,stats['Microsoft']-before,flush=True)
for k,h in handles.items():h.write('\n]);\n');h.close()
# Select the highest count cell for each ward, AND a representative point actually inside that ward.
# Use the first record in this cell for the ward as a guaranteed within-ward zoom location.
for code,c in wardcells.items():
 k=c.most_common(1)[0][0]
 with open(TD/(k+'.js'),encoding='utf8') as f:
  next(f)
  for line in f:
   if line.startswith(']'):break
   if line.startswith(','):line=line[1:]
   if not line.strip():continue
   try:r=json.loads(line.rstrip().rstrip(','))
   except ValueError:continue
   if r[1]==code:wstat[code]['center']=[r[2],r[3]];break
 wstat[code]['area_m2']=round(wstat[code]['area_m2'],1)
m=dict(version=17,count=stats['OSM']+stats['Microsoft'],zones=list(wstat.values()),tiles=list(tiles.values()),sources={'OSM':stats['OSM'],'Microsoft':stats['Microsoft']},heights={k:stats[k] for k in ('osm_height','osm_levels','ms_estimate','illustrative')},ms_tiles=rows,ms_release='2026-07-24',osm_timestamp=osm.get('osm3s',{}).get('timestamp_osm_base'),rejections=dict(reject),height_default_m=6,cell_degrees=CELL,source_extent='All five Microsoft Vietnam tiles intersecting the province boundary used in v16; geometry point-in-ward; OSM supplement is the five v16 pilot areas only.')
(OUT/'meta.json').write_text(json.dumps(m,ensure_ascii=False,indent=2),encoding='utf8')
print('FINISHED',m['count'],m['sources'],m['heights'],len(tiles),'wards with data',sum(w['count']>0 for w in wstat.values()),dict(reject),flush=True)
