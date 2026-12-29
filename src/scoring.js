'use strict';
/* ===== v13 · scoring.js — Min–Max, chuẩn hóa trọng số, WSM, xử lý thiếu dữ liệu / không biến thiên =====
   Hàm thuần, không đụng DOM. Dùng bởi src/recommendation.js. */
const SCORE_CRITERIA = ['pop', 'density', 'transport', 'attraction', 'support'];

/* Chuẩn hóa trọng số về tổng 1. Trả lỗi nếu có trọng số âm/không hữu hạn hoặc tổng <= 0. */
function scoreWeights(rawWeights, criteria) {
  const keys = criteria || SCORE_CRITERIA;
  const w = {}; let sum = 0; const errors = [];
  for (const k of keys) {
    const v = rawWeights ? Number(rawWeights[k]) : NaN;
    if (rawWeights == null || rawWeights[k] === '' || rawWeights[k] === undefined) { errors.push('Thiếu trọng số cho "' + k + '".'); w[k] = 0; continue; }
    if (!Number.isFinite(v) || v < 0) { errors.push('Trọng số "' + k + '" không hợp lệ (phải là số không âm).'); w[k] = 0; continue; }
    w[k] = v; sum += v;
  }
  if (errors.length) return { ok: false, errors, w, sum };
  if (!(sum > 0)) { errors.push('Tổng trọng số phải lớn hơn 0 (hiện bằng 0) — không tính điểm.'); return { ok: false, errors, w, sum }; }
  const wOut = {}; for (const k of keys) wOut[k] = w[k] / sum;
  return { ok: true, errors: [], w: wOut, sum };
}

/* Điểm chuẩn hóa 0–100 trên cùng tập ứng viên. Tiêu chí max=min bị loại; giá trị thiếu/null giữ null (không thành 0). */
function scoreNormalize(rows, criteria) {
  const crit = criteria || SCORE_CRITERIA;
  const ranges = {}; const dropped = [];
  for (const c of crit) {
    const vals = rows.map(r => r.values[c]).filter(v => v !== null && v !== undefined && Number.isFinite(v));
    if (vals.length < 2) { dropped.push({ criterion: c, reason: vals.length === 0 ? 'không có dữ liệu' : 'chưa đủ dữ liệu để chuẩn hóa' }); continue; }
    const mn = Math.min(...vals), mx = Math.max(...vals);
    if (mx === mn) { dropped.push({ criterion: c, reason: 'không biến thiên (mọi đơn vị bằng nhau)' }); continue; }
    ranges[c] = { min: mn, max: mx };
  }
  const active = crit.filter(c => ranges[c]);
  const out = new Map();
  for (const r of rows) {
    const norm = {}; const missing = [];
    for (const c of crit) {
      if (!ranges[c]) continue;
      const v = r.values[c];
      if (v === null || v === undefined || !Number.isFinite(v)) { norm[c] = null; missing.push(c); continue; }
      norm[c] = 100 * (v - ranges[c].min) / (ranges[c].max - ranges[c].min);
    }
    out.set(r.key, { norm, missing });
  }
  return { out, active, dropped, ranges };
}

/* WSM: S_i = Σ w_j·N_ij. Đơn vị thiếu bất kỳ tiêu chí đang dùng → 'chưa đủ dữ liệu', không xếp hạng. */
function scoreWsm(rows, rawWeights, criteria) {
  const crit = criteria || SCORE_CRITERIA;
  const wr = scoreWeights(rawWeights, crit);
  if (!wr.ok) return { ok: false, errors: wr.errors, results: [], ranked: [], active: [], dropped: [], weights: {} };
  const positive=crit.filter(k=>wr.w[k]>0);const nm = scoreNormalize(rows, positive);
  const droppedIds = new Set(nm.dropped.map(d => d.criterion));
  const active = positive.filter(c => !droppedIds.has(c));
  if (!active.length) {
    return { ok: false, errors: ['Không còn tiêu chí nào phân biệt được các địa bàn (tất cả đều không biến thiên hoặc thiếu dữ liệu).'], results: [], ranked: [], active: [], dropped: nm.dropped, weights: {} };
  }
  let wsum = 0; for (const c of active) wsum += wr.w[c];
  const wAct = {}; for (const c of active) wAct[c] = wsum > 0 ? wr.w[c] / wsum : 0;
  if (!(wsum > 0)) return { ok: false, errors: ['Trọng số của các tiêu chí còn hiệu lực bằng 0 sau khi loại tiêu chí không biến thiên — không tính điểm.'], results: [], ranked: [], active, dropped: nm.dropped, weights: wAct };

  const results = [];
  for (const r of rows) {
    const { norm, missing } = nm.out.get(r.key);
    if (missing.length) {
      results.push({ key: r.key, code: r.code, name: r.name, score: null, parts: {}, norm, raw: r.values, missing, reason: 'chưa đủ dữ liệu: thiếu ' + missing.join(', ') });
      continue;
    }
    const parts = {}; let s = 0;
    for (const c of active) { const contrib = wAct[c] * norm[c]; parts[c] = contrib; s += contrib; }
    results.push({ key: r.key, code: r.code, name: r.name, score: Math.round(s * 100) / 100, parts, norm, raw: r.values, missing: [], active });
  }
  const ranked = results.filter(x => x.score !== null).sort((a, b) => (b.score - a.score) || String(a.code).localeCompare(String(b.code)));
  let rank = 0; let prev = null;
  ranked.forEach((x, i) => { if (prev === null || Math.abs(x.score - prev) > 1e-9) { rank = i + 1; prev = x.score; } x.rank = rank; });
  for (let i = 0; i < ranked.length; i += 1) {
    const samePrev = i > 0 && ranked[i].rank === ranked[i - 1].rank;
    const sameNext = i + 1 < ranked.length && ranked[i + 1].rank === ranked[i].rank;
    ranked[i].tie = samePrev || sameNext;
  }
  return {
    ok: true, errors: [], results, ranked, active, dropped: nm.dropped, weights: wAct, weightsNormalized: wr.w, ranges: nm.ranges,
    notes: nm.dropped.map(d => 'Đã loại tiêu chí "' + d.criterion + '" (' + d.reason + ') và chuẩn hóa lại trọng số các tiêu chí còn lại.'),
  };
}

/* Giải thích một đơn vị: yếu tố mạnh nhất / yếu nhất theo điểm đóng góp. */
function scoreExplain(item, labels) {
  if (!item || item.score === null || !item.active) return { top: [], weak: null };
  const parts = item.active.map(c => ({ c, label: (labels && labels[c]) || c, contrib: item.parts[c] === null ? 0 : item.parts[c] })).sort((a, b) => b.contrib - a.contrib);
  return { top: parts.slice(0, 2), weak: parts[parts.length - 1] };
}
