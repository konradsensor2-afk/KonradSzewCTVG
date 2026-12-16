// Geometria 2D, lista cięcia, eksport DXF
import { byId, kgPerM, perimeter, width2d } from './profiles.js';

export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const angDeg = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
export function distToSeg(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1e-9; let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); }
export function segInter(a, b, c, d) { const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y }, den = r.x * s.y - r.y * s.x; if (Math.abs(den) < 1e-9) return null; const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den, u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den; if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) return null; return { x: a.x + r.x * t, y: a.y + r.y * t }; }
export const rectPts = e => { const x0 = Math.min(e.a.x, e.b.x), x1 = Math.max(e.a.x, e.b.x), y0 = Math.min(e.a.y, e.b.y), y1 = Math.max(e.a.y, e.b.y); return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]; };

export function bbox(entities) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); };
  for (const e of entities) {
    if (e.type === 'line' || e.type === 'rect' || e.type === 'dim') { add(e.a); add(e.b); if (e.type === 'dim') { const n = dimGeom(e); add(n.p1); add(n.p2); } }
    else if (e.type === 'circle') { add({ x: e.c.x - e.r, y: e.c.y - e.r }); add({ x: e.c.x + e.r, y: e.c.y + e.r }); }
    else if (e.type === 'text') add(e.p);
    else if (e.type === 'weld') { add(e.p); add(e.q); }
  }
  if (!isFinite(x0)) return null;
  return { x0, y0, x1, y1 };
}
export function dimGeom(e) {
  const L = dist(e.a, e.b) || 1, nx = -(e.b.y - e.a.y) / L, ny = (e.b.x - e.a.x) / L;
  return { p1: { x: e.a.x + nx * e.off, y: e.a.y + ny * e.off }, p2: { x: e.b.x + nx * e.off, y: e.b.y + ny * e.off }, nx, ny, L };
}

// Kąt cięcia końca belki: szukamy innej belki dotykającej końca – cięcie na ucios (połowa kąta między belkami)
function endCut(e, end, beams) {
  const P = e[end], other = end === 'a' ? e.b : e.a;
  for (const f of beams) {
    if (f === e) continue;
    for (const fe of ['a', 'b']) {
      if (dist(f[fe], P) < 1) {
        const fo = fe === 'a' ? f.b : f.a;
        const v1 = { x: other.x - P.x, y: other.y - P.y }, v2 = { x: fo.x - P.x, y: fo.y - P.y };
        const ang = Math.abs(Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y))))) * 180 / Math.PI);
        if (ang > 179) return 90; // na przedłużeniu – prosto
        return Math.round(ang / 2 * 10) / 10;
      }
    }
    // koniec dochodzi do boku innej belki (T) – cięcie prosto
  }
  return 90;
}

export function cutList(doc) {
  const beams = doc.entities.filter(e => e.type === 'line' && e.profile && byId(e.profile));
  const rows = new Map();
  for (const e of beams) {
    const p = byId(e.profile), L = Math.round(dist(e.a, e.b));
    const c1 = endCut(e, 'a', beams), c2 = endCut(e, 'b', beams);
    const cuts = [c1, c2].sort((x, y) => x - y);
    const key = `${p.id}|${L}|${cuts.join('/')}`;
    const r = rows.get(key) || { profile: p, length: L, cuts, qty: 0, ids: [] };
    r.qty++; r.ids.push(e.id); rows.set(key, r);
  }
  const list = [...rows.values()].sort((a, b) => a.profile.name.localeCompare(b.profile.name, 'pl') || b.length - a.length);
  let n = 1; for (const r of list) { r.pos = n++; r.kg = kgPerM(r.profile) * r.length / 1000; }
  return list;
}
// Rozkrój z prętów handlowych (first-fit decreasing), rzaz 3 mm
export function stockPlan(list, bar = 6000, kerf = 3) {
  const byProf = new Map();
  for (const r of list) { const a = byProf.get(r.profile.id) || { profile: r.profile, pieces: [] }; for (let i = 0; i < r.qty; i++) a.pieces.push(r.length); byProf.set(r.profile.id, a); }
  const out = [];
  for (const { profile, pieces } of byProf.values()) {
    pieces.sort((a, b) => b - a); const bars = [];
    for (const L of pieces) { if (L > bar) { bars.push({ used: L, cuts: [L], over: true }); continue; } const b = bars.find(b => !b.over && bar - b.used >= L + (b.cuts.length ? kerf : 0)); if (b) { b.used += L + kerf; b.cuts.push(L); } else bars.push({ used: L, cuts: [L] }); }
    const total = pieces.reduce((s, x) => s + x, 0);
    out.push({ profile, bars: bars.length, total, waste: Math.max(0, bars.length * bar - total), detail: bars });
  }
  return out;
}
export function weldSummary(doc) {
  const welds = doc.entities.filter(e => e.type === 'weld');
  let len = 0, metalKg = 0;
  for (const w of welds) {
    // długość spoiny: obwód najmniejszego profilu w punkcie spoiny (spoina obwodowa) lub podana ręcznie
    let L = w.len || 0;
    if (!L) { const touching = doc.entities.filter(e => e.type === 'line' && e.profile && (dist(e.a, w.p) < 2 || dist(e.b, w.p) < 2 || distToSeg(w.p, e.a, e.b) < 2)).map(e => perimeter(byId(e.profile))); L = touching.length ? Math.min(...touching) : 50; }
    len += L; const a = w.a || 3; metalKg += a * a * L * 7.85e-6;
  }
  return { count: welds.length, lengthMm: Math.round(len), wireKg: metalKg / 0.85 };
}
export function totals(doc) {
  const cl = cutList(doc); let kg = cl.reduce((s, r) => s + r.kg * r.qty, 0), paint = 0;
  for (const r of cl) paint += perimeter(r.profile) * r.length * r.qty / 1e6;
  for (const e of doc.entities) if (e.type === 'rect' && e.plate) { const w = Math.abs(e.b.x - e.a.x), h = Math.abs(e.b.y - e.a.y); kg += w * h * e.plate * 7.85e-6; paint += 2 * w * h / 1e6; }
  return { kg, paint, cl };
}

