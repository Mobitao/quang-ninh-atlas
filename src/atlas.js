'use strict';
/* Atlas địa bàn — 9 chỉ tiêu tô màu theo phân vị, xếp hạng, điều kiện loại trừ,
   bảng đơn vị, độ phủ/lỗ hổng dịch vụ, danh sách rút gọn 2–3 nơi, so sánh nhóm địa bàn.
   Dữ liệu: script#atlas (GIS/atlas_metrics.json) — tính từ bộ GIS Quảng Ninh v7. */
const ATLAS = JSON.parse(document.getElementById('atlas').textContent);
const atlasGroups = ATLAS.groups;
const atlasGroupColor = {
  'Ăn uống': '#b4451f', 'Mua sắm và dịch vụ': '#8a6d00', 'Giáo dục': '#21618c', 'Y tế và chăm sóc': '#b02b4b',
  'Du lịch và lưu trú': '#1f7a6b', 'Thể thao và giải trí': '#6a4c93', 'Giao thông và nhiên liệu': '#4b5563',
  'Cơ quan và văn phòng': '#2f5d8a', 'Tài chính': '#7c3f00', 'Công nghiệp': '#5b6b1f', 'Tiện ích và cộng đồng': '#6b7280'
};
const atlasRamp = ['#edf0e3', '#bed6c4', '#8db6aa', '#548e88', '#245c64'];
const atlasExcludedColor = '#b8b1a2';
const atlasMissingColor = '#d9d5cc';
const atlasBins = 5;
const atlasKindOrder = ['Phường', 'Xã', 'Đặc khu'];
const atlasKindColor = { 'Phường': '#245c64', 'Xã': '#548e88', 'Đặc khu': '#8a6d00' };

const atlasMetrics = [
  { key: 'density', label: 'Mật độ dân số', unit: 'người/km²', period: 'Niên giám thống kê Quảng Ninh 2025 (sơ bộ) · diện tích thuộc tính', decimals: 0, help: 'Dân số sơ bộ 2025 chia diện tích đơn vị.' },
  { key: 'population', label: 'Dân số sơ bộ 2025', unit: 'người', period: 'Niên giám thống kê Quảng Ninh 2025 (sơ bộ)', decimals: 0 },
  { key: 'companies', label: 'Cơ sở kinh doanh (mẫu)', unit: 'điểm', period: 'Mẫu phân tích · OSM + nguồn đối chiếu + Overture 2026-12-16.0', decimals: 0, help: 'Mẫu có chủ đích, gồm chi nhánh; không phải số pháp nhân.' },
  { key: 'poiDensity', label: 'POI trên km²', unit: 'điểm/km²', period: 'POI OSM · diện tích thuộc tính 2025', decimals: 1 },
  { key: 'sector', label: 'Nhóm dịch vụ trội', unit: '% số POI', period: 'POI OSM', decimals: 0, categorical: true, help: 'Tô màu theo nhóm POI chiếm nhiều điểm nhất trong đơn vị.' },
  { key: 'streetDensity', label: 'Mật độ đường phố (không gồm ngõ)', unit: 'km/km²', period: 'Đường OSM · diện tích thuộc tính 2025', decimals: 2, help: 'Gồm motorway, trunk, primary, secondary, tertiary, unclassified và các nhánh _link.' },
  { key: 'alleyDensity', label: 'Mật độ ngõ, đường nhánh', unit: 'km/km²', period: 'Đường OSM · diện tích thuộc tính 2025', decimals: 2, help: 'Gồm residential, service, living_street, track, path, footway, steps, pedestrian, cycleway. Tách theo lớp OSM vì chỉ 133/43.351 đoạn có tên khớp "kiệt/ngõ/ngách/hẻm".' },
  { key: 'coverage', label: 'Độ phủ nhóm POI', unit: '% nhóm có điểm', period: 'POI OSM · ' + atlasGroups.length + ' nhóm', decimals: 0 },
  { key: 'gaps', label: 'Nhóm dịch vụ còn thiếu', unit: 'nhóm', period: 'POI OSM · ' + atlasGroups.length + ' nhóm', decimals: 0, inverse: true, help: 'Càng nhiều càng nhiều lỗ hổng dịch vụ trong ảnh chụp OSM.' }
];
const atlasMetric = key => atlasMetrics.find(m => m.key === key) || atlasMetrics[0];

const atlasBase = ATLAS.wards.map(w => ({
  ...w,
  density: w.areaKm2 > 0 ? w.population / w.areaKm2 : null,
  poiDensity: w.areaKm2 > 0 ? w.pois / w.areaKm2 : null,
  streetDensity: w.areaKm2 > 0 ? w.streetKm / w.areaKm2 : null,
  alleyDensity: w.areaKm2 > 0 ? w.alleyKm / w.areaKm2 : null
}));
const atlasByCode = new Map(atlasBase.map(w => [w.code, w]));

