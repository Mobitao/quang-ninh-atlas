'use strict';
/* ===== v13/v14 · finance.js — TÀI CHÍNH MẶT BẰNG: doanh thu, chi phí, hòa vốn, 3 kịch bản, 2–3 mặt bằng =====
   Công thức theo đặc tả 6.2: DT = P×Q; CP = FC + VC×Q; KQ = (P−VC)×Q − FC; SL hòa vốn = ceil(FC/(P−VC)). */
var FIN_SITE_FIELDS = [
  ['name', 'Tên mặt bằng', 'text'], ['area', 'Diện tích (m²)', 'number'], ['rent', 'Giá thuê/tháng (VNĐ)', 'number'],
  ['repair', 'Sửa chữa ban đầu (VNĐ)', 'number'], ['equip', 'Thiết bị ban đầu (VNĐ)', 'number'],
  ['staff', 'Nhân viên/tháng (VNĐ)', 'number'], ['other', 'Vận hành khác/tháng (VNĐ)', 'number'],
];
var FIN_DEFAULT_SITES = [
  { name: 'Mặt bằng A', area: 50, rent: 10000000, repair: 50000000, equip: 40000000, staff: 15000000, other: 5000000 },
  { name: 'Mặt bằng B', area: 80, rent: 15000000, repair: 70000000, equip: 60000000, staff: 18000000, other: 7000000 },
];

function finNum(v, label, opts) {
  const o = opts || {};
  if (v === '' || v === null || v === undefined) return { ok: false, msg: label + ': không được để trống.' };
  const x = Number(v);
  if (!Number.isFinite(x)) return { ok: false, msg: label + ': không phải số hợp lệ.' };
  if (o.gt ? !(x > 0) : x < 0) return { ok: false, msg: label + ': phải ' + (o.gt ? 'lớn hơn 0' : 'không âm') + '.' };
  if (o.int && Math.abs(x - Math.round(x)) > 1e-9) return { ok: false, msg: label + ': phải là số nguyên.' };
  return { ok: true, v: x };
}

function finCalc(site, params) {
  const errs = [];
  const g = (v, label, opts) => { const r = finNum(v, label, opts); if (!r.ok) { errs.push(r.msg); return NaN; } return r.v; };
  const rent = g(site.rent, 'Giá thuê/tháng');
  const staff = g(site.staff, 'Nhân viên/tháng');
  const other = g(site.other, 'Vận hành khác/tháng');
  const area = g(site.area, 'Diện tích');
  const repair = g(site.repair, 'Sửa chữa ban đầu');
  const equip = g(site.equip, 'Thiết bị ban đầu');
  const P = g(params.price, 'Giá bán P', { gt: true });
  const VC = g(params.vc, 'Biến phí VC');
  const days = g(params.days, 'Số ngày mở cửa/tháng', { gt: true, int: true });
  if(Number.isFinite(days)&&days>31)errs.push('Số ngày mở cửa/tháng không được vượt quá 31.');
  const q = {};
  for (const k of ['low', 'mid', 'high']) q[k] = g(params.q ? params.q[k] : NaN, 'Sản lượng kịch bản ' + k,{int:true});
  if(q.low>q.mid||q.mid>q.high)errs.push('Sản lượng phải theo thứ tự thấp, trung bình, cao.');
  if (Number.isFinite(P) && Number.isFinite(VC) && P <= VC) errs.push('Giá bán P (' + fmt(P) + ') phải lớn hơn biến phí VC (' + fmt(VC) + ') — với P ≤ VC không có mức hòa vốn dương theo công thức.');
  if (errs.length) return { ok: false, errs };
  const FC = rent + staff + other;
  const unitMargin = P - VC;
  const BEU = Math.ceil(FC / unitMargin);
  const BErev = BEU * P;
  const BEday = Math.ceil(BEU / days);
  const scen = ['low', 'mid', 'high'].map(k => { const Q = q[k]; const rev = P * Q; const cost = FC + VC * Q; return { key: k, Q, rev, cost, profit: rev - cost }; });
  return { ok: true, errs: [], FC, unitMargin, BEU, BErev, BEday, invest: repair + equip, area, scen, name: site.name || '' };
}

