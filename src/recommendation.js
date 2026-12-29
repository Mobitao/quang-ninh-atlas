'use strict';
/* ===== v13 · recommendation.js — TÌM ĐỊA ĐIỂM: MCDA (Min–Max + WSM), xếp hạng, giải thích, shortlist ===== */
var recState = { sel: null, res: null, rows: null };
var recReady = false;
var recPoolCache = null;

function recPool() {
  if (recPoolCache) return recPoolCache;
  const pool = new Map();
  for (const f of raw.wards.features) {
    const p = f.properties, code = String(p.ward_code);
    const pop = p.avg_population_2025_preliminary == null ? null : Number(p.avg_population_2025_preliminary);
    const area = Number(p.areaKm2) || 0;
    const roadKm = (roadMetrics && roadMetrics.ward_road_km) ? Number(roadMetrics.ward_road_km[code]) : NaN;
    pool.set(code, { code, name: p.ward_name, pop, area, roadKm: Number.isFinite(roadKm) ? roadKm : null, cats: new Map(), groups: new Map(), feature: f });
  }
  for (const f of raw.pois.features) {
    const w = pool.get(String(f.properties.ward_code)); if (!w) continue;
    const c = f.properties.category; w.cats.set(c, (w.cats.get(c) || 0) + 1);
  }
  for (const f of raw.companies.features) {
    const w = pool.get(String(f.properties.ward_code)); if (!w) continue;
    const g = businessGroups[f.properties.industry] || 'Khác'; w.groups.set(g, (w.groups.get(g) || 0) + 1);
  }
  recPoolCache = pool;
  return pool;
}

function recCatSum(w, cats) { let n = 0; for (const c of cats || []) n += w.cats.get(c) || 0; return n; }

function recInScope(w) {
  if (project.scope === 'phuong') return /^Phường/.test(w.name || '');
  if (project.scope === 'xa') return !/^Phường/.test(w.name || '');
  return true;
}

function recRows(areaMode = "attribute") {
  const ind = projectIndustry(); const pool = recPool();
  const rows = [];
  for (const w of pool.values()) {
    if (!recInScope(w)) continue;
    const area=areaMode==="geometry"?Number(w.feature.properties.geometryAreaKm2):w.area;
    rows.push({
      key: w.code, code: w.code, name: w.name,
      values: {
        pop: w.pop,
        density: area > 0 && w.pop!==null && Number.isFinite(w.pop) ? w.pop / area : null,
        transport: w.roadKm !== null && area > 0 ? w.roadKm / area : null,
        attraction: recCatSum(w, ind.attraction_cats),
        support: recCatSum(w, ind.support_cats),
      },
    });
  }
  return rows;
}

function recCompute() {
  const rows = recRows();
  const res = scoreWsm(rows, projectWeights(), SCORE_CRITERIA);
  recState.rows = rows; recState.res = res;
  return res;
}

function recCentroidOf(code) {
  const pool = recPool(); const w = pool.get(String(code)); if (!w) return null;
  const g = w.feature.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  let xs = 0, ys = 0, n = 0, minx = 180, maxx = -180, miny = 90, maxy = -90;
  for (const poly of polys) for (const pt of poly[0]) { xs += pt[0]; ys += pt[1]; n += 1; if (pt[0] < minx) minx = pt[0]; if (pt[0] > maxx) maxx = pt[0]; if (pt[1] < miny) miny = pt[1]; if (pt[1] > maxy) maxy = pt[1]; }
  if (!n) return null;
  const c = [xs / n, ys / n];
  const inside = (x, y) => {
    for (const poly of polys) {
      if (typeof fwPointInRing === 'function' && fwPointInRing(x, y, poly[0])) {
        let hole = false;
        for (let h = 1; h < poly.length; h += 1) if (fwPointInRing(x, y, poly[h])) hole = true;
        if (!hole) return true;
      }
    }
    return false;
  };
  if (inside(c[0], c[1])) return c;
  let best = null, bd = Infinity;
  for (let i = 1; i < 28; i += 1) for (let j = 1; j < 28; j += 1) {
    const x = minx + (maxx - minx) * i / 28, y = miny + (maxy - miny) * j / 28;
    if (inside(x, y)) { const d = (x - c[0]) * (x - c[0]) + (y - c[1]) * (y - c[1]); if (d < bd) { bd = d; best = [x, y]; } }
  }
  return best || c;
}

