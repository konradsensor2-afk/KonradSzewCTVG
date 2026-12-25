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
import { blankDoc, createRevision, serializeDoc, validateDoc, readAutosave } from './document.js';
import { icon } from './icons.js';
import { esc, fmt, mm, parseNum, uid } from './util.js';
import { cutTable, sheetTable, stockView, quoteTable, toCSV } from './report.js';
import { quote, QUOTE_DEFAULTS, QUOTE_FIELDS } from './quote.js';
import { BUILDERS, build, builderDefaults } from './builder.js';
import { duplicate, gridArray, mirror, rectToFrame, rotate, scale, splitLine, translate } from './edit.js';
import { sampleGateParabola, sampleBalustrade, sampleControl, sampleGate, sampleCurves, sampleArtCatalog, sampleArtFence } from './examples.js';
import { createView3D } from './view3d.js';
import { stockPlan, STOCK_DEFAULTS } from './stock.js';
import { toDXF } from './dxf.js';
import { extensionAt, memberEndsCached, memberOutline, crossings, JOINTS } from './cuts.js';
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
import { ago, listRecent, putRecent, removeRecent } from './recent.js';
import { search } from './search.js';

var DEMO = __DEMO__,
  APP = 'CCTVG Spawacz CAD',
  VERSION = __VERSION__,
  $ = (n) => document.getElementById(n);
