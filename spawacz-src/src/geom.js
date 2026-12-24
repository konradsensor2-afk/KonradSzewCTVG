import { byId, kgPerM, perimeter } from './profiles.js';
import { ornamentPaths, pathOutline, pathLength, ornamentLabel } from './ornaments.js';
import { bendWidth, curveOutline, curvePoints, curveLength, curveLabel } from './curves.js';
import { balusterGeometry, holeKind, sheetGeometry, MATERIALS, drawWidth } from './frames.js';

var dist = (n, t) => Math.hypot(t.x - n.x, t.y - n.y),
  mid = (n, t) => ({
    x: (n.x + t.x) / 2,
    y: (n.y + t.y) / 2,
  }),
  angDeg = (n, t) => (Math.atan2(t.y - n.y, t.x - n.x) * 180) / Math.PI;
function distToSeg(n, t, e) {
  let i = e.x - t.x,
    s = e.y - t.y,
    r = i * i + s * s || 1e-9,
    o = ((n.x - t.x) * i + (n.y - t.y) * s) / r;
  o = Math.max(0, Math.min(1, o));
  return Math.hypot(n.x - t.x - o * i, n.y - t.y - o * s);
}
function segInter(n, t, e, i) {
  let s = {
      x: t.x - n.x,
      y: t.y - n.y,
    },
    r = {
      x: i.x - e.x,
      y: i.y - e.y,
    },
    o = s.x * r.y - s.y * r.x;
  if (Math.abs(o) < 1e-9) return null;
  let a = ((e.x - n.x) * r.y - (e.y - n.y) * r.x) / o,
    l = ((e.x - n.x) * s.y - (e.y - n.y) * s.x) / o;
  return a < -1e-6 || a > 1 + 1e-6 || l < -1e-6 || l > 1 + 1e-6
    ? null
    : {
        x: n.x + s.x * a,
        y: n.y + s.y * a,
      };
}
var rectPts = (n) => {
  let t = Math.min(n.a.x, n.b.x),
    e = Math.max(n.a.x, n.b.x),
    i = Math.min(n.a.y, n.b.y),
    s = Math.max(n.a.y, n.b.y);
  return [
    {
      x: t,
      y: i,
    },
    {
      x: e,
      y: i,
    },
    {
      x: e,
      y: s,
    },
    {
      x: t,
      y: s,
    },
  ];
};
function bbox(n) {
  let t = 1 / 0,
    e = 1 / 0,
    i = -1 / 0,
    s = -1 / 0,
    r = (o) => {
      t = Math.min(t, o.x);
      e = Math.min(e, o.y);
      i = Math.max(i, o.x);
      s = Math.max(s, o.y);
    };
  for (let o of n)
    if (o.type === 'line' || o.type === 'rect' || o.type === 'dim') {
      r(o.a);
      r(o.b);
      if (o.type === 'dim') {
        let a = dimGeom(o);
        r(a.p1);
        r(a.p2);
      }
    } else if (o.type === 'ornament') {
      let a = byId(o.profile);
      for (let l of ornamentPaths(o))
        if (a) {
          let { left: c, right: h } = pathOutline(l, bendWidth(a) / 2);
          c.forEach(r);
          h.forEach(r);
        } else l.forEach(r);
    } else if (o.type === 'curve') {
      let a = byId(o.profile);
      (a ? curveOutline(o, bendWidth(a) / 2) : curvePoints(o)).forEach(r);
    } else if (o.type === 'circle') {
      r({
        x: o.c.x - o.r,
        y: o.c.y - o.r,
      });
      r({
        x: o.c.x + o.r,
        y: o.c.y + o.r,
      });
    } else if (o.type === 'text') r(o.p);
    else if (o.type === 'weld') {
      r(o.p);
      r(o.q);
    } else if (o.type === 'angdim') {
      r(o.v);
      r(o.p1);
      r(o.p2);
    }
  return isFinite(t)
    ? {
        x0: t,
        y0: e,
        x1: i,
        y1: s,
      }
    : null;
}
function dimGeom(n) {
  let t = dist(n.a, n.b) || 1,
    e = -(n.b.y - n.a.y) / t,
    i = (n.b.x - n.a.x) / t;
  return {
    p1: {
      x: n.a.x + e * n.off,
      y: n.a.y + i * n.off,
    },
    p2: {
      x: n.b.x + e * n.off,
      y: n.b.y + i * n.off,
    },
    nx: e,
    ny: i,
    L: t,
  };
}
function endCut(n, t, e) {
  if ((t === 'a' ? n.jointA : n.jointB) === 'czolowe') return 90;
  let i = n[t],
    s = t === 'a' ? n.b : n.a;
  for (let r of e)
    if (r !== n) {
      for (let o of ['a', 'b'])
        if (dist(r[o], i) < 1) {
          let a = o === 'a' ? r.b : r.a,
            l = {
              x: s.x - i.x,
              y: s.y - i.y,
            },
            c = {
              x: a.x - i.x,
              y: a.y - i.y,
            },
            h = Math.abs(
              (Math.acos(Math.max(-1, Math.min(1, (l.x * c.x + l.y * c.y) / (Math.hypot(l.x, l.y) * Math.hypot(c.x, c.y))))) * 180) / Math.PI,
            );
          return h > 179 || (o === 'a' ? r.jointA : r.jointB) === 'czolowe' ? 90 : Math.round((h / 2) * 10) / 10;
        }
    }
  return 90;
}
function cutList(n) {
  let t = n.entities.filter((r) => r.type === 'line' && r.profile && byId(r.profile)),
    e = new Map();
  for (let r of t) {
    let o = byId(r.profile),
      a = dist(r.a, r.b),
      l = endCut(r, 'a', t),
      c = endCut(r, 'b', t),
      h = [l, c].sort((f, m) => f - m),
      u = `${o.id}|${a.toFixed(1)}|${h.join('/')}`,
      d = e.get(u) || {
        profile: o,
        length: a,
        cuts: h,
        qty: 0,
        ids: [],
      };
    d.qty++;
    d.ids.push(r.id);
    e.set(u, d);
  }
  for (let r of n.entities.filter((o) => o.type === 'curve' && byId(o.profile))) {
    let o = byId(r.profile),
      a = curveLength(r),
      l = curveLabel(r),
      c = JSON.stringify(['curve', o.id, dist(r.a, r.b).toFixed(3), r.shape, r.rise, r.cycles]),
      h = e.get(c) || {
        profile: o,
        length: a,
        cuts: [],
        bend: l,
        qty: 0,
        ids: [],
        axisLen: true,
      };
    h.qty++;
    h.ids.push(r.id);
    e.set(c, h);
  }
  for (let r of n.entities.filter((o) => o.type === 'ornament' && byId(o.profile))) {
    let o = byId(r.profile);
    ornamentPaths(r).forEach((a, l) => {
      let c = pathLength(a),
        h = ornamentLabel(r, l),
        u = JSON.stringify(['ornament', o.id, dist(r.a, r.b).toFixed(3), r.height, r.shape, l, c.toFixed(1)]),
        d = e.get(u) || {
          profile: o,
          length: c,
          cuts: [],
          bend: h,
          qty: 0,
          ids: [],
          axisLen: true,
        };
      d.qty++;
      d.ids.push(r.id);
      e.set(u, d);
    });
  }
  for (let r of n.entities.filter((o) => o.type === 'infill' && o.kind === 'tralki')) {
    let o = balusterGeometry(n.entities, r);
    if (o.ok)
      for (let a of o.bars) {
        let l = a.special.join('; '),
          c = JSON.stringify(['infill', o.profile.id, a.length.toFixed(1), a.cuts, l]),
          h = e.get(c) || {
            profile: o.profile,
            length: a.length,
            cuts: a.cuts,
            qty: 0,
            ids: [],
            infill: true,
            special: l,
            bend: l ? 'Tralka · ' + l : 'Tralka',
          };
        h.qty++;
        h.ids.push(r.id);
        e.set(c, h);
      }
  }
  let i = [...e.values()].sort((r, o) => r.profile.name.localeCompare(o.profile.name, 'pl') || o.length - r.length),
    s = 1;
  for (let r of i) {
    r.pos = s++;
    r.kg = (kgPerM(r.profile) * r.length) / 1e3;
  }
  return i;
}
function stockPlan(n, t = 6e3, e = 3) {
  let i = new Map();
  for (let r of n) {
    let o = i.get(r.profile.id) || {
      profile: r.profile,
      pieces: [],
    };
    for (let a = 0; a < r.qty; a++) o.pieces.push(r.length);
    i.set(r.profile.id, o);
  }
  let s = [];
  for (let { profile: r, pieces: o } of i.values()) {
    o.sort((c, h) => h - c);
    let a = [];
    for (let c of o) {
      if (c > t) {
        a.push({
          used: c,
          cuts: [c],
          over: true,
        });
        continue;
      }
      let h = a.find((u) => !u.over && t - u.used >= c + (u.cuts.length ? e : 0));
      if (h) {
        h.used += c + e;
        h.cuts.push(c);
      } else
        a.push({
          used: c,
          cuts: [c],
        });
    }
    let l = o.reduce((c, h) => c + h, 0);
    s.push({
      profile: r,
      bars: a.length,
      total: l,
      waste: Math.max(0, a.length * t - l),
      detail: a,
    });
  }
  return s;
}
function weldSummary(n) {
  let t = n.entities.filter((s) => s.type === 'weld'),
    e = 0,
    i = 0;
  for (let s of t) {
    let r = s.len || 0;
    if (!r) {
      let a = n.entities
        .filter(
          (l) =>
            l.profile &&
            byId(l.profile) &&
            ((l.type === 'line' && distToSeg(s.p, l.a, l.b) < 2) ||
              (l.type === 'curve' &&
                (() => {
                  let c = curvePoints(l);
                  return c.slice(1).some((h, u) => distToSeg(s.p, c[u], h) < 2);
                })()) ||
              (l.type === 'ornament' && ornamentPaths(l).some((c) => c.slice(1).some((h, u) => distToSeg(s.p, c[u], h) < 2)))),
        )
        .map((l) => perimeter(byId(l.profile)));
      r = a.length ? Math.min(...a) : 50;
    }
    e += r;
    let o = s.a || 3;
    i += o * o * r * 785e-8;
  }
  return {
    count: t.length,
    lengthMm: Math.round(e),
    wireKg: i / 0.85,
  };
}
function plateHoles(n, t) {
  let e = [],
    i = [];
  for (let s of n.entities)
    if (s.type === 'circle' && s.hole) {
      let r = holeKind(t, s.c, s.r);
      if (r.kind === 'otwor')
        e.push({
          ...s,
          area: r.area,
        });
      else if (r.kind === 'wyciecie')
        i.push({
          ...s,
          area: r.area,
        });
    }
  return {
    holes: e,
    cutouts: i,
  };
}
function sheetList(n) {
  let t = [];
  for (let e of n.entities)
    if (e.type === 'rect' && e.plate) {
      let i = rectPts(e),
        s = i[2].x - i[0].x,
        r = i[2].y - i[0].y,
        { holes: o, cutouts: a } = plateHoles(n, i),
        l = s * r,
        c = l - [...o, ...a].reduce((u, d) => u + d.area, 0),
        h = 7850;
      t.push({
        id: e.id,
        kind: 'blacha',
        name: `Blacha ${num1(s)} × ${num1(r)} mm`,
        W: s,
        H: r,
        t: e.plate,
        material: 'Stal S235',
        qty: 1,
        gross: l,
        net: c,
        kgGross: l * e.plate * 1e-9 * h,
        kgNet: c * e.plate * 1e-9 * h,
        holes: o.length,
        cutouts: a.length,
      });
    } else if (e.type === 'infill' && e.kind === 'blacha') {
      let i = sheetGeometry(n.entities, e);
      if (!i.ok) continue;
      t.push({
        id: e.id,
        kind: 'wypelnienie',
        name: `Blacha w ramie ${num1(i.W)} × ${num1(i.H)} mm`,
        W: i.W,
        H: i.H,
        t: i.t,
        material: (MATERIALS[i.material] || MATERIALS.stal)[0],
        qty: 1,
        gross: i.gross,
        net: i.net,
        kgGross: i.kgGross,
        kgNet: i.kgNet,
        holes: i.holes.length,
        cutouts: i.cutouts.length,
        volume: i.volume,
      });
    }
  return t;
}
var num1 = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
function totals(n) {
  let t = cutList(n),
    e = t.reduce((r, o) => r + o.kg * o.qty, 0),
    i = 0;
  for (let r of t) i += (perimeter(r.profile) * r.length * r.qty) / 1e6;
  let s = sheetList(n);
  for (let r of s) {
    e += r.kgNet;
    i += (2 * r.net) / 1e6;
  }
  return {
    kg: e,
    paint: i,
    cl: t,
    sheets: s,
  };
}
function toDXF(n) {
  let t = ['0', 'SECTION', '2', 'ENTITIES'],
    e = (s, r, o = '0') =>
      t.push('0', 'LINE', '8', o, '10', s.x.toFixed(3), '20', s.y.toFixed(3), '30', '0', '11', r.x.toFixed(3), '21', r.y.toFixed(3), '31', '0'),
    i = (s, r, o, a = 'OPISY', l = 0) =>
      t.push(
        '0',
        'TEXT',
        '8',
        a,
        '10',
        s.x.toFixed(3),
        '20',
        s.y.toFixed(3),
        '30',
        '0',
        '40',
        String(r),
        '1',
        o.replace(
          /[^\x20-\x7e]/g,
          (c) =>
            ({
              ą: 'a',
              ć: 'c',
              ę: 'e',
              ł: 'l',
              ń: 'n',
              ó: 'o',
              ś: 's',
              ź: 'z',
              ż: 'z',
              Ø: '%%c',
              '°': '%%d',
            })[c.toLowerCase()] || '?',
        ),
        '50',
        l.toFixed(2),
      );
  for (let s of n.entities)
    if (s.type === 'line') {
      if (s.profile && byId(s.profile)) {
        let r = drawWidth(s) / 2,
          o = dist(s.a, s.b) || 1,
          a = (-(s.b.y - s.a.y) / o) * r,
          l = ((s.b.x - s.a.x) / o) * r;
        e(
          {
            x: s.a.x + a,
            y: s.a.y + l,
          },
          {
            x: s.b.x + a,
            y: s.b.y + l,
          },
          'PROFILE',
        );
        e(
          {
            x: s.a.x - a,
            y: s.a.y - l,
          },
          {
            x: s.b.x - a,
            y: s.b.y - l,
          },
          'PROFILE',
        );
        e(
          {
            x: s.a.x + a,
            y: s.a.y + l,
          },
          {
            x: s.a.x - a,
            y: s.a.y - l,
          },
          'PROFILE',
        );
        e(
          {
            x: s.b.x + a,
            y: s.b.y + l,
          },
          {
            x: s.b.x - a,
            y: s.b.y - l,
          },
          'PROFILE',
        );
        e(s.a, s.b, 'OSIE');
      } else e(s.a, s.b);
    } else if (s.type === 'ornament') {
      let r = byId(s.profile);
      for (let o of ornamentPaths(s)) {
        for (let a = 1; a < o.length; a++) e(o[a - 1], o[a], 'OSIE_KOWALSTWO');
        if (r) {
          let { left: a, right: l, closed: c } = pathOutline(o, bendWidth(r) / 2);
          for (let h of [a, l]) for (let u = 1; u < h.length; u++) e(h[u - 1], h[u], 'KOWALSTWO');
          c || (e(a[0], l[0], 'KOWALSTWO'), e(a.at(-1), l.at(-1), 'KOWALSTWO'));
        }
      }
    } else if (s.type === 'curve') {
      let r = curvePoints(s),
        o = byId(s.profile);
      for (let a = 1; a < r.length; a++) e(r[a - 1], r[a], 'OSIE_GIETE');
      if (o) {
        let a = curveOutline(s, bendWidth(o) / 2, r);
        for (let l = 0; l < a.length; l++) e(a[l], a[(l + 1) % a.length], 'PROFILE_GIETE');
      }
    } else if (s.type === 'rect') {
      let r = rectPts(s);
      for (let o = 0; o < 4; o++) e(r[o], r[(o + 1) % 4], s.plate ? 'BLACHY' : '0');
    } else if (s.type === 'circle')
      t.push('0', 'CIRCLE', '8', s.hole ? 'OTWORY' : '0', '10', s.c.x.toFixed(3), '20', s.c.y.toFixed(3), '30', '0', '40', s.r.toFixed(3));
    else if (s.type === 'dim') {
      let r = dimGeom(s);
      e(s.a, r.p1, 'WYMIARY');
      e(s.b, r.p2, 'WYMIARY');
      e(r.p1, r.p2, 'WYMIARY');
      i(mid(r.p1, r.p2), 2.5 * (n.textScale || 10), String(Math.round(r.L)), 'WYMIARY', angDeg(r.p1, r.p2));
    } else if (s.type === 'text') i(s.p, s.h || 30, s.text);
    else if (s.type === 'infill' && s.kind === 'tralki') {
      let r = balusterGeometry(n.entities, s);
      if (r.ok)
        for (let o of r.bars) {
          let a = o.outline;
          for (let l = 0; l < a.length; l++) e(a[l], a[(l + 1) % a.length], 'TRALKI');
          e(o.a, o.b, 'OSIE_TRALEK');
        }
    } else if (s.type === 'infill' && s.kind === 'blacha') {
      let r = sheetGeometry(n.entities, s);
      if (r.ok) {
        let o = r.outline;
        for (let a = 0; a < o.length; a++) e(o[a], o[(a + 1) % o.length], 'BLACHY_WYPELNIENIE');
      }
    } else if (s.type === 'angdim') {
      e(s.v, s.p1, 'KATY');
      e(s.v, s.p2, 'KATY');
    } else if (s.type === 'weld') {
      e(s.p, s.q, 'SPOINY');
      e(
        s.q,
        {
          x: s.q.x + 120,
          y: s.q.y,
        },
        'SPOINY',
      );
      i(
        {
          x: s.q.x + 10,
          y: s.q.y + 8,
        },
        25,
        weldLabel(s),
        'SPOINY',
      );
    }
  t.push('0', 'ENDSEC', '0', 'EOF');
  return t.join(`\r
`);
}
var WELD_KINDS = {
    pachwinowa: 'pachwinowa (trójkąt)',
    I: 'czołowa I',
    V: 'czołowa V',
    X: 'czołowa X',
    Y: 'czołowa Y',
    K: 'czołowa K',
  },
  weldLabel = (n) => (n.kind === 'pachwinowa' ? 'a' + (n.a || 4) : n.kind + (n.a ? ' ' + n.a : '')) + (n.around ? ' ○' : '') + (n.site ? ' ⚑' : '');
export { WELD_KINDS, bbox, dist, mid, angDeg, rectPts, dimGeom, segInter, distToSeg, totals, weldSummary, stockPlan, toDXF, cutList };
