'use strict';
/* Bản sắc Quảng Ninh — bản đồ địa danh (theo cách trang /hue/heritage của ECOM).
   Dữ liệu: script#heritage (data/heritage.json) — 35 điểm, 6 nhóm, lịch lễ hội, cửa ngõ, 5 bước thủ tục. */
const HER = JSON.parse(document.getElementById('heritage').textContent);
const herState = { on: new Set(HER.groups.map(g => g.id)), sel: null, ring: false, radius: 2 };
var herReady = false;
const herGroup = id => HER.groups.find(g => g.id === id) || { name: id, color: '#8a949a' };
const herById = id => HER.points.find(p => p.id === id);

function herSetup(online) {
  if (!map || !map.addSource || map.getSource('her-src')) return;
  map.addSource('her-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({ id: 'her-dots', type: 'circle', source: 'her-src', layout: { visibility: 'none' }, paint: {
    'circle-color': ['get', 'color'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 3, 10, 5.5, 14, 8],
    'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.6 } });
  map.addSource('her-ring-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({ id: 'her-ring-fill', type: 'fill', source: 'her-ring-src', layout: { visibility: 'none' }, paint: { 'fill-color': '#b02b4b', 'fill-opacity': 0.07 } });
  map.addLayer({ id: 'her-ring-line', type: 'line', source: 'her-ring-src', layout: { visibility: 'none' }, paint: { 'line-color': '#b02b4b', 'line-width': 2, 'line-dasharray': [3, 2] } });
  herReady = true;
  if (typeof map.on === 'function') map.on('click', e => {
    if (typeof activeTab === 'undefined' || activeTab !== 'heritage' || typeof marketPicking !== 'undefined' && marketPicking) return;
    const hits = map.queryRenderedFeatures(e.point, { layers: ['her-dots'] });
    if (hits.length) herSelect(String(hits[0].properties.id));
  });
  herRefresh();
}

function herOnTab(name) {
  if (!herReady || !map || !map.getLayer('her-dots')) return;
  const on = typeof visiblePane === 'function' ? visiblePane('heritage') : name === 'heritage';
  map.setLayoutProperty('her-dots', 'visibility', on ? 'visible' : 'none');
  map.setLayoutProperty('her-ring-fill', 'visibility', on && herState.ring ? 'visible' : 'none');
  map.setLayoutProperty('her-ring-line', 'visibility', on && herState.ring ? 'visible' : 'none');
  if (on) herRefresh();
}

function herVisiblePoints() { return HER.points.filter(p => herState.on.has(p.group)); }

function herPoisInRing(p, radiusKm) {
  let n = 0, companies = 0;
  for (const f of raw.pois.features) if (marketDistance([p.lon, p.lat], f.geometry.coordinates) <= radiusKm) n += 1;
  for (const f of raw.companies.features) if (marketDistance([p.lon, p.lat], f.geometry.coordinates) <= radiusKm) companies += 1;
  return { pois: n, companies };
}

function herRefresh() {
  // map data
  if (herReady && map && map.getSource('her-src')) {
    const feats = herVisiblePoints().map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
      properties: { id: p.id, name: p.name, group: p.group, color: herGroup(p.group).color } }));
    map.getSource('her-src').setData(marketCollection(feats));
    const sel = herState.sel ? herById(herState.sel) : null;
    const ringOn = herState.ring && sel && activeTab === 'heritage';
    map.getSource('her-ring-src').setData(ringOn ? marketCircle([sel.lon, sel.lat], herState.radius) : marketCollection([]));
    map.setLayoutProperty('her-ring-fill', 'visibility', ringOn ? 'visible' : 'none');
    map.setLayoutProperty('her-ring-line', 'visibility', ringOn ? 'visible' : 'none');
  }
  herRenderChips(); herRenderList(); herRenderCalendar(); herRenderGuide();
}

function herRenderChips() {
  const box = $('her-chips'); if (!box) return; box.replaceChildren();
  for (const g of HER.groups) {
    const n = HER.points.filter(p => p.group === g.id).length;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'v9-chip-btn' + (herState.on.has(g.id) ? ' on' : '');
    const c = document.createElement('i'); c.style.background = g.color;
    const s = document.createElement('span'); s.textContent = g.name + ' (' + n + ')';
    b.append(c, s);
    b.onclick = () => { if (herState.on.has(g.id)) herState.on.delete(g.id); else herState.on.add(g.id); herRefresh(); };
    box.append(b);
  }
}

function herRenderList() {
  const box = $('her-list'); if (!box) return; box.replaceChildren();
  const pts = herVisiblePoints();
  const info = $('her-list-info'); if (info) info.textContent = pts.length + '/' + HER.points.length + ' địa danh đang hiện. Bấm tên để bay tới và xem chi tiết.';
  for (const g of HER.groups) {
    const rows = pts.filter(p => p.group === g.id);
    if (!rows.length) continue;
    const h = document.createElement('h4'); h.className = 'her-ghead'; h.textContent = g.name + ' · ' + rows.length;
    box.append(h);
    for (const p of rows) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'her-item';
      const dot = document.createElement('i'); dot.style.background = g.color;
      const t = document.createElement('span'); t.className = 'her-item-name'; t.textContent = p.name;
      const k = document.createElement('small'); k.textContent = p.kind + (p.ward ? ' · ' + p.ward : '');
      b.append(dot, t, k);
      b.onclick = () => herSelect(p.id);
      box.append(b);
    }
  }
}

