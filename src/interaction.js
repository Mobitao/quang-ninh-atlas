function poiLabel(key){return labelsVI[key]||key||'Chưa phân loại'}
function selectedType(f=applied){return f.industry?poiLabel(f.industry):f.bizGroup||''}
function selectedPoi(f=applied){return f.poiType?poiLabel(f.poiType):f.poiGroup||''}
function selectTypes(id,group,dict,placeholder){
 const el=$(id),option=document.createElement('option');option.value='';option.textContent=placeholder;el.replaceChildren(option);
 marketOptions(id,Object.keys(dict).filter(k=>!group||dict[k]===group),poiLabel);el.value='';
}
function insideRing([x,y],ring){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const [u,v]=ring[i],[w,z]=ring[j];
 if((v>y)!==(z>y)&&x<(w-u)*(y-v)/(z-v)+u)inside=!inside;
 }return inside
}
function inQuangNinh(pt){
 return wardData.features.some(f=>(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).some(poly=>insideRing(pt,poly[0])&&!poly.slice(1).some(r=>insideRing(pt,r))))
}
function overviewGroups(features){
 const counts=new Map();
 for(const f of features){const label=applied.bizGroup||applied.industry?poiLabel(f.properties.industry):businessGroups[f.properties.industry];counts.set(label,(counts.get(label)||0)+1)}
 return Array.from(counts,([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'vi'))
}
function setupGroups(){
 marketOptions('biz-group',Object.values(businessGroups));marketOptions('poi-group',Object.values(poiGroups));
 for(const [id,type,dict,placeholder] of [['biz-group','market-industry',businessGroups,'Tất cả loại hình'],['poi-group','market-poi',poiGroups,'Tất cả loại địa điểm']]){
 const update=()=>selectTypes(type,$(id).value,dict,placeholder);update();$(id).onchange=()=>{update();marketApply(false)};
 }
}
function clearCompare(){
 comparisonSnapshot=null;$('market-comparison').replaceChildren();$('export-compare').disabled=true;$('print-compare').disabled=true
}
function initExtra(){
 $('help').onclick=()=>$('guide').showModal();
 $('list-kind').onchange=()=>{listPage=0;renderResults()};

 $('print-compare').onclick=()=>printReport(true);
 for(const id of ['market-area-a','market-area-b'])$(id).onchange=clearCompare;
}
function exportData(kind){
 const biz=kind==='companies',entries=biz?sortedBusinesses():activeResults.pois.map(feature=>({feature,distance:marketCenter?marketDistance(marketCenter,feature.geometry.coordinates):null}));
 const headers=['Mã điểm','Tên','Nhóm','Loại hình','Mã đơn vị','Xã, phường, đặc khu',...(biz?['Địa chỉ','Mã số thuế','Phạm vi','Đối chiếu nguồn','Bộ dữ liệu','Nguồn đối chiếu','Mã bản ghi nguồn','Phiên bản nguồn','Điểm tin cậy nguồn','Ngày kiểm tra']:['Vị trí đại diện']),'Nguồn tọa độ','Mã phân loại gốc','Kinh độ','Vĩ độ','Phạm vi khảo sát','Bộ lọc','Khoảng cách (km)'];
 const rows=entries.map(({feature:f,distance})=>{
 const p=f.properties,k=biz?p.industry:p.category;
 return [biz?p.site_id:p.osm_id,biz?p.company_name:p.name||'Chưa có tên',(biz?businessGroups:poiGroups)[k],poiLabel(k),p.ward_code,p.ward_name,...(biz?[p.raw_address,p.tax_code,companyScope(p.record_scope),verified18(p),p.source_dataset,p.registry_source,p.source_record_id,p.source_release,p.source_confidence,p.checked_date]:[posName(p.position_type)]),p.source_url,k,...f.geometry.coordinates,scopeText(),filterDescription(),distance===null?null:Number(distance.toFixed(6))]
 });return {headers,rows}
}
