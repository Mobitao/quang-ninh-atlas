'use strict';
/* ===== v13/v14 · report.js — BÁO CÁO TỔNG HỢP HỒ SƠ: 8 phần theo đặc tả 7.3, in/PDF và CSV an toàn ===== */
function repChecklistState() {
  try { const s = localStorage.getItem('qn_fw_check_v2'); if (s) { const a = JSON.parse(s); if (Array.isArray(a)) return a; } } catch (e) { /* ignore */ }
  return [false, false, false, false, false];
}
const REP_CHECKLIST = [
  'Xác minh vị trí, địa chỉ và diện tích mặt bằng',
  'Ghi nhận giá thuê, tiền đặt cọc và chi phí phát sinh',
  'Quan sát lưu lượng người qua lại theo thời gian; xác minh đối thủ trực tiếp và nhóm khách xuất hiện',
  'Kiểm tra đường vào, chỗ đỗ xe',
  'Ghi thông tin pháp lý cần kiểm chứng (checklist không phải xác nhận pháp lý)',
];

function repSection(title, nodes) {
  const sec = document.createElement('section'); sec.className = 'rep-sec';
  const h = document.createElement('h3'); h.textContent = title; sec.append(h);
  for (const n of nodes || []) if (n) sec.append(n);
  return sec;
}
function repP(text, cls) { const p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; return p; }
function repList(items) { const ul = document.createElement('ul'); ul.className = 'rep-list'; for (const t of items) { const li = document.createElement('li'); li.textContent = t; ul.append(li); } return ul; }

function repCollect() {
  const ind = projectIndustry();
  const res = recCompute();
  const r = abRadius();
  const A = project.centers.a ? abStats(project.centers.a, r) : null;
  const B = project.centers.b ? abStats(project.centers.b, r) : null;
  const fin = finModel();
  const finRes = fin.sites.map(s => finCalc(s, { price: fin.price, vc: fin.vc, days: fin.days, q: fin.q }));
  const stops = (typeof fwState !== 'undefined' && fwState.stops) ? fwState.stops : [];
  return { ind, res, A, B, r, fin, finRes, stops, check: repChecklistState() };
}

function repCsvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function repTable(headers, rows) { return makeTable(headers, rows, 'compare-table rep-table'); }

