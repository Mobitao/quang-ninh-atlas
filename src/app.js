'use strict';
const $=id=>document.getElementById(id);
const raw=window.ATLAS_DATA;
if(!raw||!['city','wards','roads','pois','companies','groupMap','links','types','aliasMap'].every(k=>Object.prototype.hasOwnProperty.call(raw,k))){$('boot-error').hidden=false;throw new Error('Thiếu tệp dữ liệu triển khai');}
for(const f of raw.roads.features)f.properties.source_url='https://www.openstreetmap.org/way/'+f.properties.osm_id;
Object.assign(businessGroups,raw.groupMap);
const roadMetrics=JSON.parse($('metrics').textContent);
const layers={city:['qn-city-hit','qn-city-line'],wards:['qn-ward-hit','qn-ward-line'],population:['qn-density'],roads:['qn-road-casing','qn-alleys','qn-streets'],pois:['qn-pois'],companies:['qn-companies']};
const checkboxes=Array.from(document.querySelectorAll('input[data-layer]'));
const formatter=new Intl.NumberFormat('vi-VN');
const fmt=v=>Number.isFinite(Number(v))&&v!==null&&v!==''?formatter.format(Number(v)):'Không có';
const densityFormat=v=>Number.isFinite(Number(v))&&v!==null?formatter.format(Math.round(Number(v))):'Không có';
const wardData=raw.wards;
for(const feature of wardData.features){
 const p=feature.properties;
 p.density_people_km2=p.areaKm2>0&&Number.isFinite(p.avg_population_2025_preliminary)?p.avg_population_2025_preliminary/p.areaKm2:null;
}
const densityClasses=[
 {min:0,max:100,label:'Dưới 100',color:'#edf0e3'},
 {min:100,max:300,label:'100 – dưới 300',color:'#bed6c4'},
 {min:300,max:1000,label:'300 – dưới 1.000',color:'#8db6aa'},
 {min:1000,max:3000,label:'1.000 – dưới 3.000',color:'#548e88'},
 {min:3000,max:Infinity,label:'Từ 3.000',color:'#245c64'}
];
const densityExpression=['step',['coalesce',['get','density_people_km2'],0],densityClasses[0].color,...densityClasses.slice(1).flatMap(c=>[c.min,c.color])];
for(const c of densityClasses){let item=document.createElement('div');item.className='leg-row';let swatch=document.createElement('i');swatch.className='swatch';swatch.style.backgroundColor=c.color;let label=document.createElement('span');label.textContent=c.label;item.append(swatch,label);$('legend-items').append(item)}
const wardMap=new Map(wardData.features.map(f=>[String(f.properties.ward_code),f]));
const totalPopulation=wardData.features.reduce((sum,f)=>sum+f.properties.avg_population_2025_preliminary,0);
$('count-wards').textContent=fmt(wardData.features.length);
$('count-pop').textContent=fmt(totalPopulation);
$('count-roads').textContent=fmt(raw.roads.features.length);
$('count-points').textContent=fmt(raw.pois.features.length)+' / '+fmt(raw.companies.features.length);
$('count-pois').textContent=fmt(raw.pois.features.length);
$('count-companies').textContent=fmt(raw.companies.features.length);
for(const f of [...wardData.features].sort((a,b)=>a.properties.ward_name.localeCompare(b.properties.ward_name,'vi'))){
 const option=document.createElement('option');option.value=String(f.properties.ward_code);option.textContent=f.properties.ward_name;$('ward-select').append(option)
}
const fixedBounds = new WeakMap();
function boundsFor(...collections){
 const fixed = collections.length === 1 && (collections[0] === raw.city || collections[0] === wardData);
 if (fixed && fixedBounds.has(collections[0])) return fixedBounds.get(collections[0]);
 let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
 function visit(coords){
  if(Array.isArray(coords)&&typeof coords[0]==='number'&&typeof coords[1]==='number'){xmin=Math.min(xmin,coords[0]);ymin=Math.min(ymin,coords[1]);xmax=Math.max(xmax,coords[0]);ymax=Math.max(ymax,coords[1]);}
  else if(Array.isArray(coords)){coords.forEach(visit);}
 }
 for(const c of collections){for(const f of c.features||[]){visit(f.geometry.coordinates);}}
 if(![xmin,ymin,xmax,ymax].every(Number.isFinite))throw Error('Không xác định được phạm vi');
 const bounds = [[xmin,ymin],[xmax,ymax]];
 if (fixed) fixedBounds.set(collections[0], bounds);
 return bounds;
}
let map=null, ready=false, generation=0, timer=null;
const status=$('status');
function report(message,state=''){status.textContent=message;status.className='status '+state;}
function controls(enabled){
 for(const input of checkboxes)input.disabled=!enabled;
 for(const id of ['all-on','all-off','fit-all','fit-sample','market-pick'])$(id).disabled=!enabled;
}
function banner(title,message){$('legend-toggle').hidden=true;$('empty').hidden=false;$('legend').hidden=true;$('point-legend').hidden=true;$('empty-title').textContent=title;$('empty-detail').textContent=message;}
function addSource(id,data){map.addSource(id,{type:'geojson',data});}
function addLayer(id,type,source,paint){map.addLayer({id,type,source,paint});}
function fit(data,maxZoom=10){map.fitBounds(boundsFor(...data),{padding:45,duration:650,maxZoom});}
let legendOpen=true;
$('legend-toggle').onclick=()=>{legendOpen=!legendOpen;syncVisibility()};
function syncVisibility(){
 if(!ready||!map)return;
 for(const box of checkboxes){const visible=box.checked?'visible':'none';for(const id of layers[box.dataset.layer])if(map.getLayer(id))map.setLayoutProperty(id,'visibility',visible);}
 refreshFocus();$('legend-toggle').hidden=false;$('legend-toggle').textContent=legendOpen?'Ẩn chú giải':'Hiện chú giải';
 $('legend-business').hidden=!checkboxes.find(b=>b.dataset.layer==='companies').checked;$('legend-poi').hidden=!checkboxes.find(b=>b.dataset.layer==='pois').checked;
 $('legend').hidden=!legendOpen||!checkboxes.find(b=>b.dataset.layer==='population').checked;
 $('point-legend').hidden=!legendOpen||!checkboxes.some(b=>['pois','companies'].includes(b.dataset.layer)&&b.checked);
 if(typeof atlasApplyVisibility==='function')atlasApplyVisibility();
 if(typeof v9SyncPoiChips==='function')v9SyncPoiChips();
 if(typeof inspectValidate19==='function')inspectValidate19();
}
function toggleAll(visible){for(const c of checkboxes)c.checked=visible;syncVisibility();}
for(const c of checkboxes)c.addEventListener('change',syncVisibility);
$('all-on').addEventListener('click',()=>toggleAll(true));$('all-off').addEventListener('click',()=>toggleAll(false));
$('fit-all').addEventListener('click',()=>{if(ready)fit([raw.city],10);});
$('fit-sample').addEventListener('click',()=>{if(!ready)return;const found=activeResults.companies; if(!found.length){report('Không có điểm kinh doanh phù hợp để định vị.','wait');return;} checkboxes.find(c=>c.dataset.layer==='companies').checked=true;syncVisibility();fit([{features:found}],15);});
function row(label,value,href){
 const div=document.createElement('div');div.className='detail-row';
 const span=document.createElement('span');span.textContent=label;
 let node;if(href&&/^https:\/\//i.test(href)){node=document.createElement('a');node.href=href;node.target='_blank';node.rel='noopener noreferrer';}else{node=document.createElement('b');}
 node.textContent=value??'Không có';div.append(span,node);return div;
}
const companyStatus = v => ({
 'matched_name_and_area':'Đã đối chiếu tên và địa bàn',
 'matched_site_historical_operator_source':'Đã đối chiếu nguồn lịch sử về cơ sở',
 'osm_only_not_registry_verified':'OSM – chưa đối chiếu pháp nhân',
 'overture_only_not_registry_verified':'Overture – chưa đối chiếu pháp nhân'
}[v] || 'Chưa xác minh');
const companyScope = v => ({
 'company_or_business_unit':'Công ty hoặc đơn vị kinh doanh',
 'branch_or_operating_unit':'Chi nhánh hoặc cơ sở hoạt động',
 'named_corporate_branch':'Cơ sở mang tên thương hiệu',
 'company_site_candidate':'Ứng viên cơ sở công ty',
 'named_company_candidate':'Ứng viên tên công ty',
 'named_business_site':'Cơ sở kinh doanh có tên'
}[v] || v);
const posName=k=>({node:'Điểm trên bản đồ',source_point:'Tọa độ từ nguồn',point_on_surface:'Điểm trong ranh giới đối tượng',representative_point:'Điểm đại diện',factory:'Nhà máy',mine:'Mỏ',port:'Cảng',mapped_business_point:'Vị trí kinh doanh'}[k]||'Chưa xác định');
function showDetails(kind,p,navigate=true){
 if(typeof inspectMode19==='function'&&inspectMode19()){const f=inspectFind19(kind,p);if(f)inspectSelect19(kind,f);return;}
 const body=$('details');body.replaceChildren();
 let title='',items=[],isSample=kind==='companies'&&!String(p.verification_status).startsWith('matched_');
 const badge=document.createElement('span');badge.className='badge-inline'+(isSample?' sample':'');badge.textContent=kind==='companies'?companyStatus(p.verification_status):['roads','pois'].includes(kind)?'OpenStreetMap':kind==='city'?'Địa giới cấp tỉnh/thành':'Đơn vị cấp xã';body.append(badge);
 if(kind==='city'){
  title=p.name||'Quảng Ninh';items=[['Mã cấp tỉnh',p.code],['Diện tích theo nguồn thuộc tính',fmt(p.areaKm2)+' km²'],['Diện tích polygon hiển thị',fmt(Math.round(p.geometryAreaKm2*100)/100)+' km²'],['Số đơn vị cấp xã',fmt(wardData.features.length)],['Dân số trung bình 2025 (sơ bộ)',fmt(totalPopulation)+' người']];
 }else if(kind==='wards'||kind==='population'){
  const full=wardMap.get(String(p.ward_code||p.code))?.properties||p;
  title=full.ward_name||full.fullName||full.name;items=[['Mã đơn vị',full.ward_code||full.code],['Dân số trung bình 2025 (sơ bộ)',fmt(full.avg_population_2025_preliminary)+' người'],['Diện tích theo nguồn thuộc tính',fmt(full.areaKm2)+' km²'],['Diện tích polygon hiển thị',fmt(Math.round(full.geometryAreaKm2*100)/100)+' km²'],['Mật độ dân số',densityFormat(full.density_people_km2)+' người/km²'],['POI ghi nhận',fmt(raw.pois.features.filter(f=>String(f.properties.ward_code)===String(full.ward_code)).length)],['Điểm doanh nghiệp ghi nhận',fmt(raw.companies.features.filter(f=>String(f.properties.ward_code)===String(full.ward_code)).length)]];
 }else if(kind==='roads'){
  title=p.name||'Đường chưa có tên trong OSM';items=[['Loại đường',roadNames[p.highway]||'Chưa phân loại'],['Mã OSM',p.osm_id],['Nguồn','Xem đối tượng OpenStreetMap',p.source_url]];
 }else if(kind==='pois'){
  title=p.name||poiLabel(p.category)+' · Chưa có tên trong nguồn';items=[['Loại POI',poiLabel(p.category)],['Vị trí đại diện',posName(p.position_type)],['Nguồn','Xem đối tượng OpenStreetMap',p.source_url]];
 }else if(kind==='companies'){
  title=p.company_name;items=[['Mã nội bộ',p.company_id],['Mã số thuế',p.tax_code||'Chưa xác minh'],['Trạng thái',companyStatus(p.verification_status)],['Loại hình',poiLabel(p.industry)],['Phạm vi',companyScope(p.record_scope)],['Nguồn đối chiếu',p.registry_source?'Xem nguồn':'Chưa có',p.registry_source],['Địa chỉ theo nguồn',p.raw_address],['Vị trí đại diện',posName(p.position_type)],['Đơn vị cấp xã',p.ward_name],['Mã đơn vị',p.ward_code],['Kinh độ / Vĩ độ',p.longitude+' / '+p.latitude],['Bộ dữ liệu',p.source_dataset],['Nguồn','Xem nguồn tọa độ',p.source_url]];
  if(p.source_release)items.push(['Phiên bản nguồn',p.source_release],['Mã bản ghi nguồn',p.source_record_id],['Điểm tin cậy nguồn (không phải xác minh pháp nhân)',Number(p.source_confidence).toFixed(3)]);
 }
 const h=document.createElement('h4');h.className='detail-title';h.textContent=title||'Thông tin đối tượng';body.append(h);
 if(kind==='pois')items.splice(1,0,['Khu vực',p.ward_name]);
 if(kind==='companies'||kind==='pois'){
  const f=raw[kind].features.find(f=>kind==='companies'?f.properties.site_id===p.site_id:String(f.properties.osm_id)===String(p.osm_id));
  if(f&&marketCenter)items.unshift(['Cách tâm khảo sát',number2(marketDistance(marketCenter,f.geometry.coordinates))+' km']);
  if(f&&kind==='pois')items.push(['Kinh độ / Vĩ độ',f.geometry.coordinates.join(' / ')]);
  if(kind==='companies'){
   const names=['Cách tâm khảo sát','Loại hình','Đơn vị cấp xã','Địa chỉ theo nguồn','Phạm vi','Mã số thuế'];
   const rank=key=>names.includes(key)?names.indexOf(key):100;
   items=items.filter(([key])=>key!=='Trạng thái').sort((a,b)=>rank(a[0])-rank(b[0]));
  }
 }
 const extra=document.createElement('details'),sum=document.createElement('summary');sum.textContent='Thông tin bổ sung và nguồn dữ liệu';extra.append(sum);
 for(const [label,value,href] of items)(/Mã số thuế|Kinh độ|^Nguồn$|Mã nội bộ|Vị trí đại diện|Mã đơn vị|Bộ dữ liệu|Mã OSM|Phiên bản|Mã bản ghi|Điểm tin cậy|Nguồn đối chiếu/.test(label)?extra:body).append(row(label,value||'Chưa có thông tin',href));
 if(extra.children.length>1)body.append(extra);
 if(kind==='wards'||kind==='population'){const b=document.createElement('button');b.className='btn primary full';b.textContent='Lọc theo khu vực này';b.onclick=()=>{marketCenter=null;$('ward-select').value=String(p.ward_code);marketApply(true);setTab('dashboard')};body.append(b)}
 if(kind==='companies'){badge.textContent=verified18(p);extra.append(row('Xác định tọa độ',p.coordinate_method),row('Website',p.website||'Chưa có',p.website));}
 if(navigate){setTab('details');if(document.querySelector)requestAnimationFrame(()=>{let e=body;while(e&&e!==document.body){e.scrollTop=0;e=e.parentElement}})}
}
const pickOrder=[['qn-companies','companies'],['qn-pois','pois'],['qn-streets','roads'],['qn-alleys','roads'],['qn-road-casing','roads'],['qn-ward-line','wards'],['qn-density','population'],['qn-ward-hit','wards'],['qn-city-line','city'],['qn-city-hit','city']];
function pick(event){
 if(typeof activePage!=='undefined'&&activePage&&activePage!=='map'&&activePage!=='customers')return;
 if(marketPicking)return;
 const active=pickOrder.filter(([layer,kind])=>checkboxes.find(b=>b.dataset.layer===kind)?.checked&&map.getLayer(layer));
 if(!active.length)return;
 const hits=map.queryRenderedFeatures(event.point,{layers:active.map(([id])=>id)});
 const unique=new Map();
 for(const hit of hits){
  if(!/^qn-(companies|pois)/.test(hit.layer.id))continue;
  unique.set(hit.layer.id.split('-')[1]+(hit.properties.site_id||hit.properties.osm_id),hit);
 }
 const points=[...unique.values()];
 if(points.length>1){const body=$('details');body.replaceChildren(row('Nhiều điểm tại đây','Chọn để xem'));
 for(const h of points){const kind=h.layer.id.startsWith('qn-pois')?'pois':'companies',p=h.properties,b=document.createElement('button');b.className='result-item';b.textContent=kind==='pois'?'POI · '+poiLabel(p.category)+' · '+(p.name||'Chưa có tên'):'Cơ sở · '+p.company_name;b.onclick=()=>showDetails(kind,p);body.append(b)}setTab('details');return}
 for(const [id,kind] of active){const feature=hits.find(f=>f.layer.id===id);if(feature){showDetails(kind,feature.properties||{});return}}
}
function setupLayers(online){
 const STREET=new Set(['motorway','trunk','primary','secondary','tertiary','unclassified','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link']);
 const v9Street={type:'FeatureCollection',features:raw.roads.features.filter(f=>STREET.has(f.properties.highway))};
 const v9Alley={type:'FeatureCollection',features:raw.roads.features.filter(f=>!STREET.has(f.properties.highway))};
 addSource('qn-city',raw.city);addSource('qn-wards',wardData);addSource('qn-streets-src',v9Street);addSource('qn-alleys-src',v9Alley);addSource('qn-pois-src',raw.pois);addSource('qn-companies-src',raw.companies);
 addLayer('qn-city-hit','fill','qn-city',{'fill-color':'#fafaf6','fill-opacity':online?0.015:1});
 addLayer('qn-density','fill','qn-wards',{'fill-color':densityExpression,'fill-opacity':online?0.39:0.85});
 addLayer('qn-ward-hit','fill','qn-wards',{'fill-color':'#2d617f','fill-opacity':0.015});
 addLayer('qn-ward-line','line','qn-wards',{'line-color':'#506b85','line-width':1.05,'line-opacity':0.85});
 addLayer('qn-city-line','line','qn-city',{'line-color':'#245f65','line-width':2.3,'line-opacity':0.95});
 addLayer('qn-road-casing','line','qn-streets-src',{'line-color':'#f8fbfc','line-width':['interpolate',['linear'],['zoom'],7,0.5,12,1.4,16,3.4],'line-opacity':['interpolate',['linear'],['zoom'],8,['match',['get','highway'],['motorway','trunk','primary','secondary','tertiary'],0.85,0.03],12,0.57]});
 addLayer('qn-alleys','line','qn-alleys-src',{'line-color':'#aab7bb','line-width':['interpolate',['linear'],['zoom'],7,0.18,12,0.5,16,1.4],'line-opacity':['interpolate',['linear'],['zoom'],8,['match',['get','highway'],['motorway','trunk','primary','secondary','tertiary'],0.05,0.16],12,0.5]});
 addLayer('qn-streets','line','qn-streets-src',{'line-color':'#6f8087','line-width':['interpolate',['linear'],['zoom'],7,0.3,12,0.85,16,2.4],'line-opacity':['interpolate',['linear'],['zoom'],8,['match',['get','highway'],['motorway','trunk','primary','secondary','tertiary'],0.9,0.35],12,0.72]});
 addLayer('qn-pois','circle','qn-pois-src',{'circle-color':'#b7520c','circle-radius':['interpolate',['linear'],['zoom'],6,1.1,12,2.9,16,5],'circle-stroke-color':'#fff','circle-stroke-width':1.1});
 addLayer('qn-companies','circle','qn-companies-src',{'circle-color':'#006c65','circle-radius':['interpolate',['linear'],['zoom'],6,1.8,12,4,16,6],'circle-stroke-color':'#fff','circle-stroke-width':1.1});
 map.on('click',pick);
 ready=true;controls(true);syncVisibility();fit([raw.city],10);
 marketStart();
 if(typeof atlasSetupLayers==='function')atlasSetupLayers(online);
 if(typeof v9Setup==='function')v9Setup(online);
 if(typeof herSetup==='function')herSetup(online);
 if(typeof fwSetup==='function')fwSetup(online);
 if(typeof bizSetup==='function')bizSetup(online);
 if(typeof recSetup==='function')recSetup(online);
 if(typeof abSetup==='function')abSetup(online);
 if(map.addImage)decorateMap();
 if(typeof simpleSetupMap==='function')simpleSetupMap();
 if(typeof buildingSetupMap==='function')buildingSetupMap();
 if(typeof inspectSetup19==='function')inspectSetup19();
 syncVisibility();
 if(comparisonSnapshot)marketCompare();
}
// Load the actual SDK only on connection, so the analytical dashboard is usable offline.
let sdkLoading=false,fallbackNote='';
function connectWithSdk(token){
 if(typeof window.wemapgl?.Map==='function'){startConnection(token);return}
 if(sdkLoading)return;
 sdkLoading=true;$('connect').disabled=true;report('Đang tải thư viện WeMap SDK…','wait');
 banner('Đang tải WeMap SDK','Dashboard vẫn có thể sử dụng trong khi tải thư viện.');
 const script=document.createElement('script');script.src='https://unpkg.com/wemap-gl-js@0.0.4/dist/wemap-gl.js';script.async=true;
 const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/wemap-gl-js@0.0.4/dist/wemap-gl.css';
 let finished=false;
 const done=ok=>{if(finished)return;finished=true;clearTimeout(loadTimer);sdkLoading=false;
  if(ok&&typeof window.wemapgl?.Map==='function'){startConnection(token);return}
  script.remove();css.remove();$('connect').disabled=false;
  banner('Chưa tải được WeMap','Kiểm tra kết nối Internet hoặc thử kết nối lại. Dữ liệu phân tích vẫn sẵn sàng.');report('Không tải được thư viện WeMap SDK.','error');
 };
 const loadTimer=setTimeout(()=>done(false),20000);script.onload=()=>done(true);script.onerror=()=>done(false);
 document.head.append(css,script);
}
$('token-form').addEventListener('submit',e=>{e.preventDefault();const token=$('token').value.trim();if(token){$('config').close?.();connectWithSdk(token)}});
function startConnection(token){
 if(token)fallbackNote='';
 const id=++generation;ready=false;controls(false);cancelPicking();clearTimeout(timer);
 $('token').value='';if(map){try{map.remove()}catch(_){}map=null}
 $('connect').disabled=true;banner('Đang kết nối','WeMap đang tải bản đồ nền, sau đó ứng dụng đọc 6 lớp dữ liệu.');report('Đang khởi tạo WeMap SDK…','wait');
 let loaded=false,authError=false;
 const finish=()=>{clearTimeout(timer);$('connect').disabled=false;};
 const fallback=reason=>{
  if(id!==generation||!token)return;
  authError=true;clearTimeout(timer);finish();
  fallbackNote=reason;
  report('Không dùng được nền trực tuyến ('+reason+') — đang chuyển sang nền nội bộ.','wait');
  connectWithSdk('');
 };
 try{
  map=new wemapgl.Map({container:'map',...(token?{accessToken:token}:{}),style:token?'wemap://osm-bright/style.json':{version:8,sources:{},layers:[{id:'sea',type:'background',paint:{'background-color':'#cfe6f0'}}]},center:[107.30,21.10],zoom:8.2});
  // Zoom and compass are provided by the unified map toolbar.
  if(wemapgl.ScaleControl)map.addControl(new wemapgl.ScaleControl({unit:'metric'}),'bottom-right');
  map.on('load',()=>{
   if(id!==generation||authError||loaded)return;
   loaded=true;
   try{setupLayers(Boolean(token));$('empty').hidden=true;finish();$('token').value='';report(token?'WeMap · Nền trực tuyến':('WeMap SDK · Nền nội bộ'+(fallbackNote?' · đã tự chuyển vì '+fallbackNote:'')),'ok');}
   catch(err){ready=false;controls(false);cancelPicking();finish();banner('Bản đồ đã tải nhưng lớp dữ liệu chưa thành công','Gửi ảnh màn hình hoặc kiểm tra lỗi trình duyệt.');report('Lỗi tích hợp lớp dữ liệu. Kiểm tra Console (F12).','error');}
  });
  map.on('error',event=>{
   if(id!==generation)return;
   const err=event?.error;
   const msg=String(err?.message||'');
   const auth=err?.status===401||err?.status===403||/\b(401|403)\b|unauthorized|forbidden|invalid.*(?:token|key)|missing.*(?:token|key)/i.test(msg);
  const net=/Failed to fetch|NetworkError|Load failed|ERR_|timeout/i.test(msg)||err?.status===0;
  if(token&&(auth||net)){fallback(auth?'khoá không hợp lệ':'không kết nối được tới máy chủ WeMap');return;}
  if(auth){
    authError=true;ready=false;controls(false);cancelPicking();finish();banner('Lỗi xác thực','Kiểm tra API Key, quyền truy cập hoặc môi trường mạng. Bảng phân tích dữ liệu vẫn sử dụng được.');report('WeMap trả lỗi xác thực (401/403 hoặc lỗi key).','error');
   }else if(!authError){report(ready?'Đã nạp các lớp nhưng một số tài nguyên bản đồ nền bị lỗi. Kiểm tra hiển thị.':'Đang chờ bản đồ nền; có lỗi tải tài nguyên.','wait');}
  });
  timer=setTimeout(()=>{if(id===generation&&!loaded&&!authError){if(token){fallback('quá 25 giây không tải xong');return;}finish();report('Chưa tải xong sau 90 giây. Kiểm tra Internet hoặc thử kết nối lại.','error');banner('Kết nối chưa hoàn tất','Kiểm tra Wi-Fi, API Key và nhấn Kết nối WeMap lại.');}},token?25000:90000);
 }catch(err){finish();report('Không khởi tạo được WeMap. Kiểm tra kết nối hoặc WebGL.','error');banner('Không thể khởi tạo WeMap','Thử mở bằng Chrome và kiểm tra kết nối mạng.');}
}
