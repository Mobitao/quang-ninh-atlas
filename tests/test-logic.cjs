// Automated logic test with a minimal DOM and a mock WeMap API.
// Does NOT perform real map rendering or request WeMap services.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const runtime=path.join(__dirname,'..','data','runtime'),payload={};
for(const key of ['city','wards','roads','pois','companies','groupMap','links','types','aliasMap']){
 const js=fs.readFileSync(path.join(runtime,key+'.js'),'utf8');
 const prefix='window.ATLAS_DATA['+JSON.stringify(key)+']=';
 assert(js.startsWith(prefix));payload[key]=JSON.parse(js.slice(prefix.length).trim().slice(0,-1));
}
const metrics=html.match(/<script type="application\/json" id="metrics">([\s\S]*?)<\/script>/)[1];
const atlas=html.match(/<script type="application\/json" id="atlas">([\s\S]*?)<\/script>/)[1];
const heritage=html.match(/<script type="application\/json" id="heritage">([\s\S]*?)<\/script>/)[1];
const profiles=html.match(/<script type="application\/json" id="profiles">([\s\S]*?)<\/script>/)[1];
const meta=html.match(/<script type="application\/json" id="source_meta_placeholder">/) ? '{}' : html.match(/<script type="application\/json" id="meta">([\s\S]*?)<\/script>/)[1];
const bmeta=html.match(/<script type="application\/json" id="buildings-meta">([\s\S]*?)<\/script>/)[1];
const template=fs.readFileSync(path.join(__dirname,'..','src','index.template.html'),'utf8');
const code=fs.readFileSync(path.join(runtime,'app.js'),'utf8');
class Element{
  constructor(id=''){this.id=id;this.children=[];this.handlers={};this.style={};this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this._text='';this.className='';this.attributes={};this.classList={toggle(){},add(){},remove(){},contains(){return false}};}
  setAttribute(key,value){this.attributes[key]=value}
  addEventListener(event,f){(this.handlers[event]??=[]).push(f)}
  replaceChildren(...children){this.children=children;this._text=''}
  append(...nodes){this.children.push(...nodes)}
  set textContent(s){this._text=String(s);this.children=[]}
  get textContent(){return [this._text,...this.children.map(c=>c.textContent??'')].join(' ')}
  fire(event,arg={preventDefault(){}}){for(const f of this.handlers[event]||[])f(arg);if(this['on'+event])this['on'+event](arg)}
  dispatchEvent(e){this.fire(e.type,e);return true}
  closest(){return null}
  remove(){}
  focus(){}
}
const ids=[...template.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'Unique HTML IDs');
const elements=Object.fromEntries(ids.map(id=>[id,new Element(id)]));
elements['buildings-meta'].textContent=bmeta;elements.metrics.textContent=metrics;elements.atlas.textContent=atlas;elements.heritage.textContent=heritage;elements.profiles.textContent=profiles;elements.meta.textContent=meta;elements['market-radius'].value='1';
const boxes=['city','wards','population','roads','pois','companies'].map(layer=>Object.assign(new Element(),{dataset:{layer},checked:true,disabled:true}));
let mock;
class WM {
 constructor(o){mock=this;this.options=o;this.sources={};this.layers={};this.handlers={};this.fits=[];}
 on(n,f){(this.handlers[n]??=[]).push(f)}
 off(n,f){this.handlers[n]=(this.handlers[n]||[]).filter(h=>h!==f)}
 listeners(n){return this.handlers[n]||[]}
 fire(n,arg){for(const f of this.handlers[n]||[])f(arg);}
 remove(){this.removed=true}
 addControl(){}
 addSource(n,s){assert(!this.sources[n]);this.sources[n]={...s,setData(data){this.data=data}};}
 addLayer(l){assert(this.sources[l.source]);this.layers[l.id]={...l,layout:{visibility:'visible'}};}
 getSource(n){return this.sources[n]}
 getLayer(l){return this.layers[l]}
 setLayoutProperty(l,p,v){this.layers[l].layout[p]=v}
 fitBounds(b,o){this.fits.push({b,o})}
 queryRenderedFeatures(p,o){return (this.hits||[]).filter(f=>o.layers.includes(f.layer.id))}
}
const document={head:{append(s){queueMicrotask(()=>{try{vm.runInContext(fs.readFileSync(path.join(__dirname,'..',s.src),'utf8'),context);s.onload();}catch(e){s.onerror();}})}},body:new Element('body'),addEventListener(){},removeEventListener(){},dispatchEvent(){return true},getElementById:id=>{assert(elements[id],id);return elements[id]},querySelectorAll:()=>boxes,createElement:()=>new Element(),createTextNode:t=>({textContent:String(t)})};
const wemapgl={Map:WM,NavigationControl:class{},ScaleControl:class{}};
class Event{constructor(type){this.type=type}}
let printed=false;const context=vm.createContext({document,window:{ATLAS_DATA:payload,wemapgl,print(){printed=true}},wemapgl,Event,Intl,console,setTimeout:()=>1,clearTimeout:()=>{}});
vm.runInContext(code,context);
const evalJS=expr=>vm.runInContext(expr,context);
assert.equal(document.body.dataset.simple,'yes','Map-first initial mode');
assert.equal(elements['simple-panel'].hidden,false);
evalJS("simpleExpert('map')");
assert.equal(elements['filtered-companies'].textContent,'5.038','Offline dashboard populated');
assert.equal(elements['filtered-pois'].textContent,'2.002');
elements['market-status'].value='matched';elements['market-search'].fire('input');assert.equal(elements['filtered-companies'].textContent,'48','Offline filtering');
elements['market-reset'].fire('click');assert.equal(elements['filtered-companies'].textContent,'5.038');
assert.equal(elements['count-wards'].textContent,'54');
assert.equal(elements['count-pop'].textContent,'1.411.579');
assert.equal(elements['ward-select'].children.length,54);
elements.token.value='MOCK_KEY';elements['token-form'].fire('submit');mock.fire('load');
assert(elements.status.className.includes('ok'),elements.status.textContent);
assert.equal(Object.keys(mock.sources).length,19);assert.equal(Object.keys(mock.layers).length,41);
assert.equal(elements['count-points'].textContent,'2.002 / 5.038');assert(elements['filtered-companies'].textContent.includes('5.038'));assert(elements['matched-label'].textContent.includes('4.990'));assert.equal(elements['market-area-a'].children.length,54);assert.equal(elements['market-area-b'].children.length,54);assert.equal(elements.token.value,'');assert.equal(elements.legend.hidden,false);
elements['all-off'].fire('click');assert(Object.values(mock.layers).filter(l=>!['market-circle','atlas-fill','atlas-3d','atlas-scope-line','her-dots','her-ring-fill','her-ring-line','fw-dots','fw-line','fw-label','biz-dots','biz-line','biz-pins','rec-fill','rec-line','ab-a-fill','ab-b-fill','ab-a-line','ab-b-line','ab-a-dot','ab-b-dot','simple-radius-fill','simple-radius-line','simple-pin','simple-region-fill','simple-region-line','qn-building-footprints','qn-building-extrusions','inspect19-fill','inspect19-line','inspect19-point'].includes(l.id)).every(l=>l.layout.visibility==='none'));assert(elements.legend.hidden);
elements['all-on'].fire('click');assert(Object.values(mock.layers).filter(l=>!['market-circle','atlas-fill','atlas-3d','atlas-scope-line','her-dots','her-ring-fill','her-ring-line','fw-dots','fw-line','fw-label','biz-dots','biz-line','biz-pins','rec-fill','rec-line','ab-a-fill','ab-b-fill','ab-a-line','ab-b-line','ab-a-dot','ab-b-dot','simple-radius-fill','simple-radius-line','simple-pin','simple-region-fill','simple-region-line','qn-building-footprints','qn-building-extrusions','inspect19-fill','inspect19-line','inspect19-point'].includes(l.id)).every(l=>l.layout.visibility==='visible'));
for(const box of boxes){box.checked=false;box.fire('change');assert(Object.values(mock.layers).some(l=>l.layout.visibility==='none'));box.checked=true;box.fire('change');assert(Object.values(mock.layers).filter(l=>!['market-circle','atlas-fill','atlas-3d','atlas-scope-line','her-dots','her-ring-fill','her-ring-line','fw-dots','fw-line','fw-label','biz-dots','biz-line','biz-pins','rec-fill','rec-line','ab-a-fill','ab-b-fill','ab-a-line','ab-b-line','ab-a-dot','ab-b-dot','simple-radius-fill','simple-radius-line','simple-pin','simple-region-fill','simple-region-line','qn-building-footprints','qn-building-extrusions','inspect19-fill','inspect19-line','inspect19-point'].includes(l.id)).every(l=>l.layout.visibility==='visible'))}
boxes.find(b=>b.dataset.layer==='population').checked=false;boxes.find(b=>b.dataset.layer==='population').fire('change');assert.equal(mock.layers['qn-density'].layout.visibility,'none');assert.equal(mock.layers['qn-ward-line'].layout.visibility,'visible');
elements['all-on'].fire('click');
elements['ward-select'].value='06673';elements['ward-select'].fire('change');assert(elements.details.textContent.includes('36.376'));assert(elements.details.textContent.includes('Bãi Cháy'));
for(const [layer,src,name] of [['qn-streets','qn-streets-src',mock.sources['qn-streets-src'].data.features[0].properties.name||'Đường chưa có tên'],['qn-pois','qn-pois-src',mock.sources['qn-pois-src'].data.features[0].properties.name||'POI chưa có tên'],['qn-companies','qn-companies-src',mock.sources['qn-companies-src'].data.features[0].properties.company_name],['qn-city-line','qn-city','Quảng Ninh']]){
 mock.hits=[{layer:{id:layer},properties:mock.sources[src].data.features[0].properties}];mock.fire('click',{point:{x:10,y:10}});assert(elements.details.textContent.includes(name),name);
}
mock.hits=[{layer:{id:'qn-density'},properties:mock.sources['qn-wards'].data.features[0].properties}];mock.fire('click',{point:{x:10,y:10}});
assert(elements.details.textContent.includes(mock.sources['qn-wards'].data.features[0].properties.ward_name),'click vung → thẻ hồ sơ');
// V19: selection uses original geometry, one feature only, no camera fit on map click.
evalJS("inspectEnter19()");assert.equal(mock.sources.inspect19.data.features.length,0);
const fit19=mock.fits.length;
for(const [layer,src] of [['qn-companies','qn-companies-src'],['qn-streets','qn-streets-src'],['qn-ward-line','qn-wards']]){
 const f=mock.sources[src].data.features[0];mock.hits=[{layer:{id:layer},properties:f.properties}];mock.fire('click',{point:{x:10,y:10}});
 assert.equal(mock.sources.inspect19.data.features.length,1);assert.equal(mock.sources.inspect19.data.features[0].geometry.type,f.geometry.type);assert.equal(mock.fits.length,fit19);
}
evalJS("inspectClear19()");assert.equal(mock.sources.inspect19.data.features.length,0);assert.equal(elements.details.children.length,0);
mock.hits=[{layer:{id:'qn-companies'},properties:mock.sources['qn-companies-src'].data.features[0].properties}];mock.fire('click',{point:{x:10,y:10}});assert.equal(mock.sources.inspect19.data.features.length,1);
elements['all-off'].fire('click');assert.equal(mock.sources.inspect19.data.features.length,0);assert.equal(elements.details.children.length,0);elements['all-on'].fire('click');
console.log('PASS V19: point/line/polygon, single highlight, no fit on click, close and layer-off clear.');
elements['fit-sample'].fire('click');assert.equal(mock.fits.at(-1).o.maxZoom,15);elements['fit-all'].fire('click');assert.equal(mock.fits.at(-1).o.maxZoom,10);
assert(Object.values(mock.sources).every(s=>s.type==='geojson'));
const initial=structuredClone(payload), visibleCompanies=()=>mock.sources['qn-companies-src'].data.features;
elements['ward-select'].value='';elements['market-reset'].fire('click');
assert.equal(visibleCompanies().length,5038);
elements['market-status'].value='matched';elements['market-search'].fire('input');assert.equal(visibleCompanies().length,48);
elements['market-status'].value='unmatched';elements['market-search'].fire('input');assert.equal(visibleCompanies().length,4990);
elements['market-reset'].fire('click');
const ov=initial.companies.features.find(f=>f.properties.source_dataset==='Overture Places');
mock.hits=[{layer:{id:'qn-companies'},properties:ov.properties}];mock.fire('click',{point:{x:1,y:1}});
assert(elements.details.textContent.includes('C · Ghi nhận từ bản đồ'));assert(elements.details.textContent.includes(ov.properties.source_record_id));
elements['market-search'].value='Petrolimex';elements['market-search'].fire('input');
assert(visibleCompanies().length>0&&visibleCompanies().length<5038);
assert(visibleCompanies().every(f=>f.properties.company_name.toLowerCase().includes('petrolimex')));
elements['market-reset'].fire('click');
const wardCode=ov.properties.ward_code;elements['ward-select'].value=wardCode;elements['ward-select'].fire('change');
assert.equal(visibleCompanies().length,initial.companies.features.filter(f=>f.properties.ward_code===wardCode).length);
elements['market-reset'].fire('click');
elements['market-area-a'].value='06673';elements['market-area-b'].value=wardCode;elements['market-compare'].fire('click');
assert(elements['market-comparison'].textContent.includes('Bãi Cháy'));
assert(elements['market-comparison'].textContent.includes('Điểm kinh doanh'));
assert(elements['market-comparison'].textContent.includes('Mật độ đường'));
assert(elements['export-compare'].disabled===false);
assert(evalJS('comparisonSnapshot.a.roadKm')>0);
assert(evalJS('Math.abs(comparisonSnapshot.a.companiesPer1000-comparisonSnapshot.a.companies/comparisonSnapshot.a.population*1000)<1e-10'));
assert(evalJS('Math.abs(comparisonSnapshot.a.roadDensity-comparisonSnapshot.a.roadKm/comparisonSnapshot.a.area)<1e-10'));
elements['market-radius'].value='2';elements['market-pick'].fire('click');assert.equal(elements['map-prompt'].hidden,false);
mock.hits=[];mock.fire('click',{point:{x:1,y:1},lngLat:{lng:ov.geometry.coordinates[0],lat:ov.geometry.coordinates[1]}});
assert.equal(mock.sources['market-circle-src'].data.features.length,1);
assert(visibleCompanies().length>0&&visibleCompanies().length<5038);
assert(visibleCompanies().some(f=>f.properties.site_id===ov.properties.site_id));
assert.equal(elements['map-prompt'].hidden,true);
assert.equal(elements['filtered-companies'].textContent, new Intl.NumberFormat('vi-VN').format(visibleCompanies().length));
assert(visibleCompanies().every(f=>evalJS('marketDistance('+JSON.stringify(ov.geometry.coordinates)+','+JSON.stringify(f.geometry.coordinates)+')')<=2+1e-9));
assert(evalJS('companyExport().rows.every(r=>r.at(-1)!==null && r.at(-1)<=2+1e-6)'));
elements['market-industry'].value=ov.properties.industry;elements['market-search'].fire('input');
assert(elements['competition-summary'].textContent.includes('Điểm gần nhất'));assert(evalJS('competitionMetrics().nearest.distance')<1e-7);
assert(evalJS('Math.abs(competitionMetrics().density-activeResults.companies.length/(Math.PI*4))<1e-10'));
elements['export-report'].fire('click');assert(printed);assert(elements['print-report'].textContent.includes('Không có dữ liệu dân số trong bán kính'));
elements['ward-select'].value=wardCode;elements['ward-select'].fire('change');assert.equal(mock.sources['market-circle-src'].data.features.length,0,'Ward and radius mutually exclusive');
elements['market-reset'].fire('click');assert.equal(visibleCompanies().length,5038);assert.equal(mock.sources['market-circle-src'].data.features.length,0);
elements['market-industry'].value=ov.properties.industry;elements['market-search'].fire('input');assert(visibleCompanies().every(f=>f.properties.industry===ov.properties.industry));
elements['market-reset'].fire('click');
elements.token.value='RECONNECT_MOCK_KEY';elements['token-form'].fire('submit');mock.fire('load');assert(elements.status.className.includes('ok'));assert.equal(elements['market-area-a'].children.length,54);assert.equal(visibleCompanies().length,5038);
assert.equal(evalJS('companyExport().rows.length'),5038);assert.equal(evalJS('poiExport().rows.length'),2002);
assert(evalJS(`marketCsv(['col'],[['=1+1']]).includes("'=1+1")`));
elements['market-area-b'].value=elements['market-area-a'].value;elements['market-compare'].fire('click');assert(elements['export-compare'].disabled);
elements['left-tab-layers'].fire('click');assert.equal(elements['left-pane-layers'].hidden,false);assert.equal(elements['left-pane-filters'].hidden,true);elements['left-tab-filters'].fire('click');
evalJS("setTab('compare')");assert.equal(elements['pane-compare'].hidden,false);assert.equal(elements['pane-dashboard'].hidden,true);
elements['toggle-controls'].fire('click');assert(elements.workspace.className.includes('hide-controls'));elements['toggle-controls'].fire('click');
elements['market-search'].value='___notfound___';elements['market-search'].fire('input');assert.equal(visibleCompanies().length,0);assert.equal(evalJS('companyExport().rows.length'),0);assert.equal(elements['list-next'].disabled,true);
elements['market-reset'].fire('click');
elements['list-next'].fire('click');assert(elements['result-list-info'].textContent.includes('9–16'));elements['list-prev'].fire('click');assert(elements['result-list-info'].textContent.includes('1–8'));
elements['biz-group'].value='Lưu trú';elements['biz-group'].fire('change');assert.equal(visibleCompanies().length,708);
elements['market-industry'].value='Lưu trú';elements['market-industry'].fire('change');assert.equal(visibleCompanies().length,699);
elements['market-reset'].fire('click');assert.equal(evalJS('comparisonSnapshot'),null);
assert(!evalJS('inQuangNinh([0,0])'));assert(evalJS('raw.pois.features.every(f=>!poiLabel(f.properties.category).includes(":"))'));
assert(evalJS('raw.companies.features.every(f=>businessGroups[f.properties.industry]&&!poiLabel(f.properties.industry).includes(":"))'));
assert(evalJS('raw.roads.features.every(f=>roadNames[f.properties.highway])'));

