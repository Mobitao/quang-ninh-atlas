'use strict';
/* v15 — trải nghiệm map-first. Giao diện thường dùng không đòi hỏi chọn A/B hay đọc thuật ngữ GIS.
   Các công cụ v14 vẫn được giữ trong chế độ chuyên sâu. */
var simpleState={ready:false,on:false,view:'home',place:null,region:'',pickMode:'region',picking:false,layerState:{companies:true,pois:true,population:false,roads:true},expertLayers:null,compareRows:[]};
const SIMPLE_LAYERS=['companies','pois','population','roads'];
function simpleEl(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function simpleBtn(text,fn,cls='simple-secondary'){const b=simpleEl('button',cls,text);b.type='button';b.onclick=fn;return b;}
function simpleMsg(text){$('simple-message').textContent=text||'';$('simple-message').hidden=!text;}
function simplePlaces(){if(!Array.isArray(project.simplePlaces))project.simplePlaces=[];return project.simplePlaces;}
function simpleSame(a,b){if(a?.siteKey&&b?.siteKey)return a.siteKey===b.siteKey;return !!(a&&b&&marketDistance([a.lon,a.lat],[b.lon,b.lat])<0.01);}
function simpleSaved(p){return simplePlaces().some(x=>simpleSame(x,p));}
function simpleSetActiveNav(){for(const [id,on] of [['quick-map',simpleState.on&&simpleState.view!=='saved'],['quick-saved',simpleState.on&&simpleState.view==='saved']]){$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on));}$('quick-saved-count').textContent=String(simplePlaces().length);}
function simpleLayers(){for(const k of SIMPLE_LAYERS){const b=checkboxes.find(c=>c.dataset.layer===k);const s=$('simple-layer-'+k);if(b&&s){s.setAttribute('aria-pressed',String(b.checked));s.classList.toggle('on',b.checked);}}}
function simpleResize(){if(ready&&map&&map.resize)setTimeout(()=>map&&map.resize(),80);}
function simpleSetPicking(on){simpleState.picking=on;if(map&&map.getCanvas)map.getCanvas().style.cursor=on?'crosshair':'';$('simple-pick').textContent=on?'Hủy chọn vị trí':'Khảo sát một điểm cụ thể';if(on)simpleMsg('Bấm vào vị trí bạn muốn khảo sát.');}
function simpleApplyMode(on){
 simpleState.on=on;document.body.dataset.simple=on?'yes':'no';$('simple-panel').hidden=!on;$('simple-bar').hidden=!on;if(!on)$('simple-mobile-details').hidden=true;
 $('quick-tools').open=false;
 if(on){$('v9-hint').hidden=true;$('v9-card').hidden=true;for(const k of SIMPLE_LAYERS){const cb=checkboxes.find(c=>c.dataset.layer===k);if(cb)cb.checked=simpleState.layerState[k];}}
 else {simpleSetPicking(false);if(simpleState.expertLayers)for(const c of checkboxes)if(c.dataset.layer in simpleState.expertLayers)c.checked=simpleState.expertLayers[c.dataset.layer];}
 if(ready)syncVisibility();simpleLayers();simpleSetActiveNav();simpleMapDraw();simpleResize();if(typeof buildingOnMode==='function')buildingOnMode(on);window.atlasPanels?.sync();
}
function simpleEnter(view='home'){
 if(!simpleState.on){
  simpleState.expertLayers=Object.fromEntries(checkboxes.map(c=>[c.dataset.layer,c.checked]));
  // Return to full map data; analysis tabs may have left restrictive filters.
  $('market-reset').onclick();
  simpleApplyMode(true);
  setPage('map',{tab:0});
 }
 simpleState.view=view;if(view==='saved'){simpleState.place=null;regionClear();}simpleSetPicking(false);simpleMsg('');simpleRender();
}
function simpleExpert(tab='map'){
 if(simpleState.on){simpleSetPicking(false);simpleApplyMode(false);}
 $('quick-tools').open=false;setTab(tab);simpleSetActiveNav();
}
function simpleOnPage(name,panes){
 if(!simpleState?.ready)return;
 if(simpleState.on&&(name!=='map'||!panes.has('dashboard')))simpleApplyMode(false);
}
function simpleHome(){simpleState.place=null;regionClear();simpleState.pickMode='region';if($('region-mode')){$('region-mode').setAttribute('aria-pressed','true');$('point-mode').setAttribute('aria-pressed','false');}simpleEnter('home');if(typeof buildingRefresh==='function'&&buildingState?.init)buildingRefresh();}
function simpleRoadPoint(f){const g=f.geometry;if(!g)return null;const lines=g.type==='LineString'?[g.coordinates]:g.coordinates;if(!Array.isArray(lines))return null;const best=lines.reduce((a,b)=>b.length>a.length?b:a,[]);return best.length?best[Math.floor(best.length/2)]:null;}
function simpleRoadIndex(){
 const names=new Map();
 for(const f of raw.roads.features){const title=(f.properties.name||'').trim();if(!title)continue;const xy=simpleRoadPoint(f);if(!xy||!Number.isFinite(xy[0]))continue;
  const key=marketNormalize(title)+'|'+Math.round(xy[0]*20)+'|'+Math.round(xy[1]*20);
  if(!names.has(key))names.set(key,{kind:'road',id:String(f.properties.osm_id),title,sub:'Đường · đoạn ghi nhận trong OSM',key:marketNormalize(title),feature:f});
 }
 return [...names.values()];
}
function simplePlaceFromWard(code){
 const c=uxCenterFromWard(code);if(!c)return null;
 return {...c,label:recPool().get(String(code)).name,kind:'Địa bàn · điểm đại diện',representative:true};
}
function simpleFeaturePlace(kind,f,xy){
 const p=f.properties||{},exact=f.geometry&&f.geometry.type==='Point'?f.geometry.coordinates:xy;
 if(!exact)return null;
 const ward=p.ward_name||fwWardOf(exact[0],exact[1])||'';
 const title=kind==='company'?p.company_name:kind==='poi'?(p.name||poiLabel(p.category)):p.name;
 return {siteKey:kind==='road'?null:key18(f),meta18:kind==='road'?null:p,lon:exact[0],lat:exact[1],ward,label:title||'Vị trí đã chọn',kind:kind==='company'?'Cơ sở kinh doanh · mẫu':kind==='poi'?'Tiện ích · '+poiLabel(p.category):'Đường · vị trí trên đường',representative:false,address:kind==='company'?p.raw_address||'':'',sourceUrl:p.source_url||'',sourceLabel:kind==='company'?(p.source_dataset||'Nguồn tọa độ'):'OpenStreetMap'};
}
function simpleSelect(p,zoom=true){
 if(!p||!Number.isFinite(p.lon)||!Number.isFinite(p.lat))return;
 if(!simpleState.on)simpleEnter('home');
 regionClear();simpleState.place=p;simpleState.view='place';simpleState.pickMode='point';$('region-mode').setAttribute('aria-pressed','false');$('point-mode').setAttribute('aria-pressed','true');simpleSetPicking(false);simpleMsg('');simpleRender();
 if(typeof buildingRefresh==='function'&&buildingState?.init)buildingRefresh();
 if(zoom&&ready&&map){try{fit([marketCircle([p.lon,p.lat],abRadius())],15);}catch(e){}}
 // On narrow screens place details beneath map, without taking over map panning.
}
function simpleSearchSelect(it){
 if(!simpleState?.ready||(!simpleState.on&&it.kind!=='road'))return false;
 let p=null;
 if(it.kind==='ward'){regionSelect(it.id,true);return true;}
 else if(it.kind==='heritage'){const h=herById(it.id);if(h)p={lon:h.lon,lat:h.lat,ward:h.ward||fwWardOf(h.lon,h.lat),label:h.name,kind:'Địa danh',representative:false};}
 else if(it.kind==='road')p=simpleFeaturePlace('road',it.feature,simpleRoadPoint(it.feature));
 else if(it.kind==='company'||it.kind==='poi')p=simpleFeaturePlace(it.kind,it.feature);
 if(!p)return false;simpleSelect(p);return true;
}
function simpleMapClick(e){
 if(!simpleState?.ready||!simpleState.on||activePage!=='map')return false;
 if(!e.lngLat)return false; // legacy mocked events
 const xy=[Number(e.lngLat.lng),Number(e.lngLat.lat)];if(!xy.every(Number.isFinite))return true;
 if(simpleState.pickMode==='region'&&!simpleState.picking&&!(e.point&&map.getZoom()>=13&&map.queryRenderedFeatures(e.point,{layers:['qn-companies','qn-pois','qn-companies-icons','qn-pois-icons'].filter(id=>map.getLayer(id))}).length)){const code=regionAt(xy[0],xy[1]);if(code){if(simpleState.view!=='region'||simpleState.region!==code)regionSelect(code,true);}else simpleMsg('Bấm vùng nằm trong ranh giới Quảng Ninh.');return true;}
 const savedLayer=map.getLayer('simple-pin');if(savedLayer&&!simpleState.picking){const found=map.queryRenderedFeatures(e.point,{layers:['simple-pin']});if(found.length&&found[0].properties.role==='saved'){const co=found[0].geometry?.coordinates||xy;const p=simplePlaces().find(p=>marketDistance([p.lon,p.lat],co)<.01);if(p){simpleSelect(p,false);return true;}}}
 const ids=['qn-companies','qn-pois','qn-companies-icons','qn-pois-icons','qn-streets','qn-alleys'].filter(id=>map.getLayer(id));
 const hits=ids.length?map.queryRenderedFeatures(e.point,{layers:ids}):[];
 const points=hits.filter(f=>/^qn-(companies|pois)/.test(f.layer.id));
 if(points.length){const unique=new Map();for(const h of points){const k=h.layer.id.includes('companies')?'company':'poi';const p=h.properties;const key=key18(h);if(!unique.has(key)||k==='company'){const src=raw[k==='company'?'companies':'pois'].features.find(f=>String(k==='company'?f.properties.site_id:f.properties.osm_id)===String(k==='company'?p.site_id:p.osm_id));const place=simpleFeaturePlace(k,src||h,xy);if(place)unique.set(key,place);}}
  if(unique.size>1&&!simpleState.picking){simpleState.place=null;simpleState.view='hits';simpleState.hits=[...unique.values()];simpleRender();return true;}
  if(unique.size&&!simpleState.picking){simpleSelect([...unique.values()][0],false);return true;}
 }
 if(!simpleState.picking&&typeof buildingPick==='function'&&buildingPick(e))return true;
 const ward=fwWardOf(xy[0],xy[1]);
 if(!ward){simpleMsg('Vị trí nằm ngoài địa bàn có dữ liệu. Chọn một điểm khác trong Quảng Ninh.');simpleSetPicking(false);return true;}
 const road=!simpleState.picking&&hits.find(f=>f.layer.id==='qn-streets'||f.layer.id==='qn-alleys');
 const label=road&&road.properties.name?road.properties.name:'Vị trí tại '+ward;
 simpleSelect({lon:xy[0],lat:xy[1],ward,label,kind:'Vị trí chọn trên bản đồ',representative:false},false);return true;
}
function simpleSetupMap(){
 if(!map||map.getSource('simple-src'))return;
 map.addSource('simple-src',{type:'geojson',data:marketCollection([])});
 map.addLayer({id:'simple-region-fill',type:'fill',source:'simple-src',filter:['==',['get','role'],'region'],paint:{'fill-color':'#128573','fill-opacity':.20}},map.getLayer('qn-road-casing')?'qn-road-casing':undefined);
 map.addLayer({id:'simple-radius-fill',type:'fill',source:'simple-src',filter:['==',['get','role'],'radius'],paint:{'fill-color':'#16776e','fill-opacity':.12}});
 map.addLayer({id:'simple-radius-line',type:'line',source:'simple-src',filter:['==',['get','role'],'radius'],paint:{'line-color':'#136e64','line-width':2,'line-dasharray':[3,2]}});
 map.addLayer({id:'simple-region-line',type:'line',source:'simple-src',filter:['==',['get','role'],'region'],paint:{'line-color':'#087363','line-width':3.2,'line-opacity':.96}});
 map.addLayer({id:'simple-pin',type:'circle',source:'simple-src',filter:['all',['!=',['get','role'],'radius'],['!=',['get','role'],'region']],paint:{'circle-color':['match',['get','role'],'selected','#bc482c','#6550a1'],'circle-radius':['match',['get','role'],'selected',9,6],'circle-stroke-color':'#fff','circle-stroke-width':3}});
 simpleMapDraw();simpleLayers();
}
function simpleMapDraw(){
 if(!simpleState?.ready||!ready||!map||!map.getSource('simple-src'))return;
 const features=[],sel=simpleState.view==='place'?simpleState.place:null;
 if(simpleState.on){
  if(simpleState.view==='region'&&simpleState.region){const f=wardMap.get(simpleState.region);if(f)features.push({...f,properties:{role:'region',code:simpleState.region}});}
  for(const p of simplePlaces())if(!simpleSame(p,sel))features.push({type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{role:'saved'}});
  if(sel&&simpleState.view==='place'){
   const circle=marketCircle([sel.lon,sel.lat],abRadius());for(const f of circle.features)features.push({...f,properties:{role:'radius'}});
   features.push({type:'Feature',geometry:{type:'Point',coordinates:[sel.lon,sel.lat]},properties:{role:'selected'}});
  }
 }
 map.getSource('simple-src').setData(marketCollection(features));
 for(const k of ['simple-radius-fill','simple-radius-line','simple-pin','simple-region-fill','simple-region-line'])map.setLayoutProperty(k,'visibility',simpleState.on?'visible':'none');
}
function simpleRadiusControl(){
 const label=simpleEl('label','simple-radius-label','Phạm vi xung quanh');
 const r=simpleEl('select','simple-select');r.setAttribute('aria-label','Bán kính khảo sát');
 for(const n of [.5,1,2,3,5])r.append(uxOption(String(n),String(n).replace('.',',')+' km'));
 r.value=String(abRadius());r.onchange=()=>{project.centers.radius=Number(r.value);projectSave();abRefresh();simpleRender();if(simpleState.place&&ready)fit([marketCircle([simpleState.place.lon,simpleState.place.lat],abRadius())],15);};
 label.append(r);return label;
}
function simpleMetric(v,l){const d=simpleEl('div','simple-metric');d.append(simpleEl('strong','',fmt(v)),simpleEl('span','',l));return d;}
function simpleSection(title){const d=simpleEl('section','simple-section');d.append(simpleEl('h3','',title));return d;}
function simpleRenderHome(body){
 const sec=simpleSection('Địa bàn đáng khảo sát');sec.append(simpleEl('p','simple-muted','Phạm vi: '+projectScopeLabel()+' · '+(project.customWeights?'Trọng số tùy chỉnh':'Trọng số mặc định')+'. Điểm xét dân cư, đường và tiện ích. Cạnh tranh hiển thị riêng.'));
 const res=recCompute();for(const r of res.ranked.slice(0,5)){
  const b=simpleBtn('',()=>regionSelect(r.code,true),'simple-place-row');const wrap=simpleEl('div');wrap.append(simpleEl('strong','',r.name),simpleEl('small','','Điểm phù hợp tương đối: '+Math.round(r.score)+'/100'));b.append(wrap,simpleEl('span','simple-arrow','›'));sec.append(b);wrap.append(simpleEl('small','',brief18(r)));
 }
 if(!res.ranked.length)sec.append(simpleEl('p','simple-muted','Chưa đủ dữ liệu để xếp hạng.'));
 sec.append(simpleBtn('Xem toàn bộ xếp hạng',()=>simpleExpert('rec'),'simple-text-btn'));
 body.append(sec);
 const bottom=simpleSection('Đã có mặt bằng?');bottom.append(simpleEl('p','simple-muted','Tìm tên đường hay điểm gần đó, rồi bấm lên bản đồ để xác định vị trí chính xác.'));
 body.append(bottom);
}
function simpleRenderPlace(body){
 const p=simpleState.place;if(!p)return;
 const info=simpleEl('div','simple-place-info');
 info.append(simpleEl('p','simple-place-type',p.kind),simpleEl('p','simple-muted',(p.ward||'Chưa xác định xã/phường')+' · '+p.lat.toFixed(5)+', '+p.lon.toFixed(5)));
 if(p.meta18)placeInfo18(info,p);else if(p.address)info.append(simpleEl('p','simple-address','Địa chỉ theo nguồn: '+p.address));
 if(!p.meta18&&p.sourceUrl&&/^https:\/\//i.test(p.sourceUrl)){const a=simpleEl('a','simple-source-link',p.sourceLabel||'Xem nguồn');a.href=p.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';info.append(a);}
 if(p.representative)info.append(simpleEl('p','simple-warning','Đây là điểm đại diện của địa bàn, chưa phải mặt bằng thực tế. Bấm bản đồ để chọn vị trí chính xác.'));
 body.append(info);
 if(p.building&&typeof buildingDisplayDetails==='function')body.append(buildingDisplayDetails(p.building));
 const acts=simpleEl('div','simple-actions');
 const saved=simpleSaved(p);acts.append(simpleBtn(saved?'✓ Đã lưu · bỏ lưu':'＋ Lưu vị trí',()=>simpleToggleSave(p),saved?'simple-secondary':'simple-primary'),simpleBtn('Xem bản đồ',()=>{if(ready)fit([marketCircle([p.lon,p.lat],abRadius())],15);},'simple-secondary'));
 acts.append(simpleBtn('Thêm vào kế hoạch khảo sát',()=>{if(!fwState.stops.some(x=>simpleSame(x,p)))fwAdd(p.lon,p.lat,p.label);simpleMsg('Đã có trong kế hoạch khảo sát.')}));body.append(acts);
 const sec=simpleSection('Xung quanh vị trí này');sec.append(simpleRadiusControl());
 const a=abStats(p,abRadius()),metrics=simpleEl('div','simple-metrics');
 metrics.append(simpleMetric(a.indicators,'Điểm tạo nhu cầu'),simpleMetric(a.direct,directLabel211()),simpleMetric(fineValue211(a.indirect),'Có thể thay thế'),simpleMetric(fineValue211(a.unclassified),'Chưa phân loại'),simpleMetric(a.support,'Tiện ích hỗ trợ'));sec.append(metrics);
 sec.append(simpleEl('p','simple-muted','Số điểm ghi nhận trong bán kính '+abRadius()+' km (đường chim bay). Không phải số khách thực tế hoặc tổng số đối thủ.'));
 if(a.wardPop!==null)sec.append(simpleEl('p','simple-muted','Dân số '+(a.ward||'địa bàn')+': '+fmt(a.wardPop)+' người (sơ bộ 2025, toàn xã/phường).'));
 sec.append(simpleEl('p','simple-muted',advice18(a)));
 const rings=simpleEl('details','method-box');rings.append(simpleEl('summary','','Phân bố theo khoảng cách'),ringTable211(a));sec.append(rings);body.append(sec);
 if(typeof buildingSurveyCard==='function')body.append(buildingSurveyCard(p,abRadius()));
 const nearby=simpleSection('Cùng ngành gần nhất');
 if(!a.list.length)nearby.append(simpleEl('p','simple-muted','Chưa thấy cơ sở cùng ngành trong mẫu. Cần kiểm tra ngoài thực tế.'));
 for(const d of a.list){
  const b=simpleBtn('',()=>{const kind=d.type==='Cơ sở mẫu'?'company':'poi';simpleSelect({...simpleFeaturePlace(kind,d.src),fromKm:d.dist},false);},'simple-place-row');
  const wrap=simpleEl('div');wrap.append(simpleEl('strong','',d.name),simpleEl('small','',d.type+' · '+fwNum(d.dist)+' km'));b.append(wrap,simpleEl('span','simple-arrow','›'));nearby.append(b);
 }
 body.append(nearby);
 const next=simpleEl('div','simple-actions');next.append(simpleBtn('Tính hòa vốn',simpleOpenFinance),simpleBtn('Xem danh sách đã lưu',()=>simpleEnter('saved')));
 body.append(next);
}
function simpleRenderSaved(body){
 const saved=simplePlaces();
 const sec=simpleSection('Danh sách vị trí ('+saved.length+'/3)');
 if(!saved.length){sec.append(simpleEl('p','simple-muted','Chưa có vị trí nào. Bấm một điểm trên bản đồ hoặc tìm địa điểm rồi chọn Lưu vị trí.'));
 sec.append(simpleBtn('Khám phá bản đồ',simpleHome,'simple-primary'));body.append(sec);return;}
 for(const p of saved){const row=simpleEl('div','simple-saved-row');const b=simpleBtn('',()=>simpleSelect(p),'simple-place-row');const w=simpleEl('div');w.append(simpleEl('strong','',p.label),simpleEl('small','',p.ward||p.kind));b.append(w,simpleEl('span','simple-arrow','›'));const del=simpleBtn('×',()=>simpleToggleSave(p),'simple-remove');del.setAttribute('aria-label','Bỏ lưu '+p.label);row.append(b,del);sec.append(row);}
 sec.append(simpleRadiusControl(),simpleBtn('So sánh '+saved.length+' vị trí',simpleOpenCompare,'simple-primary'));if(saved.length<2)sec.append(simpleEl('p','simple-muted','Lưu thêm một vị trí để so sánh trực tiếp.'));
 body.append(sec);
 const next=simpleSection('Bước tiếp theo');next.append(simpleBtn('Lập kế hoạch khảo sát',simpleField),simpleBtn('Tính hòa vốn nhanh',simpleOpenFinance));
 body.append(next);
}
function simpleRender(){
 if(!simpleState.on)return;
 const prev18=simpleState.lastShown18;const now18=simpleState.place||simpleState.region||simpleState.view;if(prev18!==now18){$('simple-panel').scrollTop=0;simpleState.lastShown18=now18}
 const v=simpleState.view,body=$('simple-body');body.replaceChildren();$('simple-mobile-details').hidden=!['place','hits','region'].includes(v);$('simple-industry').value=project.industry;$('simple-profile').hidden=v==='hits';
 $('simple-intro').hidden=v!=='home';$('simple-back').hidden=v==='home';
 $('simple-title').textContent=v==='home'?'Khám phá thị trường':v==='saved'?'Vị trí đã lưu':v==='hits'?'Chọn địa điểm':v==='region'?(wardMap.get(simpleState.region)?.properties.ward_name||'Địa bàn'):simpleState.place?.label||'Vị trí';
 $('simple-panel-kicker').textContent=v==='region'?'KHẢO SÁT THEO VÙNG':v==='place'?'KHẢO SÁT QUANH ĐÂY':v==='saved'?'DANH SÁCH CỦA BẠN':'QUẢNG NINH';
 if(v==='home')simpleRenderHome(body);else if(v==='region')regionRender(body);else if(v==='place')simpleRenderPlace(body);else if(v==='saved')simpleRenderSaved(body);else if(v==='hits'){
  for(const p of simpleState.hits||[])body.append(simpleBtn(p.label+' · '+p.kind,()=>simpleSelect(p,false),'simple-place-row'));
 }
 simpleSetActiveNav();simpleMapDraw();
 if(prev18!==now18&&v!=='home')window.atlasPanels?.simpleSelection();
}
function simpleToggleSave(p){
 const list=simplePlaces(),i=list.findIndex(x=>simpleSame(x,p));
 if(i>=0){list.splice(i,1);projectSave();simpleRender();simpleMsg('Đã bỏ lưu vị trí.');return;}
 if(list.length>=3){simpleMsg('Bạn đã lưu 3 vị trí. Bỏ một vị trí trong danh sách để lưu điểm mới.');return;}
 list.push({...p});projectSave();simpleRender();simpleMsg('Đã lưu '+p.label+'. Mở Đã lưu để so sánh.');
}
function simpleCompareData(){
 const ps=simplePlaces(),ss=ps.map(p=>abStats(p,abRadius()));
 return {headers:['Chỉ số',...ps.map(p=>p.label)],rows:[
 ['Điểm tạo nhu cầu',...ss.map(a=>a.indicators)],[directLabel211(),...ss.map(a=>a.direct)],['Có thể thay thế',...ss.map(a=>fineValue211(a.indirect)??'—')],['Cùng ngành chưa phân loại',...ss.map(a=>fineValue211(a.unclassified)??'—')],['Tiện ích hỗ trợ',...ss.map(a=>a.support)],['Tổng điểm tiện ích',...ss.map(a=>a.pois)],['Cơ sở cùng ngành gần nhất',...ss.map(a=>a.nearest?a.nearest.name+' · '+fwNum(a.nearest.dist)+' km':'Chưa thấy trong mẫu')],['Tọa độ',...ps.map(p=>p.lat.toFixed(5)+', '+p.lon.toFixed(5))],
 ...((typeof buildingStats==='function'&&buildingState?.init)?[['Công trình ghi nhận (phạm vi dữ liệu)',...ps.map(p=>{const b=buildingStats(p,abRadius());return b.coverage==='none'?'Ngoài dữ liệu':b.coverage==='loading'?'Chưa tải đủ ô · '+fmt(b.count):fmt(b.count)+' · theo dữ liệu ghi nhận';})]]:[])
 ]};
}
async function simpleOpenCompare(){
 if(simplePlaces().length<2){simpleMsg('Lưu ít nhất hai vị trí để so sánh.');return;}
 if(typeof buildingLoadCircles==='function')await buildingLoadCircles(simplePlaces(),abRadius());const d=simpleCompareData();$('simple-compare-note').textContent='Ngành '+projectIndustry().short+' · bán kính '+abRadius()+' km. '+compare18();
 $('simple-compare-body').replaceChildren(makeTable(d.headers,d.rows.map(r=>r.map(x=>typeof x==='number'?fmt(x):x))));
 $('simple-compare-dialog').showModal();
}
function simpleField(){
 const ps=simplePlaces();const chosen=ps.length?ps:(simpleState.place?[simpleState.place]:[]);
 for(const p of chosen)if(!fwState.stops.some(s=>simpleSame(s,p)))fwAdd(p.lon,p.lat,p.label);
 if($('simple-compare-dialog').open)$('simple-compare-dialog').close();simpleExpert('fieldwork');
}
function simpleReport(){
 const list=simplePlaces();if(list.length){const a=project.centers.a,b=project.centers.b;const changes=(a&&!simpleSame(a,list[0]))||(b&&(!list[1]||!simpleSame(b,list[1])));const msg='Đưa '+Math.min(list.length,2)+' vị trí lưu đầu tiên vào báo cáo A/B?'+(list.length>2?' Vị trí thứ 3 có trong CSV so sánh.':'')+(changes?' Thao tác thay thế A/B hiện tại.':'');if(typeof window.confirm==='function'&&!window.confirm(msg))return;project.centers.a={...list[0]};project.centers.b=list[1]?{...list[1]}:null;projectSave();abRefresh();}
 simpleExpert('report');
}
function simpleOpenFinance(){$('quick-tools').open=false;$('simple-finance-dialog').showModal();simpleFinancial();}
function simpleFinancial(){
 const vals=['fixed','price','cost','days'].map(k=>$('simple-fin-'+k).value);
 const out=$('simple-fin-result');if(vals.some(s=>s===''||s===null)){out.textContent='Nhập đủ 4 thông số để tính hòa vốn.';return;}
 const [f,p,c,d]=vals.map(Number);
 if(![f,p,c,d].every(Number.isFinite)||f<0||p<=c||c<0||d<1||d>31||!Number.isInteger(d)){out.textContent='Kiểm tra lại: giá bán phải lớn hơn chi phí mỗi đơn, chi phí không âm và ngày mở cửa từ 1 đến 31.';return;}
 const q=Math.ceil(f/(p-c)),day=Math.ceil(q/d);out.replaceChildren(simpleEl('span','','Cần bán ít nhất'),simpleEl('strong','',fmt(day)+' đơn/ngày'),simpleEl('small','',fmt(q)+' đơn/tháng · '+fmt(q*p)+' đ doanh thu hòa vốn/tháng'));
}
function simpleInit(){
 simpleState.ready=true;uxFillIndustry('simple-industry');
 $('simple-industry').onchange=()=>{uxIndustryChange($('simple-industry').value);simpleRender();};
 $('quick-map').onclick=simpleHome;$('quick-saved').onclick=()=>simpleEnter('saved');$('quick-finance').onclick=simpleOpenFinance;$('quick-field').onclick=()=>simpleExpert('fieldwork');$('quick-report').onclick=simpleReport;
 $('quick-advanced').onclick=()=>simpleExpert('overview');$('quick-settings').onclick=()=>{$('quick-tools').open=false;$('config').showModal();};$('quick-help').onclick=()=>{$('quick-tools').open=false;$('guide').showModal();};
 $('simple-back').onclick=simpleHome;$('simple-mobile-details').onclick=()=>{window.atlasPanels?.open('left');const el=$('simple-panel');if(el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'start'});};$('simple-reset-map').onclick=()=>{simpleState.place=null;simpleHome();if(ready)fit([raw.city],10);};
 $('simple-pick').onclick=()=>{if(simpleState.picking){regionMode('region');simpleMsg('Đã hủy chọn vị trí.');return}regionMode('point');simpleSetPicking(true);};
 for(const k of SIMPLE_LAYERS)$('simple-layer-'+k).onclick=()=>{const c=checkboxes.find(b=>b.dataset.layer===k);if(!c)return;c.checked=!c.checked;simpleState.layerState[k]=c.checked;syncVisibility();simpleLayers();};
 $('simple-compare-csv').onclick=async()=>{if(typeof buildingLoadCircles==='function')await buildingLoadCircles(simplePlaces(),abRadius());const d=simpleCompareData();downloadCsv('vi_tri_da_luu.csv',['Ngành','Bán kính (km)',...d.headers],d.rows.map(r=>[projectIndustry().short,abRadius(),...r]));};$('simple-compare-field').onclick=simpleField;
 for(const k of ['fixed','price','cost','days'])$('simple-fin-'+k).addEventListener('input',simpleFinancial);
 $('simple-fin-more').onclick=()=>{$('simple-finance-dialog').close();simpleExpert('finance');};
 simpleEnter('home');
}
if(document.getElementById('simple-panel'))simpleInit();

if(document.querySelector){
 subtype18();
 try{$('guide18').hidden=localStorage.getItem('guide18')==='1'}catch{}
}
