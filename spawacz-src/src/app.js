import { PROFILES, CATEGORIES, byId, groups, kgPerM, width2d } from './profiles.js';
import { dist, mid, angDeg, distToSeg, segInter, rectPts, bbox, dimGeom, cutList, stockPlan, weldSummary, totals, toDXF, WELD_KINDS, weldLabel } from './geom.js';
import { createView3D } from './view3d.js';
import { recognizeSketch } from './sketch.js';

const DEMO = typeof __DEMO__ !== 'undefined' && __DEMO__;
const APP = 'CCTVG Spawacz CAD';
const $ = id => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
export function toast(t, ms = 2600) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), ms); }

/* ================= STAN ================= */
const blankDoc = () => ({ app: APP, version: 1, name: 'Nowy projekt', client: '', author: '', entities: [], underlay: null, created: new Date().toISOString() });
let doc = blankDoc();
const st = {
  tool: 'select', pts: [], cursor: { x: 0, y: 0 }, snapPt: null, snapKind: '', sel: new Set(),
  view: { ox: 0, oy: 0, s: 0.25, rot: 0 }, grid: true, snap: true, ortho: false, theme: localStorage.getItem('sp_theme') || 'light',
  profile: localStorage.getItem('sp_profile') || 'zamkniety-40x40x3', plate: 5, weld: { kind: 'pachwinowa', a: 4, around: true, site: false },
  mode: '2d', drag: null, box: null, dirty: false
};
const hist = { undo: [], redo: [] };
function snapshot() { hist.undo.push(JSON.stringify(doc.entities)); if (hist.undo.length > 300) hist.undo.shift(); hist.redo = []; st.dirty = true; }
function undo() { if (!hist.undo.length) return; hist.redo.push(JSON.stringify(doc.entities)); doc.entities = JSON.parse(hist.undo.pop()); st.sel.clear(); changed(); }
function redo() { if (!hist.redo.length) return; hist.undo.push(JSON.stringify(doc.entities)); doc.entities = JSON.parse(hist.redo.pop()); st.sel.clear(); changed(); }
const byEid = id => doc.entities.find(e => e.id === id);

/* ================= DOM ================= */
const cv = $('c2d'); let cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() { const r = cv.parentElement.getBoundingClientRect(); DPR = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px'; draw(); }
new ResizeObserver(resize).observe(cv.parentElement);
const v3 = createView3D($('v3d'), () => doc, () => st.theme);
$('v3d').addEventListener('pick3d', e => { const id = e.detail.id; if (!e.detail.add) st.sel.clear(); if (id) st.sel.has(id) ? st.sel.delete(id) : st.sel.add(id); selChanged(); });

/* ================= WIDOK 2D ================= */
function w2s(p) { const v = st.view, dx = p.x - v.ox, dy = p.y - v.oy, c = Math.cos(v.rot), s = Math.sin(v.rot); return { x: W / 2 + (dx * c - dy * s) * v.s, y: H / 2 - (dx * s + dy * c) * v.s }; }
function s2w(p) { const v = st.view, X = (p.x - W / 2) / v.s, Y = -(p.y - H / 2) / v.s, c = Math.cos(-v.rot), s = Math.sin(-v.rot); return { x: v.ox + X * c - Y * s, y: v.oy + X * s + Y * c }; }
function fit(ents = doc.entities) {
  const b = bbox(ents) || { x0: -1000, y0: -700, x1: 1000, y1: 700 };
  st.view.ox = (b.x0 + b.x1) / 2; st.view.oy = (b.y0 + b.y1) / 2;
  const w = Math.max(200, b.x1 - b.x0), h = Math.max(200, b.y1 - b.y0), c = Math.abs(Math.cos(st.view.rot)), s = Math.abs(Math.sin(st.view.rot));
  st.view.s = Math.min((W - 120) / (w * c + h * s), (H - 120) / (w * s + h * c)); draw();
}
const COL = () => st.theme === 'dark' ? { bg: '#0b0b0c', ink: '#f2f2f2', quiet: '#8a8a8a', grid: '#1d1d1f', grid2: '#2b2b2e', fill: '#1a1a1c', sel: '#f97316', snap: '#22c55e', dim: '#d4d4d4', weld: '#fbbf24' }
  : { bg: '#ffffff', ink: '#111111', quiet: '#6b7280', grid: '#f1f1f1', grid2: '#e2e2e2', fill: '#f1f2f4', sel: '#ea580c', snap: '#16a34a', dim: '#333333', weld: '#111111' };

let underlayImg = null;
function draw() {
  if (!W) return; const C = COL();
  cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.fillStyle = C.bg; cx.fillRect(0, 0, W, H);
  if (doc.underlay && underlayImg) {
    const u = doc.underlay, p = w2s({ x: u.x, y: u.y + u.h }); cx.save(); cx.globalAlpha = u.opacity ?? 0.45; cx.translate(p.x, p.y); cx.rotate(-st.view.rot); cx.drawImage(underlayImg, 0, 0, u.w * st.view.s, u.h * st.view.s); cx.restore();
  }
  if (st.grid) drawGrid(C);
  for (const e of doc.entities) drawEnt(e, st.sel.has(e.id) ? C.sel : null, C);
  drawPreview(C);
  if (st.box) { cx.save(); const a = st.box.a, b = st.box.b; cx.strokeStyle = C.sel; cx.setLineDash([5, 4]); cx.fillStyle = 'rgba(249,115,22,0.07)'; cx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); cx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); cx.restore(); }
  if (st.snapPt && st.tool !== 'select') drawSnap(C);
  if (DEMO) { cx.save(); cx.translate(W - 30, H - 30); cx.font = '800 64px Segoe UI, Arial'; cx.textAlign = 'right'; cx.fillStyle = st.theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; cx.fillText('DEMO', 0, 0); cx.restore(); }
  // strzałka północy / kąt obrotu
  if (st.view.rot) { cx.save(); cx.fillStyle = C.quiet; cx.font = '12px Segoe UI'; cx.fillText(`obrót widoku: ${fmt(st.view.rot * 180 / Math.PI, 0)}°`, 12, H - 12); cx.restore(); }
}
function drawGrid(C) {
  const s = st.view.s; let step = 10; while (step * s < 12) step *= step === 10 ? 10 : 10;
  const big = step * 10; const corners = [s2w({ x: 0, y: 0 }), s2w({ x: W, y: 0 }), s2w({ x: 0, y: H }), s2w({ x: W, y: H })];
  const x0 = Math.min(...corners.map(p => p.x)), x1 = Math.max(...corners.map(p => p.x)), y0 = Math.min(...corners.map(p => p.y)), y1 = Math.max(...corners.map(p => p.y));
  if ((x1 - x0) / step > 400) return;
  cx.lineWidth = 1;
  for (const [stp, col] of [[step, C.grid], [big, C.grid2]]) {
    cx.strokeStyle = col; cx.beginPath();
    for (let x = Math.floor(x0 / stp) * stp; x <= x1; x += stp) { const a = w2s({ x, y: y0 }), b = w2s({ x, y: y1 }); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); }
    for (let y = Math.floor(y0 / stp) * stp; y <= y1; y += stp) { const a = w2s({ x: x0, y }), b = w2s({ x: x1, y }); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); }
    cx.stroke();
  }
  const o = w2s({ x: 0, y: 0 }); cx.strokeStyle = C.quiet; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(o.x - 8, o.y); cx.lineTo(o.x + 8, o.y); cx.moveTo(o.x, o.y - 8); cx.lineTo(o.x, o.y + 8); cx.stroke();
}
function seg(a, b) { const p = w2s(a), q = w2s(b); cx.moveTo(p.x, p.y); cx.lineTo(q.x, q.y); }
function textAt(p, t, size, rotDeg = 0, color, align = 'center', base = 'bottom') {
  const s = w2s(p); cx.save(); cx.translate(s.x, s.y); let r = -(rotDeg * Math.PI / 180) - st.view.rot; while (r > Math.PI / 2) r -= Math.PI; while (r < -Math.PI / 2) r += Math.PI; cx.rotate(r);
  cx.font = `600 ${Math.max(9, Math.min(48, size))}px Segoe UI, Arial`; cx.textAlign = align; cx.textBaseline = base; cx.fillStyle = color; cx.fillText(t, 0, 0); cx.restore();
}
function drawEnt(e, sel, C) {
  const ink = sel || C.ink; cx.lineCap = 'round'; cx.lineJoin = 'round';
  if (e.type === 'line') {
    const p = e.profile && byId(e.profile);
    if (p) {
      const w = width2d(p) / 2, L = dist(e.a, e.b) || 1, nx = -(e.b.y - e.a.y) / L * w, ny = (e.b.x - e.a.x) / L * w;
      const q = [{ x: e.a.x + nx, y: e.a.y + ny }, { x: e.b.x + nx, y: e.b.y + ny }, { x: e.b.x - nx, y: e.b.y - ny }, { x: e.a.x - nx, y: e.a.y - ny }].map(w2s);
      cx.beginPath(); q.forEach((pt, i) => i ? cx.lineTo(pt.x, pt.y) : cx.moveTo(pt.x, pt.y)); cx.closePath();
      cx.fillStyle = sel ? 'rgba(249,115,22,0.16)' : C.fill; cx.fill(); cx.strokeStyle = ink; cx.lineWidth = sel ? 2 : 1.4; cx.stroke();
      if (p.kind === 'zamkniety' || p.kind === 'rura') { const t = (p.t || 2); const iw = w - t; if (iw * st.view.s > 2) { const k = iw / w; cx.beginPath(); cx.setLineDash([4, 3]); seg({ x: e.a.x + nx * k, y: e.a.y + ny * k }, { x: e.b.x + nx * k, y: e.b.y + ny * k }); seg({ x: e.a.x - nx * k, y: e.a.y - ny * k }, { x: e.b.x - nx * k, y: e.b.y - ny * k }); cx.strokeStyle = C.quiet; cx.lineWidth = 0.8; cx.stroke(); cx.setLineDash([]); } }
      cx.beginPath(); cx.setLineDash([14, 4, 2, 4]); seg(e.a, e.b); cx.strokeStyle = C.quiet; cx.lineWidth = 0.7; cx.stroke(); cx.setLineDash([]);
      if (L * st.view.s > 90 && w * 2 * st.view.s > 11) textAt(mid(e.a, e.b), p.name, Math.min(11, w * 2 * st.view.s * 0.8), angDeg(e.a, e.b), C.quiet, 'center', 'middle');
    } else { cx.beginPath(); seg(e.a, e.b); cx.strokeStyle = ink; cx.lineWidth = sel ? 2.2 : 1.6; cx.stroke(); }
  } else if (e.type === 'rect') {
    const q = rectPts(e).map(w2s); cx.beginPath(); q.forEach((pt, i) => i ? cx.lineTo(pt.x, pt.y) : cx.moveTo(pt.x, pt.y)); cx.closePath();
    if (e.plate) { cx.save(); cx.clip(); cx.strokeStyle = sel || C.quiet; cx.lineWidth = 0.6; cx.beginPath(); const b = { x0: Math.min(...q.map(p => p.x)), x1: Math.max(...q.map(p => p.x)), y0: Math.min(...q.map(p => p.y)), y1: Math.max(...q.map(p => p.y)) }; for (let k = b.x0 - (b.y1 - b.y0); k < b.x1; k += 9) { cx.moveTo(k, b.y1); cx.lineTo(k + (b.y1 - b.y0), b.y0); } cx.stroke(); cx.restore();
      cx.beginPath(); q.forEach((pt, i) => i ? cx.lineTo(pt.x, pt.y) : cx.moveTo(pt.x, pt.y)); cx.closePath(); }
    cx.strokeStyle = ink; cx.lineWidth = sel ? 2.2 : 1.6; cx.stroke();
    if (e.plate) { const r = rectPts(e); textAt({ x: (r[0].x + r[2].x) / 2, y: (r[0].y + r[2].y) / 2 }, `Bl. ${e.plate} mm`, 12, 0, sel || C.ink, 'center', 'middle'); }
  } else if (e.type === 'circle') {
    const c = w2s(e.c); cx.beginPath(); cx.arc(c.x, c.y, e.r * st.view.s, 0, Math.PI * 2); cx.strokeStyle = ink; cx.lineWidth = sel ? 2.2 : 1.6; cx.stroke();
    if (e.hole) { const r = e.r * st.view.s + 6; cx.beginPath(); cx.setLineDash([10, 3, 2, 3]); cx.moveTo(c.x - r, c.y); cx.lineTo(c.x + r, c.y); cx.moveTo(c.x, c.y - r); cx.lineTo(c.x, c.y + r); cx.strokeStyle = C.quiet; cx.lineWidth = 0.7; cx.stroke(); cx.setLineDash([]);
      if (e.r * st.view.s > 6) textAt({ x: e.c.x + e.r * 0.8, y: e.c.y + e.r * 0.8 }, 'Ø' + fmt(e.r * 2), 11, 0, sel || C.dim, 'left', 'bottom'); }
  } else if (e.type === 'dim') {
    const g = dimGeom(e), col = sel || C.dim; cx.beginPath();
    const ext = 3 / st.view.s * 2; seg(e.a, { x: g.p1.x + g.nx * ext * Math.sign(e.off || 1), y: g.p1.y + g.ny * ext * Math.sign(e.off || 1) }); seg(e.b, { x: g.p2.x + g.nx * ext * Math.sign(e.off || 1), y: g.p2.y + g.ny * ext * Math.sign(e.off || 1) });
    seg(g.p1, g.p2); cx.strokeStyle = col; cx.lineWidth = 0.9; cx.stroke();
    for (const [p, q] of [[g.p1, g.p2], [g.p2, g.p1]]) { const s = w2s(p), t = w2s(q), a = Math.atan2(t.y - s.y, t.x - s.x); cx.beginPath(); cx.moveTo(s.x, s.y); cx.lineTo(s.x + Math.cos(a + 0.28) * 10, s.y + Math.sin(a + 0.28) * 10); cx.lineTo(s.x + Math.cos(a - 0.28) * 10, s.y + Math.sin(a - 0.28) * 10); cx.closePath(); cx.fillStyle = col; cx.fill(); }
    textAt(mid(g.p1, g.p2), e.label || fmt(g.L), 13, angDeg(g.p1, g.p2), col, 'center', 'bottom');
  } else if (e.type === 'text') { textAt(e.p, e.text, (e.h || 40) * st.view.s, e.rot || 0, ink, 'left', 'alphabetic'); }
  else if (e.type === 'weld') {
    const col = sel || C.weld, p = w2s(e.p), q = w2s(e.q); const dir = q.x >= p.x ? 1 : -1, refLen = 70;
    cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(q.x, q.y); cx.lineTo(q.x + dir * refLen, q.y); cx.strokeStyle = col; cx.lineWidth = 1.2; cx.stroke();
    const a = Math.atan2(q.y - p.y, q.x - p.x); cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x + Math.cos(a + 0.3) * 11, p.y + Math.sin(a + 0.3) * 11); cx.lineTo(p.x + Math.cos(a - 0.3) * 11, p.y + Math.sin(a - 0.3) * 11); cx.closePath(); cx.fillStyle = col; cx.fill();
    const sx = q.x + dir * 22; cx.beginPath();
    if (e.kind === 'pachwinowa') { cx.moveTo(sx - 7, q.y); cx.lineTo(sx - 7, q.y - 13); cx.lineTo(sx + 7, q.y); }
    else if (e.kind === 'I') { cx.moveTo(sx - 4, q.y); cx.lineTo(sx - 4, q.y - 12); cx.moveTo(sx + 4, q.y); cx.lineTo(sx + 4, q.y - 12); }
    else if (e.kind === 'V' || e.kind === 'Y') { cx.moveTo(sx - 8, q.y - 13); cx.lineTo(sx, q.y); cx.lineTo(sx + 8, q.y - 13); }
    else if (e.kind === 'X' || e.kind === 'K') { cx.moveTo(sx - 8, q.y - 12); cx.lineTo(sx + 8, q.y + 12); cx.moveTo(sx + 8, q.y - 12); cx.lineTo(sx - 8, q.y + 12); }
    cx.strokeStyle = col; cx.lineWidth = 1.3; cx.stroke();
    if (e.around) { cx.beginPath(); cx.arc(q.x, q.y, 5, 0, Math.PI * 2); cx.stroke(); }
    if (e.site) { cx.beginPath(); cx.moveTo(q.x, q.y); cx.lineTo(q.x, q.y - 18); cx.lineTo(q.x + 9, q.y - 14); cx.lineTo(q.x, q.y - 10); cx.fillStyle = col; cx.fill(); cx.stroke(); }
    cx.save(); cx.font = '600 12px Segoe UI, Arial'; cx.fillStyle = col; cx.textAlign = dir > 0 ? 'left' : 'right'; cx.textBaseline = 'bottom'; const lab = e.kind === 'pachwinowa' ? 'a' + (e.a || 4) : e.kind + (e.a ? e.a : ''); cx.fillText(lab, q.x + dir * 34, q.y - 2); cx.restore();
  }
}
function drawSnap(C) { const p = w2s(st.snapPt); cx.save(); cx.strokeStyle = C.snap; cx.lineWidth = 2; cx.beginPath();
  if (st.snapKind === 'koniec') cx.rect(p.x - 6, p.y - 6, 12, 12); else if (st.snapKind === 'środek') { cx.moveTo(p.x, p.y - 7); cx.lineTo(p.x + 7, p.y + 6); cx.lineTo(p.x - 7, p.y + 6); cx.closePath(); }
  else if (st.snapKind === 'przecięcie') { cx.moveTo(p.x - 6, p.y - 6); cx.lineTo(p.x + 6, p.y + 6); cx.moveTo(p.x + 6, p.y - 6); cx.lineTo(p.x - 6, p.y + 6); } else if (st.snapKind === 'centrum') cx.arc(p.x, p.y, 6, 0, Math.PI * 2); else if (st.snapKind === 'na linii') { cx.moveTo(p.x - 6, p.y + 6); cx.lineTo(p.x + 6, p.y - 6); } else { cx.moveTo(p.x - 4, p.y); cx.lineTo(p.x + 4, p.y); cx.moveTo(p.x, p.y - 4); cx.lineTo(p.x, p.y + 4); }
  cx.stroke(); cx.font = '11px Segoe UI'; cx.fillStyle = C.snap; if (st.snapKind && st.snapKind !== 'siatka') cx.fillText(st.snapKind, p.x + 10, p.y - 10); cx.restore(); }
