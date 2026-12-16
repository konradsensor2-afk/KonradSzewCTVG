// Rozpoznawanie odręcznego szkicu ze zdjęcia (beta, działa na komputerze, bez internetu).
// Zdjęcie → tusz (próg adaptacyjny) → transformata Hougha → odcinki → prostowanie kątów i łączenie naroży.
export async function recognizeSketch(img, opts = {}) {
  const maxW = opts.maxW || 900;
  const sc = Math.min(1, maxW / img.naturalWidth);
  const W = Math.round(img.naturalWidth * sc), H = Math.round(img.naturalHeight * sc);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, W, H);
  const px = cx.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  // obraz całkowy → średnia lokalna (okno 31 px) → tusz = wyraźnie ciemniejszy od tła
  const S = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += g[y * W + x]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row; } }
  const R = 15, ink = new Uint8Array(W * H); let inkCount = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - R), x1 = Math.min(W - 1, x + R), y0 = Math.max(0, y - R), y1 = Math.min(H - 1, y + R);
    const n = (x1 - x0 + 1) * (y1 - y0 + 1);
    const sum = S[(y1 + 1) * (W + 1) + x1 + 1] - S[y0 * (W + 1) + x1 + 1] - S[(y1 + 1) * (W + 1) + x0] + S[y0 * (W + 1) + x0];
    if (g[y * W + x] < sum / n - 28) { ink[y * W + x] = 1; inkCount++; }
  }
  // margines 2% – krawędzie kartki i cienie
  const m = Math.round(Math.min(W, H) * 0.02);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < m || y < m || x >= W - m || y >= H - m) ink[y * W + x] = 0;
  // Hough
  const NT = 180, diag = Math.ceil(Math.hypot(W, H)), NR = diag * 2 + 1;
  const cosT = new Float32Array(NT), sinT = new Float32Array(NT);
  for (let t = 0; t < NT; t++) { cosT[t] = Math.cos(t * Math.PI / NT); sinT[t] = Math.sin(t * Math.PI / NT); }
  const acc = new Int32Array(NT * NR);
  const vote = (x, y, d) => { for (let t = 0; t < NT; t++) acc[t * NR + Math.round(x * cosT[t] + y * sinT[t]) + diag] += d; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink[y * W + x]) vote(x, y, 1);
  const minLen = Math.max(18, Math.round(Math.min(W, H) * 0.035)), gap = Math.round(minLen * 0.45);
  const segs = [];
  for (let iter = 0; iter < 80; iter++) {
    let best = 0, bi = -1;
    for (let i = 0; i < acc.length; i++) if (acc[i] > best) { best = acc[i]; bi = i; }
    if (best < minLen) break;
    const t = Math.floor(bi / NR), r = bi % NR - diag, c = cosT[t], s = sinT[t];
    // punkty linii: (x,y) = r*(c,s) + u*(-s,c)
    const umax = diag, run = []; let cur = null, miss = 0;
    const take = (u) => { let hit = false; for (let o = -2; o <= 2; o++) { const x = Math.round(r * c - u * s + o * c), y = Math.round(r * s + u * c + o * s); if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) { hit = true; } } return hit; };
    for (let u = -umax; u <= umax; u++) {
      const x = r * c - u * s, y = r * s + u * c; if (x < -2 || y < -2 || x > W + 2 || y > H + 2) { if (cur) { run.push(cur); cur = null; } continue; }
      if (take(u)) { if (!cur) cur = [u, u]; cur[1] = u; miss = 0; } else if (cur && ++miss > gap) { run.push(cur); cur = null; miss = 0; }
    }
    if (cur) run.push(cur);
    let used = 0;
    for (const [u0, u1] of run) {
      if (u1 - u0 < minLen) continue;
      segs.push({ a: { x: r * c - u0 * s, y: r * s + u0 * c }, b: { x: r * c - u1 * s, y: r * s + u1 * c } });
      // usuń tusz tej linii z akumulatora
      for (let u = u0; u <= u1; u++) for (let o = -3; o <= 3; o++) { const x = Math.round(r * c - u * s + o * c), y = Math.round(r * s + u * c + o * s); if (x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x]) { ink[y * W + x] = 0; vote(x, y, -1); used++; } }
    }
    if (!used) acc[bi] = 0;
  }
  // prostowanie kątów (0/45/90/135) wokół środka odcinka
  for (const sg of segs) {
    const dx = sg.b.x - sg.a.x, dy = sg.b.y - sg.a.y, L = Math.hypot(dx, dy); let ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const snap = Math.round(ang / 45) * 45;
    if (Math.abs(ang - snap) < 7) { const mx = (sg.a.x + sg.b.x) / 2, my = (sg.a.y + sg.b.y) / 2, rr = snap * Math.PI / 180; sg.a = { x: mx - Math.cos(rr) * L / 2, y: my - Math.sin(rr) * L / 2 }; sg.b = { x: mx + Math.cos(rr) * L / 2, y: my + Math.sin(rr) * L / 2 }; }
  }
  // łączenie końców w naroża: koniec blisko innego odcinka → przecięcie prostych
  const tol = minLen * 0.9;
  const inter = (p, q) => { const d1x = p.b.x - p.a.x, d1y = p.b.y - p.a.y, d2x = q.b.x - q.a.x, d2y = q.b.y - q.a.y, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-6) return null; const t = ((q.a.x - p.a.x) * d2y - (q.a.y - p.a.y) * d2x) / den; return { x: p.a.x + d1x * t, y: p.a.y + d1y * t }; };
  for (const p of segs) for (const end of ['a', 'b']) {
    let bestD = tol, bestPt = null;
    for (const q of segs) { if (q === p) continue; const X = inter(p, q); if (!X) continue;
      const dEnd = Math.hypot(X.x - p[end].x, X.y - p[end].y); const dq = Math.min(Math.hypot(X.x - q.a.x, X.y - q.a.y), Math.hypot(X.x - q.b.x, X.y - q.b.y));
      const onQ = distToSeg(X, q) < 2; if (dEnd < bestD && (dq < tol || onQ)) { bestD = dEnd; bestPt = X; } }
    if (bestPt) p[end] = bestPt;
  }
  const L = s => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y), longest = Math.max(0, ...segs.map(L));
  let out = segs.filter(s => L(s) >= Math.max(minLen * 0.8, longest * 0.07));
  // usuń duplikaty (ten sam kreska rozpoznana dwa razy – gruby długopis)
  out = out.filter((s, i) => !out.some((o, j) => j < i && Math.abs(Math.atan2(o.b.y - o.a.y, o.b.x - o.a.x) % Math.PI - Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) % Math.PI) < 0.05 && distToSeg({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 }, o) < minLen * 0.4 && L(o) >= L(s) * 0.7));
  return { segs: out, width: W, height: H, inkCount };
}
function distToSeg(p, s) { const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, L2 = dx * dx + dy * dy || 1; let t = ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - s.a.x - t * dx, p.y - s.a.y - t * dy); }
