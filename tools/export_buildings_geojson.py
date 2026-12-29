"""Export compact v17 tiles to standard GeoJSON for QGIS; no dependencies.
python tools/export_buildings_geojson.py --ward 06652 --output ha_tu.geojson
Omit --ward for all 54 wards (large output). Use --list to get codes.
"""
import json,argparse
from pathlib import Path
BASE=Path(__file__).resolve().parents[1];D=BASE/'data/buildings_v17'
m=json.load(open(D/'meta.json'));zones={z['id']:z['name'] for z in m['zones']}
a=argparse.ArgumentParser();a.add_argument('--ward');a.add_argument('--output',default='buildings_export.geojson');a.add_argument('--list',action='store_true');args=a.parse_args()
if args.list:
 for k,v in zones.items():print(k,v)
 raise SystemExit
if args.ward and args.ward not in zones:raise SystemExit('Unknown ward code. Use --list.')
target=Path(args.output);n=0
with target.open('w',encoding='utf8') as out:
 out.write('{"type":"FeatureCollection","features":[\n')
 for t in m['tiles']:
  with open(D/'tiles'/(t['id']+'.js'),encoding='utf8') as f:
   next(f)
   for line in f:
    if line.startswith(']'):break
    r=json.loads(line.strip().rstrip(','))
    bid,code,x,y,area,h,hs,typ,coords,name,kind,levels,*extra=r
    if args.ward and code!=args.ward:continue
    source='OSM' if bid.startswith('osm-') else 'Google' if bid.startswith('google-') else 'Microsoft'
    url='https://www.openstreetmap.org/way/'+bid[8:] if source=='OSM' else 'https://sites.research.google/gr/open-buildings/' if source=='Google' else 'https://github.com/microsoft/GlobalMLBuildingFootprints'
    obj={'type':'Feature','geometry':{'type':'Polygon' if typ=='P' else 'MultiPolygon','coordinates':coords},'properties':{'id':bid,'ward_code':code,'ward':zones[code],'source':source,'source_url':url,'lon':x,'lat':y,'area_m2':area,'height_m':h,'height_kind':hs,'levels':levels,'name':name,'kind':kind,'confidence':extra[0] if extra else None}}
    if n:out.write(',\n')
    out.write(json.dumps(obj,ensure_ascii=False,separators=(',',':')));n+=1
 out.write('\n]}')
print('Exported',n,'features to',target)
