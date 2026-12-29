import io, urllib.request, json, math, time
from pathlib import Path
import pyarrow.parquet as pq
import shapely
from shapely.geometry import mapping
# Exact partition containing Quang Ninh; official Overture release 2026-12-16.0.
# Requires pyarrow and shapely. Run from project root with network access.
Path("data_work").mkdir(exist_ok=True)
url="https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/2026-12-16.0/theme=places/type=place/part-00015-5869a337-1c30-5f8b-b560-94c22616ff97-c000.zstd.parquet"
class HttpRange(io.RawIOBase):
    def __init__(self,url):
        self.url=url; self.pos=0;self.size=793874911;self.cache={}
    def readable(self):return True
    def seekable(self):return True
    def tell(self):return self.pos
    def seek(self,offset,whence=0):
        self.pos=offset if whence==0 else self.pos+offset if whence==1 else self.size+offset
        return self.pos
    def read(self,n=-1):
        if n<0:n=self.size-self.pos
        n=min(n,self.size-self.pos)
        if n<=0:return b''
        a,b=self.pos,self.pos+n-1
        k=(a,b)
        if k in self.cache:data=self.cache[k]
        else:
            # exact range; no unbounded full-file read
            for tries in range(3):
                try:
                    req=urllib.request.Request(self.url,headers={'Range':f'bytes={a}-{b}'})
                    with urllib.request.urlopen(req,timeout=60) as response:
                        if response.status!=206 or response.headers.get('Content-Range')!=f'bytes {a}-{b}/{self.size}':raise ValueError(str(response.headers))
                        data=response.read()
                    assert len(data)==n,(len(data),n);break
                except Exception as e:
                    if tries==2:raise
                    print('retry',str(e)[:100],flush=True)
            if n<=1000000:self.cache[k]=data
            print('range',a,b,n,flush=True)
        self.pos+=n;return data
    def readinto(self,b):
        d=self.read(len(b));b[:len(d)]=d;return len(d)
f=HttpRange(url);p=pq.ParquetFile(f,pre_buffer=True)
print('groups',p.num_row_groups,'schema',p.schema,flush=True)
m=p.metadata
s=p.schema
indexes={s.column(i).path:i for i in range(len(s))}
print('bbox indices',{k:v for k,v in indexes.items() if k.startswith('bbox')},flush=True)
groups=[]
for i in range(m.num_row_groups):
    g=m.row_group(i)
    def get(k,attr):
        stats=g.column(indexes[k]).statistics
        return getattr(stats,attr) if stats and stats.has_min_max else None
    boxes=[get('bbox.xmin','min'),get('bbox.ymin','min'),get('bbox.xmax','max'),get('bbox.ymax','max')]
    if any(x is None for x in boxes) or not (boxes[2]<106.438 or boxes[0]>108.094 or boxes[3]<20.685 or boxes[1]>21.665):
        groups.append(i);print('group',i,boxes,g.num_rows,flush=True)
print('selected groups',groups,flush=True)
# restrict to data necessary for provenance and selection.
cols=[k for k in ('id','geometry','bbox','names','categories','confidence','sources','addresses','websites','brand','operating_status','basic_category','taxonomy') if k in p.schema_arrow.names]
print(cols,flush=True)
out=[]
for i in groups:
    t=p.read_row_group(i,columns=cols,use_threads=False)
    for r in t.to_pylist():
        b=r['bbox']
        if not b or not (106.438<=b['xmin']<=108.094 and 20.685<=b['ymin']<=21.665):continue
        g=shapely.from_wkb(r.pop('geometry'))
        if g.geom_type!='Point':continue
        out.append({'type':'Feature','geometry':mapping(g),'properties':r})
    print('selected',len(out),flush=True)
    Path('data_work/overture_qn_bbox.geojson').write_text(json.dumps({'type':'FeatureCollection','features':out},ensure_ascii=False,default=str))
print('done',len(out),flush=True)