const atlasState = {
  metric: 'density',
  fillEnabled: true,
  thresholds: { population: '', density: '', poiDensity: '', coverage: '' },
  excludeMissing: false,
  expanded: false,
  threeD: false,
  scope: [],
  shortlist: []
};
try {
  const saved = JSON.parse(localStorage.getItem('qn_atlas_v1') || '{}');
  if (Array.isArray(saved.shortlist)) atlasState.shortlist = saved.shortlist.filter(e => atlasByCode.has(e.code));
  if (Array.isArray(saved.scope)) atlasState.scope = saved.scope.filter(c => atlasByCode.has(c)).slice(0, 3);
} catch (_) {}
function atlasSave() {
  try { localStorage.setItem('qn_atlas_v1', JSON.stringify({ shortlist: atlasState.shortlist, scope: atlasState.scope })); } catch (_) {}
}

/* ---------------- giá trị, trạng thái, loại trừ ---------------- */
function atlasValue(w, key) {
  switch (key) {
    case 'population': return w.population;
    case 'density': return w.density;
    case 'companies': return w.companies;
    case 'poiDensity': return w.poiDensity;
    case 'sector': return w.sectorShare;
    case 'streetDensity': return w.streetDensity;
    case 'alleyDensity': return w.alleyDensity;
    case 'coverage': return w.coverage;
    case 'gaps': return w.gaps ? w.gaps.length : null;
  }
  return null;
}
function atlasCellStatus(w, key) {
  if (key === 'sector') return w.pois === 0 || !w.sector ? 'not-recorded-in-sample' : 'recorded';
  const v = atlasValue(w, key);
  if (v === null || !Number.isFinite(v)) return 'not-recorded-in-sample';
  if (key === 'alleyDensity' && !(w.alleyKm > 0)) return 'not-recorded-in-sample';
  return 'recorded';
}
function atlasThresholdList() {
  const t = atlasState.thresholds, list = [];
  const add = (id, key, label, unit) => {
    const raw = String(t[id] ?? '').trim();
    if (raw === '') return;
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return;
    list.push({ id, key, label, unit, limit: num });
  };
  add('population', 'population', 'Dân số dưới', 'người');
  add('density', 'density', 'Mật độ dưới', 'người/km²');
  add('poiDensity', 'poiDensity', 'POI/km² dưới', 'điểm/km²');
  add('coverage', 'coverage', 'Độ phủ dưới', '%');
  return list;
}
function atlasExclusion(w, key, rules) {
  const reasons = [];
  for (const r of rules) {
    const v = atlasValue(w, r.key);
    if (v === null || !Number.isFinite(v)) { if (atlasState.excludeMissing) reasons.push({ id: 'missing', label: 'Chưa có số liệu cho ' + atlasMetric(r.key).label, key: r.key, limit: r.limit, value: null }); continue; }
    if (v < r.limit) reasons.push({ id: r.id, label: r.label + ' ' + fmt(r.limit) + ' ' + r.unit, key: r.key, limit: r.limit, value: v });
  }
  if (atlasState.excludeMissing && atlasCellStatus(w, key) === 'not-recorded-in-sample' && !reasons.some(x => x.id === 'missing')) {
    reasons.push({ id: 'missing', label: 'Chưa có số liệu cho ' + atlasMetric(key).label, key, limit: null, value: null });
  }
  return reasons;
}

/* ---------------- phân lớp theo phân vị (rank-held) ---------------- */
function atlasClassify(rows, key, rules) {
  const metric = atlasMetric(key);
  const fill = new Map(), excluded = new Map(), measured = [];
  for (const w of rows) {
    const reasons = atlasExclusion(w, key, rules);
    if (reasons.length) { excluded.set(w.code, reasons); fill.set(w.code, atlasExcludedColor); continue; }
    const status = atlasCellStatus(w, key);
    const v = atlasValue(w, key);
    if (status === 'recorded' && v !== null && Number.isFinite(v)) measured.push({ code: w.code, value: v });
    else fill.set(w.code, atlasMissingColor);
  }
  if (metric.categorical) {
    const counts = new Map();
    for (const m of measured) {
      const w = atlasByCode.get(m.code);
      fill.set(w.code, atlasGroupColor[w.sector] || atlasMissingColor);
      counts.set(w.sector, (counts.get(w.sector) || 0) + 1);
    }
    const sectors = atlasGroups.map(g => ({ name: g.name, color: atlasGroupColor[g.name] || atlasMissingColor, count: counts.get(g.name) || 0 })).filter(s => s.count > 0).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));
    return { metric, fill, excluded, buckets: [], sectors, measured: measured.length };
  }
  const buckets = [];
  for (let i = 0; i < atlasBins; i++) buckets.push({ index: i, color: atlasRamp[i], from: null, to: null, count: 0 });
  const sorted = measured.map(m => m.value).sort((a, b) => a - b);
  for (const m of measured) {
    let lower = 0;
    for (const o of sorted) if (o < m.value) lower += 1;
    const index = Math.min(atlasBins - 1, Math.floor(lower * atlasBins / sorted.length));
    const b = buckets[index];
    b.count += 1;
    b.from = b.from === null ? m.value : Math.min(b.from, m.value);
    b.to = b.to === null ? m.value : Math.max(b.to, m.value);
    fill.set(m.code, b.color);
  }
  return { metric, fill, excluded, buckets, sectors: [], measured: measured.length };
}

