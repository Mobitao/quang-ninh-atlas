// Shared site identity: typed OSM links only. Never merge by proximity alone.
function key18(f){const p=f.properties;const k=p.site_id||raw.links[p.source_url]||p.source_url||('poi-'+p.osm_id);return raw.aliasMap?.[k]||k}
function verified18(p){return ({A:'A · Có bằng chứng liên kết pháp nhân',B:'B · Đã đối chiếu tên và vị trí',C:'C · Ghi nhận từ bản đồ'})[p.verification_level]||companyStatus(p.verification_status)}
// Rules use provider category/subcategory tags only, not guesses from establishment names.
// Related means a possible substitute, not a confirmed real competitor.
const typeRules18={
 food:{'Cà phê':/^(coffee_shop|cafe|amenity:cafe)$/,'Nhà hàng':/^(.*restaurant|diner|amenity:restaurant)$/,'Ăn nhanh':/^(fast_food|amenity:fast_food|fast_food_restaurant)$/},
 retail:{'Cửa hàng tiện lợi':/^(convenience|convenience_store|grocery_store|shop:convenience)$/,'Siêu thị':/^(supermarket|shop:supermarket)$/,'Thời trang':/^(.*clothing_store|fashion_and_apparel_store|shop:clothes)$/},
 hotel:{'Khách sạn':/^(hotel|tourism:hotel)$/,'Nhà nghỉ':/^(guest_house|hostel|motel|tourism:guest_house|tourism:hostel|tourism:motel)$/},
 health:{'Nhà thuốc':/^(pharmacy|drugstore|amenity:pharmacy)$/,'Phòng khám':/^(clinic|.*_clinic|amenity:clinic|doctors|amenity:doctors)$/,'Bệnh viện':/^(hospital|amenity:hospital)$/},
 edu:{'Trường học':/^(school|amenity:school)$/,'Mầm non':/^(kindergarten|amenity:kindergarten)$/},
 logistics:{'Cảng':/^(port|harbour|harbor)$/,'Vận tải':/^(transportation_service|logistics|trucking|trucking_company|taxi_service|ferry_boat_company|transportation_company)$/}
};
const relatedRules211={
 food:{'Cà phê':/^(bubble_tea_shop|tea_room|tea_shop|bakery|ice_cream_shop|juice_bar|shop:bakery|amenity:ice_cream)$/,'Nhà hàng':/^(fast_food|fast_food_restaurant|amenity:fast_food|food_court|amenity:food_court)$/,'Ăn nhanh':/^(.*restaurant|diner|amenity:restaurant|food_court|amenity:food_court|bakery|shop:bakery)$/},
 retail:{'Cửa hàng tiện lợi':/^(supermarket|shop:supermarket|marketplace|amenity:marketplace)$/,'Siêu thị':/^(convenience|convenience_store|grocery_store|shop:convenience|marketplace|amenity:marketplace)$/,'Thời trang':/^(fashion_accessories_store|shoe_store|bridal_shop|shop:shoes|shop:fashion_accessories)$/},
 hotel:{'Khách sạn':/^(resort|beach_resort|guest_house|hostel|motel|bed_and_breakfast|holiday_rental_home|tourism:guest_house|tourism:hostel)$/,'Nhà nghỉ':/^(hotel|resort|bed_and_breakfast|holiday_rental_home|tourism:hotel)$/},
 health:{'Nhà thuốc':/^(drugstore|health_and_beauty_store|beauty_supply_store)$/,'Phòng khám':/^(hospital|amenity:hospital)$/,'Bệnh viện':/^(clinic|.*_clinic|amenity:clinic|doctors|amenity:doctors)$/},
 edu:{'Trường học':/^(college|university|amenity:college|amenity:university)$/,'Mầm non':/^(childcare|amenity:childcare)$/},
 logistics:{'Cảng':/^(logistics|ferry_boat_company|transportation_service)$/,'Vận tải':/^(port|harbour|harbor|warehouse|industrial_company)$/}
};
function subtypeActive211(){return !!typeRules18[project.industry]?.[project.sub18]}
function fineValue211(v){return subtypeActive211()?v:null}
function fineFmt211(v){return subtypeActive211()?fmt(v):'—'}
function directLabel211(){return subtypeActive211()?'Cùng loại (ứng viên trực tiếp)':'Cùng ngành (chưa tách loại)'}
function competition18(cs,ps,exclude){
 const ind=projectIndustry(),rule=typeRules18[project.industry]?.[project.sub18],related=relatedRules211[project.industry]?.[project.sub18],rank={direct:3,related:2,unclassified:1},hits=new Map();
 const excluded=raw.aliasMap?.[exclude]||exclude;
 for(const f of [...cs,...ps]){
  const p=f.properties,k=key18(f),co=!!p.site_id;if(k===excluded)continue;
  const type=String(co?(raw.types[p.site_id]||raw.types[k]||p.source_category||''):p.category||'').toLowerCase().trim();
  const qualifies=co?ind.competitor_groups.includes(businessGroups[p.industry]):ind.competitor_cats.includes(p.category);
  let kind=null;
  if(!rule){if(qualifies)kind='direct'}
  else if(rule.test(type))kind='direct';
  else if(related?.test(type))kind='related';
  else if(qualifies)kind='unclassified';
  if(!kind)continue;
  if(!hits.has(k)||rank[kind]>rank[hits.get(k).kind])hits.set(k,{f,kind});
 }
 const all=[...hits.values()].filter(x=>x.kind==='direct').map(x=>x.f);
 const relatedPoints=[...hits.values()].filter(x=>x.kind==='related').map(x=>x.f);
 const unclassifiedPoints=[...hits.values()].filter(x=>x.kind==='unclassified').map(x=>x.f);
 return {comps:all.filter(f=>f.properties.site_id),compPois:all.filter(f=>!f.properties.site_id),direct:all.length,indirect:relatedPoints.length,unclassified:unclassifiedPoints.length,relatedPoints,unclassifiedPoints};
}
const wardSets18=new Map(raw.wards.features.map(f=>[f.properties.ward_code,{cs:[],ps:[]}]));
for(const [kind,group] of [['companies','cs'],['pois','ps']])for(const f of raw[kind].features)wardSets18.get(f.properties.ward_code)?.[group].push(f);
function sector18(code){const {cs=[],ps=[]}=wardSets18.get(String(code))||{};return competition18(cs,ps)}
function pressure211(code){
 const w=recPool().get(String(code)),c=sector18(code);
 return {...c,per1000:w?.pop>0?c.direct/w.pop*1000:null,relatedPer1000:w?.pop>0?c.indirect/w.pop*1000:null,hasBusinessSample:!!wardSets18.get(String(code))?.cs.length};
}
function pressureText211(p){return p.per1000===null?'—':number2(p.per1000)+(p.hasBusinessSample?'':' *')}
function subtypeSelect211(value){
 project.sub18=typeRules18[project.industry]?.[value]?value:'';
 subtype18();projectSave();recRefresh();abRefresh();if(simpleState.on)simpleRender();
 if(typeof marketCompare==='function'&&comparisonSnapshot)marketCompare();
}

