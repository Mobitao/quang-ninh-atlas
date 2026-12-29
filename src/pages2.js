'use strict';
/* ===== v12: Trang 1 Tổng quan thị trường · Trang 3 Doanh nghiệp & tiện ích · đánh giá cho Trang 4 So sánh ===== */

/* ----------------------------- TỔNG QUAN THỊ TRƯỜNG ----------------------------- */
function ovMerge(items) {
  const m = new Map();
  for (const it of items) m.set(it.name, (m.get(it.name) || 0) + it.count);
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));
}

function ovData() {
  const w = raw.wards.features.map(f => f.properties);
  const pop = w.reduce((s, p) => s + (Number(p.avg_population_2025_preliminary) || 0), 0);
  const area = raw.city.features.reduce((s,f)=>s+(Number(f.properties.areaKm2)||0),0);
  const comp = raw.companies.features, pois = raw.pois.features;
  return {
    nW: w.length, pop, area, dens: area ? pop / area : 0, nCo: comp.length, nPoi: pois.length,
    byInd: ovMerge(groupCounts(comp, 'industry').map(x => ({ name: poiLabel(x.name), count: x.count }))),
    byWardCo: groupCounts(comp, 'ward_name'),
    byWardPop: w.map(p => ({ name: p.ward_name, count: Number(p.avg_population_2025_preliminary) || 0 })).sort((a, b) => b.count - a.count),
  };
}

function ovTopList(id, items) {
  const box = $(id); if (!box) return; box.replaceChildren();
  const max = Math.max(1, ...items.map(x => x.count));
  items.forEach((it, i) => {
    const row = document.createElement('div'); row.className = 'ov-toprow';
    const n = document.createElement('b'); n.className = 'ov-rank'; n.textContent = String(i + 1);
    const mid = document.createElement('div'); mid.className = 'ov-topmid';
    const nm = document.createElement('span'); nm.className = 'ov-topname'; nm.textContent = it.name;
    const track = document.createElement('i'); track.className = 'ov-track';
    const fill = document.createElement('i'); fill.className = 'ov-fill'; fill.style.width = (it.count / max * 100).toFixed(1) + '%';
    track.append(fill); mid.append(nm, track);
    const v = document.createElement('span'); v.className = 'ov-topval'; v.textContent = fmt(it.count);
    row.append(n, mid, v); box.append(row);
  });
}

function ovRender() {
  if (!$('ov-kpis')) return;
  const d = ovData();
  $('ov-kpis').replaceChildren();
  const kpi = (label, value, sub) => {
    const el = document.createElement('div'); el.className = 'ov-kpi';
    const a = document.createElement('span'); a.textContent = label;
    const b = document.createElement('b'); b.textContent = typeof value === 'number' ? fmt(value) : String(value);
    const c = document.createElement('small'); c.textContent = sub || '';
    el.append(a, b, c); return el;
  };
  $('ov-kpis').append(
    kpi('Tổng dân số', d.pop, 'người · '+d.nW+' đơn vị (sơ bộ 2025)'),
    kpi('Đơn vị hành chính', d.nW, 'xã, phường và đặc khu'),
    kpi('Diện tích', number2(d.area), 'km² (theo thuộc tính nguồn)'),
    kpi('Mật độ dân số', Math.round(d.dens), 'người/km² bình quân'),
  );
  $('ov-note').textContent = 'Dân số trung bình năm 2025 (sơ bộ): Niên giám thống kê Quảng Ninh. Mật độ dùng diện tích thuộc tính cấp tỉnh; ranh giới hiển thị là hợp 54 polygon cấp xã, không phải bản đồ địa giới pháp lý. Diện tích polygon được trình bày riêng.';
  barChart('ov-industry', d.byInd, 8);
  ovTopList('ov-top-biz', d.byWardCo.slice(0, 5));
  ovTopList('ov-top-pop', d.byWardPop);
}