function drawPreview(C) {
  const P = st.pts, c = st.cursor; if (!P.length && st.tool !== 'text') return;
  const tmp = { id: '_', type: '', a: P[0], b: c };
  cx.save(); cx.globalAlpha = 0.75;
  if (st.tool === 'line') drawEnt({ ...tmp, type: 'line' }, null, C);
  else if (st.tool === 'beam') drawEnt({ ...tmp, type: 'line', profile: st.profile }, null, C);
  else if (st.tool === 'rect' || st.tool === 'plate') drawEnt({ ...tmp, type: 'rect', plate: st.tool === 'plate' ? st.plate : 0 }, null, C);
  else if (st.tool === 'circle') drawEnt({ id: '_', type: 'circle', c: P[0], r: dist(P[0], c) }, null, C);
  else if (st.tool === 'dim') { if (P.length === 1) drawEnt({ id: '_', type: 'dim', a: P[0], b: c, off: 0 }, null, C); else { const L = dist(P[0], P[1]) || 1, nx = -(P[1].y - P[0].y) / L, ny = (P[1].x - P[0].x) / L; drawEnt({ id: '_', type: 'dim', a: P[0], b: P[1], off: (c.x - P[0].x) * nx + (c.y - P[0].y) * ny }, null, C); } }
  else if (st.tool === 'weld') drawEnt({ id: '_', type: 'weld', p: P[0], q: c, ...st.weld }, null, C);
  else if (st.tool === 'move' && P.length) { const dx = c.x - P[0].x, dy = c.y - P[0].y; for (const id of st.sel) { const e = byEid(id); if (e) drawEnt(shifted(e, dx, dy), C.sel, C); } }
  else if (st.tool === 'scaleUnder' && P.length) { cx.beginPath(); seg(P[0], c); cx.strokeStyle = C.sel; cx.lineWidth = 2; cx.stroke(); }
  if (P.length && ['line', 'beam', 'dim', 'rect', 'plate', 'move', 'scaleUnder'].includes(st.tool)) {
    const a = P[P.length - 1], L = dist(a, c), ang = angDeg(a, c); const s = w2s(c);
    cx.globalAlpha = 1; cx.font = '600 12px Segoe UI'; const t = st.tool === 'rect' || st.tool === 'plate' ? `${fmt(Math.abs(c.x - P[0].x))} × ${fmt(Math.abs(c.y - P[0].y))} mm` : `${fmt(L)} mm   ${fmt((ang + 360) % 360, 1)}°`;
    const w = cx.measureText(t).width + 14; cx.fillStyle = st.theme === 'dark' ? '#1f2937' : '#111'; cx.fillRect(s.x + 14, s.y + 14, w, 22); cx.fillStyle = '#fff'; cx.fillText(t, s.x + 21, s.y + 29);
  }
  cx.restore();
}
function shifted(e, dx, dy) { const m = p => p && ({ x: p.x + dx, y: p.y + dy }); return { ...e, a: m(e.a), b: m(e.b), c: m(e.c), p: m(e.p), q: m(e.q) }; }

