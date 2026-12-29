'use strict';
/* v9 — lớp trải nghiệm bản đồ kiểu ECOM/Huế: tìm kiếm toàn cục, HUD, điều khiển chế độ xem,
   thẻ hồ sơ xã ngay trên bản đồ, chip lọc nhóm POI, phím tắt, chia sẻ liên kết, ẩn/hiện panel. */
const v9 = { ready: false, searchTimer: null, hashTimer: null, index: null };

/* ---------------- tìm kiếm toàn cục ---------------- */
function v9BuildIndex() {
  const idx = [];
  for (const f of wardData.features) {
    const p = f.properties;
    idx.push({ kind: 'ward', id: String(p.ward_code), title: p.ward_name, sub: 'Đơn vị cấp xã · ' + fmt(p.areaKm2) + ' km²', key: marketNormalize(p.ward_name.replace(/^(Phường|Xã|Đặc khu)\s+/, '')+' '+p.ward_name), feature: f });
  }
  if (typeof HER !== 'undefined' && HER.points) {
    for (const p of HER.points) idx.push({ kind: 'heritage', id: p.id, title: p.name, sub: 'Địa danh · ' + herGroup(p.group).name + (p.ward ? ' · ' + p.ward : ''), key: marketNormalize(p.name + ' ' + p.kind), feature: null });
  }
  for (const f of raw.companies.features) {
    const p = f.properties;
    idx.push({ kind: 'company', id: p.site_id, title: p.company_name, sub: poiLabel(p.industry)+' · '+p.ward_name+' · Cơ sở mẫu', key: marketNormalize(p.company_name+' '+p.ward_name+' '+poiLabel(p.industry)+' '+(businessGroups[p.industry]||'')), feature: f });
  }
  for (const f of raw.pois.features) {
    const p = f.properties;
    if (!p.name) continue;
    idx.push({ kind: 'poi', id: String(p.osm_id), title: p.name, sub: 'POI · ' + poiLabel(p.category) + ' · ' + p.ward_name, key: marketNormalize(p.name+' '+p.ward_name+' '+poiLabel(p.category)+' '+(poiGroups[p.category]||'')), feature: f });
  }
  if(typeof simpleRoadIndex==='function')idx.push(...simpleRoadIndex());
  return idx;
}
function v9Search(query) {
  if (!v9.index) v9.index = v9BuildIndex();
  const q = marketNormalize(query);
  if (q.length < 2) return [];
  const out = [];
  for (const it of v9.index) {
    const at = it.key.indexOf(q);
    if (at === -1 && !q.split(/\s+/).every(s=>it.key.includes(s))) continue;
    let score = at === 0 ? 0 : at===-1?2:1;
    if (it.kind === 'ward') score -= 0.4;
    out.push({ it, score: score + it.key.length / 2000 });
  }
  out.sort((a, b) => a.score - b.score || a.it.title.localeCompare(b.it.title, 'vi'));
  return out.slice(0, 9).map(o => o.it);
}
function v9RenderResults(list, q) {
  const box = $('v9-search-results');
  box.replaceChildren();
  if (!list.length) {
    const p = document.createElement('div'); p.className = 'v9-sr-empty'; p.textContent = 'Không tìm thấy địa điểm trong bộ dữ liệu khớp “' + q + '”.';
    box.append(p); box.hidden = false; return;
  }
  for (const it of list) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'v9-sr-item';
    const badge = document.createElement('span'); badge.className = 'v9-sr-badge ' + it.kind; badge.textContent = it.kind === 'ward' ? 'HC' : it.kind === 'company' ? 'CH' : it.kind === 'heritage' ? 'ĐĐ' : it.kind==='road'?'ĐG':'POI';
    const wrap = document.createElement('span'); wrap.className = 'v9-sr-text';
    const t = document.createElement('b'); t.textContent = it.title;
    const s = document.createElement('small'); s.textContent = it.sub;
    wrap.append(t, s); b.append(badge, wrap);
    b.onclick = () => { v9GoTo(it); box.hidden = true; $('v9-search').value = it.title; };
    box.append(b);
  }
  box.hidden = false;
}
function v9GoTo(it) {
 if(typeof inspectMode19==='function'&&inspectMode19()&&inspectSearch19(it))return;
  if(typeof simpleSearchSelect==='function' && simpleSearchSelect(it))return;
  if (it.kind === 'heritage') { setTab('heritage'); herSelect(it.id); return; }
  if (it.kind === 'ward') {
    v9ShowWardCard(it.id);
    if (ready && map) fit([{ features: [it.feature] }], 13);
    return;
  }
  const key18=({company:'companies',poi:'pois'})[it.kind]||it.kind;const cb = checkboxes.find(c => c.dataset.layer === key18);
  if (cb && !cb.checked) { cb.checked = true; syncVisibility(); }
  if (ready && map) fit([{ features: [it.feature] }], 15);
  showDetails(key18, it.feature.properties, true);
}