/* ---------------- xếp hạng ---------------- */
function atlasRanked(rows, key, rules) {
  const list = [];
  for (const w of rows) {
    if (atlasExclusion(w, key, rules).length) continue;
    const v = atlasValue(w, key);
    if (atlasCellStatus(w, key) !== 'recorded' || v === null || !Number.isFinite(v)) continue;
    list.push({ w, value: v });
  }
  list.sort((a, b) => b.value - a.value || a.w.name.localeCompare(b.w.name, 'vi'));
  let rank = 0, prev = null;
  for (let i = 0; i < list.length; i++) {
    if (prev === null || list[i].value !== prev) { rank = i + 1; prev = list[i].value; }
    list[i].rank = rank;
  }
  return list;
}
const atlasDec = (v, d) => v === null || !Number.isFinite(v) ? '—' : v.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const atlasValueText = (w, key) => {
  const m = atlasMetric(key), v = atlasValue(w, key);
  if (atlasCellStatus(w, key) !== 'recorded') return 'Chưa có';
  if (key === 'sector') return w.sector + ' · ' + atlasDec(w.sectorShare, 0) + '%';
  return atlasDec(v, m.decimals) + ' ' + m.unit;
};

/* ---------------- bản đồ ---------------- */
var atlasLayerReady = false;
function atlasSetupLayers(online) {
  if (!map) return;
  if (map.getSource && map.getSource('atlas-src')) { atlasLayerReady = true; atlasScopeLayerReady = true; atlasRefresh(); return; }
  map.addSource('atlas-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({ id: 'atlas-fill', type: 'fill', source: 'atlas-src', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'atlas_color'], 'fill-opacity': online ? 0.55 : 0.9 } });
  map.addLayer({ id: 'atlas-3d', type: 'fill-extrusion', source: 'atlas-src', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['get', 'atlas_color'], 'fill-extrusion-height': ['get', 'atlas_height'], 'fill-extrusion-opacity': 0.82 } });
  map.addSource('atlas-scope-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({ id: 'atlas-scope-line', type: 'line', source: 'atlas-scope-src', layout: { visibility: 'visible' }, paint: { 'line-color': '#0066ac', 'line-width': 3.2 } });
  atlasScopeLayerReady = true;
  atlasLayerReady = true;
  atlasRefresh();
}
function atlasActive() { return typeof visiblePane === 'function' ? visiblePane('atlas') : activeTab === 'atlas'; }
function atlasApplyVisibility() {
  if (!atlasLayerReady || !ready || !map || !map.getLayer('atlas-fill')) return;
  const on = atlasActive() && atlasState.fillEnabled, show3d = on && atlasState.threeD;
  map.setLayoutProperty('atlas-fill', 'visibility', on ? 'visible' : 'none');
  map.setLayoutProperty('atlas-3d', 'visibility', show3d ? 'visible' : 'none');
  if (map.getLayer('qn-density')) map.setLayoutProperty('qn-density', 'visibility', atlasActive() ? 'none' : (checkboxes.find(c => c.dataset.layer === 'population').checked ? 'visible' : 'none'));
  if (atlasScopeLayerReady) map.setLayoutProperty('atlas-scope-line', 'visibility', on ? 'visible' : 'none');
}
var atlasScopeLayerReady = false;
function atlasUpdateMap(classification) {
  if (!atlasLayerReady || !map) return;
  const key = atlasState.metric;
  const max = Math.max(1, ...[...classification.fill.keys()].filter(c => !classification.excluded.has(c)).map(c => {
    const w = atlasByCode.get(c); const v = atlasValue(w, key);
    return v !== null && Number.isFinite(v) ? v : 0;
  }));
  const features = wardData.features.map(f => {
    const code = String(f.properties.ward_code), w = atlasByCode.get(code);
    const v = w ? atlasValue(w, key) : null;
    const height = v !== null && Number.isFinite(v) && v > 0 ? 18000 * (v / max) : 0;
    return { type: 'Feature', geometry: f.geometry, properties: { ward_code: code, atlas_color: classification.fill.get(code) || atlasMissingColor, atlas_height: Math.round(height), atlas_value: v } };
  });
  const atlasSrc = map.getSource('atlas-src');
  if (!atlasSrc) return;
  atlasSrc.setData(marketCollection(features));
  atlasApplyVisibility();
}
function atlasOnTab(name) {
  if (!atlasLayerReady) return;
  atlasApplyVisibility();
  if (name === 'atlas' || (typeof visiblePane === 'function' && visiblePane('atlas'))) atlasRefresh();
}

/* ---------------- render ---------------- */
function atlasRenderLegend(c) {
  const box = $('atlas-legend'); box.replaceChildren();
  const m = c.metric;
  const addRow = (color, text) => {
    const r = document.createElement('div'); r.className = 'leg-row';
    const sw = document.createElement('i'); sw.className = 'swatch'; sw.style.backgroundColor = color;
    const sp = document.createElement('span'); sp.textContent = text;
    r.append(sw, sp); box.append(r);
  };
  if (m.categorical) {
    for (const s of c.sectors) addRow(s.color, s.name + ' — ' + fmt(s.count) + ' đơn vị');
  } else {
    for (const b of c.buckets) {
      if (!b.count) { addRow(b.color, 'Chưa có đơn vị'); continue; }
      addRow(b.color, atlasDec(b.from, m.decimals) + ' – ' + atlasDec(b.to, m.decimals) + ' ' + m.unit + ' · ' + b.count + ' đơn vị');
    }
  }
  if (c.excluded.size) addRow(atlasExcludedColor, 'Bị loại theo điều kiện — ' + c.excluded.size + ' đơn vị');
  $('atlas-metric-note').textContent = 'Kỳ dữ liệu: ' + m.period + '. Chia ' + atlasBins + ' lớp theo phân vị trên các đơn vị đang giữ, mỗi lớp gần ' + Math.round(54 / atlasBins) + ' đơn vị; khoảng là giá trị thật của lớp, không phải thang chia đều.' + (m.help ? ' ' + m.help : '');
}

function atlasRenderRank(list) {
  const box = $('atlas-rank'); box.replaceChildren();
  const m = atlasMetric(atlasState.metric), limit = atlasState.expanded ? list.length : 6;
  if (!list.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Không còn đơn vị nào sau điều kiện loại trừ.'; box.append(p); }
  list.slice(0, limit).forEach((item, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'atlas-rank-row';
    const n = document.createElement('span'); n.className = 'atlas-rank-no'; n.textContent = item.rank + '.';
    const nm = document.createElement('span'); nm.className = 'atlas-rank-name'; nm.textContent = item.w.name;
    const val = document.createElement('b'); val.textContent = atlasValueText(item.w, atlasState.metric);
    b.append(n, nm, val);
    b.onclick = () => atlasLocate(item.w.code);
    box.append(b);
  });
  const btn = $('atlas-rank-more');
  btn.hidden = list.length <= 6;
  btn.textContent = atlasState.expanded ? 'Thu gọn' : 'Xem tiếp ' + (list.length - 6) + ' hạng nữa';
  $('atlas-rank-note').textContent = 'Chỉ tiêu: ' + m.label + ' · ' + list.length + ' đơn vị được xếp hạng' + (list.length < atlasBase.length ? ' · ' + (atlasBase.length - list.length) + ' đơn vị không xếp hạng (bị loại hoặc chưa có số liệu)' : '') + '.';
}

function atlasRenderExclusion(c) {
  const box = $('atlas-exclusion-note'); box.replaceChildren();
  const rules = atlasThresholdList();
  if (!rules.length && !atlasState.excludeMissing) { box.textContent = 'Chưa có điều kiện loại trừ nào.'; return; }
  const lines = [];
  if (rules.length) lines.push(rules.map(r => r.label + ' ' + fmt(r.limit) + ' ' + r.unit).join(' · '));
  if (atlasState.excludeMissing) lines.push('Loại đơn vị chưa có số liệu cho chỉ tiêu đang xem');
  box.textContent = lines.join(' · ') + ' → ' + c.excluded.size + ' đơn vị bị loại, tô màu xám ';
  const sw = document.createElement('i'); sw.className = 'swatch'; sw.style.backgroundColor = atlasExcludedColor; sw.style.display = 'inline-block'; sw.style.verticalAlign = 'middle';
  box.append(sw, '.');
  if (c.excluded.size) {
    const ul = document.createElement('ul'); ul.className = 'atlas-excluded-list';
    for (const [code, reasons] of c.excluded) {
      const li = document.createElement('li'); li.textContent = atlasByCode.get(code).name + ' — ' + reasons.map(r => r.label).join('; ');
      ul.append(li);
    }
    box.append(ul);
  }
}

function atlasScopeChips() {
  const box = $('atlas-scope'); box.replaceChildren();
  if (!atlasState.scope.length) { const s = document.createElement('span'); s.className = 'subtle'; s.textContent = 'Chưa chọn đơn vị nào (tối đa 3).'; box.append(s); return; }
  for (const code of atlasState.scope) {
    const chip = document.createElement('span'); chip.className = 'atlas-chip';
    const t = document.createElement('span'); t.textContent = atlasByCode.get(code).name;
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.title = 'Bỏ khỏi phạm vi'; x.onclick = () => { atlasState.scope = atlasState.scope.filter(c => c !== code); atlasSave(); atlasRefresh(); };
    chip.append(t, x); box.append(chip);
  }
}

function atlasRenderTable(c, ranked) {
  const body = $('atlas-table-body'); body.replaceChildren();
  const key = atlasState.metric, m = atlasMetric(key);
  const rankByCode = new Map(ranked.map(r => [r.w.code, r.rank]));
  const rows = [...atlasBase].sort((a, b) => {
    const ra = rankByCode.get(a.code) ?? 999, rb = rankByCode.get(b.code) ?? 999;
    return ra - rb || a.name.localeCompare(b.name, 'vi');
  });
  $('atlas-table-note').textContent = 'Đang xem: ' + m.label + ' (' + m.unit + '). Bấm tên để định vị trên bản đồ.';
  for (const w of rows) {
    const tr = document.createElement('tr');
    if (c.excluded.has(w.code)) tr.className = 'atlas-row-excluded';
    const tdName = document.createElement('td');
    const a = document.createElement('button'); a.type = 'button'; a.className = 'atlas-name-btn'; a.textContent = w.name; a.onclick = () => atlasLocate(w.code);
    tdName.append(a);
    const tdKind = document.createElement('td'); tdKind.textContent = w.kind;
    const tdVal = document.createElement('td'); tdVal.textContent = atlasValueText(w, key);
    const tdRank = document.createElement('td'); tdRank.textContent = rankByCode.has(w.code) ? String(rankByCode.get(w.code)) : '—';
    const tdCov = document.createElement('td'); tdCov.textContent = atlasDec(w.coverage, 0) + '%';
    const tdGaps = document.createElement('td'); tdGaps.textContent = String(w.gaps.length); tdGaps.title = w.gaps.join(', ');
    const tdSector = document.createElement('td'); tdSector.textContent = w.sector || 'Chưa có';
    const tdAct = document.createElement('td');
    const bScope = document.createElement('button'); bScope.type = 'button'; bScope.className = 'btn small atlas-mini';
    const inScope = atlasState.scope.includes(w.code);
    bScope.textContent = inScope ? 'Trong phạm vi' : '+ Phạm vi'; bScope.disabled = inScope || atlasState.scope.length >= 3;
    bScope.onclick = () => { if (atlasState.scope.length < 3 && !atlasState.scope.includes(w.code)) { atlasState.scope.push(w.code); atlasSave(); atlasRefresh(); } };
    const bShort = document.createElement('button'); bShort.type = 'button'; bShort.className = 'btn small atlas-mini';
    const inShort = atlasState.shortlist.some(e => e.code === w.code);
    bShort.textContent = inShort ? 'Bỏ rút gọn' : '+ Rút gọn';
    bShort.onclick = () => {
      if (inShort) atlasState.shortlist = atlasState.shortlist.filter(e => e.code !== w.code);
      else if (atlasState.shortlist.length < 3) atlasState.shortlist.push({ code: w.code, reason: '' });
      else { $('atlas-shortlist-note').textContent = 'Danh sách rút gọn tối đa 3 nơi. Bỏ bớt một nơi trước khi thêm.'; return; }
      atlasSave(); atlasRefresh();
    };
    tdAct.append(bScope, document.createTextNode(' '), bShort);
    tr.append(tdName, tdKind, tdVal, tdRank, tdCov, tdGaps, tdSector, tdAct);
    body.append(tr);
  }
}

function atlasRenderCoverage() {
  const box = $('atlas-coverage'); box.replaceChildren();
  const rows = atlasGroups.map(g => {
    let points = 0, withP = 0; const without = [];
    for (const w of atlasBase) {
      const hit = w.groups.find(x => x.name === g.name);
      const n = hit ? hit.count : 0;
      points += n;
      if (n > 0) withP += 1; else without.push(w.name);
    }
    return { name: g.name, points, withP, without };
  }).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'vi'));
  const table = document.createElement('table'); table.className = 'compare-table atlas-coverage-table';
  const thead = document.createElement('thead'); const hr = document.createElement('tr');
  for (const h of ['Nhóm POI', 'Điểm', 'Đơn vị có điểm', 'Đơn vị chưa có điểm']) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = h; hr.append(th); }
  thead.append(hr);
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    const c1 = document.createElement('td');
    const sw = document.createElement('i'); sw.className = 'swatch'; sw.style.backgroundColor = atlasGroupColor[r.name] || atlasMissingColor; sw.style.display = 'inline-block'; sw.style.verticalAlign = 'middle'; sw.style.marginRight = '6px';
    c1.append(sw, document.createTextNode(r.name));
    const c2 = document.createElement('td'); c2.textContent = fmt(r.points);
    const c3 = document.createElement('td'); c3.textContent = r.withP + '/' + atlasBase.length;
    const c4 = document.createElement('td');
    c4.textContent = r.without.length ? r.without.length + ' · ' + r.without.slice(0, 4).join(', ') + (r.without.length > 4 ? ' +' + (r.without.length - 4) : '') : '0';
    c4.title = r.without.join(', ');
    tr.append(c1, c2, c3, c4); tbody.append(tr);
  }
  table.append(thead, tbody); box.append(table);
}

