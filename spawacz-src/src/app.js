import {
  BALUSTER_DEFAULTS,
  SHEET_DEFAULTS,
  drawWidth,
  edgeSnaps,
  findFrame,
  balusterGeometry,
  sheetGeometry,
  layoutText,
  infillCollisions,
  sectionSize,
  LAYOUT_MODES,
  MATERIALS,
  layoutBars,
  SNAP_MODES,
} from './frames.js';
import { createRevision, serializeDoc, validateDoc, readAutosave } from './document.js';
import { createView3D } from './view3d.js';
import { stockPlan, STOCK_DEFAULTS } from './stock.js';
import { toDXF } from './dxf.js';
import { memberEndsCached, memberOutline, crossings, JOINTS } from './cuts.js';
import {
  bbox,
  dist,
  mid,
  angDeg,
  rectPts,
  dimGeom,
  segInter,
  distToSeg,
  WELD_KINDS,
  totals,
  weldSummary,
  
  
  cutList,
} from './geom.js';
import { byId, kgPerM, PROFILES, CATEGORIES } from './profiles.js';
import { ornamentPaths, pathOutline, makeOrnament, ORNAMENTS, ORNAMENT_GROUPS, ornamentLength, setOrnamentSpan } from './ornaments.js';
import { bendWidth, curvePoints, curveOutline, curvePoint, curveCycles, CURVE_KINDS, curveLength, arcInfo, minRadius } from './curves.js';
import { filletCorner, armAngle, jointCuts, fmtAngle } from './angles.js';
import { recognizeSketch } from './sketch.js';

