import { width2d, byId } from './profiles.js';
import { bendWidth, curvePoints } from './curves.js';

var distF = (n, t) => Math.hypot(t.x - n.x, t.y - n.y);
function sectionSize(n, t = 0) {
  if (!n)
    return {
      inPlane: 0,
      depth: 0,
    };
  let e, i;
  switch (n.kind) {
    case 'rura':
    case 'pret':
      e = i = n.d;
      break;
    case 'plaskownik':
      e = n.t ?? n.h;
      i = n.b;
      break;
    case 'zetownik':
      e = n.h;
      i = 2 * n.b - (n.t || 0);
      break;
    default:
      e = width2d(n);
      i = n.b ?? n.h;
  }
  return t === 90
    ? {
        inPlane: i,
        depth: e,
      }
    : {
        inPlane: e,
        depth: i,
      };
}
var drawWidth = (n) => {
    let t = n.profile && byId(n.profile);
    return t ? (n.type === 'curve' ? bendWidth(t) : sectionSize(t, n.secRot || 0).inPlane) : 0;
  },
  drawDepth = (n) => {
    let t = n.profile && byId(n.profile);
    return t
      ? n.type === 'curve'
        ? t.kind === 'plaskownik'
          ? t.t
          : t.kind === 'rura' || t.kind === 'pret'
            ? t.d
            : t.b
        : sectionSize(t, n.secRot || 0).depth
      : 0;
  };
function railEdges(n) {
  if (n.type !== 'line' && n.type !== 'curve') return null;
  let t = drawWidth(n) / 2,
    e = n.type === 'line' ? [n.a, n.b] : curvePoints(n);
  if (e.length < 2 || (distF(e[0], e.at(-1)) < 1e-9 && e.length === 2)) return null;
  let i = [],
    s = [];
  e.forEach((r, o) => {
    let a = e[Math.max(0, o - 1)],
      l = e[Math.min(e.length - 1, o + 1)],
      c = distF(a, l) || 1,
      h = -(l.y - a.y) / c,
      u = (l.x - a.x) / c;
    i.push({
      x: r.x + h * t,
      y: r.y + u * t,
    });
    s.push({
      x: r.x - h * t,
      y: r.y - u * t,
    });
  });
  return {
    axis: e,
    plus: i,
    minus: s,
    half: t,
  };
}
var isMember = (n) => (n.type === 'line' || n.type === 'curve') && !!(n.profile && byId(n.profile));
/** Prostokąt otaczający punkty. */
function boundsOf(points) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1 };
}
/** Krawędzie i strony wewnętrzne belek. Przeliczane tylko po zmianie rysunku, a nie przy każdym ruchu myszy. */
let edgeCache = { key: null };
function memberEdges(entities) {
  let key = '';
  const members = entities.filter(isMember);
  for (const m of members) key += m.type === 'line' ? `${m.id},${m.a.x},${m.a.y},${m.b.x},${m.b.y},${m.profile},${m.secRot || 0};` : JSON.stringify(m);
  if (key !== edgeCache.key) {
    const rails = new Map(members.map((m) => [m, railEdges(m)]));
    edgeCache = { key, sides: innerSides(members, rails), rails: members.map((m) => rails.get(m)) };
  }
  return { members, sides: edgeCache.sides, rails: edgeCache.rails };
}
function innerSides(n, rails = new Map()) {
  const railOf = (m) => {
    if (!rails.has(m)) rails.set(m, railEdges(m));
    return rails.get(m);
  };
  let t = n.filter(isMember),
    e = new Map(),
    i = (a, l) => {
      let c = [a.a, a.b],
        h = [l.a, l.b];
      if (c.some((d) => h.some((f) => distF(d, f) < 1))) return true;
      let u = (d, f) => {
        let m = railOf(f);
        if (!m) return false;
        for (let x = 1; x < m.axis.length; x++) if (distToSegF(d, m.axis[x - 1], m.axis[x]) < m.half + 1) return true;
        return false;
      };
      return c.some((d) => u(d, l)) || h.some((d) => u(d, a));
    },
    s = new Map(t.map((a) => [a.id, a.id])),
    r = (a) => {
      for (; s.get(a) !== a;) a = s.get(a);
      return a;
    };
  // Stykać się mogą tylko belki, których prostokąty na siebie zachodzą – resztę par pomijamy.
  const boxes = t
    .map((m) => {
      const rail = railOf(m), pad = (rail?.half || 0) + 1, b = boundsOf([m.a, m.b, ...(rail?.axis || [])]);
      return { m, x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad };
    })
    .sort((a, b) => a.x0 - b.x0);
  for (let a = 0; a < boxes.length; a++)
    for (let l = a + 1; l < boxes.length && boxes[l].x0 <= boxes[a].x1; l++)
      if (boxes[l].y0 <= boxes[a].y1 && boxes[l].y1 >= boxes[a].y0 && i(boxes[a].m, boxes[l].m)) s.set(r(boxes[a].m.id), r(boxes[l].m.id));
  let o = new Map();
  for (let a of t) {
    let l = r(a.id);
    (o.get(l) || o.set(l, []).get(l)).push(a);
  }
  for (let a of o.values()) {
    if (a.length < 3) {
      a.forEach((d) => e.set(d.id, 0));
      continue;
    }
    let l = 0,
      c = 0,
      h = 0;
    for (let d of a) {
      let f = railOf(d);
      if (!f) continue;
      for (let m of f.axis) {
        l += m.x;
        c += m.y;
        h++;
      }
    }
    let u = {
      x: l / h,
      y: c / h,
    };
    for (let d of a) {
      let f = railOf(d);
      if (!f) {
        e.set(d.id, 0);
        continue;
      }
      let m = f.axis[Math.floor(f.axis.length / 2)],
        x = Math.max(1, Math.floor(f.axis.length / 2)),
        y = f.axis[x - 1],
        p = f.axis[Math.min(f.axis.length - 1, x)],
        A = -(p.y - y.y),
        E = p.x - y.x,
        M = Math.sign(A * (u.x - m.x) + E * (u.y - m.y));
      e.set(d.id, M || 0);
    }
  }
  return e;
}
function distToSegF(n, t, e) {
  let i = e.x - t.x,
    s = e.y - t.y,
    r = i * i + s * s || 1e-12,
    o = ((n.x - t.x) * i + (n.y - t.y) * s) / r;
  o = Math.max(0, Math.min(1, o));
  return Math.hypot(n.x - t.x - o * i, n.y - t.y - o * s);
}
function lineInterExt(n, t, e, i, s = 0) {
  let r = {
      x: t.x - n.x,
      y: t.y - n.y,
    },
    o = {
      x: i.x - e.x,
      y: i.y - e.y,
    },
    a = r.x * o.y - r.y * o.x;
  if (Math.abs(a) < 1e-9) return null;
  let l = ((e.x - n.x) * o.y - (e.y - n.y) * o.x) / a,
    c = ((e.x - n.x) * r.y - (e.y - n.y) * r.x) / a,
    h = Math.hypot(r.x, r.y) || 1,
    u = Math.hypot(o.x, o.y) || 1,
    d = s / h,
    f = s / u;
  return l < -d - 1e-9 || l > 1 + d + 1e-9 || c < -f - 1e-9 || c > 1 + f + 1e-9
    ? null
    : {
        x: n.x + r.x * l,
        y: n.y + r.y * l,
      };
}
var SIDE_NAMES = {
    os: 'oś',
    wewn: 'wewn. krawędź',
    zewn: 'zewn. krawędź',
    '3d': 'powierzchnia 3D',
  },
  SNAP_MODES = [
    ['auto', 'Auto'],
    ['os', 'Oś'],
    ['wewn', 'Wewnętrzna krawędź'],
    ['zewn', 'Zewnętrzna krawędź'],
    ['3d', 'Powierzchnia 3D'],
  ];