function atlasAggregate(kind) {
  const ws = atlasBase.filter(w => w.kind === kind);
  if (!ws.length) return null;
  const pop = ws.reduce((s, w) => s + w.population, 0);
  const area = ws.reduce((s, w) => s + w.areaKm2, 0);
  const pois = ws.reduce((s, w) => s + w.pois, 0);
  const companies = ws.reduce((s, w) => s + w.companies, 0);
  const street = ws.reduce((s, w) => s + w.streetKm, 0);
  const alley = ws.reduce((s, w) => s + w.alleyKm, 0);
  const gcount = new Map();
  for (const w of ws) for (const g of w.groups) gcount.set(g.name, (gcount.get(g.name) || 0) + g.count);
  const leader = [...gcount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))[0];
  const present = [...gcount.values()].filter(v => v > 0).length;
  const coverage = ws.reduce((s, w) => s + w.coverage, 0) / ws.length;
  const gaps = ws.reduce((s, w) => s + w.gaps.length, 0) / ws.length;
  return { n: ws.length, pop, area, pois, companies, street, alley, leader, present, coverage, gaps };
}
function atlasRenderKinds() {
  const box = $('atlas-kinds'); box.replaceChildren();
  const kinds = atlasKindOrder.filter(k => atlasBase.some(w => w.kind === k));
  const aggs = kinds.map(k => ({ kind: k, a: atlasAggregate(k) }));
  const table = document.createElement('table'); table.className = 'compare-table';
  const thead = document.createElement('thead'); const hr = document.createElement('tr');
  const th0 = document.createElement('th'); th0.scope = 'col'; th0.textContent = 'Chỉ tiêu'; hr.append(th0);
  for (const { kind, a } of aggs) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = kind + ' (' + a.n + ')'; hr.append(th); }
  thead.append(hr);
  const tbody = document.createElement('tbody');
  const d0 = 0, d1 = 1, d2 = 2;
  const rows = [
    ['Dân số sơ bộ 2025 (người)', a => fmt(a.pop), 0],
    ['Diện tích (km²)', a => number2(a.area), 0],
    ['Mật độ dân số (người/km²)', a => number1(a.pop / a.area), 0],
    ['Cơ sở kinh doanh (mẫu)', a => fmt(a.companies), 0],
    ['POI', a => fmt(a.pois), 0],
    ['POI trên km²', a => number1(a.pois / a.area), 0],
    ['Nhóm dịch vụ trội', a => a.leader ? a.leader[0] + ' · ' + Math.round(a.leader[1] / Math.max(1, a.pois) * 100) + '% số POI' : 'Chưa có', 0],
    ['Mật độ đường phố (km/km²)', a => number2(a.street / a.area), 0],
    ['Mật độ ngõ, đường nhánh (km/km²)', a => number2(a.alley / a.area), 0],
    ['Độ phủ nhóm POI trung bình (%)', a => number1(a.coverage), 0],
    ['Số nhóm còn thiếu (trung bình)', a => number1(a.gaps), 0]
  ];
  for (const [label, fn] of rows) {
    const tr = document.createElement('tr');
    const c0 = document.createElement('td'); c0.textContent = label; tr.append(c0);
    for (const { a } of aggs) { const c = document.createElement('td'); c.textContent = fn(a); tr.append(c); }
    tbody.append(tr);
  }
  table.append(thead, tbody); box.append(table);
  const p = document.createElement('p'); p.className = 'note';
  p.textContent = 'Tổng hợp cả nhóm địa bàn (không phải trung bình cộng các xã/phường): dân số, diện tích, POI và điểm kinh doanh được cộng; mật độ bằng tổng chia tổng; độ phủ và số nhóm thiếu lấy trung bình các đơn vị. Nhóm địa bàn theo tiền tố tên đơn vị (Phường, Xã, Đặc khu).';
  box.append(p);
}