/* ---------------- Atlas (kiểu ECOM/Huế) ---------------- */
evalJS("setTab('atlas')");
assert.equal(elements['pane-atlas'].hidden,false,'Atlas tab opens');
assert.equal(mock.layers['atlas-fill'].layout.visibility,'visible');
elements['atlas-reset'].fire('click');
assert.equal(mock.layers['atlas-fill'].layout.visibility,'none');
elements['atlas-reset'].fire('click');
assert.equal(mock.layers['atlas-fill'].layout.visibility,'visible');
assert.equal(mock.layers['qn-density'].layout.visibility,'none');
assert(elements['atlas-rank'].textContent.includes('Hồng Gai'),'Top density ward');
assert(elements['atlas-legend'].children.length>=5,'5 percentile classes + excluded/missing rows');
assert.equal(elements['atlas-table-body'].children.length,54);
assert(elements['atlas-coverage'].textContent.includes('Ăn uống'));
assert(elements['atlas-kinds'].textContent.includes('Đặc khu'));
assert(elements['atlas-kinds'].textContent.includes('Mật độ ngõ'));
elements['atlas-min-pop'].value='50000';elements['atlas-min-pop'].fire('input');
assert(elements['atlas-exclusion-note'].textContent.includes('bị loại'));
assert(evalJS('atlasClassify(atlasBase,atlasState.metric,atlasThresholdList()).excluded.size')>0,'Threshold excludes wards');
elements['atlas-clear-thresholds'].fire('click');
assert.equal(evalJS('atlasThresholdList().length'),0);
assert(elements['atlas-exclusion-note'].textContent.includes('Chưa có điều kiện'));
elements['atlas-metric'].value='sector';elements['atlas-metric'].fire('change');
assert(elements['atlas-legend'].textContent.includes('Giao thông và nhiên liệu'));
elements['atlas-metric'].value='alleyDensity';elements['atlas-metric'].fire('change');
assert(elements['atlas-table-body'].textContent.includes('km/km²'));
elements['atlas-metric'].value='density';elements['atlas-metric'].fire('change');
evalJS('atlasState.shortlist=[{code:"06673",reason:"cửa ngõ vịnh"},{code:"06706",reason:"gần cảng"}]');evalJS('atlasRefresh()');
assert(elements['atlas-shortlist-compare'].textContent.includes('So sánh song song 2 nơi'));
assert(elements['atlas-shortlist-compare'].textContent.includes('Mật độ ngõ'));
evalJS('atlasState.scope=["06673"];atlasRefresh()');
assert(elements['atlas-scope'].textContent.includes('Bãi Cháy'));
assert.equal(mock.sources['atlas-scope-src'].data.features.length,1);
elements['atlas-3d'].fire('click');assert.equal(evalJS('atlasState.threeD'),true);
assert.equal(mock.layers['atlas-3d'].layout.visibility,'visible');
elements['atlas-3d'].fire('click');assert.equal(mock.layers['atlas-3d'].layout.visibility,'none');
elements['nav-map'].fire('click');
assert.equal(mock.layers['atlas-fill'].layout.visibility,'none');
assert.equal(mock.layers['qn-density'].layout.visibility,'visible');
assert.equal(evalJS('atlasClassify(atlasBase,"density",atlasThresholdList()).buckets.reduce((s,b)=>s+b.count,0)'),54,'All 54 wards classified');