/* ----------------------------- DOANH NGHIỆP & TIỆN ÍCH ----------------------------- */
const bizState = { kind: 'company', kw: '', ind: '', ward: '', cat: '', a: null, b: null };
const BIZ_CATS = [
  ['amenity:restaurant', 'Nhà hàng'], ['tourism:hotel', 'Khách sạn'], ['shop:supermarket', 'Siêu thị'],
  ['amenity:hospital', 'Bệnh viện'], ['amenity:clinic', 'Phòng khám'], ['amenity:pharmacy', 'Nhà thuốc'],
  ['amenity:bank', 'Ngân hàng'], ['amenity:fuel', 'Cây xăng'], ['amenity:school', 'Trường học'],
  ['shop:convenience', 'Cửa hàng tiện lợi'], ['amenity:marketplace', 'Chợ'], ['tourism:attraction', 'Điểm tham quan'],
];
var bizReady = false;

function bizSetup(online) {
  if (!map || !map.addSource || map.getSource('biz-src')) return;
  map.addSource('biz-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({ id: 'biz-line', type: 'line', source: 'biz-src', layout: { visibility: 'none' }, paint: { 'line-color': '#b02b4b', 'line-width': 2.2, 'line-dasharray': [2, 2] } });
  map.addLayer({ id: 'biz-dots', type: 'circle', source: 'biz-src', filter: ['==', ['get', 'kind'], 'result'], layout: { visibility: 'none' }, paint: { 'circle-color': ['match', ['get', 'mode'], 'poi', '#b7520c', '#006c65'], 'circle-radius': 5, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.4 } });
  map.addLayer({ id: 'biz-pins', type: 'circle', source: 'biz-src', filter: ['in', ['get', 'kind'], ['literal', ['a', 'b']]], layout: { visibility: 'none' }, paint: { 'circle-color': ['match', ['get', 'kind'], 'a', '#b02b4b', '#1f4fb0'], 'circle-radius': 9, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5 } });
  bizReady = true;
  bizRefresh();
}

function bizOnTab(on) {
  if (!bizReady || !map || !map.getLayer('biz-dots')) return;
  for (const id of ['biz-dots', 'biz-line', 'biz-pins']) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  if (on) bizRefresh();
}

function bizFiltered() {
  const q = marketNormalize(bizState.kw || '');
  if (bizState.kind === 'company') {
    const out = [];
    for (const f of raw.companies.features) {
      const p = f.properties;
      if (bizState.ward && String(p.ward_code) !== bizState.ward) continue;
      if (bizState.ind && p.industry !== bizState.ind) continue;
      if (q && !marketNormalize((p.company_name || '') + ' ' + (p.osm_name || '') + ' ' + (p.osm_operator || '')).includes(q)) continue;
      out.push({ f, name: p.company_name || 'Chưa có tên', sub: (poiLabel(p.industry) || 'Chưa rõ ngành') + ' · ' + (p.ward_name || ''), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], mode: 'company' });
    }
    return out;
  }
  const out = [];
  for (const f of raw.pois.features) {
    const p = f.properties;
    if (bizState.ward && String(p.ward_code) !== bizState.ward) continue;
    if (bizState.cat && p.category !== bizState.cat) continue;
    if (q && !marketNormalize((p.name || '') + ' ' + poiLabel(p.category)).includes(q)) continue;
    out.push({ f, name: p.name || poiLabel(p.category) || 'Chưa đặt tên', sub: poiLabel(p.category) + ' · ' + (p.ward_name || ''), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], mode: 'poi' });
  }
  return out;
}