export function toDXF(doc) {
  const out = ['0', 'SECTION', '2', 'ENTITIES'];
  const line = (a, b, layer = '0') => out.push('0', 'LINE', '8', layer, '10', a.x.toFixed(3), '20', a.y.toFixed(3), '30', '0', '11', b.x.toFixed(3), '21', b.y.toFixed(3), '31', '0');
  const text = (p, h, s, layer = 'OPISY', rot = 0) => out.push('0', 'TEXT', '8', layer, '10', p.x.toFixed(3), '20', p.y.toFixed(3), '30', '0', '40', String(h), '1', s.replace(/[^\x20-\x7e]/g, c => ({ 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z', 'Ø': '%%c', '°': '%%d' }[c.toLowerCase()] || '?')), '50', rot.toFixed(2));
  for (const e of doc.entities) {
    if (e.type === 'line') {
      if (e.profile && byId(e.profile)) { const w = width2d(byId(e.profile)) / 2, L = dist(e.a, e.b) || 1, nx = -(e.b.y - e.a.y) / L * w, ny = (e.b.x - e.a.x) / L * w;
        line({ x: e.a.x + nx, y: e.a.y + ny }, { x: e.b.x + nx, y: e.b.y + ny }, 'PROFILE'); line({ x: e.a.x - nx, y: e.a.y - ny }, { x: e.b.x - nx, y: e.b.y - ny }, 'PROFILE');
        line({ x: e.a.x + nx, y: e.a.y + ny }, { x: e.a.x - nx, y: e.a.y - ny }, 'PROFILE'); line({ x: e.b.x + nx, y: e.b.y + ny }, { x: e.b.x - nx, y: e.b.y - ny }, 'PROFILE'); line(e.a, e.b, 'OSIE'); }
      else line(e.a, e.b);
    } else if (e.type === 'rect') { const p = rectPts(e); for (let i = 0; i < 4; i++) line(p[i], p[(i + 1) % 4], e.plate ? 'BLACHY' : '0'); }
    else if (e.type === 'circle') out.push('0', 'CIRCLE', '8', e.hole ? 'OTWORY' : '0', '10', e.c.x.toFixed(3), '20', e.c.y.toFixed(3), '30', '0', '40', e.r.toFixed(3));
    else if (e.type === 'dim') { const g = dimGeom(e); line(e.a, g.p1, 'WYMIARY'); line(e.b, g.p2, 'WYMIARY'); line(g.p1, g.p2, 'WYMIARY'); text(mid(g.p1, g.p2), 2.5 * (doc.textScale || 10), String(Math.round(g.L)), 'WYMIARY', angDeg(g.p1, g.p2)); }
    else if (e.type === 'text') text(e.p, e.h || 30, e.text);
    else if (e.type === 'weld') { line(e.p, e.q, 'SPOINY'); line(e.q, { x: e.q.x + 120, y: e.q.y }, 'SPOINY'); text({ x: e.q.x + 10, y: e.q.y + 8 }, 25, weldLabel(e), 'SPOINY'); }
  }
  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\r\n');
}
export const WELD_KINDS = { pachwinowa: 'pachwinowa (trójkąt)', I: 'czołowa I', V: 'czołowa V', X: 'czołowa X', Y: 'czołowa Y', K: 'czołowa K' };
export const weldLabel = w => (w.kind === 'pachwinowa' ? 'a' + (w.a || 4) : w.kind + (w.a ? ' ' + w.a : '')) + (w.around ? ' ○' : '') + (w.site ? ' ⚑' : '');