var DEMO = __DEMO__,
  APP = 'CCTVG Spawacz CAD',
  VERSION = __VERSION__,
  $ = (n) => document.getElementById(n),
  uid = () => Math.random().toString(36).slice(2, 10),
  esc = (n) =>
    String(n ?? '').replace(
      /[&<>"']/g,
      (t) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[t],
    ),
  fmt = (n, t = 0) =>
    Number(n).toLocaleString('pl-PL', {
      minimumFractionDigits: t,
      maximumFractionDigits: t,
    });
function toast(n, t = 2600) {
  let e = document.createElement('div');
  e.className = 'toast';
  e.textContent = n;
  document.body.append(e);
  setTimeout(() => e.remove(), t);
}
var parseNum = (n) => {
    let t = String(n ?? '')
      .trim()
      .replace(/\s/g, '')
      .replace(',', '.');
    return t === '' ? NaN : Number(t);
  },
  hhmm = (n) =>
    n
      ? n.toLocaleTimeString('pl-PL', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '',
  store = {
    get(n) {
      try {
        return localStorage.getItem(n);
      } catch {
        return null;
      }
    },
    set(n, t) {
      try {
        localStorage.setItem(n, t);
        return true;
      } catch {
        return false;
      }
    },
  },
  blankDoc = () => ({
    app: APP,
    version: 3,
    name: 'Nowy projekt',
    client: '',
    author: '',
    entities: [],
    underlay: null,
    created: new Date().toISOString(),
  }),
  doc = blankDoc(),
  st = {
    tool: 'select',
    pts: [],
    cursor: {
      x: 0,
      y: 0,
    },
    snapPt: null,
    snapKind: '',
    sel: new Set(),
    view: {
      ox: 0,
      oy: 0,
      s: 0.25,
      rot: 0,
    },
    grid: true,
    snap: true,
    ortho: false,
    theme: localStorage.getItem('sp_theme') || 'light',
    profile: localStorage.getItem('sp_profile') || 'zamkniety-40x40x3',
    plate: 5,
    weld: {
      kind: 'pachwinowa',
      a: 4,
      around: true,
      site: false,
    },
    curve: {
      shape: 'arc',
      rise: 150,
      cycles: 2,
    },
    ornament: {
      shape: 'spiral',
      width: 300,
      height: 300,
      angle: 0,
      profile: 'pret-_10',
      flipX: false,
      flipY: false,
    },
    mode: '2d',
    drag: null,
    box: null,
    snapMode: store.get('sp_snapmode') || 'auto',
    plane: 'przod',
    snapIdx: 0,
    candKey: '',
    cands: [],
    snapInfo: null,
    mouse: null,
    lastRaw: null,
    draft: null,
    pickFor: null,
    pickReturn: 'select',
    tralki: {
      ...BALUSTER_DEFAULTS,
    },
    blacha: {
      ...SHEET_DEFAULTS,
    },
    ang: {
      mode: 'inner',
      from: 'front',
      showArc: false,
    },
    fillR: 100,
    lockDir: null,
    tanFrom: null,
    tab: 'szkic',
  };
st.curve.preset = null;
st.curve.R = 500;
st.curve.tangent = false;
var REV = createRevision(),
  hist = {
    undo: [],
    redo: [],
  };
function snapshot() {
  hist.undo.push(JSON.stringify(doc.entities));
  if (hist.undo.length > 300) hist.undo.shift();
  hist.redo = [];
  REV.edit();
}
function touched() {
  REV.edit();
  changed();
}
function undo() {
  if (hist.undo.length) {
    hist.redo.push(JSON.stringify(doc.entities));
    doc.entities = JSON.parse(hist.undo.pop());
    st.sel.clear();
    REV.edit();
    changed();
  }
}
function redo() {
  if (hist.redo.length) {
    hist.undo.push(JSON.stringify(doc.entities));
    doc.entities = JSON.parse(hist.redo.pop());
    st.sel.clear();
    REV.edit();
    changed();
  }
}
var byEid = (n) => doc.entities.find((t) => t.id === n),
  cv = $('c2d'),
  cx = cv.getContext('2d'),
  W = 0,
  H = 0,
  DPR = 1;
function resize() {
  let n = cv.parentElement.getBoundingClientRect();
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = n.width;
  H = n.height;
  cv.width = W * DPR;
  cv.height = H * DPR;
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  draw();
}
new ResizeObserver(resize).observe(cv.parentElement);
var v3 = createView3D(
  $('v3d'),
  () => doc,
  () => st.theme,
);
$('v3d').addEventListener('pick3d', (n) => {
  let t = n.detail.id;
  n.detail.add || st.sel.clear();
  if (t)
    if (st.sel.has(t)) st.sel.delete(t);
    else st.sel.add(t);
  selChanged();
});
function w2s(n) {
  let t = st.view,
    e = n.x - t.ox,
    i = n.y - t.oy,
    s = Math.cos(t.rot),
    r = Math.sin(t.rot);
  return {
    x: W / 2 + (e * s - i * r) * t.s,
    y: H / 2 - (e * r + i * s) * t.s,
  };
}
function s2w(n) {
  let t = st.view,
    e = (n.x - W / 2) / t.s,
    i = -(n.y - H / 2) / t.s,
    s = Math.cos(-t.rot),
    r = Math.sin(-t.rot);
  return {
    x: t.ox + e * s - i * r,
    y: t.oy + e * r + i * s,
  };
}
function fit(n = doc.entities) {
  let t = bbox(n) || {
    x0: -1e3,
    y0: -700,
    x1: 1e3,
    y1: 700,
  };
  st.view.ox = (t.x0 + t.x1) / 2;
  st.view.oy = (t.y0 + t.y1) / 2;
  let e = Math.max(200, t.x1 - t.x0),
    i = Math.max(200, t.y1 - t.y0),
    s = Math.abs(Math.cos(st.view.rot)),
    r = Math.abs(Math.sin(st.view.rot));
  st.view.s = Math.min((W - 120) / (e * s + i * r), (H - 120) / (e * r + i * s));
  draw();
}
var COL = () =>
    st.theme === 'dark'
      ? {
          bg: '#1c1d20',
          ink: '#eceef1',
          quiet: '#8d9099',
          grid: '#25262a',
          grid2: '#30323a',
          fill: '#2a2c31',
          sel: '#ff8a1f',
          snap: '#2ee06a',
          dim: '#d4d6db',
          weld: '#fbbf24',
          err: '#ff4d4d',
          infill: '#5aa9ff',
        }
      : {
          bg: '#ffffff',
          ink: '#111111',
          quiet: '#6b7280',
          grid: '#f1f1f1',
          grid2: '#e2e2e2',
          fill: '#f1f2f4',
          sel: '#ea580c',
          snap: '#16a34a',
          dim: '#333333',
          weld: '#111111',
          err: '#dc2626',
          infill: '#1d6fd1',
        },
  underlayImg = null;
function draw() {
  if (!W) return;
  let n = COL();
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx.fillStyle = n.bg;
  cx.fillRect(0, 0, W, H);
  if (doc.underlay && underlayImg) {
    let t = doc.underlay,
      e = w2s({
        x: t.x,
        y: t.y + t.h,
      });
    cx.save();
    cx.globalAlpha = t.opacity ?? 0.45;
    cx.translate(e.x, e.y);
    cx.rotate(-st.view.rot);
    cx.drawImage(underlayImg, 0, 0, t.w * st.view.s, t.h * st.view.s);
    cx.restore();
  }
  if (st.grid) drawGrid(n);
  for (let t of doc.entities) drawEnt(t, st.sel.has(t.id) ? n.sel : null, n);
  drawPreview(n);
  if (st.box) {
    cx.save();
    let t = st.box.a,
      e = st.box.b;
    cx.strokeStyle = n.sel;
    cx.setLineDash([5, 4]);
    cx.fillStyle = 'rgba(249,115,22,0.07)';
    cx.fillRect(t.x, t.y, e.x - t.x, e.y - t.y);
    cx.strokeRect(t.x, t.y, e.x - t.x, e.y - t.y);
    cx.restore();
  }
  if (st.snapPt && st.tool !== 'select') drawSnap(n);
  if (DEMO) {
    cx.save();
    cx.translate(W - 30, H - 30);
    cx.font = '800 64px Segoe UI, Arial';
    cx.textAlign = 'right';
    cx.fillStyle = st.theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    cx.fillText('DEMO', 0, 0);
    cx.restore();
  }
  if (st.view.rot) {
    cx.save();
    cx.fillStyle = n.quiet;
    cx.font = '12px Segoe UI';
    cx.fillText(`obrót widoku: ${fmt((st.view.rot * 180) / Math.PI, 0)}°`, 12, H - 12);
    cx.restore();
  }
}
function drawGrid(n) {
  let t = st.view.s,
    e = 10;
  for (; e * t < 12;) e *= 10;
  let i = e * 10,
    s = [
      s2w({
        x: 0,
        y: 0,
      }),
      s2w({
        x: W,
        y: 0,
      }),
      s2w({
        x: 0,
        y: H,
      }),
      s2w({
        x: W,
        y: H,
      }),
    ],
    r = Math.min(...s.map((h) => h.x)),
    o = Math.max(...s.map((h) => h.x)),
    a = Math.min(...s.map((h) => h.y)),
    l = Math.max(...s.map((h) => h.y));
  if ((o - r) / e > 400) return;
  cx.lineWidth = 1;
  for (let [h, u] of [
    [e, n.grid],
    [i, n.grid2],
  ]) {
    cx.strokeStyle = u;
    cx.beginPath();
    for (let d = Math.floor(r / h) * h; d <= o; d += h) {
      let f = w2s({
          x: d,
          y: a,
        }),
        m = w2s({
          x: d,
          y: l,
        });
      cx.moveTo(f.x, f.y);
      cx.lineTo(m.x, m.y);
    }
    for (let d = Math.floor(a / h) * h; d <= l; d += h) {
      let f = w2s({
          x: r,
          y: d,
        }),
        m = w2s({
          x: o,
          y: d,
        });
      cx.moveTo(f.x, f.y);
      cx.lineTo(m.x, m.y);
    }
    cx.stroke();
  }
  let c = w2s({
    x: 0,
    y: 0,
  });
  cx.strokeStyle = n.quiet;
  cx.lineWidth = 1;
  cx.beginPath();
  cx.moveTo(c.x - 8, c.y);
  cx.lineTo(c.x + 8, c.y);
  cx.moveTo(c.x, c.y - 8);
  cx.lineTo(c.x, c.y + 8);
  cx.stroke();
}
function seg2(n, t) {
  let e = w2s(n),
    i = w2s(t);
  cx.moveTo(e.x, e.y);
  cx.lineTo(i.x, i.y);
}
function textAt(n, t, e, i = 0, s, r = 'center', o = 'bottom') {
  let a = w2s(n);
  cx.save();
  cx.translate(a.x, a.y);
  let l = -((i * Math.PI) / 180) - st.view.rot;
  for (; l > Math.PI / 2;) l -= Math.PI;
  for (; l < -Math.PI / 2;) l += Math.PI;
  cx.rotate(l);
  cx.font = `600 ${Math.max(9, Math.min(48, e))}px Segoe UI, Arial`;
  cx.textAlign = r;
  cx.textBaseline = o;
  cx.fillStyle = s;
  cx.fillText(t, 0, 0);
  cx.restore();
}
function drawEnt(n, t, e) {
  let i = t || e.ink;
  cx.lineCap = 'round';
  cx.lineJoin = 'round';
  if (n.type === 'line') {
    let s = n.profile && byId(n.profile);
    if (s) {
      let r = drawWidth(n) / 2,
        o = dist(n.a, n.b) || 1,
        a = (-(n.b.y - n.a.y) / o) * r,
        l = ((n.b.x - n.a.x) / o) * r,
        c = [
          {
            x: n.a.x + a,
            y: n.a.y + l,
          },
          {
            x: n.b.x + a,
            y: n.b.y + l,
          },
          {
            x: n.b.x - a,
            y: n.b.y - l,
          },
          {
            x: n.a.x - a,
            y: n.a.y - l,
          },
        ].map(w2s);
      cx.beginPath();
      c.forEach((h, u) => (u ? cx.lineTo(h.x, h.y) : cx.moveTo(h.x, h.y)));
      cx.closePath();
      cx.fillStyle = t ? 'rgba(249,115,22,0.16)' : e.fill;
      cx.fill();
      cx.strokeStyle = i;
      cx.lineWidth = t ? 2 : 1.4;
      cx.stroke();
      if (s.kind === 'zamkniety' || s.kind === 'rura') {
        let h = s.t || 2,
          u = r - h;
        if (u * st.view.s > 2) {
          let d = u / r;
          cx.beginPath();
          cx.setLineDash([4, 3]);
          seg2(
            {
              x: n.a.x + a * d,
              y: n.a.y + l * d,
            },
            {
              x: n.b.x + a * d,
              y: n.b.y + l * d,
            },
          );
          seg2(
            {
              x: n.a.x - a * d,
              y: n.a.y - l * d,
            },
            {
              x: n.b.x - a * d,
              y: n.b.y - l * d,
            },
          );
          cx.strokeStyle = e.quiet;
          cx.lineWidth = 0.8;
          cx.stroke();
          cx.setLineDash([]);
        }
      }
      cx.beginPath();
      cx.setLineDash([14, 4, 2, 4]);
      seg2(n.a, n.b);
      cx.strokeStyle = e.quiet;
      cx.lineWidth = 0.7;
      cx.stroke();
      cx.setLineDash([]);
      if (o * st.view.s > 90 && r * 2 * st.view.s > 11)
        textAt(mid(n.a, n.b), s.name, Math.min(11, r * 2 * st.view.s * 0.8), angDeg(n.a, n.b), e.quiet, 'center', 'middle');
    } else {
      cx.beginPath();
      seg2(n.a, n.b);
      cx.strokeStyle = i;
      cx.lineWidth = t ? 2.2 : 1.6;
      cx.stroke();
    }
  } else if (n.type === 'ornament') {
    let s = byId(n.profile),
      r = ornamentPaths(n),
      o = s ? bendWidth(s) / 2 : 0,
      a = (l) => {
        l.map(w2s).forEach((c, h) => (h ? cx.lineTo(c.x, c.y) : cx.moveTo(c.x, c.y)));
      };
    for (let l of r) {
      if (s) {
        let { left: c, right: h, closed: u } = pathOutline(l, o);
        cx.beginPath();
        if (u) {
          a(c);
          cx.closePath();
          a(h);
          cx.closePath();
        } else {
          a(c.concat([...h].reverse()));
          cx.closePath();
        }
        cx.fillStyle = t ? 'rgba(249,115,22,0.17)' : e.fill;
        cx.fill('evenodd');
        cx.strokeStyle = i;
        cx.lineWidth = t ? 1.8 : 1;
        cx.stroke();
      }
      cx.beginPath();
      a(l);
      cx.strokeStyle = s ? e.quiet : i;
      cx.lineWidth = s ? 0.65 : 1.6;
      cx.setLineDash(s ? [8, 3, 2, 3] : []);
      cx.stroke();
      cx.setLineDash([]);
    }
    if (t) {
      cx.fillStyle = i;
      for (let l of [n.a, n.b]) {
        let c = w2s(l);
        cx.fillRect(c.x - 3, c.y - 3, 6, 6);
      }
    }
  } else if (n.type === 'curve') {
    let s = byId(n.profile),
      r = curvePoints(n),
      o = (a) => {
        cx.beginPath();
        a.map(w2s).forEach((l, c) => (c ? cx.lineTo(l.x, l.y) : cx.moveTo(l.x, l.y)));
      };
    s &&
      (o(curveOutline(n, bendWidth(s) / 2, r)),
      cx.closePath(),
      (cx.fillStyle = t ? 'rgba(249,115,22,0.16)' : e.fill),
      cx.fill(),
      (cx.strokeStyle = i),
      (cx.lineWidth = t ? 2 : 1.4),
      cx.stroke());
    o(r);
    cx.strokeStyle = s ? e.quiet : i;
    cx.lineWidth = s ? 0.7 : 1.5;
    cx.setLineDash(s ? [10, 4, 2, 4] : []);
    cx.stroke();
    cx.setLineDash([]);
    if (t) {
      cx.fillStyle = i;
      for (let l of [n.a, n.b]) {
        let c = w2s(l);
        cx.fillRect(c.x - 4, c.y - 4, 8, 8);
      }
      let a = w2s(curvePoint(n, apexParam(n)));
      cx.beginPath();
      cx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      cx.fillStyle = e.bg;
      cx.fill();
      cx.strokeStyle = i;
      cx.lineWidth = 2;
      cx.stroke();
    }
  } else if (n.type === 'rect') {
    let s = rectPts(n).map(w2s);
    cx.beginPath();
    s.forEach((r, o) => (o ? cx.lineTo(r.x, r.y) : cx.moveTo(r.x, r.y)));
    cx.closePath();
    if (n.plate) {
      cx.save();
      cx.clip();
      cx.strokeStyle = t || e.quiet;
      cx.lineWidth = 0.6;
      cx.beginPath();
      let r = {
        x0: Math.min(...s.map((o) => o.x)),
        x1: Math.max(...s.map((o) => o.x)),
        y0: Math.min(...s.map((o) => o.y)),
        y1: Math.max(...s.map((o) => o.y)),
      };
      for (let o = r.x0 - (r.y1 - r.y0); o < r.x1; o += 9) {
        cx.moveTo(o, r.y1);
        cx.lineTo(o + (r.y1 - r.y0), r.y0);
      }
      cx.stroke();
      cx.restore();
      cx.beginPath();
      s.forEach((o, a) => (a ? cx.lineTo(o.x, o.y) : cx.moveTo(o.x, o.y)));
      cx.closePath();
    }
    cx.strokeStyle = i;
    cx.lineWidth = t ? 2.2 : 1.6;
    cx.stroke();
    if (n.plate) {
      let r = rectPts(n);
      textAt(
        {
          x: (r[0].x + r[2].x) / 2,
          y: (r[0].y + r[2].y) / 2,
        },
        `Bl. ${n.plate} mm`,
        12,
        0,
        t || e.ink,
        'center',
        'middle',
      );
    }
  } else if (n.type === 'circle') {
    let s = w2s(n.c);
    cx.beginPath();
    cx.arc(s.x, s.y, n.r * st.view.s, 0, Math.PI * 2);
    cx.strokeStyle = i;
    cx.lineWidth = t ? 2.2 : 1.6;
    cx.stroke();
    if (n.hole) {
      let r = n.r * st.view.s + 6;
      cx.beginPath();
      cx.setLineDash([10, 3, 2, 3]);
      cx.moveTo(s.x - r, s.y);
      cx.lineTo(s.x + r, s.y);
      cx.moveTo(s.x, s.y - r);
      cx.lineTo(s.x, s.y + r);
      cx.strokeStyle = e.quiet;
      cx.lineWidth = 0.7;
      cx.stroke();
      cx.setLineDash([]);
      if (n.r * st.view.s > 6)
        textAt(
          {
            x: n.c.x + n.r * 0.8,
            y: n.c.y + n.r * 0.8,
          },
          'Ø' + fmt(n.r * 2),
          11,
          0,
          t || e.dim,
          'left',
          'bottom',
        );
    }
  } else if (n.type === 'dim') {
    let s = dimGeom(n),
      r = t || e.dim;
    cx.beginPath();
    let o = (3 / st.view.s) * 2;
    seg2(n.a, {
      x: s.p1.x + s.nx * o * Math.sign(n.off || 1),
      y: s.p1.y + s.ny * o * Math.sign(n.off || 1),
    });
    seg2(n.b, {
      x: s.p2.x + s.nx * o * Math.sign(n.off || 1),
      y: s.p2.y + s.ny * o * Math.sign(n.off || 1),
    });
    seg2(s.p1, s.p2);
    cx.strokeStyle = r;
    cx.lineWidth = 0.9;
    cx.stroke();
    for (let [a, l] of [
      [s.p1, s.p2],
      [s.p2, s.p1],
    ]) {
      let c = w2s(a),
        h = w2s(l),
        u = Math.atan2(h.y - c.y, h.x - c.x);
      cx.beginPath();
      cx.moveTo(c.x, c.y);
      cx.lineTo(c.x + Math.cos(u + 0.28) * 10, c.y + Math.sin(u + 0.28) * 10);
      cx.lineTo(c.x + Math.cos(u - 0.28) * 10, c.y + Math.sin(u - 0.28) * 10);
      cx.closePath();
      cx.fillStyle = r;
      cx.fill();
    }
    textAt(mid(s.p1, s.p2), n.label || fmt(s.L), 13, angDeg(s.p1, s.p2), r, 'center', 'bottom');
  } else if (n.type === 'text') textAt(n.p, n.text, (n.h || 40) * st.view.s, n.rot || 0, i, 'left', 'alphabetic');
  else if (n.type === 'infill') drawInfill(n, t, e);
  else if (n.type === 'angdim') drawAngle(n, t, e);
  else if (n.type === 'weld') {
    let s = t || e.weld,
      r = w2s(n.p),
      o = w2s(n.q),
      a = o.x >= r.x ? 1 : -1,
      l = 70;
    cx.beginPath();
    cx.moveTo(r.x, r.y);
    cx.lineTo(o.x, o.y);
    cx.lineTo(o.x + a * l, o.y);
    cx.strokeStyle = s;
    cx.lineWidth = 1.2;
    cx.stroke();
    let c = Math.atan2(o.y - r.y, o.x - r.x);
    cx.beginPath();
    cx.moveTo(r.x, r.y);
    cx.lineTo(r.x + Math.cos(c + 0.3) * 11, r.y + Math.sin(c + 0.3) * 11);
    cx.lineTo(r.x + Math.cos(c - 0.3) * 11, r.y + Math.sin(c - 0.3) * 11);
    cx.closePath();
    cx.fillStyle = s;
    cx.fill();
    let h = o.x + a * 22;
    cx.beginPath();
    if (n.kind === 'pachwinowa') {
      cx.moveTo(h - 7, o.y);
      cx.lineTo(h - 7, o.y - 13);
      cx.lineTo(h + 7, o.y);
    } else if (n.kind === 'I') {
      cx.moveTo(h - 4, o.y);
      cx.lineTo(h - 4, o.y - 12);
      cx.moveTo(h + 4, o.y);
      cx.lineTo(h + 4, o.y - 12);
    } else if (n.kind === 'V' || n.kind === 'Y') {
      cx.moveTo(h - 8, o.y - 13);
      cx.lineTo(h, o.y);
      cx.lineTo(h + 8, o.y - 13);
    } else if (n.kind === 'X' || n.kind === 'K') {
      cx.moveTo(h - 8, o.y - 12);
      cx.lineTo(h + 8, o.y + 12);
      cx.moveTo(h + 8, o.y - 12);
      cx.lineTo(h - 8, o.y + 12);
    }
    cx.strokeStyle = s;
    cx.lineWidth = 1.3;
    cx.stroke();
    if (n.around) {
      cx.beginPath();
      cx.arc(o.x, o.y, 5, 0, Math.PI * 2);
      cx.stroke();
    }
    if (n.site) {
      cx.beginPath();
      cx.moveTo(o.x, o.y);
      cx.lineTo(o.x, o.y - 18);
      cx.lineTo(o.x + 9, o.y - 14);
      cx.lineTo(o.x, o.y - 10);
      cx.fillStyle = s;
      cx.fill();
      cx.stroke();
    }
    cx.save();
    cx.font = '600 12px Segoe UI, Arial';
    cx.fillStyle = s;
    cx.textAlign = a > 0 ? 'left' : 'right';
    cx.textBaseline = 'bottom';
    let u = n.kind === 'pachwinowa' ? 'a' + (n.a || 4) : n.kind + (n.a ? n.a : '');
    cx.fillText(u, o.x + a * 34, o.y - 2);
    cx.restore();
  }
}
function drawSnap(n) {
  let t = w2s(st.snapPt);
  cx.save();
  let e = st.snapInfo;
  if (e?.seg) {
    cx.strokeStyle = n.snap;
    cx.globalAlpha = 0.55;
    cx.lineWidth = 5;
    cx.beginPath();
    for (let i of [e.seg, e.seg2].filter(Boolean)) seg2(i[0], i[1]);
    cx.stroke();
    cx.globalAlpha = 1;
  }
  cx.strokeStyle = n.snap;
  cx.lineWidth = 2;
  cx.beginPath();
  st.snapKind === 'koniec'
    ? cx.rect(t.x - 6, t.y - 6, 12, 12)
    : st.snapKind === 'środek'
      ? (cx.moveTo(t.x, t.y - 7), cx.lineTo(t.x + 7, t.y + 6), cx.lineTo(t.x - 7, t.y + 6), cx.closePath())
      : st.snapKind === 'przecięcie'
        ? (cx.moveTo(t.x - 6, t.y - 6), cx.lineTo(t.x + 6, t.y + 6), cx.moveTo(t.x + 6, t.y - 6), cx.lineTo(t.x - 6, t.y + 6))
        : st.snapKind === 'centrum'
          ? cx.arc(t.x, t.y, 6, 0, Math.PI * 2)
          : st.snapKind === 'na linii'
            ? (cx.moveTo(t.x - 6, t.y + 6), cx.lineTo(t.x + 6, t.y - 6))
            : (cx.moveTo(t.x - 4, t.y), cx.lineTo(t.x + 4, t.y), cx.moveTo(t.x, t.y - 4), cx.lineTo(t.x, t.y + 4));
  cx.stroke();
  if (st.snapKind && st.snapKind !== 'siatka') {
    let i = (e?.label || st.snapKind) + (e?.n > 1 ? `  (Tab ${e.i + 1}/${e.n})` : '');
    cx.font = '600 12px Segoe UI';
    let s = cx.measureText(i).width + 10;
    cx.fillStyle = st.theme === 'dark' ? 'rgba(20,21,24,.9)' : 'rgba(255,255,255,.92)';
    cx.fillRect(t.x + 10, t.y - 26, s, 18);
    cx.fillStyle = n.snap;
    cx.fillText(i, t.x + 15, t.y - 13);
  }
  cx.restore();
}
function drawPreview(n) {
  let t = st.pts,
    e = st.cursor;
  (st.tool === 'tralki' || st.tool === 'sheet') && st.mouse && !st.draft && drawFramePreview(n);
  st.draft && drawInfill(st.draft, null, n, true);
  if (st.lockDir != null && t.length) {
    let s = (st.lockDir * Math.PI) / 180,
      r = t[t.length - 1],
      o = 1e5;
    cx.save();
    cx.beginPath();
    seg2(r, {
      x: r.x + Math.cos(s) * o,
      y: r.y + Math.sin(s) * o,
    });
    cx.strokeStyle = n.snap;
    cx.setLineDash([3, 5]);
    cx.lineWidth = 1;
    cx.stroke();
    cx.restore();
  }
  if (!t.length && !['text', 'ornament'].includes(st.tool)) return;
  let i = {
    id: '_',
    type: '',
    a: t[0],
    b: e,
  };
  cx.save();
  cx.globalAlpha = 0.75;
  if (st.tool === 'ornament') drawEnt(makeOrnament(e, st.ornament), n.sel, n);
  else if (st.tool === 'line')
    drawEnt(
      {
        ...i,
        type: 'line',
      },
      null,
      n,
    );
  else if (st.tool === 'beam')
    drawEnt(
      {
        ...i,
        type: 'line',
        profile: st.profile,
      },
      null,
      n,
    );
  else if (st.tool === 'curve' && dist(t[0], e) > 0.5) {
    let s = curveParams(t[0], e);
    s.err ||
      drawEnt(
        {
          ...i,
          type: 'curve',
          profile: st.profile,
          ...s,
        },
        null,
        n,
      );
  } else if (st.tool === 'arc3') {
    if (t.length === 1)
      drawEnt(
        {
          ...i,
          type: 'line',
        },
        null,
        n,
      );
    else if (t.length === 2) {
      let s = riseThrough(t[0], t[1], e);
      if (Number.isFinite(s) && Math.abs(s) > 0.01)
        drawEnt(
          {
            id: '_',
            type: 'curve',
            a: t[0],
            b: t[1],
            shape: 'arc',
            rise: s,
            cycles: 1,
            profile: st.profile,
          },
          null,
          n,
        );
    }
  } else if (st.tool === 'angle' && t.length) {
    cx.beginPath();
    seg2(t[0], t[1] || e);
    if (t[1]) seg2(t[0], e);
    cx.strokeStyle = n.sel;
    cx.lineWidth = 1.2;
    cx.setLineDash([6, 4]);
    cx.stroke();
    cx.setLineDash([]);
  } else if (st.tool === 'rect' || st.tool === 'plate')
    drawEnt(
      {
        ...i,
        type: 'rect',
        plate: st.tool === 'plate' ? st.plate : 0,
      },
      null,
      n,
    );
  else if (st.tool === 'circle')
    drawEnt(
      {
        id: '_',
        type: 'circle',
        c: t[0],
        r: dist(t[0], e),
      },
      null,
      n,
    );
  else if (st.tool === 'dim') {
    if (t.length === 1)
      drawEnt(
        {
          id: '_',
          type: 'dim',
          a: t[0],
          b: e,
          off: 0,
        },
        null,
        n,
      );
    else {
      let s = dist(t[0], t[1]) || 1,
        r = -(t[1].y - t[0].y) / s,
        o = (t[1].x - t[0].x) / s;
      drawEnt(
        {
          id: '_',
          type: 'dim',
          a: t[0],
          b: t[1],
          off: (e.x - t[0].x) * r + (e.y - t[0].y) * o,
        },
        null,
        n,
      );
    }
  } else if (st.tool === 'weld')
    drawEnt(
      {
        id: '_',
        type: 'weld',
        p: t[0],
        q: e,
        ...st.weld,
      },
      null,
      n,
    );
  else if (st.tool === 'move' && t.length) {
    let s = e.x - t[0].x,
      r = e.y - t[0].y;
    for (let o of st.sel) {
      let a = byEid(o);
      if (a) drawEnt(shifted(a, s, r), n.sel, n);
    }
  } else if (st.tool === 'scaleUnder' && t.length) {
    cx.beginPath();
    seg2(t[0], e);
    cx.strokeStyle = n.sel;
    cx.lineWidth = 2;
    cx.stroke();
  }
  if (t.length && ['line', 'beam', 'curve', 'dim', 'rect', 'plate', 'move', 'scaleUnder', 'arc3'].includes(st.tool)) {
    let s = t[t.length - 1],
      r = dist(s, e),
      o = angDeg(s, e),
      a = w2s(e);
    cx.globalAlpha = 1;
    cx.font = '600 12px Segoe UI';
    let l =
        st.tool === 'rect' || st.tool === 'plate'
          ? `${fmt(Math.abs(e.x - t[0].x))} × ${fmt(Math.abs(e.y - t[0].y))} mm`
          : `${fmt(r)} mm   ${fmt((o + 360) % 360, 1)}°`,
      c = cx.measureText(l).width + 14;
    cx.fillStyle = st.theme === 'dark' ? '#1f2937' : '#111';
    cx.fillRect(a.x + 14, a.y + 14, c, 22);
    cx.fillStyle = '#fff';
    cx.fillText(l, a.x + 21, a.y + 29);
  }
  cx.restore();
}
function shifted(n, t, e) {
  let i = (s) =>
    s && {
      x: s.x + t,
      y: s.y + e,
    };
  return {
    ...n,
    a: i(n.a),
    b: i(n.b),
    c: i(n.c),
    p: i(n.p),
    q: i(n.q),
  };
}
function axisSnap(n, t) {
  let e = 12 / st.view.s,
    i = null,
    s = e,
    r = '',
    o = (l, c, h = 0) => {
      let u = dist(l, n) - h;
      if (u < s) {
        s = u;
        i = l;
        r = c;
      }
    };
  if (st.snap) {
    let l = doc.entities;
    for (let c of l)
      if (c.type === 'line') {
        o(c.a, 'koniec', e * 0.3);
        o(c.b, 'koniec', e * 0.3);
        o(mid(c.a, c.b), 'środek');
      } else if (c.type === 'ornament') {
        o(mid(c.a, c.b), 'centrum');
        for (let h of ornamentPaths(c)) {
          o(h[0], 'koniec');
          o(h.at(-1), 'koniec');
        }
      } else if (c.type === 'curve') {
        o(c.a, 'koniec', e * 0.3);
        o(c.b, 'koniec', e * 0.3);
        o(curvePoint(c, 0.5), 'środek');
      } else if (c.type === 'rect') {
        let h = rectPts(c);
        h.forEach((u) => o(u, 'koniec', e * 0.3));
        for (let u = 0; u < 4; u++) o(mid(h[u], h[(u + 1) % 4]), 'środek');
        o(mid(h[0], h[2]), 'centrum');
      } else if (c.type === 'circle') o(c.c, 'centrum', e * 0.3);
      else if (c.type === 'dim') {
        o(c.a, 'koniec');
        o(c.b, 'koniec');
      }
    if (!i) {
      let c = [];
      for (let h of l)
        if (h.type === 'line') c.push([h.a, h.b]);
        else if (h.type === 'rect') {
          let u = rectPts(h);
          for (let d = 0; d < 4; d++) c.push([u[d], u[(d + 1) % 4]]);
        }
      if (c.length < 400)
        for (let h = 0; h < c.length; h++)
          for (let u = h + 1; u < c.length; u++) {
            let d = segInter(c[h][0], c[h][1], c[u][0], c[u][1]);
            if (d) o(d, 'przecięcie');
          }
    }
    if (!i) {
      for (let c of l)
        if (['line', 'curve', 'ornament'].includes(c.type))
          for (let h of c.type === 'ornament' ? ornamentPaths(c) : [c.type === 'curve' ? curvePoints(c) : [c.a, c.b]])
            for (let u = 1; u < h.length; u++) {
              let d = h[u - 1],
                f = h[u],
                m = distToSeg(n, d, f);
              if (m < s) {
                let x = f.x - d.x,
                  y = f.y - d.y,
                  p = x * x + y * y || 1,
                  A = Math.max(0, Math.min(1, ((n.x - d.x) * x + (n.y - d.y) * y) / p));
                i = {
                  x: d.x + x * A,
                  y: d.y + y * A,
                };
                s = m;
                r = 'na linii';
              }
            }
    }
  }
  let a = i || n;
  if (!i && t && (st.ortho || shiftDown)) {
    let l = dist(t, n),
      c = Math.atan2(n.y - t.y, n.x - t.x),
      h = st.ortho ? Math.PI / 2 : Math.PI / 4,
      u = Math.round(c / h) * h;
    a = {
      x: t.x + Math.cos(u) * l,
      y: t.y + Math.sin(u) * l,
    };
    r = 'orto';
  }
  if (!i && st.grid && st.snap && r !== 'orto') {
    let l = 10;
    for (; l * st.view.s < 12;) l *= 10;
    let c = {
      x: Math.round(a.x / l) * l,
      y: Math.round(a.y / l) * l,
    };
    if (dist(c, a) < 6 / st.view.s) {
      a = c;
      r = 'siatka';
    }
  }
  !i &&
    r !== 'siatka' &&
    r !== 'orto' &&
    (a = {
      x: Math.round(a.x),
      y: Math.round(a.y),
    });
  return {
    p: a,
    kind: r,
  };
}
function snapPoint(n, t) {
  st.cands = [];
  if (st.lockDir != null && t) {
    let h = (st.lockDir * Math.PI) / 180,
      u = (n.x - t.x) * Math.cos(h) + (n.y - t.y) * Math.sin(h);
    return {
      p: {
        x: t.x + Math.cos(h) * u,
        y: t.y + Math.sin(h) * u,
      },
      kind: 'kierunek',
      label: `kierunek zablokowany ${fmt(st.lockDir, 1)}°`,
    };
  }
  let e = axisSnap(n, t);
  if (!st.snap || st.snapMode === 'os')
    return {
      ...e,
      label: e.kind && !['siatka', 'orto'].includes(e.kind) ? 'oś · ' + e.kind : e.kind,
    };
  let i = 12 / st.view.s,
    s = st.snapMode,
    r = s === 'wewn' ? ['wewn'] : s === 'zewn' ? ['zewn'] : ['wewn', 'zewn'],
    o = edgeSnaps(doc.entities, n, i, r);
  s === 'auto' &&
    (['tralki', 'sheet', 'plate', 'rect', 'circle'].includes(st.tool) &&
      o.forEach((h) => {
        if (h.side === 'wewn') h.score -= i * 0.5;
      }),
    e.kind &&
      !['siatka', 'orto', ''].includes(e.kind) &&
      o.push({
        p: e.p,
        kind: e.kind,
        label: 'oś · ' + e.kind,
        score: dist(e.p, n) - i * 0.4,
        side: 'os',
      }),
    o.sort((h, u) => h.score - u.score));
  s === '3d' &&
    o.forEach((h) => {
      let u = st.plane === 'przod' ? -h.depth / 2 : st.plane === 'tyl' ? h.depth / 2 : 0;
      h.z = u;
      h.label = `${
        {
          przod: 'przednia ścianka',
          srodek: 'płaszczyzna środkowa',
          tyl: 'tylna ścianka',
        }[st.plane]
      } (głęb. ${fmt(u, 1)} mm) · ${h.kind}`;
    });
  if (!o.length)
    return {
      ...e,
      label: e.kind,
    };
  let a = (h) =>
      h.kind +
      '|' +
      h.side +
      '|' +
      (h.kind === 'na krawędzi' && h.seg
        ? h.id + ':' + h.seg.map((u) => Math.round(u.x) + ',' + Math.round(u.y)).join(';')
        : Math.round(h.p.x * 10) + ',' + Math.round(h.p.y * 10)),
    l = o.slice(0, 6).map(a).join('/');
  if (l !== st.candKey) {
    st.candKey = l;
    let h = o.findIndex((u) => a(u) === st.candSel);
    st.snapIdx = h >= 0 ? h : 0;
  }
  st.cands = o;
  let c = o[st.snapIdx % o.length];
  st.candSel = a(c);
  return {
    p: c.p,
    kind: c.kind,
    label: c.label,
    seg: c.seg,
    seg2: c.seg2,
    z: c.z,
    n: o.length,
    i: st.snapIdx % o.length,
  };
}
function refreshSnap() {
  if (!st.mouse || st.tool === 'select') return;
  let n = snapPoint(s2w(st.mouse), st.pts[st.pts.length - 1]);
  st.cursor = n.p;
  st.snapPt = n.p;
  st.snapKind = n.kind;
  st.snapInfo = n;
}
var TOOLS = {
  select: ['Zaznacz', 'V', 'Kliknij element lub przeciągnij ramkę. Shift = dodaj do zaznaczenia.'],
  line: ['Linia', 'L', 'Kliknij punkty kolejnych linii. Wpisz długość i Enter. Esc kończy.'],
  beam: ['Belka z profilu', 'B', 'Rysuj oś belki – profil wybierasz po prawej. Wpisz długość (np. 1200) i Enter.'],
  curve: ['Profile gięte', 'U', 'Wybierz kształt i profil po prawej. Kliknij początek oraz koniec cięciwy. Długość możesz wpisać w mm.'],
  ornament: ['Kowalstwo artystyczne', 'I', 'Wybierz wzór i jego wymiary, następnie kliknij środek ornamentu na rysunku.'],
  rect: ['Prostokąt', 'P', 'Kliknij dwa przeciwległe narożniki albo wpisz szer,wys.'],
  plate: ['Blacha', 'K', 'Kliknij dwa narożniki blachy. Grubość ustawisz po prawej.'],
  circle: ['Okrąg / otwór', 'O', 'Kliknij środek, potem promień albo wpisz średnicę (np. Ø14 → 14).'],
  dim: ['Wymiar', 'W', 'Kliknij dwa punkty, potem miejsce linii wymiarowej.'],
  text: ['Tekst', 'T', 'Kliknij miejsce tekstu.'],
  weld: ['Spoina', 'S', 'Kliknij styk elementów, potem miejsce opisu. Rodzaj spoiny po prawej.'],
  move: ['Przesuń', 'M', 'Zaznacz elementy, kliknij punkt bazowy, potem docelowy (lub wpisz przesunięcie).'],
  tralki: [
    'Tralki w ramę',
    'J',
    'Kliknij wewnątrz zamkniętego pola ramy – pole podświetli się. Rozstaw ustawisz po prawej. Enter = wstaw, Esc = anuluj.',
  ],
  sheet: [
    'Wypełnij ramę blachą',
    'H',
    'Kliknij wewnątrz pola ramy. Grubość, odstęp od krawędzi i położenie w głąb po prawej. Enter = wstaw, Esc = anuluj.',
  ],
  arc3: ['Łuk przez 3 punkty', 'N', 'Kliknij początek, koniec, a potem dowolny punkt na łuku.'],
  angle: ['Kąt', 'A', 'Kliknij narożnik dwóch odcinków albo wierzchołek i po jednym punkcie na każdym ramieniu.'],
  fillet: ['Zaokrąglenie narożnika', 'Z', 'Ustaw promień po prawej i kliknij narożnik dwóch odcinków. Bez tego narzędzia narożniki są ostre.'],
  pick: ['Wskaż krawędź pola', '', 'Kliknij element ramy, który zamyka pole od wskazanej strony.'],
};
function setTool(n) {
  if (n === 'ornament') {
    st.sel.clear();
    v3.select([]);
  }
  if (n !== 'pick' && !(['tralki', 'sheet'].includes(n) && st.draft && (st.draft.kind === 'tralki') == (n === 'tralki'))) st.draft = null;
  if (n !== st.tool) st.lockDir = null;
  st.tool = n;
  st.pts = [];
  st.tanFrom = null;
  {
    let t = {
      tralki: 'tralki',
      sheet: 'blacha',
      plate: 'blacha',
      arc3: 'kowal',
      curve: 'kowal',
      ornament: 'kowal',
      dim: 'wym',
      angle: 'wym',
      fillet: st.tab === 'rama' ? 'rama' : 'szkic',
    }[n];
    if (t) st.tab = t;
  }
  document.querySelectorAll('[data-tool]').forEach((t) => t.classList.toggle('on', t.dataset.tool === n));
  hint(TOOLS[n]?.[2] || '');
  renderRibbon();
  cv.style.cursor = n === 'select' ? 'default' : 'crosshair';
  panel();
  draw();
}
function hint(n) {
  $('hint').textContent = n;
}
function commitPoint(n) {
  let t = st.pts,
    e = st.tool;
  if (e === 'tralki' || e === 'sheet') {
    makeDraft(st.lastRaw || n, e);
    st.lastRaw = null;
    return;
  }
  if (e === 'pick') {
    pickEdge(st.lastRaw || n);
    st.lastRaw = null;
    return;
  }
  if (e === 'angle') {
    angleClick(n);
    draw();
    return;
  }
  if (e === 'fillet') {
    filletClick(n);
    return;
  }
  if (e === 'arc3') {
    if (t.length < 2) {
      if (t.length === 1 && dist(t[0], n) < 0.5) return;
      st.pts.push(n);
      draw();
      return;
    }
    let i = riseThrough(t[0], t[1], n);
    if (!Number.isFinite(i) || Math.abs(i) < 0.01) {
      toast('Trzy punkty leżą na prostej – to nie jest łuk.');
      return;
    }
    snapshot();
    let s = {
      id: uid(),
      type: 'curve',
      shape: 'arc',
      a: {
        ...t[0],
      },
      b: {
        ...t[1],
      },
      rise: i,
      cycles: 1,
      profile: st.profile,
    };
    doc.entities.push(s);
    st.pts = [];
    st.sel = new Set([s.id]);
    setTool('select');
    changed();
    selChanged();
    return;
  }
  if (e === 'line' || e === 'beam') {
    if (t.length) {
      if (dist(t[t.length - 1], n) < 0.5) return;
      snapshot();
      let i = {
        id: uid(),
        type: 'line',
        a: {
          ...t[t.length - 1],
        },
        b: {
          ...n,
        },
      };
      if (e === 'beam') i.profile = st.profile;
      doc.entities.push(i);
      changed();
    }
    st.pts = [n];
  } else if (e === 'ornament') {
    if (!byId(st.ornament.profile)) return;
    snapshot();
    let i = {
      id: uid(),
      ...makeOrnament(n, st.ornament),
    };
    doc.entities.push(i);
    st.sel = new Set([i.id]);
    setTool('select');
    changed();
    selChanged();
  } else if (e === 'curve') {
    if (!t.length) {
      st.pts = [n];
      st.tanFrom = st.curve.tangent ? tangentAt(n) : null;
    } else {
      if (dist(t[0], n) < 0.5 || !byId(st.profile)) return;
      let i = curveParams(t[0], n);
      if (i.err) {
        toast(i.err, 4e3);
        return;
      }
      snapshot();
      let s = {
        id: uid(),
        type: 'curve',
        a: {
          ...t[0],
        },
        b: {
          ...n,
        },
        profile: st.profile,
        ...i,
      };
      doc.entities.push(s);
      st.pts = [];
      st.sel = new Set([s.id]);
      setTool('select');
      changed();
      selChanged();
    }
  } else if (e === 'rect' || e === 'plate') {
    if (!t.length) st.pts = [n];
    else {
      if (Math.abs(n.x - t[0].x) < 1 || Math.abs(n.y - t[0].y) < 1) return;
      snapshot();
      let i = {
        id: uid(),
        type: 'rect',
        a: t[0],
        b: n,
      };
      if (e === 'plate') i.plate = st.plate;
      doc.entities.push(i);
      st.pts = [];
      changed();
    }
  } else if (e === 'circle') {
    if (!t.length) st.pts = [n];
    else {
      let i = dist(t[0], n);
      if (i < 0.5) return;
      snapshot();
      doc.entities.push({
        id: uid(),
        type: 'circle',
        c: t[0],
        r: i,
        hole: insidePlate(t[0]),
      });
      st.pts = [];
      changed();
    }
  } else if (e === 'dim') {
    if (t.length < 2) {
      st.pts.push(n);
      if (st.pts.length === 2 && dist(st.pts[0], st.pts[1]) < 0.5) st.pts.pop();
    } else {
      let i = dist(t[0], t[1]),
        s = -(t[1].y - t[0].y) / i,
        r = (t[1].x - t[0].x) / i;
      snapshot();
      doc.entities.push({
        id: uid(),
        type: 'dim',
        a: t[0],
        b: t[1],
        off: (n.x - t[0].x) * s + (n.y - t[0].y) * r,
      });
      st.pts = [];
      changed();
    }
  } else if (e === 'text') {
    let i = prompt('Tekst na rysunku:');
    if (i) {
      snapshot();
      doc.entities.push({
        id: uid(),
        type: 'text',
        p: n,
        text: i,
        h: Math.round(16 / st.view.s) || 40,
      });
      changed();
    }
  } else if (e === 'weld') {
    if (t.length) {
      snapshot();
      doc.entities.push({
        id: uid(),
        type: 'weld',
        p: t[0],
        q: n,
        ...st.weld,
      });
      st.pts = [];
      changed();
    } else st.pts = [n];
  } else if (e === 'move') {
    if (!st.sel.size) {
      toast('Najpierw zaznacz elementy (V)');
      return;
    }
    if (t.length) {
      moveSel(n.x - t[0].x, n.y - t[0].y);
      st.pts = [];
    } else st.pts = [n];
  } else if (e === 'scaleUnder')
    if (!t.length) st.pts = [n];
    else {
      let i = dist(t[0], n);
      st.pts = [];
      let s = parseFloat(String(prompt('Prawdziwa długość tego odcinka w mm:', '1000')).replace(',', '.'));
      if (s > 0 && i > 0) scaleAll(s / i, t[0]);
      setTool('select');
    }
  draw();
}
function insidePlate(n) {
  return doc.entities.some(
    (t) =>
      t.type === 'rect' &&
      t.plate &&
      n.x > Math.min(t.a.x, t.b.x) &&
      n.x < Math.max(t.a.x, t.b.x) &&
      n.y > Math.min(t.a.y, t.b.y) &&
      n.y < Math.max(t.a.y, t.b.y),
  );
}
function moveSel(n, t) {
  snapshot();
  doc.entities = doc.entities.map((e) => (st.sel.has(e.id) ? shifted(e, n, t) : e));
  changed();
}
function scaleAll(n, t) {
  snapshot();
  let e = (i) =>
    i && {
      x: t.x + (i.x - t.x) * n,
      y: t.y + (i.y - t.y) * n,
    };
  doc.entities = doc.entities.map((i) => ({
    ...i,
    a: e(i.a),
    b: e(i.b),
    c: e(i.c),
    p: e(i.p),
    q: e(i.q),
    r: i.r ? i.r * n : i.r,
    rise: i.type === 'curve' ? i.rise * n : i.rise,
    height: i.type === 'ornament' ? i.height * n : i.height,
    off: i.off ? i.off * n : i.off,
  }));
  if (doc.underlay) {
    let i = doc.underlay,
      s = e({
        x: i.x,
        y: i.y,
      });
    doc.underlay = {
      ...i,
      x: s.x,
      y: s.y,
      w: i.w * n,
      h: i.h * n,
    };
  }
  changed();
  fit();
  toast('Rysunek przeskalowany – wymiary są teraz w prawdziwych milimetrach');
}
function apexParam(n) {
  let t = curveCycles(n);
  return (
    {
      wave: 1 / (4 * t),
      s: 0.25,
      scallop: 1 / (2 * t),
    }[n.shape] ?? 0.5
  );
}
function curveParams(n, t) {
  let e = st.curve,
    i = dist(n, t),
    s = {
      shape: e.shape,
      rise: e.rise,
      cycles: e.cycles,
    };
  if (e.preset === 'semi') {
    s.shape = 'arc';
    s.rise = (Math.sign(e.rise || 1) * i) / 2;
  } else if (e.preset === 'R') {
    s.shape = 'arc';
    let r = +e.R;
    if (r > 0) {
      if (i > 2 * r + 1e-9) s.err = `Cięciwa ${fmt(i, 1)} mm jest dłuższa niż średnica 2R = ${fmt(2 * r, 1)} mm.`;
      else s.rise = Math.sign(e.rise || 1) * (r - Math.sqrt(r * r - (i * i) / 4));
    } else s.err = 'Podaj promień łuku.';
  }
  if (e.tangent && st.tanFrom && i > 0.5) {
    let r = st.tanFrom,
      o = Math.atan2(t.y - n.y, t.x - n.x),
      a = Math.atan2(r.y, r.x) - o;
    for (; a > Math.PI;) a -= 2 * Math.PI;
    for (; a < -Math.PI;) a += 2 * Math.PI;
    if (Math.abs(a) > 1e-4 && Math.abs(a) < Math.PI - 1e-3) {
      s.shape = 'arc';
      s.rise = (i / 2) * Math.tan(a / 2);
    }
  }
  return s;
}
function tangentAt(n) {
  let t = (e) => {
    let i = Math.hypot(e.x, e.y) || 1;
    return {
      x: e.x / i,
      y: e.y / i,
    };
  };
  for (let e of doc.entities) {
    if (e.type === 'line') {
      if (dist(e.b, n) < 0.5)
        return t({
          x: e.b.x - e.a.x,
          y: e.b.y - e.a.y,
        });
      if (dist(e.a, n) < 0.5)
        return t({
          x: e.a.x - e.b.x,
          y: e.a.y - e.b.y,
        });
    }
    if (e.type === 'curve') {
      if (dist(e.b, n) < 0.5) {
        let i = curvePoint(e, 0.9999);
        return t({
          x: e.b.x - i.x,
          y: e.b.y - i.y,
        });
      }
      if (dist(e.a, n) < 0.5) {
        let i = curvePoint(e, 1e-4);
        return t({
          x: e.a.x - i.x,
          y: e.a.y - i.y,
        });
      }
    }
  }
  return null;
}
function riseThrough(n, t, e) {
  let i = dist(n, t);
  if (i < 1e-9) return NaN;
  let s = (n.x + t.x) / 2,
    r = (n.y + t.y) / 2,
    o = -(t.y - n.y) / i,
    a = (t.x - n.x) / i,
    l = (e.x - s) * o + (e.y - r) * a,
    c = 2 * (n.x * (t.y - e.y) + t.x * (e.y - n.y) + e.x * (n.y - t.y));
  if (Math.abs(c) < 1e-9) return NaN;
  let h = ((n.x ** 2 + n.y ** 2) * (t.y - e.y) + (t.x ** 2 + t.y ** 2) * (e.y - n.y) + (e.x ** 2 + e.y ** 2) * (n.y - t.y)) / c,
    u = ((n.x ** 2 + n.y ** 2) * (e.x - t.x) + (t.x ** 2 + t.y ** 2) * (n.x - e.x) + (e.x ** 2 + e.y ** 2) * (t.x - n.x)) / c,
    d = Math.hypot(n.x - h, n.y - u),
    f = (h - s) * o + (u - r) * a,
    m = Math.sign(l) || 1;
  return Math.sign(f) === m ? m * (d + Math.abs(f)) : m * (d - Math.abs(f));
}
function hitHandle(n) {
  if (st.sel.size !== 1) return null;
  let t = byEid([...st.sel][0]);
  if (!t || !['line', 'curve'].includes(t.type)) return null;
  let e = [
    ['a', t.a],
    ['b', t.b],
  ];
  if (t.type === 'curve') e.push(['apex', curvePoint(t, apexParam(t))]);
  for (let [i, s] of e) {
    let r = w2s(s);
    if (Math.hypot(r.x - n.x, r.y - n.y) < 9)
      return {
        id: t.id,
        k: i,
      };
  }
  return null;
}
function dragHandle(n) {
  let t = byEid(st.drag.id);
  if (!t) return;
  let e = st.drag.k === 'a' ? t.b : t.a,
    i = snapPoint(n, st.drag.k === 'apex' ? null : e),
    s = i.p;
  st.cursor = s;
  st.snapPt = s;
  st.snapKind = i.kind;
  st.snapInfo = i;
  st.drag.moved || (snapshot(), (st.drag.moved = true));
  if (st.drag.k === 'apex') {
    let r = dist(t.a, t.b) || 1,
      o = -(t.b.y - t.a.y) / r,
      a = (t.b.x - t.a.x) / r;
    t.rise = Math.round(((s.x - t.a.x) * o + (s.y - t.a.y) * a) * 10) / 10;
  } else
    t[st.drag.k] = {
      x: s.x,
      y: s.y,
    };
  $('coords').textContent = st.drag.k === 'apex' ? `H ${fmt(t.rise, 1)} mm` : `X ${fmt(s.x)}  Y ${fmt(s.y)} mm`;
  draw();
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => v3.rebuild(), 60);
}
function makeDraft(n, t) {
  let e = t === 'tralki' ? 'tralki' : 'blacha',
    i = e === 'tralki' ? st.tralki : st.blacha,
    s = findFrame(doc.entities, n, i.dir || 'pion');
  st.draft = {
    id: '_draft',
    type: 'infill',
    ...JSON.parse(JSON.stringify(i)),
    kind: e,
    members: s,
  };
  let r = infillGeometry(st.draft);
  if (!r.ok && r.missing) toast('Pole nie jest zamknięte – wskaż brakujące krawędzie w panelu po prawej.', 4e3);
  panel();
  draw();
}
var infillGeometry = (n) => (n.kind === 'tralki' ? balusterGeometry(doc.entities, n) : sheetGeometry(doc.entities, n));
function confirmDraft() {
  let n = st.draft;
  if (!n) return;
  let t = infillGeometry(n);
  if (!t.ok) {
    toast('Nie można wstawić: ' + t.error, 4500);
    return;
  }
  snapshot();
  let e = {
    ...JSON.parse(JSON.stringify(n)),
    id: uid(),
  };
  doc.entities.push(e);
  if (n.kind === 'tralki') Object.assign(st.tralki, pickKeys(n, BALUSTER_DEFAULTS));
  else Object.assign(st.blacha, pickKeys(n, SHEET_DEFAULTS));
  st.draft = null;
  st.sel = new Set([e.id]);
  setTool('select');
  changed();
  selChanged();
  toast(n.kind === 'tralki' ? 'Wstawiono tralki: ' + layoutText(t.layout) : `Wstawiono blachę ${fmt(t.W, 1)} × ${fmt(t.H, 1)} mm`, 3500);
}
var pickKeys = (n, t) => Object.fromEntries(Object.keys(t).map((e) => [e, n[e]]));
function pickEdge(n) {
  let t = hitTest(n),
    e = st.pickTarget === '_draft' ? st.draft : byEid(st.pickTarget);
  if (!t || !(t.type === 'line' || t.type === 'curve')) {
    toast('Kliknij profil (belkę lub łuk) zamykający pole.');
    return;
  }
  if (e) {
    if (e !== st.draft) snapshot();
    e.members[st.pickFor] = t.id;
  }
  setTool(st.pickReturn);
  if (e === st.draft) st.draft = e;
  changed();
}
function explodeInfill(n) {
  let t = balusterGeometry(doc.entities, n);
  if (!t.ok) return toast(t.error);
  snapshot();
  doc.entities = doc.entities.filter((i) => i.id !== n.id);
  let e = t.bars.map((i) => {
    let s = {
      id: uid(),
      type: 'line',
      a: i.a,
      b: i.b,
      profile: n.profile,
      secRot: n.secRot || 0,
    };
    doc.entities.push(s);
    return s.id;
  });
  st.sel = new Set(e);
  changed();
  selChanged();
  toast(`Rozbito na ${e.length} belek – nie są już powiązane z ramą.`);
}
function infillDistance(n, t, e) {
  let i = infillGeometry(n);
  if (!i.ok) return 1 / 0;
  let s = n.kind === 'tralki' ? i.bars.map((o) => o.outline) : [i.outline],
    r = 1 / 0;
  for (let o of s) {
    if (inPoly(t, o)) return e * 0.8;
    for (let a = 0; a < o.length; a++) r = Math.min(r, distToSeg(t, o[a], o[(a + 1) % o.length]));
  }
  return r;
}
function inPoly(n, t) {
  let e = false;
  for (let i = 0, s = t.length - 1; i < t.length; s = i++) {
    let r = t[i],
      o = t[s];
    if (r.y > n.y != o.y > n.y && n.x < ((o.x - r.x) * (n.y - r.y)) / (o.y - r.y) + r.x) e = !e;
  }
  return e;
}
function polyPath(n) {
  cx.beginPath();
  n.map(w2s).forEach((t, e) => (e ? cx.lineTo(t.x, t.y) : cx.moveTo(t.x, t.y)));
  cx.closePath();
}
function tag(n, t, e, i, s = 0) {
  let r = w2s(n);
  cx.save();
  cx.font = '600 12px Segoe UI, Arial';
  let o = cx.measureText(t).width + 14;
  cx.fillStyle = e;
  cx.fillRect(r.x - o / 2, r.y - 11 + s, o, 22);
  cx.fillStyle = i;
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(t, r.x, r.y + s);
  cx.restore();
}
function drawFramePreview(n) {
  let t = findFrame(doc.entities, s2w(st.mouse), (st.tool === 'tralki' ? st.tralki : st.blacha).dir || 'pion'),
    e = sheetGeometry(doc.entities, {
      members: t,
      thickness: 1,
      clearance: 0,
      dir: (st.tool === 'tralki' ? st.tralki : st.blacha).dir,
    });
  if (e.ok) {
    cx.save();
    polyPath(e.poly);
    cx.fillStyle = st.theme === 'dark' ? 'rgba(90,169,255,.10)' : 'rgba(29,111,209,.07)';
    cx.fill();
    cx.setLineDash([6, 4]);
    cx.strokeStyle = n.infill;
    cx.lineWidth = 1.5;
    cx.stroke();
    cx.restore();
    tag(
      {
        x:
          (e.F.Ti({
            x: e.F.xl,
            y: e.F.yref,
          }).x +
            e.F.Ti({
              x: e.F.xr,
              y: e.F.yref,
            }).x) /
          2,
        y: e.F.Ti({
          x: (e.F.xl + e.F.xr) / 2,
          y: e.F.yref,
        }).y,
      },
      `światło ${fmt(e.F.W, 1)} × ${fmt(e.F.H, 1)} mm`,
      n.infill,
      '#fff',
    );
  }
}
function drawInfill(n, t, e, i = false) {
  let s = infillGeometry(n),
    r = t || (i ? e.infill : e.ink);
  if (!s.ok) {
    let o = ['left', 'right', 'bottom', 'top'].map((l) => byEid(n.members?.[l])).find(Boolean),
      a = s.F
        ? s.F.Ti({
            x: (s.F.xl + s.F.xr) / 2,
            y: s.F.yref,
          })
        : o
          ? mid(o.a, o.b)
          : {
              x: 0,
              y: 0,
            };
    tag(a, '⚠ ' + (n.kind === 'tralki' ? 'Tralki' : 'Blacha') + ': ' + s.error, e.err, '#fff');
    return;
  }
  cx.save();
  i && (cx.globalAlpha = 0.9);
  if (n.kind === 'tralki') {
    for (let o of s.bars)
      if (
        (polyPath(o.outline),
        (cx.fillStyle = t ? 'rgba(249,115,22,.18)' : i ? (st.theme === 'dark' ? 'rgba(90,169,255,.22)' : 'rgba(29,111,209,.14)') : e.fill),
        cx.fill(),
        (cx.strokeStyle = r),
        (cx.lineWidth = t || i ? 1.6 : 1.1),
        cx.stroke(),
        o.special.length)
      ) {
        let a = w2s(o.outline[3]);
        cx.fillStyle = e.weld;
        cx.beginPath();
        cx.arc(a.x, a.y - 6, 3.2, 0, Math.PI * 2);
        cx.fill();
      }
  } else {
    polyPath(s.outline);
    cx.save();
    cx.clip();
    cx.strokeStyle = t || e.quiet;
    cx.lineWidth = 0.6;
    cx.beginPath();
    let o = s.outline.map(w2s),
      a = Math.min(...o.map((d) => d.x)),
      l = Math.max(...o.map((d) => d.x)),
      c = Math.min(...o.map((d) => d.y)),
      h = Math.max(...o.map((d) => d.y));
    for (let d = a - (h - c); d < l; d += 11) {
      cx.moveTo(d, h);
      cx.lineTo(d + (h - c), c);
    }
    cx.stroke();
    cx.restore();
    polyPath(s.outline);
    cx.strokeStyle = r;
    cx.lineWidth = t || i ? 2 : 1.4;
    cx.stroke();
    if (infillCollisions([...doc.entities.filter((d) => d.id !== n.id), n]).filter((d) => d.sheet === n.id).length) {
      polyPath(s.outline);
      cx.strokeStyle = e.err;
      cx.setLineDash([8, 5]);
      cx.lineWidth = 2.5;
      cx.stroke();
      cx.setLineDash([]);
    }
  }
  cx.restore();
  if (t || i || st.drag || ['tralki', 'sheet'].includes(st.tool) || Object.values(n.members || {}).some((o) => st.sel.has(o))) {
    let o = s.F.Ti({
        x: (s.F.xl + s.F.xr) / 2,
        y: s.F.yb,
      }),
      a = n.kind === 'tralki' ? layoutText(s.layout) : `blacha ${fmt(s.t, 1)} mm · ${fmt(s.W, 1)} × ${fmt(s.H, 1)} mm · ${fmt(s.kgNet, 2)} kg`;
    tag(o, a, i ? e.infill : st.theme === 'dark' ? '#33353c' : '#111', '#fff', -18);
  }
}
function linesAt(n, t = 0.5) {
  return doc.entities.filter((e) => e.type === 'line' && (dist(e.a, n) < t || dist(e.b, n) < t));
}
function angleClick(n) {
  let t = st.pts;
  if (!t.length) {
    let e = linesAt(n);
    if (e.length === 2) {
      let i = e.map((s) => (dist(s.a, n) < 0.5 ? s.b : s.a));
      addAngle(n, i[0], i[1]);
      return;
    }
    st.pts = [n];
    return;
  }
  if (!(dist(t[t.length - 1], n) < 0.5)) {
    if (t.length === 1) {
      st.pts.push(n);
      return;
    }
    addAngle(t[0], t[1], n);
    st.pts = [];
  }
}
function addAngle(n, t, e) {
  snapshot();
  let i = {
    id: uid(),
    type: 'angdim',
    v: {
      ...n,
    },
    p1: {
      ...t,
    },
    p2: {
      ...e,
    },
    mode: st.ang.mode,
    from: st.ang.from,
    showArc: st.ang.showArc,
  };
  doc.entities.push(i);
  st.sel = new Set([i.id]);
  setTool('select');
  changed();
  selChanged();
}
function filletClick(n) {
  let t = 12 / st.view.s,
    e = doc.entities.filter((h) => h.type === 'line' && (dist(h.a, n) < t || dist(h.b, n) < t));
  if (e.length !== 2) {
    toast('Kliknij narożnik, w którym stykają się dokładnie dwa odcinki.');
    return;
  }
  let [i, s] = e,
    r = dist(i.a, n) < dist(i.b, n) ? 'a' : 'b',
    o = dist(s.a, n) < dist(s.b, n) ? 'a' : 'b';
  if (dist(i[r], s[o]) > 0.5) {
    toast('Odcinki nie mają wspólnego narożnika.');
    return;
  }
  let a = filletCorner(i[r], i[r === 'a' ? 'b' : 'a'], s[o === 'a' ? 'b' : 'a'], st.fillR);
  if (!a.ok) {
    toast(a.error, 4500);
    return;
  }
  snapshot();
  i[r] = a.ta;
  s[o] = a.tb;
  let l = i.profile || s.profile,
    c = {
      id: uid(),
      type: 'curve',
      shape: 'arc',
      a: a.arc.a,
      b: a.arc.b,
      rise: a.arc.rise,
      cycles: 1,
    };
  if (l) c.profile = l;
  doc.entities.push(c);
  st.sel = new Set([c.id]);
  changed();
  selChanged();
  toast(`Zaokrąglono narożnik R ${fmt(st.fillR, 1)} mm`);
}
function angleInfo(n) {
  let t = armAngle(n.v, n.p1, n.p2, n.mode || 'inner', n.from || 'front'),
    e = armAngle(n.v, n.p1, n.p2, 'inner'),
    i = linesAt(n.v),
    s =
      i.length === 2
        ? {
            lines: i,
            kind: i.every((r) => (dist(r.a, n.v) < 0.5 ? r.jointA : r.jointB) === 'czolowe') ? 'czolowe' : 'ucios',
          }
        : null;
  return {
    val: t,
    inner: e,
    joint: s,
    cuts: s ? jointCuts(e, s.kind) : null,
  };
}
function drawAngle(n, t, e) {
  let i = angleInfo(n),
    s = t || e.dim,
    r = w2s(n.v);
  cx.save();
  cx.strokeStyle = s;
  cx.lineWidth = 1;
  cx.setLineDash([7, 4]);
  cx.beginPath();
  seg2(n.v, n.p1);
  seg2(n.v, n.p2);
  cx.stroke();
  cx.setLineDash([]);
  cx.fillStyle = s;
  cx.beginPath();
  cx.arc(r.x, r.y, 3.5, 0, Math.PI * 2);
  cx.fill();
  let o = Math.atan2(n.p1.y - n.v.y, n.p1.x - n.v.x),
    a = Math.atan2(n.p2.y - n.v.y, n.p2.x - n.v.x),
    l = a - o;
  for (; l < 0;) l += 2 * Math.PI;
  for (; l >= 2 * Math.PI;) l -= 2 * Math.PI;
  let c = o,
    h = l;
  if ((n.mode || 'inner') === 'inner' && l > Math.PI) {
    c = a;
    h = 2 * Math.PI - l;
  }
  if ((n.mode || 'inner') === 'directed' && (n.from || 'front') === 'back') {
    c = a;
    h = 2 * Math.PI - l;
  }
  let u = c + h / 2,
    d = 34;
  if (t || n.showArc) {
    cx.beginPath();
    for (let m = 0; m <= 40; m++) {
      let x = c + (h * m) / 40,
        y = {
          x: r.x + Math.cos(-x - st.view.rot) * d,
          y: r.y + Math.sin(-x - st.view.rot) * d,
        };
      if (m) cx.lineTo(y.x, y.y);
      else cx.moveTo(y.x, y.y);
    }
    cx.lineWidth = 1.2;
    cx.stroke();
  }
  cx.restore();
  let f = {
    x: n.v.x + (Math.cos(u) * 58) / st.view.s,
    y: n.v.y + (Math.sin(u) * 58) / st.view.s,
  };
  tag(
    f,
    '∠ ' + fmtAngle(i.val) + ((n.mode || 'inner') === 'directed' ? ((n.from || 'front') === 'back' ? ' (od tyłu)' : ' (od przodu)') : ''),
    t ? e.sel : st.theme === 'dark' ? '#33353c' : '#111',
    '#fff',
  );
  if (i.cuts && t)
    tag(
      f,
      `styk ${fmtAngle(i.inner)} · cięcie ${fmtAngle(i.cuts.a)} (${i.joint.kind === 'czolowe' ? 'czołowe' : 'ucios'})`,
      st.theme === 'dark' ? '#25262a' : '#374151',
      '#fff',
      24,
    );
}
function mirrorSel() {
  let n = [...st.sel];
  if (!n.length) return toast('Zaznacz elementy do odbicia.');
  let t = n.map(byEid).filter(Boolean),
    e = bbox(t);
  if (!e) return;
  let i = (e.x0 + e.x1) / 2,
    s = (r) =>
      r && {
        x: 2 * i - r.x,
        y: r.y,
      };
  snapshot();
  for (let r of t) {
    for (let o of ['a', 'b', 'c', 'p', 'q', 'v', 'p1', 'p2']) if (r[o]) r[o] = s(r[o]);
    if (r.type === 'curve') r.rise = -r.rise;
    if (r.type === 'ornament') r.flipX = !r.flipX;
    if (r.type === 'text') r.rot = -(r.rot || 0);
  }
  changed();
  toast('Odbito lustrzanie względem pionowej osi zaznaczenia.');
}
var MYLIB_KEY = DEMO ? 'sp_demo_mylib' : 'sp_mylib',
  myLib = () => {
    try {
      return JSON.parse(store.get(MYLIB_KEY) || '[]');
    } catch {
      return [];
    }
  };
function saveToLib() {
  let n = byEid([...st.sel][0]);
  if (!n || !['curve', 'ornament'].includes(n.type)) return toast('Zaznacz profil gięty lub ornament, aby zapisać go w bibliotece.');
  let t = prompt(
    'Nazwa elementu w Mojej bibliotece:',
    n.type === 'curve' ? CURVE_KINDS[n.shape] + ' ' + fmt(dist(n.a, n.b)) + ' mm' : ORNAMENTS[n.shape]?.name || 'Ornament',
  );
  if (!t) return;
  let e = dist(n.a, n.b),
    i =
      n.type === 'curve'
        ? {
            name: t,
            kind: 'curve',
            shape: n.shape,
            rise: n.rise,
            cycles: n.cycles || 1,
            span: e,
            profile: n.profile,
          }
        : {
            name: t,
            kind: 'ornament',
            shape: n.shape,
            width: e,
            height: n.height,
            angle: angDeg(n.a, n.b),
            flipX: !!n.flipX,
            flipY: !!n.flipY,
            profile: n.profile,
          },
    s = myLib();
  s.unshift(i);
  store.set(MYLIB_KEY, JSON.stringify(s.slice(0, 60)));
  renderLib();
  toast('Zapisano w Mojej bibliotece: ' + t);
}
function useFromLib(n) {
  if (n.kind === 'curve') {
    Object.assign(st.curve, {
      shape: n.shape,
      rise: n.rise,
      cycles: n.cycles,
      preset: null,
    });
    if (n.profile) st.profile = n.profile;
    setTool('curve');
    hint(`Kliknij początek i koniec cięciwy (zapisana rozpiętość: ${fmt(n.span)} mm – możesz wpisać ją w linii poleceń).`);
  } else {
    Object.assign(st.ornament, {
      shape: n.shape,
      width: n.width,
      height: n.height,
      angle: n.angle,
      flipX: n.flipX,
      flipY: n.flipY,
    });
    if (n.profile) st.ornament.profile = n.profile;
    setTool('ornament');
  }
}
function hitTest(n) {
  let t = 8 / st.view.s,
    e = null,
    i = t;
  for (let s of doc.entities) {
    let r = 1 / 0;
    if (s.type === 'line') {
      let o = drawWidth(s) / 2;
      r = Math.max(0, distToSeg(n, s.a, s.b) - o);
    } else if (s.type === 'infill') r = infillDistance(s, n, t);
    else if (s.type === 'angdim') r = Math.min(distToSeg(n, s.v, s.p1), distToSeg(n, s.v, s.p2));
    else if (s.type === 'ornament') {
      let o = byId(s.profile),
        a = o ? bendWidth(o) / 2 : 0;
      for (let l of ornamentPaths(s)) for (let c = 1; c < l.length; c++) r = Math.min(r, Math.max(0, distToSeg(n, l[c - 1], l[c]) - a));
    } else if (s.type === 'curve') {
      let o = curvePoints(s),
        a = byId(s.profile),
        l = a ? bendWidth(a) / 2 : 0;
      r = Math.max(0, Math.min(...o.slice(1).map((c, h) => distToSeg(n, o[h], c))) - l);
    } else if (s.type === 'rect') {
      let o = rectPts(s);
      r = Math.min(...[0, 1, 2, 3].map((a) => distToSeg(n, o[a], o[(a + 1) % 4])));
      if (s.plate && n.x > o[0].x && n.x < o[2].x && n.y > o[0].y && n.y < o[2].y) r = Math.min(r, t * 0.9);
    } else if (s.type === 'circle') r = Math.abs(dist(n, s.c) - s.r);
    else if (s.type === 'dim') {
      let o = dimGeom(s);
      r = distToSeg(n, o.p1, o.p2);
    } else if (s.type === 'text') r = dist(n, s.p) - (s.h || 40);
    else if (s.type === 'weld')
      r = Math.min(
        distToSeg(n, s.p, s.q),
        distToSeg(n, s.q, {
          x: s.q.x + 70 / st.view.s,
          y: s.q.y,
        }),
      );
    if (r < i) {
      i = r;
      e = s;
    }
  }
  return e;
}
function boxSelect(n, t, e) {
  let i = s2w(n),
    s = s2w(t),
    r = Math.min(i.x, s.x),
    o = Math.max(i.x, s.x),
    a = Math.min(i.y, s.y),
    l = Math.max(i.y, s.y),
    c = (h) => h && h.x >= r && h.x <= o && h.y >= a && h.y <= l;
  e || st.sel.clear();
  for (let h of doc.entities) {
    let u = h.type === 'ornament' ? ornamentPaths(h).flat() : h.type === 'curve' ? curvePoints(h) : [h.a, h.b, h.c, h.p].filter(Boolean);
    if (u.length && u.every(c)) st.sel.add(h.id);
  }
  selChanged();
}
function selChanged() {
  v3.select([...st.sel]);
  panel();
  draw();
}
var shiftDown = false,
  spaceDown = false;
cv.addEventListener('contextmenu', (n) => n.preventDefault());
cv.addEventListener('pointerdown', (n) => {
  cv.setPointerCapture(n.pointerId);
  let t = {
    x: n.offsetX,
    y: n.offsetY,
  };
  if (n.button === 1 || (n.button === 0 && spaceDown)) {
    st.drag = {
      kind: 'pan',
      start: t,
      ox: st.view.ox,
      oy: st.view.oy,
    };
    cv.style.cursor = 'grabbing';
    return;
  }
  if (n.button === 2) {
    if (st.pts.length) {
      st.pts = [];
      draw();
    } else if (st.tool !== 'select') setTool('select');
    else
      st.drag = {
        kind: 'pan',
        start: t,
        ox: st.view.ox,
        oy: st.view.oy,
      };
    return;
  }
  if (st.tool === 'select') {
    let i = hitHandle(t);
    if (i) {
      st.drag = {
        kind: 'handle',
        ...i,
        moved: false,
      };
      return;
    }
    let s = hitTest(s2w(t));
    if (s) {
      if (n.shiftKey) {
        if (st.sel.has(s.id)) st.sel.delete(s.id);
        else st.sel.add(s.id);
      } else st.sel.has(s.id) || (st.sel.clear(), st.sel.add(s.id));
      st.drag = {
        kind: 'move',
        start: s2w(t),
        moved: false,
      };
      selChanged();
    } else
      st.box = {
        a: t,
        b: t,
        add: n.shiftKey,
      };
    return;
  }
  st.lastRaw = s2w(t);
  let { p: e } = snapPoint(s2w(t), st.pts[st.pts.length - 1]);
  commitPoint(e);
});
cv.addEventListener('pointermove', (n) => {
  let t = {
      x: n.offsetX,
      y: n.offsetY,
    },
    e = s2w(t);
  st.mouse = t;
  if (st.drag?.kind === 'handle') {
    dragHandle(e);
    return;
  }
  if (st.drag?.kind === 'pan') {
    st.view.ox = st.drag.ox;
    st.view.oy = st.drag.oy;
    let s = s2w(st.drag.start),
      r = s2w(t);
    st.view.ox = st.drag.ox + (s.x - r.x);
    st.view.oy = st.drag.oy + (s.y - r.y);
    draw();
    return;
  }
  if (st.drag?.kind === 'move') {
    let { p: s } = snapPoint(e),
      r = {
        x: s.x - st.drag.start.x,
        y: s.y - st.drag.start.y,
      };
    if (!st.drag.moved && Math.hypot(r.x, r.y) * st.view.s < 4) return;
    st.drag.moved || (snapshot(), (st.drag.moved = true));
    doc.entities = doc.entities.map((o) => (st.sel.has(o.id) ? shifted(o, r.x, r.y) : o));
    st.drag.start = s;
    draw();
    return;
  }
  if (st.box) {
    st.box.b = t;
    draw();
    return;
  }
  let i = snapPoint(e, st.pts[st.pts.length - 1]);
  st.cursor = i.p;
  st.snapPt = i.p;
  st.snapKind = i.kind;
  st.snapInfo = i;
  $('coords').textContent = `X ${fmt(i.p.x)}  Y ${fmt(i.p.y)} mm`;
  draw();
});
cv.addEventListener('pointerup', (n) => {
  (st.drag?.kind === 'move' || st.drag?.kind === 'handle') && st.drag.moved && changed();
  if (st.box) {
    let t = st.box;
    if (Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y) > 4) boxSelect(t.a, t.b, t.add);
    else t.add || (st.sel.clear(), selChanged());
    st.box = null;
    draw();
  }
  if (st.drag) {
    st.drag = null;
    cv.style.cursor = st.tool === 'select' ? 'default' : 'crosshair';
  }
});
cv.addEventListener('dblclick', () => {
  if (st.tool === 'line' || st.tool === 'beam') {
    st.pts = [];
    draw();
  }
});
cv.addEventListener(
  'wheel',
  (n) => {
    n.preventDefault();
    if (n.ctrlKey) {
      rotateView((((n.deltaY > 0 ? 1 : -1) * Math.PI) / 180) * (n.shiftKey ? 15 : 1));
      return;
    }
    let t = {
        x: n.offsetX,
        y: n.offsetY,
      },
      e = s2w(t);
    st.view.s *= Math.exp(-n.deltaY * 15e-4);
    st.view.s = Math.max(2e-3, Math.min(80, st.view.s));
    let i = s2w(t);
    st.view.ox += e.x - i.x;
    st.view.oy += e.y - i.y;
    st.mouse = t;
    refreshSnap();
    draw();
  },
  {
    passive: false,
  },
);
function rotateView(n) {
  let t = {
    ox: st.view.ox,
    oy: st.view.oy,
  };
  st.view.rot = (st.view.rot + n) % (Math.PI * 2);
  if (Math.abs(st.view.rot) < 1e-9) st.view.rot = 0;
  st.view.ox = t.ox;
  st.view.oy = t.oy;
  draw();
}
addEventListener('keydown', (n) => {
  n.key === 'Shift' && (shiftDown = true);
  if (n.target.closest('input,textarea,select') && n.target.id !== 'cmd') return;
  if (n.key === ' ' && n.target.id !== 'cmd') {
    spaceDown = true;
    n.preventDefault();
    return;
  }
  let t = n.key.toLowerCase();
  if (n.ctrlKey && t === 'z') {
    n.preventDefault();
    undo();
    return;
  }
  if (n.ctrlKey && (t === 'y' || (n.shiftKey && t === 'z'))) {
    n.preventDefault();
    redo();
    return;
  }
  if (n.ctrlKey && t === 's') {
    n.preventDefault();
    saveFile();
    return;
  }
  if (n.ctrlKey && t === 'o') {
    n.preventDefault();
    openFile();
    return;
  }
  if (n.ctrlKey && t === 'a') {
    n.preventDefault();
    doc.entities.forEach((e) => st.sel.add(e.id));
    selChanged();
    return;
  }
  if (n.ctrlKey && t === 'p') {
    n.preventDefault();
    openSheet();
    return;
  }
  if (!(n.target.id === 'cmd' && $('cmd').value.trim())) {
    if (t === 'tab' && st.tool !== 'select' && st.cands.length > 1) {
      n.preventDefault();
      st.snapIdx++;
      refreshSnap();
      draw();
      return;
    }
    if (t === 'enter' && st.draft && n.target.id !== 'cmd') {
      n.preventDefault();
      confirmDraft();
      return;
    }
    if (t === 'escape') {
      if (st.draft) {
        st.draft = null;
        panel();
      } else if (st.lockDir != null) {
        st.lockDir = null;
        hint(TOOLS[st.tool]?.[2] || '');
      } else if (st.pts.length) st.pts = [];
      else if (st.tool === 'pick') setTool(st.pickReturn);
      else if (st.tool !== 'select') setTool('select');
      else {
        st.sel.clear();
        selChanged();
      }
      draw();
      return;
    }
    if (t === 'delete' || t === 'backspace') {
      if (st.sel.size) {
        snapshot();
        doc.entities = doc.entities.filter((e) => !st.sel.has(e.id));
        st.sel.clear();
        changed();
      }
      n.preventDefault();
      return;
    }
    if (!(n.ctrlKey || n.altKey || n.metaKey)) {
      if (t === 'f3') {
        n.preventDefault();
        toggle('snap');
        return;
      }
      if (t === 'f8') {
        n.preventDefault();
        toggle('ortho');
        return;
      }
      if (t === 'f') {
        if (st.mode === '3d') v3.fit();
        else fit();
        return;
      }
      if (t === 'r') {
        rotateView(n.shiftKey ? -Math.PI / 2 : Math.PI / 2);
        return;
      }
      if (t === 'g') {
        toggle('grid');
        return;
      }
      if (/^[0-9@<.,\-Øø]$/.test(n.key) && (st.tool !== 'select' || st.pts.length)) {
        $('cmd').focus();
        return;
      }
      if (t === '1') return setMode('2d');
      if (t === '2') return setMode('3d');
      if (t === '3') return setMode('split');
      for (let [e, i] of Object.entries(TOOLS))
        if (i[1].toLowerCase() === t) {
          setTool(e);
          n.preventDefault();
          $('cmd').blur();
          return;
        }
      if (/^[0-9@<.,\-Øø]$/.test(n.key) && st.tool !== 'select') $('cmd').focus();
    }
  }
});
addEventListener('keyup', (n) => {
  if (n.key === 'Shift') shiftDown = false;
  if (n.key === ' ') spaceDown = false;
});
$('cmd').addEventListener('keydown', (n) => {
  if (n.key !== 'Enter') return;
  n.preventDefault();
  let t = $('cmd').value.trim();
  $('cmd').value = '';
  if (!t) {
    if (st.pts.length) {
      st.pts = [];
      draw();
    }
    return;
  }
  let e = t.replace(/,/g, '.').replace(/[Øø]/g, ''),
    i = Object.entries(TOOLS).find(
      ([, a]) => a[1].toLowerCase() === t.toLowerCase() || (a[0].toLowerCase().startsWith(t.toLowerCase()) && t.length > 2),
    );
  if (i && !/^[\d@]/.test(t)) {
    setTool(i[0]);
    return;
  }
  let s = st.pts[st.pts.length - 1],
    r = null,
    o;
  if ((o = e.match(/^<\s*(-?[\d.]+)$/))) {
    st.lockDir = ((+o[1] % 360) + 360) % 360;
    hint(`Kierunek zablokowany: ${fmt(st.lockDir, 1)}° – wskaż długość kursorem lub wpisz liczbę. Esc zdejmuje blokadę.`);
    refreshSnap();
    draw();
    return;
  }
  if ((o = e.match(/^@(-?[\d.]+)\s*[; ]\s*(-?[\d.]+)$/)) && s)
    r = {
      x: s.x + +o[1],
      y: s.y + +o[2],
    };
  else if ((o = e.match(/^(-?[\d.]+)\s*<\s*(-?[\d.]+)$/)) && s) {
    let a = (+o[2] * Math.PI) / 180;
    r = {
      x: s.x + Math.cos(a) * +o[1],
      y: s.y + Math.sin(a) * +o[1],
    };
  } else if ((o = t.match(/^(-?[\d.]+)\s*[;x×* ]\s*(-?[\d.]+)$/i))) {
    let a = +o[1].replace(',', '.'),
      l = +o[2].replace(',', '.');
    if ((st.tool === 'rect' || st.tool === 'plate') && s)
      r = {
        x: s.x + a,
        y: s.y + l,
      };
    else if (st.tool === 'move' && s)
      r = {
        x: s.x + a,
        y: s.y + l,
      };
    else
      r = {
        x: a,
        y: l,
      };
  } else if ((o = e.match(/^(-?[\d.]+)$/))) {
    let a = +o[1];
    if (st.tool === 'circle' && s)
      r = {
        x: s.x + a / 2,
        y: s.y,
      };
    else if (s && st.lockDir != null) {
      let l = (st.lockDir * Math.PI) / 180;
      r = {
        x: s.x + Math.cos(l) * a,
        y: s.y + Math.sin(l) * a,
      };
    } else if (s) {
      let l = Math.atan2(st.cursor.y - s.y, st.cursor.x - s.x),
        c = Math.PI / 4,
        h = Math.round(l / c) * c,
        u = st.ortho || shiftDown ? (Math.round(l / (Math.PI / 2)) * Math.PI) / 2 : Math.abs(l - h) < (5 * Math.PI) / 180 ? h : l;
      r = {
        x: s.x + Math.cos(u) * a,
        y: s.y + Math.sin(u) * a,
      };
    } else if (st.sel.size === 1) {
      let l = byEid([...st.sel][0]);
      if (l?.type === 'line' || l?.type === 'curve') {
        setLen(l, a);
        return;
      }
    }
  }
  if (r) commitPoint(r);
  else toast('Nie rozumiem: ' + t + ' – przykłady: 1200, 500<45, @300;200, 0;0');
});
function secSvg(n, t = 34) {
  let e = Math.max(n.b || 0, n.h || 0, n.d || 0) || 1,
    i = (t - 6) / e,
    s = t / 2,
    r = (c) => +(c * i).toFixed(2),
    o = 'fill="currentColor" fill-rule="evenodd"',
    a = '',
    l = (c, h, u, d) => `M${s + r(c)} ${s - r(h)}h${r(u)}v${r(-d) * -1}h${-r(u)}z`;
  switch (n.kind) {
    case 'rura':
      return `<svg viewBox="0 0 ${t} ${t}" width="${t}" height="${t}"><circle cx="${s}" cy="${s}" r="${r(n.d / 2) - Math.max(0.8, r(n.t) / 2)}" fill="none" stroke="currentColor" stroke-width="${Math.max(1.6, r(n.t))}"/></svg>`;
    case 'pret':
      return `<svg viewBox="0 0 ${t} ${t}" width="${t}" height="${t}"><circle cx="${s}" cy="${s}" r="${r(n.d / 2)}" fill="currentColor"/></svg>`;
    case 'pretkw':
      a = l(-n.b / 2, n.h / 2, n.b, n.h);
      break;
    case 'plaskownik': {
      let c = Math.max(n.t, e * 0.06);
      a = l(-c / 2, n.b / 2, c, n.b);
      break;
    }
    case 'zamkniety': {
      let c = Math.max(n.t, e * 0.07);
      a = l(-n.b / 2, n.h / 2, n.b, n.h) + l(-n.b / 2 + c, n.h / 2 - c, n.b - 2 * c, n.h - 2 * c);
      break;
    }
    case 'katownik': {
      let c = Math.max(n.t, e * 0.08);
      a = l(-n.b / 2, -n.h / 2 + c, n.b, c) + l(-n.b / 2, n.h / 2, c, n.h - c);
      break;
    }
    case 'teownik': {
      let c = Math.max(n.t, e * 0.08);
      a = l(-n.b / 2, n.h / 2, n.b, c) + l(-c / 2, n.h / 2 - c, c, n.h - c);
      break;
    }
    case 'zetownik': {
      let c = Math.max(n.t, e * 0.07);
      a = l(-c / 2, n.h / 2, c, n.h) + l(-n.b + c / 2, n.h / 2, n.b - c, c) + l(c / 2, -n.h / 2 + c, n.b - c, c);
      break;
    }
    case 'ipe':
    case 'ceownik': {
      let c = Math.max(n.tf, e * 0.07),
        h = Math.max(n.tw, e * 0.06),
        u = -n.b / 2;
      a =
        l(u, n.h / 2, n.b, c) +
        l(u, -n.h / 2 + c, n.b, c) +
        (n.kind === 'ipe' ? l(-h / 2, n.h / 2 - c, h, n.h - 2 * c) : l(u, n.h / 2 - c, h, n.h - 2 * c));
      break;
    }
  }
  return `<svg viewBox="0 0 ${t} ${t}" width="${t}" height="${t}"><path d="${a}" ${o}/></svg>`;
}
var favs = () => {
    try {
      return JSON.parse(localStorage.getItem('sp_favs') || '[]');
    } catch {
      return [];
    }
  },
  recents = () => {
    try {
      return JSON.parse(localStorage.getItem('sp_recent') || '[]');
    } catch {
      return [];
    }
  };