function repBuild() {
  const box = $('rep-body'); if (!box) return;
  box.replaceChildren();
  const C = repCollect();
  const labels = projectCriterionLabels();
  const ind = C.ind, res = C.res;

  // 1. Thông tin nghiên cứu
  const info = [
    ['Ngành / lĩnh vực', ind.name],
    ['Loại hình cụ thể',project.sub18||'Tất cả loại hình trong ngành'],
    ['Mục tiêu nghiên cứu', (project.goal || '').trim() || '(chưa nhập — thêm ở ô phía trên)'],
    ['Phạm vi', projectScopeLabel()],
    ['Ngày lập', new Date().toLocaleString('vi-VN')],
    ['Dữ liệu kinh doanh', fmt(raw.companies.features.length)+' điểm phân tích sau hợp nhất '+Object.keys(raw.aliasMap).length+' bản ghi nguồn trùng'],
    ['Sản phẩm', SOURCE_META.product],
  ];
  box.append(repSection('1. Thông tin nghiên cứu', [repTable(['Nội dung', 'Giá trị'], info)]));

  // 2. Phương pháp
  const wTxt = res.ok ? res.active.map(c => labels[c] + ' ' + Math.round(res.weights[c] * 100) + '%').join(' · ') : '(chưa tính được — xem lỗi ở phần Kết quả GIS)';
  box.append(repSection('2. Phương pháp', [
    repP('Đánh giá đa tiêu chí (MCDA): chuẩn hóa Min–Max 0–100 trên chính tập ứng viên đang lọc, sau đó cộng có trọng số (WSM): N = 100·(x − min)/(max − min); S = Σ w·N với Σw = 100%. Tiêu chí không biến thiên bị loại và trọng số được chuẩn hóa lại.'),
    repP('Tiêu chí và trọng số đang dùng: ' + wTxt + '.'),
    repP('Mật độ dân số và giao thông dùng diện tích thuộc tính; diện tích hình học chỉ dùng kiểm tra độ nhạy. Trọng số là cấu hình khởi tạo để thử độ nhạy, chưa kiểm định bằng kết quả kinh doanh; điểm là tương đối, không phải xác suất thành công hay dự báo lợi nhuận.'),
    repP('Chỉ báo cạnh tranh: cùng loại/ngành trên 1.000 dân cấp xã được tính riêng với MCDA; phân loại theo tag nguồn, có thể thay thế chỉ là ứng viên gián tiếp, nhóm chưa phân loại không được tính là đối thủ xác nhận. Không chọn loại cụ thể thì chỉ có tổng cùng ngành. Dân số không đại diện lượng khách du lịch.'),
    repP('Phân tích thị trường: hai tâm A/B cùng bán kính ' + C.r + ' km, khoảng cách Haversine (đường chim bay), diện tích hình tròn πr²; mật độ tính trên diện tích hình tròn, không phải diện tích đất.'),
  ]));

  // 3. Kết quả GIS
  const r3 = [];
  if (res.ok && res.ranked.length) {
    r3.push(repTable(['Hạng', 'Xã, phường', 'Điểm tổng hợp', ...res.active.map(c => labels[c])], res.ranked.slice(0, 10).map(r => [r.rank + (r.tie ? '=' : ''), r.name, fwNum(r.score), ...res.active.map(c => fwNum(r.norm[c]))])));
    r3.push(repTable(['Địa bàn',directLabel211(),'Có thể thay thế','Chưa phân loại','Điểm/1.000 dân'],res.ranked.slice(0,10).map(r=>{const p=pressure211(r.code);return [r.name,p.direct,fineFmt211(p.indirect),fineFmt211(p.unclassified),pressureText211(p)]})));
    r3.push(repP('Chỉ báo cạnh tranh trong mẫu, không sử dụng để thay đổi điểm MCDA; * địa bàn không có mẫu cơ sở.','note'));
    r3.push(repP('Chuẩn hóa trên ' + res.ranked.length + ' đơn vị trong phạm vi "' + projectScopeLabel() + '". Điểm thành phần là điểm 0–100 sau chuẩn hóa; điểm tổng hợp đã nhân trọng số.', 'note'));
    if (res.ranked[0]) {
      const top = res.ranked[0];
      r3.push(repP('Đứng đầu bảng: ' + top.name + ' (' + fwNum(top.score) + ' điểm). ' + (res.ranked[1] ? ('Kế tiếp: ' + res.ranked[1].name + ' (' + fwNum(res.ranked[1].score) + ').') : '') + ' Thứ hạng có thể thay đổi khi đổi trọng số hoặc phạm vi.', 'note'));
    }
    for (const n of (res.notes || [])) r3.push(repP(n, 'note'));
  } else {
    r3.push(repP('Chưa có bảng xếp hạng hợp lệ: ' + (res.errors || ['không có ứng viên']).join(' '), 'note'));
  }
  if (project.shortlist.length) {
    r3.push(repP('Danh sách rút gọn: ' + project.shortlist.map((s, i) => String(i+1) + '. ' + (s.name || s.code) + (s.score === null ? '' : ' (' + fwNum(s.score) + ' điểm)')).join('; ') + '.', 'note'));
  } else r3.push(repP('Chưa có danh sách rút gọn.', 'note'));
  box.append(repSection('3. Kết quả GIS — xếp hạng địa bàn', r3));

  // 4. So sánh
  const r4 = [];
  const latest=multiData19(project.lastAreas||[]);
  if(latest) r4.push(repTable(...areaGrid19(latest)));
  else r4.push(repP('Chưa có kết quả so sánh khu vực.', 'note'));
  if (C.A || C.B) {
    r4.push(repTable(['Chỉ số (bán kính ' + C.r + ' km)', 'A', 'B'], [
      ['Tâm', project.centers.a ? (project.centers.a.label || '') : '—', project.centers.b ? (project.centers.b.label || '') : '—'],
      ['POI trong vòng', C.A ? fmt(C.A.pois) : '—', C.B ? fmt(C.B.pois) : '—'],
      ['Điểm nguồn khách (chỉ báo)', C.A ? fmt(C.A.indicators) : '—', C.B ? fmt(C.B.indicators) : '—'],
      [directLabel211(), C.A ? fmt(C.A.direct) : '—', C.B ? fmt(C.B.direct) : '—'],
      ['Có thể thay thế', C.A ? fineFmt211(C.A.indirect) : '—', C.B ? fineFmt211(C.B.indirect) : '—'],
      ['Cùng ngành chưa phân loại', C.A ? fineFmt211(C.A.unclassified) : '—', C.B ? fineFmt211(C.B.unclassified) : '—'],
      ['Mật độ đối thủ (điểm/km²)', C.A ? fwNum(C.A.density) : '—', C.B ? fwNum(C.B.density) : '—'],
    ]));
  } else r4.push(repP('Chưa đặt tâm A/B.', 'note'));
  box.append(repSection('4. So sánh địa bàn và hai tâm A/B', r4));

  // 5. Thị trường
  const r5 = [];
  for (const [k, S] of [['A', C.A], ['B', C.B]]) {
    if (!S) continue;
    r5.push(repP('Tâm ' + k + ': ' + (S.ward || '—') + ' · ' + fmt(S.pois) + ' POI · ' + fmt(S.indicators) + ' điểm nguồn khách · ' + fmt(S.support) + ' tiện ích hỗ trợ · bản ghi cùng ngành ' + fmt(S.direct) + ' (mật độ ' + fwNum(S.density) + ' điểm/km²)' + (S.nearest ? (' · gần nhất ' + S.nearest.name + ' ' + fwNum(S.nearest.dist) + ' km') : ' · không tìm thấy đối thủ trong mẫu') + '.'));
    if (S.rings && S.rings.length) r5.push(repP('Phân bố thị trường theo khoảng cách (km) — '+k,'note'),repTable(['Khoảng km',directLabel211(),'Có thể thay thế','Chưa phân loại','POI','Nguồn khách','Hỗ trợ'],S.rings.map(x=>[number2(x.lo)+'–'+number2(x.hi),x.n,fineFmt211(x.related),fineFmt211(x.unclassified),x.pois,x.indicators,x.support])));
    if (S.wardPop !== null) r5.push(repP('Dân số cấp xã chứa tâm: ' + fmt(S.wardPop) + ' người — chỉ là bối cảnh, không phải dân số trong vùng tròn.', 'note'));
  }
  if (!r5.length) r5.push(repP('Chưa có dữ liệu A/B.', 'note'));
  box.append(repSection('5. Thị trường: chỉ báo khách hàng và cạnh tranh', r5));

  // 6. Tài chính
  const r6 = [];
  const f = C.fin;
  r6.push(repP(f.inputStatus==='user'?'Thông số do người dùng nhập, chưa được hệ thống kiểm chứng.':'CẢNH BÁO: Thông số tài chính có thể chứa dữ liệu minh họa mặc định; không phải báo giá mặt bằng Quảng Ninh.','note'));
  if (C.finRes.some(x => x.ok)) {
    r6.push(repTable(['Mặt bằng', 'FC/tháng', 'Đầu tư ban đầu', 'Hòa vốn (SP/tháng)', 'DT hòa vốn', 'SP/ngày tối thiểu'], C.finRes.map((x, i) => x.ok ? [f.sites[i].name || ('Mặt bằng ' + String(i+1)), fmt(Math.round(x.FC)), fmt(Math.round(x.invest)), fmt(x.BEU), fmt(Math.round(x.BErev)), fmt(x.BEday)] : [f.sites[i].name || '—', '—', '—', '—', '—', '—'])));
    const valid = C.finRes.filter(x => x.ok);
    if (valid.length) {
      const s0 = valid[0];
      r6.push(repP('Giả định chung: P = ' + fmt(Number(f.price)) + ' đ, VC = ' + fmt(Number(f.vc)) + ' đ, ' + f.days + ' ngày/tháng; sản lượng kịch bản ' + f.q.low + ' / ' + f.q.mid + ' / ' + f.q.high + ' sản phẩm/tháng. Kết quả ' + s0.name + ': ' + s0.scen.map(x => ({ low: 'thấp', mid: 'trung bình', high: 'cao' })[x.key] + ' ' + fmt(Math.round(x.profit)) + ' đ').join('; ') + '.'));
    }
    r6.push(repP('Chưa tính thuế, khấu hao, lãi vay và các khoản chưa nhập. Kịch bản là mô phỏng theo giả định người dùng, không phải dự báo.', 'note'));
  } else r6.push(repP('Chưa có kết quả tài chính hợp lệ (nhập thiếu hoặc dữ liệu không hợp lệ).', 'note'));
  box.append(repSection('6. Tài chính và so sánh mặt bằng', r6));

  // 7. Thực địa
  const r7 = [];
  if (C.stops.length) {
    const route=fwState.route, st=fwStats();
    r7.push(repP('Xuất phát: '+(fwState.start?.name||'Chưa chọn')));
    const rows=C.stops.map((s,i)=>{const l=route?.legs[i];return [i+1,s.name,s.ward||'',s.done?'đã':'chưa',l?fwNum(l.distance/1000):'—',l?fwDuration(l.duration):'—',noteTxt(s)];});
    r7.push(repTable(['STT','Điểm','Xã, phường','Đã khảo sát','Km chặng','Thời gian dự kiến','Ghi chú'],rows));
    r7.push(repP('Tổng '+C.stops.length+' điểm · '+(st.km==null?'Chưa tính lộ trình.':fwNum(st.km)+' km · '+fwDuration(route.duration)+' (ô tô, OSRM / OpenStreetMap; không phải thời gian thực).'),'note'));
  } else r7.push(repP('Chưa có điểm khảo sát.', 'note'));
  r7.push(repList(REP_CHECKLIST.map((t, i) => (C.check[i] ? '☑ ' : '☐ ') + t)));
  box.append(repSection('7. Kế hoạch khảo sát và checklist', r7));

  // 8. Hạn chế
  const r8 = SOURCE_META.datasets.map(d => d.name+' · '+d.source+' · '+d.period+' · '+d.license+': '+d.limits);
  for (const t of SOURCE_META.method_notes) r8.push(t);
  r8.push('Trọng số và điểm phù hợp ngành chưa được kiểm định; kết quả chỉ hỗ trợ ra quyết định, không thay thế khảo sát thực địa và tư vấn chuyên môn.');
  box.append(repSection('8. Hạn chế, nguồn và dữ liệu cần kiểm chứng', [repList(r8)]));
}

