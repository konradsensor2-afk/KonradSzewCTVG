var distA = (n, t) => Math.hypot(t.x - n.x, t.y - n.y),
  norm360 = (n) => ((n % 360) + 360) % 360,
  angOf = (n, t) => (Math.atan2(t.y - n.y, t.x - n.x) * 180) / Math.PI;
function armAngle(n, t, e, i = 'inner', s = 'front') {
  let r = angOf(n, t),
    o = angOf(n, e),
    a = norm360(o - r);
  s === 'back' && (a = norm360(360 - a));
  return i === 'inner' && a > 180 ? 360 - a : a;
}
function jointCuts(n, t = 'ucios') {
  if (t === 'czolowe')
    return {
      a: 90,
      b: 90,
      opis: 'cięcie proste 90° obu elementów (połączenie czołowe)',
    };
  let e = Math.round((n / 2) * 10) / 10;
  return {
    a: e,
    b: e,
    opis: `ucios: oba elementy cięte pod ${String(e).replace('.', ',')}° do osi (styk ${String(Math.round(n * 10) / 10).replace('.', ',')}°)`,
  };
}
function filletCorner(n, t, e, i) {
  if (!(i > 0))
    return {
      ok: false,
      error: 'Promień musi być dodatni.',
    };
  let s = distA(n, t),
    r = distA(n, e);
  if (s < 1e-6 || r < 1e-6)
    return {
      ok: false,
      error: 'Odcinek ma zerową długość.',
    };
  let o = {
      x: (t.x - n.x) / s,
      y: (t.y - n.y) / s,
    },
    a = {
      x: (e.x - n.x) / r,
      y: (e.y - n.y) / r,
    },
    l = Math.acos(Math.max(-1, Math.min(1, o.x * a.x + o.y * a.y)));
  if (l < 1e-3 || Math.PI - l < 1e-3)
    return {
      ok: false,
      error: 'Odcinki są współliniowe – nie ma narożnika do zaokrąglenia.',
    };
  let c = i / Math.tan(l / 2);
  if (c > s + 1e-9 || c > r + 1e-9)
    return {
      ok: false,
      error: `Promień ${i} mm jest za duży dla tego narożnika (wymaga ${Math.round(c)} mm ramienia).`,
    };
  let h = {
      x: n.x + o.x * c,
      y: n.y + o.y * c,
    },
    u = {
      x: n.x + a.x * c,
      y: n.y + a.y * c,
    },
    d = distA(h, u),
    f = i - Math.sqrt(Math.max(0, i * i - (d * d) / 4)),
    m = (h.x + u.x) / 2,
    x = (h.y + u.y) / 2,
    y = -(u.y - h.y) / d,
    p = (u.x - h.x) / d,
    A = Math.sign((n.x - m) * y + (n.y - x) * p) || 1;
  return {
    ok: true,
    ta: h,
    tb: u,
    arc: {
      a: h,
      b: u,
      rise: A * f,
    },
    radius: i,
    sweepDeg: 180 - (l * 180) / Math.PI,
  };
}
var fmtAngle = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',') + '°';
export { filletCorner, armAngle, jointCuts, fmtAngle };