function atlasRenderShortlist() {
  const box = $('atlas-shortlist'); box.replaceChildren();
  const cmp = $('atlas-shortlist-compare'); cmp.replaceChildren();
  const list = atlasState.shortlist;
  const note = $('atlas-shortlist-note');
  note.textContent = list.length + '/3 nơi trong danh sách rút gọn' + (list.length < 2 ? ' — cần ít nhất 2 nơi và mỗi nơi có lý do để so sánh.' : list.every(e => e.reason.trim()) ? ' — đủ điều kiện so sánh.' : ' — ghi lý do cho từng nơi để mở so sánh.');
  if (!list.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Chưa có nơi nào. Dùng cột “+ Rút gọn” ở bảng đơn vị để thêm.'; box.append(p); return; }
  list.forEach((entry, i) => {
    const w = atlasByCode.get(entry.code);
    const card = document.createElement('div'); card.className = 'atlas-short-card';
    const head = document.createElement('div'); head.className = 'atlas-short-head';
    const tag = document.createElement('span'); tag.className = 'atlas-short-tag'; tag.textContent = String.fromCharCode(65 + i);
    const nm = document.createElement('b'); nm.textContent = w.name;
    const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'btn small atlas-mini'; rm.textContent = 'Bỏ';
    rm.onclick = () => { atlasState.shortlist = atlasState.shortlist.filter(e => e.code !== entry.code); atlasSave(); atlasRefresh(); };
    head.append(tag, nm, rm);
    const input = document.createElement('input'); input.className = 'field'; input.placeholder = 'Lý do chọn nơi này'; input.value = entry.reason || '';
    input.addEventListener('input', () => { entry.reason = input.value; atlasSave(); atlasRenderShortlist(); });
    card.append(head, input); box.append(card);
  });
  if (list.length >= 2 && list.every(e => e.reason.trim())) {
    const h = document.createElement('h3'); h.textContent = 'So sánh song song ' + list.length + ' nơi'; cmp.append(h);
    const codes = list.map(e => e.code);
    const rows = [
      ['Lý do chọn', w => (list.find(e => e.code === w.code) || {}).reason || '—'],
      ['Dân số sơ bộ 2025 (người)', w => fmt(w.population)],
      ['Diện tích thuộc tính (km²)', w => number2(w.areaKm2)],
       ['Diện tích polygon (km²)', w => number2(w.geometryAreaKm2)],
      ['Mật độ dân số (người/km²)', w => number1(w.density)],
      ['Cơ sở kinh doanh (mẫu)', w => fmt(w.companies)],
      ['Cơ sở / 1.000 dân', w => number2(w.companies / w.population * 1000)],
      ['POI', w => fmt(w.pois)],
      ['POI trên km²', w => number1(w.poiDensity)],
      ['Nhóm dịch vụ trội', w => w.sector ? w.sector + ' · ' + atlasDec(w.sectorShare, 0) + '%' : 'Chưa có'],
      ['Độ phủ nhóm POI (%)', w => atlasDec(w.coverage, 0)],
      ['Số nhóm còn thiếu', w => String(w.gaps.length)],
      ['Đường phố (km)', w => number1(w.streetKm)],
      ['Ngõ, đường nhánh (km)', w => number1(w.alleyKm)],
      ['Mật độ đường phố (km/km²)', w => number2(w.streetDensity)],
      ['Mật độ ngõ (km/km²)', w => number2(w.alleyDensity)]
    ];
    const table = document.createElement('table'); table.className = 'compare-table';
    const thead = document.createElement('thead'); const hr = document.createElement('tr');
    const th0 = document.createElement('th'); th0.scope = 'col'; th0.textContent = 'Chỉ số'; hr.append(th0);
    for (const c of codes) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = String.fromCharCode(65 + list.findIndex(e => e.code === c)) + ': ' + atlasByCode.get(c).name; hr.append(th); }
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const [label, fn] of rows) {
      const tr = document.createElement('tr');
      const c0 = document.createElement('td'); c0.textContent = label; tr.append(c0);
      for (const c of codes) { const td = document.createElement('td'); td.textContent = fn(atlasByCode.get(c)); tr.append(td); }
      tbody.append(tr);
    }
    table.append(thead, tbody); cmp.append(table);
    const note2 = document.createElement('p'); note2.className = 'note'; note2.textContent = 'Số liệu toàn đơn vị, không phụ thuộc bộ lọc chính. Cùng ngành chưa đủ kết luận cạnh tranh trực tiếp.';
    cmp.append(note2);
  }
}