function profBtn(n, t) {
  let e = byId(n);
  return `<button type="button" class="profBtn" data-pick="${t}">${e ? secSvg(e, 30) : ''}<span><b>${e ? esc(e.name) : '— zwykła linia —'}</b><small>${e ? esc(e.group) + ' · ' + fmt(kgPerM(e), 2) + ' kg/m' : 'kliknij, aby wybrać profil'}</small></span><i>▾</i></button>`;
}
function pickProfile(n, t, e = false) {
  let i = 'Wszystkie',
    s = '';
  showDialog(
    `Biblioteka profili stalowych · ${PROFILES.length} pozycji`,
    `<div class="pkTop"><input id="pkQ" placeholder="Szukaj: np. 40x40, HEB 200, L50, Ø48, płaskownik 60…" autocomplete="off"></div>
   <div class="pkCats" id="pkCats">${['★ Ulubione', '⟲ Ostatnie', ...CATEGORIES.map((l) => l[0])].map((l) => `<button type="button" data-c="${l}" class="${l === i ? 'on' : ''}">${l}</button>`).join('')}</div>
   <div class="pkList" id="pkList"></div>${e ? '<div class="row2"><button type="button" class="btn ghost" id="pkNone">Zwykła linia (bez profilu)</button></div>' : ''}`,
  );
  let r = $('pkList'),
    o = (l) =>
      l
        .toLowerCase()
        .replace(/[×*]/g, 'x')
        .replace(/ø|fi\s?/g, 'ø')
        .replace(/\s+/g, ' ')
        .replace(',', '.'),
    a = () => {
      let l = favs(),
        c;
      if (i === '★ Ulubione') c = l.map(byId).filter(Boolean);
      else if (i === '⟲ Ostatnie') c = recents().map(byId).filter(Boolean);
      else {
        let d = CATEGORIES.find((f) => f[0] === i)[1];
        c = PROFILES.filter(d);
      }
      if (s) {
        let d = o(s).split(' ').filter(Boolean);
        c = c.filter((f) => {
          let m = o(f.name + ' ' + f.group + ' ' + f.kind);
          return d.every((x) => m.includes(x.replace('ø', '')) || m.includes(x));
        });
      }
      let h = '',
        u = '';
      for (let d of c.slice(0, 400)) {
        if (d.group !== u) {
          u = d.group;
          h += `<div class="pkG">${esc(u)}</div>`;
        }
        h += `<div class="pkI ${d.id === n ? 'on' : ''}" data-id="${d.id}">${secSvg(d)}<span class="pkN">${esc(d.name)}</span><span class="pkM">${fmt(kgPerM(d), 2)} kg/m</span><span class="pkF ${l.includes(d.id) ? 'on' : ''}" data-fav="${d.id}" title="Ulubione">★</span></div>`;
      }
      r.innerHTML =
        h ||
        `<p class="muted" style="padding:16px">${i === '★ Ulubione' ? 'Brak ulubionych – kliknij ★ przy profilu, którego często używasz.' : 'Nic nie znaleziono. Spróbuj np. „40x20”, „HEA”, „kątownik 50”.'}</p>`;
      r.querySelector('.on')?.scrollIntoView({
        block: 'center',
      });
    };
  $('pkQ').addEventListener('input', (l) => {
    s = l.target.value.trim();
    if (s && i !== 'Wszystkie') {
      i = 'Wszystkie';
      $('pkCats')
        .querySelectorAll('button')
        .forEach((c) => c.classList.toggle('on', c.dataset.c === i));
    }
    a();
  });
  $('pkQ').addEventListener('keydown', (l) => {
    if (l.key === 'Enter') r.querySelector('.pkI')?.click();
  });
  $('pkCats').addEventListener('click', (l) => {
    let c = l.target.closest('button');
    if (c) {
      i = c.dataset.c;
      $('pkCats')
        .querySelectorAll('button')
        .forEach((h) => h.classList.toggle('on', h === c));
      a();
    }
  });
  r.addEventListener('click', (l) => {
    let c = l.target.closest('[data-fav]');
    if (c) {
      l.stopPropagation();
      let d = favs(),
        f = c.dataset.fav,
        m = d.indexOf(f);
      if (m < 0) d.push(f);
      else d.splice(m, 1);
      localStorage.setItem('sp_favs', JSON.stringify(d));
      c.classList.toggle('on', m < 0);
      return;
    }
    let h = l.target.closest('.pkI');
    if (!h) return;
    let u = recents().filter((d) => d !== h.dataset.id);
    u.unshift(h.dataset.id);
    localStorage.setItem('sp_recent', JSON.stringify(u.slice(0, 15)));
    closeDialog();
    t(h.dataset.id);
  });
  if (e)
    $('pkNone').onclick = () => {
      closeDialog();
      t('');
    };
  a();
  setTimeout(() => $('pkQ').focus(), 30);
}
function setLen(n, t) {
  if (!(t > 0) || !Number.isFinite(t)) return;
  snapshot();
  let e = dist(n.a, n.b) || 1;
  n.b = {
    x: n.a.x + ((n.b.x - n.a.x) / e) * t,
    y: n.a.y + ((n.b.y - n.a.y) / e) * t,
  };
  changed();
}
function curveForm(n, t) {
  return `<div class="curve-cards">${Object.entries(CURVE_KINDS)
    .map(([i, s]) => {
      let r = curvePoints(
        {
          a: {
            x: 4,
            y: 19,
          },
          b: {
            x: 64,
            y: 19,
          },
          rise: 10,
          shape: i,
          cycles: 2,
        },
        64,
      );
      return `<button type="button" class="curve-card ${n.shape === i ? 'active' : ''}" data-curve="${i}" data-prefix="${t}" title="${s}"><svg viewBox="0 0 68 38"><path d="M4 19H64" stroke="currentColor" opacity=".22" stroke-dasharray="3 3"/><polyline points="${r.map((o) => o.x.toFixed(1) + ',' + (38 - o.y).toFixed(1)).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg><span>${s}</span></button>`;
    })
    .join(
      '',
    )}</div><label>${['wave', 's'].includes(n.shape) ? 'Amplituda' : 'Wysokość'} H [mm] (±)<input type="number" step="1" min="-100000" max="100000" id="${t}Rise" value="${n.rise}"></label>
  ${['wave', 'scallop'].includes(n.shape) ? `<label>Liczba powtórzeń<input type="number" min="1" max="12" step="1" id="${t}Cycles" value="${curveCycles(n)}"></label>` : ''}
  <button class="btn ghost" type="button" id="${t}Flip">Odwróć stronę łuku / fali</button>`;
}
function ornamentSvg(n, t = {}) {
  let e = ORNAMENTS[n] || ORNAMENTS.spiral,
    i = t.a && t.b ? dist(t.a, t.b) : t.width || e.width,
    s = t.height || e.height,
    r = Math.min(118 / i, 80 / s),
    o = i * r,
    a = s * r;
  return `<svg viewBox="0 0 140 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${e.paths.map((l) => `<polyline points="${l.map((c) => (70 + c.x * o * (t.flipX ? -1 : 1)).toFixed(2) + ',' + (50 - c.y * a * (t.flipY ? -1 : 1)).toFixed(2)).join(' ')}"/>`).join('')}</g></svg>`;
}
function pickOrnament(n, t) {
  showDialog(
    'Biblioteka kowalstwa artystycznego',
    `<div class="art-picker">${ORNAMENT_GROUPS.map(
      (e) =>
        `<section><h4>${e}</h4><div class="art-grid">${Object.values(ORNAMENTS)
          .filter((i) => i.group === e)
          .map(
            (i) =>
              `<button class="art-card ${i.key === n ? 'active' : ''}" data-art-key="${i.key}">${ornamentSvg(i.key)}<strong>${i.name}</strong><small>${i.width} × ${i.height} mm · oś</small></button>`,
          )
          .join('')}</div></section>`,
    ).join('')}</div>`,
  );
  $('dlgB')
    .querySelectorAll('[data-art-key]')
    .forEach(
      (e) =>
        (e.onclick = () => {
          closeDialog();
          t(e.dataset.artKey);
        }),
    );
}
function ornamentForm(n, t, e = false) {
  let i = ORNAMENTS[n.shape] || ORNAMENTS.spiral,
    s = e ? dist(n.a, n.b) : n.width,
    r = e ? angDeg(n.a, n.b) : n.angle,
    o = e
      ? ornamentLength(n)
      : ornamentLength(
          makeOrnament(
            {
              x: 0,
              y: 0,
            },
            n,
          ),
        ),
    a = byId(n.profile);
  return `<button class="art-current" type="button" id="${t}Pick">${ornamentSvg(n.shape, n)}<span><b>${i.name}</b><small>Wybierz wzór · 15 elementów</small></span><i>⌄</i></button><div class="art-fields"><label>Szer. osi [mm]<input id="${t}Width" type="number" min="10" max="20000" value="${Math.round(s * 10) / 10}"></label><label>Wys. osi [mm]<input id="${t}Height" type="number" min="10" max="20000" value="${Math.round(n.height * 10) / 10}"></label></div><label>Obrót [°]<input id="${t}Angle" type="number" step="1" value="${Math.round(r * 10) / 10}"></label><div class="row2"><button class="btn ghost ${n.flipX ? 'art-on' : ''}" id="${t}MirrorX" type="button">↔ Lustro</button><button class="btn ghost ${n.flipY ? 'art-on' : ''}" id="${t}MirrorY" type="button">↕ Lustro</button></div><h4>Przekrój materiału</h4>${profBtn(n.profile, e ? 'e' : 'art')}<div class="curve-info"><b>${fmt(o, 1)} mm</b><span>Łączna długość osi · ${i.paths.length} pręt(y)</span>${a ? `<span>Masa ~ ${fmt((kgPerM(a) * o) / 1e3, 3)} kg</span>` : ''}<span>Obrys z pręta. Bez naddatków gięcia.</span></div>${e ? `<h4>Powiel w szeregu</h4><div class="art-fields"><label>Liczba kopii<input id="artCount" type="number" value="4" min="1" max="24"></label><label>Rozstaw osi [mm]<input id="artSpacing" type="number" value="${Math.round(s + 80)}" min="1" max="20000"></label></div><button class="btn ghost" type="button" id="artArray">Utwórz kopie</button>` : '<p class="muted">Kliknij na rysunku, aby wstawić ornament środkiem w wybranym punkcie.</p>'}`;
}
function openOrnaments() {
  setTool('ornament');
  pickOrnament(st.ornament.shape, (n) => {
    let t = ORNAMENTS[n];
    Object.assign(st.ornament, {
      shape: n,
      width: t.width,
      height: t.height,
    });
    panel();
    draw();
  });
}
function panel() {
  let n = $('props'),
    t = [...st.sel],
    e = '';
  (st.tool === 'beam' || (t.length !== 1 && st.tool === 'select')) &&
    (e += `<h4>Profil belki</h4>${profBtn(st.profile, 'p')}<p class="muted">${PROFILES.length} profili: rury, profile zamknięte, kątowniki, płaskowniki, pręty, IPE, HEA, HEB, IPN, UPN, UPE, C, Z, T · stal S235</p>`);
  st.tool === 'curve' &&
    (e += `<h4>Profile gięte · kształt</h4><div class="seg3"><button type="button" class="btn ghost ${st.curve.preset ? '' : 'on'}" data-preset="">Wg kształtu</button><button type="button" class="btn ghost ${st.curve.preset === 'semi' ? 'on' : ''}" data-preset="semi">Półokrąg</button><button type="button" class="btn ghost ${st.curve.preset === 'R' ? 'on' : ''}" data-preset="R">Łuk z promienia</button></div>${st.curve.preset === 'R' ? `<label>Promień R [mm]<input id="cR" type="number" value="${st.curve.R}"></label>` : ''}<label class="chk"><input type="checkbox" id="cTan" ${st.curve.tangent ? 'checked' : ''}> dołącz stycznie do końca elementu (łuk)</label>${curveForm(st.curve, 'c')}<h4>Przekrój materiału</h4>${profBtn(st.profile, 'p')}<p class="muted">Dwa punkty wyznaczają cięciwę. Ujemna wysokość odwraca kształt. Wymiary w mm.</p>`);
  st.tool === 'ornament' && (e += `<h4>Kowalstwo artystyczne</h4>${ornamentForm(st.ornament, 'o')}`);
  st.tool === 'plate' && (e += `<h4>Blacha</h4><label>Grubość [mm]<input id="pPlate" type="number" min="1" max="100" value="${st.plate}"></label>`);
  st.draft
    ? (e += infillForm(st.draft, 'draft'))
    : st.tool === 'tralki'
      ? (e += '<p class="muted">Kliknij wewnątrz zamkniętego pola ramy.</p>' + infillForm(st.tralki, 'defaults'))
      : st.tool === 'sheet' && (e += '<p class="muted">Kliknij wewnątrz zamkniętego pola ramy.</p>' + infillForm(st.blacha, 'defaults'));
  st.tool === 'angle' && (e += angleForm(st.ang, 'tool'));
  st.tool === 'fillet' &&
    (e += `<h4>Zaokrąglenie narożnika</h4><label>Promień R [mm]<input id="fillR" type="number" value="${st.fillR}"></label><p class="muted">Bez tego narzędzia narożniki pozostają ostre. Łuk dostaje profil odcinków.</p>`);
  st.tool === 'arc3' && (e += `<h4>Łuk przez 3 punkty</h4>${profBtn(st.profile, 'p')}`);
  st.tool === 'pick' &&
    (e += `<h4>Wskaż krawędź: ${
      {
        left: 'lewą',
        right: 'prawą',
        bottom: 'dolną',
        top: 'górną',
      }[st.pickFor]
    }</h4><p class="muted">Kliknij profil zamykający pole. Esc – powrót.</p>`);
  st.tool === 'weld' &&
    (e += `<h4>Spoina</h4><label>Rodzaj<select id="wKind">${Object.entries(WELD_KINDS)
      .map(([r, o]) => `<option value="${r}" ${r === st.weld.kind ? 'selected' : ''}>${o}</option>`)
      .join(
        '',
      )}</select></label><label>Grubość a [mm]<input id="wA" type="number" min="2" max="30" value="${st.weld.a}"></label><label class="chk"><input id="wAround" type="checkbox" ${st.weld.around ? 'checked' : ''}> spoina obwodowa ○</label><label class="chk"><input id="wSite" type="checkbox" ${st.weld.site ? 'checked' : ''}> spawana na montażu ⚑</label>`);
  if (t.length === 1) {
    let r = byEid(t[0]);
    if (r) {
      e += `<h4>Zaznaczony: ${
        {
          line: r.profile ? 'belka' : 'linia',
          curve: 'profil gięty',
          ornament: 'ornament',
          rect: r.plate ? 'blacha' : 'prostokąt',
          circle: r.hole ? 'otwór' : 'okrąg',
          dim: 'wymiar',
          text: 'tekst',
          weld: 'spoina',
          infill: r.kind === 'tralki' ? 'tralki w ramie' : 'blacha w ramie',
          angdim: 'wymiar kąta',
        }[r.type]
      }</h4>`;
      r.type === 'infill' && (e += infillForm(r, 'entity'));
      r.type === 'angdim' && (e += angleForm(r, 'entity'));
      if (r.type === 'line') {
        let o = dist(r.a, r.b);
        e += `<label>Długość [mm]<input id="eLen" type="number" value="${Math.round(o * 10) / 10}"></label><label>Kąt [°]<input id="eAng" type="number" value="${Math.round(((angDeg(r.a, r.b) + 360) % 360) * 10) / 10}"></label><label>Profil</label>${profBtn(r.profile, 'e')}`;
        if (r.profile && byId(r.profile)) {
          let a = byId(r.profile),
            l = sectionSize(a, 0),
            c = sectionSize(a, 90);
          e += `<p class="muted">Masa: <b>${fmt((kgPerM(a) * o) / 1e3, 2)} kg</b> (teoretyczna)</p><label>Obrót przekroju<select id="eSecRot"><option value="0" ${r.secRot ? '' : 'selected'}>0° – w rysunku ${fmt(l.inPlane, 1)} mm, w głąb ${fmt(l.depth, 1)} mm</option><option value="90" ${r.secRot === 90 ? 'selected' : ''}>90° – w rysunku ${fmt(c.inPlane, 1)} mm, w głąb ${fmt(c.depth, 1)} mm</option></select></label>
          <label>Połączenie – początek<select id="eJA"><option value="">ucios (auto)</option><option value="czolowe" ${r.jointA === 'czolowe' ? 'selected' : ''}>czołowe (cięcie 90°)</option></select></label><label>Połączenie – koniec<select id="eJB"><option value="">ucios (auto)</option><option value="czolowe" ${r.jointB === 'czolowe' ? 'selected' : ''}>czołowe (cięcie 90°)</option></select></label>`;
        }
      }
      r.type === 'ornament' && (e += ornamentForm(r, 'a', true));
      if (r.type === 'curve') {
        let o = dist(r.a, r.b),
          a = curveLength(r),
          l = r.shape === 'arc' ? arcInfo(r) : null,
          c = byId(r.profile);
        e += bendSvg(r);
        e += `<label>Rozpiętość (cięciwa) [mm]<input id="eLen" type="number" min="1" step="1" value="${Math.round(o * 10) / 10}"></label><label>Kąt cięciwy [°]<input id="eAng" type="number" value="${Math.round(((angDeg(r.a, r.b) + 360) % 360) * 10) / 10}"></label>${curveForm(r, 'x')}${l ? `<label>Promień osi R [mm]<input id="eRadius" type="number" min="${o / 2}" step="0.1" value="${Math.round(l.radius * 10) / 10}"></label>` : ''}<label>Przekrój materiału</label>${profBtn(r.profile, 'e')}<div class="curve-info"><b>${fmt(a, 1)} mm</b><span>Długość osi giętej</span>${l ? `<span>R = ${fmt(l.radius, 1)} mm · ${fmt((l.sweep * 180) / Math.PI, 1)}°</span>` : ''}${c ? `<span>Masa ~ ${fmt((kgPerM(c) * a) / 1e3, 3)} kg</span>` : ''}${c && minRadius(r) <= bendWidth(c) / 2 ? '<span style="color:#dc2626;font-weight:700">Zbyt ciasny łuk względem przekroju — geometria może się nakładać. Zwiększ promień lub zmniejsz amplitudę.</span>' : ''}<span>Szacunek; bez naddatków technologicznych.</span></div>`;
      }
      if (r.type === 'rect') {
        e += `<label>Szerokość [mm]<input id="eW" type="number" value="${Math.round(Math.abs(r.b.x - r.a.x))}"></label><label>Wysokość [mm]<input id="eH" type="number" value="${Math.round(Math.abs(r.b.y - r.a.y))}"></label><label>Blacha – grubość [mm] (0 = zwykły prostokąt)<input id="eT" type="number" min="0" value="${r.plate || 0}"></label>`;
        if (r.plate) e += `<p class="muted">Masa: <b>${fmt(Math.abs(r.b.x - r.a.x) * Math.abs(r.b.y - r.a.y) * r.plate * 785e-8, 2)} kg</b></p>`;
      }
      if (r.type === 'circle')
        e += `<label>Średnica [mm]<input id="eD" type="number" value="${Math.round(r.r * 20) / 10}"></label><label class="chk"><input id="eHole" type="checkbox" ${r.hole ? 'checked' : ''}> otwór w blasze</label>`;
      if (r.type === 'dim')
        e += `<label>Tekst wymiaru (puste = automatycznie)<input id="eLab" value="${esc(r.label || '')}" placeholder="${fmt(dist(r.a, r.b))}"></label>`;
      if (r.type === 'text')
        e += `<label>Tekst<input id="eTxt" value="${esc(r.text)}"></label><label>Wysokość [mm]<input id="eTh" type="number" value="${r.h || 40}"></label>`;
      if (r.type === 'weld')
        e += `<label>Rodzaj<select id="ewKind">${Object.entries(WELD_KINDS)
          .map(([o, a]) => `<option value="${o}" ${o === r.kind ? 'selected' : ''}>${a}</option>`)
          .join(
            '',
          )}</select></label><label>Grubość a [mm]<input id="ewA" type="number" value="${r.a || 4}"></label><label class="chk"><input id="ewAround" type="checkbox" ${r.around ? 'checked' : ''}> obwodowa ○</label><label>Długość spoiny [mm] (0 = auto)<input id="ewLen" type="number" value="${r.len || 0}"></label>`;
      e += '<div class="row2"><button id="eDel" class="btn ghost">Usuń</button><button id="eDup" class="btn ghost">Kopiuj</button></div>';
    }
  } else if (t.length > 1) {
    let r = t.map(byEid).filter((o) => o?.type === 'line' || ['curve', 'ornament'].includes(o?.type));
    e += `<h4>Zaznaczono: ${t.length}</h4>`;
    if (r.length) e += `<label>Zmień przekrój zaznaczonych profili</label>${profBtn('', 'm')}`;
    e += '<div class="row2"><button id="eDel" class="btn ghost">Usuń</button><button id="eDup" class="btn ghost">Kopiuj</button></div>';
  }
  let i = totals(doc),
    s = weldSummary(doc);
  e += `<h4>Projekt</h4><div class="stats"><div><b>${fmt(i.kg, 1)}</b><span>kg stali</span></div><div><b>${i.cl.reduce((r, o) => r + o.qty, 0)}</b><span>elementów</span></div><div><b>${s.count}</b><span>spoin</span></div><div><b>${fmt(i.paint, 2)}</b><span>m² malowania</span></div></div>`;
  n.innerHTML = e;
  bindPanel();
  bindExtra();
}
function bindPanel() {
  let n = (r, o, a) => {
    let l = $(r);
    if (l) l.addEventListener(o, a);
  };
  document.querySelectorAll('#props [data-pick]').forEach((r) =>
    r.addEventListener('click', () => {
      let o = r.dataset.pick,
        a = byEid([...st.sel][0]);
      if (o === 'art')
        pickProfile(st.ornament.profile, (l) => {
          st.ornament.profile = l;
          panel();
          draw();
        });
      else if (o === 'p')
        pickProfile(st.profile, (l) => {
          st.profile = l;
          localStorage.setItem('sp_profile', l);
          if (['beam', 'curve'].includes(st.tool)) panel();
          else setTool('beam');
          draw();
        });
      else if (o === 'e')
        pickProfile(
          a?.profile,
          (l) => {
            if (a) {
              snapshot();
              a.profile = l || void 0;
              changed();
            }
          },
          !['curve', 'ornament'].includes(a?.type),
        );
      else
        pickProfile(
          '',
          (l) => {
            snapshot();
            for (let c of st.sel) {
              let h = byEid(c);
              if (h?.type === 'line' || (['curve', 'ornament'].includes(h?.type) && l)) h.profile = l || void 0;
            }
            changed();
          },
          true,
        );
    }),
  );
  let t = (r, o) => {
    let a = r === 'c' ? st.curve : byEid([...st.sel][0]);
    !a || (r === 'x' && a.type !== 'curve') || (r === 'x' && snapshot(), o(a), r === 'x' ? changed() : (panel(), draw()));
  };
  document.querySelectorAll('#props [data-curve]').forEach(
    (r) =>
      (r.onclick = () =>
        t(r.dataset.prefix, (o) => {
          o.shape = r.dataset.curve;
        })),
  );
  for (let r of ['c', 'x']) {
    n(r + 'Rise', 'change', (o) =>
      t(r, (a) => {
        let l = Number(o.target.value);
        if (Number.isFinite(l)) a.rise = Math.max(-1e5, Math.min(1e5, l));
      }),
    );
    n(r + 'Cycles', 'change', (o) =>
      t(r, (a) => {
        a.cycles = curveCycles({
          cycles: o.target.value,
        });
      }),
    );
    n(r + 'Flip', 'click', () =>
      t(r, (o) => {
        o.rise = -o.rise;
      }),
    );
  }
  let e = (r, o) => {
    let a = r === 'o' ? st.ornament : byEid([...st.sel][0]);
    !a || (r === 'a' && a.type !== 'ornament') || (r === 'a' && snapshot(), o(a), r === 'a' ? changed() : (panel(), draw()));
  };
  for (let r of ['o', 'a']) {
    n(r + 'Pick', 'click', () => {
      let o = r === 'o' ? st.ornament : byEid([...st.sel][0]);
      if (o)
        pickOrnament(o.shape, (a) =>
          e(r, (l) => {
            l.shape = a;
            if (r === 'o') {
              l.width = ORNAMENTS[a].width;
              l.height = ORNAMENTS[a].height;
            }
          }),
        );
    });
    n(r + 'Width', 'change', (o) => {
      let a = Number(o.target.value);
      if (!Number.isFinite(a) || a < 10 || a > 2e4) {
        panel();
        return;
      }
      e(r, (l) => {
        if (r === 'o') l.width = a;
        else setOrnamentSpan(l, a, angDeg(l.a, l.b));
      });
    });
    n(r + 'Height', 'change', (o) => {
      let a = Number(o.target.value);
      if (!Number.isFinite(a) || a < 10 || a > 2e4) {
        panel();
        return;
      }
      e(r, (l) => {
        l.height = a;
      });
    });
    n(r + 'Angle', 'change', (o) => {
      let a = Number(o.target.value);
      if (!Number.isFinite(a)) {
        panel();
        return;
      }
      e(r, (l) => {
        if (r === 'o') l.angle = a % 360;
        else setOrnamentSpan(l, dist(l.a, l.b), a % 360);
      });
    });
    n(r + 'MirrorX', 'click', () =>
      e(r, (o) => {
        o.flipX = !o.flipX;
      }),
    );
    n(r + 'MirrorY', 'click', () =>
      e(r, (o) => {
        o.flipY = !o.flipY;
      }),
    );
  }
  n('artArray', 'click', () => {
    let r = byEid([...st.sel][0]);
    if (r?.type !== 'ornament') return;
    let o = Math.max(1, Math.min(24, Math.round(Number($('artCount').value) || 1))),
      a = Number($('artSpacing').value);
    if (!Number.isFinite(a) || a < 1 || a > 2e4) return toast('Podaj rozstaw 1–20000 mm.');
    snapshot();
    let l = dist(r.a, r.b) || 1,
      c = ((r.b.x - r.a.x) / l) * a,
      h = ((r.b.y - r.a.y) / l) * a,
      u = Array.from(
        {
          length: o,
        },
        (d, f) => ({
          ...shifted(r, c * (f + 1), h * (f + 1)),
          id: uid(),
        }),
      );
    doc.entities.push(...u);
    st.sel = new Set(u.map((d) => d.id));
    changed();
    selChanged();
    toast('Dodano ' + o + ' kopii ornamentu.');
  });
  n('pPlate', 'change', (r) => {
    st.plate = Math.max(1, +r.target.value || 5);
  });
  n('wKind', 'change', (r) => {
    st.weld.kind = r.target.value;
    draw();
  });
  n('wA', 'change', (r) => {
    st.weld.a = +r.target.value || 4;
  });
  n('wAround', 'change', (r) => {
    st.weld.around = r.target.checked;
  });
  n('wSite', 'change', (r) => {
    st.weld.site = r.target.checked;
  });
  let i = () => byEid([...st.sel][0]),
    s = (r) => (o) => {
      let a = i();
      if (a) {
        snapshot();
        r(a, o.target);
        changed();
      }
    };
  n('eRadius', 'change', (r) => {
    let o = i();
    if (!o || o.type !== 'curve' || o.shape !== 'arc') return;
    let a = dist(o.a, o.b),
      l = Number(r.target.value);
    if (!Number.isFinite(l) || l < a / 2) {
      toast('Promień musi być co najmniej połową cięciwy.');
      panel();
      return;
    }
    snapshot();
    let c = Math.sqrt(Math.max(0, l * l - (a * a) / 4)),
      h = Math.abs(o.rise) > a / 2 ? l + c : (a * a) / 4 / (l + c);
    o.rise = Math.sign(o.rise || 1) * h;
    changed();
  });
  n('eLen', 'change', (r) => {
    let o = i();
    if (o) setLen(o, +r.target.value);
  });
  n(
    'eAng',
    'change',
    s((r, o) => {
      let a = dist(r.a, r.b),
        l = (+o.value * Math.PI) / 180;
      r.b = {
        x: r.a.x + Math.cos(l) * a,
        y: r.a.y + Math.sin(l) * a,
      };
    }),
  );
  n(
    'eProf',
    'change',
    s((r, o) => {
      r.profile = o.value || void 0;
    }),
  );
  n(
    'eW',
    'change',
    s((r, o) => {
      r.b = {
        ...r.b,
        x: r.a.x + Math.sign(r.b.x - r.a.x || 1) * +o.value,
      };
    }),
  );
  n(
    'eH',
    'change',
    s((r, o) => {
      r.b = {
        ...r.b,
        y: r.a.y + Math.sign(r.b.y - r.a.y || 1) * +o.value,
      };
    }),
  );
  n(
    'eT',
    'change',
    s((r, o) => {
      r.plate = +o.value || 0;
    }),
  );
  n(
    'eD',
    'change',
    s((r, o) => {
      r.r = (+o.value || 1) / 2;
    }),
  );
  n(
    'eHole',
    'change',
    s((r, o) => {
      r.hole = o.checked;
    }),
  );
  n(
    'eLab',
    'change',
    s((r, o) => {
      r.label = o.value.trim() || void 0;
    }),
  );
  n(
    'eTxt',
    'change',
    s((r, o) => {
      r.text = o.value;
    }),
  );
  n(
    'eTh',
    'change',
    s((r, o) => {
      r.h = +o.value || 40;
    }),
  );
  n(
    'ewKind',
    'change',
    s((r, o) => {
      r.kind = o.value;
    }),
  );
  n(
    'ewA',
    'change',
    s((r, o) => {
      r.a = +o.value || 4;
    }),
  );
  n(
    'ewAround',
    'change',
    s((r, o) => {
      r.around = o.checked;
    }),
  );
  n(
    'ewLen',
    'change',
    s((r, o) => {
      r.len = +o.value || 0;
    }),
  );
  n('mProf', 'change', (r) => {
    if (r.target.value) {
      snapshot();
      for (let o of st.sel) {
        let a = byEid(o);
        if (a?.type === 'line') a.profile = r.target.value;
      }
      changed();
    }
  });
  n('eDel', 'click', () => {
    snapshot();
    doc.entities = doc.entities.filter((r) => !st.sel.has(r.id));
    st.sel.clear();
    changed();
  });
  n('eDup', 'click', () => {
    snapshot();
    let r = 50,
      o = doc.entities
        .filter((a) => st.sel.has(a.id))
        .map((a) => ({
          ...shifted(JSON.parse(JSON.stringify(a)), r, -r),
          id: uid(),
        }));
    doc.entities.push(...o);
    st.sel = new Set(o.map((a) => a.id));
    changed();
    toast('Skopiowano – przesuń kopię narzędziem Przesuń (M)');
  });
}
var EDGE_NAMES = {
  left: 'lewą',
  right: 'prawą',
  bottom: 'dolną',
  top: 'górną',
};
function infillForm(n, t) {
  let e = n.kind === 'tralki',
    i = t === 'defaults' ? null : infillGeometry(n),
    s = (a, l, c = '') =>
      `<label>${l}<input data-f="${a}" data-num="1" type="number" value="${n[a] ?? ''}">${c ? `<small class="muted">${c}</small>` : ''}</label>`,
    r = (a, l, c) =>
      `<label>${l}<select data-f="${a}">${c.map(([h, u]) => `<option value="${h}" ${String(n[a]) === String(h) ? 'selected' : ''}>${u}</option>`).join('')}</select></label>`,
    o = `<div class="infill" data-role="${t}" data-kind="${n.kind}" data-id="${esc(n.id || '')}">${t === 'entity' ? '' : `<h4>${e ? 'Tralki w ramę' : 'Blacha w ramie'}${t === 'draft' ? ' · podgląd' : ' · ustawienia'}</h4>`}`;
  if (i?.missing)
    o += `<div class="sum err">${esc(i.error)}</div><div class="row2">${i.missing.map((a) => `<button type="button" class="btn ghost" data-pickedge="${a}">Wskaż ${EDGE_NAMES[a]}</button>`).join('')}</div>`;
  else if (i && !i.ok) o += `<div class="sum err">${esc(i.error)}</div>`;
  else if (i && e) {
    let a = i.bars.map((c) => c.length),
      l = i.bars.filter((c) => c.special.length).length;
    o += `<div class="sum ok">${esc(layoutText(i.layout))}</div><p class="muted">Światło ${fmt(i.F.W, 1)} × ${fmt(i.F.H, 1)} mm · tralka ${fmt(i.b, 1)} mm · długości ${fmt(Math.min(...a), 1)}–${fmt(Math.max(...a), 1)} mm${l ? ` · <b>${l} szt. z końcem do łuku</b>` : ''}</p>`;
  } else if (i) {
    let a = infillCollisions([...doc.entities.filter((l) => l.id !== n.id), n]).filter((l) => l.sheet === n.id);
    o += `<div class="sum ok">${fmt(i.W, 1)} × ${fmt(i.H, 1)} mm · ${fmt(i.gross / 1e6, 4)} m²</div><p class="muted">Masa teoretyczna: ${fmt(i.kgGross, 2)} kg brutto · <b>${fmt(i.kgNet, 2)} kg netto</b> · otwory ${i.holes.length} · wycięcia krawędziowe ${i.cutouts.length}${i.cutFail ? ` · <b>${i.cutFail} wycięć nie da się odjąć (kilka przecięć krawędzi)</b>` : ''} · w głąb ${fmt(i.z0, 1)}…${fmt(i.z1, 1)} mm (rama ${fmt(i.frameDepth, 1)} mm)</p>${a.map((l) => `<div class="sum err">${esc(l.msg)}</div>`).join('')}`;
  }
  e
    ? ((o += '<label>Profil tralki</label>' + profBtn(n.profile, 'inf').replace('data-pick="inf"', 'data-infprof="1"')),
      (o +=
        r('secRot', 'Obrót przekroju', [
          [0, '0°'],
          [90, '90°'],
        ]) +
        r('dir', 'Kierunek tralek', [
          ['pion', 'pionowo'],
          ['poziom', 'poziomo'],
        ])),
      (o += `<div class="seg3 col">${Object.entries(LAYOUT_MODES)
        .map(
          ([a, l]) =>
            `<label class="rad"><input type="radio" name="lm_${t}" data-f="mode" value="${a}" ${n.mode === a ? 'checked' : ''}> ${l}</label>`,
        )
        .join('')}</div>`),
      n.mode === 'count' && (o += s('n', 'Liczba sztuk n', 'stała – prześwity wyrównują się')),
      n.mode === 'maxgap' && (o += s('g', 'Maks. prześwit g [mm]', 'sztuki dodają się / ubywają automatycznie')),
      n.mode === 'exact' &&
        (o +=
          s('g', 'Prześwit g [mm]') +
          `<label class="chk"><input type="checkbox" data-f="auto" ${n.auto ? 'checked' : ''}> Auto – najwięcej sztuk</label>` +
          (n.auto ? '' : s('n', 'Liczba sztuk n')) +
          s('minSide', 'Min. odstęp boczny [mm]', 'boki są symetryczne')),
      (o +=
        s('clearBottom', 'Odstęp od dołu [mm]') +
        s('clearTop', 'Odstęp od góry [mm]') +
        r(
          'material',
          'Materiał',
          Object.entries(MATERIALS).map(([a, l]) => [a, l[0]]),
        )))
    : ((o +=
        s('thickness', 'Grubość [mm]') +
        r(
          'material',
          'Materiał',
          Object.entries(MATERIALS).map(([a, l]) => [a, `${l[0]} (${l[1]} kg/m³)`]),
        ) +
        s('clearance', 'Odstęp od krawędzi ramy [mm]')),
      (o +=
        r('position', 'Położenie w głąb', [
          ['przod', 'z przodu (przy przednim licu ramy)'],
          ['srodek', 'w środku'],
          ['tyl', 'z tyłu'],
        ]) + s('offset', 'Przesunięcie w głąb [mm]')),
      (o +=
        '<p class="muted">Otwory rysuj narzędziem Okrąg (O) wewnątrz blachy. Okrąg przecinający krawędź liczony jest jako wycięcie krawędziowe.</p>'));
  t === 'draft' &&
    (o += `<div class="actions"><button type="button" class="btn" id="fOk" ${i && i.ok ? '' : 'disabled'}>Wstaw (Enter)</button><button type="button" class="btn ghost" id="fCancel">Anuluj (Esc)</button></div>`);
  t === 'entity' &&
    (o += `<div class="row2">${e ? '<button type="button" class="btn ghost" id="fExplode">Rozbij na belki</button>' : ''}${['left', 'right', 'bottom', 'top'].map((a) => `<button type="button" class="btn ghost" data-pickedge="${a}" title="Zmień element ramy">${EDGE_NAMES[a]}…</button>`).join('')}</div>`);
  return o + '</div>';
}
function angleForm(n, t) {
  let e = `<div class="angp" data-role="${t}" data-id="${esc(n.id || '')}">` + (t === 'tool' ? '<h4>Kąt</h4>' : '');
  if (t === 'entity') {
    let i = angleInfo(n);
    e += `<label>Kąt [°]<input id="aVal" data-num="1" type="number" value="${Math.round(i.val * 10) / 10}"><small class="muted">wpisz, aby obrócić drugie ramię${i.joint ? ' razem z belką' : ''}</small></label>`;
    if (i.joint)
      e += `<div class="sum ok">Kąt połączenia ${fmtAngle(i.inner)} – ${esc(i.cuts.opis)}</div><label>Rodzaj połączenia<select id="aJoint"><option value="ucios" ${i.joint.kind === 'ucios' ? 'selected' : ''}>ucios (połowa kąta)</option><option value="czolowe" ${i.joint.kind === 'czolowe' ? 'selected' : ''}>czołowe (cięcie 90°)</option></select></label>`;
    else e += '<p class="muted">Kąt połączenia i cięcia pokazuje się, gdy w wierzchołku stykają się dwa odcinki.</p>';
  }
  e += `<label>Mierzony kąt<select data-a="mode"><option value="inner" ${(n.mode || 'inner') === 'inner' ? 'selected' : ''}>wewnętrzny 0–180°</option><option value="directed" ${n.mode === 'directed' ? 'selected' : ''}>skierowany 0–360° (od ramienia 1)</option></select></label>
   <label>Patrzę od<select data-a="from"><option value="front" ${(n.from || 'front') === 'front' ? 'selected' : ''}>przodu (wzdłuż normalnej płaszczyzny)</option><option value="back" ${n.from === 'back' ? 'selected' : ''}>tyłu (normalna odwrócona)</option></select></label>
   <label class="chk"><input type="checkbox" data-a="showArc" ${n.showArc ? 'checked' : ''}> pokazuj łuk pomocniczy także bez zaznaczenia</label></div>`;
  return e;
}
function bendSvg(n) {
  let t = dist(n.a, n.b),
    e = curvePoints(
      {
        a: {
          x: 0,
          y: 0,
        },
        b: {
          x: t,
          y: 0,
        },
        shape: n.shape,
        rise: n.rise,
        cycles: n.cycles,
      },
      96,
    ),
    i = e.map((c) => c.y),
    s = Math.min(0, ...i),
    r = Math.max(0, ...i),
    o = Math.min(196 / (t || 1), 54 / (r - s || 1)),
    a = (c) => 12 + c * o,
    l = (c) => 70 - (c - s) * o;
  return `<svg class="bend" viewBox="0 0 220 96"><line x1="${a(0)}" y1="${l(0)}" x2="${a(t)}" y2="${l(0)}" stroke="currentColor" opacity=".35" stroke-dasharray="4 3"/><polyline fill="none" stroke="currentColor" stroke-width="2" points="${e.map((c) => a(c.x).toFixed(1) + ',' + l(c.y).toFixed(1)).join(' ')}"/>
   <text x="110" y="90" text-anchor="middle">rozpiętość ${fmt(t, 1)} mm</text><text x="214" y="12" text-anchor="end">H ${fmt(n.rise, 1)} mm</text><text x="6" y="12">oś ${fmt(curveLength(n), 1)} mm</text></svg>`;
}
function rotateSections() {
  let n = [...st.sel].map(byEid).filter((t) => t?.type === 'line' && t.profile);
  if (!n.length) return toast('Zaznacz belki z profilem.');
  snapshot();
  n.forEach((t) => (t.secRot = t.secRot === 90 ? 0 : 90));
  changed();
  toast(`Obrócono przekrój ${n.length} belek o 90°.`);
}
function startOrnament(n) {
  let t = ORNAMENTS[n];
  Object.assign(st.ornament, {
    shape: n,
    width: t.width,
    height: t.height,
  });
  setTool('ornament');
}
function openSpanCalc() {
  showDialog(
    'Podział rozpiętości',
    '<div class="calc"><label>Rozpiętość [mm]<input id="spW" type="text" inputmode="decimal" value="1000"></label><label>Liczba elementów<input id="spN" type="text" inputmode="decimal" value="4"></label><label>Szerokość elementu [mm]<input id="spB" type="text" inputmode="decimal" value="20"></label></div><div id="spOut" class="sum ok"></div>',
  );
  let n = () => {
    let t = layoutBars({
      W: parseNum($('spW').value),
      b: parseNum($('spB').value),
      mode: 'count',
      n: parseNum($('spN').value),
    });
    $('spOut').className = 'sum ' + (t.ok ? 'ok' : 'err');
    $('spOut').textContent = t.ok ? `${t.n + 1} odstępów po ${fmt(t.gap, 1)} mm · osie co ${t.axis ? fmt(t.axis, 1) : '—'} mm` : t.error;
  };
  ['spW', 'spN', 'spB'].forEach((t) => $(t).addEventListener('input', n));
  n();
}
function bindExtra() {
  let n = $('props');
  n.querySelectorAll('input[type=number]').forEach((t) => {
    t.type = 'text';
    t.inputMode = 'decimal';
    t.dataset.num = '1';
    t.dataset.orig = t.value;
  });
  n.querySelectorAll('select,input[type=text]').forEach((t) => {
    t.dataset.orig || (t.dataset.orig = t.value);
  });
  n.querySelectorAll('.infill [data-f]').forEach((t) =>
    t.addEventListener('change', () => {
      let e = t.closest('.infill'),
        i = e.dataset.role,
        s = e.dataset.kind,
        r = i === 'draft' ? st.draft : i === 'defaults' ? (s === 'tralki' ? st.tralki : st.blacha) : byEid(e.dataset.id);
      if (!r) return;
      let o = t.dataset.f,
        a = t.type === 'checkbox' ? t.checked : t.dataset.num ? parseNum(t.value) : t.value;
      o === 'secRot' && (a = +a);
      if (t.dataset.num) {
        let l = ['n', 'g', 'thickness'].includes(o),
          c = ['minSide', 'clearTop', 'clearBottom', 'clearance'].includes(o);
        if ((l && !(a > 0)) || (c && !(a >= 0)) || !Number.isFinite(a) || (o === 'n' && a !== Math.round(a)))
          return fieldError(t, o === 'n' ? 'Podaj liczbę całkowitą ≥ 1.' : l ? 'Wartość musi być dodatnia.' : 'Wartość nie może być ujemna.');
      }
      if (i === 'entity') {
        snapshot();
        r[o] = a;
        changed();
      } else {
        r[o] = a;
        panel();
        draw();
      }
    }),
  );
  n.querySelector('[data-infprof]')?.addEventListener('click', () => {
    let t = n.querySelector('.infill'),
      e = t.dataset.role,
      i = e === 'draft' ? st.draft : e === 'defaults' ? st.tralki : byEid(t.dataset.id);
    pickProfile(i.profile, (s) => {
      if (s)
        if (e === 'entity') {
          snapshot();
          i.profile = s;
          changed();
        } else {
          i.profile = s;
          panel();
          draw();
        }
    });
  });
  n.querySelectorAll('[data-pickedge]').forEach(
    (t) =>
      (t.onclick = () => {
        let e = t.closest('.infill');
        st.pickFor = t.dataset.pickedge;
        st.pickTarget = e.dataset.role === 'draft' ? '_draft' : e.dataset.id;
        st.pickReturn = e.dataset.role === 'draft' ? (st.draft.kind === 'tralki' ? 'tralki' : 'sheet') : 'select';
        setTool('pick');
      }),
  );
  if ($('fOk')) $('fOk').onclick = confirmDraft;
  if ($('fCancel'))
    $('fCancel').onclick = () => {
      st.draft = null;
      panel();
      draw();
    };
  if ($('fExplode')) $('fExplode').onclick = () => explodeInfill(byEid(n.querySelector('.infill').dataset.id));
  n.querySelectorAll('.angp [data-a]').forEach((t) =>
    t.addEventListener('change', () => {
      let e = t.closest('.angp'),
        i = t.dataset.a,
        s = t.type === 'checkbox' ? t.checked : t.value;
      if (e.dataset.role === 'tool') {
        st.ang[i] = s;
        panel();
      } else {
        let r = byEid(e.dataset.id);
        if (!r) return;
        snapshot();
        r[i] = s;
        changed();
      }
    }),
  );
  $('aVal')?.addEventListener('change', (t) => {
    let e = byEid([...st.sel][0]),
      i = parseNum(t.target.value);
    if (!e || !Number.isFinite(i) || i < 0 || i > 360) return fieldError(t.target, 'Kąt 0–360°.');
    setAngleValue(e, i);
  });
  $('aJoint')?.addEventListener('change', (t) => {
    let e = byEid([...st.sel][0]),
      i = angleInfo(e);
    if (i.joint) {
      snapshot();
      for (let s of i.joint.lines) {
        let r = dist(s.a, e.v) < 0.5 ? 'jointA' : 'jointB';
        if (t.target.value === 'czolowe') s[r] = 'czolowe';
        else delete s[r];
      }
      changed();
    }
  });
  $('fillR')?.addEventListener('change', (t) => {
    let e = parseNum(t.target.value);
    if (!(e > 0)) return fieldError(t.target, 'Promień musi być dodatni.');
    st.fillR = e;
  });
  n.querySelectorAll('[data-preset]').forEach(
    (t) =>
      (t.onclick = () => {
        st.curve.preset = t.dataset.preset || null;
        panel();
        draw();
      }),
  );
  $('cR')?.addEventListener('change', (t) => {
    let e = parseNum(t.target.value);
    if (!(e > 0)) return fieldError(t.target, 'Promień musi być dodatni.');
    st.curve.R = e;
    draw();
  });
  $('cTan')?.addEventListener('change', (t) => {
    st.curve.tangent = t.target.checked;
  });
  $('eSecRot')?.addEventListener('change', (t) => {
    let e = byEid([...st.sel][0]);
    if (e) {
      snapshot();
      e.secRot = +t.target.value || 0;
      e.secRot || delete e.secRot;
      changed();
    }
  });
  for (let [t, e] of [
    ['eJA', 'jointA'],
    ['eJB', 'jointB'],
  ])
    $(t)?.addEventListener('change', (i) => {
      let s = byEid([...st.sel][0]);
      if (s) {
        snapshot();
        if (i.target.value) s[e] = i.target.value;
        else delete s[e];
        changed();
      }
    });
}
function fieldError(n, t) {
  n.value = n.dataset.orig ?? '';
  let e = n.parentElement.querySelector('.ferr');
  e || ((e = document.createElement('small')), (e.className = 'ferr'), n.after(e));
  e.textContent = t;
  n.classList.add('bad');
}
function setAngleValue(n, t) {
  let e = Math.atan2(n.p1.y - n.v.y, n.p1.x - n.v.x),
    i = Math.atan2(n.p2.y - n.v.y, n.p2.x - n.v.x),
    s = (((((i - e) * 180) / Math.PI) % 360) + 360) % 360,
    r;
  if ((n.mode || 'inner') === 'inner') r = s <= 180 ? t : 360 - t;
  else r = (n.from || 'front') === 'back' ? 360 - t : t;
  let o = e + (r * Math.PI) / 180,
    a = dist(n.v, n.p2),
    l = {
      ...n.p2,
    };
  snapshot();
  n.p2 = {
    x: n.v.x + Math.cos(o) * a,
    y: n.v.y + Math.sin(o) * a,
  };
  for (let c of linesAt(n.v)) {
    let h = dist(c.a, n.v) < 0.5 ? 'b' : 'a',
      u = Math.atan2(c[h].y - n.v.y, c[h].x - n.v.x);
    if (Math.abs(((u - i + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < 1e-6) {
      let d = dist(n.v, c[h]);
      c[h] = {
        x: n.v.x + Math.cos(o) * d,
        y: n.v.y + Math.sin(o) * d,
      };
    }
  }
  changed();
}
var rebuildTimer = null;
function changed() {
  panel();
  draw();
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => v3.rebuild(), 60);
  updateTitle();
  if (drawerOpen()) renderCutList();
}
function updateTitle() {
  $('title').textContent = (doc.name || 'Projekt') + (REV.dirty ? ' •' : '');
  $('title').title = REV.dirty ? 'Niezapisane zmiany (•)' : 'Bez niezapisanych zmian';
  let n = REV.info,
    t = $('saved');
  if (t) {
    t.textContent = REV.dirty
      ? DEMO
        ? 'Demo – zmiany tylko w tej karcie'
        : 'Plik: niezapisane zmiany'
      : n.how === 'plik'
        ? 'Plik: zapisano ' + hhmm(n.at)
        : n.how === 'pobrano'
          ? 'Plik: pobrano kopię ' + hhmm(n.at)
          : 'Plik: bez zmian';
    t.classList.toggle('warn', REV.dirty);
    $('prevBtn').hidden = !previousProject;
  }
}
var lastAutosave = null,
  autosavePaused = false;
function autosave() {
  if (DEMO || autosavePaused) return;
  lastAutosave = {
    ok: store.set('sp_autosave', serializeDoc(doc)),
    at: new Date(),
  };
  let n = $('autosaved');
  if (n) {
    n.textContent = lastAutosave.ok
      ? 'Auto-zapis lokalny ' + lastAutosave.at.toLocaleTimeString('pl-PL')
      : '⚠ Auto-zapis lokalny: brak miejsca w przeglądarce – zapisz projekt do pliku (Ctrl+S)';
    n.classList.toggle('err', !lastAutosave.ok);
  }
}
setInterval(autosave, 3e4);
addEventListener('beforeunload', (n) => {
  autosave();
  if (!DEMO && REV.dirty) {
    n.preventDefault();
    n.returnValue = '';
  }
});
function demoBlock() {
  return DEMO ? (toast('🔒 Wersja demo – zapis i eksport w pełnej wersji (konradszewcctvg.org)'), true) : false;
}
var saving = false;
async function saveFile() {
  if (demoBlock()) return;
  if (saving) return toast('Zapis w toku…');
  let n = REV.begin(),
    t = serializeDoc(doc),
    e = (doc.name || 'projekt').replace(/[\\/:*?"<>|]/g, '_') + '.cctvgw';
  if (window.showSaveFilePicker) {
    let i = null;
    try {
      i = await showSaveFilePicker({
        suggestedName: e,
        types: [
          {
            description: 'Projekt CCTVG Spawacz CAD',
            accept: {
              'application/json': ['.cctvgw'],
            },
          },
        ],
      });
    } catch (s) {
      if (s.name === 'AbortError') {
        toast('Anulowano zapis – zmiany nadal są niezapisane.');
        return;
      }
      i = null;
    }
    if (i) {
      saving = true;
      try {
        let s = await i.createWritable();
        await s.write(t);
        await s.close();
        REV.commit(n, 'plik');
        updateTitle();
        toast('Zapisano: ' + i.name + (REV.dirty ? ' – zmiany z czasu zapisu nie są w pliku (•)' : ''));
      } catch (s) {
        toast('Błąd zapisu pliku: ' + (s?.message || s) + ' – zmiany nadal są niezapisane.', 6e3);
      } finally {
        saving = false;
      }
      return;
    }
  }
  download(t, e, 'application/json');
  REV.commit(n, 'pobrano');
  updateTitle();
  toast(`Rozpoczęto pobieranie pliku „${e}” – przeglądarka zapisze go w folderze pobranych plików.`, 5e3);
}
function openFile() {
  $('fileIn').click();
}
$('fileIn').addEventListener('change', async (n) => {
  let t = n.target.files[0];
  n.target.value = '';
  if (!t) return;
  let e;
  try {
    e = JSON.parse(await t.text());
  } catch {
    return openError(t.name, 'Plik nie jest poprawnym JSON (uszkodzony lub inny format).');
  }
  let i = validateDoc(e, {
    blankDoc: blankDoc,
  });
  if (!i.ok) return openError(t.name, i.error);
  if (replaceDoc(i.doc)) toast('Otwarto ' + t.name + (i.warnings.length ? ' – ' + i.warnings[0] : ''), i.warnings.length ? 6e3 : 2600);
});
function openError(n, t) {
  toast(`Nie otwarto „${n}”. ${t} Bieżący rysunek i historia cofania są bez zmian.`, 8e3);
}
var previousProject = null;
function replaceDoc(n, { ask: t = true } = {}) {
  return t &&
    REV.dirty &&
    (doc.entities.length || doc.name !== 'Nowy projekt') &&
    !confirm(`Projekt „${doc.name}” ma niezapisane zmiany.

OK – zastąp go (wrócisz do niego przyciskiem „↶ Poprzedni projekt” na dolnym pasku).
Anuluj – zostań przy bieżącym projekcie.`)
    ? false
    : ((doc.entities.length || REV.dirty) &&
        ((previousProject = {
          doc: JSON.parse(JSON.stringify(doc)),
          undo: hist.undo.slice(),
          redo: hist.redo.slice(),
          dirty: REV.dirty,
        }),
        DEMO || store.set('sp_poprzedni', JSON.stringify(previousProject.doc))),
      loadDoc(n),
      true);
}
function backToPrevious() {
  if (!previousProject) return;
  let n = {
      doc: JSON.parse(JSON.stringify(doc)),
      undo: hist.undo.slice(),
      redo: hist.redo.slice(),
      dirty: REV.dirty,
    },
    t = previousProject;
  loadDoc(t.doc);
  hist.undo = t.undo;
  hist.redo = t.redo;
  if (t.dirty) REV.reset(false);
  previousProject = n;
  updateTitle();
  toast(`Przywrócono „${doc.name}” (z historią cofania). Przycisk zamienia projekty miejscami.`, 3500);
}
function loadDoc(n, t = true) {
  doc = Object.assign(blankDoc(), n);
  hist.undo = [];
  hist.redo = [];
  st.sel.clear();
  st.draft = null;
  REV.reset(t);
  loadUnderlay();
  v3.refit();
  changed();
  fit();
}
function download(n, t, e) {
  let i = URL.createObjectURL(
      n instanceof Blob
        ? n
        : new Blob([n], {
            type: e,
          }),
    ),
    s = document.createElement('a');
  s.href = i;
  s.download = t;
  s.click();
  setTimeout(() => URL.revokeObjectURL(i), 3e4);
}
function loadUnderlay() {
  underlayImg = null;
  if (doc.underlay?.src) {
    let n = new Image();
    n.onload = () => {
      underlayImg = n;
      draw();
    };
    n.src = doc.underlay.src;
  }
}
function render2DImage(n, t) {
  let e = {
    W: W,
    H: H,
    DPR: DPR,
    view: {
      ...st.view,
    },
    theme: st.theme,
    sel: st.sel,
    grid: st.grid,
    tool: st.tool,
    pts: st.pts,
    under: underlayImg,
  };
  underlayImg = null;
  let i = document.createElement('canvas');
  i.width = n;
  i.height = t;
  let s = cxRef.c;
  cxRef.c = i.getContext('2d');
  W = n;
  H = t;
  DPR = 1;
  st.theme = 'light';
  st.sel = new Set();
  st.grid = false;
  st.tool = 'select';
  st.pts = [];
  st.view.rot = 0;
  let r = bbox(doc.entities) || {
    x0: -500,
    y0: -500,
    x1: 500,
    y1: 500,
  };
  st.view.ox = (r.x0 + r.x1) / 2;
  st.view.oy = (r.y0 + r.y1) / 2;
  st.view.s = Math.min((W - 80) / Math.max(1, r.x1 - r.x0), (H - 80) / Math.max(1, r.y1 - r.y0));
  let o = st.view.s;
  draw();
  let a = i.toDataURL('image/png');
  cxRef.c = s;
  W = e.W;
  H = e.H;
  DPR = e.DPR;
  Object.assign(st.view, e.view);
  underlayImg = e.under;
  st.theme = e.theme;
  st.sel = e.sel;
  st.grid = e.grid;
  st.tool = e.tool;
  st.pts = e.pts;
  draw();
  return {
    url: a,
    scale: o,
  };
}
var cxRef = {
  get c() {
    return cx;
  },
  set c(n) {
    cx = n;
  },
};
function niceScale(n, t = 0.264) {
  let e = 1 / (n * t);
  return '1:' + ([1, 2, 2.5, 5, 10, 15, 20, 25, 50, 100].find((r) => r >= e) || Math.ceil(e));
}
var cutsText = (n) => (n.cuts.length ? n.cuts.map((t) => (t === 90 ? '⊥ 90°' : '∠ ' + fmt(t, t % 1 ? 1 : 0) + '°')).join(' / ') : '—');
function cutTable(n, { from: t = 0, to: e = n.length, total: i = true } = {}) {
  let s = n.slice(t, e),
    r = n.reduce((a, l) => a + l.length * l.qty, 0),
    o = n.reduce((a, l) => a + l.kg * l.qty, 0);
  return `<table class="tbl"><thead><tr><th>Poz.</th><th>Profil</th><th>Długość [mm]</th><th>Cięcia</th><th>Szt.</th><th>Σ dł. [mm]</th><th>kg/szt.</th><th>kg razem</th><th>Uwagi</th></tr></thead><tbody>${s.map((a) => `<tr><td>${a.pos}</td><td>${esc(a.profile.name)}</td><td><b>${fmt(a.length, 1)}</b>${a.axisLen ? '<br><small>długość osi (geometryczna)</small>' : ''}</td><td>${a.bend && !a.infill ? 'do uzgodnienia' : cutsText(a)}</td><td>${a.qty}</td><td>${fmt(a.length * a.qty, 1)}</td><td>${fmt(a.kg, 2)}</td><td>${fmt(a.kg * a.qty, 2)}</td><td>${esc(a.bend || '')}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">Brak belek z profilu – narysuj je narzędziem Belka (B).</td></tr>'}</tbody>${i && n.length ? `<tfoot><tr><td colspan="4"><b>Razem</b></td><td>${n.reduce((a, l) => a + l.qty, 0)}</td><td><b>${fmt(r, 1)}</b></td><td></td><td><b>${fmt(o, 2)}</b></td><td></td></tr></tfoot>` : ''}</table>`;
}
function sheetTable(n) {
  return n.length
    ? `<h4>Blachy</h4><table class="tbl"><thead><tr><th>Element</th><th>Grubość</th><th>Materiał</th><th>Szt.</th><th>Pole brutto [m²]</th><th>Otwory / wycięcia</th><th>kg brutto</th><th>kg netto</th></tr></thead><tbody>${n.map((t) => `<tr><td>${esc(t.name)}</td><td>${fmt(t.t, 1)} mm</td><td>${esc(t.material)}</td><td>${t.qty}</td><td>${fmt(t.gross / 1e6, 4)}</td><td>${t.holes} / ${t.cutouts}</td><td>${fmt(t.kgGross, 2)}</td><td><b>${fmt(t.kgNet, 2)}</b></td></tr>`).join('')}</tbody></table>`
    : '';
}
var drawerOpen = () => !$('drawer').hidden;
function openCutList() {
  let n = $('drawer');
  n.hidden = !n.hidden;
  n.hidden || (renderCutList(), st.tab !== 'lista' && setTab('lista'));
  setTimeout(() => {
    resize();
    v3.resize();
  }, 20);
}
function renderCutList() {
  let n = totals(doc),
    t = stockPlan(n.cl),
    e = weldSummary(doc),
    i = +doc.allowance || 0;
  $('drB').innerHTML = `<div class="drRev">Rewizja ${REV.rev} · ${esc(doc.name)}</div>${cutTable(n.cl)}${sheetTable(n.sheets)}
   <p class="muted">Długości w pełnej precyzji, zaokrąglone tylko do wyświetlenia (0,1 mm). Profile gięte i ornamenty: długość geometryczna osi – bez naddatku chwytowego, korekt gięcia i sprężynowania. Masy teoretyczne z katalogu (stal 7850 kg/m³); nie są masą wykonawczą.</p>
   <label class="allow">Naddatek na cięcie (osobno, nie wliczany do długości) [mm/szt.] <input id="allowIn" type="text" inputmode="decimal" value="${i}"></label>${
     i
       ? `<p class="muted">Do cięcia z naddatkiem: ${fmt(
           n.cl.reduce((s, r) => s + (r.length + i) * r.qty, 0),
           1,
         )} mm (geometrycznie ${fmt(
           n.cl.reduce((s, r) => s + r.length * r.qty, 0),
           1,
         )} mm).</p>`
       : ''
   }
   <h4>Zakup prętów (6 m, rzaz 3 mm)</h4><table class="tbl"><thead><tr><th>Profil</th><th>Prętów 6 m</th><th>Potrzeba [m]</th><th>Odpad [m]</th></tr></thead><tbody>${t.map((s) => `<tr><td>${esc(s.profile.name)}</td><td><b>${s.bars}</b></td><td>${fmt(s.total / 1e3, 2)}</td><td>${fmt(s.waste / 1e3, 2)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">—</td></tr>'}</tbody></table>
   <div class="stats"><div><b>${fmt(n.kg, 1)} kg</b><span>masa teoretyczna (netto)</span></div><div><b>${fmt(n.paint, 2)} m²</b><span>malowanie</span></div><div><b>${e.count} / ${fmt(e.lengthMm / 1e3, 2)} m</b><span>spoiny / długość</span></div><div><b>${fmt(e.wireKg, 2)} kg</b><span>drut ~ (szacunek)</span></div></div>
   <div class="row2"><button class="btn" id="dlCsv">⬇ CSV / Excel</button><button class="btn" id="dlSheet">🖨 Arkusz A3</button></div>`;
  $('allowIn').onchange = (s) => {
    let r = parseNum(s.target.value);
    if (!(r >= 0)) return ((s.target.value = i), toast('Naddatek nie może być ujemny.'));
    doc.allowance = r;
    touched();
  };
  $('dlCsv').onclick = () => {
    if (demoBlock()) return;
    let s = (a) => '"' + String(a).replace(/"/g, '""') + '"',
      r = (a) => (Math.round(a * 10) / 10).toFixed(1).replace('.', ','),
      o = [['Poz', 'Profil', 'Długość mm', 'Cięcie 1', 'Cięcie 2', 'Szt', 'Suma długości mm', 'kg/szt', 'kg razem', 'Uwagi / kształt']].concat(
        n.cl.map((a) => [
          a.pos,
          a.profile.name,
          r(a.length),
          a.cuts[0] ?? '',
          a.cuts[1] ?? '',
          a.qty,
          r(a.length * a.qty),
          a.kg.toFixed(2).replace('.', ','),
          (a.kg * a.qty).toFixed(2).replace('.', ','),
          a.bend || '',
        ]),
      );
    for (let a of n.sheets)
      o.push([
        '',
        a.name,
        '',
        '',
        '',
        a.qty,
        '',
        a.kgNet.toFixed(2).replace('.', ','),
        a.kgNet.toFixed(2).replace('.', ','),
        `${a.material} gr. ${a.t} mm, brutto ${a.kgGross.toFixed(2).replace('.', ',')} kg, otwory ${a.holes}, wycięcia ${a.cutouts}`,
      ]);
    download(
      '\uFEFF' +
        o.map((a) => a.map(s).join(';')).join(`\r
`),
      (doc.name || 'projekt') + '-lista-ciecia.csv',
      'text/csv',
    );
  };
  $('dlSheet').onclick = openSheet;
}
function openSheet() {
  if (DEMO) toast('🖨 W wersji demo arkusz jest tylko podglądem – druk i PDF w pełnej wersji');
  clearTimeout(rebuildTimer);
  v3.rebuild();
  let n = REV.rev,
    t = new Date().toLocaleString('pl-PL'),
    e = render2DImage(1700, 1e3),
    i = v3.snapshot(),
    s = totals(doc),
    r = weldSummary(doc),
    o = 14,
    a = 38,
    l = [[0, Math.min(o, s.cl.length)]];
  for (let m = o; m < s.cl.length; m += a) l.push([m, Math.min(s.cl.length, m + a)]);
  let c = l.length + (s.sheets.length && s.cl.length > o, 0),
    h = `Rewizja ${n} · ${t}`,
    u = open('', '_blank');
  if (!u) return toast('Zezwól na wyskakujące okna');
  let d = (m) =>
      `<table class="tb"><tr><td colspan="2" class="big">${esc(doc.name || 'Projekt')}</td></tr><tr><td>Klient</td><td>${esc(doc.client || '—')}</td></tr><tr><td>Rysował</td><td>${esc(doc.author || '—')}</td></tr><tr><td>Data / rewizja</td><td>${h}</td></tr><tr><td>Masa teoretyczna</td><td><b>${fmt(s.kg, 1)} kg</b></td></tr><tr><td>Materiał</td><td>Stal S235JR (o ile nie podano inaczej)</td></tr><tr><td>Skala rysunku</td><td>${niceScale(e.scale)} (orientacyjnie)</td></tr><tr><td>Arkusz</td><td>${m} / ${l.length}</td></tr><tr><td colspan="2" style="font-size:10px">Wymiary w mm · ${APP} ${VERSION} · CCTVG Konrad Szewc</td></tr></table>`,
    f = l
      .slice(1)
      .map(
        ([m, x], y) =>
          `<div class="page"><div class="cont"><h3>Lista cięcia – ciąg dalszy (poz. ${m + 1}–${x}) · ${h}</h3>${cutTable(s.cl, {
            from: m,
            to: x,
            total: x === s.cl.length,
          }).replace('class="tbl"', '')}${x === s.cl.length ? sheetTable(s.sheets) : ''}</div>${d(y + 2)}</div>`,
      )
      .join('');
  u.document.write(
    `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${esc(doc.name)} – arkusz</title><style>@page{size:A3 landscape;margin:8mm}body{font:12px Segoe UI,Arial;margin:0;color:#111}.sheet{border:2px solid #111;padding:8px;display:grid;grid-template-columns:3fr 1.25fr;gap:8px;min-height:calc(100vh - 20px);box-sizing:border-box}.draw{border:1px solid #111;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;position:relative;min-height:70vh}.draw img{max-width:100%;max-height:80vh}.cap{position:absolute;left:6px;bottom:4px;font-size:10px;color:#444}${DEMO ? '.draw:after{content:"DEMO";position:absolute;font:800 160px Arial;color:rgba(0,0,0,.07);transform:rotate(-20deg)}' : ''}.side{display:flex;flex-direction:column;gap:8px}.iso{border:1px solid #111;height:30%;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative}.iso img{max-width:100%;max-height:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #111;padding:3px 5px;text-align:left;font-size:11px}th{background:#eee}small{font-size:9px;color:#555}.tb td{font-size:12px}.tb .big{font-size:18px;font-weight:800}.btn{position:fixed;top:10px;right:10px;padding:10px 16px;font-weight:700}.page{page-break-before:always;break-before:page;border:2px solid #111;padding:8px;display:grid;grid-template-columns:3fr 1.25fr;gap:8px;min-height:calc(100vh - 20px);box-sizing:border-box;margin-top:12px}.page h3{margin:0 0 6px;font-size:14px}.page{align-items:start}.page>.tb{align-self:end}@media print{.btn{display:none}.page{margin-top:0}}</style></head><body><button class="btn" onclick="print()">Drukuj / zapisz PDF</button><div class="sheet" data-rev="${n}"><div class="draw"><img src="${e.url}"><span class="cap">Rysunek 2D · ${h}</span></div><div class="side"><div class="iso"><img src="${i}"><span class="cap">Model 3D · ${h}</span></div><div style="overflow:auto;flex:1"><div class="zrev" style="font-size:10px">Zestawienie · ${h}</div>${cutTable(
      s.cl,
      {
        from: 0,
        to: l[0][1],
        total: l.length === 1,
      },
    ).replace(
      'class="tbl"',
      '',
    )}${l.length === 1 ? sheetTable(s.sheets) : `<p><b>Ciąg dalszy listy na kolejnych arkuszach (${l.length - 1}).</b></p>`}<p>Spoiny: ${r.count} szt., ${fmt(r.lengthMm / 1e3, 2)} m · drut ~${fmt(r.wireKg, 2)} kg · malowanie ${fmt(s.paint, 2)} m²</p></div>${d(1)}</div></div>${f}</body></html>`,
  );
  u.document.close();
}
function corruptDialog(n) {
  showDialog(
    'Auto-zapis lokalny jest uszkodzony',
    `<p><b>${esc(n.error)}</b></p><p>Uszkodzonej kopii nie zastąpiono przykładem. ${autosavePaused ? 'Nie udało się jej odłożyć (brak miejsca), dlatego auto-zapis jest wstrzymany do czasu Twojej decyzji.' : 'Odłożono ją w przeglądarce pod kluczem <code>sp_autosave_uszkodzony</code> – auto-zapis jej nie nadpisze.'}</p><p>Możesz pobrać kopię jako plik (np. do ręcznej naprawy) i dopiero potem zdecydować, od czego zacząć.</p>
   <div class="row2"><button class="btn" id="rcDl">⬇ Pobierz uszkodzoną kopię</button><button class="btn ghost" id="rcEx">Otwórz wzornik (przykład)</button><button class="btn ghost" id="rcNew">Zostań przy pustym projekcie</button></div>`,
  );
  $('rcDl').onclick = () => download(n.raw, 'auto-zapis-uszkodzony.json', 'application/json');
  $('rcEx').onclick = () => {
    autosavePaused = false;
    closeDialog();
    loadDoc(sampleArtCatalog());
  };
  $('rcNew').onclick = () => {
    autosavePaused = false;
    closeDialog();
  };
}
function openExamples() {
  showDialog(
    'Przykłady',
    `<div class="exl">${[
      ['gateP', 'Brama z łukiem parabolicznym', 'tralki automatyczne pod parabolą (1.2.1)'],
      ['balu', 'Balustrada: blacha z otworami + tralki', 'wypełnienia ramy, kolizje, masa netto (1.2.1)'],
      ['gate', 'Brama dwuskrzydłowa', 'przykład z wersji 1.2'],
      ['ctrl', 'Projekt kontrolny', 'odcinki, łuk, fala, ornament – do porównania zestawienia'],
      ['catalog', 'Wzornik kowalstwa', '15 wzorów'],
    ]
      .map(([t, e, i]) => `<button class="btn ghost" data-ex="${t}"><b>${e}</b><br><small>${i}</small></button>`)
      .join('')}</div><p class="muted">Bieżący projekt z niezapisanymi zmianami można przywrócić przyciskiem „↶ Poprzedni projekt”.</p>`,
  );
  $('dlgB')
    .querySelectorAll('[data-ex]')
    .forEach(
      (t) =>
        (t.onclick = () => {
          let e = t.dataset.ex;
          closeDialog();
          if (
            replaceDoc(
              {
                gateP: sampleGateParabola,
                balu: sampleBalustrade,
                gate: sampleGate,
                ctrl: sampleControl,
                catalog: sampleArtCatalog,
              }[e](),
            )
          )
            setTool('select');
        }),
    );
}
function sampleGateParabola() {
  let n = [],
    t = 'zamkniety-40x40x3',
    e = (r) => 'g' + r;
  n.push(
    {
      id: e('L'),
      type: 'line',
      a: {
        x: 0,
        y: 0,
      },
      b: {
        x: 0,
        y: 1e3,
      },
      profile: t,
    },
    {
      id: e('R'),
      type: 'line',
      a: {
        x: 2040,
        y: 0,
      },
      b: {
        x: 2040,
        y: 1e3,
      },
      profile: t,
    },
  );
  n.push(
    {
      id: e('B'),
      type: 'line',
      a: {
        x: 0,
        y: 0,
      },
      b: {
        x: 2040,
        y: 0,
      },
      profile: t,
    },
    {
      id: e('T'),
      type: 'curve',
      shape: 'parabola',
      a: {
        x: 0,
        y: 1e3,
      },
      b: {
        x: 2040,
        y: 1e3,
      },
      rise: 300,
      cycles: 1,
      profile: t,
    },
  );
  n.push({
    id: e('I'),
    type: 'infill',
    ...BALUSTER_DEFAULTS,
    kind: 'tralki',
    members: {
      left: e('L'),
      right: e('R'),
      bottom: e('B'),
      top: e('T'),
    },
  });
  n.push(
    {
      id: e('D1'),
      type: 'dim',
      a: {
        x: -20,
        y: 0,
      },
      b: {
        x: 2060,
        y: 0,
      },
      off: -160,
    },
    {
      id: e('D2'),
      type: 'dim',
      a: {
        x: 2040,
        y: 0,
      },
      b: {
        x: 2040,
        y: 1e3,
      },
      off: -180,
    },
  );
  n.push({
    id: e('A1'),
    type: 'angdim',
    v: {
      x: 0,
      y: 0,
    },
    p1: {
      x: 300,
      y: 0,
    },
    p2: {
      x: 0,
      y: 300,
    },
    mode: 'inner',
    from: 'front',
  });
  n.push({
    id: e('S'),
    type: 'weld',
    p: {
      x: 0,
      y: 0,
    },
    q: {
      x: -200,
      y: -260,
    },
    kind: 'pachwinowa',
    a: 3,
    around: true,
  });
  n.push({
    id: e('X'),
    type: 'text',
    p: {
      x: 0,
      y: 1520,
    },
    text: 'Skrzydło bramy 2080 mm – łuk paraboliczny H 300, tralki 20×20 (maks. prześwit 110)',
    h: 50,
  });
  return {
    ...blankDoc(),
    name: 'Brama z łukiem parabolicznym',
    client: 'Przykład 1.2.1',
    author: 'CCTVG',
    entities: n,
  };
}
function sampleBalustrade() {
  let n = [],
    t = 'zamkniety-40x40x3',
    e = (i) => 'b' + i;
  for (let [i, s] of [
    ['P0', 0],
    ['P1', 1040],
    ['P2', 2080],
  ])
    n.push({
      id: e(i),
      type: 'line',
      a: {
        x: s,
        y: -20,
      },
      b: {
        x: s,
        y: 960,
      },
      profile: t,
    });
  n.push(
    {
      id: e('B'),
      type: 'line',
      a: {
        x: 0,
        y: 0,
      },
      b: {
        x: 2080,
        y: 0,
      },
      profile: t,
    },
    {
      id: e('T'),
      type: 'line',
      a: {
        x: 0,
        y: 940,
      },
      b: {
        x: 2080,
        y: 940,
      },
      profile: t,
    },
  );
  n.push({
    id: e('S'),
    type: 'infill',
    ...SHEET_DEFAULTS,
    kind: 'blacha',
    thickness: 2,
    clearance: 5,
    position: 'przod',
    members: {
      left: e('P0'),
      right: e('P1'),
      bottom: e('B'),
      top: e('T'),
    },
  });
  for (let i = 0; i < 3; i++)
    for (let s = 0; s < 5; s++)
      n.push({
        id: e(`h${i}${s}`),
        type: 'circle',
        c: {
          x: 180 + s * 170,
          y: 250 + i * 220,
        },
        r: 30,
        hole: true,
      });
  n.push({
    id: e('I'),
    type: 'infill',
    ...BALUSTER_DEFAULTS,
    kind: 'tralki',
    members: {
      left: e('P1'),
      right: e('P2'),
      bottom: e('B'),
      top: e('T'),
    },
  });
  n.push(
    {
      id: e('D1'),
      type: 'dim',
      a: {
        x: 20,
        y: 470,
      },
      b: {
        x: 1020,
        y: 470,
      },
      off: 520,
      label: 'światło 1000',
    },
    {
      id: e('D2'),
      type: 'dim',
      a: {
        x: -20,
        y: -20,
      },
      b: {
        x: 2100,
        y: -20,
      },
      off: -150,
    },
  );
  n.push({
    id: e('X'),
    type: 'text',
    p: {
      x: 0,
      y: 1200,
    },
    text: 'Balustrada: pole 1 – blacha 2 mm z otworami Ø60, pole 2 – tralki 20×20',
    h: 50,
  });
  return {
    ...blankDoc(),
    name: 'Balustrada z blachą i otworami',
    client: 'Przykład 1.2.1',
    author: 'CCTVG',
    entities: n,
  };
}
function sampleControl() {
  let n = 'zamkniety-40x40x3',
    t = [];
  [0, 200, 400].forEach((e, i) =>
    t.push({
      id: 'k' + i,
      type: 'line',
      a: {
        x: 0,
        y: e,
      },
      b: {
        x: 1200,
        y: e,
      },
      profile: n,
    }),
  );
  t.push({
    id: 'k3',
    type: 'line',
    a: {
      x: 0,
      y: 600,
    },
    b: {
      x: 800,
      y: 600,
    },
    profile: n,
  });
  t.push({
    id: 'k4',
    type: 'curve',
    shape: 'arc',
    a: {
      x: 1500,
      y: 0,
    },
    b: {
      x: 2500,
      y: 0,
    },
    rise: 500,
    cycles: 1,
    profile: 'zamkniety-20x20x2',
  });
  t.push({
    id: 'k5',
    type: 'curve',
    shape: 'wave',
    a: {
      x: 1500,
      y: 900,
    },
    b: {
      x: 2500,
      y: 900,
    },
    rise: 60,
    cycles: 2,
    profile: 'pret-_12',
  });
  t.push({
    id: 'k6',
    ...makeOrnament(
      {
        x: 3e3,
        y: 300,
      },
      {
        shape: 'voluteC',
        width: 230,
        height: 420,
        profile: 'pret-_12',
      },
    ),
  });
  t.push({
    id: 'k7',
    type: 'text',
    p: {
      x: 0,
      y: 1300,
    },
    text: 'Projekt kontrolny: 3×1200 + 1×800, półokrąg R500, fala, woluta C',
    h: 50,
  });
  return {
    ...blankDoc(),
    name: 'Projekt kontrolny 1.2.1',
    client: 'Kontrola zestawienia',
    author: 'CCTVG',
    entities: t,
  };
}
var ACT = {},
  TABS = {
    szkic: [
      'Szkic',
      [
        ['t', 'select', 'Zaznacz'],
        ['t', 'line', 'Linia'],
        ['t', 'beam', 'Belka'],
        ['t', 'rect', 'Prostokąt'],
        ['t', 'circle', 'Okrąg / otwór'],
        ['t', 'text', 'Tekst'],
        ['t', 'move', 'Przesuń'],
        ['a', 'mirror', 'Odbij lustrzanie'],
        ['t', 'fillet', 'Zaokrąglenie R'],
        ['a', 'sketch', 'Ze zdjęcia'],
      ],
    ],
    rama: [
      'Rama',
      [
        ['t', 'beam', 'Belka z profilu'],
        ['a', 'secrot', 'Obróć przekrój 90°'],
        ['t', 'angle', 'Kąt / połączenie'],
        ['t', 'fillet', 'Zaokrąglenie R'],
        ['snap'],
      ],
    ],
    tralki: ['Tralki', [['t', 'tralki', 'Wstaw tralki w ramę'], ['t', 'select', 'Edytuj zaznaczone'], ['snap']]],
    kowal: [
      'Kowalstwo',
      [
        ['t', 'arc3', 'Łuk 3-punktowy'],
        ['a', 'arcR', 'Łuk z promienia'],
        ['a', 'semi', 'Półokrąg'],
        ['a', 'parab', 'Parabola'],
        ['a', 'wave', 'Fala'],
        ['a', 'volC', 'Woluta C'],
        ['a', 'volS', 'Woluta S'],
        ['a', 'art', 'Ornamenty…'],
        ['a', 'artExamples', 'Wzornik'],
        ['a', 'mirror', 'Odbij'],
        ['a', 'mylib', 'Zapisz do biblioteki'],
      ],
    ],
    blacha: ['Blacha', [['t', 'sheet', 'Wypełnij ramę blachą'], ['t', 'plate', 'Blacha prostokątna'], ['t', 'circle', 'Otwór (okrąg)'], ['snap']]],
    wym: [
      'Wymiary',
      [
        ['t', 'dim', 'Wymiar'],
        ['t', 'angle', 'Kąt'],
        ['a', 'span', 'Podział rozpiętości'],
      ],
    ],
    lista: [
      'Lista cięcia',
      [
        ['a', 'cut', 'Pokaż / ukryj listę'],
        ['a', 'sheet', 'Arkusz A3'],
        ['a', 'dxf', 'DXF'],
      ],
    ],
  };
function snapSelect(n) {
  return `<label class="snapsel">Przyciąganie <select id="${n}">${SNAP_MODES.map(([t, e]) => `<option value="${t}" ${st.snapMode === t ? 'selected' : ''}>${e}</option>`).join('')}</select></label>`;
}
function setTab(n) {
  st.tab = n;
  renderRibbon();
  if (n === 'lista' && !drawerOpen()) openCutList();
}
function renderRibbon() {
  let n = $('ribbon');
  if (n) {
    n.innerHTML = `<div class="tabs" role="tablist">${Object.entries(TABS)
      .map(([t, [e]]) => `<button type="button" role="tab" class="tab ${st.tab === t ? 'on' : ''}" data-tab="${t}">${e}</button>`)
      .join(
        '',
      )}</div><div class="ctx">${TABS[st.tab][1].map(([t, e, i]) => (t === 'snap' ? snapSelect('snapRib') : `<button type="button" class="rb ${t === 't' && st.tool === e ? 'on' : ''}" data-${t === 't' ? 'rt' : 'ra'}="${e}">${i}</button>`)).join('')}</div>`;
    n.querySelectorAll('[data-tab]').forEach((t) => (t.onclick = () => setTab(t.dataset.tab)));
    n.querySelectorAll('[data-rt]').forEach(
      (t) =>
        (t.onclick = () => {
          if (t.dataset.rt === 'ornament') openOrnaments();
          else setTool(t.dataset.rt);
          renderRibbon();
        }),
    );
    n.querySelectorAll('[data-ra]').forEach((t) => (t.onclick = () => ACT[t.dataset.ra]?.()));
    $('snapRib')?.addEventListener('change', (t) => setSnapMode(t.target.value));
  }
}
function setSnapMode(n) {
  st.snapMode = n;
  store.set('sp_snapmode', n);
  st.snapIdx = 0;
  renderSnapBar();
  renderRibbon();
  refreshSnap();
  draw();
  toast('Przyciąganie: ' + SNAP_MODES.find((t) => t[0] === n)[1], 1200);
}
function renderSnapBar() {
  let n = $('snapSel'),
    t = $('planeSel');
  if (n) {
    n.innerHTML = SNAP_MODES.map(([e, i]) => `<option value="${e}" ${st.snapMode === e ? 'selected' : ''}>${i}</option>`).join('');
    t.innerHTML = [
      ['przod', 'Płaszczyzna: przód'],
      ['srodek', 'Płaszczyzna: środek'],
      ['tyl', 'Płaszczyzna: tył'],
    ]
      .map(([e, i]) => `<option value="${e}" ${st.plane === e ? 'selected' : ''}>${i}</option>`)
      .join('');
  }
}
function toggleLib() {
  document.body.classList.toggle('libon');
  renderLib();
  setTimeout(() => {
    resize();
    v3.resize();
  }, 30);
}
function curveIcon(n, t = 12, e = 2) {
  return `<svg viewBox="0 0 68 38"><path d="M4 19H64" stroke="currentColor" opacity=".22" stroke-dasharray="3 3"/><polyline fill="none" stroke="currentColor" stroke-width="2.2" points="${curvePoints(
    {
      a: {
        x: 4,
        y: 19,
      },
      b: {
        x: 64,
        y: 19,
      },
      rise: t,
      shape: n,
      cycles: e,
    },
    48,
  )
    .map((s) => s.x.toFixed(1) + ',' + (38 - s.y).toFixed(1))
    .join(' ')}"/></svg>`;
}
function renderLib() {
  let n = $('lib');
  if (!n || !document.body.classList.contains('libon')) return;
  let t = (o, a, l) => `<button type="button" class="libI" ${o} title="${esc(l)}">${a}<span>${esc(l)}</span></button>`,
    e = favs().map(byId).filter(Boolean).slice(0, 12),
    i = recents().map(byId).filter(Boolean).slice(0, 8),
    s = myLib(),
    r = (o, a, l = true) => `<details ${l ? 'open' : ''}><summary>${o}</summary><div class="libG">${a}</div></details>`;
  n.innerHTML = `<div class="libH">Biblioteka<button type="button" class="tb" data-libx title="Zwiń bibliotekę">«</button></div>
   ${r('Ulubione profile', e.map((o) => t(`data-lp="${o.id}"`, secSvg(o, 30), o.name)).join('') || '<p class="muted">Kliknij ★ przy profilu w oknie wyboru profilu.</p>')}
   ${r('Ostatnie profile', i.map((o) => t(`data-lp="${o.id}"`, secSvg(o, 30), o.name)).join('') || '<p class="muted">—</p>', false)}
   ${r(
     'Gięte',
     [
       ['semi', 'Półokrąg', curveIcon('arc', 30)],
       ['R', 'Łuk z R', curveIcon('arc', 10)],
       ['arc3', 'Łuk 3-pkt', curveIcon('arc', 16)],
       ['parabola', 'Parabola', curveIcon('parabola', 16)],
       ['wave', 'Fala', curveIcon('wave', 10)],
       ['s', 'Element S', curveIcon('s', 10)],
       ['scallop', 'Girlanda', curveIcon('scallop', 12)],
     ]
       .map(([o, a, l]) => t(`data-lc="${o}"`, l, a))
       .join(''),
   )}
   ${r(
     'Kowalstwo',
     Object.values(ORNAMENTS)
       .map((o) => t(`data-lo="${o.key}"`, ornamentSvg(o.key), o.name))
       .join(''),
   )}
   ${r('Wypełnienia ramy', t('data-lt="tralki"', '<svg viewBox="0 0 68 38"><rect x="4" y="3" width="60" height="32" fill="none" stroke="currentColor" stroke-width="2"/>' + [14, 24, 34, 44, 54].map((o) => `<rect x="${o - 2}" y="5" width="4" height="28" fill="currentColor"/>`).join('') + '</svg>', 'Tralki w ramę') + t('data-lt="sheet"', '<svg viewBox="0 0 68 38"><rect x="4" y="3" width="60" height="32" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="7" width="52" height="24" fill="currentColor" opacity=".25"/><circle cx="22" cy="19" r="4" fill="none" stroke="currentColor"/><circle cx="46" cy="19" r="4" fill="none" stroke="currentColor"/></svg>', 'Blacha w ramie'))}
   ${r('Moja biblioteka', s.map((o, a) => `<div class="mine">${t(`data-lm="${a}"`, o.kind === 'curve' ? curveIcon(o.shape, Math.max(-16, Math.min(16, (o.rise / Math.max(1, o.span)) * 60)), o.cycles) : ornamentSvg(o.shape, o), o.name)}<button type="button" class="del" data-lmdel="${a}" title="Usuń z biblioteki">×</button></div>`).join('') || '<p class="muted">Zaznacz łuk lub ornament i wybierz „Zapisz do biblioteki” (zakładka Kowalstwo).</p>')}`;
}
function bindLayout() {
  $('lib')?.addEventListener('click', (t) => {
    let e = t.target.closest('button');
    if (!e) return;
    let i = e.dataset;
    if ('libx' in i) return toggleLib();
    if (i.lp) {
      st.profile = i.lp;
      store.set('sp_profile', i.lp);
      setTool('beam');
    } else if (i.lc) {
      if (i.lc === 'semi') ACT.semi();
      else if (i.lc === 'R') ACT.arcR();
      else if (i.lc === 'arc3') setTool('arc3');
      else {
        Object.assign(st.curve, {
          shape: i.lc,
          preset: null,
        });
        setTool('curve');
      }
    } else if (i.lo) startOrnament(i.lo);
    else if (i.lt) setTool(i.lt);
    else if (i.lm) useFromLib(myLib()[+i.lm]);
    else if (i.lmdel) {
      let s = myLib();
      s.splice(+i.lmdel, 1);
      store.set(MYLIB_KEY, JSON.stringify(s));
      renderLib();
    }
    renderRibbon();
  });
  $('snapSel').onchange = (t) => setSnapMode(t.target.value);
  $('planeSel').onchange = (t) => {
    st.plane = t.target.value;
    refreshSnap();
    draw();
  };
  $('prevBtn').onclick = backToPrevious;
  $('drX').onclick = openCutList;
  let n = $('props');
  n.addEventListener(
    'change',
    (t) => {
      let e = t.target;
      if (!e.dataset?.num) return;
      let i = parseNum(e.value);
      if (!Number.isFinite(i)) {
        t.stopImmediatePropagation();
        fieldError(e, 'To nie jest liczba – użyj cyfr, przecinka lub kropki.');
        return;
      }
      e.value = String(i);
      e.classList.remove('bad');
      e.parentElement.querySelector('.ferr')?.remove();
    },
    true,
  );
  n.addEventListener(
    'keydown',
    (t) => {
      let e = t.target;
      if (e.matches?.('input,select'))
        if (t.key === 'Escape') {
          t.preventDefault();
          t.stopPropagation();
          if (e.dataset.orig !== void 0) e.value = e.dataset.orig;
          e.classList.remove('bad');
          e.blur();
        } else if (t.key === 'Enter' && e.matches('input')) {
          t.preventDefault();
          e.blur();
        }
    },
    true,
  );
  if (innerWidth >= 1400) document.body.classList.add('libon');
}
function exportDXF() {
  demoBlock() ||
    (download(toDXF(doc), (doc.name || 'projekt') + '.dxf', 'application/dxf'),
    toast(
      'Zapisano DXF – warstwy: PROFILE, OSIE, PROFILE_GIETE, OSIE_GIETE, KOWALSTWO, OSIE_KOWALSTWO, BLACHY, BLACHY_WYPELNIENIE, OTWORY, TRALKI, OSIE_TRALEK, KATY, WYMIARY, SPOINY',
    ));
}
function exportPNG() {
  if (demoBlock()) return;
  let n = render2DImage(2400, 1600);
  download(dataURLtoBlob(n.url), (doc.name || 'projekt') + '.png');
}
function export3D() {
  demoBlock() || download(dataURLtoBlob(v3.snapshot()), (doc.name || 'projekt') + '-3d.png');
}
function dataURLtoBlob(n) {
  let [t, e] = n.split(','),
    i = atob(e),
    s = new Uint8Array(i.length);
  for (let r = 0; r < i.length; r++) s[r] = i.charCodeAt(r);
  return new Blob([s], {
    type: t.match(/:(.*?);/)[1],
  });
}
function openSketch() {
  showDialog(
    'Rysunek ze zdjęcia szkicu (beta)',
    `<p>Wczytaj zdjęcie odręcznego szkicu (długopis na kartce). Program znajdzie linie, wyprostuje kąty 0°/45°/90° i połączy naroża. Potem podajesz jeden prawdziwy wymiar, a cały rysunek przeskaluje się do milimetrów.</p>
  <label>Zdjęcie szkicu (JPG, PNG)<input type="file" id="skFile" accept="image/*"></label>
  <label class="chk"><input type="checkbox" id="skBeam" checked> zamień linie na belki z wybranego profilu (${esc(byId(st.profile)?.name || '')})</label>
  <label class="chk"><input type="checkbox" id="skUnder" checked> zostaw zdjęcie jako półprzezroczysty podkład do sprawdzenia</label>
  <p id="skMsg" class="muted"></p><canvas id="skPrev" style="max-width:100%;display:none;border:1px solid var(--line);border-radius:8px"></canvas>
  <div class="row2"><button class="btn" id="skGo" disabled>Rozpoznaj rysunek</button><button class="btn ghost" id="skOnly" disabled>Tylko podkład do odrysowania</button></div>`,
  );
  let n = null;
  $('skFile').onchange = (e) => {
    let i = e.target.files[0];
    if (!i) return;
    let s = new FileReader();
    s.onload = () => {
      n = new Image();
      n.onload = () => {
        $('skGo').disabled = false;
        $('skOnly').disabled = false;
        let r = $('skPrev');
        r.style.display = 'block';
        let o = Math.min(1, 520 / n.naturalWidth);
        r.width = n.naturalWidth * o;
        r.height = n.naturalHeight * o;
        r.getContext('2d').drawImage(n, 0, 0, r.width, r.height);
        $('skMsg').textContent = `${n.naturalWidth} × ${n.naturalHeight} px`;
      };
      n.src = s.result;
    };
    s.readAsDataURL(i);
  };
  let t = (e, i) => {
    let r = 1e3 / e;
    return {
      k: r,
      x: -1e3 / 2,
      y: (-i * r) / 2,
    };
  };
  $('skOnly').onclick = () => {
    let e = t(n.naturalWidth, n.naturalHeight);
    setUnderlay(n, e);
    closeDialog();
    fit([
      {
        type: 'rect',
        a: {
          x: e.x,
          y: e.y,
        },
        b: {
          x: e.x + 1e3,
          y: e.y + n.naturalHeight * e.k,
        },
      },
    ]);
    startScaleUnder();
  };
  $('skGo').onclick = async () => {
    $('skMsg').textContent = 'Rozpoznawanie… (kilka sekund)';
    $('skGo').disabled = true;
    await new Promise((a) => setTimeout(a, 30));
    let e = await recognizeSketch(n),
      i = $('skPrev'),
      s = i.getContext('2d'),
      r = i.width / e.width;
    s.drawImage(n, 0, 0, i.width, i.height);
    s.strokeStyle = '#f97316';
    s.lineWidth = 3;
    s.beginPath();
    for (let a of e.segs) {
      s.moveTo(a.a.x * r, a.a.y * r);
      s.lineTo(a.b.x * r, a.b.y * r);
    }
    s.stroke();
    if (!e.segs.length) {
      $('skMsg').textContent = 'Nie znaleziono linii – spróbuj zdjęcia z lepszym światłem albo użyj „Tylko podkład”.';
      $('skGo').disabled = false;
      return;
    }
    let o = Math.max(...e.segs.map((a) => dist(a.a, a.b)));
    $('skMsg').innerHTML =
      `Znaleziono <b>${e.segs.length}</b> linii. Podaj prawdziwą długość <b>najdłuższej linii</b> (zaznaczona na pomarańczowo):<br><input id="skLen" type="number" value="1000" style="width:140px"> mm <button class="btn" id="skOk">Wstaw do rysunku</button>`;
    $('skOk').onclick = () => {
      insertSketch(n, e, +$('skLen').value || 1e3, $('skBeam').checked, $('skUnder').checked);
      closeDialog();
    };
  };
}
function insertSketch(n, t, e, i, s) {
  let r = Math.max(...t.segs.map((u) => dist(u.a, u.b))),
    o = e / r,
    a = (-t.width * o) / 2,
    l = (t.height * o) / 2,
    c = (u) => ({
      x: Math.round(a + u.x * o),
      y: Math.round(l - u.y * o),
    });
  snapshot();
  let h = [];
  for (let u of t.segs) {
    let d = {
      id: uid(),
      type: 'line',
      a: c(u.a),
      b: c(u.b),
      fromSketch: true,
    };
    if (i) d.profile = st.profile;
    doc.entities.push(d);
    h.push(d.id);
  }
  s
    ? setUnderlay(n, {
        k: (o * t.width) / n.naturalWidth,
        x: a,
        y: l - t.height * o,
      })
    : (doc.underlay = null);
  st.sel = new Set(h);
  changed();
  fit();
  v3.refit();
  v3.rebuild();
  toast(`Wstawiono ${h.length} linii ze szkicu. Sprawdź je na tle zdjęcia i popraw długości w panelu po prawej.`, 5e3);
  return h;
}
function setUnderlay(n, t) {
  let e = document.createElement('canvas'),
    i = Math.min(1, 1600 / n.naturalWidth);
  e.width = n.naturalWidth * i;
  e.height = n.naturalHeight * i;
  e.getContext('2d').drawImage(n, 0, 0, e.width, e.height);
  doc.underlay = {
    src: e.toDataURL('image/jpeg', 0.82),
    x: t.x,
    y: t.y,
    w: n.naturalWidth * t.k,
    h: n.naturalHeight * t.k,
    opacity: 0.45,
  };
  loadUnderlay();
  touched();
}
function startScaleUnder() {
  st.tool = 'scaleUnder';
  st.pts = [];
  hint('Skalowanie: kliknij dwa końce odcinka o znanej długości na zdjęciu.');
  toast('Kliknij dwa punkty o znanej odległości na zdjęciu', 4e3);
}
function showDialog(n, t) {
  $('dlgT').textContent = n;
  $('dlgB').innerHTML = t;
  $('dlg').showModal();
}
function closeDialog() {
  $('dlg').close();
}
$('dlgX').onclick = closeDialog;
function setMode(n) {
  st.mode = n;
  document.body.dataset.mode = n;
  document.querySelectorAll('[data-mode]').forEach((t) => t.classList.toggle('on', t.dataset.mode === n));
  setTimeout(() => {
    resize();
    v3.resize();
    v3.rebuild();
  }, 20);
}
function setTheme(n) {
  st.theme = n;
  localStorage.setItem('sp_theme', n);
  document.documentElement.dataset.theme = n;
  v3.rebuild();
  draw();
}
function toggle(n) {
  st[n] = !st[n];
  $('t_' + n)?.classList.toggle('on', st[n]);
  toast(
    {
      grid: 'Siatka',
      snap: 'Przyciąganie',
      ortho: 'Tryb orto',
    }[n] + (st[n] ? ': włączone' : ': wyłączone'),
    1200,
  );
  draw();
}
function sampleGate() {
  let n = [],
    t = (o, a, l) =>
      n.push({
        id: uid(),
        type: 'line',
        a: o,
        b: a,
        profile: l,
      });
  t(
    {
      x: -100,
      y: -400,
    },
    {
      x: -100,
      y: 1600,
    },
    'zamkniety-80x80x4',
  );
  t(
    {
      x: 2 * 1500 + 100,
      y: -400,
    },
    {
      x: 2 * 1500 + 100,
      y: 1600,
    },
    'zamkniety-80x80x4',
  );
  for (let o of [0, 1520]) {
    t(
      {
        x: o,
        y: 0,
      },
      {
        x: o + 1480,
        y: 0,
      },
      'zamkniety-60x40x3',
    );
    t(
      {
        x: o + 1480,
        y: 0,
      },
      {
        x: o + 1480,
        y: 1400,
      },
      'zamkniety-60x40x3',
    );
    t(
      {
        x: o + 1480,
        y: 1400,
      },
      {
        x: o,
        y: 1400,
      },
      'zamkniety-60x40x3',
    );
    t(
      {
        x: o,
        y: 1400,
      },
      {
        x: o,
        y: 0,
      },
      'zamkniety-60x40x3',
    );
    for (let l = o + 120; l < o + 1480 - 60; l += 120)
      t(
        {
          x: l,
          y: 30,
        },
        {
          x: l,
          y: 1370,
        },
        'zamkniety-20x20x2',
      );
    n.push({
      id: uid(),
      type: 'weld',
      p: {
        x: o,
        y: 1400,
      },
      q: {
        x: o + 180,
        y: 1620,
      },
      kind: 'pachwinowa',
      a: 3,
      around: true,
    });
  }
  n.push({
    id: uid(),
    type: 'rect',
    a: {
      x: 1440,
      y: 600,
    },
    b: {
      x: 1600,
      y: 800,
    },
    plate: 5,
  });
  n.push({
    id: uid(),
    type: 'circle',
    c: {
      x: 1520,
      y: 700,
    },
    r: 9,
    hole: true,
  });
  n.push({
    id: uid(),
    type: 'dim',
    a: {
      x: -100,
      y: -400,
    },
    b: {
      x: 3100,
      y: -400,
    },
    off: -180,
  });
  n.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 0,
      y: 0,
    },
    b: {
      x: 0,
      y: 1400,
    },
    off: 260,
  });
  n.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 0,
      y: 1400,
    },
    b: {
      x: 1480,
      y: 1400,
    },
    off: 160,
  });
  n.push({
    id: uid(),
    type: 'text',
    p: {
      x: 0,
      y: 1850,
    },
    text: 'Brama dwuskrzydłowa 3000 × 1400 – profile zamknięte',
    h: 60,
  });
  return {
    ...blankDoc(),
    name: 'Brama dwuskrzydłowa',
    client: 'Klient przykładowy',
    author: 'CCTVG',
    entities: n,
  };
}
function sampleCurves() {
  let n = [],
    t = 'zamkniety-20x20x2';
  for (let [e, i] of Object.keys(CURVE_KINDS).entries()) {
    let s = (e % 2) * 1550,
      r = 1400 - Math.floor(e / 2) * 800,
      o = i === 's' ? 120 : i === 'wave' ? 125 : 180;
    n.push({
      id: uid(),
      type: 'curve',
      a: {
        x: s,
        y: r,
      },
      b: {
        x: s + 1150,
        y: r,
      },
      shape: i,
      rise: o,
      cycles: 2,
      profile: t,
    });
    n.push({
      id: uid(),
      type: 'text',
      p: {
        x: s,
        y: r + 315,
      },
      h: 46,
      text: CURVE_KINDS[i],
    });
    n.push({
      id: uid(),
      type: 'dim',
      a: {
        x: s,
        y: r,
      },
      b: {
        x: s + 1150,
        y: r,
      },
      off: -230,
    });
  }
  return {
    ...blankDoc(),
    name: 'Biblioteka profili giętych',
    author: 'CCTVG',
    entities: n,
  };
}
function sampleArtCatalog() {
  let n = [];
  Object.values(ORNAMENTS).forEach((t, e) => {
    let i = (e % 5) * 700,
      s = 1600 - Math.floor(e / 5) * 880,
      r = Math.min(430 / t.width, 530 / t.height);
    n.push({
      id: uid(),
      ...makeOrnament(
        {
          x: i,
          y: s,
        },
        {
          shape: t.key,
          width: t.width * r,
          height: t.height * r,
          profile: 'pret-_12',
        },
      ),
    });
    n.push({
      id: uid(),
      type: 'text',
      p: {
        x: i - 245,
        y: s - 345,
      },
      h: 46,
      text: t.name,
    });
  });
  return {
    ...blankDoc(),
    name: 'Wzornik kowalstwa · 15 wzorów',
    author: 'CCTVG',
    entities: n,
  };
}
function sampleArtFence(n) {
  let t = [],
    s = (a, l, c = 'zamkniety-40x40x3') =>
      t.push({
        id: uid(),
        type: 'line',
        a,
        b: l,
        profile: c,
      }),
    r = (a, l, c, h, u, d = 'pret-_12') =>
      t.push({
        id: uid(),
        ...makeOrnament(
          {
            x: l,
            y: c,
          },
          {
            shape: a,
            width: h,
            height: u,
            profile: d,
          },
        ),
      }),
    o =
      {
        classic: 'Przęsło klasyczne',
        rose: 'Przęsło z rozetami',
        geo: 'Przęsło geometryczne',
      }[n] || 'Przęsło ozdobne';
  s(
    {
      x: 0,
      y: -140,
    },
    {
      x: 0,
      y: 1300,
    },
    'zamkniety-80x80x4',
  );
  s(
    {
      x: 2400,
      y: -140,
    },
    {
      x: 2400,
      y: 1300,
    },
    'zamkniety-80x80x4',
  );
  for (let a of [100, 390, 1100])
    s(
      {
        x: 40,
        y: a,
      },
      {
        x: 2360,
        y: a,
      },
    );
  for (let a = 0; a < 6; a++) {
    let l = 230 + a * 388;
    s(
      {
        x: l - 178,
        y: 120,
      },
      {
        x: l - 178,
        y: 1080,
      },
      'zamkniety-20x20x2',
    );
    if (n === 'classic') {
      r('classical', l, 745, 335, 665);
      r('ring', l, 245, 210, 250);
    } else if (n === 'rose') {
      r('rose6', l, 750, 300, 300);
      s(
        {
          x: l,
          y: 410,
        },
        {
          x: l,
          y: 595,
        },
        'pret-_12',
      );
      s(
        {
          x: l,
          y: 905,
        },
        {
          x: l,
          y: 1080,
        },
        'pret-_12',
      );
      r('heart', l, 245, 220, 250);
    } else {
      r('diamond', l, 745, 330, 665);
      r('ring', l, 745, 155, 155);
      r('diamond', l, 245, 210, 250);
    }
  }
  s(
    {
      x: 2348,
      y: 120,
    },
    {
      x: 2348,
      y: 1080,
    },
    'zamkniety-20x20x2',
  );
  t.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 0,
      y: 100,
    },
    b: {
      x: 2400,
      y: 100,
    },
    off: -330,
  });
  t.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 2400,
      y: 100,
    },
    b: {
      x: 2400,
      y: 1100,
    },
    off: -240,
  });
  t.push({
    id: uid(),
    type: 'text',
    p: {
      x: 0,
      y: 1430,
    },
    h: 55,
    text: o + ' · koncepcja',
  });
  return {
    ...blankDoc(),
    name: o + ' 2400 mm',
    author: 'CCTVG',
    entities: t,
  };
}
function openArtExamples() {
  showDialog(
    'Wzornik i przykładowe przęsła',
    `<div class="art-grid examples">${[
      ['catalog', 'rose8', 'Wzornik 15 ornamentów'],
      ['classic', 'classical', 'Przęsło klasyczne'],
      ['rose', 'rose6', 'Przęsło z rozetami'],
      ['geo', 'diamond', 'Przęsło geometryczne'],
    ]
      .map(
        ([n, t, e]) =>
          `<button class="art-card" data-art-example="${n}">${ornamentSvg(t)}<strong>${e}</strong><small>${n === 'catalog' ? 'Edytowalne ornamenty' : 'Koncepcja 2400 mm'}</small></button>`,
      )
      .join(
        '',
      )}</div><p class="muted">Otwiera osobny przykładowy projekt. Zapisz bieżący projekt wcześniej. Wzory przęseł są koncepcjami, nie zweryfikowanymi projektami konstrukcyjnymi.</p>`,
  );
  $('dlgB')
    .querySelectorAll('[data-art-example]')
    .forEach(
      (n) =>
        (n.onclick = () => {
          closeDialog();
          if (replaceDoc(n.dataset.artExample === 'catalog' ? sampleArtCatalog() : sampleArtFence(n.dataset.artExample))) setTool('select');
        }),
    );
}
var LIC_API = 'https://kssagkxicloqifejauvf.supabase.co/functions/v1/validate-license',
  PRODUCT = 'cctvg-spawacz',
  GRACE = 72 * 36e5;