/* ---------------- HUD ---------------- */
function v9FillHud() {
  const pop = raw.wards.features.reduce((s, f) => s + f.properties.avg_population_2025_preliminary, 0);
  $('v9-hud-wards').textContent = fmt(raw.wards.features.length);
  $('v9-hud-pop').textContent = fmt(pop);
  $('v9-hud-pois').textContent = fmt(raw.pois.features.length);
  $('v9-hud-companies').textContent = fmt(raw.companies.features.length);
}

/* ---------------- thẻ hồ sơ xã trên bản đồ ---------------- */
function v9Ward(code) {
  if (typeof atlasByCode !== 'undefined') { const w = atlasByCode.get(code); if (w) return w; }
  const f = wardMap.get(code); if (!f) return null;
  const p = f.properties;
  return { code, name: p.ward_name, kind: p.ward_name.startsWith('Đặc khu') ? 'Đặc khu' : p.ward_name.split(' ')[0], population: p.avg_population_2025_preliminary, areaKm2: p.areaKm2, density: p.avg_population_2025_preliminary / p.areaKm2, pois: 0, companies: 0, sector: null, sectorShare: null, coverage: null, gaps: [] };
}
function v9ShowWardCard(code) {
  const w = v9Ward(code); if (!w) return;
  const card = $('v9-card'); card.replaceChildren();
  const close = document.createElement('button'); close.type = 'button'; close.className = 'v9-card-x'; close.textContent = '×'; close.title = 'Đóng'; close.onclick = () => { card.hidden = true; };
  const head = document.createElement('div'); head.className = 'v9-card-head';
  const h = document.createElement('h3'); h.textContent = w.name;
  const k = document.createElement('span'); k.className = 'v9-card-kind'; k.textContent = w.kind;
  head.append(h, k);
  const grid = document.createElement('div'); grid.className = 'v9-card-grid';
  const cell = (label, value) => { const d = document.createElement('div'); d.className = 'v9-cell'; const a = document.createElement('span'); a.textContent = label; const b = document.createElement('b'); b.textContent = value; d.append(a, b); return d; };
  grid.append(cell('Dân số 2025', fmt(w.population)), cell('Mật độ', densityFormat(w.density) + ' /km²'), cell('POI', fmt(w.pois)), cell('Cơ sở mẫu', fmt(w.companies)));
  const meta = document.createElement('p'); meta.className = 'v9-card-meta';
  meta.textContent = number2(w.areaKm2) + ' km²' + (w.sector ? ' · Nhóm trội: ' + w.sector + ' (' + Math.round(w.sectorShare) + '%)' : '') + (w.coverage !== null && w.coverage !== undefined ? ' · Độ phủ ' + Math.round(w.coverage) + '%' : '');
  const acts = document.createElement('div'); acts.className = 'v9-card-actions';
  const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'btn small primary'; b1.textContent = 'Lọc xã này';
  b1.onclick = () => { $('ward-select').value = code; $('ward-select').dispatchEvent(new Event('change')); card.hidden = true; };
  const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'btn small'; b2.textContent = 'Xem hồ sơ';
  b2.onclick = () => { const f = wardMap.get(code); if (f) showDetails('wards', f.properties, true); };
  acts.append(b1, b2);
  card.append(close, head, grid, meta, acts);
  card.hidden = false;
}