/* ================= PRZYCIĄGANIE ================= */
function snapPoint(raw, from) {
  const tol = 12 / st.view.s; let best = null, bd = tol, kind = '';
  const test = (p, k, bonus = 0) => { const d = dist(p, raw) - bonus; if (d < bd) { bd = d; best = p; kind = k; } };
  if (st.snap) {
    const ents = doc.entities;
    for (const e of ents) {
      if (e.type === 'line') { test(e.a, 'koniec', tol * 0.3); test(e.b, 'koniec', tol * 0.3); test(mid(e.a, e.b), 'środek'); }
      else if (e.type === 'rect') { const r = rectPts(e); r.forEach(p => test(p, 'koniec', tol * 0.3)); for (let i = 0; i < 4; i++) test(mid(r[i], r[(i + 1) % 4]), 'środek'); test(mid(r[0], r[2]), 'centrum'); }
      else if (e.type === 'circle') { test(e.c, 'centrum', tol * 0.3); }
      else if (e.type === 'dim') { test(e.a, 'koniec'); test(e.b, 'koniec'); }
    }
    if (!best) { // przecięcia
      const segs = []; for (const e of ents) { if (e.type === 'line') segs.push([e.a, e.b]); else if (e.type === 'rect') { const r = rectPts(e); for (let i = 0; i < 4; i++) segs.push([r[i], r[(i + 1) % 4]]); } }
      if (segs.length < 400) for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) { const X = segInter(segs[i][0], segs[i][1], segs[j][0], segs[j][1]); if (X) test(X, 'przecięcie'); }
    }
    if (!best) { // na linii (najbliższy punkt)
      for (const e of ents) if (e.type === 'line') { const d = distToSeg(raw, e.a, e.b); if (d < bd) { const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, L2 = dx * dx + dy * dy; const t = Math.max(0, Math.min(1, ((raw.x - e.a.x) * dx + (raw.y - e.a.y) * dy) / L2)); best = { x: e.a.x + dx * t, y: e.a.y + dy * t }; bd = d; kind = 'na linii'; } }
    }
  }
  let p = best || raw;
  if (!best && from && (st.ortho || shiftDown)) { const L = dist(from, raw), a = Math.atan2(raw.y - from.y, raw.x - from.x), step = st.ortho ? Math.PI / 2 : Math.PI / 4, sa = Math.round(a / step) * step; p = { x: from.x + Math.cos(sa) * L, y: from.y + Math.sin(sa) * L }; kind = 'orto'; }
  if (!best && st.grid && st.snap && kind !== 'orto') { let g = 10; while (g * st.view.s < 12) g *= 10; const gp = { x: Math.round(p.x / g) * g, y: Math.round(p.y / g) * g }; if (dist(gp, p) < 6 / st.view.s) { p = gp; kind = 'siatka'; } }
  if (!best && kind !== 'siatka' && kind !== 'orto') p = { x: Math.round(p.x), y: Math.round(p.y) };
  return { p, kind: best ? kind : kind };
}

/* ================= NARZĘDZIA ================= */
const TOOLS = {
  select: ['Zaznacz', 'V', 'Kliknij element lub przeciągnij ramkę. Shift = dodaj do zaznaczenia.'],
  line: ['Linia', 'L', 'Kliknij punkty kolejnych linii. Wpisz długość i Enter. Esc kończy.'],
  beam: ['Belka z profilu', 'B', 'Rysuj oś belki – profil wybierasz po prawej. Wpisz długość (np. 1200) i Enter.'],
  rect: ['Prostokąt', 'P', 'Kliknij dwa przeciwległe narożniki albo wpisz szer,wys.'],
  plate: ['Blacha', 'K', 'Kliknij dwa narożniki blachy. Grubość ustawisz po prawej.'],
  circle: ['Okrąg / otwór', 'O', 'Kliknij środek, potem promień albo wpisz średnicę (np. Ø14 → 14).'],
  dim: ['Wymiar', 'W', 'Kliknij dwa punkty, potem miejsce linii wymiarowej.'],
  text: ['Tekst', 'T', 'Kliknij miejsce tekstu.'],
  weld: ['Spoina', 'S', 'Kliknij styk elementów, potem miejsce opisu. Rodzaj spoiny po prawej.'],
  move: ['Przesuń', 'M', 'Zaznacz elementy, kliknij punkt bazowy, potem docelowy (lub wpisz przesunięcie).']
};
function setTool(t) { st.tool = t; st.pts = []; document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); hint(TOOLS[t]?.[2] || ''); cv.style.cursor = t === 'select' ? 'default' : 'crosshair'; panel(); draw(); }
function hint(t) { $('hint').textContent = t; }

function commitPoint(p) {
  const P = st.pts, t = st.tool;
  if (t === 'line' || t === 'beam') {
    if (P.length) { if (dist(P[P.length - 1], p) < 0.5) return; snapshot(); const e = { id: uid(), type: 'line', a: { ...P[P.length - 1] }, b: { ...p } }; if (t === 'beam') e.profile = st.profile; doc.entities.push(e); changed(); }
    st.pts = [p]; // łańcuch
  } else if (t === 'rect' || t === 'plate') {
    if (!P.length) st.pts = [p]; else { if (Math.abs(p.x - P[0].x) < 1 || Math.abs(p.y - P[0].y) < 1) return; snapshot(); const e = { id: uid(), type: 'rect', a: P[0], b: p }; if (t === 'plate') e.plate = st.plate; doc.entities.push(e); st.pts = []; changed(); }
  } else if (t === 'circle') {
    if (!P.length) st.pts = [p]; else { const r = dist(P[0], p); if (r < 0.5) return; snapshot(); doc.entities.push({ id: uid(), type: 'circle', c: P[0], r, hole: insidePlate(P[0]) }); st.pts = []; changed(); }
  } else if (t === 'dim') {
    if (P.length < 2) { st.pts.push(p); if (st.pts.length === 2 && dist(st.pts[0], st.pts[1]) < 0.5) st.pts.pop(); }
    else { const L = dist(P[0], P[1]), nx = -(P[1].y - P[0].y) / L, ny = (P[1].x - P[0].x) / L; snapshot(); doc.entities.push({ id: uid(), type: 'dim', a: P[0], b: P[1], off: (p.x - P[0].x) * nx + (p.y - P[0].y) * ny }); st.pts = []; changed(); }
  } else if (t === 'text') {
    const s = prompt('Tekst na rysunku:'); if (s) { snapshot(); doc.entities.push({ id: uid(), type: 'text', p, text: s, h: Math.round(16 / st.view.s) || 40 }); changed(); }
  } else if (t === 'weld') {
    if (!P.length) st.pts = [p]; else { snapshot(); doc.entities.push({ id: uid(), type: 'weld', p: P[0], q: p, ...st.weld }); st.pts = []; changed(); }
  } else if (t === 'move') {
    if (!st.sel.size) { toast('Najpierw zaznacz elementy (V)'); return; }
    if (!P.length) st.pts = [p]; else { moveSel(p.x - P[0].x, p.y - P[0].y); st.pts = []; }
  } else if (t === 'scaleUnder') {
    if (!P.length) st.pts = [p]; else { const d = dist(P[0], p); st.pts = []; const real = parseFloat(String(prompt('Prawdziwa długość tego odcinka w mm:', '1000')).replace(',', '.')); if (real > 0 && d > 0) scaleAll(real / d, P[0]); setTool('select'); }
  }
  draw();
}
function insidePlate(p) { return doc.entities.some(e => e.type === 'rect' && e.plate && p.x > Math.min(e.a.x, e.b.x) && p.x < Math.max(e.a.x, e.b.x) && p.y > Math.min(e.a.y, e.b.y) && p.y < Math.max(e.a.y, e.b.y)); }
function moveSel(dx, dy) { snapshot(); doc.entities = doc.entities.map(e => st.sel.has(e.id) ? shifted(e, dx, dy) : e); changed(); }
function scaleAll(k, o) {
  snapshot(); const S = p => p && ({ x: o.x + (p.x - o.x) * k, y: o.y + (p.y - o.y) * k });
  doc.entities = doc.entities.map(e => ({ ...e, a: S(e.a), b: S(e.b), c: S(e.c), p: S(e.p), q: S(e.q), r: e.r ? e.r * k : e.r, off: e.off ? e.off * k : e.off }));
  if (doc.underlay) { const u = doc.underlay; const p = S({ x: u.x, y: u.y }); doc.underlay = { ...u, x: p.x, y: p.y, w: u.w * k, h: u.h * k }; }
  changed(); fit(); toast('Rysunek przeskalowany – wymiary są teraz w prawdziwych milimetrach');
}

