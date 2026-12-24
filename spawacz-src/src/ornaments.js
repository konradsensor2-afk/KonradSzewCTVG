var P = (n, t) => ({
    x: n,
    y: t,
  }),
  samplePts = (n, t = 80) =>
    Array.from(
      {
        length: t + 1,
      },
      (e, i) => n(i / t),
    ),
  joinPts = (...n) => n.flatMap((t, e) => (e ? t.slice(1) : t)),
  bez = (n, t, e, i, s = 24) =>
    samplePts((r) => {
      let o = 1 - r;
      return P(
        o * o * o * n[0] + 3 * o * o * r * t[0] + 3 * o * r * r * e[0] + r * r * r * i[0],
        o * o * o * n[1] + 3 * o * o * r * t[1] + 3 * o * r * r * e[1] + r * r * r * i[1],
      );
    }, s),
  seg = (n, t) => [P(...n), P(...t)],
  ellipse = (n, t, e, i, s = 96) =>
    samplePts((r) => {
      let o = 2 * Math.PI * r;
      return P(n + e * Math.cos(o), t + i * Math.sin(o));
    }, s),
  mapPts = (n, t) => n.map((e) => t(e.x, e.y)),
  mirrorX = (n) => mapPts(n, (t, e) => P(-t, e)),
  SPIRAL = samplePts((n) => {
    let t = n * Math.PI * 2.35,
      e = 1 - 0.86 * n;
    return P(e * Math.cos(t), e * Math.sin(t));
  }, 112),
  VOLUTE_C = joinPts(
    bez([0.29, 0.58], [0.59, 0.78], [0.37, 1.08], [-0.04, 0.92]),
    bez([-0.04, 0.92], [-0.71, 0.7], [-0.91, 0.24], [-0.8, 0]),
    bez([-0.8, 0], [-0.91, -0.24], [-0.71, -0.7], [-0.04, -0.92]),
    bez([-0.04, -0.92], [0.37, -1.08], [0.59, -0.78], [0.29, -0.58]),
  ),
  VOLUTE_S = joinPts(
    bez([0.16, 0.5], [0.47, 0.45], [0.63, 0.88], [0.25, 0.99]),
    bez([0.25, 0.99], [-0.57, 1.14], [-0.78, 0.52], [0, 0]),
    bez([0, 0], [0.78, -0.52], [0.57, -1.14], [-0.25, -0.99]),
    bez([-0.25, -0.99], [-0.63, -0.88], [-0.47, -0.45], [-0.16, -0.5]),
  ),
  HEART = joinPts(
    bez([0, -1], [-0.28, -0.64], [-1.28, -0.04], [-0.91, 0.63]),
    bez([-0.91, 0.63], [-0.68, 1.08], [-0.19, 1.04], [0, 0.57]),
    bez([0, 0.57], [0.19, 1.04], [0.68, 1.08], [0.91, 0.63]),
    bez([0.91, 0.63], [1.28, -0.04], [0.28, -0.64], [0, -1]),
  ),
  rosette = (n) =>
    samplePts((t) => {
      let e = 2 * Math.PI * t,
        i = 0.64 + 0.36 * Math.cos(n * e);
      return P(i * Math.cos(e), i * Math.sin(e));
    }, n * 24),
  LEAF = joinPts(bez([0, -1], [-1, -0.38], [-0.62, 0.45], [0, 1]), bez([0, 1], [0.62, 0.45], [1, -0.38], [0, -1])),
  DIAMOND = joinPts(
    bez([0, 1], [0.13, 0.77], [0.83, 0.28], [1, 0]),
    bez([1, 0], [0.83, -0.28], [0.13, -0.77], [0, -1]),
    bez([0, -1], [-0.13, -0.77], [-0.83, -0.28], [-1, 0]),
    bez([-1, 0], [-0.83, 0.28], [-0.13, 0.77], [0, 1]),
  ),
  SPEAR = joinPts(
    bez([0, 1], [-0.18, 0.54], [-0.48, 0.21], [-0.61, -0.12]),
    bez([-0.61, -0.12], [-0.3, -0.25], [-0.17, -0.38], [-0.19, -0.9]),
    seg([-0.19, -0.9], [0.19, -0.9]),
    bez([0.19, -0.9], [0.17, -0.38], [0.3, -0.25], [0.61, -0.12]),
    bez([0.61, -0.12], [0.48, 0.21], [0.18, 0.54], [0, 1]),
  ),
  LILY_SIDE = joinPts(
    bez([0, -0.8], [0.08, -0.42], [0.83, -0.35], [0.86, 0.19]),
    bez([0.86, 0.19], [0.94, 0.65], [0.38, 0.73], [0.22, 0.4]),
    bez([0.22, 0.4], [0.12, 0.02], [0.45, -0.03], [0.5, 0.18]),
  ),
  LILY_MID = joinPts(bez([0, -0.8], [-0.2, -0.12], [-0.38, 0.38], [0, 1]), bez([0, 1], [0.38, 0.38], [0.2, -0.12], [0, -0.8])),
  BALUSTER_SCROLL = joinPts(
    bez([0, -1], [0, -0.6], [0.6, -0.52], [0.68, -0.11]),
    bez([0.68, -0.11], [0.73, 0.27], [0.22, 0.4], [0.1, 0.08]),
    bez([0.1, 0.08], [0.02, -0.16], [0.27, -0.28], [0.4, -0.14]),
  ),
  WING = joinPts(
    bez([0, 0], [0.38, 0.7], [1.2, 1.17], [0.97, 0.41]),
    bez([0.97, 0.41], [0.84, 0.12], [0.42, 0.02], [0, 0]),
    bez([0, 0], [0.9, -0.04], [1.09, -0.81], [0.58, -0.83]),
    bez([0.58, -0.83], [0.27, -0.83], [0.16, -0.34], [0, 0]),
  ),
  DOUBLE_C = [mapPts(VOLUTE_C, (n, t) => P(n * 0.5 + 0.52, t)), mapPts(mirrorX(VOLUTE_C), (n, t) => P(n * 0.5 - 0.52, t))],
  CLASSICAL = [...DOUBLE_C, ellipse(0, 0, 0.24, 0.25, 64), seg([0, -1.22], [0, -0.27]), seg([0, 0.27], [0, 1.22])],
  normalizePaths = (n) => {
    let t = n.flat(),
      e = Math.min(...t.map((o) => o.x)),
      i = Math.max(...t.map((o) => o.x)),
      s = Math.min(...t.map((o) => o.y)),
      r = Math.max(...t.map((o) => o.y));
    return n.map((o) => o.map((a) => P((a.x - (i + e) / 2) / (i - e || 1), (a.y - (r + s) / 2) / (r - s || 1))));
  },
  ORNAMENT_DEFS = [
    ['spiral', 'Ślimak / spirala', 'Woluty', 300, 300, [SPIRAL]],
    ['voluteC', 'Woluta C', 'Woluty', 230, 420, [VOLUTE_C]],
    ['voluteS', 'Woluta S', 'Woluty', 300, 560, [VOLUTE_S]],
    ['doubleC', 'Podwójna woluta', 'Woluty', 520, 500, DOUBLE_C],
    ['heart', 'Serce', 'Ornamenty', 340, 360, [HEART]],
    ['rose6', 'Rozeta 6-płatkowa', 'Ornamenty', 340, 340, [rosette(6), ellipse(0, 0, 0.22, 0.22, 64)]],
    ['rose8', 'Rozeta 8-płatkowa', 'Ornamenty', 420, 420, [rosette(8), ellipse(0, 0, 0.22, 0.22, 64)]],
    ['ring', 'Pierścień / owal', 'Ornamenty', 250, 250, [ellipse(0, 0, 1, 1)]],
    ['diamond', 'Romb ozdobny', 'Ornamenty', 260, 420, [DIAMOND]],
    ['leaf', 'Liść – obrys', 'Zakończenia', 180, 320, [LEAF, seg([0, -1], [0, 1])]],
    ['spear', 'Grot – obrys', 'Zakończenia', 150, 250, [SPEAR]],
    ['lily', 'Lilia – obrys', 'Zakończenia', 240, 340, [LILY_MID, LILY_SIDE, mirrorX(LILY_SIDE)]],
    ['baluster', 'Tralka ozdobna', 'Wypełnienia', 260, 850, [seg([0, -1], [0, 1]), BALUSTER_SCROLL, mapPts(BALUSTER_SCROLL, (n, t) => P(-n, -t))]],
    ['butterfly', 'Motyl', 'Wypełnienia', 420, 350, [WING, mirrorX(WING)]],
    ['classical', 'Motyw klasyczny', 'Wypełnienia', 480, 820, CLASSICAL],
  ],
  ORNAMENTS = Object.fromEntries(
    ORNAMENT_DEFS.map(([n, t, e, i, s, r]) => [
      n,
      {
        key: n,
        name: t,
        group: e,
        width: i,
        height: s,
        paths: normalizePaths(r),
      },
    ]),
  ),
  ORNAMENT_GROUPS = [...new Set(ORNAMENT_DEFS.map((n) => n[2]))];