function finModel() {
  if (!project.finance) project.finance = {};
  const f = project.finance;
  if (!Array.isArray(f.sites) || !f.sites.length) {f.sites = FIN_DEFAULT_SITES.map(s => Object.assign({}, s));f.inputStatus='example';}
  if (!f.q) f.q = { low: 900, mid: 1500, high: 2100 };
  return f;
}

function finRenderInputs() {
  const box = $('fin-sites'); if (!box) return;
  const f = finModel();
  box.replaceChildren();
  f.sites.forEach((s, i) => {
    const card = document.createElement('div'); card.className = 'fin-site';
    const h = document.createElement('h4'); h.textContent = s.name || ('Mặt bằng ' + String.fromCharCode(65 + i)); card.append(h);
    const grid = document.createElement('div'); grid.className = 'fin-grid';
    for (const [key, label, type] of FIN_SITE_FIELDS) {

      const wrap = document.createElement('label'); wrap.className = 'fin-field';
      wrap.textContent = label;
      const inp = document.createElement('input'); inp.className = 'field'; inp.id = 'fin-s-' + i + '-' + key;
      inp.type = type === 'number' ? 'number' : 'text';
      if (type === 'number') { inp.min = '0'; inp.step = 'any'; }
      inp.value = s[key] === undefined || s[key] === null ? '' : s[key];
      inp.oninput = () => { f.sites[i][key] = inp.value; if(f.inputStatus!=='user')f.inputStatus='mixed'; if(key==='name')h.textContent=inp.value||('Mặt bằng '+String.fromCharCode(65+i)); projectSave(); finRefresh(); };
      wrap.append(inp); grid.append(wrap);
    }
    card.append(grid);
    if (f.sites.length > 2) {
      const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'btn small'; rm.textContent = 'Bỏ mặt bằng này';
      rm.onclick = () => { f.sites.splice(i, 1); projectSave(); finRenderInputs(); finRefresh(); };
      const row = document.createElement('div'); row.className = 'button-row'; row.append(rm); card.append(row);
    }
    box.append(card);
  });
  const add = $('fin-add'); if (add) add.disabled = f.sites.length >= 3;
}

function finReadShared() {
  const f = finModel();
  f.price = $('fin-price').value; f.vc = $('fin-vc').value; f.days = $('fin-days').value;
  f.q = { low: $('fin-qlow').value, mid: $('fin-qmid').value, high: $('fin-qhigh').value };
  if(f.inputStatus!=='user')f.inputStatus='mixed';
  projectSave();
}