function recSetup(online) {
  if (!map || !map.addSource || map.getSource('rec-src')) return;
  map.addSource('rec-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({
    id: 'rec-fill', type: 'fill', source: 'rec-src', layout: { visibility: 'none' },
    paint: { 'fill-color': ['step', ['get', 'score'], '#eef4f1', 20, '#cfe5df', 40, '#9ecdc4', 60, '#5fb0a3', 80, '#1f7f72'], 'fill-opacity': 0.78 },
  });
  map.addLayer({ id: 'rec-line', type: 'line', source: 'rec-src', layout: { visibility: 'none' }, paint: { 'line-color': '#0d5d55', 'line-width': 0.9, 'line-opacity': 0.5 } });
  recReady = true;
  if (typeof map.on === 'function') map.on('click', e => {
    if (typeof visiblePane !== 'function' || !visiblePane('rec')) return;
    const hits = map.queryRenderedFeatures(e.point, { layers: ['rec-fill'] });
    if (hits && hits.length) recSelect(String(hits[0].properties.code));
  });
  recRefresh();
}

function recOnTab(on) {
  if (!recReady || !map || !map.getLayer('rec-fill')) return;
  map.setLayoutProperty('rec-fill', 'visibility', on ? 'visible' : 'none');
  map.setLayoutProperty('rec-line', 'visibility', on ? 'visible' : 'none');
  if (on) recRefresh();
}

function recFillWeightsInputs() {
  if (!$('rec-w-pop')) return;
  const w = projectWeights();
  for (const c of SCORE_CRITERIA) { const el = $('rec-w-' + c); if (el) el.value = w[c]; }
  recWeightSum();
}
function recWeightSum() {
  if (!$('rec-wsum')) return;
  let s = 0; for (const c of SCORE_CRITERIA) s += Number($('rec-w-' + c).value) || 0;
  $('rec-wsum').textContent = 'Tổng trọng số: ' + fwNum(s) + '%' + (Math.abs(s - 100) > 0.001 && s > 0 ? ' (sẽ chuẩn hóa về 100%)' : '');
  $('rec-wsum').className = 'note' + (s <= 0 ? ' warn' : '');
}

function recReadWeightsFromInputs() {
  const w = {}; for (const c of SCORE_CRITERIA) w[c] = $('rec-w-' + c).value === '' ? NaN : Number($('rec-w-' + c).value);
  project.weights = w; project.customWeights = true; projectSave();
}