/* ================= ZAZNACZANIE ================= */
function hitTest(p) {
  const tol = 8 / st.view.s; let best = null, bd = tol;
  for (const e of doc.entities) {
    let d = Infinity;
    if (e.type === 'line') { const w = e.profile && byId(e.profile) ? width2d(byId(e.profile)) / 2 : 0; d = Math.max(0, distToSeg(p, e.a, e.b) - w); }
    else if (e.type === 'rect') { const r = rectPts(e); d = Math.min(...[0, 1, 2, 3].map(i => distToSeg(p, r[i], r[(i + 1) % 4]))); if (e.plate && p.x > r[0].x && p.x < r[2].x && p.y > r[0].y && p.y < r[2].y) d = Math.min(d, tol * 0.9); }
    else if (e.type === 'circle') d = Math.abs(dist(p, e.c) - e.r);
    else if (e.type === 'dim') { const g = dimGeom(e); d = distToSeg(p, g.p1, g.p2); }
    else if (e.type === 'text') d = dist(p, e.p) - (e.h || 40);
    else if (e.type === 'weld') d = Math.min(distToSeg(p, e.p, e.q), distToSeg(p, e.q, { x: e.q.x + 70 / st.view.s, y: e.q.y }));
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function boxSelect(a, b, add) {
  const A = s2w(a), B = s2w(b), x0 = Math.min(A.x, B.x), x1 = Math.max(A.x, B.x), y0 = Math.min(A.y, B.y), y1 = Math.max(A.y, B.y);
  const inside = p => p && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  if (!add) st.sel.clear();
  for (const e of doc.entities) { const pts = [e.a, e.b, e.c, e.p].filter(Boolean); if (pts.length && pts.every(inside)) st.sel.add(e.id); }
  selChanged();
}
function selChanged() { v3.select([...st.sel]); panel(); draw(); }

/* ================= MYSZ / KLAWIATURA ================= */
let shiftDown = false, spaceDown = false;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); const sp = { x: e.offsetX, y: e.offsetY };
  if (e.button === 1 || (e.button === 0 && spaceDown)) { st.drag = { kind: 'pan', start: sp, ox: st.view.ox, oy: st.view.oy }; cv.style.cursor = 'grabbing'; return; }
  if (e.button === 2) { if (st.pts.length) { st.pts = []; draw(); } else if (st.tool !== 'select') setTool('select'); else st.drag = { kind: 'pan', start: sp, ox: st.view.ox, oy: st.view.oy }; return; }
  if (st.tool === 'select') {
    const hit = hitTest(s2w(sp));
    if (hit) { if (!e.shiftKey) { if (!st.sel.has(hit.id)) { st.sel.clear(); st.sel.add(hit.id); } } else st.sel.has(hit.id) ? st.sel.delete(hit.id) : st.sel.add(hit.id); st.drag = { kind: 'move', start: s2w(sp), moved: false }; selChanged(); }
    else st.box = { a: sp, b: sp, add: e.shiftKey };
    return;
  }
  const { p } = snapPoint(s2w(sp), st.pts[st.pts.length - 1]); commitPoint(p);
});
cv.addEventListener('pointermove', e => {
  const sp = { x: e.offsetX, y: e.offsetY }, w = s2w(sp);
  if (st.drag?.kind === 'pan') { st.view.ox = st.drag.ox; st.view.oy = st.drag.oy; const a = s2w(st.drag.start), b = s2w(sp); st.view.ox = st.drag.ox + (a.x - b.x); st.view.oy = st.drag.oy + (a.y - b.y); draw(); return; }
  if (st.drag?.kind === 'move') { const { p } = snapPoint(w); const d = { x: p.x - st.drag.start.x, y: p.y - st.drag.start.y }; if (!st.drag.moved && Math.hypot(d.x, d.y) * st.view.s < 4) return; if (!st.drag.moved) { snapshot(); st.drag.moved = true; } doc.entities = doc.entities.map(en => st.sel.has(en.id) ? shifted(en, d.x, d.y) : en); st.drag.start = p; draw(); return; }
  if (st.box) { st.box.b = sp; draw(); return; }
  const r = snapPoint(w, st.pts[st.pts.length - 1]); st.cursor = r.p; st.snapPt = r.p; st.snapKind = r.kind;
  $('coords').textContent = `X ${fmt(r.p.x)}  Y ${fmt(r.p.y)} mm`; draw();
});
cv.addEventListener('pointerup', e => {
  if (st.drag?.kind === 'move' && st.drag.moved) changed();
  if (st.box) { const b = st.box; if (Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y) > 4) boxSelect(b.a, b.b, b.add); else if (!b.add) { st.sel.clear(); selChanged(); } st.box = null; draw(); }
  if (st.drag) { st.drag = null; cv.style.cursor = st.tool === 'select' ? 'default' : 'crosshair'; }
});
cv.addEventListener('dblclick', () => { if (st.tool === 'line' || st.tool === 'beam') { st.pts = []; draw(); } });
cv.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.ctrlKey) { rotateView((e.deltaY > 0 ? 1 : -1) * Math.PI / 180 * (e.shiftKey ? 15 : 1)); return; }
  const sp = { x: e.offsetX, y: e.offsetY }, before = s2w(sp); st.view.s *= Math.exp(-e.deltaY * 0.0015); st.view.s = Math.max(0.002, Math.min(80, st.view.s));
  const after = s2w(sp); st.view.ox += before.x - after.x; st.view.oy += before.y - after.y; draw();
}, { passive: false });
function rotateView(d) { const c = { ox: st.view.ox, oy: st.view.oy }; st.view.rot = (st.view.rot + d) % (Math.PI * 2); if (Math.abs(st.view.rot) < 1e-9) st.view.rot = 0; st.view.ox = c.ox; st.view.oy = c.oy; draw(); }

addEventListener('keydown', e => {
  if (e.key === 'Shift') shiftDown = true;
  if (e.target.closest('input,textarea,select') && e.target.id !== 'cmd') return;
  if (e.key === ' ' && e.target.id !== 'cmd') { spaceDown = true; e.preventDefault(); return; }
  const k = e.key.toLowerCase();
  if (e.ctrlKey && k === 'z') { e.preventDefault(); undo(); return; }
  if (e.ctrlKey && (k === 'y' || (e.shiftKey && k === 'z'))) { e.preventDefault(); redo(); return; }
  if (e.ctrlKey && k === 's') { e.preventDefault(); saveFile(); return; }
  if (e.ctrlKey && k === 'o') { e.preventDefault(); openFile(); return; }
  if (e.ctrlKey && k === 'a') { e.preventDefault(); doc.entities.forEach(en => st.sel.add(en.id)); selChanged(); return; }
  if (e.ctrlKey && k === 'p') { e.preventDefault(); openSheet(); return; }
  if (e.target.id === 'cmd' && $('cmd').value.trim()) return;
  if (k === 'escape') { if (st.pts.length) st.pts = []; else if (st.tool !== 'select') setTool('select'); else { st.sel.clear(); selChanged(); } draw(); return; }
  if (k === 'delete' || k === 'backspace') { if (st.sel.size) { snapshot(); doc.entities = doc.entities.filter(en => !st.sel.has(en.id)); st.sel.clear(); changed(); } e.preventDefault(); return; }
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (k === 'f3') { e.preventDefault(); toggle('snap'); return; }
  if (k === 'f8') { e.preventDefault(); toggle('ortho'); return; }
  if (k === 'f') { if (st.mode === '3d') v3.fit(); else fit(); return; }
  if (k === 'r') { rotateView(e.shiftKey ? -Math.PI / 2 : Math.PI / 2); return; }
  if (k === 'g') { toggle('grid'); return; }
  if (/^[0-9@<.,\-Øø]$/.test(e.key) && (st.tool !== 'select' || st.pts.length)) { $('cmd').focus(); return; }
  if (k === '1') return setMode('2d'); if (k === '2') return setMode('3d'); if (k === '3') return setMode('split');
  for (const [t, v] of Object.entries(TOOLS)) if (v[1].toLowerCase() === k) { setTool(t); e.preventDefault(); $('cmd').blur(); return; }
  if (/^[0-9@<.,\-Øø]$/.test(e.key) && st.tool !== 'select') { $('cmd').focus(); }
});
addEventListener('keyup', e => { if (e.key === 'Shift') shiftDown = false; if (e.key === ' ') spaceDown = false; });

/* ================= LINIA POLECEŃ ================= */
$('cmd').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return; e.preventDefault(); const raw = $('cmd').value.trim(); $('cmd').value = ''; if (!raw) { if (st.pts.length) { st.pts = []; draw(); } return; }
  const v = raw.replace(/,/g, '.').replace(/[Øø]/g, '');
  const tl = Object.entries(TOOLS).find(([, x]) => x[1].toLowerCase() === raw.toLowerCase() || x[0].toLowerCase().startsWith(raw.toLowerCase()) && raw.length > 2);
  if (tl && !/^[\d@]/.test(raw)) { setTool(tl[0]); return; }
  const last = st.pts[st.pts.length - 1]; let p = null;
  let m;
  if ((m = v.match(/^@(-?[\d.]+)\s*[; ]\s*(-?[\d.]+)$/)) && last) p = { x: last.x + +m[1], y: last.y + +m[2] };
  else if ((m = v.match(/^(-?[\d.]+)\s*<\s*(-?[\d.]+)$/)) && last) { const a = +m[2] * Math.PI / 180; p = { x: last.x + Math.cos(a) * +m[1], y: last.y + Math.sin(a) * +m[1] }; }
  else if ((m = raw.match(/^(-?[\d.]+)\s*[;x×* ]\s*(-?[\d.]+)$/i))) { const a = +m[1].replace(',', '.'), b = +m[2].replace(',', '.'); if ((st.tool === 'rect' || st.tool === 'plate') && last) p = { x: last.x + a, y: last.y + b }; else if (st.tool === 'move' && last) p = { x: last.x + a, y: last.y + b }; else p = { x: a, y: b }; }
  else if ((m = v.match(/^(-?[\d.]+)$/))) {
    const n = +m[1];
    if (st.tool === 'circle' && last) p = { x: last.x + n / 2, y: last.y };
    else if (last) { const a = Math.atan2(st.cursor.y - last.y, st.cursor.x - last.x), q = Math.PI / 4, near = Math.round(a / q) * q; const sa = st.ortho || shiftDown ? Math.round(a / (Math.PI / 2)) * Math.PI / 2 : Math.abs(a - near) < 5 * Math.PI / 180 ? near : a; p = { x: last.x + Math.cos(sa) * n, y: last.y + Math.sin(sa) * n }; }
    else if (st.sel.size === 1) { const e = byEid([...st.sel][0]); if (e?.type === 'line') { setLen(e, n); return; } }
  }
  if (p) { commitPoint(p); } else toast('Nie rozumiem: ' + raw + ' – przykłady: 1200, 500<45, @300;200, 0;0');
});

