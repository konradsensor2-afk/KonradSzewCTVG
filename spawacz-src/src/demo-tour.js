// Pokaz na żywo – wersja DEMO CCTVG Spawacz CAD
const wait = ms => new Promise(r => setTimeout(r, ms));
let paused = false, stopped = false, runId = 0;
async function w(ms) { const id = runId; let t = 0; while (t < ms) { await wait(50); if (!paused) t += 50; if (stopped || id !== runId) throw 'stop'; } }

function ui() {
  const box = document.createElement('div'); box.id = 'tour';
  box.innerHTML = `<div class="tStep" id="tStep"></div><div class="tTitle" id="tTitle"></div><div class="tText" id="tText"></div>
  <div class="tBar"><i id="tProg"></i></div>
  <div class="tBtns"><button id="tPlay">⏸ Pauza</button><button id="tSkip">Pomiń ›</button><button id="tClose">Sam klikam</button><a href="https://konradszewcctvg.org/program.html?p=cctvg-spawacz" target="_blank" rel="noopener">Kup pełną wersję</a></div>`;
  const cur = document.createElement('div'); cur.id = 'tCur';
  const fab = document.createElement('button'); fab.id = 'tFab'; fab.textContent = '▶ Pokaz na żywo'; fab.hidden = true;
  document.body.append(box, cur, fab);
  return { box, cur, fab };
}
let U;
function say(i, n, title, text) { U.box.hidden = false; document.getElementById('tStep').textContent = `KROK ${i} / ${n}`; document.getElementById('tTitle').textContent = title; document.getElementById('tText').textContent = text; document.getElementById('tProg').style.width = (i / n * 100) + '%'; }
async function moveTo(x, y, ms = 450) { U.cur.style.transition = `left ${ms}ms ease, top ${ms}ms ease`; U.cur.style.left = x + 'px'; U.cur.style.top = y + 'px'; U.cur.style.opacity = 1; await w(ms + 30); }
async function clickEl(sel) { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return; const r = el.getBoundingClientRect(); await moveTo(r.left + r.width / 2, r.top + r.height / 2); U.cur.classList.add('clk'); await w(180); U.cur.classList.remove('clk'); el.click(); }
async function worldClick(p) { const SP = window.SP, c = document.getElementById('c2d').getBoundingClientRect(), s = SP.w2s(p); await moveTo(c.left + s.x, c.top + s.y, 380); U.cur.classList.add('clk'); await w(120); U.cur.classList.remove('clk'); SP.commitPoint(p); }

function sketchImage() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 640; const g = c.getContext('2d');
  g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 900, 640); g.strokeStyle = '#d8d2c2'; g.lineWidth = 1;
  for (let x = 0; x < 900; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 640); g.stroke(); }
  for (let y = 0; y < 640; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(900, y); g.stroke(); }
  g.strokeStyle = '#1b2a6b'; g.lineWidth = 4; g.lineCap = 'round';
  const j = () => (Math.random() - 0.5) * 5, L = (a, b, c2, d) => { g.beginPath(); g.moveTo(a + j(), b + j()); g.quadraticCurveTo((a + c2) / 2 + j() * 2, (b + d) / 2 + j() * 2, c2 + j(), d + j()); g.stroke(); };
  // stół warsztatowy – widok z przodu
  L(150, 170, 750, 172); L(150, 200, 750, 198); L(170, 200, 168, 560); L(730, 198, 732, 560); L(170, 420, 730, 418);
    const img = new Image(); img.src = c.toDataURL('image/jpeg', 0.9); return img;
}

