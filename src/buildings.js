'use strict';
/* V17: local lazy-load tiles across the province; no user-time external requests. */
var buildingState={init:false,enabled:true,mode:'2d',meta:null,activeKey:null,mapRef:null,focus:'',cache:new Map(),pending:new Map(),byId:new Map(),seq:0,statsSeq:0,activeTiles:[],statsKeep:[]};
const BUILDING_MIN_ZOOM=14.2, BUILDING_SOURCE='qn-building-src',BUILDING_2D='qn-building-footprints',BUILDING_3D='qn-building-extrusions';
function buildingMeta(){if(!buildingState.meta)buildingState.meta=JSON.parse($('buildings-meta').textContent);return buildingState.meta;}
function buildingZone(id){return buildingMeta().zones.find(z=>z.id===String(id));}
function buildingInRect(b,x,y){return x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3];}
function buildingIntersects(a,b){return a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];}
function buildingStatus(s){$('building-status').textContent=s;$('building-status').hidden=!(simpleState.on||typeof inspectMode19==='function'&&inspectMode19());}
function buildingZoom(){return ready&&map&&typeof map.getZoom==='function'?map.getZoom():0;}
function buildingBounds(){if(!ready||!map||!map.getBounds)return null;const b=map.getBounds();if(b&&typeof b.getWest==='function')return [b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];if(b&&b._sw&&b._ne)return [b._sw.lng,b._sw.lat,b._ne.lng,b._ne.lat];return null;}
function buildingTiles(b){return buildingMeta().tiles.filter(t=>buildingIntersects(t.bbox,b));}
function buildingRegister(key,rows){
 const fs=rows.map(r=>{const [id,code,lon,lat,area,h,hs,typ,coords,name,kind,levels,confidence]=r;const z=buildingZone(code);
 const src=id.startsWith('osm-')?'OSM':id.startsWith('google-')?'Google':'Microsoft';
 const p={id,source:src,zone:code,ward_code:code,ward:z?.name||'',lon,lat,area_m2:area,height_m:h,height_kind:hs,name,kind,levels,confidence:confidence??null,source_url:src==='OSM'?'https://www.openstreetmap.org/way/'+id.slice(8):src==='Google'?'https://sites.research.google/gr/open-buildings/':'https://github.com/microsoft/GlobalMLBuildingFootprints'};
 return {type:'Feature',geometry:{type:typ==='P'?'Polygon':'MultiPolygon',coordinates:coords},properties:p};});
 buildingState.cache.set(key,fs);
}
function buildingTile(t){
 if(buildingState.cache.has(t.id))return Promise.resolve(buildingState.cache.get(t.id));
 if(buildingState.pending.has(t.id))return buildingState.pending.get(t.id);
 const p=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.async=true;s.src='data/buildings_v17/tiles/'+t.id+'.js';
  const cleanup=()=>{s.remove();buildingState.pending.delete(t.id);};
  s.onload=()=>{cleanup();if(!buildingState.cache.has(t.id))reject(new Error('Tile chưa đăng ký: '+t.id));else resolve(buildingState.cache.get(t.id));};
  s.onerror=()=>{cleanup();reject(new Error('Không mở được dữ liệu '+t.id));};
  document.head.append(s);
 });
 buildingState.pending.set(t.id,p);return p;
}
function buildingPrune(){
 const keep=new Set([...buildingState.activeTiles,...buildingState.statsKeep]);
 if(buildingState.cache.size<=85)return;
 for(const k of buildingState.cache.keys()){if(buildingState.cache.size<=85)break;if(!keep.has(k)&&!buildingState.pending.has(k))buildingState.cache.delete(k);}
}
function buildingSetupMap(){
 if(!buildingState?.init||!map||buildingState.mapRef===map)return;
 buildingState.mapRef=map;buildingState.activeKey=null;
 map.addSource(BUILDING_SOURCE,{type:'geojson',data:marketCollection([]),maxzoom:18,buffer:48,tolerance:.45});
 const before=map.getLayer('qn-pois')?'qn-pois':undefined;
 map.addLayer({id:BUILDING_2D,type:'fill',source:BUILDING_SOURCE,minzoom:BUILDING_MIN_ZOOM,layout:{visibility:'none'},paint:{'fill-color':['case',['==',['get','height_kind'],'illustrative'],'#b6b7b0','#61b2a5'],'fill-opacity':.75,'fill-outline-color':'#828984'}},before);
 map.addLayer({id:BUILDING_3D,type:'fill-extrusion',source:BUILDING_SOURCE,minzoom:BUILDING_MIN_ZOOM,layout:{visibility:'none'},paint:{'fill-extrusion-color':['case',['==',['get','height_kind'],'illustrative'],'#c9c7bf','#53a99b'],'fill-extrusion-height':['get','height_m'],'fill-extrusion-base':0,'fill-extrusion-opacity':.9}},before);
 if(map.on)map.on('moveend',buildingRefresh);buildingRefresh();
}
function buildingClear(){buildingState.seq++;buildingState.activeKey=null;buildingState.activeTiles=[];buildingState.byId.clear();if(map&&map.getSource(BUILDING_SOURCE))map.getSource(BUILDING_SOURCE).setData(marketCollection([]));}
async function buildingRefresh(){
 if(!buildingState?.init)return;
 const on=(simpleState.on||typeof inspectMode19==='function'&&inspectMode19())&&buildingState.enabled;
 for(const [id,v] of [['building-show',buildingState.enabled],['building-2d',buildingState.mode==='2d'],['building-3d',buildingState.mode==='3d']])$(id).setAttribute('aria-pressed',String(v));
 if(!ready||!map||!map.getLayer(BUILDING_2D)){buildingStatus('Công trình: dữ liệu sẽ hiển thị khi bản đồ tải.');return;}
 map.setLayoutProperty(BUILDING_2D,'visibility',on&&buildingState.mode==='2d'?'visible':'none');
 map.setLayoutProperty(BUILDING_3D,'visibility',on&&buildingState.mode==='3d'?'visible':'none');
 if(!on){buildingClear();if(simpleState.on)buildingStatus('Đã ẩn công trình.');else $('building-status').hidden=true;return;}
 const view=buildingBounds(),code=simpleState.view==='region'?simpleState.region:'',z=buildingZone(code);
 if(buildingZoom()<BUILDING_MIN_ZOOM||!view){buildingClear();buildingStatus(typeof inspectMode19==='function'&&inspectMode19()?'Phóng gần để xem công trình.':(z?z.name+' · '+fmt(z.count)+' công trình ghi nhận. ':'Công trình toàn tỉnh · '+fmt(buildingMeta().count)+' đường bao. ')+'Phóng gần hoặc bấm 3D để xem mô hình.');return;}
 const ts=buildingTiles(view),key=ts.map(t=>t.id).sort().join('|')+'@'+code;
 if(key===buildingState.activeKey){const el=$('building-status');el.textContent=el.textContent.replace(/^[23]D/,buildingState.mode.toUpperCase());return;}
 const seq=++buildingState.seq;buildingState.activeKey=key;buildingState.activeTiles=ts.map(t=>t.id);
 if(!ts.length){map.getSource(BUILDING_SOURCE).setData(marketCollection([]));buildingState.byId.clear();buildingStatus('Không có đường bao ghi nhận trong khu vực đang xem. Không đồng nghĩa không có công trình thực tế.');return;}
 buildingStatus('Đang tải '+ts.length+' ô công trình cục bộ…');
 const results=await Promise.allSettled(ts.map(buildingTile));
 if(seq!==buildingState.seq||!ready||map!==buildingState.mapRef)return;
 let features=[],bad=0;for(const r of results){if(r.status==='fulfilled'){for(const f of r.value)if(!code||f.properties.ward_code===code)features.push(f);}else bad++;}
 buildingState.byId=new Map(features.map(f=>[f.properties.id,f]));map.getSource(BUILDING_SOURCE).setData(marketCollection(features));buildingPrune();
 if(bad){buildingState.activeKey=null;buildingStatus('Thiếu '+bad+' ô dữ liệu — hãy giải nén toàn bộ thư mục và thử phóng lại. Đã nạp '+fmt(features.length)+' công trình.');}
 else buildingStatus(buildingState.mode.toUpperCase()+' · '+(z?z.name+' · ':'')+fmt(features.length)+' công trình trong các ô đang nạp. Xám: cao 6 m minh họa; xanh: nguồn có thông tin độ cao.');
}
function buildingPitch(mode,opts={}){if(ready&&map&&map.easeTo)map.easeTo({pitch:mode==='3d'?53:0,bearing:mode==='3d'?-15:0,duration:650,...opts});}
function buildingFocus(id){
 const z=buildingZone(id);if(!z)return;
 buildingState.focus=z.id;$('building-zone').value=z.id;buildingState.enabled=true;
 if(ready&&map)buildingPitch(buildingState.mode,{center:z.center,zoom:16});
 buildingRefresh();
}
function buildingSetMode(mode){
 buildingState.mode=mode==='3d'?'3d':'2d';buildingState.enabled=true;
 if(mode==='3d'&&buildingZoom()<BUILDING_MIN_ZOOM){
  if(typeof inspectMode19==='function'&&inspectMode19()){buildingPitch('3d');buildingRefresh();return;}
   const p=simpleState.place,code=simpleState.region||buildingState.focus;
  if(simpleState.view==='region'&&code)buildingFocus(code);
  else if(p)buildingPitch('3d',{center:[p.lon,p.lat],zoom:16});
  else {const z=buildingZone(code)||[...buildingMeta().zones].sort((a,b)=>b.count-a.count)[0];if(z)regionSelect(z.id,false,true);}
 }else buildingPitch(buildingState.mode);
 buildingRefresh();
}
function buildingOnMode(on){if(!buildingState?.init)return;if(!on&&buildingState.mode==='3d')buildingPitch('2d');if(on&&buildingState.mode==='3d')buildingPitch('3d');buildingRefresh();}
function buildingLabel(p){const kinds={yes:'Công trình',house:'Nhà ở',apartments:'Chung cư',hotel:'Khách sạn',commercial:'Thương mại',retail:'Bán lẻ',industrial:'Công nghiệp',warehouse:'Nhà kho',school:'Trường học',hospital:'Bệnh viện',office:'Văn phòng',public:'Công trình công cộng',terrace:'Nhà liền kề',roof:'Mái che',unknown:'Công trình chưa phân loại'};return kinds[p.kind]||'Công trình ('+p.kind+')';}
function buildingHeightText(p){if(p.height_kind==='osm_height')return fwNum(p.height_m)+' m · thẻ height OSM (chưa đo kiểm)';if(p.height_kind==='osm_levels')return fwNum(p.height_m)+' m · ước tính '+p.levels+' tầng × 3,2 m';if(p.height_kind==='ms_estimate')return fwNum(p.height_m)+' m · ước tính từ Microsoft';return 'Chưa có chiều cao · hiển thị 6 m minh họa';}
function buildingPick(e){
 if(!simpleState.on||!buildingState.enabled||!ready||!map||buildingZoom()<BUILDING_MIN_ZOOM)return false;
 const id=buildingState.mode==='3d'?BUILDING_3D:BUILDING_2D;
 if(!map.getLayer(id))return false;
 const hit=map.queryRenderedFeatures(e.point,{layers:[id]})[0];const f=hit&&buildingState.byId.get(String(hit.properties?.id));if(!f)return false;
 const p=f.properties;simpleSelect({lon:p.lon,lat:p.lat,ward:p.ward,label:p.name||buildingLabel(p),kind:'Công trình · '+(p.source==='OSM'?'OSM':p.source==='Google'?'Google Open Buildings':'Microsoft ML'),representative:false,sourceUrl:p.source_url,sourceLabel:'Nguồn hình dạng công trình',building:p},false);return true;
}
function buildingDisplayDetails(p){
 const sec=simpleSection('Thông tin công trình'),g=simpleEl('div','building-detail-grid');
 for(const [k,v] of [['Loại công trình',buildingLabel(p)],['Diện tích đường bao',fmt(p.area_m2)+' m²'],['Chiều cao',buildingHeightText(p)],['Nguồn',p.source==='OSM'?'OpenStreetMap (ODbL)':p.source==='Google'?'Google Open Buildings (CC BY 4.0)':'Microsoft ML (CDLA-Permissive-2.0)']]){const d=simpleEl('div','building-detail-row');d.append(simpleEl('span','',k),simpleEl('strong','',v));g.append(d);}
 if(p.source==='Google'&&p.confidence!=null){const d=simpleEl('div','building-detail-row');d.append(simpleEl('span','','Điểm tin cậy mô hình'),simpleEl('strong','',String(p.confidence)));g.append(d);}
 sec.append(g,simpleEl('p','simple-muted','Vị trí đại diện; diện tích đường bao không phải diện tích sử dụng.'));return sec;
}
function buildingCircleBox(p,r){const dy=r/110.5,dx=r/(111.32*Math.max(.1,Math.cos(p.lat*Math.PI/180)));return [p.lon-dx,p.lat-dy,p.lon+dx,p.lat+dy];}
async function buildingLoadCircles(ps,r){
 const ts=[...new Map(ps.flatMap(p=>buildingTiles(buildingCircleBox(p,r))).map(t=>[t.id,t])).values()];buildingState.statsKeep=ts.map(t=>t.id);
 await Promise.allSettled(ts.map(buildingTile));buildingPrune();
}
function buildingStats(p,r){
 const b=buildingCircleBox(p,r),zs=buildingMeta().zones.filter(z=>buildingIntersects(z.bbox,b));
 if(!zs.length)return {coverage:'none',count:null,area:null,identified:null,density:null};
 const ts=buildingTiles(b);let count=0,area=0,identified=0,missing=0;
 for(const t of ts){const fs=buildingState.cache.get(t.id);if(!fs){missing++;continue;}for(const f of fs){const q=f.properties;if(!buildingInRect(b,q.lon,q.lat)||marketDistance([p.lon,p.lat],[q.lon,q.lat])>r)continue;count++;area+=q.area_m2;identified+=q.height_kind!=='illustrative';}}
 return {coverage:missing?'loading':'partial',count,area,identified,missing,density:null};
}
function buildingSurveyFill(sec,p,r,finished=false){
 const s=buildingStats(p,r);sec.replaceChildren(simpleEl('h3','','Công trình xung quanh'));
 if(s.coverage==='none'){sec.append(simpleEl('p','simple-muted','Ngoài phạm vi dữ liệu tỉnh.'));return;}
 if(s.coverage==='loading'&&!finished){sec.append(simpleEl('p','simple-muted','Đang tải các ô dữ liệu trong bán kính…'));return;}
 if(s.coverage==='loading'&&finished){sec.append(simpleEl('p','simple-warning','Một số ô dữ liệu chưa mở được, chỉ thống kê phần đã tải.'));}
 const g=simpleEl('div','simple-metrics building-metrics');g.append(simpleMetric(s.count,'Dấu vết công trình'),simpleMetric(Math.round(s.area),'Tổng diện tích đường bao (m²)'));sec.append(g,simpleEl('p','simple-muted','Đếm theo điểm đại diện trong bán kính và ranh giới tỉnh; phủ dữ liệu không đồng nghĩa kiểm kê đầy đủ.'));
}
function buildingSurveyCard(p,r){const sec=simpleSection('Công trình xung quanh');buildingSurveyFill(sec,p,r);buildingLoadCircles([p],r).then(()=>buildingSurveyFill(sec,p,r,true));return sec;}
function buildingInfo(){
 const m=buildingMeta(),box=$('building-info-body');box.replaceChildren();const g=simpleEl('div','simple-metrics building-info-metrics');g.append(simpleMetric(m.count,'Tổng đường bao'),simpleMetric(m.sources.OSM,'OSM'),simpleMetric(m.sources.Microsoft,'Microsoft ML'),simpleMetric(m.sources.Google||0,'Google Open Buildings'));box.append(g);
 box.append(simpleEl('p','simple-warning',fmt(m.heights.illustrative)+' công trình chưa có chiều cao: khối 6 m minh họa. '+fmt(m.count-m.heights.illustrative)+' có dữ liệu chiều cao hoặc số tầng; không phải mô hình kiến trúc đo đạc.'));
 box.append(simpleEl('p','simple-muted','Microsoft: 5 ô nguồn giao ranh giới tỉnh (bản 24/07/2026); Google Open Buildings: v2, GeoParquet 2023, điểm tin cậy ≥ 0,70. OSM: bổ sung v16. Phạm vi thu thập toàn tỉnh, không cam kết mọi công trình đều có trong dữ liệu.'));
 box.append(makeTable(['Địa bàn','Đường bao','OSM','Microsoft','Google'],[...m.zones].sort((a,b)=>b.count-a.count).map(z=>[z.name,fmt(z.count),fmt(z.osm_count),fmt(z.ms_count),fmt(z.google_count||0)])));
 $('building-info-dialog').showModal();
}
function buildingInit(){
 if(!$('buildings-meta'))return;buildingState.init=true;
 for(const z of [...buildingMeta().zones].sort((a,b)=>a.name.localeCompare(b.name,'vi')))$('building-zone').append(uxOption(z.id,z.name));
 $('building-zone').onchange=()=>{const code=$('building-zone').value;if(typeof inspectMode19==='function'&&inspectMode19()){if(code){const f=wardMap.get(code);inspectSelect19('wards',f);regionFitMain(code);}else{inspectClear19();if(ready)fit([raw.city],10);}return;}if(code)regionSelect(code,true,false);else simpleHome();};
 $('building-show').onclick=()=>{buildingState.enabled=!buildingState.enabled;if(!buildingState.enabled&&buildingState.mode==='3d'){buildingState.mode='2d';buildingPitch('2d');}buildingRefresh();if(typeof inspectValidate19==='function')inspectValidate19();};
 $('building-2d').onclick=()=>buildingSetMode('2d');$('building-3d').onclick=()=>buildingSetMode('3d');$('building-info-open').onclick=buildingInfo;
 if(ready&&map)buildingSetupMap();else buildingRefresh();
}
if(document.getElementById('building-show'))buildingInit();