function brief18(r){
 const best=scoreExplain(r,projectCriterionLabels()).top[0];
 return (best?'Nổi bật: '+best.label.toLowerCase()+' · ':'')+fmt(sector18(r.code).direct)+' điểm '+(project.sub18||'cùng ngành').toLowerCase()
}
function advice18(a){
 return (a.indicators?'Có '+fmt(a.indicators)+' địa điểm có thể thu hút khách. ':'Chưa thấy điểm thu hút phù hợp trong mẫu. ')+(a.direct?'Đối chiếu giá và lượng khách tại các cơ sở cùng loại.':'Chưa thấy cơ sở cùng loại trong mẫu. Kiểm tra độ phủ dữ liệu tại chỗ.')+' Đếm khách qua lại vào giờ cao điểm và giờ vắng trước khi so sánh.'
}
function compare18(){
 const items=simplePlaces().map(p=>({name:p.label,...abStats(p,abRadius())})).sort((x,y)=>y.direct-x.direct);
 const first=items[0],last=items.at(-1);
 return (first.direct===last.direct?'Các vị trí có số cơ sở cùng loại bằng nhau.':first.name+' ghi nhận nhiều hơn '+last.name+' '+fmt(first.direct-last.direct)+' cơ sở cùng loại.')+' Cần đối chiếu lượng khách và giá thuê thực tế.'
}
function placeInfo18(box,p){
 const x=p.meta18,co=!!x.site_id;
 box.replaceChildren(simpleEl('b','',co?poiLabel(x.industry):poiLabel(x.category)),simpleEl('p','simple-address',(x.address_detail==='locality_only'?'Khu vực theo nguồn: ':'Địa chỉ: ')+(p.address||'Chưa có địa chỉ chi tiết')),simpleEl('p','simple-muted',p.ward||'Chưa rõ địa bàn'),simpleEl('p','simple-muted',co?verified18(x):'OpenStreetMap · Chưa đối chiếu độc lập'));
 if(p.fromKm!=null)box.append(simpleEl('p','simple-muted','Cách tâm trước: '+number2(p.fromKm)+' km'));
 const more=simpleEl('details','extra18');more.append(simpleEl('summary','','Thông tin bổ sung và nguồn dữ liệu'));
 for(const [k,v] of [['Mã nội bộ',x.company_id],['Mã số thuế',x.tax_code],['Nguồn',x.source_dataset||'OpenStreetMap'],['Mã nguồn',x.source_record_id||x.osm_id],['Kinh độ / Vĩ độ',p.lon+' / '+p.lat],['Tọa độ',x.coordinate_method||x.position_type],['Ngày kiểm tra',x.checked_date],['Phiên bản',x.source_release],['Ghi chú',x.notes]])if(v)more.append(row(k,v));
 for(const [k,v] of [['Bản ghi',p.sourceUrl],['Website',x.website],['Đối chiếu',x.registry_source]])if(v)more.append(row(k,'Xem nguồn',v));
 box.append(more)
}
function subtype18(){
 for(const id of ['sub18','rec-subtype211','ab-subtype211']){
 const el=$(id);if(!el)continue;
 el.replaceChildren(uxOption('','Tất cả loại hình trong ngành'),...Object.keys(typeRules18[project.industry]||{}).map(s=>uxOption(s,s)));
 el.value=typeRules18[project.industry]?.[project.sub18]?project.sub18:'';
 el.onchange=()=>subtypeSelect211(el.value);
 }
}
let sites18=[],last18='',roads18=[];
function drawSites18(list){
 sites18=list;last18='';
 if(!map?.getSource('groups18')){map?.getSource('qn-companies-src')?.setData(marketCollection(list));return}
 refresh18()
}
function refresh18(){
 if(!ready||!map?.getSource('groups18'))return;
 const zoom=Math.floor(map.getZoom()),z=Math.min(13,zoom);
 if(last18!==String(z)){
  last18=String(z);const singles=[],clusters=[],cells=new Map();
  if(z>=13)singles.push(...sites18);
  else for(const f of sites18){
   const [x,y]=f.geometry.coordinates,scale=512*2**z/360/46,k=Math.floor(x*scale)+'/'+Math.floor(y*scale*1.07);
   if(!cells.has(k))cells.set(k,[]);cells.get(k).push(f)
  }
  for(const fs of cells.values()){
   if(fs.length===1){singles.push(fs[0]);continue}
   const xy=[0,1].map(i=>fs.reduce((s,f)=>s+f.geometry.coordinates[i],0)/fs.length),id='g18-'+fs.length;
   if(!map.hasImage(id))drawImage(id,44,36,ctx=>{ctx.fillStyle='#086d64';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(22,18,16,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 11px Arial';ctx.fillText(String(fs.length),22,22)});
   clusters.push({type:'Feature',geometry:{type:'Point',coordinates:xy},properties:{icon:id,n:fs.length}})
  }
  map.getSource('qn-companies-src').setData(marketCollection(singles));map.getSource('groups18').setData(marketCollection(clusters))
 }
 if(!map.getSource('streetNames18'))return;
 const names=new Set(),fs=[],bounds=map.getBounds();
 if(zoom>=13)for(const r of roads18){
  if(names.has(r.title)||(!r.major&&zoom<15)||!bounds.contains(r.xy))continue;
  names.add(r.title);const id='street18-'+r.index;
  if(!map.hasImage(id))drawImage(id,Math.ceil(r.title.length*8+32),20,ctx=>{ctx.textAlign='center';ctx.font='bold 11px Arial';ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.fillStyle='#354953';ctx.strokeText(r.title,ctx.canvas.width/4,14);ctx.fillText(r.title,ctx.canvas.width/4,14)});
  fs.push({type:'Feature',geometry:{type:'Point',coordinates:r.xy},properties:{icon:id}});if(fs.length>=65)break
 }
 map.getSource('streetNames18').setData(marketCollection(fs))
}
function mapInit18(online){
 for(const [id,k] of [['groups18','companies'],['streetNames18','roads']]){
  if(online&&k==='roads')continue;
  addSource(id,marketCollection([]));map.addLayer({id,source:id,type:'symbol',layout:{'icon-image':['get','icon'],'icon-padding':k==='roads'?6:0,'icon-allow-overlap':false}});
  if(!layers[k].includes(id))layers[k].push(id)
 }
 if(!roads18.length)roads18=raw.roads.features.filter(f=>f.properties.name).map((f,index)=>({index,title:f.properties.name,xy:simpleRoadPoint(f),major:/^(motorway|trunk|primary|secondary|tertiary)$/.test(f.properties.highway)})).filter(r=>r.xy).sort((a,b)=>b.major-a.major);
 last18='';map.on('moveend',refresh18);refresh18();
 const current=map;new ResizeObserver(()=>{if(ready&&current===map)current.resize()}).observe($('map'))
}
function clusterClick18(e){
 if(!map?.getLayer('groups18')||marketPicking||simpleState?.picking||activePage!=='map'||!e.point)return false;
 const hit=map.queryRenderedFeatures(e.point,{layers:['groups18']})[0];if(!hit)return false;
 map.easeTo({center:hit.geometry.coordinates,zoom:Math.min(14,map.getZoom()+2)});return true
}