function edgeSnaps(n, t, e, i = ['wewn', 'zewn']) {
  let { members, sides: s, rails } = memberEdges(n),
    r = [];
  for (let k = 0; k < members.length; k++) {
    let u = members[k],
      d = rails[k];
    if (!d) continue;
    let f = s.get(u.id) || 0,
      m = drawDepth(u);
    for (let [x, y] of [
      [1, d.plus],
      [-1, d.minus],
    ]) {
      let p = f === 0 || x === f ? 'wewn' : 'zewn';
      if (i.includes(p) || (f === 0 && i.length))
        r.push({
          e: u,
          poly: y,
          side: f === 0 ? 'kraw' : p,
          half: d.half,
          depth: m,
        });
    }
  }
  let o = [],
    a = (u) => (u === 'kraw' ? 'krawędź' : SIDE_NAMES[u]),
    l = (u, d, f, m) => {
      let x = distF(u, t);
      if (x <= e)
        o.push({
          p: u,
          d: x,
          kind: d,
          label: `${a(f.side)} · ${d}`,
          side: f.side,
          seg: m,
          id: f.e.id,
          depth: f.depth,
        });
    };
  for (let u of r) {
    let d = u.poly;
    l(d[0], 'koniec', u, [d[0], d[1]]);
    l(d.at(-1), 'koniec', u, [d.at(-2), d.at(-1)]);
    if (d.length === 2)
      l(
        {
          x: (d[0].x + d[1].x) / 2,
          y: (d[0].y + d[1].y) / 2,
        },
        'środek',
        u,
        d,
      );
    else l(d[Math.floor(d.length / 2)], 'środek', u, [d[Math.floor(d.length / 2) - 1], d[Math.floor(d.length / 2) + 1]]);
  }
  // Przecięcie w zasięgu kursora mogą dać tylko krawędzie leżące blisko niego.
  const reach = e + 2 * r.reduce((v, u) => Math.max(v, u.half), 0) + 2,
    near = r.filter((u) => {
      const b = boundsOf(u.poly);
      return t.x >= b.x0 - reach && t.x <= b.x1 + reach && t.y >= b.y0 - reach && t.y <= b.y1 + reach;
    });
  for (let u = 0; u < near.length; u++)
    for (let d = u + 1; d < near.length; d++) {
      let f = near[u],
        m = near[d];
      if (f.e === m.e) continue;
      let x = 2 * Math.max(f.half, m.half) + 1;
      for (let y = 1; y < f.poly.length; y++)
        for (let p = 1; p < m.poly.length; p++) {
          let A = lineInterExt(f.poly[y - 1], f.poly[y], m.poly[p - 1], m.poly[p], x);
          if (!A) continue;
          let E = distF(A, t);
          if (E > e) continue;
          let M = f.side === m.side && f.side !== 'kraw' ? 'narożnik' : 'przecięcie';
          o.push({
            p: A,
            d: E,
            kind: M,
            label: `${a(f.side === m.side ? f.side : 'kraw')} · ${M}`,
            side: f.side === m.side ? f.side : 'kraw',
            seg: [f.poly[y - 1], f.poly[y]],
            seg2: [m.poly[p - 1], m.poly[p]],
            id: f.e.id,
            depth: Math.max(f.depth, m.depth),
          });
        }
    }
  for (let u of r)
    for (let d = 1; d < u.poly.length; d++) {
      let f = u.poly[d - 1],
        m = u.poly[d],
        x = distToSegF(t, f, m);
      if (x > e) continue;
      let y = m.x - f.x,
        p = m.y - f.y,
        A = y * y + p * p || 1,
        E = Math.max(0, Math.min(1, ((t.x - f.x) * y + (t.y - f.y) * p) / A));
      o.push({
        p: {
          x: f.x + y * E,
          y: f.y + p * E,
        },
        d: x + e * 0.35,
        kind: 'na krawędzi',
        label: `${a(u.side)} · na krawędzi`,
        side: u.side,
        seg: [f, m],
        id: u.e.id,
        depth: u.depth,
      });
    }
  let c = {
    narożnik: 0.45,
    koniec: 0.35,
    środek: 0.2,
    przecięcie: 0.25,
    'na krawędzi': 0,
  };
  o.forEach((u) => (u.score = u.d - (c[u.kind] || 0) * e));
  o.sort((u, d) => u.score - d.score);
  let h = [];
  for (let u of o) h.some((d) => distF(d.p, u.p) < 1e-6 && d.kind === u.kind) || h.push(u);
  return h;
}
function crossX(n, t) {
  let e = [];
  for (let i = 1; i < n.length; i++) {
    let s = n[i - 1],
      r = n[i];
    if ((s.y - t) * (r.y - t) > 0 || s.y === r.y) {
      if (s.y === r.y && s.y === t) e.push(s.x, r.x);
      continue;
    }
    e.push(s.x + ((r.x - s.x) * (t - s.y)) / (r.y - s.y));
  }
  return e;
}
function crossY(n, t) {
  let e = [];
  for (let i = 1; i < n.length; i++) {
    let s = n[i - 1],
      r = n[i];
    if ((s.x - t) * (r.x - t) > 0 || s.x === r.x) {
      if (s.x === r.x && s.x === t) e.push(s.y, r.y);
      continue;
    }
    e.push(s.y + ((r.y - s.y) * (t - s.x)) / (r.x - s.x));
  }
  return e;
}
var FRAME_DIR = {
  pion: {
    f: (n) => n,
    i: (n) => n,
  },
  poziom: {
    f: (n) => ({
      x: n.y,
      y: -n.x,
    }),
    i: (n) => ({
      x: -n.y,
      y: n.x,
    }),
  },
};
function edgeMap(n, t = 'pion') {
  let e = FRAME_DIR[t].f,
    i = new Map();
  for (let s of n) {
    if (!isMember(s) && !(s.type === 'line' && !s.profile)) continue;
    let r = railEdges(s);
    if (r) i.set(s.id, [r.plus.map(e), r.minus.map(e)]);
  }
  return i;
}
function findFrame(n, t, e = 'pion') {
  let i = FRAME_DIR[e].f(t),
    s = edgeMap(n, e),
    r = {
      left: null,
      right: null,
      bottom: null,
      top: null,
    };
  for (let [o, a] of s)
    for (let l of a) {
      for (let c of crossX(l, i.y)) {
        if (c < i.x && (!r.left || c > r.left.v))
          r.left = {
            id: o,
            v: c,
          };
        if (c > i.x && (!r.right || c < r.right.v))
          r.right = {
            id: o,
            v: c,
          };
      }
      for (let c of crossY(l, i.x)) {
        if (c < i.y && (!r.bottom || c > r.bottom.v))
          r.bottom = {
            id: o,
            v: c,
          };
        if (c > i.y && (!r.top || c < r.top.v))
          r.top = {
            id: o,
            v: c,
          };
      }
    }
  return {
    left: r.left?.id || null,
    right: r.right?.id || null,
    bottom: r.bottom?.id || null,
    top: r.top?.id || null,
  };
}
function solveFrame(n, t, e = 'pion') {
  let i = new Map(n.map((R) => [R.id, R])),
    s = edgeMap(n, e),
    r = ['left', 'right', 'bottom', 'top'].filter((R) => !t[R] || !i.has(t[R]) || !s.has(t[R]));
  if (r.length)
    return {
      ok: false,
      missing: r,
      error:
        'Pole otwarte – brak krawędzi: ' +
        r
          .map(
            (R) =>
              ({
                left: 'lewej',
                right: 'prawej',
                bottom: 'dolnej',
                top: 'górnej',
              })[R],
          )
          .join(', ') +
        '. Wskaż brakujące elementy.',
    };
  let o = s.get(t.left),
    a = s.get(t.right),
    l = s.get(t.bottom),
    c = s.get(t.top),
    h = (R, V) => {
      let N = 1 / 0,
        I = -1 / 0;
      for (let F of R)
        for (let U of F) {
          N = Math.min(N, U[V]);
          I = Math.max(I, U[V]);
        }
      return [N, I];
    },
    [u, d] = h(o, 'y'),
    [f, m] = h(a, 'y'),
    x = (Math.max(u, f) + Math.min(d, m)) / 2,
    y = (h(o, 'x')[1] + h(a, 'x')[0]) / 2,
    p = (R, V, N, I) => {
      let F = null;
      for (let U of R) for (let q of V(U, N)) if (q < I && (F === null || q > F)) F = q;
      return F;
    },
    A = (R, V, N, I) => {
      let F = null;
      for (let U of R) for (let q of V(U, N)) if (q > I && (F === null || q < F)) F = q;
      return F;
    },
    E = (R) => p(o, crossX, R, y),
    M = (R) => A(a, crossX, R, y),
    z = (R) => p(l, crossY, R, x),
    P_1 = (R) => A(c, crossY, R, x);
  for (let R = 0; R < 3; R++) {
    let V = E(x),
      N = M(x);
    if (V == null || N == null) break;
    y = (V + N) / 2;
    let I = z(y),
      F = P_1(y);
    if (I == null || F == null) break;
    x = (I + F) / 2;
  }
  let C = E(x),
    L = M(x),
    S = z(y),
    _ = P_1(y);
  return [C, L, S, _].some((R) => R == null)
    ? {
        ok: false,
        error: 'Elementy nie tworzą zamkniętego pola w tym miejscu. Wskaż krawędzie ręcznie.',
      }
    : !(L > C) || !(_ > S)
      ? {
          ok: false,
          error: 'Światło pola jest ujemne lub zerowe.',
        }
      : {
          ok: true,
          dir: e,
          xl: C,
          xr: L,
          yref: x,
          yb: S,
          yt: _,
          W: L - C,
          H: _ - S,
          leftAt: E,
          rightAt: M,
          bottomAt: z,
          topAt: P_1,
          T: FRAME_DIR[e].f,
          Ti: FRAME_DIR[e].i,
        };
}
function frameContour(n, t = 10) {
  if (!n.ok) return null;
  let e = (h, u, d, f) => {
      let m = h,
        x = u;
      for (let y = 0; y < 6; y++) {
        let p = d(x);
        if (p != null) m = p;
        let A = f(m);
        if (A != null) x = A;
      }
      return {
        x: m,
        y: x,
      };
    },
    i = e(n.xl, n.yb, n.leftAt, n.bottomAt),
    s = e(n.xr, n.yb, n.rightAt, n.bottomAt),
    r = e(n.xr, n.yt, n.rightAt, n.topAt),
    o = e(n.xl, n.yt, n.leftAt, n.topAt),
    a = [],
    l = (h, u, d) => {
      let f = Math.max(1, Math.ceil(Math.abs(u - h) / t));
      for (let m = 0; m <= f; m++) {
        let x = h + ((u - h) * m) / f,
          y = d(x);
        if (y != null)
          a.push({
            x,
            y,
          });
      }
    },
    c = (h, u, d) => {
      let f = Math.max(1, Math.ceil(Math.abs(u - h) / t));
      for (let m = 1; m < f; m++) {
        let x = h + ((u - h) * m) / f,
          y = d(x);
        if (y != null)
          a.push({
            x: y,
            y: x,
          });
      }
    };
  a.push(i);
  l(i.x, s.x, n.bottomAt);
  a.push(s);
  c(s.y, r.y, n.rightAt);
  a.push(r);
  l(r.x, o.x, n.topAt);
  a.push(o);
  c(o.y, i.y, n.leftAt);
  return cleanPoly(a).map(n.Ti);
}
function cleanPoly(n) {
  let t = [];
  for (let i of n) if (!t.length || distF(t.at(-1), i) > 1e-6) t.push(i);
  if (t.length > 2 && distF(t[0], t.at(-1)) < 1e-6) t.pop();
  let e = [];
  for (let i = 0; i < t.length; i++) {
    let s = t[(i - 1 + t.length) % t.length],
      r = t[i],
      o = t[(i + 1) % t.length],
      a = (r.x - s.x) * (o.y - r.y) - (r.y - s.y) * (o.x - r.x);
    if (Math.abs(a) > 1e-6 * (distF(s, r) * distF(r, o) + 1e-9)) e.push(r);
  }
  return e;
}
function signedArea(n) {
  let t = 0;
  for (let e = 0; e < n.length; e++) {
    let i = n[e],
      s = n[(e + 1) % n.length];
    t += i.x * s.y - s.x * i.y;
  }
  return t / 2;
}
function offsetPoly(n, t) {
  if (!t)
    return n.map((o) => ({
      ...o,
    }));
  let e = Math.sign(signedArea(n)) || 1,
    i = n.length,
    s = [],
    r = (o, a) => {
      let l = distF(o, a) || 1;
      return {
        x: (-(a.y - o.y) / l) * e,
        y: ((a.x - o.x) / l) * e,
      };
    };
  for (let o = 0; o < i; o++) {
    let a = n[(o - 1 + i) % i],
      l = n[o],
      c = n[(o + 1) % i],
      h = r(a, l),
      u = r(l, c),
      d = 1 + h.x * u.x + h.y * u.y;
    if (d < 1e-6) {
      s.push({
        x: l.x + h.x * t,
        y: l.y + h.y * t,
      });
      continue;
    }
    s.push({
      x: l.x + ((h.x + u.x) * t) / d,
      y: l.y + ((h.y + u.y) * t) / d,
    });
  }
  return s;
}
function pointInPoly(n, t) {
  let e = false;
  for (let i = 0, s = t.length - 1; i < t.length; s = i++) {
    let r = t[i],
      o = t[s];
    if (r.y > n.y != o.y > n.y && n.x < ((o.x - r.x) * (n.y - r.y)) / (o.y - r.y) + r.x) e = !e;
  }
  return e;
}
function distToPoly(n, t) {
  let e = 1 / 0;
  for (let i = 0; i < t.length; i++) e = Math.min(e, distToSegF(n, t[i], t[(i + 1) % t.length]));
  return e;
}
var MATERIALS = {
    stal: ['Stal S235', 7850],
    nierdzewna: ['Stal nierdzewna', 8e3],
    aluminium: ['Aluminium', 2700],
    ocynk: ['Stal ocynkowana', 7850],
    s355: ['Stal S355', 7850],
    corten: ['Corten', 7850],
    trudno: ['Stal trudnościeralna', 7850],
    miedz: ['Miedź', 8960],
    mosiadz: ['Mosiądz', 8500],
  },
  LAYOUT_MODES = {
    count: 'Liczba sztuk n',
    maxgap: 'Maks. prześwit g',
    exact: 'Dokładny prześwit g',
  },
  round6 = (n) => Math.round(n * 1e6) / 1e6;