function recRefresh() {
  if (!$('rec-table')) return;
  const res = recCompute();
  const ind = projectIndustry();
  const labels = projectCriterionLabels();
  if ($('rec-industry')) $('rec-industry').value = project.industry;
  if ($('rec-scope')) $('rec-scope').value = project.scope;
  if ($('rec-custom')) $('rec-custom').checked = !!project.customWeights;

  const notes = $('rec-notes');
  if (notes) {
    notes.replaceChildren();
    const mk = (t, cls) => { const p = document.createElement('p'); p.className = cls || 'note'; p.textContent = t; notes.append(p); };
    if (!res.ok) { for (const e of res.errors) mk(e, 'note warn'); }
    else {
      mk('Ngành xét: ' + ind.name + ' · phạm vi: ' + projectScopeLabel() + ' · ' + res.ranked.length + ' đơn vị được xếp hạng' + (res.results.length - res.ranked.length > 0 ? (' · ' + (res.results.length - res.ranked.length) + ' đơn vị chưa đủ dữ liệu') : '') + '.');
      mk('Điểm từ 0–100 dùng để sàng lọc địa bàn, không phải xác suất kinh doanh thành công. Cột điểm/1.000 dân là '+directLabel211().toLowerCase()+', tính riêng; * địa bàn chưa có mẫu cơ sở kinh doanh.');
      mk('Mật độ dân số và giao thông dùng diện tích thuộc tính. Mở chi tiết địa bàn để kiểm tra độ nhạy khi dùng diện tích polygon bản đồ.');
      for (const n of (res.notes || [])) mk(n);
      const used = res.active.map(c => labels[c] + ' ' + Math.round(res.weights[c] * 100) + '%').join(' · ');
      const method=document.createElement('details');method.className='method-box';const sm=document.createElement('summary');sm.textContent='Cách tính điểm và trọng số';const pn=document.createElement('p');pn.className='note';pn.textContent='Min–Max: N = 100·(x−min)/(max−min); điểm tổng = Σ w·N. '+used+'. Trọng số ban đầu chưa kiểm định thực nghiệm.';method.append(sm,pn);notes.append(method);
    }
  }
  if($('rec-advanced'))$('rec-advanced').hidden=!project.customWeights;
  if(!recState.sel || !res.results.some(x=>String(x.code)===String(recState.sel)))recState.sel=res.ranked.length?res.ranked[0].code:null;
  let changed=false;for(const x of project.shortlist){const r=res.results.find(z=>String(z.code)===String(x.code));const score=r&&r.score!==null?r.score:null;if(x.score!==score){x.score=score;changed=true;}}if(changed)projectSave();
  recRenderTable(res);
  recRenderShortlist();
  recRenderDetail();

  // bản đồ
  if (recReady && map && map.getSource('rec-src')) {
    const byCode = new Map();
    for (const r of (res.ranked || [])) byCode.set(String(r.code), r);
    for (const r of (res.results || [])) if (r.score === null) byCode.set(String(r.code), r);
    const feats = [];
    for (const r of (res.results || [])) {
      const w = recPool().get(String(r.code)); if (!w) continue;
      const score = r.score === null ? null : r.score;
      feats.push({ type: 'Feature', geometry: w.feature.geometry, properties: { code: String(r.code), name: r.name, score: score === null ? -1 : score, rank: r.rank || 0 } });
    }
    map.getSource('rec-src').setData(marketCollection(feats));
  }
  if(typeof uxRefresh==='function')uxRefresh();
}

function recRenderTable(res) {
  const box = $('rec-table'); if (!box) return;
  box.replaceChildren();
  if (!res.ok || !res.ranked.length) {
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = res.ok ? 'Không có địa bàn nào trong phạm vi đang chọn.' : 'Chưa tính được xếp hạng: ' + res.errors.join(' ');
    box.append(p); return;
  }
  const head = document.createElement('div'); head.className = 'rec-row rec-head';
  for (const t of ['Hạng', 'Địa bàn (bấm xem)', 'Điểm /100', 'Điểm/1.000 dân', 'Lưu']) { const s = document.createElement('span'); s.textContent = t; head.append(s); }
  box.append(head);
  const show = document.createElement('div'); show.className = 'rec-scroll';
  for (const r of res.ranked) {
    const row = document.createElement('div'); row.className = 'rec-row' + (String(r.code) === String(recState.sel) ? ' sel' : '');
    const h = document.createElement('span'); h.className = 'rec-rank'; h.textContent = r.rank + (r.tie ? '=' : '');
    const nm = document.createElement('button');nm.type='button'; nm.className = 'rec-name'; nm.textContent = r.name;nm.onclick=()=>recSelect(r.code);
    const sc = document.createElement('span'); sc.className = 'rec-score'; sc.textContent = fwNum(r.score);
    const add = document.createElement('button'); add.type = 'button'; add.className = 'btn small rec-add';
    const inSl = project.shortlist.some(x => String(x.code) === String(r.code));
    add.textContent = inSl ? 'Đã lưu' : 'Lưu'; add.title = inSl ? 'Đã trong danh sách rút gọn' : 'Thêm vào danh sách rút gọn';
    add.onclick = (ev) => {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      if (inSl) projectShortlistRemove(r.code); else if (!projectShortlistAdd(r.code, r.name, r.score)) { if ($('rec-notes')) { const p = document.createElement('p'); p.className = 'note warn'; p.textContent = 'Địa bàn đã có trong danh sách — kiểm tra lại trước khi thêm.'; $('rec-notes').append(p); } }
      recRefresh();
    };
    
    const cp = pressure211(r.code), cpCell = document.createElement('span');cpCell.className='rec-pressure211';cpCell.textContent=pressureText211(cp);cpCell.title=directLabel211()+' trên 1.000 dân; chỉ báo mẫu';
    row.append(h, nm, sc, cpCell, add);
    show.append(row);
  }
  box.append(show);
  const miss = (res.results || []).filter(r => r.score === null);
  if (miss.length) {
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = 'Chưa đủ dữ liệu, không xếp hạng: ' + miss.map(m => m.name + ' (' + m.reason + ')').join('; ') + '.';
    box.append(p);
  }
}

