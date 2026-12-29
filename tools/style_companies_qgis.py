"""Update existing project symbology only; run using QGIS Python."""
from qgis.core import *
from pathlib import Path
app=QgsApplication([],False);app.initQgis()
project=QgsProject.instance()
file=Path(__file__).resolve().parents[1]/'GIS/Quang_Ninh_FIXED.qgz'
assert project.read(str(file))
layer=project.mapLayersByName('quang_ninh_companies')[0]
assert layer.isValid() and layer.featureCount()==500
cats=[]
for value,label,color in [
 ('matched_name_and_area','Đối chiếu tên và địa bàn','#5839a5'),
 ('matched_site_historical_operator_source','Đối chiếu nguồn lịch sử','#5839a5'),
 ('osm_only_not_registry_verified','OSM – chưa đối chiếu pháp nhân','#9b80c9'),
 ('overture_only_not_registry_verified','Overture – chưa đối chiếu pháp nhân','#087e8b'),
 ('','Trạng thái khác','#999999'),
]:
 symbol=QgsMarkerSymbol.createSimple({'name':'circle','color':color,'outline_color':'#ffffff','outline_width':'0.18','size':'2.5' if value.startswith('matched_') else '1.8'})
 cats.append(QgsRendererCategory(value,symbol,label))
layer.setRenderer(QgsCategorizedSymbolRenderer('verification_status',cats))
layer.triggerRepaint()
project.setTitle('Quảng Ninh Market Research V4')
assert project.write()
print('Updated QGIS renderer with 4 source status categories')