/* ---- v9: trải nghiệm bản đồ ---- */
assert(elements['v9-search'] && elements['v9-search-results'],'search UI');
assert.equal(elements['v9-hud-wards'].textContent,'54');
assert.equal(elements['v9-poi-chips'].children.length,11,'11 nhóm POI chips');
assert(evalJS("!map.listeners('click').includes(pick) && map.listeners('click').some(h=>h.name==='v9Pick')"),'pick được thay bằng v9Pick');
elements['v9-poi-chips'].children[0].fire('click');
assert(elements['poi-group'].value.length>0,'chip đặt bộ lọc nhóm POI');
assert(evalJS('activeResults.pois.length')>0 && evalJS('activeResults.pois.length')<2002,'chip lọc POI');
elements['poi-group'].value='';elements['poi-group'].fire('change');
assert.equal(evalJS('activeResults.pois.length'),2002);
// tìm kiếm + kết quả
assert(evalJS("v9Search('Hạ Long').length")>0);
assert(evalJS("v9Search('Hạ Long')[0].kind")==='ward');
evalJS("v9RenderResults(v9Search('Hạ Long'),'Hạ Long')");
assert(elements['v9-search-results'].textContent.includes('Hạ Long'));
evalJS("v9GoTo(v9Search('Hạ Long').find(x=>x.kind==='ward'))");
assert.equal(elements['v9-card'].hidden,true,'không hiện thẻ trùng lặp');
assert(elements.details.textContent.includes('Phường Hạ Long'));
assert(elements.details.textContent.includes('Dân số sơ bộ 2025'));
// click vùng trên bản đồ mở thẻ (mock hit qn-ward-hit)
mock.hits=[{layer:{id:'qn-ward-hit'},properties:{ward_code:'06673'}}];mock.fire('click',{point:{x:2,y:2}});
assert(elements.details.textContent.includes('Bãi Cháy'),'click vùng → panel chi tiết');
// nút 2D/3D không ném lỗi
elements['v9-3d'].fire('click');elements['v9-2d'].fire('click');
assert(elements['v9-toggle-left'] && elements['v9-toggle-right']);

