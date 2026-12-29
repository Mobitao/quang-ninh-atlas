"""Partition the published province GeoParquet by coarse first vertex; requires pyarrow."""
import sys,struct
from pathlib import Path
from collections import Counter
import pyarrow.parquet as pq
p=Path(sys.argv[1]);d=Path(sys.argv[2]);d.mkdir(parents=True,exist_ok=True)
for f in d.glob('*.tsv'):f.unlink()
handles={};n=Counter()
for batch in pq.ParquetFile(p).iter_batches(batch_size=32768,columns=['confidence','geometry']):
 for r in batch.to_pylist():
  conf=r['confidence'];w=r['geometry']
  if conf is None or conf<.70 or not w:n['below_confidence']+=1;continue
  # GeoParquet Polygon WKB: byte order, type, ring count, first ring point count, first x/y.
  order='<' if w[0]==1 else '>';typ=struct.unpack_from(order+'I',w,1)[0]
  if typ!=3:n['not_polygon']+=1;continue
  x,y=struct.unpack_from(order+'dd',w,13);k=f'{int(x/.02)}_{int(y/.02)}'
  if k not in handles:handles[k]=open(d/(k+'.tsv'),'w')
  handles[k].write(str(conf)+'\t'+w.hex()+'\n');n['accepted']+=1
for h in handles.values():h.close()
print(dict(n),len(handles))