function atlasRefresh() {
  const key = atlasState.metric;
  const rules = atlasThresholdList();
  const c = atlasClassify(atlasBase, key, rules);
  const ranked = atlasRanked(atlasBase, key, rules);
  atlasRenderLegend(c);
  atlasRenderRank(ranked);
  atlasRenderExclusion(c);
  atlasRenderTable(c, ranked);
  atlasRenderCoverage();
  atlasRenderKinds();
  atlasRenderShortlist();
  atlasScopeChips();
  atlasUpdateMap(c);
  // vòng phạm vi bản đồ
  if (map && map.getSource('atlas-scope-src')) {
    const scopeFeats = atlasState.scope.map(code => wardMap.get(code)).filter(Boolean).map(f => ({ type: 'Feature', geometry: f.geometry, properties: { ward_code: String(f.properties.ward_code) } }));
    map.getSource('atlas-scope-src').setData(marketCollection(scopeFeats));
  }
}

/* ---------------- tương tác ---------------- */
function atlasLocate(code) {
  const f = wardMap.get(code);
  if (!f) return;
  if (ready && map) fit([{ features: [f] }], 12);
  const props = f.properties;
  if (typeof showDetails === 'function') showDetails('wards', props, false);
  if (ready && map && map.getSource('focus')) {
    map.getSource('focus').setData(marketCollection([{ ...f, properties: { slot: 'A' } }]));
    map.setFilter('names-far', ['in', 'ward_code', code]);
  }
}