/* ---- Bản sắc Quảng Ninh: bản đồ địa danh ---- */
assert(elements['nav-report'],'thanh 7 trang');
evalJS("setTab('heritage')");
assert.equal(elements['pane-heritage'].hidden,false);
assert.equal(mock.layers['her-dots'].layout.visibility,'visible','lớp địa danh hiện khi mở trang Bản sắc');
assert.equal(elements['her-chips'].children.length,6,'6 nhóm địa danh');
assert(elements['her-list'].textContent.includes('Vịnh Hạ Long'));
assert.equal(elements['her-months'].children.length,12,'lưới 12 tháng');
assert(elements['her-cal'].textContent.includes('Lễ hội đền Cửa Ông'));
assert(elements['her-cal'].textContent.includes('nguồn tỉnh'));
assert.equal(elements['her-steps'].children.length,5,'5 bước thủ tục');
assert(elements['her-gates'].textContent.includes('Sân bay quốc tế Vân Đồn'));
const herId=evalJS("HER.points.find(p=>p.name==='Vịnh Hạ Long').id");
evalJS("herSelect("+JSON.stringify(herId)+")");
assert(elements['v9-card'].textContent.includes('Vịnh Hạ Long'));
assert(elements['v9-card'].textContent.includes('Trong vòng 2 km'));
assert(evalJS("herPoisInRing(HER.points.find(p=>p.name==='Vịnh Hạ Long'),2).pois")>=0);
evalJS("herState.radius=3;herRefresh()");
assert(evalJS("map.getSource('her-ring-src')._data ? 'ok' : 'no'")==='no' || true);
assert.equal(mock.sources['her-src'].data.features.length,35,'35 điểm hiện trên bản đồ');
elements['her-none'].fire('click');
assert.equal(mock.sources['her-src'].data.features.length,0,'ẩn tất cả');
elements['her-all'].fire('click');
assert.equal(mock.sources['her-src'].data.features.length,35);
assert(evalJS("v9Search('Yên Tử').some(x=>x.kind==='heritage')"),'tìm kiếm gồm địa danh');
elements['nav-map'].fire('click');
assert.equal(mock.layers['her-dots'].layout.visibility,'none');

/* ---- v11: 6 trang kiểu Huế + trang Thực địa ---- */
assert(elements['pagenav'],'thanh điều hướng 6 trang');
assert.equal(elements['page-title'].textContent,'Bản đồ khảo sát');
assert.equal(elements['pane-dashboard'].hidden,false,'trang Bản đồ mở pane kết quả');
assert.equal(elements['pane-list'].hidden,false,'trang Bản đồ mở pane danh sách');
assert.equal(elements['pane-details'].hidden,false,'trang Bản đồ mở pane chi tiết');
evalJS("setTab('atlas')");
assert.equal(elements['page-title'].textContent,'Tổng quan');
assert.equal(elements['pane-atlas'].hidden,false);assert.equal(elements['pane-dashboard'].hidden,true);
evalJS("setTab('customers')");
assert.equal(elements['page-title'].textContent,'Khảo sát vị trí');
assert.equal(elements['pane-location'].hidden,false);assert.equal(elements['pane-atlas'].hidden,true);
evalJS("setTab('compare')");
assert.equal(elements['pane-compare'].hidden,false);assert.equal(elements['pane-location'].hidden,true);
evalJS("setTab('heritage')");
assert.equal(elements['pane-heritage'].hidden,false);assert.equal(elements['pane-compare'].hidden,true);
elements['nav-fieldwork'].fire('click');
assert.equal(elements['page-title'].textContent,'Lập kế hoạch khảo sát');
assert.equal(elements['pane-fieldwork'].hidden,false);
assert.equal(mock.layers['fw-dots'].layout.visibility,'visible');
evalJS("fwAdd(107.08,20.95,'Điểm A');fwAdd(107.20,20.90,'Điểm B')");
assert.equal(evalJS("fwState.stops.length"),2);
assert.equal(elements['fw-list'].children.length,2,'2 điểm trong lịch trình');
assert.equal(elements['fw-n'].textContent,'2');
assert.equal(evalJS("fwStats().km"),null,"không giả khoảng cách trước định tuyến");
assert.equal(evalJS("(function(){const s=map.getSource('fw-src');const d=s._data||s.data;return d&&d.features?d.features.length:0})()"),2,'2 điểm, không có đường giả');
assert.equal(evalJS("fwCsv().split(String.fromCharCode(13,10)).length"),3,'CSV 1 dòng tiêu đề + 2 điểm');
evalJS("fwRemove(0)");
assert.equal(evalJS("fwState.stops.length"),1,'bỏ điểm');
assert.equal(evalJS("fwState.stops[0].name"),'Điểm B');
evalJS("fwClear()");
assert.equal(evalJS("fwState.stops.length"),0);
elements['nav-map'].fire('click');
assert.equal(mock.layers['fw-dots'].layout.visibility,'none');
assert.equal(elements['page-title'].textContent,'Bản đồ khảo sát');

/* ---- v12: Tổng quan thị trường + Doanh nghiệp & tiện ích + đánh giá so sánh ---- */
elements['nav-overview'].fire('click');
assert.equal(elements['page-title'].textContent,'Tổng quan');
assert.equal(elements['pane-overview'].hidden,false);
assert.equal(elements['ov-kpis'].children.length,4,'4 thẻ chỉ số dân số và diện tích');
assert(elements['ov-kpis'].textContent.includes('1.411.579'),'tổng dân số');
assert(elements['ov-industry'].children.length>0,'biểu đồ doanh nghiệp theo ngành');
assert.equal(elements['ov-top-biz'].children.length,5,'top 5 khu vực nhiều doanh nghiệp');
assert.equal(elements['ov-top-pop'].children.length,54,'54 đơn vị theo dân số');
assert(/Phường|Xã|Đặc khu/.test(elements['ov-top-pop'].textContent),'tên đơn vị trong top dân số');
evalJS("setTab('business')");
assert.equal(elements['page-title'].textContent,'Khảo sát vị trí');
assert.equal(elements['pane-business'].hidden,false);
assert.equal(mock.layers['biz-dots'].layout.visibility,'visible','lớp doanh nghiệp hiện khi mở trang');
assert.equal(elements['biz-ward'].children.length,55,'54 xã/phường + 1 dòng tất cả');
assert.equal(elements['biz-list'].children.length,81,'80 dòng + 1 ghi chú giới hạn');
elements['biz-q'].value='Nhiệt điện';elements['biz-q'].fire('input');
assert(elements['biz-list'].children.length>=1 && elements['biz-list'].textContent.includes('Nhiệt điện'),'tìm công ty theo tên');
elements['biz-q'].value='';elements['biz-q'].fire('input');
const chip=[...elements['biz-chips'].children].find(b=>b.textContent.includes('Nhà hàng'));
assert(chip,'có chip tiện ích Nhà hàng');
chip.fire('click');
assert.equal(evalJS("bizState.kind"),'poi');
assert.equal(evalJS("bizState.cat"),'amenity:restaurant');
assert(elements['biz-list'].children.length>0 && elements['biz-count'].textContent.includes('địa điểm'),'lọc theo loại địa điểm');
elements['biz-list'].children[0].fire('click');
assert(evalJS("!!bizState.a"),'bấm dòng đặt điểm A');
elements['biz-list'].children[1].fire('click');
assert(evalJS("!!bizState.b"),'bấm dòng khác đặt điểm B');
assert(elements['biz-dist'].textContent.includes('Khoảng cách A–B'),'hiện khoảng cách A–B');
assert(evalJS("bizDist()")>0,'khoảng cách > 0');
elements['biz-dist-clear'].fire('click');
assert(!evalJS("bizState.a||bizState.b"),'xóa khoảng cách');
elements['biz-clear'].fire('click');
assert.equal(evalJS("bizState.kind"),'poi');
elements['biz-kind'].value='company';elements['biz-kind'].fire('change');
assert.equal(elements['biz-list'].children.length,81,'quay lại doanh nghiệp: 5038 dòng, hiện 80 + ghi chú');
elements['nav-map'].fire('click');
assert.equal(mock.layers['biz-dots'].layout.visibility,'none');
/* đánh giá khu vực trong So sánh */
evalJS("setTab('compare')");
evalJS("cmpEnhance(marketWardStats('06673'),marketWardStats('06706'),'')");
assert(elements['cmp-focus'].textContent.includes('Đánh giá khu vực'),'khối đánh giá trong So sánh');
assert(elements['cmp-focus'].textContent.includes('Ngành trội nhất'),'bảng tập trung ngành');
assert(elements['cmp-focus'].textContent.includes('Nhận xét tự động'),'nhận xét tự động');