/* ================= PANEL WŁAŚCIWOŚCI ================= */
function profileOptions(sel) { return groups().map(g => `<optgroup label="${g}">${PROFILES.filter(p => p.group === g).map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${p.name} · ${fmt(kgPerM(p), 2)} kg/m</option>`).join('')}</optgroup>`).join(''); }

/* ================= BIBLIOTEKA PROFILI ================= */
// Mały rysunek przekroju profilu (SVG)
function secSvg(p, size = 34) {
  const m = Math.max(p.b || 0, p.h || 0, p.d || 0) || 1, k = (size - 6) / m, c = size / 2, S = v => +(v * k).toFixed(2);
  const st2 = 'fill="currentColor" fill-rule="evenodd"';
  let d = '';
  const R = (x, y, w, h) => `M${c + S(x)} ${c - S(y)}h${S(w)}v${S(-h) * -1}h${-S(w)}z`;
  switch (p.kind) {
    case 'rura': return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${c}" cy="${c}" r="${S(p.d / 2) - Math.max(.8, S(p.t) / 2)}" fill="none" stroke="currentColor" stroke-width="${Math.max(1.6, S(p.t))}"/></svg>`;
    case 'pret': return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${c}" cy="${c}" r="${S(p.d / 2)}" fill="currentColor"/></svg>`;
    case 'pretkw': d = R(-p.b / 2, p.h / 2, p.b, p.h); break;
    case 'plaskownik': { const w = Math.max(p.t, m * 0.06); d = R(-w / 2, p.b / 2, w, p.b); break; }
    case 'zamkniety': { const t = Math.max(p.t, m * 0.07); d = R(-p.b / 2, p.h / 2, p.b, p.h) + R(-p.b / 2 + t, p.h / 2 - t, p.b - 2 * t, p.h - 2 * t); break; }
    case 'katownik': { const t = Math.max(p.t, m * 0.08); d = R(-p.b / 2, -p.h / 2 + t, p.b, t) + R(-p.b / 2, p.h / 2, t, p.h - t); break; }
    case 'teownik': { const t = Math.max(p.t, m * 0.08); d = R(-p.b / 2, p.h / 2, p.b, t) + R(-t / 2, p.h / 2 - t, t, p.h - t); break; }
    case 'zetownik': { const t = Math.max(p.t, m * 0.07); d = R(-t / 2, p.h / 2, t, p.h) + R(-p.b + t / 2, p.h / 2, p.b - t, t) + R(t / 2, -p.h / 2 + t, p.b - t, t); break; }
    case 'ipe': case 'ceownik': { const tf = Math.max(p.tf, m * 0.07), tw = Math.max(p.tw, m * 0.06); const x0 = -p.b / 2;
      d = R(x0, p.h / 2, p.b, tf) + R(x0, -p.h / 2 + tf, p.b, tf) + (p.kind === 'ipe' ? R(-tw / 2, p.h / 2 - tf, tw, p.h - 2 * tf) : R(x0, p.h / 2 - tf, tw, p.h - 2 * tf)); break; }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><path d="${d}" ${st2}/></svg>`;
}
const favs = () => { try { return JSON.parse(localStorage.getItem('sp_favs') || '[]'); } catch { return []; } };
const recents = () => { try { return JSON.parse(localStorage.getItem('sp_recent') || '[]'); } catch { return []; } };
function profBtn(id, which) {
  const p = byId(id);
  return `<button type="button" class="profBtn" data-pick="${which}">${p ? secSvg(p, 30) : ''}<span><b>${p ? esc(p.name) : '— zwykła linia —'}</b><small>${p ? esc(p.group) + ' · ' + fmt(kgPerM(p), 2) + ' kg/m' : 'kliknij, aby wybrać profil'}</small></span><i>▾</i></button>`;
}
function pickProfile(current, onPick, allowNone = false) {
  let cat = 'Wszystkie', q = '';
  showDialog(`Biblioteka profili stalowych · ${PROFILES.length} pozycji`, `<div class="pkTop"><input id="pkQ" placeholder="Szukaj: np. 40x40, HEB 200, L50, Ø48, płaskownik 60…" autocomplete="off"></div>
   <div class="pkCats" id="pkCats">${['★ Ulubione', '⟲ Ostatnie', ...CATEGORIES.map(c => c[0])].map(c => `<button type="button" data-c="${c}" class="${c === cat ? 'on' : ''}">${c}</button>`).join('')}</div>
   <div class="pkList" id="pkList"></div>${allowNone ? '<div class="row2"><button type="button" class="btn ghost" id="pkNone">Zwykła linia (bez profilu)</button></div>' : ''}`);
  const list = $('pkList');
  const norm = t => t.toLowerCase().replace(/[×*]/g, 'x').replace(/ø|fi\s?/g, 'ø').replace(/\s+/g, ' ').replace(',', '.');
  const render = () => {
    const f = favs(); let items;
    if (cat === '★ Ulubione') items = f.map(byId).filter(Boolean);
    else if (cat === '⟲ Ostatnie') items = recents().map(byId).filter(Boolean);
    else { const fn = CATEGORIES.find(c => c[0] === cat)[1]; items = PROFILES.filter(fn); }
    if (q) { const words = norm(q).split(' ').filter(Boolean); items = items.filter(p => { const h = norm(p.name + ' ' + p.group + ' ' + p.kind); return words.every(w => h.includes(w.replace('ø', '')) || h.includes(w)); }); }
    let html = '', g = '';
    for (const p of items.slice(0, 400)) {
      if (p.group !== g) { g = p.group; html += `<div class="pkG">${esc(g)}</div>`; }
      html += `<div class="pkI ${p.id === current ? 'on' : ''}" data-id="${p.id}">${secSvg(p)}<span class="pkN">${esc(p.name)}</span><span class="pkM">${fmt(kgPerM(p), 2)} kg/m</span><span class="pkF ${f.includes(p.id) ? 'on' : ''}" data-fav="${p.id}" title="Ulubione">★</span></div>`;
    }
    list.innerHTML = html || `<p class="muted" style="padding:16px">${cat === '★ Ulubione' ? 'Brak ulubionych – kliknij ★ przy profilu, którego często używasz.' : 'Nic nie znaleziono. Spróbuj np. „40x20”, „HEA”, „kątownik 50”.'}</p>`;
    list.querySelector('.on')?.scrollIntoView({ block: 'center' });
  };
  $('pkQ').addEventListener('input', e => { q = e.target.value.trim(); if (q && cat !== 'Wszystkie') { cat = 'Wszystkie'; $('pkCats').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === cat)); } render(); });
  $('pkQ').addEventListener('keydown', e => { if (e.key === 'Enter') list.querySelector('.pkI')?.click(); });
  $('pkCats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; $('pkCats').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); render(); });
  list.addEventListener('click', e => {
    const fv = e.target.closest('[data-fav]');
    if (fv) { e.stopPropagation(); const f = favs(), id = fv.dataset.fav, i = f.indexOf(id); i < 0 ? f.push(id) : f.splice(i, 1); localStorage.setItem('sp_favs', JSON.stringify(f)); fv.classList.toggle('on', i < 0); return; }
    const it = e.target.closest('.pkI'); if (!it) return;
    const r = recents().filter(x => x !== it.dataset.id); r.unshift(it.dataset.id); localStorage.setItem('sp_recent', JSON.stringify(r.slice(0, 15)));
    closeDialog(); onPick(it.dataset.id);
  });
  if (allowNone) $('pkNone').onclick = () => { closeDialog(); onPick(''); };
  render(); setTimeout(() => $('pkQ').focus(), 30);
}
function setLen(e, n) { if (!(n > 0)) return; snapshot(); const L = dist(e.a, e.b) || 1; e.b = { x: e.a.x + (e.b.x - e.a.x) / L * n, y: e.a.y + (e.b.y - e.a.y) / L * n }; changed(); }
function panel() {
  const P = $('props'); const ids = [...st.sel];
  let h = '';
  if (st.tool === 'beam' || (ids.length !== 1 && st.tool === 'select')) h += `<h4>Profil belki</h4>${profBtn(st.profile, 'p')}<p class="muted">${PROFILES.length} profili: rury, profile zamknięte, kątowniki, płaskowniki, pręty, IPE, HEA, HEB, IPN, UPN, UPE, C, Z, T · stal S235</p>`;
  if (st.tool === 'plate') h += `<h4>Blacha</h4><label>Grubość [mm]<input id="pPlate" type="number" min="1" max="100" value="${st.plate}"></label>`;
  if (st.tool === 'weld') h += `<h4>Spoina</h4><label>Rodzaj<select id="wKind">${Object.entries(WELD_KINDS).map(([k, v]) => `<option value="${k}" ${k === st.weld.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Grubość a [mm]<input id="wA" type="number" min="2" max="30" value="${st.weld.a}"></label><label class="chk"><input id="wAround" type="checkbox" ${st.weld.around ? 'checked' : ''}> spoina obwodowa ○</label><label class="chk"><input id="wSite" type="checkbox" ${st.weld.site ? 'checked' : ''}> spawana na montażu ⚑</label>`;
  if (ids.length === 1) {
    const e = byEid(ids[0]);
    if (e) {
      h += `<h4>Zaznaczony: ${{ line: e.profile ? 'belka' : 'linia', rect: e.plate ? 'blacha' : 'prostokąt', circle: e.hole ? 'otwór' : 'okrąg', dim: 'wymiar', text: 'tekst', weld: 'spoina' }[e.type]}</h4>`;
      if (e.type === 'line') { const L = dist(e.a, e.b); h += `<label>Długość [mm]<input id="eLen" type="number" value="${Math.round(L * 10) / 10}"></label><label>Kąt [°]<input id="eAng" type="number" value="${Math.round(((angDeg(e.a, e.b) + 360) % 360) * 10) / 10}"></label><label>Profil</label>${profBtn(e.profile, 'e')}`; if (e.profile && byId(e.profile)) h += `<p class="muted">Masa: <b>${fmt(kgPerM(byId(e.profile)) * L / 1000, 2)} kg</b></p>`; }
      if (e.type === 'rect') { h += `<label>Szerokość [mm]<input id="eW" type="number" value="${Math.round(Math.abs(e.b.x - e.a.x))}"></label><label>Wysokość [mm]<input id="eH" type="number" value="${Math.round(Math.abs(e.b.y - e.a.y))}"></label><label>Blacha – grubość [mm] (0 = zwykły prostokąt)<input id="eT" type="number" min="0" value="${e.plate || 0}"></label>`; if (e.plate) h += `<p class="muted">Masa: <b>${fmt(Math.abs(e.b.x - e.a.x) * Math.abs(e.b.y - e.a.y) * e.plate * 7.85e-6, 2)} kg</b></p>`; }
      if (e.type === 'circle') h += `<label>Średnica [mm]<input id="eD" type="number" value="${Math.round(e.r * 20) / 10}"></label><label class="chk"><input id="eHole" type="checkbox" ${e.hole ? 'checked' : ''}> otwór w blasze</label>`;
      if (e.type === 'dim') h += `<label>Tekst wymiaru (puste = automatycznie)<input id="eLab" value="${esc(e.label || '')}" placeholder="${fmt(dist(e.a, e.b))}"></label>`;
      if (e.type === 'text') h += `<label>Tekst<input id="eTxt" value="${esc(e.text)}"></label><label>Wysokość [mm]<input id="eTh" type="number" value="${e.h || 40}"></label>`;
      if (e.type === 'weld') h += `<label>Rodzaj<select id="ewKind">${Object.entries(WELD_KINDS).map(([k, v]) => `<option value="${k}" ${k === e.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Grubość a [mm]<input id="ewA" type="number" value="${e.a || 4}"></label><label class="chk"><input id="ewAround" type="checkbox" ${e.around ? 'checked' : ''}> obwodowa ○</label><label>Długość spoiny [mm] (0 = auto)<input id="ewLen" type="number" value="${e.len || 0}"></label>`;
      h += `<div class="row2"><button id="eDel" class="btn ghost">Usuń</button><button id="eDup" class="btn ghost">Kopiuj</button></div>`;
    }
  } else if (ids.length > 1) {
    const beams = ids.map(byEid).filter(e => e?.type === 'line');
    h += `<h4>Zaznaczono: ${ids.length}</h4>`;
    if (beams.length) h += `<label>Zmień profil wszystkich linii</label>${profBtn('', 'm')}`;
    h += `<div class="row2"><button id="eDel" class="btn ghost">Usuń</button><button id="eDup" class="btn ghost">Kopiuj</button></div>`;
  }
  const t = totals(doc), w = weldSummary(doc);
  h += `<h4>Projekt</h4><div class="stats"><div><b>${fmt(t.kg, 1)}</b><span>kg stali</span></div><div><b>${t.cl.reduce((s, r) => s + r.qty, 0)}</b><span>elementów</span></div><div><b>${w.count}</b><span>spoin</span></div><div><b>${fmt(t.paint, 2)}</b><span>m² malowania</span></div></div>`;
  P.innerHTML = h; bindPanel();
}
function bindPanel() {
  const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
  document.querySelectorAll('#props [data-pick]').forEach(b => b.addEventListener('click', () => {
    const w = b.dataset.pick, en = byEid([...st.sel][0]);
    if (w === 'p') pickProfile(st.profile, id => { st.profile = id; localStorage.setItem('sp_profile', id); if (st.tool !== 'beam') setTool('beam'); else panel(); draw(); });
    else if (w === 'e') pickProfile(en?.profile, id => { if (!en) return; snapshot(); en.profile = id || undefined; changed(); }, true);
    else pickProfile('', id => { snapshot(); for (const sid of st.sel) { const x = byEid(sid); if (x?.type === 'line') x.profile = id || undefined; } changed(); }, true);
  }));
  on('pPlate', 'change', e => { st.plate = Math.max(1, +e.target.value || 5); });
  on('wKind', 'change', e => { st.weld.kind = e.target.value; draw(); }); on('wA', 'change', e => { st.weld.a = +e.target.value || 4; }); on('wAround', 'change', e => { st.weld.around = e.target.checked; }); on('wSite', 'change', e => { st.weld.site = e.target.checked; });
  const one = () => byEid([...st.sel][0]);
  const edit = fn => e => { const en = one(); if (!en) return; snapshot(); fn(en, e.target); changed(); };
  on('eLen', 'change', e => { const en = one(); if (en) setLen(en, +e.target.value); });
  on('eAng', 'change', edit((en, t) => { const L = dist(en.a, en.b), a = +t.value * Math.PI / 180; en.b = { x: en.a.x + Math.cos(a) * L, y: en.a.y + Math.sin(a) * L }; }));
  on('eProf', 'change', edit((en, t) => { en.profile = t.value || undefined; }));
  on('eW', 'change', edit((en, t) => { en.b = { ...en.b, x: en.a.x + Math.sign(en.b.x - en.a.x || 1) * +t.value }; }));
  on('eH', 'change', edit((en, t) => { en.b = { ...en.b, y: en.a.y + Math.sign(en.b.y - en.a.y || 1) * +t.value }; }));
  on('eT', 'change', edit((en, t) => { en.plate = +t.value || 0; }));
  on('eD', 'change', edit((en, t) => { en.r = (+t.value || 1) / 2; }));
  on('eHole', 'change', edit((en, t) => { en.hole = t.checked; }));
  on('eLab', 'change', edit((en, t) => { en.label = t.value.trim() || undefined; }));
  on('eTxt', 'change', edit((en, t) => { en.text = t.value; })); on('eTh', 'change', edit((en, t) => { en.h = +t.value || 40; }));
  on('ewKind', 'change', edit((en, t) => { en.kind = t.value; })); on('ewA', 'change', edit((en, t) => { en.a = +t.value || 4; })); on('ewAround', 'change', edit((en, t) => { en.around = t.checked; })); on('ewLen', 'change', edit((en, t) => { en.len = +t.value || 0; }));
  on('mProf', 'change', e => { if (!e.target.value) return; snapshot(); for (const id of st.sel) { const en = byEid(id); if (en?.type === 'line') en.profile = e.target.value; } changed(); });
  on('eDel', 'click', () => { snapshot(); doc.entities = doc.entities.filter(en => !st.sel.has(en.id)); st.sel.clear(); changed(); });
  on('eDup', 'click', () => { snapshot(); const off = 50; const copies = doc.entities.filter(en => st.sel.has(en.id)).map(en => ({ ...shifted(JSON.parse(JSON.stringify(en)), off, -off), id: uid() })); doc.entities.push(...copies); st.sel = new Set(copies.map(c => c.id)); changed(); toast('Skopiowano – przesuń kopię narzędziem Przesuń (M)'); });
}

/* ================= ZMIANY, ZAPIS ================= */
let rb3 = null;
function changed() { st.dirty = true; panel(); draw(); clearTimeout(rb3); rb3 = setTimeout(() => v3.rebuild(), 60); $('title').textContent = (doc.name || 'Projekt') + (st.dirty ? ' •' : ''); }
function autosave() { if (DEMO) return; try { localStorage.setItem('sp_autosave', JSON.stringify(doc)); $('saved').textContent = 'auto-zapis ' + new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch { $('saved').textContent = 'auto-zapis: brak miejsca'; } }
setInterval(autosave, 30000);
addEventListener('beforeunload', autosave);
function demoBlock() { toast('🔒 Wersja demo – zapis i eksport w pełnej wersji (konradszewcctvg.org)'); return DEMO; }
async function saveFile() {
  if (demoBlock()) return;
  const data = JSON.stringify(doc, null, 1), name = (doc.name || 'projekt').replace(/[\\/:*?"<>|]/g, '_') + '.cctvgw';
  if (window.showSaveFilePicker) { try { const h = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'Projekt CCTVG Spawacz CAD', accept: { 'application/json': ['.cctvgw'] } }] }); const w = await h.createWritable(); await w.write(data); await w.close(); st.dirty = false; changed(); toast('Zapisano: ' + h.name); return; } catch (e) { if (e.name === 'AbortError') return; } }
  download(data, name, 'application/json'); st.dirty = false; changed();
}
function openFile() { $('fileIn').click(); }
$('fileIn').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.entities)) throw 0; loadDoc(d); toast('Otwarto ' + f.name); } catch { toast('To nie jest plik projektu CCTVG Spawacz CAD'); } });
function loadDoc(d) { doc = Object.assign(blankDoc(), d); hist.undo = []; hist.redo = []; st.sel.clear(); st.dirty = false; loadUnderlay(); v3.refit(); changed(); fit(); }
function download(content, name, type) { const u = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type })); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000); }
function loadUnderlay() { underlayImg = null; if (doc.underlay?.src) { const im = new Image(); im.onload = () => { underlayImg = im; draw(); }; im.src = doc.underlay.src; } }

/* ================= LISTA CIĘCIA / ARKUSZ ================= */
function cutTable(cl) { return `<table class="tbl"><thead><tr><th>Poz.</th><th>Profil</th><th>Długość [mm]</th><th>Cięcia</th><th>Szt.</th><th>kg/szt.</th><th>kg razem</th></tr></thead><tbody>${cl.map(r => `<tr><td>${r.pos}</td><td>${esc(r.profile.name)}</td><td><b>${fmt(r.length)}</b></td><td>${r.cuts.map(c => c === 90 ? '⊥ 90°' : '∠ ' + fmt(c, c % 1 ? 1 : 0) + '°').join(' / ')}</td><td>${r.qty}</td><td>${fmt(r.kg, 2)}</td><td>${fmt(r.kg * r.qty, 2)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Brak belek z profilu – narysuj je narzędziem Belka (B).</td></tr>'}</tbody></table>`; }
function openCutList() {
  const t = totals(doc), plan = stockPlan(t.cl), w = weldSummary(doc);
  const plates = doc.entities.filter(e => e.type === 'rect' && e.plate);
  showDialog('Lista cięcia i zestawienie materiałów', `${cutTable(t.cl)}
   ${plates.length ? `<h4>Blachy</h4><table class="tbl"><thead><tr><th>Wymiar [mm]</th><th>Grubość</th><th>Otwory</th><th>kg</th></tr></thead><tbody>${plates.map(e => { const ww = Math.abs(e.b.x - e.a.x), hh = Math.abs(e.b.y - e.a.y); const holes = doc.entities.filter(c => c.type === 'circle' && c.hole && c.c.x > Math.min(e.a.x, e.b.x) && c.c.x < Math.max(e.a.x, e.b.x) && c.c.y > Math.min(e.a.y, e.b.y) && c.c.y < Math.max(e.a.y, e.b.y)).length; return `<tr><td>${fmt(ww)} × ${fmt(hh)}</td><td>${e.plate} mm</td><td>${holes}</td><td>${fmt(ww * hh * e.plate * 7.85e-6, 2)}</td></tr>`; }).join('')}</tbody></table>` : ''}
   <h4>Zakup prętów (6 m, rzaz 3 mm)</h4><table class="tbl"><thead><tr><th>Profil</th><th>Prętów 6 m</th><th>Potrzeba [m]</th><th>Odpad [m]</th></tr></thead><tbody>${plan.map(p => `<tr><td>${esc(p.profile.name)}</td><td><b>${p.bars}</b></td><td>${fmt(p.total / 1000, 2)}</td><td>${fmt(p.waste / 1000, 2)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">—</td></tr>'}</tbody></table>
   <div class="stats"><div><b>${fmt(t.kg, 1)} kg</b><span>masa stali</span></div><div><b>${fmt(t.paint, 2)} m²</b><span>malowanie</span></div><div><b>${w.count} / ${fmt(w.lengthMm / 1000, 2)} m</b><span>spoiny / długość</span></div><div><b>${fmt(w.wireKg, 2)} kg</b><span>drut ~ (szacunek)</span></div></div>
   <div class="row2"><button class="btn" id="dlCsv">⬇ CSV / Excel</button><button class="btn" id="dlSheet">🖨 Arkusz rysunkowy</button></div>`);
  $('dlCsv').onclick = () => { if (demoBlock()) return; const q = v => '"' + String(v).replace(/"/g, '""') + '"'; const rows = [['Poz', 'Profil', 'Długość mm', 'Cięcie 1', 'Cięcie 2', 'Szt', 'kg/szt', 'kg razem']].concat(t.cl.map(r => [r.pos, r.profile.name, r.length, r.cuts[0], r.cuts[1], r.qty, r.kg.toFixed(2).replace('.', ','), (r.kg * r.qty).toFixed(2).replace('.', ',')])); download('﻿' + rows.map(r => r.map(q).join(';')).join('\r\n'), (doc.name || 'projekt') + '-lista-ciecia.csv', 'text/csv'); };
  $('dlSheet').onclick = openSheet;
}
function render2DImage(Wpx, Hpx) {
  const old = { W, H, DPR, view: { ...st.view }, theme: st.theme, sel: st.sel, grid: st.grid, tool: st.tool, pts: st.pts, under: underlayImg }; underlayImg = null;
  const can = document.createElement('canvas'); can.width = Wpx; can.height = Hpx; const oldCx = cxRef.c; cxRef.c = can.getContext('2d');
  W = Wpx; H = Hpx; DPR = 1; st.theme = 'light'; st.sel = new Set(); st.grid = false; st.tool = 'select'; st.pts = []; st.view.rot = 0;
  const b = bbox(doc.entities) || { x0: -500, y0: -500, x1: 500, y1: 500 }; st.view.ox = (b.x0 + b.x1) / 2; st.view.oy = (b.y0 + b.y1) / 2; st.view.s = Math.min((W - 80) / Math.max(1, b.x1 - b.x0), (H - 80) / Math.max(1, b.y1 - b.y0));
  const scale = st.view.s; draw(); const url = can.toDataURL('image/png');
  cxRef.c = oldCx; W = old.W; H = old.H; DPR = old.DPR; Object.assign(st.view, old.view); underlayImg = old.under; st.theme = old.theme; st.sel = old.sel; st.grid = old.grid; st.tool = old.tool; st.pts = old.pts; draw();
  return { url, scale };
}
const cxRef = { get c() { return cx; }, set c(v) { cx = v; } };
function niceScale(pxPerMm, mmPerPx = 0.264) { const real = 1 / (pxPerMm * mmPerPx); const opts = [1, 2, 2.5, 5, 10, 15, 20, 25, 50, 100]; const r = opts.find(o => o >= real) || Math.ceil(real); return '1:' + r; }
function openSheet() {
  if (DEMO) { toast('🖨 W wersji demo arkusz jest tylko podglądem – druk i PDF w pełnej wersji'); }
  const img = render2DImage(1700, 1000), shot = v3.snapshot(), t = totals(doc), w = weldSummary(doc);
  const win = open('', '_blank'); if (!win) return toast('Zezwól na wyskakujące okna');
  win.document.write(`<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${esc(doc.name)} – arkusz</title><style>@page{size:A3 landscape;margin:8mm}body{font:12px Segoe UI,Arial;margin:0;color:#111}.sheet{border:2px solid #111;padding:8px;display:grid;grid-template-columns:3fr 1.25fr;gap:8px;min-height:calc(100vh - 20px);box-sizing:border-box}.draw{border:1px solid #111;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;min-height:70vh}.draw img{max-height:85vh}.draw img{max-width:100%;max-height:100%}${DEMO ? '.draw:after{content:"DEMO";position:absolute;font:800 160px Arial;color:rgba(0,0,0,.07);transform:rotate(-20deg)}' : ''}.side{display:flex;flex-direction:column;gap:8px}.iso{border:1px solid #111;height:30%;display:flex;align-items:center;justify-content:center;overflow:hidden}.iso img{max-width:100%;max-height:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #111;padding:3px 5px;text-align:left;font-size:11px}th{background:#eee}.tb td{font-size:12px}.tb .big{font-size:18px;font-weight:800}.btn{position:fixed;top:10px;right:10px;padding:10px 16px;font-weight:700}@media print{.btn{display:none}}</style></head><body><button class="btn" onclick="print()">Drukuj / zapisz PDF</button><div class="sheet"><div class="draw"><img src="${img.url}"></div><div class="side"><div class="iso"><img src="${shot}"></div><div style="overflow:auto;flex:1">${cutTable(t.cl).replace('class="tbl"', '')}<p>Spoiny: ${w.count} szt., ${fmt(w.lengthMm / 1000, 2)} m · drut ~${fmt(w.wireKg, 2)} kg · malowanie ${fmt(t.paint, 2)} m²</p></div>
   <table class="tb"><tr><td colspan="2" class="big">${esc(doc.name || 'Projekt')}</td></tr><tr><td>Klient</td><td>${esc(doc.client || '—')}</td></tr><tr><td>Rysował</td><td>${esc(doc.author || '—')}</td></tr><tr><td>Data</td><td>${new Date().toLocaleDateString('pl-PL')}</td></tr><tr><td>Masa</td><td><b>${fmt(t.kg, 1)} kg</b></td></tr><tr><td>Materiał</td><td>Stal S235JR</td></tr><tr><td>Skala rysunku</td><td>${niceScale(img.scale)} (orientacyjnie)</td></tr><tr><td colspan="2" style="font-size:10px">Wymiary w mm · ${APP} · CCTVG Konrad Szewc</td></tr></table></div></div></body></html>`);
  win.document.close();
}

/* ================= EKSPORT ================= */
function exportDXF() { if (demoBlock()) return; download(toDXF(doc), (doc.name || 'projekt') + '.dxf', 'application/dxf'); toast('Zapisano DXF – warstwy: PROFILE, OSIE, BLACHY, OTWORY, WYMIARY, SPOINY'); }
function exportPNG() { if (demoBlock()) return; const im = render2DImage(2400, 1600); download(dataURLtoBlob(im.url), (doc.name || 'projekt') + '.png'); }
function export3D() { if (demoBlock()) return; download(dataURLtoBlob(v3.snapshot()), (doc.name || 'projekt') + '-3d.png'); }
function dataURLtoBlob(u) { const [h, b] = u.split(','), bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: h.match(/:(.*?);/)[1] }); }

/* ================= ZDJĘCIE SZKICU ================= */
function openSketch() {
  showDialog('Rysunek ze zdjęcia szkicu (beta)', `<p>Wczytaj zdjęcie odręcznego szkicu (długopis na kartce). Program znajdzie linie, wyprostuje kąty 0°/45°/90° i połączy naroża. Potem podajesz jeden prawdziwy wymiar, a cały rysunek przeskaluje się do milimetrów.</p>
  <label>Zdjęcie szkicu (JPG, PNG)<input type="file" id="skFile" accept="image/*"></label>
  <label class="chk"><input type="checkbox" id="skBeam" checked> zamień linie na belki z wybranego profilu (${esc(byId(st.profile)?.name || '')})</label>
  <label class="chk"><input type="checkbox" id="skUnder" checked> zostaw zdjęcie jako półprzezroczysty podkład do sprawdzenia</label>
  <p id="skMsg" class="muted"></p><canvas id="skPrev" style="max-width:100%;display:none;border:1px solid var(--line);border-radius:8px"></canvas>
  <div class="row2"><button class="btn" id="skGo" disabled>Rozpoznaj rysunek</button><button class="btn ghost" id="skOnly" disabled>Tylko podkład do odrysowania</button></div>`);
  let img = null;
  $('skFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { img = new Image(); img.onload = () => { $('skGo').disabled = false; $('skOnly').disabled = false; const c = $('skPrev'); c.style.display = 'block'; const k = Math.min(1, 520 / img.naturalWidth); c.width = img.naturalWidth * k; c.height = img.naturalHeight * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); $('skMsg').textContent = `${img.naturalWidth} × ${img.naturalHeight} px`; }; img.src = r.result; }; r.readAsDataURL(f); };
  const place = (pxW, pxH) => { const mmW = 1000, k = mmW / pxW; return { k, x: -mmW / 2, y: -pxH * k / 2 }; };
  $('skOnly').onclick = () => { const pl = place(img.naturalWidth, img.naturalHeight); setUnderlay(img, pl); closeDialog(); fit([{ type: 'rect', a: { x: pl.x, y: pl.y }, b: { x: pl.x + 1000, y: pl.y + img.naturalHeight * pl.k } }]); startScaleUnder(); };
  $('skGo').onclick = async () => {
    $('skMsg').textContent = 'Rozpoznawanie… (kilka sekund)'; $('skGo').disabled = true; await new Promise(r => setTimeout(r, 30));
    const res = await recognizeSketch(img); const c = $('skPrev'), g = c.getContext('2d'), k2 = c.width / res.width; g.drawImage(img, 0, 0, c.width, c.height); g.strokeStyle = '#f97316'; g.lineWidth = 3; g.beginPath(); for (const s of res.segs) { g.moveTo(s.a.x * k2, s.a.y * k2); g.lineTo(s.b.x * k2, s.b.y * k2); } g.stroke();
    if (!res.segs.length) { $('skMsg').textContent = 'Nie znaleziono linii – spróbuj zdjęcia z lepszym światłem albo użyj „Tylko podkład”.'; $('skGo').disabled = false; return; }
    const longest = Math.max(...res.segs.map(s => dist(s.a, s.b)));
    $('skMsg').innerHTML = `Znaleziono <b>${res.segs.length}</b> linii. Podaj prawdziwą długość <b>najdłuższej linii</b> (zaznaczona na pomarańczowo):<br><input id="skLen" type="number" value="1000" style="width:140px"> mm <button class="btn" id="skOk">Wstaw do rysunku</button>`;
    $('skOk').onclick = () => { insertSketch(img, res, +$('skLen').value || 1000, $('skBeam').checked, $('skUnder').checked); closeDialog(); };
  };
}
function insertSketch(img, res, real, asBeams, under) {
  const longest = Math.max(...res.segs.map(s => dist(s.a, s.b))), k = real / longest, ox = -res.width * k / 2, oy = res.height * k / 2;
  const T = p => ({ x: Math.round(ox + p.x * k), y: Math.round(oy - p.y * k) });
  snapshot(); const ids = [];
  for (const s of res.segs) { const e = { id: uid(), type: 'line', a: T(s.a), b: T(s.b), fromSketch: true }; if (asBeams) e.profile = st.profile; doc.entities.push(e); ids.push(e.id); }
  if (under) setUnderlay(img, { k: k * res.width / img.naturalWidth, x: ox, y: oy - res.height * k }); else doc.underlay = null;
  st.sel = new Set(ids); changed(); fit(); v3.refit(); v3.rebuild();
  toast(`Wstawiono ${ids.length} linii ze szkicu. Sprawdź je na tle zdjęcia i popraw długości w panelu po prawej.`, 5000);
  return ids;
}
function setUnderlay(img, pl) { const c = document.createElement('canvas'); const k = Math.min(1, 1600 / img.naturalWidth); c.width = img.naturalWidth * k; c.height = img.naturalHeight * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); doc.underlay = { src: c.toDataURL('image/jpeg', 0.82), x: pl.x, y: pl.y, w: img.naturalWidth * pl.k, h: img.naturalHeight * pl.k, opacity: 0.45 }; loadUnderlay(); changed(); }
function startScaleUnder() { st.tool = 'scaleUnder'; st.pts = []; hint('Skalowanie: kliknij dwa końce odcinka o znanej długości na zdjęciu.'); toast('Kliknij dwa punkty o znanej odległości na zdjęciu', 4000); }

/* ================= DIALOGI ================= */
function showDialog(title, html) { $('dlgT').textContent = title; $('dlgB').innerHTML = html; $('dlg').showModal(); }
function closeDialog() { $('dlg').close(); }
$('dlgX').onclick = closeDialog;

/* ================= TRYBY, MOTYW ================= */
function setMode(m) { st.mode = m; document.body.dataset.mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m)); setTimeout(() => { resize(); v3.resize(); v3.rebuild(); }, 20); }
function setTheme(t) { st.theme = t; localStorage.setItem('sp_theme', t); document.documentElement.dataset.theme = t; v3.rebuild(); draw(); }
function toggle(k) { st[k] = !st[k]; $('t_' + k)?.classList.toggle('on', st[k]); toast({ grid: 'Siatka', snap: 'Przyciąganie', ortho: 'Tryb orto' }[k] + (st[k] ? ': włączone' : ': wyłączone'), 1200); draw(); }

/* ================= PRZYKŁADOWY PROJEKT ================= */
export function sampleGate() {
  const E = [], L = (a, b, profile) => E.push({ id: uid(), type: 'line', a, b, profile });
  const W2 = 1500, Hh = 1400, x0 = 0, y0 = 0;
  // słupki
  L({ x: -100, y: -400 }, { x: -100, y: 1600 }, 'zamkniety-80x80x4'); L({ x: 2 * W2 + 100, y: -400 }, { x: 2 * W2 + 100, y: 1600 }, 'zamkniety-80x80x4');
  for (const sx of [x0, W2 + 20]) {
    const w = W2 - 20; // skrzydło
    L({ x: sx, y: y0 }, { x: sx + w, y: y0 }, 'zamkniety-60x40x3'); L({ x: sx + w, y: y0 }, { x: sx + w, y: y0 + Hh }, 'zamkniety-60x40x3');
    L({ x: sx + w, y: y0 + Hh }, { x: sx, y: y0 + Hh }, 'zamkniety-60x40x3'); L({ x: sx, y: y0 + Hh }, { x: sx, y: y0 }, 'zamkniety-60x40x3');
    for (let x = sx + 120; x < sx + w - 60; x += 120) L({ x, y: y0 + 30 }, { x, y: y0 + Hh - 30 }, 'zamkniety-20x20x2');
    E.push({ id: uid(), type: 'weld', p: { x: sx, y: y0 + Hh }, q: { x: sx + 180, y: y0 + Hh + 220 }, kind: 'pachwinowa', a: 3, around: true });
  }
  E.push({ id: uid(), type: 'rect', a: { x: 1440, y: 600 }, b: { x: 1600, y: 800 }, plate: 5 });
  E.push({ id: uid(), type: 'circle', c: { x: 1520, y: 700 }, r: 9, hole: true });
  E.push({ id: uid(), type: 'dim', a: { x: -100, y: -400 }, b: { x: 3100, y: -400 }, off: -180 });
  E.push({ id: uid(), type: 'dim', a: { x: 0, y: 0 }, b: { x: 0, y: 1400 }, off: 260 });
  E.push({ id: uid(), type: 'dim', a: { x: 0, y: 1400 }, b: { x: 1480, y: 1400 }, off: 160 });
  E.push({ id: uid(), type: 'text', p: { x: 0, y: 1850 }, text: 'Brama dwuskrzydłowa 3000 × 1400 – profile zamknięte', h: 60 });
  return { ...blankDoc(), name: 'Brama dwuskrzydłowa', client: 'Klient przykładowy', author: 'CCTVG', entities: E };
}

/* ================= LICENCJA ================= */
const LIC_API = 'https://kssagkxicloqifejauvf.supabase.co/functions/v1/validate-license', PRODUCT = 'cctvg-spawacz', GRACE = 72 * 3600e3;
function devId() { let d = localStorage.getItem('sp_dev'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('sp_dev', d); } return d; }
async function checkKey(k) { const r = await fetch(LIC_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ license_key: k.trim().toUpperCase(), product_code: PRODUCT, device_id: devId(), device_name: 'Spawacz CAD · ' + (navigator.platform || 'PC') }) }); let d = {}; try { d = await r.json(); } catch { } if (r.status >= 500) throw Error('server'); return d; }
async function licGate(silent) {
  if (DEMO) return true; let L = null; try { L = JSON.parse(localStorage.getItem('sp_lic') || 'null'); } catch { }
  if (L?.key) { try { const d = await checkKey(L.key); if (d.valid) { localStorage.setItem('sp_lic', JSON.stringify({ key: L.key, exp: d.expires_at || null, ok: Date.now() })); licBadge(); return true; } localStorage.removeItem('sp_lic'); showLic(d.message || 'Licencja wygasła lub została wyłączona.'); return false; }
    catch { if (Date.now() - (L.ok || 0) < GRACE) { licBadge(); return true; } showLic('Brak połączenia z serwerem licencji od ponad 72 godzin.'); return false; } }
  if (!silent) showLic(''); return false;
}
function licBadge() { let L = null; try { L = JSON.parse(localStorage.getItem('sp_lic') || 'null'); } catch { } $('lic').textContent = L ? ('Licencja ' + (L.exp ? 'do ' + new Date(L.exp).toLocaleDateString('pl-PL') : 'bezterminowa')) : ''; }
function showLic(msg) { $('licMsg').textContent = msg; $('licView').hidden = false; }
$('licForm')?.addEventListener('submit', async e => { e.preventDefault(); const k = $('licKey').value.trim().toUpperCase(); $('licMsg').textContent = 'Sprawdzanie…'; try { const d = await checkKey(k); if (!d.valid) { $('licMsg').textContent = d.message || 'Klucz nieprawidłowy.'; return; } localStorage.setItem('sp_lic', JSON.stringify({ key: k, exp: d.expires_at || null, ok: Date.now() })); $('licView').hidden = true; licBadge(); toast('Licencja aktywna – miłej pracy!'); } catch { $('licMsg').textContent = 'Brak połączenia z serwerem licencji.'; } });

/* ================= START ================= */
function bindUI() {
  document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { if (st.mode === '2d') setMode('split'); v3.view(b.dataset.view); });
  const act = { new: () => { if (doc.entities.length && !confirm('Zacząć nowy projekt? Niezapisane zmiany zostaną w auto-zapisie.')) return; autosave(); loadDoc({ ...blankDoc(), name: prompt('Nazwa projektu:', 'Nowy projekt') || 'Nowy projekt' }); },
    open: openFile, save: saveFile, undo, redo, cut: openCutList, sheet: openSheet, dxf: exportDXF, png: exportPNG, png3d: export3D, sketch: openSketch,
    theme: () => setTheme(st.theme === 'dark' ? 'light' : 'dark'), fit: () => st.mode === '3d' ? v3.fit() : fit(), rotL: () => rotateView(Math.PI / 2), rotR: () => rotateView(-Math.PI / 2), rot0: () => { st.view.rot = 0; draw(); },
    grid: () => toggle('grid'), snap: () => toggle('snap'), ortho: () => toggle('ortho'), help: () => showDialog('Skróty i polecenia', HELP), sample: () => loadDoc(sampleGate()),
    spin: () => { const on = !document.body.classList.toggle('nospin'); v3.setAutoRotate(on); },
    info: () => { const n = prompt('Nazwa projektu:', doc.name); if (n !== null) { doc.name = n; doc.client = prompt('Klient:', doc.client || '') ?? doc.client; doc.author = prompt('Rysował:', doc.author || '') ?? doc.author; changed(); } },
    underOp: () => { if (!doc.underlay) return toast('Brak podkładu – wczytaj zdjęcie szkicu'); doc.underlay.opacity = doc.underlay.opacity > 0.3 ? 0.15 : doc.underlay.opacity > 0.1 ? 0 : 0.45; draw(); },
    underDel: () => { if (doc.underlay && confirm('Usunąć zdjęcie-podkład?')) { doc.underlay = null; underlayImg = null; changed(); } } };
  document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act[b.dataset.act]?.());
  document.body.classList.add('nospin');
}
const HELP = `<table class="tbl"><tbody>
<tr><td><b>V</b> zaznacz · <b>L</b> linia · <b>B</b> belka · <b>P</b> prostokąt · <b>K</b> blacha · <b>O</b> okrąg · <b>W</b> wymiar · <b>T</b> tekst · <b>S</b> spoina · <b>M</b> przesuń</td></tr>
<tr><td>Rysując wpisz: <b>1200</b> Enter = długość w kierunku kursora · <b>500&lt;45</b> = 500 mm pod kątem 45° · <b>@300;200</b> = przesunięcie X;Y · <b>0;0</b> = punkt absolutny · prostokąt: <b>600;400</b></td></tr>
<tr><td>Kółko = powiększ do kursora · środkowy przycisk / spacja / prawy przycisk = przesuń · <b>F</b> = dopasuj</td></tr>
<tr><td>Obrót rysunku: <b>Ctrl + kółko</b> (co 1°, z Shift co 15°) · <b>R</b> = obrót o 90° · <b>Shift+R</b> w drugą stronę</td></tr>
<tr><td>3D: lewy przycisk = obracanie, prawy/środkowy = przesuwanie, kółko = zoom · widoki: przód, góra, bok, izometria</td></tr>
<tr><td><b>Shift</b> podczas rysowania = kąty co 45° · <b>F8</b> orto 90° · <b>F3</b> przyciąganie · <b>G</b> siatka · <b>1/2/3</b> = 2D / 3D / 2D+3D</td></tr>
<tr><td><b>Ctrl+Z / Ctrl+Y</b> cofnij / ponów · <b>Ctrl+S</b> zapisz · <b>Ctrl+O</b> otwórz · <b>Ctrl+P</b> arkusz · <b>Delete</b> usuń · <b>Esc</b> przerwij</td></tr></tbody></table>`;

async function start() {
  document.documentElement.dataset.theme = st.theme; bindUI(); resize();
  let saved = null; if (!DEMO) { try { saved = JSON.parse(localStorage.getItem('sp_autosave') || 'null'); } catch { } }
  if (DEMO) loadDoc(sampleGate()); else if (saved?.entities?.length) { loadDoc(saved); toast('Przywrócono ostatnią pracę z auto-zapisu'); } else { loadDoc(sampleGate()); doc.name = 'Przykład – brama'; }
  setTool('select'); setMode('split'); setTimeout(() => { fit(); v3.refit(); v3.rebuild(); }, 80); $('t_grid').classList.add('on'); $('t_snap').classList.add('on');
  if (!DEMO) { await licGate(); setInterval(() => licGate(true), 30 * 60e3); }
  window.SP = { w2s, recognizeSketch, insertSketch, cutList, get doc() { return doc; }, st, setTool, commitPoint, setMode, v3, fit, loadDoc, sampleGate, changed, openCutList, openSketch, openSheet, rotateView, draw, selChanged, setTheme, toast, closeDialog, snapshot, uid };
  if (DEMO && window.startDemo) window.startDemo();
}
start();