function devId() {
  let n = localStorage.getItem('sp_dev');
  n ||
    ((n = Array.from(crypto.getRandomValues(new Uint8Array(20)), (t) => t.toString(16).padStart(2, '0')).join('')),
    localStorage.setItem('sp_dev', n));
  return n;
}
async function checkKey(n) {
  let t = await fetch(LIC_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        license_key: n.trim().toUpperCase(),
        product_code: PRODUCT,
        device_id: devId(),
        device_name: 'Spawacz CAD · ' + (navigator.platform || 'PC'),
      }),
    }),
    e = {};
  try {
    e = await t.json();
  } catch {}
  if (t.status >= 500) throw Error('server');
  return e;
}
async function licGate(n) {
  if (DEMO) return true;
  let t = null;
  try {
    t = JSON.parse(localStorage.getItem('sp_lic') || 'null');
  } catch {}
  if (t?.key)
    try {
      let e = await checkKey(t.key);
      return e.valid
        ? (localStorage.setItem(
            'sp_lic',
            JSON.stringify({
              key: t.key,
              exp: e.expires_at || null,
              ok: Date.now(),
            }),
          ),
          licBadge(),
          true)
        : (localStorage.removeItem('sp_lic'), showLic(e.message || 'Licencja wygasła lub została wyłączona.'), false);
    } catch {
      return Date.now() - (t.ok || 0) < GRACE ? (licBadge(), true) : (showLic('Brak połączenia z serwerem licencji od ponad 72 godzin.'), false);
    }
  n || showLic('');
  return false;
}
function licBadge() {
  let n = null;
  try {
    n = JSON.parse(localStorage.getItem('sp_lic') || 'null');
  } catch {}
  $('lic').textContent = n ? 'Licencja ' + (n.exp ? 'do ' + new Date(n.exp).toLocaleDateString('pl-PL') : 'bezterminowa') : '';
}
function showLic(n) {
  $('licMsg').textContent = n;
  $('licView').hidden = false;
}
$('licForm')?.addEventListener('submit', async (n) => {
  n.preventDefault();
  let t = $('licKey').value.trim().toUpperCase();
  $('licMsg').textContent = 'Sprawdzanie…';
  try {
    let e = await checkKey(t);
    if (!e.valid) {
      $('licMsg').textContent = e.message || 'Klucz nieprawidłowy.';
      return;
    }
    localStorage.setItem(
      'sp_lic',
      JSON.stringify({
        key: t,
        exp: e.expires_at || null,
        ok: Date.now(),
      }),
    );
    $('licView').hidden = true;
    licBadge();
    toast('Licencja aktywna – miłej pracy!');
  } catch {
    $('licMsg').textContent = 'Brak połączenia z serwerem licencji.';
  }
});
function bindUI() {
  document
    .querySelectorAll('[data-tool]')
    .forEach((n) => (n.onclick = () => (n.dataset.tool === 'ornament' ? openOrnaments() : setTool(n.dataset.tool))));
  document.querySelectorAll('[data-mode]').forEach((n) => (n.onclick = () => setMode(n.dataset.mode)));
  document.querySelectorAll('[data-view]').forEach(
    (n) =>
      (n.onclick = () => {
        if (st.mode === '2d') setMode('split');
        v3.view(n.dataset.view);
      }),
  );
  ACT = {
    new: () => {
      let n = prompt('Nazwa nowego projektu:', 'Nowy projekt');
      if (n !== null)
        replaceDoc({
          ...blankDoc(),
          name: n.trim() || 'Nowy projekt',
        });
    },
    open: openFile,
    save: saveFile,
    undo: undo,
    redo: redo,
    cut: openCutList,
    sheet: openSheet,
    dxf: exportDXF,
    png: exportPNG,
    png3d: export3D,
    sketch: openSketch,
    theme: () => setTheme(st.theme === 'dark' ? 'light' : 'dark'),
    fit: () => (st.mode === '3d' ? v3.fit() : fit()),
    rotL: () => rotateView(Math.PI / 2),
    rotR: () => rotateView(-Math.PI / 2),
    rot0: () => {
      st.view.rot = 0;
      draw();
    },
    grid: () => toggle('grid'),
    snap: () => toggle('snap'),
    ortho: () => toggle('ortho'),
    help: () => showDialog('Skróty i polecenia', HELP),
    art: openOrnaments,
    artExamples: openArtExamples,
    sample: openExamples,
    curves: () => {
      if (replaceDoc(sampleCurves())) setTool('select');
    },
    prev: backToPrevious,
    lib: toggleLib,
    mirror: mirrorSel,
    mylib: saveToLib,
    tralki: () => setTool('tralki'),
    sheetfill: () => setTool('sheet'),
    angle: () => setTool('angle'),
    fillet: () => setTool('fillet'),
    arc3: () => setTool('arc3'),
    semi: () => {
      st.curve.preset = 'semi';
      setTool('curve');
    },
    arcR: () => {
      st.curve.preset = 'R';
      setTool('curve');
    },
    parab: () => {
      Object.assign(st.curve, {
        shape: 'parabola',
        preset: null,
      });
      setTool('curve');
    },
    wave: () => {
      Object.assign(st.curve, {
        shape: 'wave',
        preset: null,
      });
      setTool('curve');
    },
    volC: () => startOrnament('voluteC'),
    volS: () => startOrnament('voluteS'),
    secrot: rotateSections,
    span: openSpanCalc,
    spin: () => {
      let n = !document.body.classList.toggle('nospin');
      v3.setAutoRotate(n);
    },
    info: () => {
      let n = prompt('Nazwa projektu:', doc.name);
      if (n !== null) {
        doc.name = n;
        doc.client = prompt('Klient:', doc.client || '') ?? doc.client;
        doc.author = prompt('Rysował:', doc.author || '') ?? doc.author;
        touched();
      }
    },
    underOp: () => {
      if (!doc.underlay) return toast('Brak podkładu – wczytaj zdjęcie szkicu');
      doc.underlay.opacity = doc.underlay.opacity > 0.3 ? 0.15 : doc.underlay.opacity > 0.1 ? 0 : 0.45;
      REV.edit();
      updateTitle();
      draw();
    },
    underDel: () => {
      if (doc.underlay && confirm('Usunąć zdjęcie-podkład?')) {
        doc.underlay = null;
        underlayImg = null;
        touched();
      }
    },
  };
  document.querySelectorAll('[data-act]').forEach((n) => (n.onclick = () => ACT[n.dataset.act]?.()));
  bindLayout();
  document.body.classList.add('nospin');
}
var HELP = `<table class="tbl"><tbody>
<tr><td><b>V</b> zaznacz · <b>L</b> linia · <b>B</b> belka · <b>U</b> profile gięte · <b>I</b> kowalstwo · <b>P</b> prostokąt · <b>K</b> blacha · <b>O</b> okrąg · <b>W</b> wymiar · <b>T</b> tekst · <b>S</b> spoina · <b>M</b> przesuń</td></tr>
<tr><td>Rysując wpisz: <b>1200</b> Enter = długość w kierunku kursora · <b>500&lt;45</b> = 500 mm pod kątem 45° · <b>@300;200</b> = przesunięcie X;Y · <b>0;0</b> = punkt absolutny · prostokąt: <b>600;400</b></td></tr>
<tr><td>Kółko = powiększ do kursora · środkowy przycisk / spacja / prawy przycisk = przesuń · <b>F</b> = dopasuj</td></tr>
<tr><td>Obrót rysunku: <b>Ctrl + kółko</b> (co 1°, z Shift co 15°) · <b>R</b> = obrót o 90° · <b>Shift+R</b> w drugą stronę</td></tr>
<tr><td>3D: lewy przycisk = obracanie, prawy/środkowy = przesuwanie, kółko = zoom · widoki: przód, góra, bok, izometria</td></tr>
<tr><td><b>Shift</b> podczas rysowania = kąty co 45° · <b>F8</b> orto 90° · <b>F3</b> przyciąganie · <b>G</b> siatka · <b>1/2/3</b> = 2D / 3D / 2D+3D</td></tr>
<tr><td><b>Ctrl+Z / Ctrl+Y</b> cofnij / ponów · <b>Ctrl+S</b> zapisz · <b>Ctrl+O</b> otwórz · <b>Ctrl+P</b> arkusz · <b>Delete</b> usuń · <b>Esc</b> przerwij</td></tr></tbody></table>`;
async function start() {
  document.documentElement.dataset.theme = st.theme;
  bindUI();
  resize();
  let n = DEMO
    ? {
        state: 'none',
      }
    : readAutosave(store.get('sp_autosave'), {
        blankDoc: blankDoc,
      });
  if (n.state === 'valid') {
    loadDoc(n.doc, false);
    toast(
      n.empty
        ? `Przywrócono pusty projekt „${n.doc.name}” z auto-zapisu lokalnego (przeglądarka).`
        : 'Przywrócono ostatnią pracę z auto-zapisu lokalnego (przeglądarka) – to nie jest zapis do pliku.',
      4500,
    );
  } else if (n.state === 'corrupt') {
    autosavePaused = !store.set('sp_autosave_uszkodzony', n.raw);
    loadDoc({
      ...blankDoc(),
      name: 'Nowy projekt',
    });
    corruptDialog(n);
  } else loadDoc(sampleArtCatalog());
  renderRibbon();
  renderLib();
  renderSnapBar();
  setTool('select');
  setMode('split');
  setTimeout(() => {
    fit();
    v3.refit();
    v3.rebuild();
  }, 80);
  $('t_grid').classList.add('on');
  $('t_snap').classList.add('on');
  DEMO || (await licGate(), setInterval(() => licGate(true), 30 * 6e4));
  window.SP = {
    REV: REV,
    validateDoc: validateDoc,
    readAutosave: readAutosave,
    replaceDoc: replaceDoc,
    backToPrevious: backToPrevious,
    confirmDraft: confirmDraft,
    makeDraft: makeDraft,
    balusterGeometry: balusterGeometry,
    sheetGeometry: sheetGeometry,
    armAngle: armAngle,
    saveFile: saveFile,
    autosave: autosave,
    demoBlock: demoBlock,
    sampleGateParabola: sampleGateParabola,
    sampleBalustrade: sampleBalustrade,
    sampleControl: sampleControl,
    openExamples: openExamples,
    renderCutList: renderCutList,
    setTab: setTab,
    refreshSnap: refreshSnap,
    hitTest: hitTest,
    w2s: w2s,
    recognizeSketch: recognizeSketch,
    insertSketch: insertSketch,
    cutList: cutList,
    get doc() {
      return doc;
    },
    st: st,
    setTool: setTool,
    commitPoint: commitPoint,
    setMode: setMode,
    v3: v3,
    fit: fit,
    loadDoc: loadDoc,
    sampleGate: sampleGate,
    sampleCurves: sampleCurves,
    sampleArtCatalog: sampleArtCatalog,
    sampleArtFence: sampleArtFence,
    changed: changed,
    openCutList: openCutList,
    openSketch: openSketch,
    openSheet: openSheet,
    rotateView: rotateView,
    draw: draw,
    selChanged: selChanged,
    setTheme: setTheme,
    toast: toast,
    closeDialog: closeDialog,
    snapshot: snapshot,
    uid: uid,
  };
}
start();