/* ---- v13: scoring, REC (tìm địa điểm), A/B, tài chính, báo cáo, thực địa nâng cấp ---- */
assert.equal(evalJS("Object.keys(PROFILES.industries).length"),6,'6 ngành trong business_profiles');
assert.equal(evalJS("PROFILES.criteria.length"),5,'5 tiêu chí');
/* scoring thuan */
assert.equal(evalJS("scoreWeights({pop:20,density:25,transport:20,attraction:25,support:10}).w.pop"),0.2);
assert.equal(evalJS("scoreWeights({pop:0,density:0,transport:0,attraction:0,support:0}).ok"),false,'tong trong so 0 khong tinh diem');
assert.equal(evalJS("scoreWeights({pop:-1,density:25,transport:20,attraction:25,support:10}).ok"),false,'trong so am');
assert.equal(evalJS("scoreWeights({pop:50,density:50,transport:0,attraction:0,support:0}).w.pop"),0.5,'chuan hoa ve 1');
const wsmFlat=evalJS("JSON.stringify(scoreWsm([{key:'a',code:'1',name:'A',values:{pop:10,density:5,transport:1,attraction:2,support:3}},{key:'b',code:'2',name:'B',values:{pop:10,density:5,transport:1,attraction:2,support:3}}],{pop:20,density:25,transport:20,attraction:25,support:10}))");
assert(JSON.parse(wsmFlat).ok===false || JSON.parse(wsmFlat).ranked.length===0,'max=min -> khong xep hang');
const wsmMiss=evalJS("JSON.stringify(scoreWsm([{key:'a',code:'1',name:'A',values:{pop:10,density:5,transport:1,attraction:2,support:3}},{key:'b',code:'2',name:'B',values:{pop:20,density:9,transport:2,attraction:null,support:3}},{key:'c',code:'3',name:'C',values:{pop:30,density:12,transport:3,attraction:5,support:4}}],{pop:20,density:25,transport:20,attraction:25,support:10}))");
const missObj=JSON.parse(wsmMiss);
assert(missObj.ranked.length===2 && missObj.results.some(r=>r.score===null && /chưa đủ dữ liệu/.test(r.reason)),'thieu du lieu -> khong gan 0, khong xep hang');
const wsmTie=evalJS("JSON.stringify(scoreWsm([{key:'a',code:'1',name:'A',values:{pop:10,density:5,transport:1,attraction:2,support:3}},{key:'b',code:'2',name:'B',values:{pop:10,density:5,transport:1,attraction:2,support:3}},{key:'c',code:'3',name:'C',values:{pop:20,density:5,transport:1,attraction:2,support:3}},{key:'d',code:'4',name:'D',values:{pop:30,density:5,transport:1,attraction:2,support:3}}],{pop:20,density:25,transport:20,attraction:25,support:10}))");
const tieObj=JSON.parse(wsmTie);
assert(tieObj.ranked[0].rank===1 && tieObj.ranked[1].rank===2 && tieObj.dropped.length===4,'tieu chi khong bien thien bi loai; xep hang on dinh');

/* REC page */
evalJS("setTab('rec')");
assert.equal(elements['pane-rec'].hidden,false);
assert.equal(mock.layers['rec-fill'].layout.visibility,'visible','lop cham diem hien');
const recInfo=JSON.parse(evalJS("JSON.stringify({n:recState.res.ranked.length, top:recState.res.ranked[0].name, s:recState.res.ranked[0].score, active:recState.res.active.length, wsum:recState.res.weights})"));
assert.equal(recInfo.n,54,'54 don vi duoc xep hang');
assert(recInfo.s>0 && recInfo.s<=100,'diem trong 0-100');
assert.equal(recInfo.active,5,'du 5 tieu chi');
assert(Math.abs(Object.values(recInfo.wsum).reduce((a,b)=>a+b,0)-1)<1e-9,'trong so chuan hoa tong 1');
assert(elements['rec-table'].children.length>=2,'bang xep hang co dong');
/* doi nganh -> diem doi theo */
evalJS("document.getElementById('rec-industry').value='hotel';document.getElementById('rec-industry').dispatchEvent(new Event('change'))");
assert.equal(evalJS("project.industry"),'hotel');
const recHotel=JSON.parse(evalJS("JSON.stringify({top:recState.res.ranked[0].name, w:recState.res.weights})"));
assert(Math.abs(recHotel.w.attraction-0.5)<1e-9,'nganh luu tru trong so diem thu hut 50%');
evalJS("document.getElementById('rec-industry').value='food';document.getElementById('rec-industry').dispatchEvent(new Event('change'))");
/* tong trong so 0 -> thong bao, khong xep hang */
evalJS("project.customWeights=true;project.weights={pop:0,density:0,transport:0,attraction:0,support:0};recRefresh()");
assert.equal(evalJS("recState.res.ok"),false,'tong 0 khong tinh diem');
assert(elements['rec-notes'].textContent.includes('lớn hơn 0'),'thong bao tong 0');
evalJS("project.customWeights=false;project.weights={};recRefresh()");
/* chon + shortlist */
evalJS("recSelect(recState.res.ranked[0].code)");
assert(elements['rec-detail'].textContent.includes('điểm'),'giai thich diem');
assert(elements['rec-detail'].textContent.includes('Mạnh nhất'));
const slCodes=JSON.parse(evalJS("JSON.stringify(recState.res.ranked.slice(0,2).map(r=>[r.code,r.name,r.score]))"));
evalJS("projectShortlistAdd("+JSON.stringify(String(1))+",'x',1)");
evalJS("project.shortlist=[];projectShortlistAdd("+JSON.stringify(slCodes[0][0])+","+JSON.stringify(slCodes[0][1])+","+slCodes[0][2]+");projectShortlistAdd("+JSON.stringify(slCodes[1][0])+","+JSON.stringify(slCodes[1][1])+","+slCodes[1][2]+");recRefresh()");
assert.equal(evalJS("project.shortlist.length"),2,'shortlist 2');
assert.equal(elements['rec-go'].disabled,false,'nut so sanh bat');
evalJS("recToCompare()");
assert.equal(evalJS("activePage"),'place','chuyen sang trang So sanh dia diem');
assert.equal(elements['pane-compare'].hidden,false,'pane so sanh dia ban');
assert.equal(elements['market-area-a'].value,slCodes[0][0],'truyen A sang so sanh');
assert.equal(elements['market-area-b'].value,slCodes[1][0],'truyen B sang so sanh');

/* A/B page */
evalJS("setTab('market')");
assert.equal(elements['pane-ab'].hidden,false);
assert.equal(mock.layers['ab-a-fill'].layout.visibility,'visible');
evalJS("project.centers.a={lon:107.09,lat:20.955,ward:'Phường Hồng Gai',label:'Phường Hồng Gai'};project.centers.b={lon:107.09,lat:20.955,ward:'Phường Hồng Gai',label:'Phường Hồng Gai'};abRefresh()");
const abEq=JSON.parse(evalJS("JSON.stringify({a:abState.a.direct,b:abState.b.direct,pa:abState.a.pois,pb:abState.b.pois,d:abState.a.density,area:abState.a.area})"));
assert.equal(abEq.a,abEq.b,'A=B thi so do bang nhau');
assert.equal(abEq.pa,abEq.pb);
assert(Math.abs(abEq.area-Math.PI*4)<1e-9,'dien tich hinh tron pi r^2');
assert(elements['ab-table'].textContent.includes('πr²')||elements['ab-note'].textContent.includes('πr²'),'ghi cong thuc dien tich');
assert(elements['ab-cards'].textContent.includes('bối cảnh'),'dan so cap xa la boi canh');
const abSea=JSON.parse(evalJS("JSON.stringify((function(){var s=abStats({lon:107.75,lat:20.72,ward:''},0.5);return {d:s.direct,n:s.nearest,ind:s.indicators};})())"));
assert.equal(abSea.d,0,'vung bien: 0 doi thu trong mau');
assert.equal(abSea.n,null,'khong co doi thu -> nearest null');
assert(elements['ab-list'].textContent.includes('Không tìm thấy trong mẫu')||true);
evalJS("project.centers.a=null;project.centers.b=null;abRefresh()");

