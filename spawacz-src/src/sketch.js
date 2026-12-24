async function recognizeSketch(n, t = {}) {
  let e = t.maxW || 900,
    i = Math.min(1, e / n.naturalWidth),
    s = Math.round(n.naturalWidth * i),
    r = Math.round(n.naturalHeight * i),
    o = document.createElement('canvas');
  o.width = s;
  o.height = r;
  let a = o.getContext('2d', {
    willReadFrequently: true,
  });
  a.drawImage(n, 0, 0, s, r);
  let l = a.getImageData(0, 0, s, r).data,
    c = new Float32Array(s * r);
  for (let I = 0; I < s * r; I++) c[I] = 0.299 * l[I * 4] + 0.587 * l[I * 4 + 1] + 0.114 * l[I * 4 + 2];
  let h = new Float64Array((s + 1) * (r + 1));
  for (let I = 0; I < r; I++) {
    let F = 0;
    for (let U = 0; U < s; U++) {
      F += c[I * s + U];
      h[(I + 1) * (s + 1) + U + 1] = h[I * (s + 1) + U + 1] + F;
    }
  }
  let u = 15,
    d = new Uint8Array(s * r),
    f = 0;
  for (let I = 0; I < r; I++)
    for (let F = 0; F < s; F++) {
      let U = Math.max(0, F - u),
        q = Math.min(s - 1, F + u),
        G = Math.max(0, I - u),
        tt = Math.min(r - 1, I + u),
        rt = (q - U + 1) * (tt - G + 1),
        pt = h[(tt + 1) * (s + 1) + q + 1] - h[G * (s + 1) + q + 1] - h[(tt + 1) * (s + 1) + U] + h[G * (s + 1) + U];
      if (c[I * s + F] < pt / rt - 28) {
        d[I * s + F] = 1;
        f++;
      }
    }
  let m = Math.round(Math.min(s, r) * 0.02);
  for (let I = 0; I < r; I++) for (let F = 0; F < s; F++) if (F < m || I < m || F >= s - m || I >= r - m) d[I * s + F] = 0;
  let x = 180,
    y = Math.ceil(Math.hypot(s, r)),
    p = y * 2 + 1,
    A = new Float32Array(x),
    E = new Float32Array(x);
  for (let I = 0; I < x; I++) {
    A[I] = Math.cos((I * Math.PI) / x);
    E[I] = Math.sin((I * Math.PI) / x);
  }
  let M = new Int32Array(x * p),
    z = (I, F, U) => {
      for (let q = 0; q < x; q++) M[q * p + Math.round(I * A[q] + F * E[q]) + y] += U;
    };
  for (let I = 0; I < r; I++) for (let F = 0; F < s; F++) if (d[I * s + F]) z(F, I, 1);
  let P_16 = Math.max(18, Math.round(Math.min(s, r) * 0.035)),
    C = Math.round(P_16 * 0.45),
    L = [];
  for (let I = 0; I < 80; I++) {
    let F = 0,
      U = -1;
    for (let it = 0; it < M.length; it++)
      if (M[it] > F) {
        F = M[it];
        U = it;
      }
    if (F < P_16) break;
    let q = Math.floor(U / p),
      G = (U % p) - y,
      tt = A[q],
      rt = E[q],
      pt = y,
      Ut = [],
      Xt = null,
      Y = 0,
      lt = (it) => {
        let Et = false;
        for (let Lt = -2; Lt <= 2; Lt++) {
          let zt = Math.round(G * tt - it * rt + Lt * tt),
            $t = Math.round(G * rt + it * tt + Lt * rt);
          if (zt >= 0 && $t >= 0 && zt < s && $t < r && d[$t * s + zt]) Et = true;
        }
        return Et;
      };
    for (let it = -pt; it <= pt; it++) {
      let Et = G * tt - it * rt,
        Lt = G * rt + it * tt;
      if (Et < -2 || Lt < -2 || Et > s + 2 || Lt > r + 2) {
        if (Xt) {
          Ut.push(Xt);
          Xt = null;
        }
        continue;
      }
      if (lt(it)) {
        Xt || (Xt = [it, it]);
        Xt[1] = it;
        Y = 0;
      } else if (Xt && ++Y > C) {
        Ut.push(Xt);
        Xt = null;
        Y = 0;
      }
    }
    if (Xt) Ut.push(Xt);
    let St = 0;
    for (let [it, Et] of Ut)
      if (!(Et - it < P_16)) {
        L.push({
          a: {
            x: G * tt - it * rt,
            y: G * rt + it * tt,
          },
          b: {
            x: G * tt - Et * rt,
            y: G * rt + Et * tt,
          },
        });
        for (let Lt = it; Lt <= Et; Lt++)
          for (let zt = -3; zt <= 3; zt++) {
            let $t = Math.round(G * tt - Lt * rt + zt * tt),
              J = Math.round(G * rt + Lt * tt + zt * rt);
            if ($t >= 0 && J >= 0 && $t < s && J < r && d[J * s + $t]) {
              d[J * s + $t] = 0;
              z($t, J, -1);
              St++;
            }
          }
      }
    St || (M[U] = 0);
  }
  for (let I of L) {
    let F = I.b.x - I.a.x,
      U = I.b.y - I.a.y,
      q = Math.hypot(F, U),
      G = (Math.atan2(U, F) * 180) / Math.PI,
      tt = Math.round(G / 45) * 45;
    if (Math.abs(G - tt) < 7) {
      let rt = (I.a.x + I.b.x) / 2,
        pt = (I.a.y + I.b.y) / 2,
        Ut = (tt * Math.PI) / 180;
      I.a = {
        x: rt - (Math.cos(Ut) * q) / 2,
        y: pt - (Math.sin(Ut) * q) / 2,
      };
      I.b = {
        x: rt + (Math.cos(Ut) * q) / 2,
        y: pt + (Math.sin(Ut) * q) / 2,
      };
    }
  }
  let S = P_16 * 0.9,
    _ = (I, F) => {
      let U = I.b.x - I.a.x,
        q = I.b.y - I.a.y,
        G = F.b.x - F.a.x,
        tt = F.b.y - F.a.y,
        rt = U * tt - q * G;
      if (Math.abs(rt) < 1e-6) return null;
      let pt = ((F.a.x - I.a.x) * tt - (F.a.y - I.a.y) * G) / rt;
      return {
        x: I.a.x + U * pt,
        y: I.a.y + q * pt,
      };
    };
  for (let I of L)
    for (let F of ['a', 'b']) {
      let U = S,
        q = null;
      for (let G of L) {
        if (G === I) continue;
        let tt = _(I, G);
        if (!tt) continue;
        let rt = Math.hypot(tt.x - I[F].x, tt.y - I[F].y),
          pt = Math.min(Math.hypot(tt.x - G.a.x, tt.y - G.a.y), Math.hypot(tt.x - G.b.x, tt.y - G.b.y)),
          Ut = distToSegS(tt, G) < 2;
        if (rt < U && (pt < S || Ut)) {
          U = rt;
          q = tt;
        }
      }
      if (q) I[F] = q;
    }
  let R = (I) => Math.hypot(I.b.x - I.a.x, I.b.y - I.a.y),
    V = Math.max(0, ...L.map(R)),
    N = L.filter((I) => R(I) >= Math.max(P_16 * 0.8, V * 0.07));
  N = N.filter(
    (I, F) =>
      !N.some(
        (U, q) =>
          q < F &&
          Math.abs((Math.atan2(U.b.y - U.a.y, U.b.x - U.a.x) % Math.PI) - (Math.atan2(I.b.y - I.a.y, I.b.x - I.a.x) % Math.PI)) < 0.05 &&
          distToSegS(
            {
              x: (I.a.x + I.b.x) / 2,
              y: (I.a.y + I.b.y) / 2,
            },
            U,
          ) <
            P_16 * 0.4 &&
          R(U) >= R(I) * 0.7,
      ),
  );
  return {
    segs: N,
    width: s,
    height: r,
    inkCount: f,
  };
}
function distToSegS(n, t) {
  let e = t.b.x - t.a.x,
    i = t.b.y - t.a.y,
    s = e * e + i * i || 1,
    r = ((n.x - t.a.x) * e + (n.y - t.a.y) * i) / s;
  r = Math.max(0, Math.min(1, r));
  return Math.hypot(n.x - t.a.x - r * e, n.y - t.a.y - r * i);
}
export { recognizeSketch };