function recSelect(code) {
  recState.sel = String(code);
  recRenderTable(recState.res || recCompute());
  recRenderDetail();
  if(typeof uxRefresh==='function')uxRefresh();
  const c = recCentroidOf(code);
  if (c && ready && map && typeof map.easeTo === 'function') { try { map.easeTo({ center: c, zoom: Math.max(map.getZoom(), 10.5), duration: 600 }); } catch (e) { /* ignore */ } }
}

function recRenderDetail() {
  const box = $('rec-detail'); if (!box) return;
  box.replaceChildren();
  const res = recState.res || recCompute();
  if (!recState.sel) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Bấm một dòng hoặc bấm lên bản đồ để xem giải thích điểm của xã, phường.'; box.append(p); return; }
  const item = (res.results || []).find(r => String(r.code) === String(recState.sel));
  if (!item) return;
  const labels = projectCriterionLabels(), ind = projectIndustry();
  const h = document.createElement('h4'); h.textContent = item.name + (item.score === null ? ' — chưa đủ dữ liệu' : (' · ' + fwNum(item.score) + ' điểm · hạng ' + item.rank + (item.tie ? '=' : ''))); box.append(h);
  if (item.score === null) { const p = document.createElement('p'); p.className = 'note warn'; p.textContent = item.reason || 'Chưa đủ dữ liệu cho tiêu chí cốt lõi.'; box.append(p); return; }
  box.append(simpleEl('p','note',brief18(item)+'. Cạnh tranh được trình bày riêng, không cộng vào điểm.'));
  const cp=pressure211(item.code);
  const detail211=document.createElement('div');detail211.className='market211-detail';
  detail211.append(simpleEl('h4','','Áp lực cạnh tranh trong mẫu'),makeTable(['Chỉ tiêu','Giá trị'],[
    [directLabel211(),fmt(cp.direct)],['Có thể thay thế',fineFmt211(cp.indirect)],['Cùng ngành chưa phân loại',fineFmt211(cp.unclassified)],
    ['Cùng loại/ngành trên 1.000 dân',pressureText211(cp)]
  ]),simpleEl('p','note',(cp.hasBusinessSample?'':'* Chưa có điểm cơ sở kinh doanh được chấp nhận ở địa bàn này. ')+
    'Dấu —: chưa chọn loại hình để tách cạnh tranh. Chỉ số dùng dân số sơ bộ 2025 toàn địa bàn; không phản ánh lượt khách du lịch, sức mua hay số đối thủ thực tế. Điểm 0 không chứng minh không có cạnh tranh.'));
  box.append(detail211);
  const wf=recPool().get(String(item.code)).feature.properties;
  const alternate=scoreWsm(recRows('geometry'),projectWeights(),SCORE_CRITERIA).ranked.find(x=>x.code===item.code);
  box.append(simpleEl('p','note','Độ nhạy diện tích: thuộc tính '+number2(wf.areaKm2)+' km²; polygon '+number2(wf.geometryAreaKm2)+' km². '+(alternate?'Nếu dùng diện tích polygon, hạng '+alternate.rank+' ('+fwNum(alternate.score)+' điểm) thay vì hạng '+item.rank+'.':'Không tính được phương án polygon.')+' Kết quả chính vẫn dùng diện tích thuộc tính.'));
  const base=scoreWsm(recRows(),projectIndustry().weights,SCORE_CRITERIA);
  const previous=base.results.find(x=>x.code===item.code);
  if(previous?.rank&&item.rank){
    const delta=previous.rank-item.rank;
    box.append(simpleEl('p','note','Độ nhạy trọng số: mặc định hạng '+previous.rank+' ('+fwNum(previous.score)+' điểm) → hiện tại hạng '+item.rank+' ('+fwNum(item.score)+' điểm). '+(delta===0?'Không đổi thứ hạng.':delta>0?'Tăng '+delta+' hạng.':'Giảm '+(-delta)+' hạng.')+' Cùng tập địa bàn, không phải dự báo.'));
  } 
  const t = document.createElement('table'); t.className = 'compare-table rec-detail-table';
  const thead = document.createElement('thead'), hr = document.createElement('tr');
  for (const v of ['Tiêu chí', 'Giá trị gốc', 'Điểm 0–100', 'Trọng số', 'Đóng góp']) { const th = document.createElement('th'); th.textContent = v; hr.append(th); }
  thead.append(hr); t.append(thead);
  const tb = document.createElement('tbody');
  for (const c of item.active) {
    const tr = document.createElement('tr');
    const raw = item.raw[c];
    const rawTxt = c === 'pop' ? fmt(raw) + ' người' : c === 'density' ? densityFormat(raw) + ' ng/km²' : c === 'transport' ? fwNum(raw) + ' km/km²' : fmt(raw) + ' điểm';
    for (const v of [labels[c], rawTxt, fwNum(item.norm[c]), Math.round(res.weights[c] * 100) + '%', fwNum(item.parts[c])]) { const td = document.createElement('td'); td.textContent = String(v); tr.append(td); }
    tb.append(tr);
  }
  t.append(tb);
  const ex = scoreExplain(item, labels);
  if (ex.top.length) {
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = 'Mạnh nhất: ' + ex.top.map(x => x.label + ' (' + fwNum(x.contrib) + ' điểm)').join(', ') + '. Yếu nhất: ' + (ex.weak ? ex.weak.label + ' (' + fwNum(ex.weak.contrib) + ' điểm)' : '—') + '.';
    box.append(p);
    const p2 = document.createElement('p'); p2.className = 'note';
    p2.textContent = 'Điểm thu hút tính ' + recCatSum(recPool().get(String(item.code)), ind.attraction_cats) + ' POI nhóm nguồn khách của ngành "' + ind.short + '" (' + ind.demand_note + ') — chỉ báo, không phải số khách.';
    box.append(p2);
  }
  const bars=document.createElement('div');bars.className='criterion-bars';
  for(const c of item.active){const line=document.createElement('div');line.className='criterion-line';const lab=document.createElement('span');lab.textContent=labels[c];const bar=document.createElement('div');bar.className='criterion-track';const fill=document.createElement('i');fill.style.width=Math.max(0,Math.min(100,item.norm[c]))+'%';bar.append(fill);const val=document.createElement('b');val.textContent=fwNum(item.norm[c])+'/100';line.append(lab,bar,val);bars.append(line);}box.append(bars);
  const detail=document.createElement('details');detail.className='method-box';const summary=document.createElement('summary');summary.textContent='Xem số liệu gốc, trọng số và điểm đóng góp';detail.append(summary,t);box.append(detail);
}