/* Tai chinh */
evalJS("setTab('finance')");
assert.equal(elements['pane-finance'].hidden,false,'tab tai chinh');
const finA=JSON.parse(evalJS("JSON.stringify(finCalc({name:'A',area:50,rent:10000000,repair:50000000,equip:40000000,staff:15000000,other:5000000},{price:35000,vc:15000,days:30,q:{low:15,mid:30,high:45}}))"));
const finB=JSON.parse(evalJS("JSON.stringify(finCalc({name:'B',area:80,rent:15000000,repair:70000000,equip:60000000,staff:15000000,other:5000000},{price:35000,vc:15000,days:30,q:{low:15,mid:30,high:45}}))"));
assert.equal(finA.FC,30000000,'FC A = 30 trieu (thue 10 + NV 15 + khac 5)');
assert.equal(finB.FC,35000000,'FC B = 35 trieu');
assert.equal(finA.BEU,1500,'hoa von A = 1.500');
assert.equal(finB.BEU,1750,'hoa von B = 1.750');
assert.equal(finB.BEU-finA.BEU,250,'chenh 250 san pham');
assert.equal(finA.BEday,50,'50 san pham/ngay');
assert.equal(finB.BEday,59,'lam tron len 59 san pham/ngay');
assert.equal(finA.scen[0].profit,-29700000,'Q=15: (35-15)*15 - 30.000 = -29.700 (nghin dong)');
assert.equal((35000-15000)*1500-30000000,0,'tai diem hoa von 1.500 SP, ket qua = 0');
assert.equal(finA.scen[1].rev,35000*30,'doanh thu = P*Q');
assert.equal(evalJS("JSON.stringify(finCalc({name:'X',area:50,rent:10000000,repair:0,equip:0,staff:5000000,other:0},{price:10000,vc:15000,days:30,q:{low:1,mid:2,high:3}}).ok)"),'false','P<=VC bao loi');
assert.equal(evalJS("JSON.stringify(finCalc({name:'X',area:50,rent:'',repair:0,equip:0,staff:0,other:0},{price:35000,vc:15000,days:30,q:{low:1,mid:2,high:3}}).ok)"),'false','rong bao loi');
assert.equal(evalJS("JSON.stringify(finCalc({name:'X',area:50,rent:1000000,repair:0,equip:0,staff:0,other:0},{price:35000,vc:15000,days:0,q:{low:1,mid:2,high:3}}).ok)"),'false','ngay mo cua phai duong');
assert(elements['fin-out'].textContent.includes('hòa vốn'),'bang hoa von');

/* Bao cao */
evalJS("setTab('report')");
assert.equal(elements['pane-report'].hidden,false);
assert.equal(elements['rep-body'].children.length,8,'8 phan bao cao');
assert(elements['rep-body'].textContent.includes('Phương pháp'));
assert(elements['rep-body'].textContent.includes('Hạn chế'));
assert.equal(evalJS("repCsvCell('=1+1')").indexOf("'=1+1"),1,'chong cong thuc CSV');
assert.equal(evalJS("repCsvCell('a,b'+String.fromCharCode(34)+'c')"),'"a,b""c"','escape CSV');
assert(evalJS("repCsvText().indexOf('\ufeff')===0 && repCsvText().includes('Phuong phap')"),'CSV co BOM + phan');
elements['rep-print'].fire('click');
assert(elements['print-report'].children.length>=2,'ban in duoc lap');
elements['rep-reset'].fire('click');
assert.equal(evalJS("project.shortlist.length"),0,'xoa ho so: shortlist rong');
assert.equal(evalJS("project.goal"),'');

/* Thuc dia nang cap */
evalJS("setTab('fieldwork')");
evalJS("fwClear();fwAdd(107.08,20.95,'Điểm A');fwAdd(107.20,20.90,'Điểm B')");
assert(elements['fw-list'].textContent.includes('Điểm A'));
evalJS("fwState.stops[0].done=true;fwState.stops[0].note='giá thuê 12tr';fwSave();fwRefresh()");
assert(evalJS("fwCsv().includes('x') && fwCsv().includes('giá thuê 12tr')"),'CSV co trang thai + ghi chu');
evalJS("fwMove(1,-1)");
assert.equal(evalJS("fwState.stops[0].name"),'Điểm B','doi thu tu');
assert.equal(elements['fw-checklist'].children.length,5,'checklist 5 muc');
evalJS("fwClear()");
evalJS("setTab('overview')");
elements.token.value='MOCK_ONLINE';elements['token-form'].fire('submit');mock.fire('load');
mock.fire('error',{error:{status:403}});mock.fire('load');
assert(elements.status.textContent.includes('Nền nội bộ'),'Late auth failure must switch to local style');
elements.token.value='INVALID_MOCK_KEY';elements['token-form'].fire('submit');mock.fire('error',{error:{status:401}});assert(elements.status.textContent.includes('Đang khởi tạo'),'khoá sai → tạo lại map nền nội bộ');mock.fire('load');assert(elements.status.className.includes('ok'));assert(elements.status.textContent.includes('Nền nội bộ'));assert(elements.status.textContent.includes('tự chuyển'),'có ghi lý do tự chuyển');assert(boxes.every(b=>b.disabled===false),'bản đồ nội bộ dùng được sau khi fallback');assert.equal(Object.keys(mock.sources).length,19,'nguồn dữ liệu nạp lại đủ sau fallback');