function layoutBars({ W: n, b: t, mode: e = 'maxgap', n: i = 7, g: s = 110, auto: r = false, minSide: o = 70 }) {
  let a = (d) => ({
    ok: false,
    error: d,
  });
  if (!(n > 0)) return a('Światło pola musi być dodatnie.');
  if (!(t > 0)) return a('Szerokość tralki musi być dodatnia.');
  let l, c, h;
  if (e === 'count') {
    l = Math.round(i);
    if (!(l >= 1)) return a('Liczba sztuk musi wynosić co najmniej 1.');
    c = (n - l * t) / (l + 1);
    h = c;
    if (c < 0)
      return {
        ...a(`${l} szt. × ${num(t)} mm nie mieści się w ${num(n)} mm – brakuje ${num(l * t - n)} mm.`),
        missing: l * t - n,
      };
    if (c === 0) return a('Tralki stykają się (prześwit 0 mm) – zmniejsz liczbę.');
  } else if (e === 'maxgap') {
    if (!(s > 0)) return a('Prześwit maksymalny musi być dodatni.');
    l = Math.max(1, Math.ceil(round6((n - s) / (t + s))));
    c = (n - l * t) / (l + 1);
    h = c;
    if (c <= 0) return a('Tralka jest szersza niż światło pola.');
  } else if (e === 'exact') {
    if (!(s > 0)) return a('Prześwit musi być dodatni.');
    if (!(o >= 0)) return a('Minimalny odstęp boczny nie może być ujemny.');
    l = r ? Math.floor(round6((n - 2 * o + s) / (t + s))) : Math.round(i);
    if (!(l >= 1))
      return {
        ...a(`Nawet 1 szt. nie mieści się przy bokach ≥ ${num(o)} mm.`),
        missing: t + 2 * o - n,
      };
    c = s;
    h = (n - l * t - (l - 1) * s) / 2;
    if (h < o - 1e-9) {
      let d = l * t + (l - 1) * s + 2 * o - n;
      return {
        ...a(`${l} szt. przy prześwicie ${num(s)} mm nie mieści się – brakuje ${num(d)} mm (boki min. ${num(o)} mm).`),
        missing: d,
        n: l,
      };
    }
  } else return a('Nieznany tryb rozstawu.');
  let u = Array.from(
    {
      length: l,
    },
    (d, f) => h + t / 2 + f * (t + c),
  );
  return {
    ok: true,
    n: l,
    gap: c,
    sideL: h,
    sideR: n - (u.at(-1) + t / 2),
    axis: l > 1 ? t + c : null,
    xs: u,
  };
}
var num = (n, t = 1) => {
  let e = Math.round(n * 10 ** t) / 10 ** t;
  return String(e).replace('.', ',');
};
function layoutText(n) {
  if (!n.ok) return n.error;
  let t = [`${n.n} szt.`, `prześwit ${num(n.gap)} mm`];
  n.axis && t.push(`osie ${num(n.axis)} mm`);
  t.push(`boki ${num(n.sideL)} / ${num(n.sideR)} mm`);
  return t.join(' · ');
}
var BALUSTER_DEFAULTS = {
    kind: 'tralki',
    dir: 'pion',
    profile: 'zamkniety-20x20x2',
    secRot: 0,
    mode: 'maxgap',
    n: 7,
    g: 110,
    auto: false,
    minSide: 70,
    clearTop: 0,
    clearBottom: 0,
    material: 'stal',
  },
  SHEET_DEFAULTS = {
    kind: 'blacha',
    dir: 'pion',
    thickness: 2,
    material: 'stal',
    clearance: 5,
    position: 'przod',
    offset: 0,
  };
