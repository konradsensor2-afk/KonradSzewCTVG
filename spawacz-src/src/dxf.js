// Eksport DXF (AutoCAD R12 – czytają go programy do lasera, plazmy i CNC). Jednostka: milimetr.
import { byId } from './profiles.js';
import { ornamentPaths, pathOutline } from './ornaments.js';
import { bendWidth, curveOutline, curvePoints } from './curves.js';
import { balusterGeometry, sheetGeometry } from './frames.js';
import { memberEnds, memberOutline } from './cuts.js';
import { angDeg, bbox, dimGeom, mid, rectPts, weldLabel } from './geom.js';

const LAYERS = {
  0: 7, PROFILE: 7, OSIE: 8, PROFILE_GIETE: 7, OSIE_GIETE: 8, KOWALSTWO: 30, OSIE_KOWALSTWO: 8, BLACHY: 5, BLACHY_WYPELNIENIE: 5,
  OTWORY: 1, TRALKI: 3, OSIE_TRALEK: 8, KATY: 6, WYMIARY: 2, SPOINY: 1, OPISY: 7,
};
const PLAIN = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z', '×': 'x', '–': '-', '—': '-', '“': '"', '”': '"', '„': '"', '²': '2', '³': '3', '□': 'kw.', '○': 'O', '⚑': 'mont.', '…': '...', ' ': ' ' };

export function dxfText(text) {
  return String(text)
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^\x20-\x7e]/g, (c) => {
      if (c === 'Ø' || c === 'ø' || c === '⌀') return '%%c';
      if (c === '°') return '%%d';
      if (c === '±') return '%%p';
      const plain = PLAIN[c.toLowerCase()];
      if (!plain) return '?';
      return c === c.toLowerCase() ? plain : plain.toUpperCase();
    });
}

/** @param opts.only 'blachy' – tylko kontury blach i otwory (plik na laser / plazmę) */
export function toDXF(doc, { only = null } = {}) {
  const out = [];
  const n = (v) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(4);
  const line = (a, b, layer = '0') => out.push('0', 'LINE', '8', layer, '10', n(a.x), '20', n(a.y), '30', '0', '11', n(b.x), '21', n(b.y), '31', '0');
  const poly = (pts, layer, closed = true) => {
    const list = pts.filter((p, i) => !i || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 1e-4);
    if (closed && list.length > 2 && Math.hypot(list[0].x - list.at(-1).x, list[0].y - list.at(-1).y) < 1e-4) list.pop();
    if (list.length < 2) return;
    out.push('0', 'POLYLINE', '8', layer, '66', '1', '10', '0', '20', '0', '30', '0', '70', closed ? '1' : '0');
    for (const p of list) out.push('0', 'VERTEX', '8', layer, '10', n(p.x), '20', n(p.y), '30', '0');
    out.push('0', 'SEQEND', '8', layer);
  };
  const circle = (c, r, layer) => out.push('0', 'CIRCLE', '8', layer, '10', n(c.x), '20', n(c.y), '30', '0', '40', n(r));
  const text = (p, h, value, layer = 'OPISY', rot = 0) => out.push('0', 'TEXT', '8', layer, '10', n(p.x), '20', n(p.y), '30', '0', '40', n(h), '1', dxfText(value), '50', rot.toFixed(2));

  const plates = only === 'blachy';
  const box = bbox(doc.entities);
  const size = box ? Math.max(box.x1 - box.x0, box.y1 - box.y0) : 1000;
  const h = Math.min(60, Math.max(3, size / 80));
  const ends = memberEnds(doc.entities);

  for (const e of doc.entities) {
    if (e.type === 'rect') {
      if (!plates || e.plate) poly(rectPts(e), e.plate ? 'BLACHY' : '0');
      continue;
    }
    if (e.type === 'circle') {
      if (!plates || e.hole) circle(e.c, e.r, e.hole ? 'OTWORY' : '0');
      continue;
    }
    if (e.type === 'infill' && e.kind === 'blacha') {
      const g = sheetGeometry(doc.entities, e);
      if (g.ok) poly(g.outline, 'BLACHY_WYPELNIENIE');
      continue;
    }
    if (plates) continue;
    if (e.type === 'line') {
      if (e.profile && byId(e.profile)) {
        poly(memberOutline(e, ends.get(e.id)), 'PROFILE');
        line(e.a, e.b, 'OSIE');
      } else line(e.a, e.b);
    } else if (e.type === 'ornament') {
      const profile = byId(e.profile);
      for (const path of ornamentPaths(e)) {
        poly(path, 'OSIE_KOWALSTWO', false);
        if (!profile) continue;
        const { left, right, closed } = pathOutline(path, bendWidth(profile) / 2);
        if (closed) {
          poly(left, 'KOWALSTWO');
          poly(right, 'KOWALSTWO');
        } else poly([...left, ...right.slice().reverse()], 'KOWALSTWO');
      }
    } else if (e.type === 'curve') {
      const pts = curvePoints(e);
      const profile = byId(e.profile);
      poly(pts, 'OSIE_GIETE', false);
      if (profile) poly(curveOutline(e, bendWidth(profile) / 2, pts), 'PROFILE_GIETE');
    } else if (e.type === 'dim') {
      const g = dimGeom(e);
      line(e.a, g.p1, 'WYMIARY');
      line(e.b, g.p2, 'WYMIARY');
      line(g.p1, g.p2, 'WYMIARY');
      let rot = angDeg(g.p1, g.p2);
      if (rot > 90 || rot <= -90) rot += rot > 0 ? -180 : 180;
      text(mid(g.p1, g.p2), h, e.label || String(Math.round(g.L * 10) / 10), 'WYMIARY', rot);
    } else if (e.type === 'text') text(e.p, e.h || 30, e.text, 'OPISY', e.rot || 0);
    else if (e.type === 'infill') {
      const g = balusterGeometry(doc.entities, e);
      if (g.ok)
        for (const bar of g.bars) {
          poly(bar.outline, 'TRALKI');
          line(bar.a, bar.b, 'OSIE_TRALEK');
        }
    } else if (e.type === 'angdim') {
      line(e.v, e.p1, 'KATY');
      line(e.v, e.p2, 'KATY');
    } else if (e.type === 'weld') {
      const dir = e.q.x >= e.p.x ? 1 : -1;
      line(e.p, e.q, 'SPOINY');
      line(e.q, { x: e.q.x + dir * h * 5, y: e.q.y }, 'SPOINY');
      text({ x: e.q.x + (dir > 0 ? h * 0.5 : -h * 4.5), y: e.q.y + h * 0.4 }, h, weldLabel(e), 'SPOINY');
    }
  }
  const b = box || { x0: 0, y0: 0, x1: 1, y1: 1 };
  const names = Object.keys(LAYERS);
  const head = ['999', 'CCTVG Spawacz CAD - jednostka: mm', '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$EXTMIN', '10', n(b.x0), '20', n(b.y0), '30', '0', '9', '$EXTMAX', '10', n(b.x1), '20', n(b.y1), '30', '0', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0', '0', 'ENDTAB',
    '0', 'TABLE', '2', 'LAYER', '70', String(names.length)];
  for (const name of names) head.push('0', 'LAYER', '2', name, '70', '0', '62', String(LAYERS[name]), '6', 'CONTINUOUS');
  head.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  return [...head, ...out, '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n');
}