function toast(text, ms = 2600) {
  const box = $('toasts');
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  while (box.children.length > 2) box.firstChild.remove();
  box.append(t);
  setTimeout(() => t.remove(), ms);
}
var hhmm = (n) =>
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
// Krok historii: elementy + podkład (obiekt podkładu nigdy nie jest zmieniany w miejscu, więc wystarczy odwołanie).
const takeState = () => ({ entities: JSON.stringify(doc.entities), underlay: doc.underlay });
function applyState(state) {
  doc.entities = JSON.parse(state.entities);
  if (doc.underlay !== state.underlay) {
    doc.underlay = state.underlay;
    loadUnderlay();
  }
  const ids = new Set(doc.entities.map((e) => e.id));
  st.sel = new Set([...st.sel].filter((id) => ids.has(id)));
  st.pts = [];
  REV.edit();
  changed();
  v3.select([...st.sel]);
}
function snapshot() {
  hist.undo.push(takeState());
  // najwyżej 300 kroków i ok. 60 mln znaków – bez tego duży projekt zajmowałby coraz więcej pamięci
  let size = hist.undo.reduce((n, s) => n + s.entities.length, 0);
  while (hist.undo.length > 300 || (size > 6e7 && hist.undo.length > 20)) size -= hist.undo.shift().entities.length;
  hist.redo = [];
  REV.edit();
}
function touched() {
  REV.edit();
  changed();
}
function undo() {
  if (!hist.undo.length) return toast('Nie ma już czego cofnąć.', 1200);
  hist.redo.push(takeState());
  applyState(hist.undo.pop());
}
function redo() {
  if (!hist.redo.length) return toast('Nie ma czego ponowić.', 1200);
  hist.undo.push(takeState());
  applyState(hist.redo.pop());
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
new ResizeObserver(() => resize()).observe(cv.parentElement);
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
const COLORS = {
  dark: { bg: '#15181d', ink: '#e9ecf0', quiet: '#838d99', grid: '#1c2026', grid2: '#272d35', fill: '#2a313a', sel: '#ff8330', selFill: 'rgba(255,131,48,.2)', snap: '#2ee06a', dim: '#b9c1cb', weld: '#fbbf24', err: '#ff6b6b', infill: '#6fb2ff', plate: '#223246' },
  light: { bg: '#ffffff', ink: '#171a1f', quiet: '#6b7480', grid: '#f1f3f5', grid2: '#e1e5ea', fill: '#e9edf1', sel: '#d9530c', selFill: 'rgba(217,83,12,.14)', snap: '#138a43', dim: '#3f4854', weld: '#8a3b00', err: '#c22626', infill: '#1d6fd1', plate: '#e8f0f9' },
};
var COL = () => COLORS[st.theme === 'dark' ? 'dark' : 'light'],
  underlayImg = null;
// policzone raz na klatkę, a nie dla każdej belki – przy dużych projektach to różnica między płynnym a szarpanym rysunkiem
let frame = { ends: new Map(), own: new Set() };
function draw(preview = false) {
  if (preview !== true) renderGuide();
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
  frame = { ends: memberEndsCached(doc.entities), own: new Set(doc.entities) };
  for (let t of doc.entities) drawEnt(t, st.sel.has(t.id) ? n.sel : null, n);
  drawPreview(n);
  if (st.marks) drawMarks(n);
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
  if (DEMO && preview !== true) {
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
let markCache = { rev: -1, marks: [] };
/** Numery pozycji z listy cięcia – łączą rysunek z kartką przy pile. */
function positionMarks() {
  if (markCache.rev === REV.rev && markCache.doc === doc) return markCache.marks;
  const marks = [];
  for (const row of cutList(doc))
    for (const id of new Set(row.ids)) {
      const e = byEid(id);
      if (!e) continue;
      if (e.type === 'line') marks.push({ p: mid(e.a, e.b), n: row.pos });
      else if (e.type === 'curve') marks.push({ p: curvePoint(e, 0.5), n: row.pos });
      else if (e.type === 'ornament') marks.push({ p: mid(e.a, e.b), n: row.pos });
      else if (e.type === 'infill') {
        const bar = balusterGeometry(doc.entities, e).bars?.find((b) => Math.abs(b.length - row.length) < 0.06);
        if (bar) marks.push({ p: mid(bar.a, bar.b), n: row.pos });
      }
    }
  markCache = { rev: REV.rev, doc, marks };
  return marks;
}
function drawMarks(col) {
  cx.save();
  cx.font = '700 11px Segoe UI, Arial';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  for (const m of positionMarks()) {
    const p = w2s(m.p);
    const w = Math.max(18, cx.measureText(m.n).width + 9);
    cx.beginPath();
    cx.roundRect(p.x - w / 2, p.y - 9, w, 18, 9);
    cx.fillStyle = col.ink;
    cx.fill();
    cx.fillStyle = col.bg;
    cx.fillText(m.n, p.x, p.y + 0.5);
  }
  cx.restore();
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
      const info = frame.ends.get(n.id);
      const saved = info && frame.own.has(n);
      const r = drawWidth(n) / 2,
        o = dist(n.a, n.b) || 1;
      cx.beginPath();
      memberOutline(n, saved ? info : null)
        .map(w2s)
        .forEach((h, u) => (u ? cx.lineTo(h.x, h.y) : cx.moveTo(h.x, h.y)));
      cx.closePath();
      cx.fillStyle = t ? e.selFill : e.fill;
      cx.fill();
      cx.strokeStyle = i;
      cx.lineWidth = t ? 2 : 1.4;
      cx.stroke();
      if (s.kind === 'zamkniety' || s.kind === 'rura') {
        let h = s.t || 2,
          u = r - h;
        if (u * st.view.s > 2) {
          const dir = { x: (n.b.x - n.a.x) / o, y: (n.b.y - n.a.y) / o };
          cx.beginPath();
          cx.setLineDash([4, 3]);
          for (const side of [u, -u]) {
            const ea = saved ? extensionAt(info.a.planes, side) : 0;
            const eb = saved ? extensionAt(info.b.planes, side) : 0;
            seg2(
              { x: n.a.x - dir.y * side - dir.x * ea, y: n.a.y + dir.x * side - dir.y * ea },
              { x: n.b.x - dir.y * side + dir.x * eb, y: n.b.y + dir.x * side + dir.y * eb },
            );
          }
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
      (cx.fillStyle = t ? e.selFill : e.fill),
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
    } else if (n.kind === 'V') {
      cx.moveTo(h - 8, o.y - 13);
      cx.lineTo(h, o.y);
      cx.lineTo(h + 8, o.y - 13);
    } else if (n.kind === 'Y') {
      cx.moveTo(h - 8, o.y - 15);
      cx.lineTo(h, o.y - 7);
      cx.lineTo(h + 8, o.y - 15);
      cx.moveTo(h, o.y - 7);
      cx.lineTo(h, o.y);
    } else if (n.kind === 'K') {
      cx.moveTo(h - 5, o.y - 12);
      cx.lineTo(h - 5, o.y + 12);
      cx.moveTo(h + 7, o.y - 12);
      cx.lineTo(h - 5, o.y);
      cx.lineTo(h + 7, o.y + 12);
    } else if (n.kind === 'X') {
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
  } else if (['rect', 'plate', 'frame'].includes(st.tool))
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
  if (t.length && ['line', 'beam', 'curve', 'dim', 'rect', 'plate', 'frame', 'move', 'scaleUnder', 'arc3'].includes(st.tool)) {
    let s = t[t.length - 1],
      r = dist(s, e),
      o = angDeg(s, e),
      a = w2s(e);
    cx.globalAlpha = 1;
    cx.font = '600 12px Segoe UI';
    let l =
        ['rect', 'plate', 'frame'].includes(st.tool)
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
const shifted = translate;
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
      // punkt przecięcia leży na obu odcinkach, więc dalekie odcinki nic nie wniosą
      c = c.filter(([a, b]) => distToSeg(n, a, b) <= e + 0.01);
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
    (['tralki', 'sheet', 'plate', 'rect', 'frame', 'circle'].includes(st.tool) &&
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
// nazwa, skrót, kolejne kroki (pokazywane w pasku nad rysunkiem), podpowiedź w polu wymiaru
var TOOLS = {
  select: ['Zaznacz', 'V', []],
  frame: ['Rama', 'E', ['Kliknij pierwszy narożnik ramy.', 'Kliknij przeciwny narożnik albo wpisz szerokość × wysokość.'], '1200 × 800'],
  beam: ['Belka', 'B', ['Kliknij początek belki.', 'Kliknij koniec albo wpisz długość i naciśnij Enter.'], '1200'],
  line: ['Linia', 'L', ['Kliknij początek linii.', 'Kliknij koniec albo wpisz długość i naciśnij Enter.'], '1200'],
  curve: ['Łuki i fale', 'U', ['Wybierz kształt po prawej i kliknij początek.', 'Kliknij koniec albo wpisz rozpiętość.'], '1000'],
  ornament: ['Kowalstwo', 'I', ['Kliknij miejsce ornamentu. Wzór i wymiary ustawisz po prawej.']],
  rect: ['Prostokąt', 'P', ['Kliknij pierwszy narożnik.', 'Kliknij przeciwny narożnik albo wpisz szerokość × wysokość.'], '600 × 400'],
  plate: ['Blacha', 'K', ['Kliknij pierwszy narożnik blachy.', 'Kliknij przeciwny narożnik albo wpisz szerokość × wysokość.'], '600 × 400'],
  circle: ['Otwór', 'O', ['Kliknij środek otworu.', 'Kliknij brzeg albo wpisz średnicę.'], '14'],
  dim: ['Wymiar', 'W', ['Kliknij pierwszy punkt.', 'Kliknij drugi punkt.', 'Kliknij miejsce, w którym ma stanąć wymiar.']],
  text: ['Tekst', 'T', ['Kliknij miejsce tekstu.']],
  weld: ['Spoina', 'S', ['Kliknij miejsce spoiny.', 'Kliknij miejsce na opis.']],
  move: ['Przesuń', 'M', ['Kliknij punkt, za który przesuwasz.', 'Kliknij nowe miejsce albo wpisz przesunięcie w prawo i w górę.'], '100 × 0'],
  tralki: ['Tralki', 'J', ['Kliknij wewnątrz ramy.']],
  sheet: ['Blacha w ramę', 'H', ['Kliknij wewnątrz ramy.']],
  arc3: ['Łuk', 'N', ['Kliknij początek łuku.', 'Kliknij koniec łuku.', 'Kliknij dowolny punkt na łuku.']],
  angle: ['Kąt', 'A', ['Kliknij narożnik dwóch belek.', 'Kliknij pierwsze ramię.', 'Kliknij drugie ramię.']],
  fillet: ['Zaokrąglenie', 'Z', ['Ustaw promień po prawej i kliknij narożnik.']],
  pick: ['Wskaż krawędź', '', ['Kliknij element ramy, który zamyka pole z tej strony.']],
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
    const inTab = TABS[st.tab][1].some(([t, e]) => t === 't' && e === n);
    let t = !inTab && { frame: 'rama', tralki: 'rama', sheet: 'rama', plate: 'blacha', arc3: 'kowal', curve: 'kowal', ornament: 'kowal', dim: 'wym', angle: 'wym', weld: 'wym', fillet: 'zmien', move: 'zmien', line: 'szkic', rect: 'szkic', text: 'szkic' }[n];
    if (t) st.tab = t;
  }
  document.querySelectorAll('[data-tool]').forEach((t) => t.classList.toggle('on', t.dataset.tool === n));
  $('moreBtn').classList.toggle('on', !!$('more').querySelector(`[data-tool="${n}"]`));
  hint('');
  renderRibbon();
  cv.style.cursor = n === 'select' ? 'default' : 'crosshair';
  panel();
  draw();
}
/** Własny komunikat w pasku kroków; pusty tekst przywraca zwykły opis kroku. */
function hint(text) {
  st.hintText = text;
  renderGuide(true);
}
let guideKey = '';
/** Pasek nad rysunkiem: co teraz zrobić, a po zaznaczeniu – co można zrobić z zaznaczonym elementem. */
function renderGuide(force = false) {
  const drawing = st.tool !== 'select';
  const key = [st.tool, st.pts.length, st.profile, [...st.sel].join(), !!st.draft, !doc.entities.length, st.plate].join('|');
  if (!force && key === guideKey) return;
  guideKey = key;
  document.body.classList.toggle('empty', !doc.entities.length);
  const [name, , steps, sample] = TOOLS[st.tool] || ['Skala zdjęcia', '', ['Kliknij początek odcinka o znanej długości.', 'Kliknij jego koniec.']];
  const step = Math.min(st.pts.length, Math.max(0, steps.length - 1));
  let title = '', text = '', actions = '';
  if (st.draft) {
    title = name;
    text = 'Sprawdź podgląd na niebiesko. Rozstaw i wymiary zmienisz po prawej.';
    actions = '<button type="button" class="btn" data-g="confirm">Wstaw</button><button type="button" class="btn ghost" data-g="esc">Anuluj</button>';
  } else if (drawing) {
    title = name;
    text = st.hintText || steps[step];
    if (['beam', 'frame', 'arc3', 'curve'].includes(st.tool)) actions = `<button type="button" class="chip" data-g="profile" title="Zmień profil">${secSvg(byId(st.profile), 18)}${esc(byId(st.profile).name)}</button>`;
    if (st.tool === 'plate') actions = `<span class="chip still">grubość ${fmt(st.plate, st.plate % 1 ? 1 : 0)} mm</span>`;
  } else if (st.sel.size) {
    const one = st.sel.size === 1 && byEid([...st.sel][0]);
    title = one ? entityName(one) : `Zaznaczono ${st.sel.size}`;
    actions = selActions([...st.sel]);
  } else if (!doc.entities.length) {
    title = 'Pusty rysunek';
    text = 'Od czego zaczynamy?';
    actions = `<button type="button" class="btn ghost" data-g="frame">Rysuj ramę</button><button type="button" class="btn ghost" data-g="beam">Rysuj belkę</button><button type="button" class="btn ghost" data-g="builder">Kreator</button>`;
  } else text = st.hintText || 'Kliknij element, aby go zmienić. Przeciągnij po pustym miejscu, aby zaznaczyć kilka.';
  $('gName').textContent = title;
  $('gName').hidden = !title;
  $('gStep').hidden = !(drawing && !st.draft && steps.length > 1);
  $('gStep').textContent = `${step + 1} z ${steps.length}`;
  $('hint').textContent = text;
  $('gAct').innerHTML = actions;
  $('gEnd').hidden = !drawing || !!st.draft;
  const cmd = $('cmd');
  cmd.hidden = !(drawing && sample && !st.draft);
  cmd.placeholder = sample ? `np. ${sample}` : '';
  $('guide').classList.toggle('busy', drawing);
  $('gAct').querySelectorAll('[data-sel]').forEach((b) => (b.onclick = () => (b.dataset.sel === 'delete' ? deleteSel() : b.dataset.sel === 'move' ? setTool('move') : ACT[b.dataset.sel]())));
  const on = {
    confirm: confirmDraft,
    esc: () => {
      st.draft = null;
      panel();
      draw();
    },
    profile: () =>
      pickProfile(st.profile, (id) => {
        if (!id) return;
        st.profile = id;
        store.set('sp_profile', id);
        panel();
        draw();
      }),
    frame: () => setTool('frame'),
    beam: () => setTool('beam'),
    builder: () => openBuilder(),
  };
  $('gAct').querySelectorAll('[data-g]').forEach((b) => (b.onclick = on[b.dataset.g]));
}
const entityName = (e) => ({ line: e.profile ? 'Belka' : 'Linia', curve: 'Profil gięty', ornament: 'Ornament', rect: e.plate ? 'Blacha' : 'Prostokąt', circle: e.hole ? 'Otwór' : 'Okrąg', dim: 'Wymiar', text: 'Tekst', weld: 'Spoina', infill: e.kind === 'tralki' ? 'Tralki' : 'Blacha w ramie', angdim: 'Kąt' })[e.type];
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
      // wpisana długość mogła wyjść poza okno
      const p = w2s(n);
      if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) fit();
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
  } else if (e === 'frame') {
    if (!t.length) st.pts = [n];
    else {
      const profile = byId(st.profile);
      const parts = rectToFrame({ type: 'rect', a: t[0], b: n }, st.profile, sectionSize(profile, 0).inPlane);
      if (!parts) {
        toast(`Rama jest za mała na profil ${profile.name}. Wskaż dalszy narożnik.`);
        return;
      }
      snapshot();
      doc.entities.push(...parts);
      st.sel = new Set(parts.map((p) => p.id));
      setTool('select');
      changed();
      selChanged();
      if (!allVisible()) fit();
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
    addText(n);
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
      scaleFromSegment(i, t[0]);
      setTool('select');
    }
  draw();
}
async function addText(p) {
  const v = await askForm('Tekst na rysunku', [{ k: 'text', label: 'Treść', value: '' }, { k: 'h', label: 'Wysokość liter [mm]', value: Math.max(5, Math.round(16 / st.view.s / 5) * 5) || 40, num: true, min: 1, max: 5000 }], { ok: 'Wstaw' });
  if (!v || !v.text) return;
  snapshot();
  doc.entities.push({ id: uid(), type: 'text', p, text: v.text, h: v.h });
  changed();
}
async function scaleFromSegment(drawn, origin) {
  const v = await askForm('Skala zdjęcia', [{ k: 'len', label: 'Prawdziwa długość wskazanego odcinka [mm]', value: 1000, num: true, min: 1 }], { ok: 'Przeskaluj', hint: 'Cały rysunek i podkład zmienią rozmiar tak, by ten odcinek miał podaną długość.' });
  if (v && drawn > 0) scaleAll(v.len / drawn, origin);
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
  let e = (p) => ({ x: t.x + (p.x - t.x) * n, y: t.y + (p.y - t.y) * n });
  doc.entities = doc.entities.map((i) => scale(i, n, t));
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
  // opis zostaje w oknie także wtedy, gdy pole jest przy krawędzi
  r.x = Math.max(o / 2 + 6, Math.min(W - o / 2 - 6, r.x));
  r.y = Math.max(24 - s, Math.min(H - 20 - s, r.y));
  cx.fillStyle = e;
  cx.beginPath();
  cx.roundRect(r.x - o / 2, r.y - 11 + s, o, 22, 5);
  cx.fill();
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
  if (t || i || st.drag?.id) {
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
/** Kąty cięcia z prawdziwej geometrii: przy różnych szerokościach profili nie są równe połowie kąta. */
function jointAngles(v, joint, inner) {
  const plain = jointCuts(inner, joint.kind);
  if (!joint.lines.every((l) => l.profile)) return plain;
  const ends = memberEndsCached(doc.entities);
  const [a, b] = joint.lines.map((l) => ends.get(l.id)?.[dist(l.a, v) < 0.5 ? 'a' : 'b'].angle);
  if (a == null || b == null) return plain;
  return { a, b, opis: Math.abs(a - b) < 0.05 ? `oba elementy cięte pod ${fmtAngle(a)}` : `elementy cięte pod ${fmtAngle(a)} i ${fmtAngle(b)}` };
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
    cuts: s ? jointAngles(n.v, s, e) : null,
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
      `styk ${fmtAngle(i.inner)} · cięcie ${fmtAngle(i.cuts.a)}${Math.abs(i.cuts.a - i.cuts.b) < 0.05 ? '' : ' / ' + fmtAngle(i.cuts.b)} (${i.joint.kind === 'czolowe' ? 'czołowe' : 'ucios'})`,
      st.theme === 'dark' ? '#25262a' : '#374151',
      '#fff',
      24,
    );
}
const selected = () => doc.entities.filter((e) => st.sel.has(e.id));
/** Zaznaczenie razem z wypełnieniami, których cała rama jest zaznaczona. */
function selectedWithInfills() {
  const list = selected();
  const has = new Set(list.map((e) => e.id));
  for (const e of doc.entities) {
    if (e.type !== 'infill' || has.has(e.id)) continue;
    const refs = Object.values(e.members).filter(Boolean);
    if (refs.length && refs.every((id) => has.has(id))) list.push(e);
  }
  return list;
}
function addCopies(copies, message) {
  if (!copies.length) return toast('Nie ma czego skopiować – zaznacz elementy razem z ramą.');
  snapshot();
  doc.entities.push(...copies);
  st.sel = new Set(copies.map((e) => e.id));
  changed();
  selChanged();
  toast(message);
}
function replaceSelected(list, fn) {
  const map = new Map(list.map((e) => [e.id, fn(e)]));
  snapshot();
  doc.entities = doc.entities.flatMap((e) => map.get(e.id) ?? [e]);
  st.sel = new Set([...map.values()].flat().map((e) => e.id));
  changed();
  selChanged();
}
function needSelection() {
  if (st.sel.size) return true;
  toast('Najpierw zaznacz elementy (V).');
  return false;
}
function mirrorSel() {
  if (!needSelection()) return;
  const list = selectedWithInfills();
  const box = bbox(list);
  if (!box) return;
  replaceSelected(list, (e) => mirror(e, (box.x0 + box.x1) / 2));
  toast('Odbito względem pionowej osi zaznaczenia.');
}
function duplicateSel() {
  if (!needSelection()) return;
  const copies = duplicate(selectedWithInfills(), 100, -100);
  addCopies(copies, 'Skopiowano. Kopię przesuniesz narzędziem Przesuń (M) albo strzałkami.');
}
async function arraySel() {
  if (!needSelection()) return;
  const list = selectedWithInfills();
  const box = bbox(list);
  const v = await askForm('Powiel w szyku', [
    { k: 'cols', label: 'Liczba w poziomie (z oryginałem)', value: 3, num: true, int: true, min: 1, max: 100 },
    { k: 'dx', label: 'Odstęp w poziomie [mm]', value: Math.round(box.x1 - box.x0 + 100), num: true },
    { k: 'rows', label: 'Liczba w pionie (z oryginałem)', value: 1, num: true, int: true, min: 1, max: 100 },
    { k: 'dy', label: 'Odstęp w pionie [mm]', value: Math.round(box.y1 - box.y0 + 100), num: true },
  ], { ok: 'Powiel', hint: 'Odstęp to odległość między tym samym punktem kolejnych kopii.' });
  if (!v || v.cols * v.rows < 2) return;
  if (v.cols * v.rows * list.length > 5000) return toast('To byłoby ponad 5000 elementów – zmniejsz liczbę kopii.', 4000);
  addCopies(gridArray(list, v.cols, v.rows, v.dx, v.dy), `Dodano ${v.cols * v.rows - 1} kopii.`);
}
async function rotateSel() {
  if (!needSelection()) return;
  const v = await askForm('Obróć zaznaczenie', [{ k: 'deg', label: 'Kąt [°] – dodatni w lewo', value: 90, num: true }], { ok: 'Obróć', hint: 'Obrót wokół środka zaznaczenia.' });
  if (!v || !(v.deg % 360)) return;
  const list = selectedWithInfills();
  const box = bbox(list);
  const origin = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
  const turned = list.map((e) => rotate(e, v.deg, origin));
  if (turned.includes(null)) return toast('Blachy, tralki i wypełnienia obracają się tylko co 90°.', 4000);
  const byId_ = new Map(list.map((e, i) => [e.id, turned[i]]));
  replaceSelected(list, (e) => byId_.get(e.id));
}
function splitSel() {
  const lines = (st.sel.size ? selected() : doc.entities).filter((e) => e.type === 'line');
  const chosen = new Set(lines.map((e) => e.id));
  const cuts = new Map();
  for (const line of lines) {
    const pts = [];
    for (const o of doc.entities) {
      if (o === line || o.type !== 'line') continue;
      // z pary zaznaczonych belek dzielimy tę narysowaną później
      if (chosen.has(o.id) && doc.entities.indexOf(o) > doc.entities.indexOf(line)) continue;
      const p = segInter(line.a, line.b, o.a, o.b);
      if (p) pts.push(p);
    }
    const parts = pts.length ? splitLine(line, pts) : [line];
    if (parts.length > 1) cuts.set(line.id, parts);
  }
  if (!cuts.size) return toast('Zaznaczone belki nie przecinają innych.');
  snapshot();
  doc.entities = doc.entities.flatMap((e) => cuts.get(e.id) || [e]);
  st.sel = new Set([...cuts.values()].flat().map((e) => e.id));
  changed();
  selChanged();
  toast(`Podzielono ${cuts.size} ${cuts.size === 1 ? 'belkę' : 'belek'} w miejscach przecięcia.`);
}
function rectsToFrames() {
  const rects = selected().filter((e) => e.type === 'rect' && !e.plate);
  if (!rects.length) return toast('Zaznacz zwykły prostokąt (P). Zamieni się w ramę z wybranego profilu.', 3500);
  const width = sectionSize(byId(st.profile), 0).inPlane;
  const map = new Map(rects.map((r) => [r.id, rectToFrame(r, st.profile, width)]));
  if ([...map.values()].includes(null)) return toast('Prostokąt jest za mały na ramę z profilu ' + byId(st.profile).name + '.', 4000);
  snapshot();
  doc.entities = doc.entities.flatMap((e) => map.get(e.id) || [e]);
  st.sel = new Set([...map.values()].flat().map((e) => e.id));
  changed();
  selChanged();
  toast(`Rama z profilu ${byId(st.profile).name}. Prostokąt był wymiarem zewnętrznym.`);
}
let clipboard = [];
function copySel() {
  if (!st.sel.size) return;
  clipboard = JSON.parse(JSON.stringify(selectedWithInfills()));
  toast(`Skopiowano elementów: ${clipboard.length}. Wklej: Ctrl+V.`, 1600);
}
function pasteClip() {
  if (!clipboard.length) return;
  const box = bbox(clipboard);
  const at = st.mouse ? s2w(st.mouse) : { x: st.view.ox, y: st.view.oy };
  const dx = box ? Math.round(at.x - (box.x0 + box.x1) / 2) : 100;
  const dy = box ? Math.round(at.y - (box.y0 + box.y1) / 2) : -100;
  addCopies(duplicate(clipboard, dx, dy), 'Wklejono w miejscu kursora.');
}
function deleteSel() {
  if (!st.sel.size) return;
  snapshot();
  doc.entities = doc.entities.filter((e) => !st.sel.has(e.id));
  st.sel.clear();
  changed();
  selChanged();
}
let nudgeAt = 0;
function nudgeSel(dx, dy) {
  // seria naciśnięć strzałki to jeden krok cofania
  if (Date.now() - nudgeAt > 800) snapshot();
  else REV.edit();
  nudgeAt = Date.now();
  doc.entities = doc.entities.map((e) => (st.sel.has(e.id) ? shifted(e, dx, dy) : e));
  changed();
}
var MYLIB_KEY = DEMO ? 'sp_demo_mylib' : 'sp_mylib',
  myLib = () => {
    try {
      return JSON.parse(store.get(MYLIB_KEY) || '[]');
    } catch {
      return [];
    }
  };
async function saveToLib() {
  let n = byEid([...st.sel][0]);
  if (!n || !['curve', 'ornament'].includes(n.type)) return toast('Zaznacz profil gięty lub ornament, aby zapisać go w bibliotece.');
  const v = await askForm('Zapisz w Mojej bibliotece', [{ k: 'name', label: 'Nazwa', value: n.type === 'curve' ? CURVE_KINDS[n.shape] + ' ' + fmt(dist(n.a, n.b)) + ' mm' : ORNAMENTS[n.shape]?.name || 'Ornament' }]);
  const t = v?.name;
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
    let u = h.type === 'ornament' ? ornamentPaths(h).flat() : h.type === 'curve' ? curvePoints(h) : [h.a, h.b, h.c, h.p, h.v].filter(Boolean);
    if (u.length && u.every(c)) st.sel.add(h.id);
  }
  for (let h of doc.entities) if (h.type === 'infill' && Object.values(h.members).every((id) => !id || st.sel.has(id))) st.sel.add(h.id);
  selChanged();
}
function selChanged() {
  v3.select([...st.sel]);
  panel();
  draw();
  if (drawerOpen())
    document.querySelectorAll('#drB tr[data-ids]').forEach((row) => row.classList.toggle('sel', row.dataset.ids.split(' ').some((id) => st.sel.has(id))));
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
  if ((n.ctrlKey || n.metaKey) && n.key.toLowerCase() === 'k') {
    n.preventDefault();
    if (!$('dlg').open && $('licView')?.hidden !== false) openFinder();
    return;
  }
  n.key === 'Shift' && (shiftDown = true);
  if (n.target.closest('input,textarea,select') && n.target.id !== 'cmd') return;
  if (n.key === ' ' && n.target.id !== 'cmd') {
    spaceDown = true;
    n.preventDefault();
    return;
  }
  let t = n.key.toLowerCase();
  if ($('dlg').open) return;
  // ekran powitalny zasłania rysunek, więc skróty rysunku nie mogą w tym czasie działać
  if (!$('welcome').hidden && !(n.ctrlKey && ['o', 's'].includes(t))) {
    if (t === 'escape') showWelcome(false);
    return;
  }
  if (n.ctrlKey && ['c', 'x', 'v', 'd'].includes(t) && !(n.target.id === 'cmd' && $('cmd').value)) {
    n.preventDefault();
    if (t === 'v') pasteClip();
    else if (t === 'd') duplicateSel();
    else {
      copySel();
      if (t === 'x') deleteSel();
    }
    return;
  }
  if (n.ctrlKey && t === 'z' && !n.shiftKey) {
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
    if (t.startsWith('arrow') && st.sel.size && st.tool === 'select') {
      n.preventDefault();
      const step = n.shiftKey ? 10 : 1;
      nudgeSel({ arrowleft: -step, arrowright: step }[t] || 0, { arrowup: step, arrowdown: -step }[t] || 0);
      return;
    }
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
        hint('');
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
    if (t === 'delete' || (t === 'backspace' && n.target.id !== 'cmd')) {
      deleteSel();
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
  } else if (
    (o = t.match(/^(-?[\d.,]+)\s*[;x×* ]\s*(-?[\d.,]+)$/i)) ||
    (['rect', 'plate', 'frame'].includes(st.tool) && s && (o = t.match(/^(-?[\d.]+)\s*,\s*(-?[\d.]+)$/)))
  ) {
    let a = +o[1].replace(',', '.'),
      l = +o[2].replace(',', '.');
    if ((['rect', 'plate', 'frame'].includes(st.tool)) && s)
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
    case 'pretsz': {
      const R = r(n.b / 2) * 1.1547;
      a = `M${[0, 1, 2, 3, 4, 5].map((k) => `${(s + R * Math.sin((k * Math.PI) / 3)).toFixed(2)} ${(s - R * Math.cos((k * Math.PI) / 3)).toFixed(2)}`).join('L')}z`;
      break;
    }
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
      let c = Math.max(n.t, e * 0.08),
        w = Math.max(n.tw || n.t, e * 0.06);
      a = l(-n.b / 2, n.h / 2, n.b, c) + l(-w / 2, n.h / 2 - c, w, n.h - c);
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
        (n.kind === 'ipe' ? l(-h / 2, n.h / 2 - c, h, n.h - 2 * c) : l(u, n.h / 2 - c, h, n.h - 2 * c)) +
        (n.lip ? l(n.b / 2 - h, n.h / 2 - c, h, n.lip - c) + l(n.b / 2 - h, -n.h / 2 + n.lip, h, n.lip - c) : '');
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
    `Biblioteka profili · ${PROFILES.length} pozycji`,
    `<div class="pkTop"><input id="pkQ" placeholder="Szukaj: np. 40x40, HEB 200, ceownik 100, L50, Ø48, inox, alu…" autocomplete="off"></div>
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
      for (let d of c) {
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
  ['beam', 'frame'].includes(st.tool) && (e += `<h4>Profil</h4>${profBtn(st.profile, 'p')}<p class="muted">Kliknij, aby wybrać inny z ${PROFILES.length} profili.</p>`);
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
      e += `<h4>${entityName(r)}</h4>`;
      r.type === 'infill' && (e += infillForm(r, 'entity'));
      r.type === 'angdim' && (e += angleForm(r, 'entity'));
      if (r.type === 'line') {
        let o = dist(r.a, r.b);
        e += `<label>${r.profile ? 'Długość w osi' : 'Długość'} [mm]<input id="eLen" type="number" value="${Math.round(o * 10) / 10}"></label><label>Profil</label>${profBtn(r.profile, 'e')}`;
        const angle = `<label>Kąt nachylenia [°]<input id="eAng" type="number" value="${Math.round(((angDeg(r.a, r.b) + 360) % 360) * 10) / 10}"></label>`;
        const box = (inner) => `<details class="moreBox" ${st.moreOpen ? 'open' : ''}><summary>Więcej ustawień</summary>${inner}</details>`;
        if (r.profile && byId(r.profile)) {
          let a = byId(r.profile),
            l = sectionSize(a, 0),
            c = sectionSize(a, 90);
          e += cutInfo(r) + box(`${angle}<label>Obrót przekroju<select id="eSecRot"><option value="0" ${r.secRot ? '' : 'selected'}>0° – w rysunku ${fmt(l.inPlane, 1)} mm, w głąb ${fmt(l.depth, 1)} mm</option><option value="90" ${r.secRot === 90 ? 'selected' : ''}>90° – w rysunku ${fmt(c.inPlane, 1)} mm, w głąb ${fmt(c.depth, 1)} mm</option></select></label>
          ${jointSelect('eJA', 'Połączenie – początek', r.jointA)}${jointSelect('eJB', 'Połączenie – koniec', r.jointB)}`);
        } else e += box(angle);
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
    }
  } else if (t.length > 1) {
    let r = t.map(byEid).filter((o) => o?.type === 'line' || ['curve', 'ornament'].includes(o?.type));
    e += `<h4>Zaznaczono: ${t.length}</h4>`;
    if (r.length) e += `<label>Profil zaznaczonych</label>${commonProfBtn(r)}`;
  }
  if (!doc.entities.length && st.tool === 'select')
    e += '<h4>Jak zacząć</h4><ol class="steps"><li><b>Narysuj ramę lub belkę</b>Klikaj punkty albo wpisuj wymiary.</li><li><b>Dodaj tralki, blachę, wymiary</b>Narzędzia są po lewej.</li><li><b>Otwórz Listę i wycenę</b>Długości i cięcia policzą się same.</li></ol>';
  let i = totals(doc),
    s = weldSummary(doc);
  if (doc.entities.length) e += `<h4>Cały projekt</h4><div class="stats"><div><b>${fmt(i.kg, 1)}</b><span>kg razem</span></div><div><b>${i.cl.reduce((r, o) => r + o.qty, 0)}</b><span>elementów</span></div><div><b>${s.count}</b><span>spoin</span></div><div><b>${fmt(i.paint, 2)}</b><span>m² malowania</span></div></div>`;
  n.innerHTML = e;
  bindPanel();
  bindExtra();
}
/** Wspólny profil zaznaczonych elementów albo informacja, że są różne. */
function commonProfBtn(list) {
  const kinds = new Set(list.map((e) => e.profile || ''));
  if (kinds.size === 1) return profBtn([...kinds][0], 'm');
  return profBtn('', 'm').replace(/<b>.*?<\/b>/, '<b>Różne profile</b>').replace(/<small>.*?<\/small>/, '<small>kliknij, aby ustawić jeden</small>');
}
function selActions(ids) {
  const list = ids.map(byEid).filter(Boolean);
  const buttons = [['move', 'Przesuń'], ['duplicate', 'Kopiuj'], ['rotate', 'Obróć'], ['mirror', 'Lustro'], ['array', 'Szyk']];
  if (list.length > 1 && list.some((e) => e.type === 'line')) buttons.push(['split', 'Podziel']);
  const frame = list.length === 4 && list.every((e) => e.type === 'line' && e.profile);
  if (list.some((e) => e.type === 'rect' && !e.plate)) buttons.push(['toframe', 'Zamień na ramę']);
  return (frame ? `<button type="button" class="btn" data-sel="tralki">Wstaw tralki</button>` : '') + buttons.map(([a, label]) => `<button type="button" class="rb" data-sel="${a}" title="${label}">${a === 'move' ? toolIcon('move') : icon(a)}<span>${label}</span></button>`).join('') + '<button type="button" class="rb del" data-sel="delete" title="Usuń (Delete)">' + icon('trash') + '<span>Usuń</span></button>';
}
/** Jak uciąć zaznaczoną belkę: długość po dłuższym boku i kąty na obu końcach. */
function cutInfo(line) {
  const info = memberEndsCached(doc.entities).get(line.id);
  if (!info) return '';
  const end = (e) => `${e.angles.map((a) => fmtAngle(a)).join(' + ')} · ${{ prosto: 'prosto', ucios: 'ucios', T: 'do lica', przelotowa: 'przelotowa', naroże: 'w naroże' }[e.kind]}`;
  const kg = (kgPerM(byId(line.profile)) * info.net) / 1000;
  return `<div class="cutInfo"><span>Długość cięcia</span><b class="big">${mm(info.cut)} mm</b><span>Początek</span><b>${end(info.a)}</b><span>Koniec</span><b>${end(info.b)}</b><span>Masa</span><b>${fmt(kg, 2)} kg</b>${info.a.coped || info.b.coped ? '<span class="wide">Koniec trzeba dopasować do krzywizny rury.</span>' : ''}</div>`;
}
const jointSelect = (id, label, value) => `<label>${label}<select id="${id}">${Object.entries(JOINTS).map(([k, name]) => `<option value="${k}" ${(value || '') === k ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`;
function bindPanel() {
  const more = $('props').querySelector('.moreBox');
  if (more) more.ontoggle = () => (st.moreOpen = more.open);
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
      e += `<div class="sum ok">Kąt połączenia ${fmtAngle(i.inner)} – ${esc(i.cuts.opis)}</div><label>Rodzaj połączenia<select id="aJoint"><option value="ucios" ${i.joint.kind === 'ucios' ? 'selected' : ''}>ucios</option><option value="czolowe" ${i.joint.kind === 'czolowe' ? 'selected' : ''}>czołowe</option></select></label>`;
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
  autosaveSoon();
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
var blankStart = false,
  lastAutosave = null,
  autosavePaused = false;
function autosave() {
  // pusty rysunek, który pojawił się tylko z braku kopii, nie może jej później nadpisać
  if (DEMO || autosavePaused || (blankStart && !doc.entities.length && !REV.dirty)) return;
  lastAutosave = {
    ok: store.set('sp_autosave', serializeDoc(doc)),
    at: new Date(),
  };
  if (lastAutosave.ok) store.set('sp_autosave_czas', String(Date.now()));
  let n = $('autosaved');
  if (n) {
    n.textContent = lastAutosave.ok
      ? 'Auto-zapis lokalny ' + lastAutosave.at.toLocaleTimeString('pl-PL')
      : '⚠ Auto-zapis lokalny: brak miejsca w przeglądarce – zapisz projekt do pliku (Ctrl+S)';
    n.classList.toggle('err', !lastAutosave.ok);
  }
}
setInterval(autosave, 3e4);
let soonTimer = null,
  soonRev = -1;
/** Kopia półtorej sekundy po ostatniej zmianie, a nie dopiero po 30 s. */
function autosaveSoon() {
  if (DEMO || !REV.dirty || soonRev === REV.rev) return;
  soonRev = REV.rev;
  clearTimeout(soonTimer);
  soonTimer = setTimeout(() => {
    autosave();
    remember();
  }, 1500);
}

/* Ostatnie projekty */
let projectId = store.get('sp_projekt') || uid(),
  rememberedRev = -1;
function setProjectId(id) {
  projectId = id;
  rememberedRev = -1;
  DEMO || store.set('sp_projekt', id);
}
/** Mały podgląd rysunku, zawsze na jasnym tle (jak kartka). */
function thumbnail(entities, w = 300, h = 180) {
  if (!bbox(entities)) return '';
  const canvas = document.createElement('canvas'), theme = st.theme;
  st.theme = 'light';
  try {
    previewOn(canvas, entities, w, h, 14);
    return canvas.toDataURL('image/webp', 0.8);
  } catch {
    return '';
  } finally {
    st.theme = theme;
  }
}
/** Odkłada bieżący projekt na listę ostatnich. Zwraca true, gdy kopia jest bezpieczna. */
async function remember(force = false) {
  if (DEMO || !doc.entities.length || !(REV.dirty || force)) return false;
  if (rememberedRev === REV.rev) return true;
  const rev = REV.rev, id = projectId;
  const row = { id, name: doc.name, client: doc.client, at: Date.now(), count: doc.entities.length, dirty: REV.dirty, thumb: thumbnail(doc.entities), data: serializeDoc(doc) };
  const ok = await putRecent(row);
  if (ok && id === projectId) rememberedRev = rev;
  return ok;
}
async function openRecent(row) {
  const kept = await remember();
  const read = readAutosave(row.data, { blankDoc });
  if (read.state !== 'valid') return toast('Tej kopii nie da się odczytać. Otwórz projekt z pliku.', 5e3);
  if (!replaceDoc(read.doc, { ask: !kept, id: row.id })) return;
  if (row.dirty) REV.reset(false);
  updateTitle();
  setTool('select');
  toast(`Otwarto „${doc.name}”.`);
}
addEventListener('pagehide', () => remember());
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
        rememberedRev = -1;
        remember(true);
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
  rememberedRev = -1;
  remember(true);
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
  // ten sam plik otwarty ponownie nie tworzy drugiego wpisu na liście
  const text = serializeDoc(i.doc), twin = DEMO ? null : (await listRecent()).find((r) => r.data === text);
  if (!replaceDoc(i.doc, { id: twin?.id })) return;
  remember(true);
  toast('Otwarto ' + t.name + (i.warnings.length ? ' – ' + i.warnings[0] : ''), i.warnings.length ? 6e3 : 2600);
});
function openError(n, t) {
  toast(`Nie otwarto „${n}”. ${t} Bieżący rysunek i historia cofania są bez zmian.`, 8e3);
}
var previousProject = null;
function replaceDoc(n, { ask: t = true, id } = {}) {
  return t &&
    REV.dirty &&
    (doc.entities.length || doc.name !== 'Nowy projekt') &&
    !confirm(`Projekt „${doc.name}” ma niezapisane zmiany.

OK – zastąp go (wrócisz do niego z menu Plik → Wróć do poprzedniego projektu).
Anuluj – zostań przy bieżącym projekcie.`)
    ? false
    : ((blankStart = false),
      (doc.entities.length || REV.dirty) &&
        ((previousProject = {
          doc: JSON.parse(JSON.stringify(doc)),
          undo: hist.undo.slice(),
          redo: hist.redo.slice(),
          dirty: REV.dirty,
          id: projectId,
        }),
        remember(),
        DEMO || store.set('sp_poprzedni', JSON.stringify(previousProject.doc))),
      loadDoc(n),
      setProjectId(id || uid()),
      true);
}
function backToPrevious() {
  if (!previousProject) return;
  let n = {
      doc: JSON.parse(JSON.stringify(doc)),
      undo: hist.undo.slice(),
      redo: hist.redo.slice(),
      dirty: REV.dirty,
      id: projectId,
    },
    t = previousProject;
  remember();
  loadDoc(t.doc);
  setProjectId(t.id);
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
  $('welcome').hidden = true;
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
/** Rysunek 2D jako obraz: jasne tło, bez siatki i zaznaczenia. */
function render2DImage(w, h, { marks = false, sharp = 2 } = {}) {
  const keep = { W, H, DPR, cx, view: { ...st.view }, under: underlayImg, state: {} };
  for (const k of ['theme', 'sel', 'grid', 'tool', 'pts', 'marks', 'box', 'snapPt']) keep.state[k] = st[k];
  const canvas = document.createElement('canvas');
  canvas.width = w * sharp;
  canvas.height = h * sharp;
  try {
    underlayImg = null;
    cx = canvas.getContext('2d');
    [W, H, DPR] = [w, h, sharp];
    Object.assign(st, { theme: 'light', sel: new Set(), grid: false, tool: 'select', pts: [], marks, box: null, snapPt: null });
    const r = bbox(doc.entities) || { x0: -500, y0: -500, x1: 500, y1: 500 };
    const s = Math.min((w - 110) / Math.max(1, r.x1 - r.x0), (h - 90) / Math.max(1, r.y1 - r.y0));
    Object.assign(st.view, { rot: 0, ox: (r.x0 + r.x1) / 2, oy: (r.y0 + r.y1) / 2, s });
    draw(true);
    return { url: canvas.toDataURL('image/png'), scale: s };
  } finally {
    ({ W, H, DPR, cx } = keep);
    underlayImg = keep.under;
    Object.assign(st.view, keep.view);
    Object.assign(st, keep.state);
    draw();
  }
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
var drawerOpen = () => !$('drawer').hidden;
function openCutList(tab) {
  const d = $('drawer');
  const refit = allVisible();
  if (typeof tab === 'string') {
    d.hidden = !d.hidden && st.drTab === tab;
    st.drTab = tab;
  } else d.hidden = !d.hidden;
  if (!d.hidden) renderCutList();
  renderRibbon();
  setTimeout(() => {
    resize();
    v3.resize();
    if (refit) fit(); // panel zabrał miejsce – pokaż znowu całość
  }, 20);
}
/** Dane z pliku mogą być uszkodzone – przyjmujemy tylko liczby z dozwolonego zakresu. */
const inRange = (v, min, max, fallback) => (typeof v === 'number' && v >= min && v <= max ? v : fallback);
const stockOptions = () => ({
  bar: inRange(doc.stock?.bar, 500, 20000, STOCK_DEFAULTS.bar),
  kerf: inRange(doc.stock?.kerf, 0, 20, STOCK_DEFAULTS.kerf),
  trim: inRange(doc.stock?.trim, 0, 400, STOCK_DEFAULTS.trim),
});
const allowance = () => inRange(doc.allowance, 0, 500, 0);
function quoteParams() {
  const saved = doc.quote || readRates();
  const out = { ...QUOTE_DEFAULTS };
  for (const [k] of QUOTE_FIELDS) out[k] = inRange(saved[k], 0, 1e6, out[k]);
  out.vat = [23, 8, 0].includes(saved.vat) ? saved.vat : out.vat;
  if (typeof saved.waste === 'boolean') out.waste = saved.waste;
  return out;
}
function readRates() {
  try {
    return JSON.parse(store.get('sp_stawki') || '{}');
  } catch {
    return {};
  }
}
/** Pole liczbowe w panelu zestawienia: sprawdza zakres i zapisuje w projekcie. */
function drawerField(id, min, max, save) {
  const input = $(id);
  if (!input) return;
  const before = input.value;
  input.onchange = () => {
    const v = parseNum(input.value === '' ? '0' : input.value);
    if (!(v >= min && v <= max)) {
      input.value = before;
      return toast(`Podaj wartość od ${min} do ${max}.`);
    }
    save(v);
    touched();
  };
}
const barsText = (n) => `${n} ${n === 1 ? 'pręt' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'pręty' : 'prętów'}`;
/** Czy cały rysunek mieści się teraz w oknie 2D. */
function allVisible() {
  const b = bbox(doc.entities);
  if (!b) return false;
  return [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].every(([x, y]) => {
    const p = w2s({ x, y });
    return p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;
  });
}
function renderCutList() {
  const sum = totals(doc);
  const plan = stockPlan(sum.cl, stockOptions(), allowance());
  const tab = (st.drTab ||= 'lista');
  document.querySelectorAll('[data-dr]').forEach((b) => {
    b.classList.toggle('on', b.dataset.dr === tab);
    b.setAttribute('aria-selected', b.dataset.dr === tab);
  });
  const pieces = sum.cl.reduce((n, r) => n + r.qty, 0);
  $('drSum').textContent = pieces || sum.sheets.length ? `${pieces} szt. · ${fmt(sum.kg, 1)} kg · ${barsText(plan.reduce((n, p) => n + p.bars, 0))} do kupienia` : '';
  const scroll = $('drB').scrollTop;
  $('drB').innerHTML = { lista: listTab, rozkroj: stockTab, wycena: quoteTab }[tab](sum, plan);
  $('drB').scrollTop = scroll;
  if (tab === 'lista') bindListTab();
  if (tab === 'rozkroj') bindStockTab();
  if (tab === 'wycena') bindQuoteTab();
}
function listTab(sum) {
  const weld = weldSummary(doc);
  const cross = crossings(doc.entities);
  const mitred = sum.cl.some((r) => r.axis && Math.abs(r.axis - r.length) > 0.05);
  return `${cross.length ? `<div class="sum err">Belki przenikają się w ${cross.length} ${cross.length === 1 ? 'miejscu' : 'miejscach'}. Na liście są jako całe – zaznacz tę, którą trzeba przeciąć, i wybierz „Podziel w przecięciach”. <button class="btn ghost" id="drCross" style="padding:2px 9px;margin-left:6px">Pokaż</button></div>` : ''}${cutTable(sum.cl)}${sheetTable(sum.sheets)}
  <div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><b>${fmt(sum.kg, 1)} kg</b><span>masa teoretyczna netto</span></div><div><b>${fmt(sum.paint, 2)} m²</b><span>powierzchnia malowania</span></div><div><b>${weld.count} / ${fmt(weld.lengthMm / 1e3, 2)} m</b><span>spoiny / długość</span></div><div><b>${fmt(weld.wireKg, 2)} kg</b><span>drut (szacunek)</span></div></div>
  <p class="muted">${mitred ? 'Długość podana po dłuższym boku, razem ze skosem. Pod spodem długość osi. ' : ''}Kliknij wiersz, aby zaznaczyć elementy na rysunku. Profile gięte: długość osi bez naddatku na gięcie. Masy z wymiarów katalogowych.</p>`;
}
function bindListTab() {
  document.querySelectorAll('#drB tr[data-ids]').forEach((row) => {
    const ids = row.dataset.ids.split(' ');
    row.classList.toggle('sel', st.sel.size > 0 && ids.some((id) => st.sel.has(id)));
    row.onclick = () => {
      if (st.tool !== 'select') setTool('select');
      st.sel = new Set(ids);
      selChanged();
    };
  });
  if ($('drCross'))
    $('drCross').onclick = () => {
      st.sel = new Set(crossings(doc.entities).flatMap((c) => c.ids));
      selChanged();
    };
}
function stockTab(sum, plan) {
  const o = stockOptions();
  const over = plan.reduce((n, p) => n + p.over, 0);
  return `<div class="bar2"><label>Długość pręta [mm]<input id="skBar" inputmode="decimal" value="${o.bar}"></label><label>Rzaz [mm]<input id="skKerf" inputmode="decimal" value="${o.kerf}"></label><label>Odcięcie końca pręta [mm]<input id="skTrim" inputmode="decimal" value="${o.trim}"></label><label>Naddatek na sztukę [mm]<input id="skAdd" inputmode="decimal" value="${allowance()}"></label></div>${over ? `<div class="sum err">${over} ${over === 1 ? 'kawałek jest dłuższy' : 'kawałki są dłuższe'} niż pręt handlowy – trzeba je złożyć z kilku odcinków albo zamówić dłuższy pręt.</div>` : ''}${stockView(plan)}`;
}
function bindStockTab() {
  const set = (k) => (v) => (doc.stock = { ...stockOptions(), [k]: v });
  drawerField('skBar', 500, 20000, set('bar'));
  drawerField('skKerf', 0, 20, set('kerf'));
  drawerField('skTrim', 0, 400, set('trim'));
  drawerField('skAdd', 0, 500, (v) => (doc.allowance = v));
}
function quoteTab(sum, plan) {
  const p = quoteParams();
  const input = ([k, label]) => `<label>${label}<input id="q_${k}" inputmode="decimal" value="${p[k] ? String(p[k]).replace('.', ',') : ''}" placeholder="0"></label>`;
  return `<div class="quote"><div class="qf">${QUOTE_FIELDS.map(input).join('')}<label>VAT<select id="q_vat">${[23, 8, 0].map((v) => `<option ${+p.vat === v ? 'selected' : ''} value="${v}">${v}%</option>`).join('')}</select></label><label class="chk"><input type="checkbox" id="q_waste" ${p.waste ? 'checked' : ''}> licz całe kupione pręty (z odpadem)</label></div><div>${quoteTable(quote(sum, plan, p))}<div class="row2"><button class="btn" id="qPrint">Drukuj ofertę</button></div></div></div>`;
}
function bindQuoteTab() {
  const set = (k) => (v) => {
    doc.quote = { ...quoteParams(), [k]: v };
    const { hours, extra, transport, wire, ...rates } = doc.quote;
    store.set('sp_stawki', JSON.stringify(rates));
  };
  for (const [k] of QUOTE_FIELDS) drawerField('q_' + k, 0, 1e6, set(k));
  $('q_vat').onchange = (e) => (set('vat')(+e.target.value), touched());
  $('q_waste').onchange = (e) => (set('waste')(e.target.checked), touched());
  $('qPrint').onclick = printQuote;
}
function printQuote() {
  if (demoBlock()) return;
  const sum = totals(doc);
  const q = quote(sum, stockPlan(sum.cl, stockOptions(), allowance()), quoteParams());
  if (!q.rows.length) return toast('Najpierw wpisz stawki.');
  const image = render2DImage(1400, 700);
  const zl = (v) => fmt(v, 2) + ' zł';
  const w = open('', '_blank');
  if (!w) return toast('Zezwól na wyskakujące okna.');
  // klient dostaje cenę końcową – bez kosztów własnych i narzutu
  w.document.write(`<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Oferta – ${esc(doc.name)}</title><style>@page{size:A4;margin:14mm}body{font:13px "Segoe UI",Arial;color:#171a1f;max-width:190mm;margin:20px auto}h1{font-size:24px;margin:0 0 4px}img{width:100%;border:1px solid #c9cfd7;margin:16px 0}table{width:100%;border-collapse:collapse}td{padding:7px 0;border-bottom:1px solid #dfe3e8}td:last-child{text-align:right}.sum td{font-size:18px;font-weight:700;border:0}button{position:fixed;top:12px;right:12px;padding:10px 16px}@media print{button{display:none}}</style></head><body><button onclick="print()">Drukuj / zapisz PDF</button><h1>Oferta: ${esc(doc.name)}</h1><div>${doc.client ? 'Dla: ' + esc(doc.client) + ' · ' : ''}${new Date().toLocaleDateString('pl-PL')}${doc.author ? ' · ' + esc(doc.author) : ''}</div><img src="${image.url}" alt=""><table><tr><td>Masa konstrukcji (teoretyczna)</td><td>${fmt(sum.kg, 1)} kg</td></tr><tr><td>Wartość netto</td><td>${zl(q.net)}</td></tr><tr><td>VAT ${q.params.vat}%</td><td>${zl(q.vat)}</td></tr><tr class="sum"><td>Do zapłaty</td><td>${zl(q.gross)}</td></tr></table></body></html>`);
  w.document.close();
}
function exportCSV() {
  if (demoBlock()) return;
  const sum = totals(doc);
  if (!sum.cl.length && !sum.sheets.length) return toast('Lista cięcia jest pusta.');
  download(toCSV(sum.cl, sum.sheets, stockPlan(sum.cl, stockOptions(), allowance())), fileName('-lista-ciecia.csv'), 'text/csv');
}
const fileName = (suffix) => (doc.name || 'projekt').replace(/[\\/:*?"<>|]/g, '_') + suffix;
const SHEET_CSS = `@page{size:A3 landscape;margin:8mm}*{box-sizing:border-box}body{font:12px "Segoe UI",Arial,sans-serif;margin:0;color:#171a1f;background:#d9dde2}.page{background:#fff;border:2px solid #171a1f;padding:8px;display:grid;grid-template-columns:minmax(0,3fr) minmax(0,1.45fr);gap:8px;width:404mm;min-height:280mm;margin:16px auto;break-after:page}.page:last-child{break-after:auto}
.draw{border:1px solid #171a1f;display:grid;place-items:center;position:relative;overflow:hidden}.draw>img{max-width:100%;max-height:270mm}.cap{position:absolute;left:8px;bottom:6px;font-size:10px;color:#4a535e;background:#fff;padding:0 3px}.side{display:flex;flex-direction:column;gap:8px;min-width:0}.iso{border:1px solid #171a1f;height:64mm;display:grid;place-items:center;position:relative;overflow:hidden}.iso>img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.iso .cap{z-index:1}.list{flex:1}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #6b7480;padding:3px 5px;text-align:left;font-size:11px}th{background:#eceff2;font-weight:600}small{font-size:9.5px;color:#4a535e}.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700}h3{margin:2px 0 8px;font-size:15px}h4{margin:10px 0 4px}
.cutCell{display:flex;align-items:center;gap:6px;white-space:nowrap}.piece{width:74px;height:15px}.piece polygon{fill:#eceff2;stroke:#171a1f;stroke-width:1.4}.pos{font-weight:700}.side th:nth-child(6),.side td:nth-child(6),.side th:nth-child(7),.side td:nth-child(7){display:none}.side tfoot td:nth-child(n){display:table-cell}.side tfoot td:nth-child(3),.side tfoot td:nth-child(4){display:none}.title td{font-size:12px}.title .big{font-size:18px;font-weight:700}.title .fine{font-size:10px}
.stock{break-inside:avoid;margin:0 0 14px}.stock header{display:flex;gap:18px;margin-bottom:4px}.barRow{display:grid;grid-template-columns:34px minmax(0,1fr) 170px;gap:8px;align-items:center;margin:3px 0}.barN{text-align:right;font-weight:700}.bar{display:flex;gap:2px;height:24px;border:1px solid #6b7480;background:repeating-linear-gradient(135deg,#d5dae0 0 2px,#fff 2px 7px)}.bar i{font-style:normal;background:#fff;border-right:1px solid #171a1f;display:flex;gap:6px;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap;font-size:11px;min-width:0}
.go{position:fixed;top:12px;right:12px;padding:11px 18px;font:600 14px "Segoe UI",Arial;background:#c94a08;color:#fff;border:0;border-radius:8px;cursor:pointer;z-index:2}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{background:#fff}.go{display:none}.page{margin:0;width:auto;min-height:0;height:279mm}}`;
/** Arkusz A3: rysunek z numerami pozycji, 3D, lista cięcia, tabelka; dalej ciąg listy i rozkrój prętów. */
function openSheet() {
  if (DEMO) toast('W wersji demo arkusz jest tylko podglądem. Druk i PDF są w pełnej wersji.');
  clearTimeout(rebuildTimer);
  v3.rebuild();
  const rev = REV.rev;
  const stamp = `Rewizja ${rev} · ${new Date().toLocaleString('pl-PL')}`;
  const drawing = render2DImage(1240, 1060, { marks: true });
  const iso = v3.snapshot();
  const sum = totals(doc);
  const weld = weldSummary(doc);
  const plan = stockPlan(sum.cl, stockOptions(), allowance());
  const FIRST = 11, NEXT = 27;
  const parts = [[0, Math.min(FIRST, sum.cl.length)]];
  for (let i = FIRST; i < sum.cl.length; i += NEXT) parts.push([i, Math.min(sum.cl.length, i + NEXT)]);
  // rozkrój dzielimy na strony po profilach, tak żeby żaden nie był ucięty
  const stockPages = [];
  let room = 0;
  for (const p of plan) {
    const size = p.layouts.length + 2;
    if (!stockPages.length || room + size > 30) {
      stockPages.push([]);
      room = 0;
    }
    stockPages.at(-1).push(p);
    room += size;
  }
  const pages = parts.length + stockPages.length;
  const w = open('', '_blank');
  if (!w) return toast('Zezwól na wyskakujące okna.');
  const title = (n) => `<table class="title"><tr><td colspan="2" class="big">${esc(doc.name || 'Projekt')}</td></tr><tr><td>Klient</td><td>${esc(doc.client || '—')}</td></tr><tr><td>Rysował</td><td>${esc(doc.author || '—')}</td></tr><tr><td>Data / rewizja</td><td>${stamp}</td></tr><tr><td>Masa teoretyczna</td><td><b>${fmt(sum.kg, 1)} kg</b></td></tr><tr><td>Materiał</td><td>Stal S235JR (o ile nie podano inaczej)</td></tr><tr><td>Arkusz</td><td>${n} / ${pages}</td></tr><tr><td colspan="2" class="fine">Wymiary w mm, rysunek nie w skali · ${APP} ${VERSION} · CCTVG Konrad Szewc</td></tr></table>`;
  const table = ([from, to]) => cutTable(sum.cl, { from, to, total: to === sum.cl.length, print: true }) + (to === sum.cl.length ? sheetTable(sum.sheets, { print: true }) : '');
  const page = (body, n) => `<div class="page"><div>${body}</div><div class="side"><div class="list"></div>${title(n)}</div></div>`;
  const more = parts.slice(1).map((p, i) => page(`<h3>Lista cięcia, pozycje ${p[0] + 1}–${p[1]}</h3>${table(p)}`, i + 2));
  const stock = stockPages.map((list, i) => page(`<h3>Rozkrój prętów</h3>${stockView(list)}`, parts.length + i + 1));
  w.document.write(
    `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${esc(doc.name)} – arkusz</title><style>${SHEET_CSS}${DEMO ? '.draw:after{content:"DEMO";position:absolute;font:800 160px Arial;color:rgba(0,0,0,.07);transform:rotate(-20deg)}' : ''}</style></head><body><button class="go" onclick="print()">Drukuj / zapisz PDF</button><div class="page sheet" data-rev="${rev}"><div class="draw"><img src="${drawing.url}" alt=""><span class="cap">Rysunek 2D · numery w kółkach = pozycje na liście cięcia</span></div><div class="side"><div class="iso"><img src="${iso}" alt=""><span class="cap">Model 3D</span></div><div class="list">${table(parts[0])}${parts.length > 1 ? '<p><b>Ciąg dalszy listy na następnym arkuszu.</b></p>' : ''}<p>Długości po dłuższym boku. Spoiny: ${weld.count} szt., ${fmt(weld.lengthMm / 1e3, 2)} m. Malowanie: ${fmt(sum.paint, 2)} m².</p></div>${title(1)}</div></div>${more.join('')}${stock.join('')}</body></html>`,
  );
  w.document.close();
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
      .join('')}</div><p class="muted">Bieżący projekt z niezapisanymi zmianami można przywrócić z menu Plik.</p>`,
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
var ACT = {},
  TABS = {
    szkic: ['Rysuj', [['t', 'select', 'Zaznacz'], ['t', 'beam', 'Belka'], ['t', 'line', 'Linia'], ['t', 'rect', 'Prostokąt'], ['a', 'toframe', 'Zamień na ramę'], ['t', 'circle', 'Okrąg / otwór'], ['t', 'text', 'Tekst'], ['a', 'sketch', 'Ze zdjęcia']]],
    zmien: ['Zmień', [['t', 'move', 'Przesuń'], ['a', 'duplicate', 'Kopiuj'], ['a', 'array', 'Szyk'], ['a', 'rotate', 'Obróć'], ['a', 'mirror', 'Lustro'], ['a', 'split', 'Podziel'], ['t', 'fillet', 'Zaokrąglij'], ['a', 'secrot', 'Obróć przekrój']]],
    rama: ['Rama i tralki', [['a', 'builder', 'Kreator'], ['t', 'frame', 'Rama'], ['t', 'beam', 'Belka'], ['t', 'tralki', 'Tralki w ramę'], ['t', 'sheet', 'Blacha w ramę'], ['t', 'angle', 'Kąt połączenia'], ['snap']]],
    kowal: ['Kowalstwo', [['t', 'arc3', 'Łuk 3 punkty'], ['a', 'arcR', 'Łuk z R'], ['a', 'semi', 'Półokrąg'], ['a', 'parab', 'Parabola'], ['a', 'wave', 'Fala'], ['a', 'volC', 'Woluta C'], ['a', 'volS', 'Woluta S'], ['a', 'art', 'Ornamenty'], ['a', 'artExamples', 'Wzornik'], ['a', 'curves', 'Wzornik łuków'], ['a', 'mylib', 'Do biblioteki']]],
    blacha: ['Blacha', [['t', 'plate', 'Blacha'], ['t', 'circle', 'Otwór'], ['t', 'sheet', 'Wypełnij ramę'], ['a', 'dxfPlates', 'DXF na laser'], ['snap']]],
    wym: ['Wymiary i spoiny', [['t', 'dim', 'Wymiar'], ['t', 'angle', 'Kąt'], ['t', 'weld', 'Spoina'], ['a', 'marks', 'Numery pozycji'], ['a', 'span', 'Podział rozpiętości']]],
    lista: ['Zestawienie', [['a', 'cut', 'Lista cięcia'], ['a', 'stock', 'Rozkrój prętów'], ['a', 'quote', 'Wycena'], ['a', 'sheet', 'Arkusz A3'], ['a', 'dxf', 'DXF']]],
  };
/** Ikona narzędzia jest już przy lewym pasku lub w „Więcej” – bierzemy tę samą. */
const toolIcon = (tool) => document.querySelector(`[data-tool="${tool}"] svg`)?.outerHTML || '';
function snapSelect(n) {
  return `<label class="snapsel">Przyciąganie <select id="${n}">${SNAP_MODES.map(([t, e]) => `<option value="${t}" ${st.snapMode === t ? 'selected' : ''}>${e}</option>`).join('')}</select></label>`;
}
function setTab(n) {
  st.tab = n;
  renderRibbon();
  if (n === 'lista' && !drawerOpen()) openCutList('lista');
}
function renderRibbon() {
  let n = $('ribbon');
  if (n) {
    n.innerHTML = `<div class="tabs" role="tablist">${Object.entries(TABS)
      .map(([t, [e]]) => `<button type="button" role="tab" class="tab ${st.tab === t ? 'on' : ''}" data-tab="${t}">${e}</button>`)
      .join(
        '',
      )}</div><div class="ctx">${TABS[st.tab][1].map(([t, e, i]) => (t === 'snap' ? snapSelect('snapRib') : `<button type="button" class="rb ${(t === 't' && st.tool === e) || (e === 'marks' && st.marks) ? 'on' : ''}" data-${t === 't' ? 'rt' : 'ra'}="${e}">${t === 't' ? toolIcon(e) : icon(e)}${i}</button>`)).join('')}</div>`;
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
       ['semi', 'Półokrąg', curveIcon('arc', 16)],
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
  $('drX').onclick = () => openCutList();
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
  setPro(store.get('sp_pro') === '1');
}
function exportDXF() {
  if (demoBlock()) return;
  download(toDXF(doc), fileName('.dxf'), 'application/dxf');
  toast('Zapisano DXF w milimetrach. Każdy rodzaj elementu jest na osobnej warstwie.');
}
function exportPlates() {
  if (demoBlock()) return;
  if (!doc.entities.some((e) => (e.type === 'rect' && e.plate) || (e.type === 'infill' && e.kind === 'blacha'))) return toast('W projekcie nie ma blach.');
  download(toDXF(doc, { only: 'blachy' }), fileName('-blachy.dxf'), 'application/dxf');
  toast('Zapisano DXF z konturami blach i otworami – do lasera lub plazmy.');
}
function exportPNG() {
  if (demoBlock()) return;
  let n = render2DImage(2400, 1600);
  download(dataURLtoBlob(n.url), fileName('.png'));
}
function export3D() {
  demoBlock() || download(dataURLtoBlob(v3.snapshot()), fileName('-3d.png'));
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
function showDialog(title, html, size = '') {
  $('dlg').className = size;
  $('dlgT').textContent = title;
  $('dlgB').innerHTML = html;
  if (!$('dlg').open) $('dlg').showModal();
}
/**
 * Małe okno z polami zamiast systemowych okienek „prompt”.
 * Zwraca wartości albo null po anulowaniu.
 */
function askForm(title, fields, { ok = 'Zapisz', hint: text = '' } = {}) {
  return new Promise((resolve) => {
    showDialog(title, `<form class="form" novalidate>${text ? `<p class="hintline">${esc(text)}</p>` : ''}${fields.map((f) => `<label>${esc(f.label)}<input name="${f.k}" ${f.num ? 'inputmode="decimal"' : ''} value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}" autocomplete="off"></label>`).join('')}<div class="row2"><button type="button" class="btn ghost" data-no>Anuluj</button><button class="btn">${esc(ok)}</button></div></form>`, 'small');
    const form = $('dlgB').querySelector('form');
    let result = null;
    form.elements[0].select();
    form.querySelector('[data-no]').onclick = closeDialog;
    form.onsubmit = (e) => {
      e.preventDefault();
      const out = {};
      for (const f of fields) {
        const input = form.elements[f.k];
        if (!f.num) {
          out[f.k] = input.value.trim();
          continue;
        }
        const v = parseNum(input.value);
        const bad = !Number.isFinite(v) ? 'Podaj liczbę.' : f.int && !Number.isInteger(v) ? 'Podaj liczbę całkowitą.' : v < (f.min ?? -1e6) || v > (f.max ?? 1e6) ? `Zakres ${f.min ?? -1e6}–${f.max ?? 1e6}.` : '';
        if (bad) {
          input.dataset.orig = input.value;
          fieldError(input, bad);
          return input.focus();
        }
        out[f.k] = v;
      }
      result = out;
      closeDialog();
    };
    $('dlg').addEventListener('close', () => resolve(result), { once: true });
  });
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
      ortho: 'Kąty proste',
    }[n] + (st[n] ? ': włączone' : ': wyłączone'),
    1200,
  );
  draw();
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
  // 429, 5xx lub odpowiedź bez pola „valid” to kłopot serwera albo sieci, a nie odmowa licencji
  if (t.status >= 500 || t.status === 429 || t.status === 408 || typeof e.valid !== 'boolean') throw Error('server');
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
async function newProject() {
  const v = await askForm('Nowy projekt', [{ k: 'name', label: 'Nazwa', value: 'Nowy projekt' }, { k: 'client', label: 'Klient', value: '' }], { ok: 'Utwórz' });
  if (v && replaceDoc({ ...blankDoc(), name: v.name || 'Nowy projekt', client: v.client, author: doc.author || store.get('sp_autor') || '' })) {
    showWelcome(false);
    setTool('frame');
  }
}
async function editInfo() {
  const v = await askForm('Opis projektu', [{ k: 'name', label: 'Nazwa projektu', value: doc.name }, { k: 'client', label: 'Klient', value: doc.client }, { k: 'author', label: 'Rysował', value: doc.author }], { hint: 'Te dane trafiają do tabelki na arkuszu A3 i na ofertę.' });
  if (!v) return;
  Object.assign(doc, v, { name: v.name || 'Nowy projekt' });
  if (v.author) store.set('sp_autor', v.author);
  touched();
}
function zoomBy(k) {
  st.view.s = Math.max(0.002, Math.min(40, st.view.s * k));
  draw();
}

/* Kreator konstrukcji z podglądem na żywo */
const builderState = { kind: 'rama', params: {} };
function openBuilder(kind = builderState.kind) {
  builderState.kind = kind;
  const params = (builderState.params[kind] ||= builderDefaults(kind));
  const def = BUILDERS[kind];
  const visible = def.fields.filter((f) => !f.when || f.when(params));
  const control = (f) => {
    if (f.type === 'profile') return `<label>${f.label}</label><button type="button" class="profBtn" data-kp="${f.k}">${secSvg(byId(params[f.k]))}<span><b>${esc(byId(params[f.k]).name)}</b><small>${esc(byId(params[f.k]).group)}</small></span><i>▾</i></button>`;
    if (f.type === 'select') return `<label>${f.label}<select data-k="${f.k}">${f.options.map(([v, l]) => `<option value="${v}" ${params[f.k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    if (f.type === 'check') return `<label class="chk"><input type="checkbox" data-k="${f.k}" ${params[f.k] ? 'checked' : ''}> ${f.label}</label>`;
    return `<label>${f.label}<input data-k="${f.k}" inputmode="decimal" value="${Number.isFinite(params[f.k]) ? params[f.k] : ''}"></label>`;
  };
  showDialog(
    'Kreator konstrukcji',
    `<div class="kb"><div class="kbList">${Object.entries(BUILDERS).map(([k, b]) => `<button type="button" data-kind="${k}" class="${k === kind ? 'on' : ''}">${b.name}</button>`).join('')}</div><div class="kbF">${visible.map(control).join('')}</div><div><div class="kbP"><canvas></canvas><p></p></div><div class="row2"><button type="button" class="btn ghost" data-new>Wstaw do nowego projektu</button><button type="button" class="btn" data-add>Wstaw do rysunku</button></div></div></div>`,
    'wide',
  );
  const box = $('dlgB');
  let result;
  const refresh = () => {
    result = build(kind, params);
    const note = box.querySelector('.kbP p');
    note.className = result.ok ? '' : 'err';
    if (result.ok) {
      const sum = totals({ entities: result.entities });
      note.textContent = `${sum.cl.reduce((n, r) => n + r.qty, 0)} elementów · ${fmt(sum.kg, 1)} kg. ${def.info}`;
    } else note.textContent = result.error;
    box.querySelectorAll('[data-k]').forEach((el) => el.classList.toggle('bad', !result.ok && el.dataset.k === result.field));
    box.querySelectorAll('[data-add],[data-new]').forEach((b) => (b.disabled = !result.ok));
    if (result.ok) previewOn(box.querySelector('.kbP canvas'), result.entities);
  };
  box.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => openBuilder(b.dataset.kind)));
  box.querySelectorAll('[data-k]').forEach((el) => {
    const f = def.fields.find((x) => x.k === el.dataset.k);
    const read = () => (params[f.k] = f.type === 'check' ? el.checked : f.type === 'select' ? el.value : parseNum(el.value));
    el.oninput = () => {
      read();
      refresh();
    };
    // zmiana mogła odsłonić lub ukryć inne pola
    el.onchange = () => {
      read();
      const now = def.fields.filter((x) => !x.when || x.when(params));
      if (now.length !== visible.length || now.some((x, i) => x !== visible[i])) openBuilder(kind);
    };
  });
  box.querySelectorAll('[data-kp]').forEach(
    (b) =>
      (b.onclick = () => {
        pickProfile(params[b.dataset.kp], (id) => {
          if (id) params[b.dataset.kp] = id;
          setTimeout(() => openBuilder(kind));
        });
        $('dlg').className = '';
      }),
  );
  const insert = (fresh) => {
    if (!result?.ok) return;
    closeDialog();
    if (fresh) {
      if (!replaceDoc({ ...blankDoc(), name: result.name, author: doc.author || store.get('sp_autor') || '' })) return;
    } else snapshot();
    let list = result.entities;
    const now = fresh ? null : bbox(doc.entities);
    // obok istniejącego rysunku, nie na nim
    if (now) list = list.map((e) => translate(e, now.x1 + 600 - bbox(list).x0, 0));
    doc.entities.push(...list);
    if (fresh) REV.edit();
    showWelcome(false);
    setTool('select');
    st.sel = new Set();
    v3.refit();
    changed();
    selChanged();
    fit();
    toast(`${result.name}: gotowe. Każdy element można dalej zmieniać.`);
  };
  box.querySelector('[data-add]').onclick = () => insert(false);
  box.querySelector('[data-new]').onclick = () => insert(true);
  requestAnimationFrame(refresh);
}
/** Rysuje dowolne elementy na podanym płótnie tym samym kodem co główny rysunek. */
function previewOn(canvas, entities, w = canvas.clientWidth, h = canvas.clientHeight, pad = 35) {
  if (!w || !h) return;
  const keep = { doc, W, H, DPR, cx, view: { ...st.view }, sel: st.sel, grid: st.grid, tool: st.tool, pts: st.pts, under: underlayImg, box: st.box, draft: st.draft, marks: st.marks, snapPt: st.snapPt };
  canvas.width = w * 2;
  canvas.height = h * 2;
  try {
    doc = { ...blankDoc(), entities };
    [W, H, DPR] = [w, h, 2];
    cx = canvas.getContext('2d');
    underlayImg = null;
    Object.assign(st, { sel: new Set(), grid: false, tool: 'select', pts: [], box: null, draft: null, marks: false, snapPt: null });
    const b = bbox(entities);
    Object.assign(st.view, { rot: 0, ox: (b.x0 + b.x1) / 2, oy: (b.y0 + b.y1) / 2, s: Math.min((w - 2 * pad) / Math.max(1, b.x1 - b.x0), (h - 2 * pad) / Math.max(1, b.y1 - b.y0)) });
    draw(true);
  } finally {
    ({ doc, W, H, DPR, cx } = keep);
    underlayImg = keep.under;
    Object.assign(st.view, keep.view);
    Object.assign(st, { sel: keep.sel, grid: keep.grid, tool: keep.tool, pts: keep.pts, box: keep.box, draft: keep.draft, marks: keep.marks, snapPt: keep.snapPt });
  }
}

var NEWS = [
  ['find', 'Szukaj wszystkiego', 'Ctrl+K i wpisz, czego potrzebujesz: „tralki”, „wycena”, „40x40”.'],
  ['', `${PROFILES.length} profili`, 'HEM, HEAA, IPE A i O, ceowniki z odgięciem, teowniki z połówek, nierdzewka i aluminium.'],
  ['', 'Ostatnie projekty', '12 ostatnich projektów z podglądem. Kopia powstaje chwilę po każdej zmianie.'],
  ['', 'Płynna praca na dużych projektach', 'Przy 1500 belkach ruch myszy jest ok. 100 razy szybszy.'],
];
const welcomeOnStart = () => store.get('sp_powitanie') !== '0';
function openNews() {
  store.set('sp_nowosci', VERSION);
  showDialog(`Co nowego w ${VERSION}`, `<div class="news">${NEWS.map(([, name, text]) => `<div><b>${name}</b><span>${text}</span></div>`).join('')}</div>`, 'small');
}
/** Rama spawana na ekranie powitalnym. Rysuje się raz, przy uruchomieniu programu. */
const weldArt = (play) => `<svg class="weldArt${play ? ' play' : ''}" viewBox="0 0 260 150" aria-hidden="true">
 <g class="steel"><path d="M20 20H240V130H20z"/><path d="M34 34H226V116H34z"/><path d="M20 20l14 14M240 20l-14 14M20 130l14-14M240 130l-14-14"/>${[66, 98, 130, 162, 194].map((x) => `<path d="M${x - 3} 34V116M${x + 3} 34V116"/>`).join('')}</g>
 <path class="bead" pathLength="100" d="M34 116H226"/><g class="spark"><circle r="9"/><circle r="3.5"/><path d="M0-6V-18M7-5L15-13M-7-5L-15-13M10 1L20-2M-10 1L-20-2"/></g></svg>`;
let welcomeTurn = 0;
async function showWelcome(on, starting = false) {
  const w = $('welcome'), turn = ++welcomeTurn;
  w.hidden = !on;
  if (!on) return;
  st.tool === 'select' || setTool('select');
  const cards = [
    ['builder', 'builder', 'Kreator', 'Brama, balustrada, rama z wymiarów'],
    ['new', 'new', 'Pusty rysunek', 'Od zera, krok po kroku'],
    ['sketch', 'sketch', 'Ze zdjęcia szkicu', 'Program odczyta linie z kartki'],
    ['open', 'open', 'Otwórz plik', 'Projekt .cctvgw z dysku'],
    ['sample', 'sample', 'Przykłady', 'Gotowe projekty do przerobienia'],
    ['artExamples', 'art', 'Kowalstwo', 'Ornamenty i ozdobne przęsła'],
  ];
  const work = doc.entities.length > 0, hour = new Date().getHours(), who = (doc.author || store.get('sp_autor') || '').trim().split(/\s+/)[0];
  const hello = `${hour >= 18 || hour < 4 ? 'Dobry wieczór' : 'Dzień dobry'}${who ? `, ${esc(who)}` : ''}`;
  const unseen = store.get('sp_nowosci') !== VERSION;
  const elements = (n) => `${n} el.`;
  const picture = (src) => (src ? `<img src="${src}" alt="">` : '<i></i>');
  w.innerHTML = `<div class="wel">
   <header class="welH"><div><h1>${hello}</h1><p>Narysuj konstrukcję, a lista cięcia, rozkrój prętów i wycena policzą się same.</p>
    <div class="row2">${work ? '<button type="button" class="btn big" data-close>Wróć do rysunku</button>' : '<button type="button" class="btn big" data-w="builder">Zacznij od kreatora</button>'}${DEMO && window.startDemo ? '<button class="btn ghost big" type="button" data-tour>Pokaż na żywo</button>' : '<button type="button" class="btn ghost big" data-w="find">Szukaj <kbd>Ctrl+K</kbd></button>'}</div></div>${weldArt(starting)}</header>
   <section id="welRecent"${work ? '' : ' hidden'}></section>
   <section><h2>Zacznij nowy</h2><div class="welG">${cards.map(([act, ic, name, text]) => `<button type="button" data-w="${act}">${icon(ic)}<span><b>${name}</b><small>${text}</small></span></button>`).join('')}</div></section>
   ${unseen ? `<section class="welN"><h2>Nowe w ${VERSION}<button type="button" class="link" data-seen>Ukryj</button></h2><div>${NEWS.map(([act, name, text]) => `<div><b>${name}</b><span>${text}</span></div>`).join('')}</div></section>` : ''}
   <footer class="welF"><span>${DEMO ? 'Wersja demo: wszystko działa, zapis i eksport są w pełnej wersji.' : 'Praca zapisuje się sama na tym komputerze.'}</span>${DEMO ? '<button class="btn ghost" type="button" data-close>Zamknij</button>' : `<label class="chk"><input type="checkbox" id="welStart" ${welcomeOnStart() ? 'checked' : ''}> Pokazuj przy uruchomieniu</label>`}</footer></div>`;
  w.scrollTop = 0;
  w.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => ACT[b.dataset.w]()));
  w.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => showWelcome(false)));
  const seen = w.querySelector('[data-seen]');
  if (seen)
    seen.onclick = () => {
      store.set('sp_nowosci', VERSION);
      w.querySelector('.welN').remove();
    };
  const box = $('welStart');
  if (box) box.onchange = () => store.set('sp_powitanie', box.checked ? '1' : '0');
  const tour = w.querySelector('[data-tour]');
  if (tour)
    tour.onclick = () => {
      showWelcome(false);
      window.startDemo();
    };
  if (DEMO) return void ($('welRecent').hidden = true);
  const fill = (rows) => {
    const list = rows.filter((r) => r.id !== projectId || !work).slice(0, work ? 5 : 6), part = $('welRecent');
    part.hidden = !work && !list.length;
    const now = work ? `<div class="welP now"><button type="button" data-close>${picture(thumbnail(doc.entities))}<b>${esc(doc.name)}</b><small>otwarty teraz · ${elements(doc.entities.length)}</small></button></div>` : '';
    part.innerHTML = `<h2>Ostatnie projekty</h2><div class="welR">${now}${list.map((r, i) => `<div class="welP"><button type="button" data-open="${i}">${picture(r.thumb)}<b>${esc(r.name)}</b><small>${ago(r.at)} · ${elements(r.count)}${r.client ? ` · ${esc(r.client)}` : ''}</small></button><button type="button" class="rm" data-rm="${i}" title="Usuń z listy" aria-label="Usuń z listy: ${esc(r.name)}">×</button></div>`).join('')}</div>`;
    part.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => showWelcome(false)));
    part.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openRecent(list[b.dataset.open])));
    part.querySelectorAll('[data-rm]').forEach(
      (b) =>
        (b.onclick = async () => {
          const r = list[b.dataset.rm];
          if (!confirm(`Usunąć „${r.name}” z listy?\n\nZniknie kopia z tego programu. Plik .cctvgw, jeśli go zapisałeś, zostaje na dysku.`)) return;
          await removeRecent(r.id);
          fill(await listRecent());
        }),
    );
  };
  if (work) fill([]);
  const rows = await listRecent();
  if (turn === welcomeTurn) fill(rows);
}

/** Szukaj (Ctrl+K): narzędzia, polecenia, konstrukcje z kreatora i profile w jednym miejscu. */
function finderItems() {
  const tool = (id, words = '') => ({ name: TOOLS[id][0], words: `rysuj narzędzie ${words}`, key: TOOLS[id][1], ic: toolIcon(id), run: () => (id === 'ornament' ? openOrnaments() : setTool(id)) });
  const act = (id, name, words = '', key = '', ic = id) => ({ name, words, key, ic: icon(ic), run: () => ACT[id]() });
  return [
    tool('frame', 'prostokąt profil krata'), tool('beam', 'profil pręt rura słupek'), tool('tralki', 'szczeble pręty wypełnienie balustrada'), tool('dim', 'zwymiaruj długość odległość'), tool('weld', 'spaw spawanie'),
    act('cut', 'Lista cięcia', 'zestawienie pozycje długości materiał'), act('quote', 'Wycena', 'koszt cena oferta kosztorys pieniądze'), act('stock', 'Rozkrój prętów', 'cięcie sztangi ile kupić odpad'),
    act('sheet', 'Drukuj arkusz A3', 'pdf wydruk rysunek', 'Ctrl+P'), act('save', 'Zapisz projekt', 'plik', 'Ctrl+S'),
    tool('select', 'wskaż'), tool('plate', 'płyta arkusz'), tool('circle', 'okrąg wiercenie śruba średnica'), tool('arc3', 'gięcie'), tool('line', 'odcinek'), tool('rect', ''), tool('curve', 'parabola półokrąg gięty profil'), tool('ornament', 'spirala woluta ozdoby'), tool('sheet', 'wypełnienie'), tool('text', 'napis opis'), tool('angle', 'zmierz'), tool('fillet', 'promień narożnik'), tool('move', 'przestaw'),
    ...Object.entries(BUILDERS).map(([k, b]) => ({ name: `Kreator: ${b.name}`, words: `${b.info} konstrukcja`, ic: icon('builder'), run: () => openBuilder(k) })),
    act('new', 'Nowy projekt', 'pusty rysunek'), act('open', 'Otwórz projekt', 'plik wczytaj', 'Ctrl+O'), act('info', 'Nazwa, klient, autor', 'opis projektu tabelka'), act('sketch', 'Rysunek ze zdjęcia szkicu', 'kartka foto skan'), act('sample', 'Przykłady', 'wzory gotowe'), act('artExamples', 'Wzornik kowalski', 'ornamenty przęsła'), act('welcome', 'Ekran startowy', 'ostatnie projekty powitalny'),
    act('dxf', 'Eksport DXF', 'cad zapis rysunek'), act('dxfPlates', 'DXF blach na laser', 'plazma wypalanie'), act('csv', 'Lista cięcia do Excela', 'csv eksport', '', 'cut'), act('png', 'Obraz rysunku PNG', 'zdjęcie eksport'), act('png3d', 'Obraz modelu 3D PNG', 'zdjęcie eksport', '', 'png'),
    act('duplicate', 'Kopiuj zaznaczone', 'powiel', 'Ctrl+D'), act('array', 'Szyk', 'powtórz kolumny rzędy'), act('rotate', 'Obróć zaznaczone', 'kąt'), act('mirror', 'Lustro', 'odbicie symetria'), act('split', 'Podziel w przecięciach', 'rozetnij'), act('secrot', 'Obróć przekrój o 90°', 'profil'), act('toframe', 'Zamień prostokąt na ramę', ''),
    act('marks', 'Numery pozycji', 'oznaczenia kółka'), act('span', 'Podział rozpiętości', 'rozstaw kalkulator'), act('fit', 'Dopasuj widok', 'zoom całość', 'F', 'span'), act('theme', 'Motyw jasny lub ciemny', 'kolory wygląd noc', '', 'info'), act('help', 'Skróty klawiszowe', 'pomoc klawisze', '', 'info'), act('news', 'Co nowego', 'wersja zmiany', '', 'info'),
  ];
}
let finderProfiles = null;
function openFinder() {
  const items = finderItems();
  finderProfiles ||= PROFILES.map((p) => ({ name: p.name, words: `${p.group} ${p.kind}`, profile: p }));
  showDialog('Szukaj', '<input id="fnQ" type="text" placeholder="np. tralki, wycena, brama, 40x40x3" autocomplete="off" aria-label="Szukaj" role="combobox" aria-expanded="true" aria-controls="fnL"><div id="fnL" role="listbox"></div>', 'small finder');
  const input = $('fnQ'), box = $('fnL');
  let list = [], at = 0;
  const mark = () => {
    box.querySelectorAll('button').forEach((b, i) => (b.classList.toggle('on', i === at), b.setAttribute('aria-selected', i === at)));
    box.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  const go = (item) => {
    if (!item) return;
    closeDialog();
    showWelcome(false);
    if (item.profile) {
      st.profile = item.profile.id;
      store.set('sp_profile', st.profile);
      setTool('beam');
      toast(`Belka z profilu ${item.profile.name}`);
    } else item.run();
  };
  const show = () => {
    const q = input.value.trim(), commands = search(items, q, q ? 8 : 10);
    // profile dopiero po wpisaniu czegoś – jest ich kilkaset
    list = [...commands, ...(q.length > 1 ? search(finderProfiles, q, 14 - commands.length) : [])];
    at = 0;
    box.innerHTML = list.length
      ? list.map((x, i) => `<button type="button" role="option" tabindex="-1" data-i="${i}">${x.profile ? secSvg(x.profile, 22) : x.ic || '<i></i>'}<span>${esc(x.name)}${x.profile ? `<small>${esc(x.profile.group)}</small>` : ''}</span>${x.key ? `<kbd>${x.key}</kbd>` : ''}</button>`).join('')
      : `<p class="muted">Nic nie pasuje do „${esc(q)}”. Spróbuj krócej, np. „rama” albo „40x20”.</p>`;
    mark();
  };
  input.oninput = show;
  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.length) at = (at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
      mark();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(list[at]);
    }
  };
  box.onclick = (e) => {
    const b = e.target.closest('[data-i]');
    if (b) go(list[b.dataset.i]);
  };
  show();
  input.focus();
}
/** Menu z paska: jedno otwarte naraz, zamyka się po wyborze, kliknięciu obok i Esc. */
function bindMenus() {
  const menus = [...document.querySelectorAll('details.menu')];
  const close = (except) => menus.forEach((m) => m !== except && (m.open = false));
  menus.forEach((m) => m.addEventListener('toggle', () => m.open && close(m)));
  addEventListener('pointerdown', (e) => close(e.target.closest('details.menu')));
  menus.forEach((m) => m.querySelector('.pop').addEventListener('click', () => close()));
  addEventListener('keydown', (e) => e.key === 'Escape' && close(), true);
}
/** Podpowiedzi lewego paska – poza paskiem, żeby nie obcinało ich przewijanie. */
function bindTips() {
  let tip = null;
  const hide = () => (tip?.remove(), (tip = null));
  document.querySelectorAll('#left [data-tip]').forEach((b) => {
    b.addEventListener('pointerenter', () => {
      hide();
      const r = b.getBoundingClientRect();
      tip = document.createElement('div');
      tip.id = 'tip';
      tip.textContent = b.dataset.tip;
      tip.style.left = r.right + 8 + 'px';
      tip.style.top = r.top + 4 + 'px';
      document.body.append(tip);
    });
    b.addEventListener('pointerleave', hide);
    b.addEventListener('click', hide);
  });
}
/** „Wszystkie narzędzia”: dodatkowy pasek z zakładkami i opcje dla wprawnych. Domyślnie ukryte. */
function setPro(on) {
  document.body.classList.toggle('pro', on);
  store.set('sp_pro', on ? '1' : '0');
  $('proBtn').querySelector('span').textContent = on ? 'Ukryj pasek wszystkich narzędzi' : 'Pokaż pasek wszystkich narzędzi';
  if (!on) document.body.classList.remove('libon');
  setTimeout(() => {
    resize();
    v3.resize();
  }, 30);
}
function bindMore() {
  const box = $('more'), button = $('moreBtn');
  const show = (on) => {
    box.hidden = !on;
    button.setAttribute('aria-expanded', on);
    button.classList.toggle('open', on);
  };
  button.onclick = () => show(box.hidden);
  box.addEventListener('click', (e) => e.target.closest('button') && show(false));
  addEventListener('pointerdown', (e) => !e.target.closest('#more,#moreBtn') && show(false));
  addEventListener('keydown', (e) => e.key === 'Escape' && show(false), true);
  $('proBtn').onclick = () => setPro(!document.body.classList.contains('pro'));
  $('gEnd').onclick = () => setTool('select');
}
function bindUI() {
  bindMore();
  document.querySelectorAll('[data-ic]').forEach((i) => (i.innerHTML = icon(i.dataset.ic)));
  document.querySelectorAll('[data-dr]').forEach((b) => (b.onclick = () => ((st.drTab = b.dataset.dr), renderCutList())));
  bindMenus();
  bindTips();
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
    new: newProject,
    open: openFile,
    save: saveFile,
    undo: undo,
    redo: redo,
    cut: () => openCutList(),
    stock: () => openCutList('rozkroj'),
    quote: () => openCutList('wycena'),
    csv: exportCSV,
    dxfPlates: exportPlates,
    builder: () => openBuilder(),
    welcome: () => showWelcome(true),
    find: openFinder,
    news: openNews,
    duplicate: duplicateSel,
    array: arraySel,
    rotate: rotateSel,
    split: splitSel,
    toframe: rectsToFrames,
    marks: () => {
      st.marks = !st.marks;
      renderRibbon();
      draw();
      toast(st.marks ? 'Numery pozycji z listy cięcia są widoczne na rysunku.' : 'Numery pozycji ukryte.', 1600);
    },
    zoomIn: () => zoomBy(1.25),
    zoomOut: () => zoomBy(0.8),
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
    info: editInfo,
    underOp: () => {
      if (!doc.underlay) return toast('Brak podkładu – wczytaj zdjęcie szkicu');
      doc.underlay = { ...doc.underlay, opacity: doc.underlay.opacity > 0.3 ? 0.15 : doc.underlay.opacity > 0.1 ? 0 : 0.45 };
      REV.edit();
      updateTitle();
      draw();
    },
    underDel: () => {
      if (doc.underlay) {
        snapshot();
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
const keyList = (rows) => `<dl>${rows.map(([k, t]) => `<dt>${k.split(' ').map((x) => (x === '/' ? '/' : `<kbd>${x.replace('<', '&lt;')}</kbd>`)).join(' ')}</dt><dd>${t}</dd>`).join('')}</dl>`;
const HELP = `<div class="keys"><div><h4>Rysowanie</h4>${keyList([['E', 'rama z profilu'], ['B', 'belka z profilu'], ['L', 'linia'], ['P', 'prostokąt'], ['K', 'blacha'], ['O', 'okrąg lub otwór'], ['U', 'profil gięty'], ['N', 'łuk przez 3 punkty'], ['I', 'kowalstwo'], ['J / H', 'tralki / blacha w ramę'], ['Z', 'zaokrąglenie narożnika']])}<h4>Opis</h4>${keyList([['W', 'wymiar'], ['A', 'kąt'], ['S', 'spoina'], ['T', 'tekst']])}<h4>Wpisywanie wymiarów</h4>${keyList([['1200', 'długość w stronę kursora'], ['500<45', '500 mm pod kątem 45°'], ['<30', 'zablokuj kierunek 30°'], ['@300;200', 'przesunięcie o X;Y'], ['600×400', 'rama, blacha: szer. × wys.']])}</div><div><h4>Edycja</h4>${keyList([['V', 'zaznacz'], ['M', 'przesuń'], ['↑ ↓ ← →', 'przesuń zaznaczone o 1 mm, z Shift o 10 mm'], ['Ctrl+C / Ctrl+V', 'kopiuj i wklej przy kursorze'], ['Ctrl+D', 'powiel'], ['Ctrl+A', 'zaznacz wszystko'], ['Delete', 'usuń'], ['Ctrl+Z / Ctrl+Y', 'cofnij i ponów'], ['Esc', 'przerwij'], ['Tab', 'następny punkt przyciągania']])}<h4>Widok</h4>${keyList([['F', 'dopasuj do okna'], ['1 / 2 / 3', '2D, 3D, oba'], ['R', 'obróć rysunek o 90°'], ['Shift', 'podczas rysowania: kąty co 45°'], ['F8', 'kąty proste'], ['F3', 'przyciąganie'], ['G', 'siatka']])}<p class="muted">Kółko myszy przybliża, prawy przycisk przesuwa, Ctrl + kółko obraca rysunek. W 3D lewy przycisk obraca model.</p><h4>Plik</h4>${keyList([['Ctrl+K', 'szukaj polecenia lub profilu'], ['Ctrl+S', 'zapisz'], ['Ctrl+O', 'otwórz'], ['Ctrl+P', 'arkusz A3']])}</div></div><p class="muted">CCTVG Spawacz CAD ${VERSION} · konradszewcctvg.org · pomoc: 731 263 588</p>`;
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
    if (n.empty || !welcomeOnStart()) toast(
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
  } else loadDoc(blankDoc());
  renderRibbon();
  renderLib();
  renderSnapBar();
  setTool('select');
  setMode('split');
  if (n.state !== 'corrupt' && (!doc.entities.length || welcomeOnStart())) showWelcome(true, true);
  setTimeout(() => {
    fit();
    v3.refit();
    v3.rebuild();
  }, 80);
  $('t_grid').classList.add('on');
  $('t_snap').classList.add('on');
  // Zaraz po szybkim ponownym uruchomieniu przeglądarka potrafi pokazać stary auto-zapis albo żaden.
  // Ostatnie projekty są w osobnej bazie: gdy tam jest nowsza kopia, bierzemy ją.
  if (!DEMO && n.state !== 'corrupt') {
    blankStart = n.state === 'none';
    const rev = REV.rev, savedAt = Number(store.get('sp_autosave_czas')) || 0;
    listRecent().then(([last]) => {
      if (!last || REV.rev !== rev || (!blankStart && !(savedAt && last.at > savedAt + 1000))) return;
      const read = readAutosave(last.data, { blankDoc });
      if (read.state !== 'valid') return;
      const open = !$('welcome').hidden;
      loadDoc(read.doc, !last.dirty);
      setProjectId(last.id);
      if (open) showWelcome(true);
    });
  }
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
    openBuilder,
    build,
    toDXF,
    showWelcome,
    openFinder,
    profiles: (names) => names.map((n) => PROFILES.find((p) => p.name === n)?.id),
    remember,
    listRecent,
    memberEnds: (list) => memberEndsCached(list),
    act: (name) => ACT[name](),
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
