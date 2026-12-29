/* V19: dedicated read-only exploration. Original geometry is used, not clipped map tiles. */
var inspectSelected19=null,inspectCandidates19=[];
const inspectIndex19={};
for(const kind of ['city','wards','roads','pois','companies']){
 const key=kind==='city'?'code':kind==='wards'?'ward_code':kind==='companies'?'site_id':'osm_id';
 inspectIndex19[kind]=new Map(raw[kind].features.map(f=>[String(f.properties[key]),f]));
}
function inspectMode19(){return inspectSelected19!==undefined&&activePage==='map'&&!!simpleState&&!simpleState.on}
function inspectFind19(kind,p){
 if(kind==='population')kind='wards';
 if(kind==='building')return buildingState.byId.get(String(p.id));
 const k=kind==='city'?'code':kind==='wards'?'ward_code':kind==='companies'?'site_id':'osm_id';
 return inspectIndex19[kind]?.get(String(p[k]??p.code));
}
function inspectSetup19(){
 if(inspectSelected19===undefined)return;
 if(!map||map.getSource('inspect19'))return;
 addSource('inspect19',marketCollection([]));
 map.addLayer({id:'inspect19-fill',type:'fill',source:'inspect19',filter:['==','$type','Polygon'],paint:{'fill-color':'#ed8a1b','fill-opacity':.17}});
 map.addLayer({id:'inspect19-line',type:'line',source:'inspect19',filter:['in','$type','Polygon','LineString'],paint:{'line-color':'#e56a00','line-width':4,'line-opacity':.95}});
 map.addLayer({id:'inspect19-point',type:'circle',source:'inspect19',filter:['==','$type','Point'],paint:{'circle-radius':11,'circle-color':'#ffb138','circle-opacity':.28,'circle-stroke-width':3,'circle-stroke-color':'#e56a00'}});
 inspectDraw19();
}
function inspectDraw19(){
 const f=inspectMode19()?inspectSelected19?.feature:null;
 map?.getSource('inspect19')?.setData(marketCollection(f?[{type:'Feature',geometry:f.geometry,properties:{}}]:[]));
}
function inspectClear19(){
 inspectSelected19=null;inspectCandidates19=[];inspectDraw19();
 if(inspectMode19()){$('details').replaceChildren();$('pane-details').classList.remove('has-selection19');window.atlasPanels?.selection(false);}
}
function inspectEnabled19(kind,f){
 if(kind==='building')return buildingState.enabled;
 if(!checkboxes.find(b=>b.dataset.layer===kind)?.checked)return false;
 if(kind==='companies'||kind==='pois')return activeResults[kind].includes(f);
 return true;
}
function inspectValidate19(){
 if(!inspectMode19())return;
 if(inspectSelected19&&!inspectEnabled19(inspectSelected19.kind,inspectSelected19.feature))inspectClear19();
 if(inspectCandidates19.length&&inspectCandidates19.some(x=>!inspectEnabled19(x.kind,x.feature)))inspectClear19();
}
function inspectName19(kind,p){
 return kind==='companies'?p.company_name:kind==='wards'||kind==='population'?p.ward_name||p.fullName:kind==='city'?'Tỉnh '+p.name:kind==='building'?p.name||buildingLabel(p):kind==='roads'?p.name||'Đường chưa có tên':p.name||poiLabel(p.category)+' · Chưa có tên';
}
function inspectNumber19(x,unit='',digits=2){
 return x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x))?new Intl.NumberFormat('vi-VN',{maximumFractionDigits:digits}).format(Number(x))+(unit?' '+unit:''):'Chưa có dữ liệu';
}
function inspectHeading19(title,kind){
 const d=$('details');d.replaceChildren();$('pane-details').classList.add('has-selection19');
 const head=simpleEl('div','inspect-heading19'),text=simpleEl('div');text.append(simpleEl('small','',kind),simpleEl('h3','',title));
 const b=simpleBtn('×',inspectClear19,'simple-close');b.setAttribute('aria-label','Bỏ chọn đối tượng');head.append(text,b);d.append(head);
 if(document.querySelector)document.querySelector('.inspector').scrollTop=0;window.atlasPanels?.selection(true);return d;
}
function inspectSelect19(kind,f){
 if(!f)return;
 if(!inspectEnabled19(kind,f)){
  inspectClear19();report('Đối tượng không nằm trong lớp hoặc bộ lọc đang hiển thị.','wait');return;
 }
 inspectCandidates19=[];inspectSelected19={kind,feature:f};$('v9-card').hidden=true;inspectDraw19();
 const p=f.properties,g=f.geometry,types={city:'Địa giới tỉnh',wards:'Đơn vị hành chính',population:'Dân số cấp xã',roads:'Đường giao thông',pois:'Địa điểm (POI)',companies:'Cơ sở kinh doanh',building:'Công trình'};
 const box=inspectHeading19(inspectName19(kind,p),types[kind]);
 const add=(label,val,href)=>{if(val!==null&&val!==undefined&&val!==''&&val!=='NaN')box.append(row(label,val,href));};
 const source=(label,url)=>add('Nguồn',label,url);
 const xy=g.type==='Point'?g.coordinates:null;
 if(kind==='city'){
  add('Dân số sơ bộ 2025',inspectNumber19(totalPopulation,'người',0));add('Diện tích thuộc tính',inspectNumber19(p.areaKm2,'km²'));add('Diện tích polygon bản đồ',inspectNumber19(p.geometryAreaKm2,'km²'));add('Mật độ',inspectNumber19(totalPopulation/p.areaKm2,'người/km²',0));add('Số đơn vị cấp xã',fmt(raw.wards.features.length));source('Ranh giới hiển thị từ bộ 54 đơn vị cộng đồng');if(p.areaReference)add('Đối chiếu diện tích','Cổng thông tin Quảng Ninh',p.areaReference);add('Nguồn dân số','Niên giám Quảng Ninh 2025');
 }else if(kind==='wards'||kind==='population'){
  add('Dân số sơ bộ 2025',inspectNumber19(p.avg_population_2025_preliminary,'người',0));add('Diện tích thuộc tính',inspectNumber19(p.areaKm2,'km²'));add('Diện tích polygon bản đồ',inspectNumber19(p.geometryAreaKm2,'km²'));add('Mật độ',inspectNumber19(p.density_people_km2,'người/km²',0));source('Ranh giới hiển thị từ bộ 54 đơn vị cộng đồng');if(p.areaReference)add('Đối chiếu diện tích','Cổng thông tin Quảng Ninh',p.areaReference);add('Nguồn dân số','Niên giám Quảng Ninh 2025');
 }else if(kind==='companies'){
  add('Ngành nghề',poiLabel(p.industry));add('Loại hình',raw.types[p.site_id]);add('Phạm vi',companyScope(p.record_scope));add(p.address_detail==='locality_only'?'Khu vực theo nguồn':'Địa chỉ',p.raw_address||'Chưa có địa chỉ chi tiết');add('Đơn vị hành chính',p.ward_name);
  if(xy)add('Kinh độ / Vĩ độ',xy.map(x=>inspectNumber19(x,'',6)).join(' / '));
  add('Mức xác minh',verified18(p));if(p.verification_level==='A'&&p.tax_code)add('Mã số thuế',p.tax_code);if(p.website)add('Website',p.website,p.website);source(p.source_dataset||'Nguồn tọa độ',p.source_url);add('Ngày kiểm tra',p.checked_date);
 }else if(kind==='pois'){
  add('Nhóm',poiGroups[p.category]);add('Loại',poiLabel(p.category));add('Địa chỉ / khu vực',p.address||p.ward_name||'Chưa có dữ liệu');if(xy)add('Kinh độ / Vĩ độ',xy.map(x=>inspectNumber19(x,'',6)).join(' / '));source('OpenStreetMap',p.source_url);
 }else if(kind==='roads'){
  add('Loại đường',roadNames[p.highway]||p.highway);const ls=g.type==='LineString'?[g.coordinates]:g.coordinates;let km=0;for(const line of ls)for(let i=1;i<line.length;i++)km+=marketDistance(line[i-1],line[i]);add('Chiều dài đoạn (ước tính theo hình học)',inspectNumber19(km,'km'));source('OpenStreetMap',p.source_url);
 }else if(kind==='building'){
  box.append(buildingDisplayDetails(p));add('Đơn vị hành chính',p.ward);source('Nguồn hình dạng công trình',p.source_url);
 }
 const extra=simpleEl('details','extra18');extra.append(simpleEl('summary','','Thuộc tính kỹ thuật'));
 for(const [k,v] of [['Mã đơn vị',p.ward_code||p.code],['Mã bản ghi',p.source_record_id||p.site_id||p.osm_id||p.id],['Vị trí đại diện',p.coordinate_method||p.position_type],['Phiên bản nguồn',p.source_release],['Ghi chú nguồn',p.notes]])if(v)extra.append(row(k,v));
 if(extra.children.length>1)box.append(extra);
 if(kind==='companies'||kind==='pois'){
  const place=simpleFeaturePlace(kind==='companies'?'company':'poi',f);
  const actions=simpleEl('div','simple-actions');actions.append(simpleBtn(simpleSaved(place)?'✓ Đã lưu · bỏ lưu':'＋ Lưu vị trí',()=>{simpleToggleSave(place);simpleSetActiveNav();inspectSelect19(kind,f)}),simpleBtn('Thêm vào kế hoạch khảo sát',()=>{if(!fwState.stops.some(x=>simpleSame(x,place)))fwAdd(place.lon,place.lat,place.label);report('Đã thêm vào kế hoạch khảo sát.','ok');}));
  box.append(actions);
 }
}
function inspectPick19(e){
 if(marketPicking||!e.point)return;
 const checks=[['companies',['qn-companies','qn-companies-icons']],['pois',['qn-pois','qn-pois-icons']],['roads',['qn-streets','qn-alleys','qn-road-casing']],['building',[BUILDING_2D,BUILDING_3D]],['wards',['qn-ward-hit','qn-ward-line']],['population',['qn-density']],['city',['qn-city-hit','qn-city-line']]];
 const candidates=[];
 for(const [kind,ids] of checks){
  const layers=ids.filter(id=>map.getLayer(id)&&(map.getLayoutProperty?.(id,'visibility')||map.getLayer(id).layout?.visibility)!=='none');
  if(!layers.length)continue;
  const hits=map.queryRenderedFeatures(e.point,{layers});
  for(const h of hits){const f=inspectFind19(kind,h.properties||{});if(f&&inspectEnabled19(kind,f)&&!candidates.some(x=>x.feature===f))candidates.push({kind,feature:f});}
 }
 if(!candidates.length){inspectClear19();return}
 // Prefer visible points, then line/building, then smallest administrative area; offer overlap choices.
 const high=candidates.filter(x=>['companies','pois','roads','building'].includes(x.kind));
 const pool=high.length?high:candidates.filter(x=>x.kind!=='city');
 const items=pool.length?pool:candidates;
 if(items.length===1){inspectSelect19(items[0].kind,items[0].feature);return}
 inspectClear19();inspectCandidates19=items;
 const box=inspectHeading19('Chọn đối tượng','Các đối tượng tại vị trí này');
 for(const x of items){box.append(simpleBtn(({companies:'Cơ sở',pois:'POI',roads:'Đường',building:'Công trình',wards:'Địa bàn',population:'Dân số',city:'Tỉnh'}[x.kind])+' · '+inspectName19(x.kind,x.feature.properties),()=>inspectSelect19(x.kind,x.feature),'simple-place-row'));}
}
function inspectSearch19(it){
 const kind=({company:'companies',poi:'pois',ward:'wards',road:'roads'})[it.kind];if(!kind)return false;
 const f=it.feature||inspectFind19(kind,{ward_code:it.id});if(!f)return true;
 const cb=checkboxes.find(x=>x.dataset.layer===kind);if(cb&&!cb.checked){cb.checked=true;syncVisibility();}
 inspectSelect19(kind,f);if(inspectSelected19&&ready)fit([{features:[f]}],kind==='wards'?13:15);return true;
}
function inspectPage19(was){
 if(inspectSelected19===undefined||!simpleState)return;
 const on=inspectMode19();
 document.body.dataset.inspect=on?'yes':'no';
 if(!on){inspectClear19();$('simple-bar').hidden=!simpleState.on;}
 else {
  $('simple-bar').hidden=false;$('v9-card').hidden=true;$('v9-hint').hidden=true;
  if(was!=='map'||!inspectSelected19)inspectClear19();
 }
 if(buildingState?.init)buildingRefresh();
}
function inspectEnter19(){
 if(simpleState.on){simpleApplyMode(false);simpleState.place=null;regionClear();simpleMapDraw();}
 setTab('map');inspectPage19('');if(ready)syncMapResults();
}
// Give each column a predictable readable minimum; scroll within the table, never the page.
function tableColumnKind(label,values,metrics,index){
 const isNum=s=>/^[+-]?[\d.,]+(?:\s*(?:%|đ|₫|km(?:²|\/km²)?|m²|người(?:\/km²)?|điểm|đơn|ng\/km²|\/\s*\d+|=))?$/i.test(s.trim());
 const missing=s=>/^(—|-|Chưa có|Không có|Chưa đủ dữ liệu)$/i.test(s.trim());
 const real=values.filter(s=>s&&!missing(s));
 if(/^(STT|Hạng|Thứ hạng)$/i.test(label))return 'rank';
 if(/^(Chọn|Thao tác|Trạng thái|Mức xác minh|Đã khảo sát)$/i.test(label))return 'center';
 if(index===0||/^(Khu vực|Địa bàn|Xã[,/ ]|Đơn vị$|Mặt bằng|Điểm$|Tên|Nội dung|Ghi chú|Tiêu chí|Kịch bản|Nhóm)/i.test(label)&&!(real.length>0&&real.every(isNum)))return 'text';
 if(real.length&&real.every(isNum))return 'number';
 if(metrics&&index>0)return 'mixed';
 // For unpopulated metric values retain numeric alignment only if the heading indicates a quantity.
 if(!real.length&&/^(Dân số|Diện tích|Mật độ|Số lượng|Khoảng cách|Km |Độ phủ|Điểm|Trọng số|Đóng góp|Doanh thu|Chi phí)/i.test(label))return 'number';
 return 'text';
}
function tableStyle19(t){
 const head=t.tHead?.rows[0];if(!head)return;
 t.classList.add('table19');
 const rows=Array.from(t.tBodies).flatMap(b=>Array.from(b.rows));
 const h=Array.from(head.cells).map(c=>c.textContent.trim());
 const metrics=/^(Chỉ số|Chỉ tiêu|Nội dung)( |$)/i.test(h[0]);
 let minimum=0;
 const num=s=>/^[+-]?[\d.,]+(?:\s*(?:%|đ|₫|km(?:²|\/km²)?|m²|người(?:\/km²)?|điểm|đơn|ng\/km²|\/\s*\d+|=))?$/i.test(s.trim());
 const missing=s=>/^(—|-|Chưa có|Không có|Chưa đủ dữ liệu)$/i.test(s.trim());
 for(let i=0;i<h.length;i++){
  const cs=rows.map(r=>r.cells[i]).filter(Boolean),values=cs.map(c=>c.textContent.trim());
  const type=tableColumnKind(h[i],values,metrics,i);
  const base=type==='rank'?50:type==='center'?92:type==='number'?94:type==='mixed'?125:145;
  const min=Math.max(base,h[i].length>45?210:h[i].length>26?145:0);
  minimum+=min;
  head.cells[i].dataset.colKind=type;head.cells[i].style.setProperty('--col-min',min+'px');
  head.cells[i].dataset.align19=type==='mixed'?'number':type;
  for(const c of cs){c.dataset.colKind=type;c.style.setProperty('--col-min',min+'px');c.dataset.align19=type==='mixed'?(num(c.textContent)||missing(c.textContent)?'number':'text'):type;}
 }
 t.style.setProperty('--readable-min',minimum+'px');
 // Existing scroll wrappers stay in place, including the sticky comparison table.
 // Moving only the table into a wrapper preserves DOM references, listeners, data and keyboard interaction.
 const parent=t.parentElement;
 if(parent&&!t.closest('#print-report')&&!parent.matches('.table-scroll,.m-scroll,.atlas-table-wrap,.market211-scroll')){
  const scroll=document.createElement('div');scroll.className='table-scroll';scroll.setAttribute('role','region');
  scroll.setAttribute('aria-label','Bảng dữ liệu, cuộn ngang khi cần');
  // Focusable scroll region enables keyboard navigation if it overflows.
  scroll.tabIndex=0;
  parent.insertBefore(scroll,t);scroll.append(t);
 }
}
// Printed reports have a finite page width. Split wide tables into column groups,
// repeating the identifier column(s), without changing the screen table or CSV export.
function preparePrintableTables(root){
 if(!root?.querySelectorAll)return;
 for(const t of Array.from(root.querySelectorAll('table'))){
  const head=t.tHead?.rows[0];if(!head)continue;
  const headers=Array.from(head.cells).map(c=>c.textContent);
  if(headers.length<=6){tableStyle19(t);continue;}
  const repeat=/^(STT|Hạng|Thứ hạng)$/i.test(headers[0].trim())?2:1;
  const rows=Array.from(t.tBodies).flatMap(b=>Array.from(b.rows)).map(r=>Array.from(r.cells).map(c=>c.textContent));
  const keep=Array.from({length:repeat},(_,i)=>i);
  const parts=Math.ceil((headers.length-repeat)/(6-repeat));
  for(let offset=repeat,part=1;offset<headers.length;offset+=6-repeat,part++){
   const indices=[...keep,...Array.from({length:Math.min(6-repeat,headers.length-offset)},(_,i)=>offset+i)];
   const label=document.createElement('caption');label.className='print-table-part';label.textContent='Bảng tiếp nối '+part+'/'+parts+' · lặp lại cột nhận diện';
   const chunk=makeTable(indices.map(i=>headers[i]),rows.map(r=>indices.map(i=>r[i]??'')),t.className);
   chunk.insertBefore(label,chunk.firstChild);t.parentElement.insertBefore(chunk,t);tableStyle19(chunk);
  }
  t.remove();
 }
}
function init19(){
 $('map19-nav').onclick=inspectEnter19;
 $('nav-map').onclick=inspectEnter19;
 $('simple-reset-map').onclick=()=>{if(inspectMode19()){inspectClear19();if(ready)fit([raw.city],10);}else{simpleHome();if(ready)fit([raw.city],10);}};
 $('fit-all').addEventListener('click',()=>{if(inspectMode19())inspectClear19();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&inspectMode19())inspectClear19();});
 // Keep searchable paginated results on the left rather than cluttering the object panel.
 $('left-pane-filters').append($('pane-list'));
 document.querySelectorAll('table').forEach(tableStyle19);
 const observer=new MutationObserver(records=>{
  const tables=new Set();for(const r of records){const t=r.target.closest?.('table');if(t)tables.add(t);for(const node of r.addedNodes){if(node.nodeType!==1)continue;if(node.matches('table'))tables.add(node);node.querySelectorAll('table').forEach(t=>tables.add(t));}}
  tables.forEach(t=>{if(t.isConnected)tableStyle19(t)});
 });
 observer.observe(document.body,{childList:true,subtree:true});
 inspectEnter19();if(ready)inspectSetup19();
}
if(document.querySelector&&$('map19-nav'))init19();