function ornamentPaths(n) {
  let t = ORNAMENTS[n.shape];
  if (!t || !n.a || !n.b) return [];
  let e = n.b.x - n.a.x,
    i = n.b.y - n.a.y,
    s = Math.hypot(e, i),
    r = Number(n.height);
  if (!(s > 0 && r > 0 && Number.isFinite(s) && Number.isFinite(r))) return [];
  let o = (n.a.x + n.b.x) / 2,
    a = (n.a.y + n.b.y) / 2,
    l = e / s,
    c = i / s;
  return t.paths.map((h) =>
    h.map((u) => {
      let d = u.x * s * (n.flipX ? -1 : 1),
        f = u.y * r * (n.flipY ? -1 : 1);
      return P(o + l * d - c * f, a + c * d + l * f);
    }),
  );
}
function makeOrnament(n, t) {
  let e = Number(t.width) || ORNAMENTS[t.shape]?.width || 300,
    i = Number(t.height) || 300,
    s = ((Number(t.angle) || 0) * Math.PI) / 180,
    r = (Math.cos(s) * e) / 2,
    o = (Math.sin(s) * e) / 2;
  return {
    type: 'ornament',
    shape: t.shape,
    a: P(n.x - r, n.y - o),
    b: P(n.x + r, n.y + o),
    height: i,
    profile: t.profile,
    flipX: !!t.flipX,
    flipY: !!t.flipY,
  };
}
function setOrnamentSpan(n, t, e) {
  let i = P((n.a.x + n.b.x) / 2, (n.a.y + n.b.y) / 2),
    s = (e * Math.PI) / 180,
    r = (Math.cos(s) * t) / 2,
    o = (Math.sin(s) * t) / 2;
  n.a = P(i.x - r, i.y - o);
  n.b = P(i.x + r, i.y + o);
  return n;
}
var pathLength = (n) => n.slice(1).reduce((t, e, i) => t + Math.hypot(e.x - n[i].x, e.y - n[i].y), 0),
  ornamentLength = (n) => ornamentPaths(n).reduce((t, e) => t + pathLength(e), 0),
  isClosedPath = (n) => n.length > 2 && Math.hypot(n[0].x - n.at(-1).x, n[0].y - n.at(-1).y) < 1e-6;
