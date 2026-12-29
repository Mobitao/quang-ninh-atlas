'use strict';
/* v14: task-led navigation and workspace. Uses v13 analytical functions and data. */
var uxReady=false, uxModes={rec:false,place:false};
function uxLayout(name,visible){
 const modes=uxModes||{};
 const geo=name==='map'||name==='market'||name==='fieldwork'||(name==='overview'&&(visible.has('heritage')||visible.has('atlas')))||((name==='rec'||name==='place')&&modes[name]);
 document.body.dataset.layout=geo?'geo':'wide';
 document.body.dataset.mapfilters=name==='map'&&visible.has('dashboard')?'yes':'no';
 document.body.dataset.view=Array.from(visible)[0]||name;
 if(geo&&typeof ready!=='undefined'&&ready&&map&&typeof map.resize==='function')setTimeout(()=>map&&map.resize(),60);
}
function uxOption(value,text){const el=document.createElement('option');el.value=value;el.textContent=text;return el;}
function uxButton(text, action, primary=false){const b=document.createElement('button');b.type='button';b.className='btn'+(primary?' primary':'');b.textContent=text;b.onclick=action;return b;}
function uxFillIndustry(id){
 const e=$(id); if(!e)return;
 e.replaceChildren(...Object.keys(PROFILES.industries).map(k=>uxOption(k,PROFILES.industries[k].name)));
 e.value=project.industry;
}
function uxIndustryChange(value){
 if(!PROFILES.industries[value])return;
 if(project.industry!==value){project.sub18='';project.industry=value;if(document.querySelector)subtype18();project.customWeights=false;project.weights={};projectSave();recFillWeightsInputs();recRefresh();abRefresh();}
 uxRefresh();
}
function uxWardOptions(id){
 const el=$(id);if(!el)return;
 const options=[uxOption('','— Chọn xã, phường hoặc đặc khu —')];
 for(const w of [...recPool().values()].sort((a,b)=>a.name.localeCompare(b.name,'vi')))options.push(uxOption(w.code,w.name));
 el.replaceChildren(...options);
}
function uxCenterFromWard(code){
 const w=recPool().get(String(code));if(!w)return null;
 const c=recHotspot(code)||recCentroidOf(code);if(!c)return null;
 // Median coordinate may fall outside a complex ward; validate before assigning the label.
 let target=c;
 if(fwWardOf(c[0],c[1])!==w.name){target=recCentroidOf(code)||c;}
 return {lon:target[0],lat:target[1],ward:fwWardOf(target[0],target[1])||'',label:w.name+' (điểm đại diện)',wardCode:String(code)};
}
function uxFitCenters(){
 if(!ready||!map||typeof fit!=='function')return;
 const circles=[];
 for(const c of [project.centers.a,project.centers.b])if(c)circles.push(marketCircle([c.lon,c.lat],abRadius()));
 if(circles.length)try{setTimeout(()=>{if(ready&&map)fit(circles,13);},130);}catch(e){}
}
function uxSetCenters(a,b){
 project.centers.a=a?uxCenterFromWard(a):null;project.centers.b=b?uxCenterFromWard(b):null;
 projectSave();abState.picking=null;abRefresh();uxFitCenters();
}
function uxImportField(){
 const cs=[project.centers.a,project.centers.b].filter(Boolean);
 let added=0;
 for(const c of cs){
  if(!fwState.stops.some(s=>marketDistance([s.lon,s.lat],[c.lon,c.lat])<0.01)){
   fwAdd(c.lon,c.lat,c.label||c.ward||'Vị trí khảo sát');added++;
  }
 }
 if($('fw-import-status'))$('fw-import-status').textContent=cs.length?(added?'Đã thêm '+added+' vị trí vào lịch trình.':'Các vị trí đã nằm trong lịch trình.'):'Chưa chọn vị trí. Hãy mở Khảo sát vị trí trước.';
 uxRefresh();
}
function uxCompareSaved(){}
function uxRefresh(){
 if(!uxReady)return;
 const sl=project.shortlist.length;const cs=[project.centers.a,project.centers.b].filter(Boolean);
 $('project-industry-label').textContent='Ngành: '+projectIndustry().short;
 $('project-state-label').textContent=sl+' địa bàn đã lưu  ·  '+cs.length+' vị trí khảo sát  ·  '+fwState.stops.length+' điểm khảo sát';
 $('home-industry').value=project.industry;$('ab-industry').value=project.industry;
 $('rec-survey-one').disabled=!recState.sel;
 $('compare-from-saved').disabled=sl<2;
 $('ab-field').disabled=cs.length===0;
 $('fw-import-places').disabled=cs.length===0;
 $('fin-use-places').disabled=!sl&&!cs.length;
 for(const key of ['a','b'])$('ab-ward-'+key).value=project.centers[key]&&project.centers[key].wardCode?project.centers[key].wardCode:'';
 const btn=$('project-continue');btn.textContent=!sl?'Tìm địa bàn →':cs.length?'Mở báo cáo →':'Khảo sát vị trí →';
 const seq={overview:null,rec:['market','Khảo sát vị trí →'],market:['place','So sánh địa bàn →'],place:['finance','Tính chi phí →'],finance:['fieldwork','Lập kế hoạch khảo sát →'],fieldwork:['report','Xuất báo cáo →'],report:null,map:null};
 const next=$('page-next');next.replaceChildren();if(seq[activePage])next.append(uxButton(seq[activePage][1],()=>setTab(seq[activePage][0]),false));
 $('rec-map-toggle').textContent=uxModes.rec?'Ẩn bản đồ':'Xem bản đồ điểm';
 $('compare-map-toggle').textContent=uxModes.place?'Ẩn bản đồ':'Xem bản đồ so sánh';
 if(activePage==='place')uxCompareSaved();
 if(activePage==='market'){
  const a=abState.a,b=abState.b;
  let txt='Chọn địa bàn hoặc bấm chọn vị trí trên bản đồ. Có thể khảo sát chỉ vị trí A, không bắt buộc chọn B.';
  if(a&&b){
   const source=a.indicators===b.indicators?'Hai vị trí có cùng số điểm nguồn khách trong mẫu.':(a.indicators>b.indicators?'A':'B')+' có nhiều điểm tạo nhu cầu trong mẫu hơn.';
   const comp=a.direct===b.direct?'Số bản ghi cùng ngành bằng nhau.':(a.direct>b.direct?'A':'B')+' ghi nhận nhiều cơ sở cùng ngành hơn.';
   txt=source+' '+comp+' Hãy kiểm tra lưu lượng khách, giá thuê và những cơ sở chưa có trên bản đồ trước khi quyết định.';
  }else if(a||b){const x=a||b;txt='Đã ghi nhận '+fmt(x.indicators)+' điểm tạo nhu cầu và '+fmt(x.direct)+' bản ghi cùng ngành quanh vị trí này. Có thể thêm vị trí thứ hai để đối chiếu hoặc lưu vị trí để đi thực địa.';}
  $('ab-guidance').textContent=txt;
 }
 if(activePage==='report'){
  const completed=fwState.stops.filter(s=>s.done).length;
  $('rep-progress').textContent='Hồ sơ: '+sl+' địa bàn đã lưu, '+cs.length+' vị trí đã chọn, '+completed+'/'+fwState.stops.length+' điểm đã khảo sát thực tế. Kiểm tra các mục còn thiếu và thay giá trị tài chính minh họa bằng số liệu của bạn trước khi xuất.';
 }
}
function uxInit(){
 uxReady=true;
 uxFillIndustry('home-industry');uxFillIndustry('ab-industry');uxWardOptions('ab-ward-a');uxWardOptions('ab-ward-b');
 $('home-industry').onchange=()=>uxIndustryChange($('home-industry').value);
 $('ab-industry').onchange=()=>uxIndustryChange($('ab-industry').value);
 $('home-start').onclick=()=>{uxIndustryChange($('home-industry').value);setTab('rec');};
 $('home-survey').onclick=()=>{uxIndustryChange($('home-industry').value);setTab('market');};
 $('home-compare').onclick=()=>setTab('place');$('home-finance').onclick=()=>setTab('finance');$('home-map').onclick=()=>setTab('map');
 $('project-continue').onclick=()=>setTab(!project.shortlist.length?'rec':project.centers.a||project.centers.b?'report':'market');
 for(const key of ['a','b'])$('ab-ward-'+key).onchange=()=>{const code=$('ab-ward-'+key).value;project.centers[key]=code?uxCenterFromWard(code):null;projectSave();abRefresh();uxFitCenters();};
 const old=$('ab-from-shortlist').onclick;
 $('ab-from-shortlist').onclick=()=>{if(project.shortlist.length>=2)uxSetCenters(project.shortlist[0].code,project.shortlist[1].code);else if(old)old();};
 $('rec-survey-one').onclick=()=>{if(!recState.sel)return;setTab('market');uxSetCenters(recState.sel,null);};
 $('rec-map-toggle').onclick=()=>{uxModes.rec=!uxModes.rec;setPage('rec');};
 $('compare-map-toggle').onclick=()=>{uxModes.place=!uxModes.place;setPage('place');if(uxModes.place&&comparisonSnapshot&&typeof showPair==='function')showPair();};
 $('compare-from-saved').onclick=()=>recToCompare();
 $('compare-survey').onclick=()=>{const a=$('market-area-a').value,b=$('market-area-b').value;if(!a&&!b)return;setTab('market');uxSetCenters(a,b===a?null:b);};
 $('ab-field').onclick=()=>{setTab('fieldwork');uxImportField();};
 $('ab-finance').onclick=()=>setTab('finance');
 $('fw-import-places').onclick=uxImportField;
 $('fw-to-report').onclick=()=>setTab('report');
 $('fin-blank').onclick=()=>{
  const f=finModel();f.price='';f.vc='';f.days=30;f.q={low:'',mid:'',high:''};f.inputStatus='user';
  f.sites=f.sites.map((s,i)=>({name:s.name||'Mặt bằng '+String.fromCharCode(65+i),area:'',rent:'',repair:'',equip:'',staff:'',other:''}));
  projectSave();finInit();
 };
 $('fin-use-places').onclick=()=>{
  const f=finModel();const list=[project.centers.a,project.centers.b].filter(Boolean).map(c=>c.label||c.ward||'Vị trí khảo sát');
  if(!list.length)list.push(...project.shortlist.map(s=>s.name));
  if(!list.length)return;
  // Copy only names; sample costs must not become attributed to a selected real place.
  const names=list.slice(0,3);while(names.length<2)names.push('Mặt bằng '+String.fromCharCode(65+names.length));
  f.sites=names.map(name=>({name,area:'',rent:'',repair:'',equip:'',staff:'',other:''}));f.inputStatus='mixed';projectSave();finInit();
 };
 // When picking a map location on a narrow screen, bring the map into view.
 for(const id of ['ab-pick-a','ab-pick-b','fw-pick','fw-start-pick','market-pick']){
  const e=$(id);const prior=e.onclick;if(prior)e.onclick=(ev)=>{prior(ev);if(typeof window.innerWidth==='number'&&window.innerWidth<850&&document.querySelector){const m=document.querySelector('.map-shell');if(m&&m.scrollIntoView)m.scrollIntoView({behavior:'smooth',block:'start'});}};
 }
 setPage(activePage||'overview');uxRefresh();
}
if(document.getElementById&&document.getElementById('pagenav'))uxInit();
