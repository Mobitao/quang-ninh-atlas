"""Validate every compact tile and derive a reproducible within-ward 3D focus."""
import json,sys,math
from pathlib import Path
from collections import Counter,defaultdict
BASE=Path(__file__).resolve().parents[1];D=BASE/'data/buildings_v17';m=json.load(open(D/'meta.json'))
wards={z['id']:z for z in m['zones']};count=Counter();src=Counter();height=Counter();byward=defaultdict(Counter);seen=set();focus=defaultdict(Counter);best={}
for t in m['tiles']:
 p=D/'tiles'/(t['id']+'.js');n=0
 with p.open(encoding='utf8') as f:
  assert next(f).strip()=='buildingRegister('+json.dumps(t['id'])+',['
  for line in f:
   if line.startswith(']'):break
   r=json.loads(line.strip().rstrip(','))
   bid,code,lon,lat,area,h,hs,typ,coords,*_=r
   assert bid not in seen and code in wards and area>=2 and h>0 and typ in ('P','M')
   assert t['bbox'][0]-1e-6<=lon<=t['bbox'][2]+1e-6 and t['bbox'][1]-1e-6<=lat<=t['bbox'][3]+1e-6
   seen.add(bid);n+=1;count[code]+=1;height[hs]+=1
   source='OSM' if bid.startswith('osm-') else 'Google' if bid.startswith('google-') else 'Microsoft'
   src[source]+=1;byward[code][source]+=1
   cell=(math.floor(lon/.005),math.floor(lat/.005));focus[code][cell]+=1
   d=(lon-(cell[0]+.5)*.005)**2+(lat-(cell[1]+.5)*.005)**2
   k=(code,cell)
   if k not in best or best[k][0]>d:best[k]=(d,lon,lat)
 assert n==t['count'],(t['id'],n,t['count'])
assert sum(count.values())==m['count']==sum(t['count'] for t in m['tiles']);assert dict(src)==m['sources']
assert all(height[k]==v for k,v in m['heights'].items())
for code,z in wards.items():
 assert count[code]==z['count'] and byward[code]['OSM']==z['osm_count'] and byward[code]['Microsoft']==z['ms_count'] and byward[code]['Google']==z['google_count']
 if count[code] and '--update-focus' in sys.argv:
  cell=focus[code].most_common(1)[0][0];d,x,y=best[(code,cell)];z['center']=[x,y]
if '--update-focus' in sys.argv:
 m['focus_method']='Densest 0.005 degree subcell per ward; choose actual building representative point nearest subcell center.'
 (D/'meta.json').write_text(json.dumps(m,ensure_ascii=False,indent=2),encoding='utf8')
print('PASS validation:',m['count'],'unique IDs /',len(wards),'wards /',len(m['tiles']),'files / source counts',dict(src),'heights',dict(height))