async function showDrawer(tab) {
  const open = !document.getElementById('drawer').hidden;
  if (!tab) return open && clickEl('#drX');
  if (!open) {
    await clickEl('[data-act=cut]');
    await w(80);
    window.SP.fit();
  }
  await clickEl(`[data-dr=${tab}]`);
}
let curStep = 0;
async function run(from = 1) {
  const SP = window.SP, N = 8; runId++; stopped = false; paused = false; setPlay();
  SP.closeDialog?.(); SP.st.view.rot = 0; SP.setTheme('light'); SP.setMode(from >= 3 ? 'split' : '2d');
  const step = async (i, t, x, fn) => { curStep = i; if (i < from) { if (i === from - 1 && i < 6) { SP.loadDoc(frame()); } return; } say(i, N, t, x); await fn(); };
  if (from === 1) { SP.loadDoc({ name: 'Rama 1200 × 800', entities: [] }); await w(300); }
  else if (from >= 3 && from <= 5) SP.loadDoc(frame());

  await step(1, 'Rysujesz belki jak ołówkiem', 'Narzędzie BELKA, profil 40×40×3. Klikasz punkty albo wpisujesz długość z klawiatury – program sam pilnuje kątów 90° i przyciąga do końców.', async () => {
    await clickEl('[data-tool=beam]'); SP.st.profile = 'zamkniety-40x40x3';
    SP.fit([{ type: 'line', a: { x: -250, y: -650 }, b: { x: 1550, y: 1050 } }]); SP.draw(); await w(600);
    for (const p of [{ x: 0, y: 0 }, { x: 1200, y: 0 }, { x: 1200, y: 800 }, { x: 0, y: 800 }, { x: 0, y: 0 }]) await worldClick(p);
    SP.setTool('beam'); await w(400);
    await worldClick({ x: 0, y: 0 }); await worldClick({ x: 1200, y: 800 }); SP.setTool('select'); await w(1500);
  });
  await step(2, 'Wymiary i spoiny', 'Wymiar W ustawiasz dwoma klikami, a symbol spoiny S z grubością a3, a4… od razu trafia do zestawienia drutu.', async () => {
    await clickEl('[data-tool=dim]'); await worldClick({ x: 0, y: 0 }); await worldClick({ x: 1200, y: 0 }); await worldClick({ x: 600, y: -150 });
    await clickEl('[data-tool=dim]'); await worldClick({ x: 1200, y: 0 }); await worldClick({ x: 1200, y: 800 }); await worldClick({ x: 1350, y: 400 });
    await clickEl('[data-tool=weld]'); await worldClick({ x: 1200, y: 800 }); await worldClick({ x: 1450, y: 1000 });
    SP.setTool('select'); await w(1400);
  });
  await step(3, 'Od razu w 3D', 'Tryb 2D + 3D: każda kreska zamienia się w prawdziwy profil. Model obracasz myszką – przód, góra, bok, izometria.', async () => {
    await clickEl('[data-mode=split]'); await w(900); SP.v3.setAutoRotate(true); await w(2600);
    await clickEl('[data-view=przod]'); await w(1200); await clickEl('[data-view=izo]'); await w(1500); SP.v3.setAutoRotate(false);
  });
  await step(4, 'Obracanie rysunku 2D', 'Rysunek obrócisz o 15° albo 90°, a siatka i przyciąganie obracają się razem z nim. Wygodne przy skośnych konstrukcjach.', async () => {
    for (let k = 0; k < 6; k++) { SP.rotateView(Math.PI / 24); await w(260); }
    await w(900); for (let k = 0; k < 6; k++) { SP.rotateView(-Math.PI / 24); await w(160); }
    await w(500);
  });
  await step(5, 'Lista cięcia sama się liczy', 'Długości ze skosami, kąty cięcia i masa. W zakładce Rozkrój widać, co wyciąć z którego pręta i ile zostanie. Eksport do Excela jednym kliknięciem.', async () => {
    await showDrawer('lista'); await w(3200); await showDrawer('rozkroj'); await w(3200); await showDrawer(null);
  });
  await step(6, 'Rysunek ze zdjęcia kartki', 'Narysuj szkic długopisem, zrób zdjęcie telefonem – program znajdzie linie, wyprostuje kąty i przeskaluje wszystko do milimetrów.', async () => {
    const img = sketchImage(); await new Promise(r => img.complete ? r() : (img.onload = r));
    SP.loadDoc({ name: 'Stół warsztatowy (ze szkicu)', entities: [] }); await w(400);
    await clickEl('[data-act=sketch]'); await w(1300); SP.closeDialog();
    const res = await SP.recognizeSketch(img); SP.toast(`Rozpoznano ${res.segs.length} linii na zdjęciu`, 2200); await w(900);
    SP.insertSketch(img, res, 1500, true, true); const b = SP.doc.entities; SP.fit(b.concat([{ type: 'line', a: { x: 0, y: -900 }, b: { x: 0, y: -900 } }])); SP.draw(); await w(4200);
  });
  await step(7, 'Gotowe projekty i motyw ciemny', 'Przykład: brama dwuskrzydłowa z wypełnieniem, blachą, otworem i spoinami. Czarny lub biały motyw – jak lubisz.', async () => {
    SP.loadDoc(SP.sampleGate()); SP.setTheme('dark'); await w(900); SP.v3.setAutoRotate(true); await w(3500); SP.v3.setAutoRotate(false);
  });
  await step(8, 'Arkusz do warsztatu', 'Rysunek 2D, widok 3D, lista cięcia i tabelka rysunkowa na jednym arkuszu A3 – drukujesz albo zapisujesz PDF. Pełna wersja: zapis projektów, DXF do lasera/plazmy, PNG.', async () => {
    await showDrawer('lista'); await w(3500); await showDrawer(null); await w(1500);
  });
  U.cur.style.opacity = 0;
  say(N, N, 'To wszystko w wersji demo', 'Teraz możesz sam poklikać – rysowanie działa, zapis i eksport są w pełnej wersji. Pokaz uruchomisz ponownie przyciskiem ▶ w rogu.');
  await w(7000); U.box.hidden = true; U.fab.hidden = false;
}
function setPlay() { const b = document.getElementById('tPlay'); if (b) b.textContent = paused ? '▶ Dalej' : '⏸ Pauza'; }
function start() { U.fab.hidden = true; U.box.hidden = false; run().catch(e => { if (e !== 'stop') console.error(e); }); }
function stop() { stopped = true; runId++; U.box.hidden = true; U.cur.style.opacity = 0; U.fab.hidden = false; window.SP?.v3.setAutoRotate(false); }