function recRenderShortlist() {
  const box = $('rec-shortlist'); if (!box) return;
  box.replaceChildren();
  if ($('rec-go')) {$('rec-go').disabled=project.shortlist.length<2;$('rec-go').textContent=project.shortlist.length<2?'Lưu ít nhất 2 địa bàn để so sánh':'So sánh '+project.shortlist.length+' địa bàn →';}
  if (!project.shortlist.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Chưa chọn địa bàn nào. Bấm "Lưu" ở bảng xếp hạng để thêm ít nhất 2 nơi cần so sánh sâu.'; box.append(p); return; }
  project.shortlist.forEach((s, i) => {
    const row = document.createElement('div'); row.className = 'rec-sl';
    const b = document.createElement('b'); b.textContent = String(i+1) + '. ' + (s.name || s.code);
    const sc = document.createElement('span'); sc.textContent = s.score === null ? '' : (' · ' + fwNum(s.score) + ' điểm');
    const x = document.createElement('button'); x.type = 'button'; x.className = 'fw-x'; x.textContent = '×'; x.title = 'Bỏ khỏi danh sách';
    x.onclick = () => { projectShortlistRemove(s.code); recRefresh(); };
    row.append(b, sc, x); box.append(row);
  });
  const go = $('rec-go');
  if (go) {
    go.disabled = project.shortlist.length < 2;
    go.textContent = project.shortlist.length < 2 ? 'Thêm 1 địa bàn nữa để so sánh' : 'So sánh ' + project.shortlist.length + ' địa bàn →';
  }
}

function recToCompare() {
  const sl = project.shortlist; if (sl.length < 2) return;
  $('market-area-a').value = sl[0].code; $('market-area-b').value = sl[1].code;
  if (typeof setTab === 'function') setTab('place');
  if(window.multiApply19)window.multiApply19(sl.map(s=>s.code));else marketCompare();
  if (typeof showPair === 'function') showPair();
  if (document.querySelector && typeof updateHeading === 'function') updateHeading();
}

function recInit() {
  if (!$('rec-table')) return;
  projectLoad();
  const sel = $('rec-industry');
  if (sel) {
    sel.replaceChildren();
    for (const key of Object.keys(PROFILES.industries)) { const o = document.createElement('option'); o.value = key; o.textContent = PROFILES.industries[key].name; sel.append(o); }
    sel.value = project.industry;
    sel.onchange = () => { if(typeof uxReady!=='undefined'&&uxReady){uxIndustryChange(sel.value);return;}project.industry=sel.value;project.customWeights=false;project.weights={};projectSave();recFillWeightsInputs();recRefresh(); };
  }
  if ($('rec-scope')) { $('rec-scope').value = project.scope; $('rec-scope').onchange = () => { project.scope = $('rec-scope').value; projectSave(); recRefresh(); }; }
  if ($('rec-custom')) { $('rec-custom').checked = !!project.customWeights; $('rec-custom').onchange = () => { project.customWeights = $('rec-custom').checked; projectSave(); recFillWeightsInputs(); recRefresh(); }; }
  for (const c of SCORE_CRITERIA) {
    const el = $('rec-w-' + c);
    if (el) el.oninput = () => { recWeightSum(); recReadWeightsFromInputs(); recRefresh(); };
  }
  if ($('rec-wreset')) $('rec-wreset').onclick = () => { project.customWeights = false; project.weights = {}; projectSave(); recFillWeightsInputs(); recRefresh(); };
  if ($('rec-go')) $('rec-go').onclick = () => recToCompare();
  recFillWeightsInputs();
  recRefresh();
}

/* Điểm "nóng" của đơn vị: trung vị toạ độ POI + cơ sở mẫu trong đơn vị (đại diện khu dân cư/cơ sở, tốt hơn trọng tâm hình học). */
function recHotspot(code) {
  const xs = [], ys = [];
  for (const f of raw.pois.features) if (String(f.properties.ward_code) === String(code)) { xs.push(f.geometry.coordinates[0]); ys.push(f.geometry.coordinates[1]); }
  for (const f of raw.companies.features) if (String(f.properties.ward_code) === String(code)) { xs.push(f.geometry.coordinates[0]); ys.push(f.geometry.coordinates[1]); }
  if (!xs.length) return recCentroidOf(code);
  const sx = xs.slice().sort((a, b) => a - b), sy = ys.slice().sort((a, b) => a - b);
  return [sx[Math.floor(sx.length / 2)], sy[Math.floor(sy.length / 2)]];
}