function pathOutline(n, t) {
  let e = isClosedPath(n),
    i = n.length - 1,
    s = [],
    r = [];
  n.forEach((o, a) => {
    let l = n[a === 0 && e ? i - 1 : Math.max(0, a - 1)],
      c = n[a === i && e ? 1 : Math.min(i, a + 1)],
      h = Math.hypot(c.x - l.x, c.y - l.y) || 1,
      u = (-(c.y - l.y) / h) * t,
      d = ((c.x - l.x) / h) * t;
    s.push(P(o.x + u, o.y + d));
    r.push(P(o.x - u, o.y - d));
  });
  return {
    left: s,
    right: r,
    closed: e,
  };
}
function ornamentLabel(n, t) {
  let e = Math.hypot(n.b.x - n.a.x, n.b.y - n.a.y);
  return (
    'Kowalstwo · ' +
    (ORNAMENTS[n.shape]?.name || 'Ornament') +
    ' ' +
    Math.round(e) +
    '×' +
    Math.round(n.height) +
    ' mm' +
    (t == null ? '' : ' · pręt ' + (t + 1))
  );
}
export {
  ornamentPaths,
  pathOutline,
  pathLength,
  ornamentLabel,
  ORNAMENTS,
  isClosedPath,
  makeOrnament,
  ORNAMENT_GROUPS,
  ornamentLength,
  setOrnamentSpan,
};