function balusterGeometry(n, t) {
  let e = byId(t.profile);
  if (!e)
    return {
      ok: false,
      error: 'Wybierz profil tralki.',
    };
  let i = sectionSize(e, t.secRot || 0),
    s = i.inPlane,
    r = solveFrame(n, t.members || {}, t.dir || 'pion');
  if (!r.ok)
    return {
      ok: false,
      error: r.error,
      missing: r.missing,
    };
  let o = layoutBars({
    W: r.W,
    b: s,
    mode: t.mode,
    n: t.n,
    g: t.g,
    auto: t.auto,
    minSide: t.minSide ?? 70,
  });
  if (!o.ok)
    return {
      ok: false,
      error: o.error,
      F: r,
      layout: o,
      b: s,
    };
  let a = +t.clearTop || 0,
    l = +t.clearBottom || 0,
    c = r.Ti,
    h = [];
  for (let u of o.xs) {
    let d = r.xl + u,
      f = d - s / 2,
      m = d + s / 2,
      x = [r.bottomAt(f), r.bottomAt(d), r.bottomAt(m)],
      y = [r.topAt(f), r.topAt(d), r.topAt(m)];
    if ([...x, ...y].some((V) => V == null))
      return {
        ok: false,
        error: 'Tralka wychodzi poza dolny lub górny profil ramy.',
        F: r,
        layout: o,
        b: s,
      };
    let p = x.map((V) => V + l),
      A = y.map((V) => V - a);
    if (A.some((V, N) => V - p[N] <= 1))
      return {
        ok: false,
        error: 'Za mała wysokość pola dla tralek (sprawdź odstępy góra/dół).',
        F: r,
        layout: o,
        b: s,
      };
    let E = Math.max(A[0] - p[0], A[2] - p[2]),
      M = (Math.atan2(A[2] - A[0], s) * 180) / Math.PI,
      z = (Math.atan2(p[2] - p[0], s) * 180) / Math.PI,
      P_2 = Math.abs(A[1] - (A[0] + A[2]) / 2),
      C = Math.abs(p[1] - (p[0] + p[2]) / 2),
      L = [];
    if (P_2 > 0.3) L.push('góra do łuku (dopasować/wyfrezować koniec)');
    if (C > 0.3) L.push('dół do łuku (dopasować/wyfrezować koniec)');
    let S = round1(90 - Math.abs(M)),
      _ = round1(90 - Math.abs(z)),
      R = [
        {
          x: f,
          y: p[0],
        },
        {
          x: m,
          y: p[2],
        },
        {
          x: m,
          y: A[2],
        },
        {
          x: d,
          y: A[1],
        },
        {
          x: f,
          y: A[0],
        },
      ].map(c);
    if (C > 0.3)
      R.splice(
        1,
        0,
        c({
          x: d,
          y: p[1],
        }),
      );
    h.push({
      a: c({
        x: d,
        y: p[1],
      }),
      b: c({
        x: d,
        y: A[1],
      }),
      x: d,
      length: E,
      axisLength: A[1] - p[1],
      cuts: [_, S].sort((V, N) => V - N),
      special: L,
      outline: R,
      width: s,
      depth: i.depth,
    });
  }
  return {
    ok: true,
    F: r,
    layout: o,
    b: s,
    bars: h,
    profile: e,
    depth: i.depth,
  };
}
var round1 = (n) => Math.round(n * 10) / 10;
function circleOverlap(n, t, e) {
  let i = Math.min(0.25, t / 200),
    s = 0;
  for (let r = n.x - t + i / 2; r < n.x + t; r += i) {
    let o = Math.sqrt(Math.max(0, t * t - (r - n.x) ** 2)),
      a = n.y - o,
      l = n.y + o,
      c = [];
    for (let h = 0; h < e.length; h++) {
      let u = e[h],
        d = e[(h + 1) % e.length];
      if ((u.x - r) * (d.x - r) < 0) c.push(u.y + ((d.y - u.y) * (r - u.x)) / (d.x - u.x));
    }
    c.sort((h, u) => h - u);
    for (let h = 0; h + 1 < c.length; h += 2) s += Math.max(0, Math.min(l, c[h + 1]) - Math.max(a, c[h])) * i;
  }
  return s;
}
function holeKind(n, t, e) {
  let i = pointInPoly(t, n),
    s = distToPoly(t, n);
  if (i && s >= e - 1e-9)
    return {
      kind: 'otwor',
      area: Math.PI * e * e,
    };
  if (!i && s >= e - 1e-9)
    return {
      kind: 'poza',
      area: 0,
    };
  let r = circleOverlap(t, e, n);
  return r <= 1e-6
    ? {
        kind: 'poza',
        area: 0,
      }
    : {
        kind: 'wyciecie',
        area: r,
        centerInside: i,
      };
}
function cutCircle(n, t, e, i = 48) {
  let s = (z) => Math.hypot(z.x - t.x, z.y - t.y) < e,
    r = [];
  for (let z = 0; z < n.length; z++) {
    let P_3 = n[z],
      C = n[(z + 1) % n.length],
      L = C.x - P_3.x,
      S = C.y - P_3.y,
      _ = P_3.x - t.x,
      R = P_3.y - t.y,
      V = L * L + S * S,
      N = 2 * (_ * L + R * S),
      I = _ * _ + R * R - e * e,
      F = N * N - 4 * V * I;
    if (!(F < 0 || V === 0))
      for (let U of [(-N - Math.sqrt(F)) / (2 * V), (-N + Math.sqrt(F)) / (2 * V)])
        if (U > 1e-9 && U < 1 - 1e-9)
          r.push({
            i: z,
            t: U,
            p: {
              x: P_3.x + L * U,
              y: P_3.y + S * U,
            },
          });
  }
  if (r.length !== 2) return null;
  r.sort((z, P_4) => z.i - P_4.i || z.t - P_4.t);
  let [o, a] = r,
    l = n.length,
    c = (z) => Math.atan2(z.y - t.y, z.x - t.x),
    h = (z, P_5) => {
      let C = [z.p];
      if (!(z.i === P_5.i && P_5.t > z.t)) {
        let L = z.i;
        do {
          L = (L + 1) % l;
          C.push(n[L]);
        } while (L !== P_5.i);
      }
      C.push(P_5.p);
      return C;
    },
    u = h(o, a),
    d = h(a, o),
    m = (
      u.length > 2
        ? s(u[1])
        : s({
            x: (o.p.x + a.p.x) / 2,
            y: (o.p.y + a.p.y) / 2,
          })
    )
      ? d
      : u,
    x = m[0],
    y = m.at(-1),
    p = c(y),
    A = c(x) - p;
  if (A > 0) A -= 2 * Math.PI;
  pointInPoly(
    ((z) => ({
      x: t.x + e * Math.cos(p + z / 2),
      y: t.y + e * Math.sin(p + z / 2),
    }))(A),
    n,
  ) || (A += 2 * Math.PI);
  let M = m.slice();
  for (let z = 1; z < i; z++) {
    let P_6 = p + (A * z) / i;
    M.push({
      x: t.x + e * Math.cos(P_6),
      y: t.y + e * Math.sin(P_6),
    });
  }
  return M;
}
function sheetGeometry(n, t) {
  let e = solveFrame(n, t.members || {}, t.dir || 'pion');
  if (!e.ok)
    return {
      ok: false,
      error: e.error,
      missing: e.missing,
    };
  let i = frameContour(e, 10);
  if (!i || i.length < 3)
    return {
      ok: false,
      error: 'Nie udało się wyznaczyć konturu pola.',
    };
  let s = +t.clearance || 0,
    r = offsetPoly(i, s);
  if (Math.sign(signedArea(r)) !== Math.sign(signedArea(i)) || Math.abs(signedArea(r)) < 1)
    return {
      ok: false,
      error: 'Odstęp od krawędzi jest większy niż połowa pola.',
    };
  let o = +t.thickness;
  if (!(o > 0))
    return {
      ok: false,
      error: 'Grubość blachy musi być dodatnia.',
    };
  let a = r.map((P_7) => P_7.x),
    l = r.map((P_8) => P_8.y),
    c = Math.max(...a) - Math.min(...a),
    h = Math.max(...l) - Math.min(...l),
    u = Math.abs(signedArea(r)),
    d = [],
    f = [];
  for (let P_9 of n)
    if (P_9.type === 'circle' && P_9.hole) {
      let C = holeKind(r, P_9.c, P_9.r);
      if (C.kind === 'otwor')
        d.push({
          id: P_9.id,
          c: P_9.c,
          r: P_9.r,
          area: C.area,
        });
      else if (C.kind === 'wyciecie')
        f.push({
          id: P_9.id,
          c: P_9.c,
          r: P_9.r,
          area: C.area,
        });
    }
  let m = u - d.reduce((P_10, C) => P_10 + C.area, 0) - f.reduce((P_11, C) => P_11 + C.area, 0),
    x = (MATERIALS[t.material] || MATERIALS.stal)[1],
    y = (P_12) => P_12 * o * 1e-9 * x,
    p = r,
    A = 0;
  for (let P_13 of f) {
    let C = cutCircle(p, P_13.c, P_13.r);
    if (C) p = C;
    else A++;
  }
  let E = Math.max(
      ...['left', 'right', 'bottom', 'top'].map((P_14) => {
        let C = n.find((L) => L.id === t.members[P_14]);
        return C ? drawDepth(C) : 0;
      }),
    ),
    M = +t.offset || 0,
    z = t.position === 'tyl' ? E / 2 - o + M : t.position === 'srodek' ? -o / 2 + M : -E / 2 + M;
  return {
    ok: true,
    F: e,
    poly: r,
    outline: p,
    holes: d,
    cutouts: f,
    cutFail: A,
    W: c,
    H: h,
    gross: u,
    net: m,
    t: o,
    rho: x,
    material: t.material || 'stal',
    kgGross: y(u),
    kgNet: y(m),
    volume: m * o * 1e-9,
    z0: z,
    z1: z + o,
    frameDepth: E,
  };
}
function infillCollisions(n) {
  let t = n.filter((s) => s.type === 'infill'),
    e = [],
    i = (s) => ['left', 'right', 'bottom', 'top'].map((r) => s.members?.[r] || '-').join('|');
  for (let s of t.filter((r) => r.kind === 'blacha'))
    for (let r of t.filter((o) => o.kind === 'tralki' && i(o) === i(s))) {
      let o = sheetGeometry(n, s),
        a = balusterGeometry(n, r);
      if (!o.ok || !a.ok) continue;
      let l = -a.depth / 2,
        c = a.depth / 2;
      if (o.z1 > l + 1e-6 && o.z0 < c - 1e-6)
        e.push({
          sheet: s.id,
          bars: r.id,
          msg: `Kolizja: blacha (głębokość ${num(o.z0)}…${num(o.z1)} mm) przecina tralki (${num(l)}…${num(c)} mm). Ustaw blachę z przodu/z tyłu lub zmień przesunięcie.`,
        });
    }
  return e;
}
export {
  balusterGeometry,
  holeKind,
  sheetGeometry,
  MATERIALS,
  drawWidth,
  BALUSTER_DEFAULTS,
  SHEET_DEFAULTS,
  edgeSnaps,
  findFrame,
  layoutText,
  infillCollisions,
  sectionSize,
  LAYOUT_MODES,
  layoutBars,
  SNAP_MODES,
};