function finRefresh() {
  const out = $('fin-out'), msgBox = $('fin-msg');
  if (!out) return;
  const f = finModel();
  const params = { price: f.price, vc: f.vc, days: f.days, q: f.q };
  out.replaceChildren(); msgBox.replaceChildren();
  const results = [];
  f.sites.forEach((s, i) => {
    const r = finCalc(s, params);
    results.push(r);
    if (!r.ok) { const p = document.createElement('p'); p.className = 'note warn'; p.textContent = (s.name || ('Mặt bằng ' + String.fromCharCode(65 + i))) + ': ' + r.errs.join(' '); msgBox.append(p); }
  });
  const okRes = results.filter(r => r.ok);
  if (!okRes.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Nhập đủ thông tin mặt bằng và giả định để tính.'; out.append(p); return; }

  const cards=document.createElement('div');cards.className='fin-result-cards';
  for(const r of results){if(!r.ok)continue;const card=document.createElement('div');card.className='fin-result-card';const title=document.createElement('strong');title.textContent=r.name||'Mặt bằng';const big=document.createElement('b');big.textContent=fmt(r.BEday);const desc=document.createElement('span');desc.textContent='sản phẩm/ngày để hòa vốn';const foot=document.createElement('small');foot.textContent=fmt(r.BEU)+' sản phẩm/tháng · '+fmt(Math.round(r.BErev))+' đ/tháng';card.append(title,big,desc,foot);cards.append(card);}out.append(cards);
  // Bảng hòa vốn
  const rows = results.map((r, i) => {
    const nm = f.sites[i].name || ('Mặt bằng ' + String.fromCharCode(65 + i));
    if (!r.ok) return [nm, '—', '—', '—', '—', '—'];
    return [nm, fmt(Math.round(r.FC)), fmt(Math.round(r.invest)), fmt(r.BEU), fmt(Math.round(r.BErev)), fmt(r.BEday)];
  });
  out.append(makeTable(['Mặt bằng', 'Chi phí cố định/tháng', 'Đầu tư ban đầu', 'Sản lượng hòa vốn/tháng', 'Doanh thu hòa vốn', 'Tối thiểu sản phẩm/ngày'], rows));

  // Bảng 3 kịch bản
  for (let i = 0; i < results.length; i += 1) {
    const r = results[i]; if (!r.ok) continue;
    const h = document.createElement('h4'); h.textContent = (f.sites[i].name || ('Mặt bằng ' + String.fromCharCode(65 + i))) + ' — 3 kịch bản sản lượng';
    const sr = r.scen.map(x => [({ low: 'Thấp', mid: 'Trung bình', high: 'Cao' })[x.key], fmt(x.Q), fmt(Math.round(x.rev)), fmt(Math.round(x.cost)), (x.profit >= 0 ? '+' : '') + fmt(Math.round(x.profit))]);
    out.append(h, makeTable(['Kịch bản', 'Sản phẩm/tháng', 'Doanh thu', 'Chi phí kỳ', 'Kết quả kỳ'], sr));
  }

  // Chênh lệch giữa các mặt bằng
  if (okRes.length >= 2) {
    const a = okRes[0], b = okRes[1];
    const diff = b.BEU - a.BEU;
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = 'So với ' + (a.name || 'Mặt bằng A') + ', ' + (b.name || 'Mặt bằng B') + ' có sản lượng hòa vốn ' + (diff === 0 ? 'bằng nhau' : (diff > 0 ? 'cao hơn ' + fmt(diff) : 'thấp hơn ' + fmt(-diff))) + ' sản phẩm/tháng và cần ' + (b.BEday - a.BEday === 0 ? 'cùng số sản phẩm/ngày.' : Math.abs(b.BEday - a.BEday) + ' sản phẩm/ngày ' + (b.BEday > a.BEday ? 'nhiều hơn' : 'ít hơn') + '.');
    out.append(p);
  }
  const note = document.createElement('p'); note.className = 'note';
  note.textContent = 'Chưa tính thuế, khấu hao, lãi vay và các khoản chưa nhập. FC/tháng = thuê + nhân viên + vận hành khác; đầu tư ban đầu (sửa chữa + thiết bị) không cộng vào FC kỳ. Kịch bản là mô phỏng theo giả định người dùng nhập, không phải dự báo; sản lượng không suy ra từ dân số/POI.';
  out.append(note);
  if(typeof uxRefresh==='function')uxRefresh();
}

function finInit() {
  if (!$('fin-out')) return;
  const f = finModel();
  for (const [id, key] of [['fin-price', 'price'], ['fin-vc', 'vc'], ['fin-days', 'days']]) { const el = $(id); if (el) { el.value = f[key]; el.oninput = () => { finReadShared(); finRefresh(); }; } }
  for (const [id, k] of [['fin-qlow', 'low'], ['fin-qmid', 'mid'], ['fin-qhigh', 'high']]) { const el = $(id); if (el) { el.value = f.q[k]; el.oninput = () => { finReadShared(); finRefresh(); }; } }
  $('fin-add').onclick = () => { const fm = finModel(); if (fm.sites.length >= 3) return; fm.sites.push({ name: 'Mặt bằng ' + String.fromCharCode(65 + fm.sites.length), area: '', rent: '', repair: '', equip: '', staff: '', other: '' }); projectSave(); finRenderInputs(); finRefresh(); };
  finRenderInputs(); finRefresh();
}
