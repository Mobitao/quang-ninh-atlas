'use strict';
/* ===== Cấu trúc 6 trang kiểu Huế: Bản đồ · Địa bàn · Khách hàng · So sánh · Thực địa · Bản sắc =====
   Mỗi trang = 1 mục đích rõ ràng cho doanh nghiệp. Trang "Bản đồ" giữ cột lọc bên trái; các trang phân tích
   dùng cột phải rộng hơn và ẩn cột trái. */
var pagesLoaded = false;
const PAGES = {
  overview: {title:'Tổng quan',sub:'Dân số, diện tích và phân bố các đơn vị hành chính Quảng Ninh.',tabs:[{label:'Dân số & diện tích',panes:['overview']},{label:'Bản đồ theo chỉ tiêu',panes:['atlas']},{label:'Du lịch & bản sắc',panes:['heritage']}]},
  rec: {title:'Tìm địa bàn phù hợp',sub:'Chọn ngành, lọc phạm vi, lưu những địa bàn đáng đi khảo sát.',tabs:[{label:'Tìm địa bàn',panes:['rec']}]},
  market: {title:'Khảo sát vị trí',sub:'Chọn một hoặc hai vị trí để xem điểm tạo nhu cầu, cơ sở cùng ngành và tiện ích xung quanh.',tabs:[{label:'Khảo sát 1 hoặc 2 vị trí',panes:['ab']},{label:'Tra cứu quanh một điểm',panes:['location']},{label:'Cơ sở & tiện ích',panes:['business']},{label:'Thống kê theo bộ lọc',panes:['dashboard']}]},
  place: {title:'So sánh địa bàn',sub:'Chọn từ 2 đến 54 khu vực. Chỉ kết quả so sánh gần nhất được lưu.',tabs:[{label:'So sánh địa bàn',panes:['compare']}]},
  finance: {title:'Chi phí & hòa vốn',sub:'Nhập chi phí thực tế và giả định bán hàng để biết cần bán bao nhiêu mỗi ngày.',tabs:[{label:'Tài chính mặt bằng',panes:['finance']}]},
  fieldwork: {title:'Lập kế hoạch khảo sát',sub:'Chọn điểm xuất phát, sắp xếp điểm khảo sát và tính lộ trình ô tô.',tabs:[{label:'Lịch trình và kiểm tra',panes:['fieldwork']}]},
  report: {title:'Báo cáo nghiên cứu',sub:'Xem phần đã thực hiện, kiểm tra thông tin còn thiếu và xuất báo cáo.',tabs:[{label:'Báo cáo tổng hợp',panes:['report']}]},
  map: {title:'Bản đồ khảo sát',sub:'Tra cứu đường, ranh giới, dân số, tiện ích và cơ sở kinh doanh.',tabs:[{label:'Tra cứu',panes:['dashboard','list','details']}]},
};
var activePage = 'overview';
var pageTab = {};

function visiblePane(name) { const el = $('pane-' + name); return !!el && !el.hidden; }