function herRenderCalendar() {
  const strip = $('her-months'); if (!strip) return; strip.replaceChildren();
  for (let m = 1; m <= 12; m += 1) {
    const evs = HER.calendar.filter(e => e.month === m);
    const cell = document.createElement('div'); cell.className = 'her-month' + (evs.length ? ' has' : '');
    const n = document.createElement('b'); n.textContent = String(m);
    const d = document.createElement('span'); d.textContent = evs.length ? evs.length + ' sự kiện' : '—';
    cell.append(n, d); strip.append(cell);
  }
  const box = $('her-cal'); if (!box) return; box.replaceChildren();
  for (const e of HER.calendar) {
    const d = document.createElement('div'); d.className = 'her-ev';
    const t = document.createElement('b'); t.textContent = e.title;
    const badge = document.createElement('span'); badge.className = 'her-badge ' + e.status; badge.textContent = e.status === 'official' ? 'nguồn tỉnh' : 'nguồn thứ cấp';
    const p = document.createElement('p'); p.className = 'her-ev-place'; p.textContent = e.place;
    const w = document.createElement('p'); w.textContent = e.when;
    const a = document.createElement('a'); a.href = e.source; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Nguồn';
    d.append(t, badge, p, w, a); box.append(d);
  }
}

function herRenderGuide() {
  const gates = $('her-gates'); if (gates) {
    gates.replaceChildren();
    for (const p of HER.points.filter(x => x.group === 'cuango')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'her-gate';
      const t = document.createElement('b'); t.textContent = p.name;
      const s = document.createElement('small'); s.textContent = p.kind + (p.ward ? ' · ' + p.ward : '');
      b.append(t, s); b.onclick = () => herSelect(p.id); gates.append(b);
    }
  }
  const steps = $('her-steps'); if (steps) {
    steps.replaceChildren();
    for (const s of HER.procedures) {
      const d = document.createElement('details'); d.className = 'her-step';
      const sum = document.createElement('summary'); sum.textContent = s.step + '. ' + s.title;
      const body = document.createElement('p'); body.textContent = s.body;
      const who = document.createElement('p'); who.className = 'her-step-who'; who.textContent = 'Đầu mối: ' + s.who;
      const a = document.createElement('a'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Cổng thông tin tỉnh';
      d.append(sum, body, who, a); steps.append(d);
    }
  }
  const cs = $('her-contacts');
  if (cs) {
    cs.replaceChildren();
    for (const c of HER.contacts) {
      const li = document.createElement('li');
      const a = document.createElement('a'); a.href = c.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = c.name;
      const s = document.createElement('span'); s.textContent = ' — ' + c.what;
      li.append(a, s); cs.append(li);
    }
  }
}

function herSelect(id) {
  const p = herById(id); if (!p) return;
  herState.sel = id; herState.ring = true;
  if (typeof $('her-radius') !== 'undefined' && $('her-radius')) herState.radius = Number($('her-radius').value) || 2;
  if (ready && map && typeof map.easeTo === 'function') map.easeTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 11.5), duration: 650 });
  herShowCard(p);
  herRefresh();
}

function herShowCard(p) {
  const card = $('v9-card'); if (!card) return;
  card.replaceChildren();
  const g = herGroup(p.group);
  const close = document.createElement('button'); close.type = 'button'; close.className = 'v9-card-x'; close.textContent = '×'; close.title = 'Đóng'; close.onclick = () => { card.hidden = true; };
  const head = document.createElement('div'); head.className = 'v9-card-head';
  const h = document.createElement('h3'); h.textContent = p.name;
  const k = document.createElement('span'); k.className = 'v9-card-kind'; k.textContent = p.kind;
  head.append(h, k);
  const meta = document.createElement('p'); meta.className = 'v9-card-meta';
  meta.textContent = g.name + (p.ward ? ' · ' + p.ward : '') + ' · ' + p.lon.toFixed(4) + ', ' + p.lat.toFixed(4);
  card.append(close, head, meta);
  if (p.summary) { const s = document.createElement('p'); s.className = 'her-summary'; s.textContent = p.summary; card.append(s); }
  const c = herPoisInRing(p, herState.radius);
  const stat = document.createElement('p'); stat.className = 'v9-card-meta';
  stat.textContent = 'Trong vòng ' + herState.radius + ' km (đường chim bay): ' + fmt(c.pois) + ' POI · ' + fmt(c.companies) + ' cơ sở mẫu.';
  card.append(stat);
  const acts = document.createElement('div'); acts.className = 'v9-card-actions';
  if (p.source_url) {
    const a = document.createElement('a'); a.className = 'btn small'; a.href = p.source_url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Nguồn: ' + (p.source || 'link');
    a.style.textDecoration = 'none'; a.style.textAlign = 'center';
    acts.append(a);
  }
  card.append(acts);
  card.hidden = false;
}

function herInit() {
  if (!$('her-chips')) return;
  const sel = $('her-radius');
  if (sel) sel.onchange = () => { herState.radius = Number(sel.value) || 2; if (herState.sel) herSelect(herState.sel); };
  $('her-all').onclick = () => { herState.on = new Set(HER.groups.map(g => g.id)); herRefresh(); };
  $('her-none').onclick = () => { herState.on = new Set(); herRefresh(); };
  const info = $('her-note'); if (info) info.textContent = HER.note;
  herRefresh();
}
if (document.getElementById('her-chips')) herInit();