function atlasInit() {
  // select chỉ tiêu
  const sel = $('atlas-metric');
  for (const m of atlasMetrics) { const o = document.createElement('option'); o.value = m.key; o.textContent = m.label + ' (' + m.unit + ')'; sel.append(o); }
  sel.value = atlasState.metric;
  sel.onchange = () => { atlasState.metric = sel.value; atlasRefresh(); };
  // ngưỡng loại trừ
  const bindThreshold = (id, key) => { const el = $(id); el.value = atlasState.thresholds[key]; el.addEventListener('input', () => { atlasState.thresholds[key] = el.value; atlasRefresh(); }); };
  bindThreshold('atlas-min-pop', 'population');
  bindThreshold('atlas-min-density', 'density');
  bindThreshold('atlas-min-poi', 'poiDensity');
  bindThreshold('atlas-min-coverage', 'coverage');
  $('atlas-exclude-missing').checked = atlasState.excludeMissing;
  $('atlas-exclude-missing').onchange = () => { atlasState.excludeMissing = $('atlas-exclude-missing').checked; atlasRefresh(); };
  $('atlas-clear-thresholds').onclick = () => {
    atlasState.thresholds = { population: '', density: '', poiDensity: '', coverage: '' };
    atlasState.excludeMissing = false;
    for (const id of ['atlas-min-pop', 'atlas-min-density', 'atlas-min-poi', 'atlas-min-coverage']) $(id).value = '';
    $('atlas-exclude-missing').checked = false;
    atlasRefresh();
  };
  $('atlas-rank-more').onclick = () => { atlasState.expanded = !atlasState.expanded; atlasRefresh(); };
  $('atlas-3d').onclick = () => {
    atlasState.fillEnabled = true;
    $('atlas-reset').textContent = 'Bỏ tô màu Atlas';
    atlasState.threeD = !atlasState.threeD;
    $('atlas-3d').textContent = atlasState.threeD ? 'Tắt cột 3D' : 'Bật cột 3D';
    if (ready && map && typeof map.easeTo === 'function') map.easeTo({ pitch: atlasState.threeD ? 50 : 0, bearing: atlasState.threeD ? -18 : 0, duration: 700 });
    atlasRefresh();
  };
  $('atlas-reset').onclick = () => { atlasState.fillEnabled = !atlasState.fillEnabled; $('atlas-reset').textContent = atlasState.fillEnabled ? 'Bỏ tô màu Atlas' : 'Tô màu Atlas'; atlasState.threeD = false; $('atlas-3d').textContent = 'Bật cột 3D'; if (ready && map && typeof map.easeTo === 'function') map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); atlasRefresh(); };
  atlasRefresh();
}

if (document.getElementById('atlas-metric')) atlasInit();