window.startDemo = () => {
  if (U) return start();
  U = ui();
  document.getElementById('tPlay').onclick = () => { paused = !paused; setPlay(); };
  document.getElementById('tSkip').onclick = () => { paused = false; skipTo(); };
  document.getElementById('tClose').onclick = stop;
  U.fab.onclick = start;
  // przerwij pokaz, gdy użytkownik sam zacznie rysować
  document.getElementById('c2d').addEventListener('pointerdown', e => { if (e.isTrusted && !U.box.hidden && !stopped) stop(); });
  setTimeout(start, 300);
};
// Pomiń: uruchamia pokaz od następnego kroku
function frame() { const id = () => Math.random().toString(36).slice(2), B = (a, b) => ({ id: id(), type: 'line', a, b, profile: 'zamkniety-40x40x3' });
  const P = [{ x: 0, y: 0 }, { x: 1200, y: 0 }, { x: 1200, y: 800 }, { x: 0, y: 800 }];
  return { name: 'Rama 1200 × 800', entities: [B(P[0], P[1]), B(P[1], P[2]), B(P[2], P[3]), B(P[3], P[0]), B(P[0], P[2]),
    { id: id(), type: 'dim', a: P[0], b: P[1], off: -150 }, { id: id(), type: 'dim', a: P[1], b: P[2], off: -150 }, { id: id(), type: 'weld', p: P[2], q: { x: 1450, y: 1000 }, kind: 'pachwinowa', a: 3, around: false, site: false }] }; }
function skipTo() { const next = curStep + 1; stopped = false; window.SP.closeDialog?.(); window.SP.v3.setAutoRotate(false); U.fab.hidden = true; U.box.hidden = false; run(next > 8 ? 1 : next).catch(e => { if (e !== 'stop') console.error(e); }); }
