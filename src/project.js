'use strict';
/* ===== v13 · project.js — hồ sơ nghiên cứu dùng chung (ngành, phạm vi, trọng số, shortlist, tâm A/B, tài chính) =====
   Lưu localStorage có phiên bản; dùng chung giữa các trang; có nút xóa hồ sơ. */
const PROFILES = JSON.parse(document.getElementById('profiles').textContent);
const SOURCE_META = JSON.parse(document.getElementById('meta').textContent);
const PROJECT_KEY = 'qn_atlas_project_v18';

function projectDefault() {
  return {
    version: 13, industry: 'food', goal: '', scope: 'all',
    customWeights: false, weights: {},
    shortlist: [], simplePlaces: [], centers: { a: null, b: null, radius: 2 },
    finance: { price: 35000, vc: 15000, days: 30, q: { low: 900, mid: 1500, high: 2100 }, sites: [], inputStatus: 'example' },
    updated: null,
  };
}
var project = projectDefault();

function projectValid(p) { return !!(p && typeof p === 'object' && p.version === 13 && p.industry && PROFILES.industries[p.industry]); }

function projectLoad() {
  try {
    const s = localStorage.getItem(PROJECT_KEY);
    if (s) { const p = JSON.parse(s); if (projectValid(p)) project = Object.assign(projectDefault(), p, { centers: Object.assign({ a: null, b: null, radius: 2 }, p.centers || {}), finance: Object.assign(projectDefault().finance, p.finance || {}) }); }
  } catch (e) { /* môi trường không có localStorage */ }
  return project;
}
function projectSave() {
  project.updated = new Date().toISOString();
  try { localStorage.setItem(PROJECT_KEY, JSON.stringify(project)); } catch (e) { /* ignore */ }
  if(typeof uxRefresh==='function')uxRefresh();
  if(typeof simpleSetActiveNav==='function' && simpleState?.ready)simpleSetActiveNav();
}
function projectReset() {
  project = projectDefault();
  window.multiRestore19?.(); if(typeof fwInvalidate==="function"){fwState.start=null;fwInvalidate()}
  if(typeof simpleSetActiveNav==='function' && simpleState?.ready)simpleSetActiveNav();
  try { localStorage.removeItem(PROJECT_KEY); } catch (e) { /* ignore */ }
  try { localStorage.removeItem('qn_fw_start_v20'); localStorage.removeItem('qn_fw_stops_v1'); localStorage.removeItem('qn_fw_check_v2'); } catch (e) { /* ignore */ }
}

function projectIndustry() { return PROFILES.industries[project.industry] || PROFILES.industries.food; }
function projectWeights() {
  const ind = projectIndustry();
  if (project.customWeights && project.weights) {
    const w = {}; for (const c of SCORE_CRITERIA) w[c] = project.weights[c] === undefined ? ind.weights[c] : project.weights[c];
    return w;
  }
  return Object.assign({}, ind.weights);
}
function projectCriterionLabels() {
  const m = {}; for (const c of PROFILES.criteria) m[c.id] = c.name;
  return m;
}
function projectScopeLabel() {
  return { all: 'Toàn tỉnh (54 đơn vị cấp xã)', phuong: 'Chỉ các phường (30)', xa: 'Chỉ xã và đặc khu (24)' }[project.scope] || project.scope;
}
function projectShortlistAdd(code, name, score) {
  if (project.shortlist.some(x => String(x.code) === String(code))) return false;
  
  project.shortlist.push({ code: String(code), name: name || '', score: score == null ? null : score });
  projectSave(); return true;
}
function projectShortlistRemove(code) {
  project.shortlist = project.shortlist.filter(x => String(x.code) !== String(code));
  projectSave();
}