/* ---------------- click bản đồ: điểm → chi tiết, vùng → thẻ hồ sơ ---------------- */
function v9Pick(event) {
  if(clusterClick18(event))return;
   if(typeof inspectMode19==='function'&&inspectMode19()){inspectPick19(event);return;}
  if(typeof simpleMapClick==='function' && simpleMapClick(event))return;
  if (typeof marketPicking !== 'undefined' && marketPicking) return pick(event);
  if(typeof visiblePane==='function'&&visiblePane('atlas')){const hits=map.queryRenderedFeatures(event.point,{layers:['atlas-fill','qn-ward-hit'].filter(x=>map.getLayer(x))});if(hits.length)v9ShowWardCard(String(hits[0].properties.ward_code));else $('v9-card').hidden=true;return;}
   if (typeof activePage !== 'undefined' && (activePage !== 'map' || (typeof visiblePane === 'function' && !visiblePane('dashboard')))) return;
  const pointLayers = ['qn-companies', 'qn-pois', 'qn-companies-icons', 'qn-pois-icons'].filter(id => map.getLayer(id));
  const pointHits = pointLayers.length ? map.queryRenderedFeatures(event.point, { layers: pointLayers }) : [];
  if (pointHits.length) return pick(event);
  const wardLayers = ['qn-ward-hit', 'qn-density', 'atlas-fill'].filter(id => map.getLayer(id));
  const wardHits = wardLayers.length ? map.queryRenderedFeatures(event.point, { layers: wardLayers }) : [];
  if (wardHits.length) { v9ShowWardCard(String(wardHits[0].properties.ward_code)); return; }
  pick(event);
}

/* ---------------- chế độ xem ---------------- */
function v9Set3D(on) {
  $('v9-3d').classList.toggle('active', !!on);
  $('v9-2d').classList.toggle('active', !on);
  if (!ready || !map || typeof map.easeTo !== 'function') return;
  map.easeTo({ pitch: on ? 55 : 0, bearing: on ? -15 : 0, duration: 700 });
}

/* ---------------- chip nhóm POI ---------------- */
function v9BuildPoiChips() {
  const box = $('v9-poi-chips'); if (!box) return;
  box.replaceChildren();
  const groups = [...new Set(Object.values(poiGroups))].sort((a, b) => a.localeCompare(b, 'vi'));
  for (const g of groups) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'v9-chip-btn'; b.dataset.group = g;
    const c = document.createElement('i'); c.style.background = (typeof atlasGroupColor !== 'undefined' && atlasGroupColor[g]) || '#8a949a';
    const s = document.createElement('span'); s.textContent = g.replace(' và ', ' & ');
    b.append(c, s);
    b.onclick = () => {
      const sel = $('poi-group');
      sel.value = sel.value === g ? '' : g;
      sel.dispatchEvent(new Event('change'));
      v9SyncPoiChips();
    };
    box.append(b);
  }
  v9SyncPoiChips();
}
function v9SyncPoiChips() {
  const box = $('v9-poi-chips'); if (!box) return;
  const cur = $('poi-group') ? $('poi-group').value : '';
  for (const b of box.children) b.classList.toggle('on', b.dataset.group === cur);
}

/* ---------------- chia sẻ liên kết ---------------- */
function v9Hash() {
  const c = map.getCenter(), z = map.getZoom();
  const parts = ['z=' + z.toFixed(2), 'x=' + c.lng.toFixed(5), 'y=' + c.lat.toFixed(5)];
  if (applied && applied.wardCode) parts.push('w=' + applied.wardCode);
  if (typeof atlasState !== 'undefined' && atlasState && atlasState.metric) parts.push('a=' + atlasState.metric);
  if (typeof activeTab !== 'undefined' && activeTab) parts.push('t=' + activeTab, 'sub=' + (pageTab[activeTab] || 0));
  return '#v9&' + parts.join('&');
}
function v9QueueHash() { clearTimeout(v9.hashTimer); v9.hashTimer = setTimeout(() => { try { history.replaceState(null, '', v9Hash()); } catch (_) {} }, 400); }
function v9CopyLink() {
  if (typeof location === 'undefined') return;
  const url = location.href.split('#')[0] + v9Hash();
  const flash = ok => {
    const b = $('v9-share');
    const old = b.dataset.label || '🔗';
    b.textContent = ok ? '✓' : '🔗';
    b.title = ok ? 'Đã sao chép liên kết' : 'Hãy sao chép liên kết từ thanh địa chỉ';
    setTimeout(() => { b.textContent = old; }, 1600);
  };
  const legacy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      ta.remove();
      if (ok) { flash(true); return; }
    } catch (_) {}
    if (typeof prompt === 'function') { try { prompt('Sao chép liên kết chia sẻ:', url); flash(false); return; } catch (_) {} }
    flash(false);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => flash(true), legacy);
  else legacy();
}
function v9ApplyHash() {
  if (typeof location === 'undefined' || !location.hash.startsWith('#v9&')) return;
  const p = Object.fromEntries(new URLSearchParams(location.hash.slice(4)));
  if (atlasMetrics.some(m => m.key === p.a)) {
    atlasState.metric = p.a;
    $('atlas-metric').value = p.a;
    atlasRefresh();
  }
  if (p.w && wardMap.has(p.w)) {
    $('ward-select').value = p.w;
    $('ward-select').dispatchEvent(new Event('change'));
  }
  const pages = ['overview','rec','market','place','finance','report','map','dashboard','location','customers','compare','list','details','atlas','heritage','fieldwork'];
  if (pages.includes(p.t)) {
    setTab(p.t);
    const sub = Number(p.sub);
    if (PAGES[p.t] && Number.isInteger(sub) && sub >= 0 && sub < PAGES[p.t].tabs.length) setPage(p.t,{tab:sub});
  }
  const x = Number(p.x), y = Number(p.y), z = Number(p.z);
  if (p.x && p.y && p.z && Math.abs(x)<=180 && Math.abs(y)<=85 && z>=0 && z<=24 && map?.jumpTo) {
    map.jumpTo({center:[x,y],zoom:z});
  }
}