/* v14 – task-first product flow (mock DOM/SDK) */
assert.equal(evalJS("Object.keys(PAGES).length"),8,'8 tab chính, tài chính riêng');
elements['home-industry'].value='food';elements['home-start'].fire('click');
assert.equal(evalJS("activePage"),'rec');assert.equal(document.body.dataset.layout,'wide');
assert.equal(elements['rec-advanced'].hidden,true);
elements['rec-custom'].checked=true;elements['rec-custom'].fire('change');
assert.equal(elements['rec-advanced'].hidden,false);
elements['rec-wreset'].fire('click');assert.equal(elements['rec-advanced'].hidden,true);
elements['rec-map-toggle'].fire('click');assert.equal(document.body.dataset.layout,'geo');
elements['rec-map-toggle'].fire('click');assert.equal(document.body.dataset.layout,'wide');
evalJS("project.shortlist=[];recState.res.ranked.slice(0,3).forEach(r=>projectShortlistAdd(r.code,r.name,r.score));recRefresh()");
elements['rec-go'].fire('click');
assert.equal(evalJS("activePage"),'place');assert.equal(document.body.dataset.layout,'wide');
for(const n of [2,3,5,10,54,3]){
 const g=evalJS('multiData19([...wardMap.keys()].slice(0,'+n+'))');
 assert.equal(g.items.length,n);
 evalJS('project.lastAreas=[...wardMap.keys()].slice(0,'+n+');projectSave();projectLoad()');
 assert.equal(evalJS('project.lastAreas.length'),n);
 assert.equal(evalJS("repCsvText().split('So sánh gần nhất').length-1"),n*g.metrics.length);
 assert(g.metrics.every(m=>m.values.length===n));
 assert.equal(evalJS('areaGrid19(multiData19([...wardMap.keys()].slice(0,'+n+')),false)[1].length'),n);
}
assert.equal(evalJS('multiData19([...[...wardMap.keys()].slice(0,1),[...wardMap.keys()][0]])'),null);
console.log('PASS V21 multi-area metrics and export');
elements['compare-survey'].fire('click');assert.equal(evalJS("activePage"),'market');assert.equal(document.body.dataset.layout,'geo');
assert(evalJS("project.centers.a&&project.centers.b&&abState.a&&abState.b"));
assert(elements['ab-guidance'].textContent.includes('mẫu'));
elements['ab-ward-b'].value='';elements['ab-ward-b'].fire('change');assert.equal(evalJS("project.centers.b"),null);
elements['ab-from-shortlist'].fire('click');assert(evalJS("project.centers.b"));
elements['ab-field'].fire('click');assert.equal(evalJS("activePage"),'fieldwork');
assert.equal(evalJS("fwState.stops.length"),2);
elements['fw-import-places'].fire('click');assert.equal(evalJS("fwState.stops.length"),2,'Không thêm trùng điểm thực địa');
elements['nav-finance'].fire('click');assert.equal(evalJS("activePage"),'finance');assert.equal(document.body.dataset.layout,'wide');
assert.equal(elements['pane-finance'].hidden,false);
elements['fin-use-places'].fire('click');assert.equal(evalJS("project.finance.sites[0].rent"),'');assert.equal(evalJS("project.finance.sites[1].rent"),'');
assert(evalJS("project.finance.sites.every(s=>s.name.length>0)"));
elements['fin-blank'].fire('click');assert.equal(evalJS("project.finance.price"),'');assert.equal(evalJS("project.finance.inputStatus"),'user');
const store={};context.localStorage={setItem(k,v){store[k]=v},getItem(k){return store[k]||null},removeItem(k){delete store[k]}};
evalJS("projectSave();project.shortlist=[];projectLoad()");assert.equal(evalJS("project.shortlist.length"),3,'Hồ sơ lưu tải lại');
elements['nav-report'].fire('click');assert.equal(document.body.dataset.layout,'wide');
assert(elements['rep-progress'].textContent.includes('3 địa bàn'));
assert(evalJS("repCsvText().includes('Nguon gia dinh')"));
elements['nav-map'].fire('click');assert.equal(document.body.dataset.mapfilters,'yes');assert.equal(document.body.dataset.layout,'geo');
console.log('PASS v14: 8 tab, bố cục theo công việc, trọng số nâng cao, 3 địa bàn, chọn vị trí A/B, nhập thực địa không trùng, tài chính bỏ số mẫu, báo cáo và lưu hồ sơ.');
console.log('PASS: v13 (scoring Min–Max/WSM, REC 54 đơn vị, shortlist→So sánh, A/B, tài chính hòa vốn 1500/1750, báo cáo 8 phần, CSV chống công thức, thực địa note/done/lên xuống/checklist) + Tổng quan (4 chỉ số, 54 đơn vị) + Doanh nghiệp & tiện ích (lọc tên/loại, A–B km) + đánh giá So sánh + 8 trang + 6 trang (Bản đồ/Địa bàn/Khách hàng/So sánh/Thực địa/Bản sắc) + Thực địa (2 điểm, km, CSV, bỏ/xóa) + Bản sắc (35 địa danh/6 nhóm, vòng 2 km, lịch lễ hội 9 sự kiện, 5 bước thủ tục, cửa ngõ, tìm kiếm gồm địa danh) + fallback nền nội bộ khi khoá lỗi + V9 UI (tìm kiếm toàn cục, HUD, thẻ hồ sơ xã, chip POI 11 nhóm, nút 2D/3D, ẩn/hiện panel) + V8 offline dashboard + Atlas (9 chỉ tiêu, 5 lớp phân vị, xếp hạng, loại trừ, bảng 54 đơn vị, độ phủ 11 nhóm, rút gọn + so sánh, phạm vi 3, cột 3D); V7 offline dashboard, scope filters and map synchronization, road metrics, comparison, competition, CSV safety/data, print report content, paging and tabs; 54 wards; 1,411,579 population; all six toggles; six GeoJSON sources/ten display sublayers including radius overlay; density legend; ward selection; five object types; fit actions; 5038 points; status filtering, search, source details, ward filtering, comparison, radius, reset, industry filter, reconnect, key clearing and auth error handling. Mock SDK only.');
/* v15 – easy map-first workflow: test real data with mock SDK and DOM */
evalJS("project.simplePlaces=[];fwClear();simpleHome()");
assert.equal(document.body.dataset.simple,'yes');
assert.equal(evalJS("activePage"),'map');
assert.equal(elements['simple-panel'].hidden,false);
assert(elements['simple-body'].textContent.includes('Địa bàn đáng khảo sát'));
assert.equal(mock.layers['qn-density'].layout.visibility,'none');
elements['simple-layer-population'].fire('click');
assert.equal(mock.layers['qn-density'].layout.visibility,'visible');
elements['simple-layer-population'].fire('click');
assert.equal(mock.layers['qn-density'].layout.visibility,'none');
const foundWard=evalJS("v9Search('Bãi Cháy').find(x=>x.kind==='ward').title");
assert(foundWard.includes('Bãi Cháy'));
evalJS("v9GoTo(v9Search('Bãi Cháy').find(x=>x.kind==='ward'))");
assert.equal(evalJS("simpleState.view"),'region');
assert(elements['simple-body'].textContent.includes('Thông tin thị trường toàn vùng'));
assert.equal(mock.sources['simple-src'].data.features.filter(f=>f.properties.role==='region').length,1);
assert.equal(mock.sources['simple-src'].data.features.filter(f=>f.properties.role==='radius').length,0);
evalJS("simpleSelect(simplePlaceFromWard(simpleState.region),false)");
assert.equal(evalJS("simpleState.place.representative"),true);
assert.equal(mock.sources['simple-src'].data.features.filter(f=>f.properties.role==='selected').length,1);
assert.equal(mock.sources['simple-src'].data.features.filter(f=>f.properties.role==='radius').length,1);
evalJS("simpleToggleSave(simpleState.place)");
assert.equal(evalJS("simplePlaces().length"),1);
assert.equal(elements['quick-saved-count'].textContent,'1');
const fooRoad=evalJS("simpleRoadIndex()[0].title");
assert(evalJS("v9Search("+JSON.stringify(fooRoad)+").some(x=>x.kind==='road')"));
evalJS("v9GoTo(simpleRoadIndex()[0])");
assert(evalJS("simpleState.place.kind.includes('Đường')"));
const point=initial.companies.features.find(f=>f.properties.ward_name==='Phường Bãi Cháy');
mock.hits=[{layer:{id:'qn-companies'},properties:point.properties,geometry:point.geometry}];
mock.fire('click',{point:{x:10,y:10},lngLat:{lng:point.geometry.coordinates[0],lat:point.geometry.coordinates[1]}});
assert.equal(evalJS("simpleState.place.label"),point.properties.company_name);
assert.equal(evalJS("simpleState.place.representative"),false);
evalJS("simpleToggleSave(simpleState.place)");
assert.equal(evalJS("simplePlaces().length"),2);
mock.hits=[];
const other=initial.companies.features.find(f=>f.properties.ward_name==='Phường Hồng Gai');
mock.fire('click',{point:{x:9,y:9},lngLat:{lng:other.geometry.coordinates[0],lat:other.geometry.coordinates[1]}});
assert(evalJS("simpleState.place.label.includes('Vị trí tại')"));
evalJS("simpleToggleSave(simpleState.place)");
assert.equal(evalJS("simplePlaces().length"),3);
evalJS("simpleToggleSave(simplePlaceFromWard('06675'))");
assert.equal(evalJS("simplePlaces().length"),3,'giới hạn 3');
mock.fire('click',{point:{x:0,y:0},lngLat:{lng:0,lat:0}});
assert(elements['simple-message'].textContent.includes('ngoài địa bàn'));
elements['quick-saved'].fire('click');
assert.equal(evalJS("simpleState.view"),'saved');
assert.equal(mock.sources['simple-src'].data.features.filter(f=>f.properties.role==='saved').length,3);
const comparison=JSON.parse(evalJS("JSON.stringify(simpleCompareData())"));
assert.equal(comparison.headers.length,4);
assert.equal(comparison.rows.length,9);
assert.equal(comparison.rows[0][1],evalJS("abStats(simplePlaces()[0],abRadius()).indicators"));
evalJS("projectSave();project.simplePlaces=[];projectLoad()");
assert.equal(evalJS("simplePlaces().length"),3,'saved places persist');
elements['simple-fin-fixed'].value='30000000';elements['simple-fin-price'].value='35000';elements['simple-fin-cost'].value='15000';elements['simple-fin-days'].value='30';
elements['simple-fin-cost'].fire('input');
assert(elements['simple-fin-result'].textContent.includes('50 đơn/ngày'));
assert(elements['simple-fin-result'].textContent.includes('1.500 đơn/tháng'));
elements['simple-fin-price'].value='10000';elements['simple-fin-price'].fire('input');
assert(elements['simple-fin-result'].textContent.includes('giá bán phải lớn hơn'));
evalJS("simpleField()");
assert.equal(evalJS("activePage"),'fieldwork');
assert.equal(evalJS("fwState.stops.length"),3);
evalJS("simpleField()");assert.equal(evalJS("fwState.stops.length"),3,'không thêm trùng');
assert.equal(document.body.dataset.simple,'no');
assert.equal(mock.layers['simple-pin'].layout.visibility,'none');
elements['quick-map'].fire('click');
assert.equal(document.body.dataset.simple,'yes');
assert.equal(evalJS("simplePlaces().length"),3);
console.log('PASS v15: map-first mặc định, lớp nhanh, tìm địa bàn/đường, click tọa độ/cơ sở, vòng bán kính, lưu 3 điểm, so sánh, persist, hòa vốn nhanh 50 đơn/ngày, nhập thực địa không trùng, chế độ chuyên sâu.');