function bizOptions() {
  const cat = $('biz-cat'); if (!cat) return;
  cat.replaceChildren();
  if (bizState.kind === 'company') {
    const all = document.createElement('option'); all.value = ''; all.textContent = 'Tất cả ngành nghề'; cat.append(all);
    for (const it of ovMerge(groupCounts(raw.companies.features, 'industry').map(x => ({ name: x.name, count: x.count })))) {
      const o = document.createElement('option'); o.value = it.name; o.textContent = poiLabel(it.name) + ' (' + it.count + ')'; cat.append(o);
    }
    $('biz-cat-label').textContent = 'Ngành nghề';
  } else {
    const all = document.createElement('option'); all.value = ''; all.textContent = 'Tất cả loại địa điểm'; cat.append(all);
    const counts = new Map();
    for (const f of raw.pois.features) counts.set(f.properties.category, (counts.get(f.properties.category) || 0) + 1);
    for (const catKey of [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a))) {
      const o = document.createElement('option'); o.value = catKey; o.textContent = poiLabel(catKey) + ' (' + counts.get(catKey) + ')'; cat.append(o);
    }
    $('biz-cat-label').textContent = 'Loại địa điểm';
  }
  cat.value = bizState.kind === 'company' ? bizState.ind : bizState.cat;
}

function bizRenderChips() {
  const box = $('biz-chips'); if (!box) return; box.replaceChildren();
  const counts = new Map();
  for (const f of raw.pois.features) counts.set(f.properties.category, (counts.get(f.properties.category) || 0) + 1);
  for (const [key, label] of BIZ_CATS) {
    const n = counts.get(key) || 0; if (!n) continue;
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'v9-chip-btn' + (bizState.kind === 'poi' && bizState.cat === key ? ' on' : '');
    b.textContent = label + ' (' + n + ')';
    b.onclick = () => {
      bizState.kind = 'poi'; if (bizState.cat === key) { bizState.cat = ''; } else { bizState.cat = key; }
      $('biz-kind').value = 'poi'; bizOptions(); bizRefresh();
    };
    box.append(b);
  }
}

function bizDist() {
  if (!bizState.a || !bizState.b) return null;
  return marketDistance([bizState.a.lon, bizState.a.lat], [bizState.b.lon, bizState.b.lat]);
}

function bizRefresh() {
  const list = $('biz-list'); if (!list) return;
  const rows = bizFiltered();
  bizRenderChips();
  $('biz-count').textContent = rows.length
    ? ('Tìm thấy ' + fmt(rows.length) + ' ' + (bizState.kind === 'company' ? 'doanh nghiệp' : 'địa điểm') + ' theo điều kiện hiện tại.')
    : 'Không có kết quả phù hợp. Bỏ bớt từ khóa hoặc đổi bộ lọc.';
  list.replaceChildren();
  const max = 80;
  rows.slice(0, max).forEach(r => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'result-item biz-row';
    const t = document.createElement('b'); t.textContent = r.name;
    const s = document.createElement('span'); s.textContent = r.sub + (bizState.a && !bizState.b ? ' · cách A ' + fwNum(marketDistance([bizState.a.lon, bizState.a.lat], [r.lon, r.lat])) + ' km' : '');
    b.append(t, s);
    b.onclick = () => bizPickRow(r);
    list.append(b);
  });
  if (rows.length > max) {
    const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Hiển thị ' + max + '/' + fmt(rows.length) + ' dòng đầu tiên; thu hẹp bộ lọc để xem thêm.';
    list.append(p);
  }
  const d = bizDist();
  $('biz-dist').textContent = d == null
    ? (bizState.a ? ('Điểm A: ' + bizState.a.name + '. Bấm một dòng khác để đo khoảng cách A–B (đường chim bay).') : 'Chưa chọn điểm nào. Bấm một dòng trong kết quả để đặt điểm A, rồi bấm dòng khác để đo khoảng cách.')
    : ('Khoảng cách A–B: ' + fwNum(d) + ' km đường chim bay · A: ' + bizState.a.name + ' → B: ' + bizState.b.name);
  $('biz-dist-clear').hidden = !(bizState.a || bizState.b);
  if (map && map.getSource && map.getSource('biz-src')) {
    const feats = [];
    for (const r of rows.slice(0, 400)) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: { kind: 'result', mode: r.mode } });
    if (bizState.a) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [bizState.a.lon, bizState.a.lat] }, properties: { kind: 'a' } });
    if (bizState.b) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [bizState.b.lon, bizState.b.lat] }, properties: { kind: 'b' } });
    if (bizState.a && bizState.b) feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[bizState.a.lon, bizState.a.lat], [bizState.b.lon, bizState.b.lat]] }, properties: {} });
    map.getSource('biz-src').setData(marketCollection(feats));
  }
}