/* ---------------- setup sau khi map sẵn sàng ---------------- */
function v9Setup(online) {
  if (!map || v9.mapRef === map) return;
  v9.mapRef = map;
  v9.ready = true;
  v9FillHud();
  try { map.off('click', pick); } catch (_) {}
  map.on('click', v9Pick);
  if (typeof map.on === 'function') map.on('moveend', v9QueueHash);
  v9ApplyHash();if(document.querySelector)mapInit18(online);
}

/* ---------------- khởi tạo ---------------- */
function v9Init() {
  if (!$('v9-search')) return;
  v9FillHud();
  v9BuildPoiChips();
  // tìm kiếm
  const input = $('v9-search'), box = $('v9-search-results');
  input.addEventListener('input', () => {
    clearTimeout(v9.searchTimer);
    v9.searchTimer = setTimeout(() => { const q = input.value.trim(); if (q.length < 2) { box.hidden = true; return; } v9RenderResults(v9Search(q), q); }, 110);
  });
  input.addEventListener('focus', () => { if (input.value.trim().length >= 2) v9RenderResults(v9Search(input.value.trim()), input.value.trim()); });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const first = v9Search(input.value.trim())[0]; if (first) { v9GoTo(first); box.hidden = true; input.blur(); } }
    else if (e.key === 'Escape') { box.hidden = true; input.blur(); }
  });
  document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.search-wrap')) box.hidden = true; });
  // điều khiển chế độ xem
  $('v9-2d').onclick = () => v9Set3D(false);
  $('v9-3d').onclick = () => v9Set3D(true);
  $('v9-zoom-in').onclick = () => { if (ready && map) map.zoomIn(); };
  $('v9-zoom-out').onclick = () => { if (ready && map) map.zoomOut(); };
  $('v9-home').onclick = () => { if (ready && map) fit([raw.city], 10); };
  $('v9-share').onclick = v9CopyLink;
  // ẩn/hiện panel
  $('v9-toggle-left').onclick = () => { $('workspace').classList.toggle('v9-hide-left'); $('v9-toggle-left').classList.toggle('on'); if (ready && map && map.resize) setTimeout(() => map.resize(), 60); };
  $('v9-toggle-right').onclick = () => { $('workspace').classList.toggle('v9-hide-right'); $('v9-toggle-right').classList.toggle('on'); if (ready && map && map.resize) setTimeout(() => map.resize(), 60); };
  // gợi ý nhanh
  let seen = false; try { seen = localStorage.getItem('v9_hint') === '1'; } catch (_) {}
  if (!seen) $('v9-hint').hidden = false;
  $('v9-hint-close').onclick = () => { $('v9-hint').hidden = true; try { localStorage.setItem('v9_hint', '1'); } catch (_) {} };
  // phím tắt
  document.addEventListener('keydown', e => {
    const tag = ((e.target && e.target.tagName) || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.key === '/') { e.preventDefault(); $('v9-search').focus(); }
    else if (e.key === '+' || e.key === '=') { if (ready && map) map.zoomIn(); }
    else if (e.key === '-' || e.key === '_') { if (ready && map) map.zoomOut(); }
    else if (e.key === '0') { if (ready && map) fit([raw.city], 10); }
    else if (e.key === '2') v9Set3D(false);
    else if (e.key === '3') v9Set3D(true);
  });
}
if (document.getElementById('v9-search')) v9Init();
