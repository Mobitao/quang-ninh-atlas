// Multi-area comparison. The draft is transient, only the applied codes persist.
function areas19(c){return c.items||[c.a,c.b]}
function multiData19(codes){
 const industry=selectedType(), items=[...new Set(codes.map(String))].map(k=>marketWardStats(k,industry)).filter(Boolean);
 if(items.length<2)return null;
 const [a,b]=items,rows=comparisonRows(a,b,industry);
 const columns=items.map(x=>comparisonRows(x,x,industry));
 const metrics=rows.map(([label,,,format],i)=>({label,format,values:columns.map(col=>col[i][1])}));
 const cc=items.map(x=>pressure211(x.code));
 metrics.push({label:directLabel211()+' · '+projectIndustry().short+(project.sub18?' / '+project.sub18:''),format:fmt,values:cc.map(x=>x.direct)},
 {label:'Có thể thay thế (ứng viên gián tiếp)',format:fmt,values:cc.map(x=>fineValue211(x.indirect))},
 {label:'Cùng ngành chưa phân loại cạnh tranh',format:fmt,values:cc.map(x=>fineValue211(x.unclassified))},
 {label:'Mật độ cùng loại/ngành (điểm/1.000 dân)',format:number2,values:cc.map(x=>x.per1000)},
 {label:'Có mẫu cơ sở kinh doanh địa bàn (1=có, 0=chưa)',format:fmt,values:cc.map(x=>x.hasBusinessSample?1:0)});
 const ranks=recState.res?.results||[];
 if(ranks.length)metrics.unshift({label:'Điểm phù hợp ngành · '+projectIndustry().name,format:number2,values:items.map(x=>ranks.find(r=>String(r.code)===x.code)?.score??null)});
 return {items,a,b,industry,rows,metrics};
}
function areaGrid19(c,pretty=true){
 return [['Khu vực',...c.metrics.map(m=>m.label)],c.items.map((x,i)=>[x.name,...c.metrics.map(m=>m.values[i]==null?'—':pretty?m.format(m.values[i]):m.values[i])])];
}
function initMulti19(){
 const names=[...wardMap].map(([id,f])=>[String(id),f.properties.ward_name]).sort((a,b)=>a[1].localeCompare(b[1],'vi'));
 const draft=new Set(), list=$('m-list'), query=$('m-find'), run=$('market-compare'),panel=$('market-comparison');
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();
 function status(){
  run.disabled=draft.size<2;run.textContent='So sánh '+draft.size+' khu vực';
  $('m-count').textContent='Đã chọn '+draft.size+' / '+names.length;
  const old=project.lastAreas||[];
  $('m-hint').textContent=draft.size<2?'Chọn ít nhất 2 khu vực.':old.join()!==[...draft].join()?'Bấm So sánh để thay thế kết quả gần nhất.':'Đang hiển thị lựa chọn gần nhất.';
  const chips=$('m-chips');chips.replaceChildren();
  for(const code of draft){const b=document.createElement('button');b.className='btn small';b.textContent=wardMap.get(code).properties.ward_name+' ×';b.onclick=()=>{draft.delete(code);draw()};chips.append(b)}
 }
 function draw(){
  list.replaceChildren();
  for(const [id,name] of names){
   if(!norm(name).includes(norm(query.value)))continue;
   const l=document.createElement('label'),x=document.createElement('input');x.type='checkbox';x.checked=draft.has(id);
   x.onchange=()=>{if(x.checked)draft.add(id);else draft.delete(id);status()};
   l.append(x,document.createTextNode(name));list.append(l);
  }
  if(!list.children.length)list.textContent='Không có khu vực phù hợp.';status();
 }
 function choose(ids){draft.clear();for(const k of ids)if(wardMap.has(String(k)))draft.add(String(k));query.value='';draw()}
 function display(c){
  comparisonSnapshot=c;panel.replaceChildren();
  for(const id of ['export-compare','print-compare','compare-map-toggle'])$(id).disabled=!c;
  $('compare-survey').hidden=!c||c.items.length!==2;
  if(!c){panel.textContent='Chưa có kết quả so sánh.';return}
  $('market-area-a').value=c.a.code;$('market-area-b').value=c.b.code;
  const h=document.createElement('h3');h.textContent='Kết quả gần nhất · '+c.items.length+' khu vực';
  const box=document.createElement('div');box.className='m-scroll';
  const table=makeTable(['Chỉ tiêu',...c.items.map(x=>x.name)],c.metrics.map(m=>[m.label,...m.values.map(v=>v==null?'—':m.format(v))]));
  table.style.minWidth=(205+145*c.items.length)+'px';
  c.metrics.forEach((m,i)=>{const top=Math.max(0,...m.values);m.values.forEach((v,j)=>{const cell=table.rows[i+1].cells[j+1];if(top&&v!=null){const bar=document.createElement('i');bar.style.width=100*v/top+'%';cell.append(bar)}})});
  box.append(table);
  const legend=document.createElement('p');legend.className='note';
  legend.textContent='Thanh màu thể hiện tỷ lệ so với giá trị lớn nhất mỗi dòng. Dấu — là thiếu dữ liệu, chưa chọn loại hình cụ thể hoặc ngoài phạm vi chấm điểm. Bản đồ hiển thị '+(c.industry?'cơ sở thuộc '+c.industry:'tất cả cơ sở')+' và các POI trong nhóm.';
  panel.append(h,legend,box);
 }
 function apply(ids){
  const c=multiData19(ids);if(!c)return;
  project.lastAreas=c.items.map(x=>x.code);projectSave();choose(project.lastAreas);display(c);
  try{if(JSON.parse(localStorage.getItem(PROJECT_KEY))?.lastAreas?.join()!==project.lastAreas.join())throw Error()}catch{$('m-hint').textContent='Trình duyệt chưa lưu được kết quả. Kết quả chỉ có trong phiên này.'}
  updateHeading();if(ready){syncMapResults();if(visiblePane('compare'))showPair()}
 }
 query.oninput=draw;$('m-all').onclick=()=>choose(names.map(n=>n[0]));$('m-clear').onclick=()=>choose([]);
 $('m-last').onclick=()=>choose(project.lastAreas||[]);
 run.onclick=()=>apply([...draft]);
 window.multiApply19=apply;
 window.multiRestore19=()=>{choose(project.lastAreas||[]);display(multiData19([...draft]))};
 window.multiRefresh19=()=>display(multiData19(project.lastAreas||[]));
 window.multiRestore19();
 $('export-compare').onclick=()=>{if(comparisonSnapshot)downloadCsv('Quang_Ninh_So_sanh_khu_vuc.csv',...areaGrid19(comparisonSnapshot,false))};
}
if(document.querySelector&&$('m-list'))initMulti19();