function bizPickRow(r) {
  if (!bizState.a || (bizState.a && bizState.b)) { bizState.a = r; bizState.b = null; } else { bizState.b = r; }
  bizRefresh();
}

function bizClearDist() { bizState.a = null; bizState.b = null; bizRefresh(); }

function bizFit() {
  const rows = bizFiltered();
  if (!rows.length || !ready || !map || typeof map.fitBounds !== 'function') {
    if ($('biz-count')) $('biz-count').textContent = 'Không có kết quả để hiển thị trên bản đồ.';
    return;
  }
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  for (const r of rows) { x0 = Math.min(x0, r.lon); x1 = Math.max(x1, r.lon); y0 = Math.min(y0, r.lat); y1 = Math.max(y1, r.lat); }
  try { map.fitBounds([[x0, y0], [x1, y1]], { padding: 40, maxZoom: 14, duration: 500 }); } catch (e) { /* ignore */ }
}

function bizInit() {
  if (!$('biz-list')) return;
  const wardSel = $('biz-ward');
  const all = document.createElement('option'); all.value = ''; all.textContent = 'Tất cả xã, phường'; wardSel.append(all);
  for (const f of [...raw.wards.features].sort((a, b) => (a.properties.ward_name || '').localeCompare(b.properties.ward_name || '', 'vi'))) {
    const o = document.createElement('option'); o.value = String(f.properties.ward_code); o.textContent = f.properties.ward_name; wardSel.append(o);
  }
  $('biz-kind').onchange = () => { bizState.kind = $('biz-kind').value; bizState.cat = ''; bizState.ind = ''; bizOptions(); bizRefresh(); };
  $('biz-q').oninput = () => { bizState.kw = $('biz-q').value; bizRefresh(); };
  $('biz-cat').onchange = () => {
    if (bizState.kind === 'company') bizState.ind = $('biz-cat').value; else bizState.cat = $('biz-cat').value;
    bizRefresh();
  };
  $('biz-ward').onchange = () => { bizState.ward = $('biz-ward').value; bizRefresh(); };
  $('biz-clear').onclick = () => {
    bizState.kw = ''; bizState.ind = ''; bizState.ward = ''; bizState.cat = ''; bizState.a = null; bizState.b = null;
    $('biz-q').value = ''; $('biz-ward').value = ''; bizOptions(); bizRefresh();
  };
  $('biz-fit').onclick = () => bizFit();
  $('biz-dist-clear').onclick = () => bizClearDist();
  bizOptions();
  bizRefresh();
}

/* ----------------------------- SO SÁNH: TẬP TRUNG NGÀNH + NHẬN XÉT ----------------------------- */
function wardIndustryMix(code) {
  const m = new Map(); let total = 0;
  for (const f of raw.companies.features) {
    if (String(f.properties.ward_code) !== String(code)) continue;
    total += 1;
    const k = poiLabel(f.properties.industry || 'Chưa phân loại');
    m.set(k, (m.get(k) || 0) + 1);
  }
  const items = [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));
  return { total, items };
}

