'use strict';
// Analytical state is independent of the WeMap session. All counts refer to this dataset.
const marketCollection=features=>({type:'FeatureCollection',features});
const marketNormalize=value=>String(value??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();
const matchedPoint=f=>['A','B'].includes(f.properties.verification_level);
const number1=v=>v===null||!Number.isFinite(v)?'—':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1}).format(v);
const number2=v=>v===null||!Number.isFinite(v)?'—':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(v);
const rate=(n,d,k=1)=>Number.isFinite(d)&&d>0?n/d*k:null;
const initialFilters=()=>({keyword:'',industry:'',poiType:'',status:'',wardCode:'',bizGroup:'',poiGroup:''});
let marketCenter=null,marketPicking=false,applied=initialFilters(),activeResults={companies:[],pois:[]},comparisonSnapshot=null,listPage=0,activeTab='dashboard',controlsHidden=false,insightsHidden=false;
const PAGE_SIZE=8;
const wardBuckets=new Map(wardData.features.map(f=>[String(f.properties.ward_code),{ward:f,companies:[],pois:[]}]));
for(const [key,collection] of [['companies',raw.companies],['pois',raw.pois]])for(const f of collection.features)wardBuckets.get(String(f.properties.ward_code))?.[key].push(f);
function readFilters(){return{bizGroup:$('biz-group').value,poiGroup:$('poi-group').value,keyword:$('market-search').value.trim(),industry:$('market-industry').value,poiType:$('market-poi').value,status:$('market-status').value,wardCode:$('ward-select').value}}
function marketDistance(a,b){
 const rad=d=>d*Math.PI/180,lat1=rad(a[1]),lat2=rad(b[1]),dlat=rad(b[1]-a[1]),dlon=rad(b[0]-a[0]);
 const h=Math.sin(dlat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dlon/2)**2;
 return 2*6371*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
function marketCircle(center,radius){
 const ring=[],rad=d=>d*Math.PI/180,deg=r=>r*180/Math.PI,lat=rad(center[1]),lon=rad(center[0]),d=radius/6371;
 for(let i=0;i<=120;i++){const theta=2*Math.PI*i/120,lat2=Math.asin(Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(theta)),lon2=lon+Math.atan2(Math.sin(theta)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(lat2));ring.push([deg(lon2),deg(lat2)])}
 ring[ring.length-1]=[...ring[0]];
 return marketCollection([{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[ring]}}]);
}
function marketFilter(filters=applied,center=marketCenter,radius=Number($('market-radius').value)){
 const keyword=marketNormalize(filters.keyword),inWard=f=>!filters.wardCode||String(f.properties.ward_code)===filters.wardCode,inRadius=f=>!center||marketDistance(center,f.geometry.coordinates)<=radius+1e-9;
 const source=filters.wardCode?wardBuckets.get(filters.wardCode):null;
 const pois=(source?source.pois:raw.pois.features).filter(f=>inWard(f)&&inRadius(f)&&(!filters.poiGroup||poiGroups[f.properties.category]===filters.poiGroup)&&(!filters.poiType||f.properties.category===filters.poiType)&&marketNormalize(f.properties.name).includes(keyword));
 const companies=(source?source.companies:raw.companies.features).filter(f=>inWard(f)&&inRadius(f)&&(!filters.bizGroup||businessGroups[f.properties.industry]===filters.bizGroup)&&(!filters.industry||f.properties.industry===filters.industry)&&(!filters.status||(filters.status==='matched'?matchedPoint(f):filters.status==='unmatched'?!matchedPoint(f):f.properties.verification_level===filters.status))&&marketNormalize(f.properties.company_name).includes(keyword));
 return {pois,companies};
}
function marketWardStats(wardCode,industry=''){
 const bucket=wardBuckets.get(String(wardCode));if(!bucket)return null;
 const p=bucket.ward.properties,population=p.avg_population_2025_preliminary,area=p.areaKm2,roadKm=roadMetrics.ward_road_km[String(wardCode)]??null;
 return {code:String(wardCode),name:p.ward_name,population,area,density:rate(population,area),pois:bucket.pois.length,companies:bucket.companies.length,matched:bucket.companies.filter(matchedPoint).length,companiesPer1000:rate(bucket.companies.length,population,1000),poisPerKm2:rate(bucket.pois.length,area),roadKm,roadDensity:roadKm===null?null:rate(roadKm,area),industryCount:industry?bucket.companies.filter(f=>(applied.industry?f.properties.industry===applied.industry:businessGroups[f.properties.industry]===industry)).length:null};
}
function groupCounts(features,key){const m=new Map();for(const f of features){const k=String(f.properties[key]||'Chưa phân loại');m.set(k,(m.get(k)||0)+1)}return [...m].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'vi'))}
function barChart(id,items,limit=7){
 const el=$(id);el.replaceChildren();
 if(!items.length){const p=document.createElement('p');p.className='note';p.textContent='Không có bản ghi phù hợp.';el.append(p);return}
 const top=items.slice(0,limit),max=Math.max(...top.map(o=>o.count),1);
 for(const item of top){const box=document.createElement('div');box.className='bar-item';const label=document.createElement('div');label.className='bar-label';const name=document.createElement('span');name.textContent=item.name;const val=document.createElement('b');val.textContent=fmt(item.count);label.append(name,val);const track=document.createElement('div');track.className='bar-track';const fill=document.createElement('div');fill.className='bar-fill';fill.style.width=(item.count/max*100)+'%';track.append(fill);box.append(label,track);el.append(box)}
 if(items.length>limit){const p=document.createElement('p');p.className='note';p.textContent='Hiển thị '+limit+' / '+items.length+' nhóm; sắp theo số lượng.';el.append(p)}
}
function scopeText(){
 if(marketCenter)return 'Bán kính '+$('market-radius').value+' km · tâm '+marketCenter[1].toFixed(5)+', '+marketCenter[0].toFixed(5);
 if(applied.wardCode)return marketWardStats(applied.wardCode)?.name||'Đơn vị cấp xã';
 return 'Toàn Quảng Ninh';
}
function filterDescription(){return 'Từ khóa: '+(applied.keyword||'Tất cả')+' | Ngành: '+(selectedType()||'Tất cả')+' | Loại POI: '+(selectedPoi()||'Tất cả')+' | Trạng thái: '+({A:'Mức A',B:'Mức B',C:'Mức C',matched:'Đã đối chiếu nguồn',unmatched:'Chưa đối chiếu nguồn bổ sung'}[applied.status]||'Tất cả')}
function setTab(name){
 const tabPage={overview:['overview',0],map:['map',0],dashboard:['map',0],list:['map',0],details:['map',0],atlas:['overview',1],business:['market',2],rec:['rec',0],recommendation:['rec',0],market:['market',0],customers:['market',1],location:['market',1],ab:['market',0],compare:['place',0],place:['place',0],finance:['finance',0],fieldwork:['fieldwork',0],heritage:['overview',2],report:['report',0]};
 const tabSel=tabPage[name]||['overview',0]; const page=tabSel[0]; const tab=tabSel[1];

 if(marketPicking&&page!=='customers'){cancelPicking();syncRadiusUI()}
 const leavingPair=(typeof visiblePane!=='undefined'?visiblePane('compare'):activeTab==='compare')&&comparisonSnapshot&&page!=='place';
 activeTab=page;
 if(leavingPair&&ready&&map.getZoom){
  if(marketCenter)fit([marketCircle(marketCenter,Number($('market-radius').value))],15);
  else if(applied.wardCode)fit([marketCollection([wardMap.get(applied.wardCode)])],13);
  else fit([raw.city],10);
 }
 if(insightsHidden){insightsHidden=false;updatePanelLayout()}
 if(typeof setPage==='function'&&pagesLoaded)setPage(page,{tab});
 if(document.querySelector){
  updateHeading();
  if(ready&&(page==='place'||leavingPair))syncMapResults();
  if(page==='place'&&comparisonSnapshot)showPair();
 }
}
function updatePanelLayout(){
 $('workspace').className='workspace'+(controlsHidden?' hide-controls':'')+(insightsHidden?' hide-insights':'');
 $('toggle-controls').setAttribute('aria-expanded',String(!controlsHidden));$('toggle-insights').setAttribute('aria-expanded',String(!insightsHidden));
 $('toggle-controls').textContent=controlsHidden?'Hiện bộ lọc':'Ẩn bộ lọc';$('toggle-insights').textContent=insightsHidden?'Hiện thông tin':'Ẩn thông tin';
 if(ready&&map&&typeof map.resize==='function')setTimeout(()=>map?.resize(),0);
}
function cancelPicking(){marketPicking=false;$('map-prompt').hidden=true;$('market-pick').textContent='Chọn tâm trên bản đồ';if(map&&typeof map.getCanvas==='function')map.getCanvas().style.cursor=''}
function syncRadiusUI(){
 
 $('location-info').textContent=marketCenter?
  fmt(activeResults.companies.length)+' cơ sở trong mẫu · '+fmt(activeResults.pois.length)+' địa điểm (POI). Chưa có dữ liệu dân số trong vùng tròn.':
  ready?'Bấm chọn tâm, sau đó nhấp vào bản đồ. Vùng tròn sẽ thay phạm vi xã.':'Mở cài đặt WeMap để kết nối bản đồ.';
 $('market-clear-radius').disabled=!marketCenter&&!marketPicking;
 $('radius-help').textContent=marketCenter?'Tâm (vĩ độ, kinh độ) · '+marketCenter[1].toFixed(5)+', '+marketCenter[0].toFixed(5)+'.':ready?'Khoảng cách theo đường chim bay.':'Kết nối WeMap để chọn tọa độ. Khoảng cách đường chim bay.';
}
function marketApply(fitWard=false){
 const next=readFilters();if(next.wardCode&&marketCenter){marketCenter=null;cancelPicking()}
 applied=next;listPage=0;marketRefresh();if(typeof inspectValidate19==='function')inspectValidate19();
 if(fitWard&&ready&&applied.wardCode){const f=wardMap.get(applied.wardCode);if(f){checkboxes.find(b=>b.dataset.layer==='wards').checked=true;syncVisibility();fit([{features:[f]}],13);if(typeof inspectMode19==='function'&&inspectMode19())inspectSelect19('wards',f);else showDetails('wards',f.properties,false)}}
 if(window.multiRefresh19)window.multiRefresh19();else if(comparisonSnapshot)renderComparison(comparisonSnapshot.a.code,comparisonSnapshot.b.code);
}
function marketRefresh(){
 activeResults=marketFilter();
 if(ready&&map){syncMapResults();map.getSource('market-circle-src')?.setData(marketCenter?marketCircle(marketCenter,Number($('market-radius').value)):marketCollection([]))}
 const {companies,pois}=activeResults,n=companies.length,matched=companies.filter(matchedPoint).length;
 $('scope-caption').textContent=scopeText();$('map-scope').textContent=scopeText();
 $('filtered-companies').textContent=fmt(n);$('filtered-pois').textContent=fmt(pois.length);
 const out=$('market-results');out.replaceChildren();
 if(!applied.wardCode&&!marketCenter)out.append(row('Đơn vị cấp xã',fmt(wardMap.size)),row('Dân số sơ bộ 2025',fmt(totalPopulation)+' người'));
 if(applied.wardCode){const st=marketWardStats(applied.wardCode);out.append(row('Dân số toàn đơn vị',fmt(st.population)+' người'),row('Mật độ dân số toàn đơn vị',densityFormat(st.density)+' người/km²'),row('Chiều dài đường/lối đi OSM',number1(st.roadKm)+' km'))}
 if(marketCenter)out.append(row('Bán kính', $('market-radius').value+' km'),row('Dân số trong bán kính','Không có dữ liệu chi tiết'));
 $('matched-meter').style.width=n?(matched/n*100)+'%':'0%';$('matched-label').textContent=n?fmt(matched)+' / '+fmt(n)+' điểm đã đối chiếu nguồn ('+number1(matched/n*100)+'%). Còn '+fmt(n-matched)+' điểm chưa đối chiếu. Không đồng nghĩa xác minh pháp nhân.':'Không có điểm kinh doanh phù hợp.';
 $('scope-filter').textContent=[applied.keyword?'Từ khóa: '+applied.keyword:null,selectedType()?'Ngành: '+selectedType():null,selectedPoi()?'POI: '+selectedPoi():null,applied.status?'Nguồn: '+(applied.status==='matched'?'đã đối chiếu':'chưa đối chiếu'):null].filter(Boolean).join(' · ')||'Tất cả ngành, loại POI và trạng thái nguồn';
 barChart('industry-chart',overviewGroups(companies),8);
 barChart('ward-chart',groupCounts(companies,'ward_name'),8);
 barChart('poi-chart',groupCounts(pois,'category').map(x=>({...x,name:poiLabel(x.name)})),6);
 $('pop-block').hidden=!!marketCenter;const popData=applied.wardCode?[wardMap.get(applied.wardCode)]:wardData.features;
 barChart('population-chart',popData.map(f=>({name:f.properties.ward_name,count:f.properties.avg_population_2025_preliminary})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'vi')),6);
 syncRadiusUI();renderCompetition();renderResults();if(document.querySelector)updateHeading();
}
function sortedBusinesses(features=activeResults.companies,center=marketCenter){
 return [...features].map(f=>({feature:f,distance:center?marketDistance(center,f.geometry.coordinates):null})).sort((a,b)=>(center?a.distance-b.distance:0)||a.feature.properties.company_name.localeCompare(b.feature.properties.company_name,'vi')||a.feature.properties.site_id.localeCompare(b.feature.properties.site_id));
}
function itemButton(item,kind='companies'){
 const f=item.feature,p=f.properties,btn=document.createElement('button');btn.className='result-item';btn.type='button';
 const b=document.createElement('b');b.textContent=kind==='companies'?p.company_name:p.name||poiLabel(p.category)+' · Chưa có tên trong nguồn';const caption=document.createElement('span');caption.textContent=[kind==='companies'?poiLabel(p.industry):poiLabel(p.category),p.ward_name,item.distance===null?null:number2(item.distance)+' km'].filter(Boolean).join(' · ');btn.append(b,caption);
 btn.onclick=()=>{if(typeof inspectMode19==='function'&&inspectMode19())inspectSelect19(kind,f);else showDetails(kind,p)};return btn;
}
function competitionMetrics(){
 const n=activeResults.companies.length,industry=selectedType()||null,radius=marketCenter?Number($('market-radius').value):null,area=radius?Math.PI*radius*radius:applied.wardCode?marketWardStats(applied.wardCode).area:null;
 const sorted=sortedBusinesses();
 return{n,industry,radius,area,density:area?rate(n,area):null,nearest:radius&&sorted.length?sorted[0]:null,sorted};
}
function renderCompetition(){
 const box=$('competition-summary'),list=$('competition-list');box.replaceChildren();list.replaceChildren();const m=competitionMetrics();
 if(!m.industry&&!m.radius){box.append(row('Ngành mục tiêu','Chưa chọn ngành'));const p=document.createElement('p');p.className='note';p.textContent='Chọn nhóm ngành hoặc loại hình để xem cơ sở cùng ngành. Danh sách hiển thị các kết quả theo bộ lọc.';box.append(p);return}
 box.append(row('Ngành khảo sát',m.industry||'Tất cả'),row(m.industry?'Cơ sở cùng ngành':'Cơ sở trong mẫu',fmt(m.n)));
 if(m.area!==null)box.append(row(m.radius?'Diện tích hình tròn (xấp xỉ)':'Diện tích toàn đơn vị',number2(m.area)+' km²'),row('Mật độ điểm phù hợp',number2(m.density)+' điểm/km²'));
 if(m.radius){box.append(row('Điểm gần nhất trong kết quả',m.nearest?number2(m.nearest.distance)+' km':'Không tìm thấy trong mẫu'));for(const item of m.sorted.slice(0,5))list.append(itemButton(item))}
 const p=document.createElement('p');p.className='note';p.textContent=(m.radius?'Xếp theo khoảng cách đường chim bay; mẫu số là hình tròn đầy đủ, kể cả vùng nước hoặc ngoài tỉnh. ':'')+'Cùng ngành không đồng nghĩa đối thủ trực tiếp. Kết quả chịu ảnh hưởng bộ lọc và độ phủ mẫu; không kết luận thị phần.';box.append(p);
}
function renderResults(){
 const isPoi=$('list-kind').value==='pois',sorted=isPoi?activeResults.pois.map(feature=>({feature,distance:marketCenter?marketDistance(marketCenter,feature.geometry.coordinates):null})).sort((a,b)=>marketCenter?a.distance-b.distance:(a.feature.properties.name||'').localeCompare(b.feature.properties.name||'','vi')):sortedBusinesses(),pages=Math.max(1,Math.ceil(sorted.length/PAGE_SIZE));listPage=Math.min(Math.max(0,listPage),pages-1);
 const list=$('result-list');list.replaceChildren();
 for(const item of sorted.slice(listPage*PAGE_SIZE,(listPage+1)*PAGE_SIZE))list.append(itemButton(item,isPoi?'pois':'companies'));
 if(!sorted.length){const p=document.createElement('p');p.className='note';p.textContent='Không tìm thấy trong bộ dữ liệu với điều kiện hiện tại.';list.append(p)}
 $('result-list-info').textContent=sorted.length?(isPoi?'Địa điểm ':'Điểm kinh doanh ')+fmt(listPage*PAGE_SIZE+1)+'–'+fmt(Math.min((listPage+1)*PAGE_SIZE,sorted.length))+' / '+fmt(sorted.length)+(marketCenter?' · gần nhất trước':' · theo tên'):'0 kết quả';
 $('list-prev').disabled=listPage===0;$('list-next').disabled=listPage>=pages-1;
}
function comparisonRows(a,b,industry){
 const rows=[
 ['Dân số (người)',a.population,b.population,fmt],['Diện tích (km²)',a.area,b.area,number2],['Mật độ dân số (người/km²)',a.density,b.density,number1],
 ['POI',a.pois,b.pois,fmt],['Điểm kinh doanh',a.companies,b.companies,fmt],['Điểm đã đối chiếu nguồn',a.matched,b.matched,fmt],
 ['Điểm kinh doanh / 1.000 dân',a.companiesPer1000,b.companiesPer1000,number2],['POI / km²',a.poisPerKm2,b.poisPerKm2,number2],['Chiều dài đường/lối đi (km)',a.roadKm,b.roadKm,number1],['Mật độ đường (km/km²)',a.roadDensity,b.roadDensity,number2]
 ];
 if(industry)rows.push(['Điểm cùng ngành: '+industry,a.industryCount,b.industryCount,fmt]);return rows;
}
function makeTable(headers,rows,cls='compare-table'){
 const table=document.createElement('table');table.className=cls;const head=document.createElement('thead'),body=document.createElement('tbody'),hr=document.createElement('tr');for(const value of headers){const th=document.createElement('th');th.scope='col';th.textContent=value;hr.append(th)}head.append(hr);
 for(const record of rows){const tr=document.createElement('tr');for(const value of record){const td=document.createElement('td');td.textContent=String(value==null||(typeof value==='number'&&!Number.isFinite(value))?'—':value);tr.append(td)}body.append(tr)}table.append(head,body);return table;
}
function renderComparison(codeA,codeB){
 const panel=$('market-comparison'),industry=selectedType();
 const a=marketWardStats(codeA,industry),b=marketWardStats(codeB,industry);
 if(!a||!b||a.code===b.code){clearCompare();panel.replaceChildren();const p=document.createElement('p');p.className='note';p.textContent='Chọn hai đơn vị khác nhau để so sánh.';panel.append(p);if($('cmp-focus'))$('cmp-focus').replaceChildren();return}
 comparisonSnapshot={a,b,industry,rows:comparisonRows(a,b,industry)};panel.replaceChildren();
 const title=document.createElement('p');title.className='comparison-names';title.textContent='A: '+a.name+' · B: '+b.name;panel.append(title,makeTable(['Chỉ số',a.name,b.name],comparisonSnapshot.rows.map(([name,x,y,format])=>[name,format(x),format(y)])));
 $('export-compare').disabled=false;$('print-compare').disabled=false;
 const body=panel.children[1].children[1];
 comparisonSnapshot.rows.forEach(([,x,y],i)=>{[x,y].forEach((v,j)=>{const bar=document.createElement('i');bar.style.width=(Math.max(x,y)>0?v/Math.max(x,y)*100:0)+'%';body.children[i].children[j+1].append(bar)})});
 if(document.querySelector){
  panel.prepend(summaryFor(a,b,industry));
  if(typeof cmpEnhance==='function')cmpEnhance(a,b,industry);
  updateHeading();
  if(ready)syncMapResults();
 }
}
function syncMapResults(){
 const pair=(typeof visiblePane!=='undefined'?visiblePane('compare'):activeTab==='compare')&&comparisonSnapshot;
 const results=pair?{companies:[],pois:[]}:activeResults;
 if(pair){
  for(const code of areas19(pair).map(x=>x.code)){
   const subset=marketFilter({...initialFilters(),wardCode:code,bizGroup:applied.bizGroup,industry:applied.industry},null);
   results.companies.push(...subset.companies);
   results.pois.push(...subset.pois);
  }
 }
 map.getSource('qn-pois-src')?.setData(marketCollection(results.pois));
 drawSites18(results.companies);
}
function marketCompare(){if(window.multiRefresh19)return window.multiRefresh19();
 renderComparison($('market-area-a').value,$('market-area-b').value);
 if(ready&&document.querySelector)syncMapResults();
}
function marketOptions(id,values,label=v=>v){const select=$(id);for(const value of [...new Set(values)].filter(Boolean).sort((a,b)=>label(a).localeCompare(label(b),'vi'))){const option=document.createElement('option');option.value=value;option.textContent=label(value);select.append(option)}}
function csvValue(value){
 if(value===null||value===undefined)return '""';
 if(typeof value==='number'&&Number.isFinite(value))return String(value);
 let str=String(value);if(/^[\s]*[=+\-@]/.test(str)||/^[\t\r\n]/.test(str))str="'"+str;
 return '"'+str.replaceAll('"','""')+'"';
}
function marketCsv(headers,rows){return '\uFEFF'+[headers,...rows].map(r=>r.map(csvValue).join(',')).join('\r\n')+'\r\n'}
function downloadCsv(filename,headers,rows){
 const blob=new Blob([marketCsv(headers,rows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function companyExport(){return exportData('companies')}
function poiExport(){return exportData('pois')}
function printReport(compareOnly=false){
 const reportBody=$('print-report');reportBody.replaceChildren();
 const add=(tag,text,cls)=>{const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;reportBody.append(node)};
 add('h1',compareOnly?'Quảng Ninh · So sánh khu vực':marketCenter?'Quảng Ninh · Khảo sát theo bán kính':'Quảng Ninh · Khảo sát thị trường');
 if(!compareOnly){add('p','Phạm vi: '+scopeText());add('p',filterDescription());
 const matched=activeResults.companies.filter(matchedPoint).length;
 add('h2','1. Tổng quan kết quả');reportBody.append(makeTable(['Chỉ số','Giá trị'],[['Điểm kinh doanh phù hợp',fmt(activeResults.companies.length)],['POI phù hợp',fmt(activeResults.pois.length)],['Đã đối chiếu nguồn',fmt(matched)],['Chưa đối chiếu nguồn bổ sung',fmt(activeResults.companies.length-matched)]]));
 if(applied.wardCode){const s=marketWardStats(applied.wardCode);reportBody.append(makeTable(['Chỉ số toàn đơn vị','Giá trị'],[['Dân số sơ bộ 2025',fmt(s.population)],['Mật độ dân số',number1(s.density)+' người/km²'],['Chiều dài đường/lối đi',number1(s.roadKm)+' km']]))}
 if(marketCenter)add('p','Không có dữ liệu dân số trong bán kính. Không phân bổ đều dân số cấp xã để suy ra số người trong vùng tròn.','print-note');
 add('h2','2. Phân bố ngành và POI');reportBody.append(makeTable(['Nhóm ngành (tối đa 10 nhóm)','Số điểm'],overviewGroups(activeResults.companies).slice(0,10).map(x=>[x.name,fmt(x.count)])));reportBody.append(makeTable(['Loại POI (tối đa 10 nhóm)','Số điểm'],groupCounts(activeResults.pois,'category').slice(0,10).map(x=>[poiLabel(x.name),fmt(x.count)])));
 const m=competitionMetrics();
 add('h2','3. Cơ sở trong phạm vi');if(!m.industry)add('p','Chưa chọn ngành mục tiêu.');else{const items=[['Ngành khảo sát',m.industry],['Điểm phù hợp cùng nhóm ngành',fmt(m.n)]];if(m.area!==null)items.push(['Diện tích tham chiếu',number2(m.area)+' km²'],['Mật độ điểm phù hợp',number2(m.density)+' điểm/km²']);if(m.radius)items.push(['Điểm gần nhất theo đường chim bay',m.nearest?number2(m.nearest.distance)+' km':'Không tìm thấy trong mẫu']);reportBody.append(makeTable(['Chỉ số','Giá trị'],items))}
 if(m.radius&&m.industry&&m.sorted.length)reportBody.append(makeTable(['Tên điểm (tối đa 5)','Khoảng cách km'],m.sorted.slice(0,5).map(i=>[i.feature.properties.company_name,number2(i.distance)])));
 }if(compareOnly&&comparisonSnapshot){let c=comparisonSnapshot;add('h2','So sánh khu vực');add('p','So sánh toàn đơn vị, độc lập với phạm vi lọc chính.');reportBody.append(makeTable(...areaGrid19(c)))}
 add('h2','Nguồn và giới hạn');add('p','Nguồn: Ranh giới GIS v5.2.0; Niên giám thống kê Quảng Ninh 2025 (sơ bộ); OpenStreetMap © contributors (ODbL); Overture Maps Foundation, Places 2026-12-16.0 (Meta, Microsoft; CDLA-Permissive-2.0). Số liệu kinh doanh thuộc mẫu khảo sát.','print-note');add('p','Bộ dữ liệu điểm kinh doanh từ các nguồn bản đồ, gồm cả chi nhánh và cơ sở kinh doanh; không phải toàn bộ pháp nhân. POI có thể trùng điểm kinh doanh. Cùng ngành không chứng minh cạnh tranh trực tiếp. Bán kính dùng khoảng cách Haversine; diện tích xấp xỉ πr² tính cả nước và phần ngoài tỉnh. Chiều dài đường/lối đi đo theo WGS84 sau khi cắt theo xã, loại đường xây dựng/đề xuất; đường trên ranh giới có thể tính ở cả hai đơn vị. Không phải báo cáo thị phần hoặc dự báo doanh thu.','print-note');
 if(typeof preparePrintableTables==='function')preparePrintableTables(reportBody);
 reportBody.hidden=false;window.print();reportBody.hidden=true;
}
function marketStart(){
 addSource('market-circle-src',marketCollection([]));addLayer('market-circle','fill','market-circle-src',{'fill-color':'#487e9a','fill-opacity':0.13,'fill-outline-color':'#355e7a'});
 map.on('click',event=>{
  if(!marketPicking)return;
  if(!event?.lngLat)return;
  const pt=[event.lngLat.lng,event.lngLat.lat];
  if(!inQuangNinh(pt)){$('map-prompt').textContent='Ngoài ranh giới dữ liệu. Chọn lại tâm trong Quảng Ninh.';return}
  marketCenter=pt;cancelPicking();
  if(map.getZoom)fit([marketCircle(pt,Number($('market-radius').value))],15);$('ward-select').value='';marketApply(false);setTab('location');
 });
 marketRefresh();
}
function setLeftTab(name){for(const tab of ['filters','layers']){$('left-pane-'+tab).hidden=tab!==name;$('left-tab-'+tab).className='tab'+(tab===name?' active':'');$('left-tab-'+tab).setAttribute('aria-pressed',String(tab===name))}}
function marketInit(){
 for(const tab of ['filters','layers'])$('left-tab-'+tab).onclick=()=>setLeftTab(tab);
 setupGroups();initExtra();
 for(const id of ['market-area-a','market-area-b'])for(const f of [...raw.wards.features].sort((a,b)=>a.properties.ward_name.localeCompare(b.properties.ward_name,'vi'))){const option=document.createElement('option');option.value=String(f.properties.ward_code);option.textContent=f.properties.ward_name;$(id).append(option)}
 $('market-area-a').value='06673';$('market-area-b').value='07081';
 $('market-search').oninput=()=>marketApply(false);
 for(const id of ['market-poi','market-industry','market-status'])$(id).addEventListener('change',()=>marketApply(false));
 $('market-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();marketApply(false)}});
 $('ward-select').addEventListener('change',()=>{marketCenter=null;cancelPicking();marketApply(true);setTab('dashboard');if(ready&&!applied.wardCode)fit([raw.city],10)});
 $('market-compare').onclick=marketCompare;
 $('market-pick').onclick=()=>{if(!ready)return;if(marketPicking){cancelPicking();syncRadiusUI();return}marketPicking=true;syncRadiusUI();$('map-prompt').textContent='Nhấp vào bản đồ để đặt tâm khảo sát';$('map-prompt').hidden=false;$('market-pick').textContent='Hủy chọn vị trí';$('market-clear-radius').disabled=false;if(typeof map.getCanvas==='function')map.getCanvas().style.cursor='crosshair'};
 $('market-clear-radius').onclick=()=>{marketCenter=null;cancelPicking();marketApply(false)};
 $('market-radius').onchange=()=>{if(marketCenter){marketApply(false);if(ready)fit([marketCircle(marketCenter,Number($('market-radius').value))],15)}};
 $('market-reset').onclick=()=>{clearCompare();$('details').textContent='Chọn một đối tượng trên bản đồ hoặc trong danh sách.';$('list-kind').value='companies';
 $('market-area-a').value='06673';$('market-area-b').value='07081';$('biz-group').value='';$('poi-group').value='';
 selectTypes('market-industry','',businessGroups,'Tất cả loại hình');selectTypes('market-poi','',poiGroups,'Tất cả loại địa điểm');
 if(ready){legendOpen=true;toggleAll(true);fit([raw.city],10)}
 for(const id of ['market-search','market-poi','market-industry','market-status','ward-select'])$(id).value='';$('market-radius').value='1';marketCenter=null;cancelPicking();marketApply(false);setTab('dashboard')};
 
 $('toggle-controls').onclick=()=>{controlsHidden=!controlsHidden;updatePanelLayout()};
 $('toggle-insights').onclick=()=>{insightsHidden=!insightsHidden;updatePanelLayout()};
 $('list-prev').onclick=()=>{listPage--;renderResults()};$('list-next').onclick=()=>{listPage++;renderResults()};
 $('export-business').onclick=()=>{const e=companyExport();downloadCsv('Quang_Ninh_Diem_kinh_doanh.csv',e.headers,e.rows)};
 $('export-poi').onclick=()=>{const e=poiExport();downloadCsv('Quang_Ninh_POI.csv',e.headers,e.rows)};
 $('export-compare').onclick=()=>{const c=comparisonSnapshot;if(c)downloadCsv('Quang_Ninh_So_sanh_khu_vuc.csv',['Chỉ số',c.a.name,c.b.name],c.rows.map(([name,a,b])=>[name,a,b]))};
 $('export-report').onclick=()=>printReport(false);setTab('dashboard');marketApply(false);
}
marketInit();
