"""Supplement Microsoft+OSM tile database with open Google footprints (>=0.70 confidence).
Run after prepare_buildings_v17.py and partition_google_v17.py; needs GDAL/OGR.
"""
import json,sys,math,hashlib,time
from pathlib import Path
from collections import Counter,defaultdict,OrderedDict
from osgeo import ogr,osr
BASE=Path(__file__).resolve().parents[1];OUT=BASE/'data/buildings_v17';TD=OUT/'tiles';D=Path(sys.argv[1])
meta=json.load(open(OUT/'meta.json'));assert 'Google' not in meta['sources'],'Run prepare_buildings_v17.py before merging afresh.'
def j(x):return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def bb(g):
 a,b,c,d=g.GetEnvelope();return [a,c,b,d]
def keys(b,step):
 a,c,d,e=b;return [(i,jj) for i in range(math.floor(a/step),math.floor(d/step)+1) for jj in range(math.floor(c/step),math.floor(e/step)+1)]
def pt(x,y):g=ogr.Geometry(ogr.wkbPoint);g.AddPoint_2D(x,y);return g
def rect(b):
 r=ogr.Geometry(ogr.wkbLinearRing)
 for x,y in [(b[0],b[1]),(b[2],b[1]),(b[2],b[3]),(b[0],b[3]),(b[0],b[1])]:r.AddPoint_2D(x,y)
 g=ogr.Geometry(ogr.wkbPolygon);g.AddGeometry(r);return g
def roundc(c):return [round(c[0],7),round(c[1],7)] if c and isinstance(c[0],(int,float)) else [roundc(x) for x in c]
def inside(g,p):return g.Intersects(p)
wardj=json.load(open(BASE/'GIS/03_Export/quang_ninh_wards_population.geojson'));ws={};grid=defaultdict(list)
for f in wardj['features']:
 code=str(f['properties']['ward_code']);g=ogr.CreateGeometryFromJson(j(f['geometry']))
 if not g.IsValid():g=g.MakeValid()
 ws[code]=(g,g.CreatePreparedGeometry())
 for i,k in keys(bb(g),.02):
  x=i*.02;y=k*.02
  if g.Intersects(rect([x,y,x+.02,y+.02])):grid[(i,k)].append(code)
wards={z['id']:z for z in meta['zones']};tiles={t['id']:t for t in meta['tiles']}
for z in wards.values():z['google_count']=0
original_tiles=set(tiles)
s=osr.SpatialReference();s.ImportFromEPSG(4326);s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
t=osr.SpatialReference();t.ImportFromEPSG(32648);t.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);tf=osr.CoordinateTransformation(s,t)
cache=OrderedDict();stage=OUT/'_google_stage';stage.mkdir(exist_ok=True)
for p in stage.glob('*.jsonl'):p.unlink()
def existing(k):
 if k in cache:cache.move_to_end(k);return cache[k]
 gs=defaultdict(list)
 if k in original_tiles:
  with open(TD/(k+'.js'),encoding='utf8') as f:
   next(f)
   for ln in f:
    if ln.startswith(']'):break
    r=json.loads(ln.strip().rstrip(','))
    g=ogr.CreateGeometryFromJson(j({'type':'Polygon' if r[7]=='P' else 'MultiPolygon','coordinates':r[8]}))
    if g:
     a=g.GetArea()
     for cell in keys(bb(g),.0003):gs[cell].append((g,a))
 cache[k]=gs
 if len(cache)>25:cache.popitem(last=False)
 return gs