function setPage(name, opts) {
  if(name==='place')window.multiRefresh19?.();
  if(name==='place' && opts && opts.tab===1){name='finance';opts={tab:0};}
  if (!PAGES[name]) name = 'map';
  const was=activePage;activePage = name;
  if(was!==name){$('workspace').classList.remove('v9-hide-right');$('v9-toggle-right').classList.remove('on');}
  document.body.dataset.page = name;
  const P = PAGES[name];
  let ti = (opts && typeof opts.tab === 'number') ? opts.tab : (pageTab[name] || 0);
  if (ti < 0 || ti >= P.tabs.length) ti = 0;
  pageTab[name] = ti;
  const visible = new Set(P.tabs[ti].panes);
  if(typeof uxLayout==='function')uxLayout(name,visible);
  for (const key in PAGES) {
    for (const tb of PAGES[key].tabs) {
      for (const pn of tb.panes) { const el = $('pane-' + pn); if (el) el.hidden = !visible.has(pn); }
    }
  }
  for (const b of document.querySelectorAll('.pnav')) {
    if (!b || !b.dataset) continue;
    const on = b.dataset.page === name;
    b.className = 'pnav' + (on ? ' active' : '');
    if (b.setAttribute) b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  const sub = $('pagenav-sub');
  if (sub) {
    sub.replaceChildren();
    if (P.tabs.length > 1) {
      P.tabs.forEach((tb, i) => {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'subtab' + (i === ti ? ' active' : ''); b.id = 'subtab-' + name + '-' + i;
        b.textContent = tb.label;
        if (b.setAttribute) b.setAttribute('aria-pressed', i === ti ? 'true' : 'false');
        b.onclick = () => { pageTab[name] = i; setPage(name); };
        sub.append(b);
      });
    }
  }
  if ($('page-title')) $('page-title').textContent = P.title;
  if ($('page-sub')) $('page-sub').textContent = P.sub;
  const insp = document.querySelector ? document.querySelector('.inspector') : null;
  if (insp) insp.scrollTop = 0;
  if(typeof window.innerWidth==='number'&&window.innerWidth<=900&&window.scrollTo)window.scrollTo(0,0);
  if (typeof pagesLoaded !== 'undefined' && pagesLoaded) {
    if (typeof herOnTab === 'function') herOnTab(visible.has('heritage') ? 'heritage' : '');
    if (typeof fwOnTab === 'function') fwOnTab(visible.has('fieldwork'));
    if (typeof bizOnTab === 'function') bizOnTab(visible.has('business'));
    if (typeof abOnTab === 'function') abOnTab(visible.has('ab'));
    if (typeof recOnTab === 'function') recOnTab(visible.has('rec'));
    if (typeof atlasOnTab === 'function') atlasOnTab(visible.has('atlas') ? 'atlas' : '');
    if ((visible.has('overview')||visible.has('dashboard')) && typeof ovRender === 'function') ovRender();
    if (visible.has('finance') && typeof finRefresh === 'function') finRefresh();
    if (visible.has('report') && typeof repOnTab === 'function') repOnTab(true);
    if (typeof uxRefresh==='function') uxRefresh();
  }
  if (typeof simpleOnPage==='function')simpleOnPage(name,visible);
  if(typeof inspectPage19==='function')inspectPage19(was);
  window.atlasPanels?.sync();
  if (ready && map && typeof map.resize === 'function') { try { map.resize(); setTimeout(()=>map && map.resize(),80); } catch (e) { /* ignore */ } }
}

/* ====================================== THỰC ĐỊA ====================================== */
const fwState = { stops: [], start:null, picking:false, route:null, revision:0, controller:null, loading:false, status:'' };
function fwNum(x) { return Number(x || 0).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

function fwLoad() {
  try {
    const origin=localStorage.getItem('qn_fw_start_v20'); if(origin){const a=JSON.parse(origin);if(RoutingProvider.valid(a))fwState.start=a;}
    const s = localStorage.getItem('qn_fw_stops_v1');
    if (s) fwState.stops = (JSON.parse(s) || []).map(x => ({ name: x.name, kind: x.kind, lon: x.lon, lat: x.lat, ward: x.ward || '', done: !!x.done, note: x.note || '' }));
  } catch (e) { /* môi trường không có localStorage */ }
}
function fwSave() {
  try { localStorage.setItem('qn_fw_stops_v1', JSON.stringify(fwState.stops)); localStorage.setItem('qn_fw_start_v20',JSON.stringify(fwState.start)); } catch (e) { /* bỏ qua */ }
  if(typeof uxRefresh==='function' && typeof project!=='undefined')uxRefresh();
}

function fwSetup(online) {
  if (!map || !map.addSource || map.getSource('fw-src')) return;
  map.addSource('fw-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({ id: 'fw-line', type: 'line', source: 'fw-src', filter:['==','$type','LineString'], layout: { visibility: 'none', 'line-cap':'round','line-join':'round' }, paint: { 'line-color': '#174ee8', 'line-width': 5.5, 'line-opacity':0.92 } });
  map.addLayer({ id: 'fw-dots', type: 'circle', source: 'fw-src', filter:['==','$type','Point'], layout: { visibility: 'none' }, paint: { 'circle-color': '#174ee8', 'circle-radius': 12, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });
  // Draw marker labels as local images: no glyph server needed in offline WeMap mode.
  if(typeof map.addImage==='function'){
    for(const n of ['S',...Array.from({length:25},(_,i)=>String(i+1))]){
      const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');
      ctx.beginPath();ctx.arc(32,32,28,0,Math.PI*2);ctx.fillStyle=n==='S'?'#087b70':'#174ee8';ctx.fill();ctx.strokeStyle='#ffffff';ctx.lineWidth=4;ctx.stroke();
      ctx.font='bold 26px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText(n,32,33);
      if(!map.hasImage||!map.hasImage('fw-pin-'+n))map.addImage('fw-pin-'+n,ctx.getImageData(0,0,64,64),{pixelRatio:2});
    }
  }
  map.addLayer({id:'fw-label',type:'symbol',source:'fw-src',filter:['==','$type','Point'],layout:{visibility:'none','icon-image':['get','icon'],'icon-size':1,'icon-allow-overlap':true,'icon-ignore-placement':true}});
  if (typeof map.on === 'function') map.on('click', e => {
    if (activePage !== 'fieldwork' || !fwState.picking) return;
    if(fwState.picking==='start')fwSetStart(e.lngLat.lng,e.lngLat.lat);else fwAdd(e.lngLat.lng, e.lngLat.lat);
    fwTogglePick(false);
  });
  fwRefresh();
}

function fwOnTab(on) {
  if (!map || !map.getLayer || !map.getLayer('fw-dots')) return;
  map.setLayoutProperty('fw-dots', 'visibility', on ? 'visible' : 'none');
  map.setLayoutProperty('fw-line', 'visibility', on ? 'visible' : 'none');
  map.setLayoutProperty('fw-label', 'visibility', on ? 'visible' : 'none');
  if(!on && fwState.picking)fwTogglePick(false);
  if (on) { if(typeof map.moveLayer==='function')for(const id of ['fw-line','fw-dots','fw-label'])map.moveLayer(id);fwRefresh(); }
}

function fwPointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function fwWardOf(lon, lat) {
  for (const f of raw.wards.features) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const poly of polys) {
      if (fwPointInRing(lon, lat, poly[0])) return f.properties.ward_name || f.properties.name || '';
    }
  }
  return '';
}

function fwLabel(lon, lat) {
  let best = null, bd = 1e9;
  for (const src of [raw.companies, raw.pois]) {
    for (const f of src.features) {
      const d = marketDistance([lon, lat], f.geometry.coordinates);
      if (d < bd) { bd = d; best = f; }
    }
  }
  if (best && bd <= 0.05) {
    const p = best.properties || {};
    const isCo = raw.companies.features.indexOf(best) >= 0;
    return { name: isCo ? (p.company_name || 'Cơ sở chưa đặt tên') : (p.name || poiLabel(p.category) || 'POI chưa đặt tên'), kind: isCo ? 'Cơ sở mẫu' : 'POI' };
  }
  if (typeof HER !== 'undefined' && HER.points) {
    let hb = null, hd = 1e9;
    for (const p of HER.points) { const d = marketDistance([lon, lat], [p.lon, p.lat]); if (d < hd) { hd = d; hb = p; } }
    if (hb && hd <= 0.4) return { name: hb.name, kind: 'Địa danh' };
  }
  const w = fwWardOf(lon, lat);
  return { name: w ? ('Điểm khảo sát · ' + w) : 'Điểm khảo sát', kind: 'Toạ độ tự chọn' };
}

function fwPoint(lon,lat,label) {
  const lb=label?{name:label,kind:'Từ danh sách'}:fwLabel(lon,lat);
  return {name:lb.name,kind:lb.kind,lon,lat,ward:fwWardOf(lon,lat),done:false,note:''};
}
function fwInvalidate(message='Lộ trình chưa được tính.'){
  fwState.revision++; if(fwState.controller)fwState.controller.abort();
  fwState.controller=null;fwState.loading=false;fwState.route=null;fwState.status=message;
}
function fwSetStart(lon,lat,label){
  if(!RoutingProvider.valid({lon,lat}))return;
  fwState.start=fwPoint(lon,lat,label);fwInvalidate();fwSave();fwRefresh();
}
function fwAdd(lon,lat,label) {
  if(!RoutingProvider.valid({lon,lat}))return;
  if(fwState.stops.length>=25){fwState.status='Tối đa 25 điểm khảo sát.';fwRefresh();return;}
  fwState.stops.push(fwPoint(lon,lat,label));fwInvalidate();fwSave();fwRefresh();
}
function fwRemove(i){fwState.stops.splice(i,1);fwInvalidate();fwSave();fwRefresh();}
function fwClear(){fwState.stops=[];fwState.start=null;fwInvalidate();fwSave();fwRefresh();}
function fwStats(){const r=fwState.route;return {n:fwState.stops.length,km:r?r.distance/1000:null,minutes:r?r.duration/60:null};}
function fwDuration(seconds){if(seconds==null)return '—';const m=Math.round(seconds/60);return m<60?m+' phút':Math.floor(m/60)+' giờ '+m%60+' phút';}
async function fwCalculate(optimize=false){
  if(!fwState.start||!fwState.stops.length){fwState.status='Hãy chọn điểm xuất phát và ít nhất một điểm khảo sát.';fwRefresh();return;}
  const prev=fwState.route;fwInvalidate();const rev=fwState.revision,controller=new AbortController();fwState.controller=controller;fwState.loading=true;fwState.status='Đang tính tuyến đường ô tô…';fwRefresh();
  
  try{
    const r=await RoutingProvider.calculate([fwState.start,...fwState.stops],{optimize,signal:controller.signal,progress:msg=>{if(rev===fwState.revision){fwState.status=msg;$('fw-status').textContent=msg}}});
    if(rev!==fwState.revision)return;
    if(optimize&&prev&&r.distance>prev.distance+0.05){
      fwState.route=prev;fwState.status='Tuyến hiện tại ngắn hơn tuyến vừa trả về. Đã giữ nguyên thứ tự.';return;
    }
    if(optimize){const old=[fwState.start,...fwState.stops];fwState.stops=r.order.slice(1).map(i=>old[i]);}
    fwState.route=r;
    fwState.status=optimize?'Đã tối ưu theo km qua đủ '+fwState.stops.length+' điểm. Kết thúc tại '+fwState.stops[fwState.stops.length-1].name+'.'+
      (prev?' Trước '+fwNum(prev.distance/1000)+' km · Sau '+fwNum(r.distance/1000)+' km · Giảm '+fwNum(Math.max(0,prev.distance-r.distance)/1000)+' km.':'')+
      (Math.abs(r.meters-r.distance)>1?' Tuyến vẽ khác ước tính của ma trận ('+fwNum(r.meters/1000)+' km).':''):'Đã tính theo thứ tự lựa chọn.';
    fwSave();
    if(map&&ready&&activePage==='fieldwork')try{fit([marketCollection([{type:'Feature',geometry:r.geometry,properties:{}},...[fwState.start,...fwState.stops].map(s=>({type:'Feature',geometry:{type:'Point',coordinates:[s.lon,s.lat]},properties:{}}))])],15);}catch(e){}
  }catch(e){if(rev===fwState.revision){fwState.route=prev;fwState.status=e.message||'Không tính được lộ trình.';}}
  finally{if(rev===fwState.revision){fwState.loading=false;fwState.controller=null;fwRefresh();}}
}
function fwRefresh() {
  if ($('fw-pick')) {
    $('fw-pick').textContent = fwState.picking==='stop' ? 'Đang chọn… bấm lên bản đồ' : '＋ Thêm điểm: bấm lên bản đồ';
    $('fw-pick').className = 'btn ' + (fwState.picking==='stop' ? 'primary' : '');
  }
  if (map && map.getSource && map.getSource('fw-src')) {
    const point=(s,number)=>({type:'Feature',geometry:{type:'Point',coordinates:[s.lon,s.lat]},properties:{name:s.name,number,icon:'fw-pin-'+number,done:s.done?1:0}});
    const feats=fwState.stops.map((s,i)=>point(s,String(i+1)));
    if(fwState.start)feats.unshift(point(fwState.start,'S'));
    if(fwState.route)feats.unshift({type:'Feature',geometry:fwState.route.geometry,properties:{}});
    map.getSource('fw-src').setData(marketCollection(feats));
  }
  const list = $('fw-list');
  if (list) {
    list.replaceChildren();
    if (!fwState.stops.length) {
      const p = document.createElement('p'); p.className = 'note';
      p.textContent = 'Chưa có điểm nào. Bấm "Thêm điểm" rồi bấm lên bản đồ, hoặc chọn nhanh một địa danh / xã phường ở ô "Thêm nhanh".';
      list.append(p);
    }
    fwState.stops.forEach((s, i) => {
      const leg=fwState.route?.legs[i];
      const row = document.createElement('div'); row.className = 'fw-item' + (s.done ? ' done' : '');
      const num = document.createElement('span'); num.className = 'fw-num'; num.textContent = String(i + 1);
      const mid = document.createElement('div');
      const b = document.createElement('b'); b.textContent = s.name;
      const sm = document.createElement('small');
      sm.textContent = s.kind + (s.ward ? ' · ' + s.ward : '') + ' · ' + s.lat.toFixed(5) + ', ' + s.lon.toFixed(5)
        + (leg ? (' · Chặng '+(i+1)+': '+fwNum(leg.distance/1000)+' km · '+fwDuration(leg.duration)) : '');
      mid.append(b, sm);
      const tools = document.createElement('div'); tools.className = 'fw-tools';
      const done = document.createElement('input'); done.type = 'checkbox'; done.checked = !!s.done; done.title = 'Đã khảo sát';
      if (done.setAttribute) done.setAttribute('aria-label', 'Đã khảo sát điểm ' + (i + 1));
      done.onchange = () => { s.done = done.checked; fwSave(); fwRefresh(); };
      const up = document.createElement('button'); up.type = 'button'; up.textContent = '↑'; up.title = 'Đưa lên trước'; up.disabled = i === 0; up.onclick = () => fwMove(i, -1);
      const dn = document.createElement('button'); dn.type = 'button'; dn.textContent = '↓'; dn.title = 'Đưa xuống sau'; dn.disabled = i === fwState.stops.length - 1; dn.onclick = () => fwMove(i, 1);
      const x = document.createElement('button'); x.type = 'button'; x.className = 'fw-x'; x.textContent = '×'; x.title = 'Bỏ điểm này'; x.onclick = () => fwRemove(i);
      tools.append(done, up, dn, x);
      const note = document.createElement('input'); note.className = 'field fw-note'; note.placeholder = 'Ghi chú khảo sát: giá thuê, lưu lượng, pháp lý…';
      note.value = s.note || ''; note.oninput = () => { s.note = note.value; fwSave(); };
      row.append(num, mid, tools);
      const wrap = document.createElement('div'); wrap.className = 'fw-wrap'; wrap.append(row, note);
      list.append(wrap);
    });
  }
  const st = fwStats();
  if ($('fw-n')) $('fw-n').textContent = String(st.n);
  if ($('fw-km')) $('fw-km').textContent = st.km==null?'—':fwNum(st.km);
  if($('fw-time'))$('fw-time').textContent=fwDuration(fwState.route?.duration);
  if($('fw-origin'))$('fw-origin').textContent=fwState.start?fwState.start.name+' · '+fwState.start.lat.toFixed(5)+', '+fwState.start.lon.toFixed(5):'Chưa chọn điểm xuất phát';
  if($('fw-start-pick'))$('fw-start-pick').textContent=fwState.picking==='start'?'Đang chọn xuất phát…':'Chọn xuất phát trên bản đồ';
  if($('fw-status'))$('fw-status').textContent=fwState.status||'Chưa tính lộ trình.';
  if($('fw-route'))$('fw-route').disabled=fwState.loading||!fwState.start||!st.n;
  if($('fw-optimize'))$('fw-optimize').disabled=fwState.loading||!fwState.start||st.n<2;
  if($('fw-clear-route'))$('fw-clear-route').textContent=fwState.loading?'Hủy tính':'Xóa lộ trình';
  if($('fw-clear-route'))$('fw-clear-route').disabled=!fwState.route&&!fwState.loading;
  if ($('fw-seg')) $('fw-seg').textContent = String(fwState.route?fwState.route.legs.length:0);
  fwRenderChecklist();
}
function fwMove(i, dir) {
  const j = i + dir; if (j < 0 || j >= fwState.stops.length) return;
  const s = fwState.stops; const tmp = s[i]; s[i] = s[j]; s[j] = tmp; fwInvalidate(); fwSave(); fwRefresh();
}
const FW_CHECK = ['Xác minh vị trí, địa chỉ và diện tích mặt bằng', 'Ghi nhận giá thuê, tiền đặt cọc và chi phí phát sinh', 'Quan sát lưu lượng người qua lại theo thời gian; xác minh đối thủ trực tiếp và nhóm khách xuất hiện', 'Kiểm tra đường vào, chỗ đỗ xe', 'Ghi thông tin pháp lý cần kiểm chứng (checklist không phải xác nhận pháp lý)'];
function fwCheckState() {
  try { const s = localStorage.getItem('qn_fw_check_v2'); if (s) { const a = JSON.parse(s); if (Array.isArray(a)) return a; } } catch (e) { /* ignore */ }
  return [false, false, false, false, false];
}
function fwCheckSave(a) { try { localStorage.setItem('qn_fw_check_v2', JSON.stringify(a)); } catch (e) { /* ignore */ } }
function fwRenderChecklist() {
  const box = $('fw-checklist'); if (!box) return;
  const st = fwCheckState(); box.replaceChildren();
  FW_CHECK.forEach((t, i) => {
    const lab = document.createElement('label');
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!st[i];
    cb.onchange = () => { const a = fwCheckState(); a[i] = cb.checked; fwCheckSave(a); };
    const sp = document.createElement('span'); sp.textContent = t;
    lab.append(cb, sp); box.append(lab);
  });
}
function fwTogglePick(on) {
  fwState.picking = on===false?false:(on==='start'?(fwState.picking==='start'?false:'start'):(fwState.picking==='stop'?false:'stop'));
  if (map && typeof map.getCanvas === 'function') { try { map.getCanvas().style.cursor = fwState.picking ? 'crosshair' : ''; } catch (e) { /* ignore */ } }
  fwRefresh();
}

function fwCsv(){
  const lines=['STT,Ten,Loai,Phuong_xa,Kinh_do,Vi_do,Km_chang,Phut_du_kien,Km_luy_ke,Da_khao_sat,Ghi_chu,Nguon'];
  const q=v=>repCsvCell(v);
  let cum=0;
  const add=(s,i,leg)=>{if(leg)cum+=leg.distance/1000;lines.push([i,q(s.name),q(s.kind),q(s.ward),s.lon.toFixed(6),s.lat.toFixed(6),leg?(leg.distance/1000).toFixed(3):'',leg?(leg.duration/60).toFixed(1):'',leg?cum.toFixed(3):'',s.done?'x':'',q(s.note),leg?'OSRM / OpenStreetMap':''].join(','));};
  if(fwState.start)add(fwState.start,0,null);
  fwState.stops.forEach((s,i)=>add(s,i+1,fwState.route?.legs[i]));
  return '\ufeff'+lines.join('\r\n');
}

function fwDownloadCsv() {
  try {
    const blob = new Blob([fwCsv()], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'ke_hoach_khao_sat_quang_ninh.csv';
    document.body.append(a); a.click(); document.body.removeChild(a);
  } catch (e) { /* ignore */ }
}

function fwPrint() {
  const box = $('print-report');
  if (!box) return;
  const esc=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const rows=fwState.stops.map((s,i)=>{const l=fwState.route?.legs[i];return '<tr><td>'+(i+1)+'</td><td>'+esc(s.name)+'</td><td>'+esc(s.ward)+'</td><td>'+(l?fwNum(l.distance/1000):'—')+'</td><td>'+(l?fwDuration(l.duration):'—')+'</td><td>'+esc(s.note)+'</td></tr>';}).join('');
  const r=fwStats();
  box.innerHTML='<h1>Kế hoạch khảo sát — Quảng Ninh</h1><p>Xuất phát: '+esc(fwState.start?.name||'Chưa chọn')+'</p><p>'+r.n+' điểm · '+(r.km==null?'Chưa tính lộ trình':fwNum(r.km)+' km · '+fwDuration(fwState.route.duration))+'</p><table><thead><tr><th>STT</th><th>Điểm</th><th>Xã/phường</th><th>Km chặng</th><th>Thời gian dự kiến</th><th>Ghi chú</th></tr></thead><tbody>'+rows+'</tbody></table><p>Ô tô · OSRM / © OpenStreetMap contributors · Không phải giao thông thời gian thực.</p>';
  if(typeof preparePrintableTables==='function')preparePrintableTables(box);
  try { window.print(); } catch (e) { /* ignore */ }
}

function fwInit() {
  if (!$('fw-list')) return;
  fwLoad();
  $('fw-start-pick').onclick=()=>fwTogglePick('start');
  $('fw-route').onclick=()=>fwCalculate(false);
  $('fw-optimize').onclick=()=>fwCalculate(true);
  $('fw-clear-route').onclick=()=>{if(fwState.loading){fwState.controller?.abort();return}fwInvalidate('Đã xóa lộ trình.');fwRefresh();};
  $('fw-save-plan').onclick=()=>{fwSave();fwState.status='Đã lưu điểm xuất phát, thứ tự và ghi chú trên trình duyệt. Tính lại tuyến khi mở lại.';fwRefresh();};
  $('fw-search').oninput=fwSearch;
  $('fw-pick').onclick = () => fwTogglePick();
  $('fw-clear').onclick = () => fwClear();
  $('fw-csv').onclick = () => fwDownloadCsv();
  $('fw-print').onclick = () => fwPrint();
  const q = $('fw-quick');
  if (q) {
    q.onchange = () => {
      const v = q.value; if (!v) return;
      const i = v.indexOf('|');
      const kind = v.slice(0, i), rest = v.slice(i + 1);
      if (kind === 'her') {
        const p = HER.points.find(x => x.id === rest);
        if (p) fwQuickAdd(p.lon, p.lat, p.name);
      } else {
        const w = atlas ? atlas.wards.find(x => String(x.code) === rest) : null;
        const f = raw.wards.features.find(x => String(x.properties.ward_code || x.properties.code) === rest);
        if (w && typeof atlasCentroid === 'function') { const c = atlasCentroid(atlas.features[String(w.code)]); if (c) fwQuickAdd(c[0], c[1], w.name); }
        else if (f) { const c = fwCentroidOf(f.geometry); fwQuickAdd(c[0], c[1], f.properties.ward_name || w && w.name || 'Xã, phường'); }
      }
      q.value = '';
    };
    for (const g of (HER.groups || [])) {
      const og = document.createElement('optgroup'); og.label = g.name;
      for (const p of HER.points.filter(x => x.group === g.id)) {
        const o = document.createElement('option'); o.value = 'her|' + p.id; o.textContent = p.name; og.append(o);
      }
      q.append(og);
    }
    const og2 = document.createElement('optgroup'); og2.label = 'Xã, phường (tâm đơn vị)';
    for (const f of raw.wards.features) {
      const code = f.properties.ward_code || f.properties.code;
      const o = document.createElement('option'); o.value = 'ward|' + code; o.textContent = f.properties.ward_name || String(code); og2.append(o);
    }
    q.append(og2);
  }
  fwRefresh();
}

function fwQuickAdd(lon,lat,name){if($('fw-target').value==='start')fwSetStart(lon,lat,name);else fwAdd(lon,lat,name);}
function fwSearch(){
  const input=$('fw-search'),list=$('fw-results');list.replaceChildren();
  const q=input.value.trim().toLocaleLowerCase('vi');if(q.length<2)return;
  let count=0;
  for(const src of [raw.companies,raw.pois]){
    for(const f of src.features){
      const name=f.properties.company_name||f.properties.name;if(!name||!name.toLocaleLowerCase('vi').includes(q))continue;
      const b=document.createElement('button');b.type='button';b.className='btn small';b.textContent=name;
      b.onclick=()=>{const [lon,lat]=f.geometry.coordinates;fwQuickAdd(lon,lat,name);list.replaceChildren();input.value='';};list.append(b);
      if(++count>=12)return;
    }
  }
  if(!count){const p=document.createElement('p');p.textContent='Không tìm thấy địa điểm trong dữ liệu.';list.append(p);}
}
function fwCentroidOf(g) {
  let xs = 0, ys = 0, n = 0;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const poly of polys) for (const pt of poly[0]) { xs += pt[0]; ys += pt[1]; n += 1; }
  return n ? [xs / n, ys / n] : [0, 0];
}

/* ---- nối thanh điều hướng ---- */
function pagesInit() {
  for (const key in PAGES) {
    const b = $('nav-' + key);
    if (b) b.onclick = () => setTab(key);
  }
  if (typeof fwInit === 'function') fwInit();
  setPage('overview');
}
if (document.getElementById && document.getElementById('pagenav')) pagesInit();