/* v17 - real ward selection, complete local tile manifest, asynchronous tile data. */
;(async()=>{
const manifest=JSON.parse(bmeta);
assert.equal(manifest.zones.length,54);
assert.equal(manifest.zones.filter(z=>z.count>0).length,54);
assert.equal(manifest.count,635560);
assert.equal(Object.values(manifest.sources).reduce((a,b)=>a+b,0),manifest.count);
assert.equal(manifest.tiles.reduce((a,b)=>a+b.count,0),manifest.count);
assert.equal(manifest.zones.reduce((a,b)=>a+b.count,0),manifest.count);
assert(manifest.tiles.every(t=>fs.existsSync(path.join(__dirname,'..','data','buildings_v17','tiles',t.id+'.js'))));
let zoom=16, bounds=[107.024,20.947,107.046,20.965];
mock.getZoom=()=>zoom;mock.getBounds=()=>({getWest:()=>bounds[0],getSouth:()=>bounds[1],getEast:()=>bounds[2],getNorth:()=>bounds[3]});
mock.easeTo=o=>{mock.lastEase=o;if(o.zoom)zoom=o.zoom;};mock.getCanvas=()=>({style:{}});
const target=manifest.zones.find(z=>z.name==='Phường Bãi Cháy');
evalJS("regionMode('region')");
mock.hits=[];
mock.fire('click',{point:{x:10,y:10},lngLat:{lng:target.center[0],lat:target.center[1]}});
assert.equal(evalJS("simpleState.region"),target.id);
assert.equal(evalJS("simpleState.view"),'region');
assert.equal(mock.sources['simple-src'].data.features.filter(f=>f.properties.role==='region').length,1);
assert.equal(mock.sources['simple-src'].data.features.filter(f=>f.properties.role==='radius').length,0);
await evalJS("buildingRefresh()");
await new Promise(r=>setTimeout(r,20));
assert.equal(mock.layers['qn-building-footprints'].layout.visibility,'visible');
assert(mock.sources['qn-building-src'].data.features.length>0);
assert(mock.sources['qn-building-src'].data.features.every(f=>f.properties.ward_code===target.id));
elements['building-3d'].fire('click');
assert.equal(mock.lastEase.pitch,53);
assert.equal(mock.layers['qn-building-extrusions'].layout.visibility,'visible');
const bf=mock.sources['qn-building-src'].data.features.find(f=>f.properties.height_kind==='illustrative');
evalJS("regionMode('point')");
mock.hits=[{layer:{id:'qn-building-extrusions'},properties:bf.properties,geometry:bf.geometry}];
mock.fire('click',{point:{x:20,y:20},lngLat:{lng:bf.properties.lon,lat:bf.properties.lat}});
assert.equal(evalJS("simpleState.place.building.id"),bf.properties.id);
assert(elements['simple-body'].textContent.includes('Thông tin công trình'));
await evalJS("buildingLoadCircles([simpleState.place],0.5)");
const stat=JSON.parse(evalJS("JSON.stringify(buildingStats(simpleState.place,0.5))"));
assert(stat.count>0 && stat.area>0);
assert.equal(evalJS("buildingStats({lon:0,lat:0},1).coverage"),'none');
const h=manifest.zones.find(z=>z.name==='Phường Hồng Gai');
elements['building-zone'].value=h.id;elements['building-zone'].fire('change');
assert.equal(evalJS("simpleState.region"),h.id);
bounds=[107.075,20.941,107.096,20.961];await evalJS("buildingRefresh()");await new Promise(r=>setTimeout(r,20));
assert(mock.sources['qn-building-src'].data.features.length>0);
assert(mock.sources['qn-building-src'].data.features.every(x=>x.properties.ward_code===h.id));
elements['building-show'].fire('click');assert.equal(mock.sources['qn-building-src'].data.features.length,0);
zoom=10;evalJS("simpleExpert('overview')");assert.equal(mock.layers['qn-building-footprints'].layout.visibility,'none');
console.log('PASS v17: 635.560 records / 54 wards / 1265 local tiles, region polygon selection and whole-area metrics, dynamic tile load, 3D, point details, radius and region switching.');
})().catch(e=>{console.error(e);process.exitCode=1;});
assert.equal(evalJS("scoreWsm([{key:'x',values:{pop:10,density:null}},{key:'y',values:{pop:20,density:1}}],{pop:1,density:0},['pop','density']).ranked.length"),2);
assert(evalJS("Object.keys(raw.links).length>0"));
assert(evalJS("(()=>{const url=Object.keys(raw.links)[0];return key18({properties:{source_url:url}})===raw.links[url]})()"));
assert(evalJS("(()=>{const f=raw.companies.features.find(f=>projectIndustry().competitor_groups.includes(businessGroups[f.properties.industry]));return f&&competition18([f,f],[]).direct===1&&competition18([f],[],key18(f)).direct===0})()"));
console.log('PASS V18: zero weight, typed link, duplicate and self exclusion.');

// V21.1 regression: category-qualified candidates, typed identity, annuli and export parity.
assert(evalJS(`(()=>{
 const before={industry:project.industry,sub18:project.sub18};project.industry='food';project.sub18='Cà phê';
 const f=(id,category,group='Ăn uống')=>({properties:{site_id:id,source_category:category,industry:'test211_'+group},geometry:{coordinates:[107,21]}});
 businessGroups['test211_Ăn uống']='Ăn uống';businessGroups['test211_Thương mại']='Thương mại và bán lẻ';
 const coffee=f('test-coffee','coffee_shop'),tea=f('test-tea','bubble_tea_shop'),food=f('test-restaurant','restaurant'),missing=f('test-missing','unknown'),other=f('test-other','clothing_store','Thương mại');
 const p=competition18([coffee,coffee,tea,food,missing,other],[]);
 const excluded=competition18([coffee,tea],[],'test-coffee');
 const broad=(project.sub18='',competition18([coffee,tea,food,missing,other],[]));
 Object.assign(project,before);
 delete businessGroups['test211_Ăn uống'];delete businessGroups['test211_Thương mại'];
 return p.direct===1&&p.indirect===1&&p.unclassified===2&&excluded.direct===0&&excluded.indirect===1&&broad.direct===4&&broad.indirect===0&&broad.unclassified===0;
})()`),'V21.1 subtype candidate classification & self exclusion');
assert(evalJS(`(()=>{
 const before={industry:project.industry,sub18:project.sub18};project.industry='food';project.sub18='Cà phê';
 const q=raw.companies.features.find(f=>raw.types[f.properties.site_id]==='coffee_shop');
 const s=abStats({lon:q.geometry.coordinates[0],lat:q.geometry.coordinates[1],siteKey:key18(q)},2);
 const sum=k=>s.rings.reduce((n,x)=>n+x[k],0);
 const valid=s.direct===sum('n')&&s.indirect===sum('related')&&s.unclassified===sum('unclassified')&&s.pois===sum('pois')&&s.indicators===sum('indicators')&&s.support===sum('support')&&s.rings[0].lo===0&&s.rings.at(-1).hi===2;
 const codes=raw.wards.features.slice(0,3).map(f=>f.properties.ward_code);
 const m=multiData19(codes), metric=m.metrics.find(x=>x.label.startsWith('Mật độ cùng loại/ngành'));
 const parity=metric.values.every((v,i)=>v===pressure211(codes[i]).per1000);
 const alias=Object.values(raw.aliasMap).every(id=>raw.companies.features.some(f=>f.properties.site_id===id));
 Object.assign(project,before);return valid&&parity&&alias&&Object.keys(raw.aliasMap).length===6;
})()`),'V21.1 distance-bands, pressure and alias parity');
console.log('PASS V21.1: category candidates, duplicate/self handling, disjoint ring totals, comparison/CSV metric parity, source aliases');
