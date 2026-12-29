from osgeo import gdal,ogr,osr
from pathlib import Path
import re,time
base=Path('data_work')
conf=Path('/usr/share/gdal/osmconf.ini').read_text()
conf=re.sub(r'attributes=([^\n]+)',lambda m:'attributes='+','.join(dict.fromkeys((m.group(1)+',amenity,shop,tourism,office,craft,leisure,healthcare,public_transport,railway,industrial,operator,building,landuse,man_made,aeroway').split(','))),conf)
(base/'osmconf.ini').write_text(conf)
gdal.SetConfigOption('OSM_CONFIG_FILE',str((base/'osmconf.ini').resolve()))
gdal.SetConfigOption('OGR_INTERLEAVED_READING','YES')
gdal.UseExceptions()
src=gdal.OpenEx(str(base/'vietnam.osm.pbf'),gdal.OF_VECTOR)
for l in src:
 l.SetSpatialFilterRect(106.2,20.55,108.3,21.75)
out=ogr.GetDriverByName('GPKG').CreateDataSource(str(base/'extracted.gpkg'))
srs=osr.SpatialReference();srs.ImportFromEPSG(4326)
layers={}
for n,t in [('gis_osm_roads_free',ogr.wkbLineString),('gis_osm_pois_free',ogr.wkbPoint),('gis_osm_pois_a_free',ogr.wkbMultiPolygon),('gis_osm_transport_free',ogr.wkbPoint),('gis_osm_transport_a_free',ogr.wkbMultiPolygon)]:
 l=out.CreateLayer(n,srs,t)
 for k in ['osm_id','osm_type','name','operator','office','fclass']:
  l.CreateField(ogr.FieldDefn(k,ogr.OFTString))
 layers[n]=l
out.StartTransaction()
count=0;seen=0
while True:
 f,l,*_=src.GetNextFeature()
 if f is None:break
 seen+=1
 g=f.GetGeometryRef()
 if not g:continue
 ln=l.GetName();fields=f.keys()
 def v(k):return str(f.GetField(k) or '') if k in fields else ''
 nm=v('name');office=v('office');operator=v('operator')
 if ln=='lines' and v('highway'):
  dest='gis_osm_roads_free';cat=v('highway');typ='way';oid=v('osm_id')
 elif ln in ('points','multipolygons'):
  area=ln=='multipolygons';typ=('way' if v('osm_way_id') else 'relation') if area else 'node';oid=v('osm_way_id') or v('osm_id')
  categories=['amenity','shop','tourism','office','craft','leisure','healthcare','public_transport','railway','industrial','aeroway']
  cat=next((k+':'+v(k) for k in categories if v(k) and v(k)!='no'),'')
  if not cat and (re.search(r'\b(công ty|doanh nghiệp tư nhân|company|corporation)\b',nm,re.I) or v('landuse')=='industrial' and nm): cat='industrial:site'
  if not cat:continue
  if typ=='relation' and v('type')=='boundary':continue
  dest='gis_osm_pois_a_free' if area else 'gis_osm_pois_free'
 else:continue
 if not oid:continue
 of=ogr.Feature(layers[dest].GetLayerDefn())
 for k, val in [('osm_id',oid),('osm_type',typ),('name',nm),('operator',operator),('office',office),('fclass',cat)]:of.SetField(k,val)
 of.SetGeometry(g)
 layers[dest].CreateFeature(of);count+=1
 if count%20000==0:print('extract',count,'seen',seen,flush=True)
out.CommitTransaction();print('done',seen,count,flush=True)
out=None
