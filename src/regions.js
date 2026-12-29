'use strict';
/* V17 region-first UX: actual administrative polygons and whole-region KPIs. */
function regionMode(mode){
 simpleState.pickMode=mode==='point'?'point':'region';
 simpleSetPicking(false);
 $('region-mode').setAttribute('aria-pressed',String(simpleState.pickMode==='region'));
 $('point-mode').setAttribute('aria-pressed',String(simpleState.pickMode==='point'));
 if(simpleState.pickMode==='point')simpleMsg('Bấm nhà, cơ sở hoặc vị trí cụ thể để xem chi tiết.');
 else simpleMsg('Bấm trực tiếp vào một vùng xã, phường hoặc đặc khu.');
}
function regionAt(x,y){
 for(const f of raw.wards.features){
  const g=f.geometry,ps=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  for(const p of ps)if(fwPointInRing(x,y,p[0])&&!p.slice(1).some(h=>fwPointInRing(x,y,h)))return String(f.properties.ward_code);
 }
 return '';
}
function regionFitMain(code){
 const f=wardMap.get(String(code)),z=buildingZone(code);if(!f||!ready||!map)return;
 // Keep full administrative geometry selected; camera focuses a real populated cluster.
 if(z?.count&&map.easeTo){buildingPitch(buildingState.mode,{center:z.center,zoom:buildingState.mode==='3d'?16:15.2});return;}
 fit([{features:[f]}],15);
}
function regionSelect(id,zoom=true,focus3d=false){
 id=String(id);const f=wardMap.get(id);if(!f)return;
 if(!simpleState.on)simpleEnter('home');
 simpleState.region=id;simpleState.place=null;simpleState.view='region';simpleState.pickMode='region';simpleSetPicking(false);simpleMsg('');
 $('region-mode').setAttribute('aria-pressed','true');$('point-mode').setAttribute('aria-pressed','false');
 if($('building-zone'))$('building-zone').value=id;
 if(typeof buildingState!=='undefined'&&buildingState)buildingState.focus=id;
 simpleRender();
 if(ready&&map){if(focus3d)buildingFocus(id);else if(zoom)regionFitMain(id);}
 if(typeof buildingRefresh==='function'&&buildingState?.init)buildingRefresh();
}
function regionClear(){
 simpleState.region='';
 if($('building-zone'))$('building-zone').value='';
 if(typeof buildingState!=='undefined'&&buildingState)buildingState.focus='';
}
function regionStats(code){
 const w=recPool().get(String(code));if(!w)return null;
 const b=typeof buildingZone==='function'&&buildingState?.init?buildingZone(code):null;
 const sum=m=>[...m.values()].reduce((s,n)=>s+n,0),ind=projectIndustry();
 return {w,b,pois:sum(w.cats),companies:sum(w.groups),indicators:recCatSum(w,ind.attraction_cats),support:recCatSum(w,ind.support_cats),direct:sector18(code).direct,pressure:pressure211(code)};
}
function regionRender(body){
 const r=regionStats(simpleState.region);if(!r)return;const {w,b}=r;
 const info=simpleEl('div','region-banner');info.append(simpleEl('span','region-tag','Đang chọn toàn bộ địa bàn'),simpleEl('p','simple-muted','Số liệu tính trên toàn ranh giới '+w.name+'. Bản đồ tập trung phần có công trình; bấm Xem toàn vùng để xem đủ ranh giới.'));body.append(info);
 const acts=simpleEl('div','simple-actions');
 acts.append(simpleBtn('Xem công trình 3D',()=>{buildingState.mode='3d';buildingFocus(w.code);},'simple-primary'),simpleBtn('Xem toàn vùng',()=>{if(ready){buildingSetMode('2d');fit([{features:[w.feature]}],15);}}));
 body.append(acts);
 const c=simpleSection('Công trình trong địa bàn');
 const g=simpleEl('div','simple-metrics region-kpis');
 g.append(simpleMetric(b&&b.count?b.count:null,'Đường bao ghi nhận'),simpleMetric(b&&b.count?Math.round(b.area_m2):null,'Tổng diện tích đường bao (m²)'));
 c.append(g);
 if(!b||!b.count)c.append(simpleEl('p','simple-warning','Chưa có bản ghi công trình từ nguồn đã thu thập. Không đồng nghĩa địa bàn không có nhà.'));
 else c.append(simpleEl('p','simple-muted',fmt(b.count-b.height_known)+' đường bao chưa có chiều cao; 3D minh họa 6 m. Đây không phải tổng kiểm kê nhà thực tế.'));
 body.append(c);
 const market=simpleSection('Thông tin thị trường toàn vùng'),m=simpleEl('div','simple-metrics region-kpis');
 m.append(simpleMetric(w.pop,'Dân số sơ bộ 2025'),simpleMetric(w.area,'Diện tích (km²)'),simpleMetric(r.companies,'Cơ sở trong mẫu'),simpleMetric(r.pois,'Tiện ích ghi nhận'),simpleMetric(r.direct,'Điểm cùng ngành'),simpleMetric(r.indicators,'Điểm tạo nhu cầu'));
 market.append(m,simpleEl('p','simple-muted','Số liệu cơ sở và tiện ích là số bản ghi trong bộ dữ liệu nhóm, không phải tổng số kinh doanh thực tế.'));
 market.append(simpleEl('p','simple-muted',directLabel211()+': '+fmt(r.direct)+' · Có thể thay thế: '+fineFmt211(r.pressure.indirect)+' · Chưa phân loại: '+fineFmt211(r.pressure.unclassified)+' · '+pressureText211(r.pressure)+' điểm/1.000 dân. '+(r.pressure.hasBusinessSample?'':'* Chưa có mẫu cơ sở kinh doanh. ')+'Chỉ báo mẫu, không phải tổng cạnh tranh.'),simpleEl('p','simple-muted',advice18(r)));body.append(market);
 const next=simpleSection('Khảo sát chi tiết');
 next.append(simpleBtn('Chọn một vị trí hoặc công trình',()=>{regionMode('point');},'simple-secondary'),simpleBtn('Chọn địa bàn khác',()=>{$('building-zone').focus();},'simple-text-btn'));
 body.append(next);
}
function regionInit(){
 $('region-mode').onclick=()=>regionMode('region');$('point-mode').onclick=()=>regionMode('point');
}
if(document.getElementById('region-mode'))regionInit();