seen=set();reject=Counter();accepted=0;handles={};best=defaultdict(Counter);bestcoord={}
t0=time.time();n=0
for src in sorted(D.glob('*.tsv')):
 i,k=map(int,src.stem.split('_'))
 # Existing tile polygon data crosses neighboring cell boundaries. Read 3x3 around input cell.
 candidates=[existing(f'{ii}_{jj}') for ii in range(i-1,i+2) for jj in range(k-1,k+2)]
 for ln in open(src):
  n+=1;confidence,w=ln.rstrip().split('\t',1);g=ogr.CreateGeometryFromWkb(bytes.fromhex(w))
  if not g or g.IsEmpty():reject['google_invalid']+=1;continue
  p=g.PointOnSurface()
  if not p or p.IsEmpty():reject['google_invalid']+=1;continue
  x,y=p.GetX(),p.GetY();cell=(math.floor(x/.02),math.floor(y/.02))
  code=next((c for c in grid.get(cell,[]) if ws[c][1].Intersects(p)),None)
  if not code:reject['google_outside']+=1;continue
  if not g.IsValid():reject['google_invalid']+=1;continue
  b=bb(g);ga=g.GetArea();dupe=False;visited=set()
  for ck in keys(b,.0003):
   for dat in candidates:
    for q,qa in dat.get(ck,[]):
     if id(q) in visited:continue
     visited.add(id(q))
     if not g.Intersects(q):continue
     it=g.Intersection(q)
     if it and not it.IsEmpty() and it.GetArea()>=.40*min(ga,qa):dupe=True;break
    if dupe:break
   if dupe:break
  if dupe:reject['google_overlaps_existing']+=1;continue
  rg=json.loads(g.ExportToJson());coords=roundc(rg['coordinates']);bid='google-'+hashlib.sha256(j(coords).encode()).hexdigest()[:22]
  if bid in seen:reject['google_duplicate']+=1;continue
  geom=ogr.CreateGeometryFromJson(j({'type':'Polygon','coordinates':coords}))
  if not geom or not geom.IsValid():reject['google_round_invalid']+=1;continue
  a=geom.Clone();a.Transform(tf);area=round(a.GetArea(),1)
  if area<2:reject['google_tiny']+=1;continue
  seen.add(bid);tid=f'{cell[0]}_{cell[1]}';x,y=round(x,7),round(y,7)
  r=[bid,code,x,y,area,6,'illustrative','P',coords,'','unknown',None,float(confidence)]
  if tid not in handles:handles[tid]=open(stage/(tid+'.jsonl'),'w',encoding='utf8')
  handles[tid].write(j(r)+'\n')
  accepted+=1
  z=wards[code];z['count']+=1;z['google_count']+=1;z['area_m2']=round(z['area_m2']+area,1)
  best[code][tid]+=1;bestcoord[(code,tid)]=(x,y)
  if tid not in tiles:tiles[tid]=dict(id=tid,bbox=b,count=0)
  t=tiles[tid];t['count']+=1;t['bbox']=[min(t['bbox'][0],b[0]),min(t['bbox'][1],b[1]),max(t['bbox'][2],b[2]),max(t['bbox'][3],b[3])]
 if n//50000!=(n-sum(1 for _ in open(src)))//50000:print(n,'accepted',accepted,'sec',round(time.time()-t0,1),flush=True)
for h in handles.values():h.close()
for code,z in wards.items():
 if z['osm_count']+z['ms_count']==0 and z['google_count']:
  tid=best[code].most_common(1)[0][0];z['center']=list(bestcoord[(code,tid)])
for p in stage.glob('*.jsonl'):
 tid=p.stem;f=TD/(tid+'.js');tmp=TD/(tid+'.tmp')
 with open(tmp,'w',encoding='utf8') as out:
  out.write('buildingRegister('+j(tid)+',[\n');first=True
  if f.exists():
   with open(f,encoding='utf8') as prev:
    next(prev)
    for ln in prev:
     if ln.startswith(']'):break
     if not first:out.write(',\n')
     out.write(ln.strip().rstrip(','));first=False
  for ln in open(p,encoding='utf8'):
   if not first:out.write(',\n')
   out.write(ln.rstrip());first=False
  out.write('\n]);\n')
 tmp.replace(f);p.unlink()
stage.rmdir()
meta['tiles']=list(tiles.values());meta['count']+=accepted;meta['sources']['Google']=accepted;meta['heights']['illustrative']+=accepted;meta['rejections'].update(reject)
meta['google']={'dataset':'Google Open Buildings v2, GeoParquet Quang Ninh province (Source Cooperative; 2023-09-27)','url':'https://data.source.coop/cholmes/google-open-buildings/v2/geoparquet-admin1/country=VNM/Quang_Ninh.parquet','license':'CC BY 4.0 (Google Open Buildings)','threshold':0.7,'read_after_threshold':n,'added':accepted,'overlap_rule':'Reject if intersection >= 40% of smaller polygon with a nearby Microsoft/OSM footprint.'}
(OUT/'meta.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf8')
print('FINAL',meta['count'],meta['sources'],'tiles',len(tiles),'wards',sum(z['count']>0 for z in wards.values()),dict(reject),flush=True)
