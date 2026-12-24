// Operacje na zaznaczeniu: przesunięcie, obrót, lustro, skala, kopie i szyk. Czyste funkcje na danych projektu.
import { uid } from './util.js';
import { rectPts } from './geom.js';

const POINTS = ['a', 'b', 'c', 'p', 'q', 'v', 'p1', 'p2'];
const SIDES = ['left', 'bottom', 'right', 'top'];
const clone = (v) => JSON.parse(JSON.stringify(v));

export function mapPoints(entity, fn) {
  const out = { ...entity };
  for (const k of POINTS) if (out[k] && typeof out[k] === 'object') out[k] = fn(out[k]);
  return out;
}
export const translate = (entity, dx, dy) => mapPoints(entity, (p) => ({ x: p.x + dx, y: p.y + dy }));

export function scale(entity, k, origin) {
  const out = mapPoints(entity, (p) => ({ x: origin.x + (p.x - origin.x) * k, y: origin.y + (p.y - origin.y) * k }));
  if (out.r) out.r *= k;
  if (out.off) out.off *= k;
  if (out.type === 'curve') out.rise *= k;
  if (out.type === 'ornament') out.height *= k;
  return out;
}

/** Obrót o kąt w stopniach. Prostokąt przy kącie innym niż 90° zamienia się w cztery linie (blachy obracają się tylko co 90°). */
export function rotate(entity, deg, origin) {
  const turn = ((deg % 360) + 360) % 360;
  const quarter = turn % 90 === 0;
  const rad = (turn * Math.PI) / 180;
  const cos = quarter ? Math.round(Math.cos(rad)) : Math.cos(rad);
  const sin = quarter ? Math.round(Math.sin(rad)) : Math.sin(rad);
  const spin = (p) => ({ x: origin.x + (p.x - origin.x) * cos - (p.y - origin.y) * sin, y: origin.y + (p.x - origin.x) * sin + (p.y - origin.y) * cos });
  if (entity.type === 'rect' && !quarter) {
    if (entity.plate) return null;
    const c = rectPts(entity).map(spin);
    return c.map((p, i) => ({ id: i ? uid() : entity.id, type: 'line', a: p, b: c[(i + 1) % 4] }));
  }
  const out = mapPoints(entity, spin);
  if (out.type === 'text') out.rot = (((out.rot || 0) + turn + 180) % 360) - 180;
  if (out.type === 'infill') {
    if (!quarter) return null;
    // krawędzie pola są nazwane w układzie tralek (przy „poziomo” obróconym o -90°)
    const lay = (dir) => (out.kind === 'tralki' && dir === 'poziom' ? -1 : 0);
    const dir = out.dir || 'pion';
    if (out.kind === 'tralki' && (turn / 90) % 2) out.dir = dir === 'pion' ? 'poziom' : 'pion';
    const n = (turn / 90 + lay(out.dir) - lay(dir) + 8) % 4;
    out.members = Object.fromEntries(SIDES.map((s, i) => [SIDES[(i + n) % 4], entity.members[s]]));
    if (n === 2) [out.clearBottom, out.clearTop] = [entity.clearTop, entity.clearBottom];
  }
  return [out];
}

export function mirror(entity, axisX) {
  const out = mapPoints(entity, (p) => ({ x: 2 * axisX - p.x, y: p.y }));
  if (out.type === 'curve') out.rise = -out.rise;
  if (out.type === 'dim' && out.off) out.off = -out.off;
  if (out.type === 'ornament') out.flipX = !out.flipX;
  if (out.type === 'text') out.rot = -(out.rot || 0);
  if (out.type === 'infill') {
    const m = entity.members;
    if (out.kind === 'tralki' && out.dir === 'poziom') {
      out.members = { ...m, bottom: m.top, top: m.bottom };
      [out.clearBottom, out.clearTop] = [entity.clearTop, entity.clearBottom];
    } else out.members = { ...m, left: m.right, right: m.left };
  }
  return out;
}

/**
 * Kopie z nowymi identyfikatorami. Wypełnienie kopiowane razem z ramą dostaje odwołania do KOPII ramy;
 * wypełnienie bez kompletnej ramy w zaznaczeniu jest pomijane (kopia leżałaby na oryginale).
 */
export function duplicate(entities, dx = 0, dy = 0) {
  const ids = new Map(entities.map((e) => [e.id, uid()]));
  const out = [];
  for (const e of entities) {
    const copy = translate(clone(e), dx, dy);
    copy.id = ids.get(e.id);
    if (copy.type === 'infill') {
      const refs = Object.entries(copy.members || {}).filter(([, id]) => id);
      if (!refs.every(([, id]) => ids.has(id))) continue;
      copy.members = { ...copy.members, ...Object.fromEntries(refs.map(([side, id]) => [side, ids.get(id)])) };
    }
    out.push(copy);
  }
  return out;
}

/** Szyk prostokątny: columns × rows (łącznie z oryginałem). */
export function gridArray(entities, columns, rows, dx, dy) {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) if (r || c) out.push(...duplicate(entities, c * dx, r * dy));
  return out;
}

/** Dzieli linię/belkę w podanych punktach leżących na jej osi. */
export function splitLine(line, points) {
  const len = Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y);
  const at = (p) => ((p.x - line.a.x) * (line.b.x - line.a.x) + (p.y - line.a.y) * (line.b.y - line.a.y)) / len;
  const cuts = points.map(at).filter((s) => s > 1 && s < len - 1).sort((x, y) => x - y).filter((s, i, all) => !i || s - all[i - 1] > 1);
  if (!cuts.length) return [line];
  const stops = [0, ...cuts, len];
  const pt = (s) => ({ x: line.a.x + ((line.b.x - line.a.x) * s) / len, y: line.a.y + ((line.b.y - line.a.y) * s) / len });
  return stops.slice(1).map((s, i) => {
    const part = { ...line, id: i ? uid() : line.id, a: i ? pt(stops[i]) : { ...line.a }, b: s === len ? { ...line.b } : pt(s) };
    if (i) delete part.jointA;
    if (s !== len) delete part.jointB;
    return part;
  });
}

/** Prostokąt → rama z profilu; `outer` – czy prostokąt jest wymiarem zewnętrznym. */
export function rectToFrame(rect, profile, width, outer = true) {
  const [p0, , p2] = rectPts(rect);
  const inset = outer ? width / 2 : 0;
  if (p2.x - p0.x <= 2 * width || p2.y - p0.y <= 2 * width) return null;
  const c = [
    { x: p0.x + inset, y: p0.y + inset },
    { x: p2.x - inset, y: p0.y + inset },
    { x: p2.x - inset, y: p2.y - inset },
    { x: p0.x + inset, y: p2.y - inset },
  ];
  return c.map((p, i) => ({ id: uid(), type: 'line', a: p, b: c[(i + 1) % 4], profile }));
}