function cmpEnhance(a, b, industry) {
  const box = $('cmp-focus'); if (!box) return;
  box.replaceChildren();
  const ma = wardIndustryMix(a.code), mb = wardIndustryMix(b.code);
  const h = document.createElement('h3'); h.textContent = 'Đánh giá khu vực: tập trung ngành & nhận xét'; box.append(h);
  const rows = [
    ['Tổng cơ sở mẫu', fmt(ma.total), fmt(mb.total)],
    ['Ngành trội nhất', ma.items[0] ? (ma.items[0].name + ' (' + ma.items[0].count + ' cơ sở, ' + Math.round(ma.items[0].count / Math.max(1, ma.total) * 100) + '%)') : '—', mb.items[0] ? (mb.items[0].name + ' (' + mb.items[0].count + ' cơ sở, ' + Math.round(mb.items[0].count / Math.max(1, mb.total) * 100) + '%)') : '—'],
    ['Ngành trội thứ 2', ma.items[1] ? (ma.items[1].name + ' (' + ma.items[1].count + ')') : '—', mb.items[1] ? (mb.items[1].name + ' (' + mb.items[1].count + ')') : '—'],
    ['Số ngành khác nhau có mặt', String(ma.items.length), String(mb.items.length)],
  ];
  if (industry) {
    const n = (code) => raw.companies.features.filter(f => String(f.properties.ward_code) === String(code) && (businessGroups[f.properties.industry] === industry || poiLabel(f.properties.industry) === industry)).length;
    rows.push(['Cơ sở nhóm "' + industry + '"', fmt(n(a.code)), fmt(n(b.code))]);
  }
  box.append(makeTable(['Chỉ số', a.name, b.name], rows));

  const p = document.createElement('p'); p.className = 'subtle'; p.style.marginTop = '8px';
  p.textContent = 'Nhận xét tự động từ số liệu đo được (không phải khuyến nghị đầu tư):';
  box.append(p);

  const ratio = (x, y) => (y > 0 ? ' (gấp ' + fwNum(x / y) + ' lần bên B)' : '');
  const lines = [];
  lines.push('Dân số: ' + a.name + ' ' + fmt(a.population) + ' người; ' + b.name + ' ' + fmt(b.population) + ' người → ' + (a.population >= b.population ? a.name : b.name) + ' hơn ' + fmt(Math.abs(a.population - b.population)) + ' người' + ratio(a.population, b.population) + '.');
  lines.push('Mật độ dân số: ' + a.name + ' ' + densityFormat(a.density) + '; ' + b.name + ' ' + densityFormat(b.density) + ' người/km² → ' + (a.density >= b.density ? a.name : b.name) + ' đông hơn' + ratio(a.density, b.density) + '.');
  lines.push('Cơ sở mẫu: ' + fmt(a.companies) + ' so với ' + fmt(b.companies) + '; POI/km²: ' + fwNum(a.poisPerKm2 || 0) + ' so với ' + fwNum(b.poisPerKm2 || 0) + ' → ' + (a.companies >= b.companies ? a.name : b.name) + ' có nhiều cơ sở hơn nhưng ' + ((a.poisPerKm2 || 0) >= (b.poisPerKm2 || 0) ? 'cũng nhiều tiện ích hơn theo km²' : 'ít tiện ích hơn theo km²') + '.');
  if (ma.items[0] && mb.items[0]) {
    lines.push('Cơ cấu ngành trong mẫu: ' + a.name + ' — "' + ma.items[0].name + '" ' + ma.items[0].count + '/' + ma.total + ' cơ sở (' + Math.round(ma.items[0].count / Math.max(1, ma.total) * 100) + '%); ' + b.name + ' — "' + mb.items[0].name + '" ' + mb.items[0].count + '/' + mb.total + ' cơ sở (' + Math.round(mb.items[0].count / Math.max(1, mb.total) * 100) + '%). Đây là cơ cấu quan sát trong mẫu cơ sở có toạ độ, không đủ căn cứ kết luận mức độ cạnh tranh hay nhu cầu thị trường.');
  }
  const ul = document.createElement('ul'); ul.className = 'cmp-notes';
  for (const s of lines) { const li = document.createElement('li'); li.textContent = s; ul.append(li); }
  box.append(ul);
}

/* khoi tao sau khi cac hang so cua module da co gia tri */
if (document.getElementById && document.getElementById('pagenav')) { bizInit(); ovRender(); }
