"""Derive road/link length by ward from unchanged V4 GeoJSON using PyQGIS.
Roads are clipped to every ward, measured geodesically on WGS84, and exclude
highway=construction/proposed. Includes paths, footways and service roads.
The result is not road-network accessibility, nor an official statistic.
Run with QGIS Python: python tools/calculate_road_metrics.py
"""
from pathlib import Path
import hashlib, json
from qgis.core import (QgsApplication, QgsVectorLayer, QgsSpatialIndex,
    QgsGeometry, QgsDistanceArea, QgsCoordinateReferenceSystem, QgsProject)
app=QgsApplication([],False); app.initQgis()
base=Path(__file__).resolve().parents[1]
src=base/"GIS/03_Export"
files=[src/"quang_ninh_roads.geojson",src/"quang_ninh_wards_population.geojson"]
roads,wards=[QgsVectorLayer(str(f),f.stem,"ogr") for f in files]
assert roads.isValid() and wards.isValid() and wards.featureCount()==54
idx=QgsSpatialIndex(); geoms={}
excluded=0
for f in roads.getFeatures():
    if f["highway"] in ("construction","proposed"):
        excluded+=1;continue
    if not f.hasGeometry() or f.geometry().isEmpty():continue
    idx.addFeature(f);geoms[f.id()]=f.geometry()
measure=QgsDistanceArea();measure.setSourceCrs(QgsCoordinateReferenceSystem("EPSG:4326"),QgsProject.instance().transformContext());measure.setEllipsoid("WGS84")
results={};errors=[]
for f in wards.getFeatures():
    ward=f.geometry()
    if not ward.isGeosValid():ward=ward.makeValid()
    if ward.isEmpty():raise RuntimeError(f"Empty geometry: {f['ward_code']}")
    total=0
    for i in idx.intersects(ward.boundingBox()):
        g=geoms[i]
        if not g.intersects(ward):continue
        clipped=g.intersection(ward)
        if clipped.lastError():errors.append((str(f["ward_code"]),i,clipped.lastError()));continue
        if clipped.isEmpty():continue
        total+=measure.measureLength(clipped)
    results[str(f["ward_code"])]=round(total/1000,6)
    print(f["ward_name"],results[str(f["ward_code"])],flush=True)
assert not errors,errors[:10]
assert len(results)==54 and all(x>=0 for x in results.values())
out={"method":"QGIS spatial intersection; WGS84 geodesic length; excludes highway=construction/proposed; includes paths and service roads; ward lengths calculated independently; shared boundary lines may be counted in both wards.",
     "source_sha256":{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in files},
     "road_features":roads.featureCount(),"eligible_features":len(geoms),"excluded_features":excluded,"ward_road_km":results}
(base/"GIS/road_metrics_v5.json").write_text(json.dumps(out,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
print("PASS",len(results),"ward metrics",len(geoms),"eligible roads",excluded,"excluded",flush=True)
# QGIS shutdown can cause teardown errors in some Python environments; remove layers first.
del roads,wards,idx,geoms