function noteTxt(s) { return (s.note || '').replace(/"/g, "'"); }

function repCsvText() {
  const C = repCollect(); const labels = projectCriterionLabels();
  const rows = [['Phan', 'Chi_tieu', 'Gia_tri']];
  rows.push(['Thong tin', 'Nganh', C.ind.name]);
  rows.push(['Thong tin','Loai hinh',project.sub18||'Tat ca trong nganh']);
  rows.push(['Thong tin','So diem kinh doanh phan tich',raw.companies.features.length]);
  rows.push(['Thong tin', 'Muc tieu', (project.goal || '').trim()]);
  rows.push(['Thong tin', 'Pham vi', projectScopeLabel()]);
  rows.push(['Thong tin', 'Ngay lap', new Date().toISOString()]);
  rows.push(['Phuong phap', 'Trong so', C.res.ok ? C.res.active.map(c => labels[c] + ' ' + Math.round(C.res.weights[c] * 100) + '%').join('; ') : '']);
  if (C.res.ok) for (const r of C.res.ranked.slice(0, 15)) {
    rows.push(['Xep hang','#'+r.rank+' '+r.name,fwNum(r.score)]);
    const p=pressure211(r.code);rows.push(['Canh tranh',r.name+' · '+directLabel211(),p.direct],['Canh tranh',r.name+' · co the thay the',fineValue211(p.indirect)],['Canh tranh',r.name+' · chua phan loai',fineValue211(p.unclassified)],['Canh tranh',r.name+' · diem/1000 dan',p.per1000],['Canh tranh',r.name+' · co mau co so',p.hasBusinessSample?1:0]);
  }
  const latest21=multiData19(project.lastAreas||[]);
  if(latest21){const [heads,items]=areaGrid19(latest21,false);for(const row of items)for(let i=1;i<heads.length;i++)rows.push(['So sánh gần nhất',row[0]+' · '+heads[i],row[i]]);}
  for (const s of project.shortlist) rows.push(['Rut gon', s.name || s.code, s.score === null ? '' : fwNum(s.score)]);
  for (const [k, S] of [['A', C.A], ['B', C.B]]) if (S) {
    rows.push(['Thi truong', 'Tam ' + k + ' - ban kinh', C.r + ' km']);
    rows.push(['Thi truong', 'Tam ' + k + ' - POI', S.pois]);
    rows.push(['Thi truong', 'Tam ' + k + ' - nguon khach', S.indicators]);
    rows.push(['Thi truong','Tam '+k+' - '+directLabel211(),S.direct]);
    rows.push(['Thi truong','Tam '+k+' - co the thay the',fineValue211(S.indirect)],['Thi truong','Tam '+k+' - chua phan loai',fineValue211(S.unclassified)]);
    for(const x of S.rings){const label='Tam '+k+' · '+x.lo+'–'+x.hi+' km';for(const [n,v] of [[directLabel211(),x.n],['Co the thay the',fineValue211(x.related)],['Chua phan loai',fineValue211(x.unclassified)],['POI',x.pois],['Nguon khach',x.indicators],['Ho tro',x.support]])rows.push(['Phan bo theo khoang cach',label+' · '+n,v]);}
    rows.push(['Thi truong', 'Tam ' + k + ' - mat do', fwNum(S.density)]);
  }
  rows.push(['Tai chinh','Nguon gia dinh',C.fin.inputStatus==='user'?'Nguoi dung nhap - chua kiem chung':'Co the chua du lieu minh hoa - khong phai bao gia']);
  C.finRes.forEach((x, i) => { if (x.ok) { const nm = C.fin.sites[i].name || ('Mat bang ' + i); rows.push(['Tai chinh', nm + ' - hoa von SP/thang', x.BEU]); rows.push(['Tai chinh', nm + ' - SP/ngay', x.BEday]); } });
  if(fwState.start)rows.push(['Ke hoach khao sat','Xuat phat',fwState.start.name]);
  C.stops.forEach((s,i)=>{const l=fwState.route?.legs[i];rows.push(['Ke hoach khao sat',(i+1)+'. '+s.name,(s.done?'da khao sat':'chua')+'; '+(s.note||'')+(l?'; '+fwNum(l.distance/1000)+' km; '+fwDuration(l.duration)+' (OSRM)':' ; chua tinh lo trinh')]);});
  REP_CHECKLIST.forEach((t, i) => rows.push(['Checklist', t, C.check[i] ? 'xong' : 'chua']));
  return '\ufeff' + rows.map(r => r.map(repCsvCell).join(',')).join('\r\n');
}

function repRefresh() { if ($('rep-body')) repBuild(); }

function repInit() {
  if (!$('rep-body')) return;
  const goal = $('rep-goal');
  if (goal) { goal.value = project.goal || ''; goal.oninput = () => { project.goal = goal.value; projectSave(); repBuild(); }; }
  $('rep-print').onclick = () => {
    repBuild();
    const pr = $('print-report'); if (!pr) return;
    pr.replaceChildren();
    const h = document.createElement('h1'); h.textContent = 'Báo cáo nghiên cứu thị trường — ' + projectIndustry().name; pr.append(h);
    for (const n of [...$('rep-body').children]) pr.append(typeof n.cloneNode === 'function' ? n.cloneNode(true) : n);
    const p = document.createElement('p'); p.className = 'print-note'; p.textContent = 'Xuất từ Quảng Ninh Atlas · Số liệu tĩnh tại thời điểm in; trọng số, giả định tài chính và dữ liệu người dùng nhập do người dùng đặt.'; pr.append(p);
    if(typeof preparePrintableTables==='function')preparePrintableTables(pr);
    try { window.print(); } catch (e) { /* ignore */ }
  };
  $('rep-csv').onclick = () => {
    try {
      const blob = new Blob([repCsvText()], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bao_cao_nghien_cuu_quang_ninh.csv';
      document.body.append(a); a.click(); a.remove();
      if ($('rep-status')) $('rep-status').textContent = 'Đã tạo CSV UTF-8 (có BOM, chống công thức). Kiểm tra thư mục Downloads.';
    } catch (e) { if ($('rep-status')) $('rep-status').textContent = 'Không tạo được CSV trong môi trường này.'; }
  };
  $('rep-reset').onclick = () => {
    projectReset();
    if (typeof recFillWeightsInputs === 'function') recFillWeightsInputs();
    if (typeof recRefresh === 'function') recRefresh();
    if (typeof abRefresh === 'function') abRefresh();
    if (typeof finInit === 'function') finInit();
    if (typeof fwClear === 'function') fwClear();
    if(document.querySelectorAll){for(const el of document.querySelectorAll('#fw-checklist input[type=checkbox]')){if(el&&el.parentNode)el.checked=false;}}
    if (goal) goal.value = '';
    repBuild();
    if ($('rep-status')) $('rep-status').textContent = 'Đã xóa hồ sơ (ngành, trọng số, danh sách rút gọn, tâm A/B, tài chính, thực địa).';
  };
  repBuild();
}

function repOnTab(on) { if (on) {if($('rep-goal'))$('rep-goal').value=project.goal||'';repRefresh();} }

/* ===== v13 boot: khoi tao sau khi moi hang so cua cac module da co gia tri ===== */
function v13Boot() {
  pagesLoaded = true;
  recInit();
  abInit();
  finInit();
  repInit();
  ovRender();
  setPage(activePage || 'overview');
}
if (document.getElementById && document.getElementById('pagenav')) v13Boot();
