var CURVE_KINDS = {
    arc: 'Łuk kołowy',
    wave: 'Fala sinusoidalna',
    s: 'Element S',
    parabola: 'Łuk paraboliczny',
    scallop: 'Girlanda / powtarzane łuki',
  },
  bendWidth = (n) => (n.kind === 'rura' || n.kind === 'pret' ? n.d : n.kind === 'plaskownik' ? n.b : n.h),
  curveCycles = (n) => Math.max(1, Math.min(12, Math.round(Number(n.cycles) || 1)));
function arcInfo(n) {
  let t = Math.hypot(n.b.x - n.a.x, n.b.y - n.a.y),
    e = Math.abs(Number(n.rise) || 0);
  if (t < 1e-3 || e < 1e-3) return null;
  let i = (t * t + 4 * e * e) / (8 * e),
    s = 4 * Math.atan2(2 * e, t);
  return {
    radius: i,
    sweep: s,
  };
}
function curvePoint(n, t) {
  if (t <= 0)
    return {
      ...n.a,
    };
  if (t >= 1)
    return {
      ...n.b,
    };
  let e = n.b.x - n.a.x,
    i = n.b.y - n.a.y,
    s = Math.hypot(e, i);
  if (!s)
    return {
      ...n.a,
    };
  let r = Number(n.rise) || 0,
    o = curveCycles(n),
    a = s * t,
    l = 0;
  if (n.shape === 'arc') {
    let c = arcInfo(n);
    if (c) {
      let h = (t - 0.5) * c.sweep;
      a = s / 2 + c.radius * Math.sin(h);
      l = Math.sign(r) * (Math.abs(r) - 2 * c.radius * Math.sin(h / 2) ** 2);
    }
  } else if (n.shape === 'wave') l = r * Math.sin(2 * Math.PI * o * t);
  else if (n.shape === 's') l = r * Math.sin(2 * Math.PI * t);
  else if (n.shape === 'parabola') l = 4 * r * t * (1 - t);
  else if (n.shape === 'scallop') l = r * Math.sin(Math.PI * o * t) ** 2;
  return {
    x: n.a.x + (e * a - i * l) / s,
    y: n.a.y + (i * a + e * l) / s,
  };
}
function curvePoints(n, t = Math.max(128, curveCycles(n) * 64)) {
  return Array.from(
    {
      length: t + 1,
    },
    (e, i) => curvePoint(n, i / t),
  );
}
function curveLength(n) {
  if (n.shape === 'arc') {
    let e = arcInfo(n);
    if (e) return e.radius * e.sweep;
  }
  let t = curvePoints(n, Math.max(512, curveCycles(n) * 256));
  return t.slice(1).reduce((e, i, s) => e + Math.hypot(i.x - t[s].x, i.y - t[s].y), 0);
}
function curveOutline(n, t, e = curvePoints(n)) {
  let i = [[], []];
  e.forEach((s, r) => {
    let o = e[Math.max(0, r - 1)],
      a = e[Math.min(e.length - 1, r + 1)],
      l = Math.hypot(a.x - o.x, a.y - o.y) || 1,
      c = (-(a.y - o.y) / l) * t,
      h = ((a.x - o.x) / l) * t;
    i[0].push({
      x: s.x + c,
      y: s.y + h,
    });
    i[1].push({
      x: s.x - c,
      y: s.y - h,
    });
  });
  return i[0].concat(i[1].reverse());
}
function curveLabel(n) {
  let t = Math.round(Math.abs(Number(n.rise) || 0) * 10) / 10,
    e = n.shape === 'arc' ? arcInfo(n) : null,
    i = Number(n.rise) < 0 ? ' (odwr.)' : '';
  return (
    (CURVE_KINDS[n.shape] || 'Profil gięty') +
    ' H=' +
    t +
    ' mm' +
    (e ? ' R=' + Math.round(e.radius) + ' mm' : '') +
    (['wave', 'scallop'].includes(n.shape) ? ' ×' + curveCycles(n) : '') +
    i
  );
}
function minRadius(n) {
  let t = Math.hypot(n.b.x - n.a.x, n.b.y - n.a.y),
    e = Math.abs(Number(n.rise) || 0);
  if (!e) return 1 / 0;
  let i = curveCycles(n);
  return n.shape === 'arc'
    ? arcInfo(n)?.radius || 1 / 0
    : n.shape === 'parabola'
      ? (t * t) / (8 * e)
      : n.shape === 'scallop'
        ? (t * t) / (2 * Math.PI ** 2 * i * i * e)
        : (t * t) / (4 * Math.PI ** 2 * (n.shape === 's' ? 1 : i) ** 2 * e);
}
export { bendWidth, curvePoints, curveOutline, curveLength, curveLabel, CURVE_KINDS, curvePoint, curveCycles, arcInfo, minRadius };
