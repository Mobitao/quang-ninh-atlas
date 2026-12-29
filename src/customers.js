'use strict';
/* ===== v13 · customers.js — PHÂN TÍCH THỊ TRƯỜNG: hai tâm A/B cùng bán kính, nguồn khách, đối thủ, mật độ ===== */
var abState = { picking: null };
var abReady = false;

var AB_RING_CUTS = [0, 0.5, 1, 2];

function abWardOf(lon, lat) {
  if (typeof fwWardOf === 'function') return fwWardOf(lon, lat);
  return '';
}
function abWardPop(name) {
  for (const f of raw.wards.features) if (f.properties.ward_name === name) return Number(f.properties.avg_population_2025_preliminary) || 0;
  return null;
}

function abSetup(online) {
  if (!map || !map.addSource || map.getSource('ab-a-src')) return;
  map.addSource('ab-a-src', { type: 'geojson', data: marketCollection([]) });
  map.addSource('ab-b-src', { type: 'geojson', data: marketCollection([]) });
  map.addLayer({ id: 'ab-a-fill', type: 'fill', source: 'ab-a-src', layout: { visibility: 'none' }, paint: { 'fill-color': '#b02b4b', 'fill-opacity': 0.06 } });
  map.addLayer({ id: 'ab-b-fill', type: 'fill', source: 'ab-b-src', layout: { visibility: 'none' }, paint: { 'fill-color': '#1f4fb0', 'fill-opacity': 0.06 } });
  map.addLayer({ id: 'ab-a-line', type: 'line', source: 'ab-a-src', layout: { visibility: 'none' }, paint: { 'line-color': '#b02b4b', 'line-width': 2.2, 'line-dasharray': [3, 2] } });
  map.addLayer({ id: 'ab-b-line', type: 'line', source: 'ab-b-src', layout: { visibility: 'none' }, paint: { 'line-color': '#1f4fb0', 'line-width': 2.2, 'line-dasharray': [3, 2] } });
  map.addLayer({ id: 'ab-a-dot', type: 'circle', source: 'ab-a-src', filter: ['==', ['geometry-type'], 'Point'], layout: { visibility: 'none' }, paint: { 'circle-color': '#b02b4b', 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'ab-b-dot', type: 'circle', source: 'ab-b-src', filter: ['==', ['geometry-type'], 'Point'], layout: { visibility: 'none' }, paint: { 'circle-color': '#1f4fb0', 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  abReady = true;
  if (typeof map.on === 'function') map.on('click', e => {
    if (typeof visiblePane !== 'function' || !visiblePane('ab') || !abState.picking) return;
    const lon = e.lngLat.lng, lat = e.lngLat.lat;
    const w = abWardOf(lon, lat);
    if (!w) {
      $('ab-guidance').textContent = 'Điểm vừa chọn nằm ngoài 54 địa bàn. Hãy chọn lại bên trong ranh giới trên bản đồ.';
      return;
    }
    const which = abState.picking;
    project.centers[which] = { lon, lat, ward: w, label: w || (lat.toFixed(4) + ', ' + lon.toFixed(4)) };
    abState.picking = null; projectSave(); abRefresh();
  });
  abRefresh();
}

function abOnTab(on) {
  if (!abReady || !map || !map.getLayer('ab-a-fill')) return;
  for (const id of ['ab-a-fill', 'ab-b-fill', 'ab-a-line', 'ab-b-line', 'ab-a-dot', 'ab-b-dot']) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  if (on) abRefresh();
}

function abRadius() { return Number(project.centers.radius) || 2; }

function abStats(center, r) {
  if (!center) return null;
  const ind = projectIndustry();
  const c = [center.lon, center.lat];
  const area = Math.PI * r * r;
  const inC = f => marketDistance(c, f.geometry.coordinates) <= r;
  const pois = raw.pois.features.filter(inC);
  const {comps,compPois,indirect,unclassified,relatedPoints,unclassifiedPoints}=competition18(raw.companies.features.filter(inC),pois,center.siteKey);

  const direct = []
    .concat(comps.map(f => ({ name: f.properties.company_name || 'Cơ sở chưa tên', type: 'Cơ sở mẫu', src: f })))
    .concat(compPois.map(f => ({ name: f.properties.name || (typeof poiLabel === 'function' ? poiLabel(f.properties.category) : f.properties.category), type: 'POI · ' + poiLabel(f.properties.category), src: f })));
  for (const d of direct) d.dist = marketDistance(c, d.src.geometry.coordinates);
  direct.sort((a, b) => a.dist - b.dist);
  const indicators = pois.filter(f => (ind.attraction_cats || []).includes(f.properties.category));
  const support = pois.filter(f => (ind.support_cats || []).includes(f.properties.category));
  const rings = [];
  const cuts = AB_RING_CUTS.filter(x => x < r).concat([r]);
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const lo = cuts[i], hi = cuts[i + 1];
    const within=d=>(lo===0?d>=0:d>lo)&&d<=hi;
    const count=fs=>fs.filter(f=>within(marketDistance(c,f.geometry.coordinates))).length;
    rings.push({lo,hi,n:direct.filter(d=>within(d.dist)).length,related:count(relatedPoints),unclassified:count(unclassifiedPoints),pois:count(pois),indicators:count(indicators),support:count(support)});
  }
  const ward = center.ward || abWardOf(center.lon, center.lat);
  return {
    center, r, area, ward, wardPop: ward ? abWardPop(ward) : null,
    pois: pois.length, indicators: indicators.length, support: support.length,
    indirect,unclassified,direct: direct.length, companies: comps.length, compPois: compPois.length,
    density: area > 0 ? direct.length / area : null, nearest: direct[0] || null, list: direct.slice(0, 6), rings,
  };
}

function ringTable211(S){
 const heads=['Khoảng (km)',subtypeActive211()?'Cùng loại':'Cùng ngành','Có thể thay thế','Chưa phân loại','POI','Nguồn khách','Hỗ trợ'];
 const rows=S.rings.map(x=>[number2(x.lo)+'–'+number2(x.hi),fmt(x.n),fineFmt211(x.related),fineFmt211(x.unclassified),fmt(x.pois),fmt(x.indicators),fmt(x.support)]);
 const box=document.createElement('div');box.className='market211-scroll';box.append(makeTable(heads,rows));return box;
}
function abFmtArea(a) { return fwNum(a) + ' km²'; }

function abRefresh() {
  if (!$('ab-cards')) return;
  if ($('ab-radius')) $('ab-radius').value = String(abRadius());
  const r = abRadius();
  const A = abStats(project.centers.a, r), B = abStats(project.centers.b, r);
  abState.a = A; abState.b = B;

  // bản đồ: vòng tròn + tâm
  if (abReady && map && map.getSource('ab-a-src')) {
    const put = (src, center, id) => {
      const feats = [];
      if (center) {
        feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [center.lon, center.lat] }, properties: {} });
        const circle = marketCircle([center.lon, center.lat], r);
        for (const f of circle.features) feats.push(f);
      }
      map.getSource(src).setData(marketCollection(feats));
      return id;
    };
    put('ab-a-src', project.centers.a); put('ab-b-src', project.centers.b);
  }

  // thẻ A/B
  const cards = $('ab-cards'); cards.replaceChildren();
  for (const [key, S, color] of [['a', A, '#b02b4b'], ['b', B, '#1f4fb0']]) {
    const card = document.createElement('div'); card.className = 'ab-card';
    const h = document.createElement('b'); h.style.color = color; h.textContent = (key === 'a' ? 'A' : 'B') + ' · ' + (project.centers[key] ? (project.centers[key].label || 'điểm đã chọn') : 'chưa đặt tâm');
    card.append(h);
    if(!S){const p=document.createElement('p');p.className='note';p.textContent='Chưa chọn vị trí. Dùng ô địa bàn ở trên hoặc chọn trên bản đồ.';card.append(p);}
    else {
      const grid=document.createElement('div');grid.className='ab-quickmetrics';
      for(const [label,n] of [['Điểm tạo nhu cầu',S.indicators],[directLabel211(),S.direct],['Tiện ích hỗ trợ',S.support],['Có thể thay thế',fineValue211(S.indirect)],['Chưa phân loại',fineValue211(S.unclassified)]]){
        const metric=document.createElement('div');const v=document.createElement('b');v.textContent=fmt(n);const labelEl=document.createElement('span');labelEl.textContent=label;metric.append(v,labelEl);grid.append(metric);
      }
      card.append(grid);
      for(const text of [
        'Vùng khảo sát '+r+' km · '+fmt(S.pois)+' điểm tiện ích ghi nhận.',
        S.nearest?'Cơ sở cùng ngành gần nhất: '+S.nearest.name+' ('+fwNum(S.nearest.dist)+' km).':'Không tìm thấy cơ sở cùng ngành trong mẫu.',
        'Dân số cấp xã '+(S.ward||'—')+': '+(S.wardPop!==null?fmt(S.wardPop)+' người':'chưa có')+' (bối cảnh, không phải dân số trong vùng tròn).'
      ]){const p=document.createElement('p');p.className='note';p.textContent=text;card.append(p);}
    }
    cards.append(card);
  }

  // bảng so sánh
  const tbl = $('ab-table'); tbl.replaceChildren();
  if (A || B) {
    const rows = [
      ['Bán kính khảo sát', r + ' km', r + ' km'],
      ['Diện tích vòng tròn (πr²)', abFmtArea((A || {}).area || Math.PI * r * r), abFmtArea((B || {}).area || Math.PI * r * r)],
      ['POI trong vòng', A ? fmt(A.pois) : '—', B ? fmt(B.pois) : '—'],
      ['Điểm nguồn khách (chỉ báo)', A ? fmt(A.indicators) : '—', B ? fmt(B.indicators) : '—'],
      ['Tiện ích hỗ trợ', A ? fmt(A.support) : '—', B ? fmt(B.support) : '—'],
      [directLabel211(), A ? fmt(A.direct) : '—', B ? fmt(B.direct) : '—'],
      ['Có thể thay thế (ứng viên gián tiếp)', A ? fineFmt211(A.indirect) : '—', B ? fineFmt211(B.indirect) : '—'],
      ['Cùng ngành chưa phân loại cạnh tranh', A ? fineFmt211(A.unclassified) : '—', B ? fineFmt211(B.unclassified) : '—'],
      ['Mật độ đối thủ (điểm/km²)', A ? fwNum(A.density) : '—', B ? fwNum(B.density) : '—'],
      ['Khoảng cách tới đối thủ gần nhất', A && A.nearest ? fwNum(A.nearest.dist) + ' km' : (A ? 'Không tìm thấy trong mẫu' : '—'), B && B.nearest ? fwNum(B.nearest.dist) + ' km' : (B ? 'Không tìm thấy trong mẫu' : '—')],
    ];
    tbl.append(makeTable(['Chỉ số', 'A' + (project.centers.a ? ' · ' + (project.centers.a.ward || '') : ''), 'B' + (project.centers.b ? ' · ' + (project.centers.b.ward || '') : '')], rows));
  }

  // Disjoint rings: totals reconcile to each location, never add POI & business mechanically.
  const rings = $('ab-rings'); rings.replaceChildren();
  for (const [key,S] of [['A',A],['B',B]]) {
    if(!S)continue;
    const h=document.createElement('h4');h.textContent='Phân bố theo khoảng cách — '+key;rings.append(h,ringTable211(S));
  }
  if(A||B){const note=document.createElement('p');note.className='note';note.textContent='Dấu —: chưa chọn loại hình để tách cạnh tranh. Các khoảng không chồng lặp. POI có thể đồng thời là điểm nguồn khách hoặc tiện ích; không cộng các cột thành tổng đối tượng. Khoảng cách đường chim bay.';rings.append(note);}
  // danh sách gần nhất
  const list = $('ab-list'); list.replaceChildren();
  for (const [key, S] of [['A', A], ['B', B]]) {
    if (!S) continue;
    const h = document.createElement('h4'); h.textContent = 'Gần nhất quanh ' + key + ' (cùng ngành "' + projectIndustry().short + '")'; list.append(h);
    if (!S.list.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Không tìm thấy trong mẫu — không có nghĩa là không có đối thủ ngoài thực tế.'; list.append(p); continue; }
    for (const d of S.list) {
      const row = document.createElement('div'); row.className = 'ab-item';
      const b = document.createElement('b'); b.textContent = d.name;
      const s = document.createElement('span'); s.textContent = d.type + ' · ' + fwNum(d.dist) + ' km';
      row.append(b, s); list.append(row);
    }
  }

  $('ab-note').textContent = 'Khoảng cách là đường chim bay (Haversine). Mật độ tính trên diện tích hình tròn πr² — nếu vùng tròn cắt biển hoặc ra ngoài địa bàn, mẫu số vẫn là diện tích hình tròn, không phải diện tích đất. Không cộng dân số xã chỉ vì vòng tròn cắt qua xã. Hai vị trí dùng cùng ngành và bán kính. Gộp theo ID nguồn và liên kết OSM xác định; vẫn có thể trùng ngoài những liên kết đã biết. Cùng loại và có thể thay thế là chỉ báo theo phân loại nguồn, chưa xác minh cạnh tranh thực tế. Khi không chọn loại cụ thể, chỉ đếm cùng ngành; không suy diễn điểm 0 thành không có cạnh tranh. Dữ liệu phân tích V21.1, nguồn 2026-12.';
  const btn = $('ab-from-shortlist');
  if (btn) { btn.disabled = project.shortlist.length < 2; btn.textContent = 'Dùng hai địa bàn đã lưu'+(project.shortlist.length>=2?' (A/B)':''); }
  const st = $('ab-status');
  if (st) st.textContent = (project.centers.a ? 'A: ' + (project.centers.a.label || 'đã đặt') : 'A: chưa đặt') + ' · ' + (project.centers.b ? 'B: ' + (project.centers.b.label || 'đã đặt') : 'B: chưa đặt') + (abState.picking ? (' · đang chọn vị trí ' + abState.picking.toUpperCase() + ', bấm lên bản đồ') : '');
  if(typeof uxRefresh==='function')uxRefresh();
}

function abInit() {
  if (!$('ab-radius')) return;
  if ($('ab-radius')) { $('ab-radius').value = String(abRadius()); $('ab-radius').onchange = () => { project.centers.radius = Number($('ab-radius').value); projectSave(); abRefresh(); }; }
  $('ab-pick-a').onclick = () => { abState.picking = abState.picking === 'a' ? null : 'a'; abRefresh(); if (typeof msg === 'function') msg; };
  $('ab-pick-b').onclick = () => { abState.picking = abState.picking === 'b' ? null : 'b'; abRefresh(); };
  $('ab-clear').onclick = () => { project.centers.a = null; project.centers.b = null; abState.picking = null; projectSave(); abRefresh(); };
  const btn = $('ab-from-shortlist');
  if (btn) btn.onclick = () => {
    const sl = project.shortlist; if (sl.length < 2) return;
    const mk = (code) => {
      const c = (typeof recHotspot === 'function' ? recHotspot(code) : null) || (typeof recCentroidOf === 'function' ? recCentroidOf(code) : null);
      if (!c) return null;
      const w = recPool().get(String(code));
      return { lon: c[0], lat: c[1], ward: w ? w.name : '', label: w ? w.name : code };
    };
    project.centers.a = mk(sl[0].code); project.centers.b = mk(sl[1].code);
    projectSave(); abRefresh();
  };
  abRefresh();
}
