// DITROID — wersja DEMO HTML (bez serwera). Zastępuje połączenie z serwerem nagranymi odpowiedziami
// z prawdziwej instancji DEMO (dane fikcyjne). Odczyty działają jak w programie; zapisy są symulowane i NIE są trwałe.
(function () {
  'use strict';
  var D = window.__DITROID_DEMO;
  if (!D) { document.body.innerHTML = '<p style="color:#fff;padding:20px">Brak pliku demo-data.js</p>'; return; }
  var LS = window.localStorage;
  var ROLE_NAMES = { kierownik: 'Kierownik UR', 'brygadzista.a': 'Brygadzista A', 'brygadzista.b': 'Brygadzista B', mechanik01: 'Mechanik (telefon)', elektryk01: 'Elektryk', dyrektor: 'Dyrekcja', 'it.admin': 'Administrator IT' };
  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  var seq = 9000;
  var uuid = function () { return 'dddddddd-0000-4000-8000-' + String(Date.now()).slice(-12).padStart(12, '0').replace(/\d$/, String(++seq % 10)); };

  function userFromAuth(h) {
    var a = (h && (h.authorization || h.Authorization)) || '';
    var m = /^Bearer demo-(.+)$/.exec(a);
    return m ? m[1] : null;
  }
  function json(status, obj) { return Promise.resolve(new Response(JSON.stringify(obj), { status: status, headers: { 'content-type': 'application/json; charset=utf-8' } })); }
  function b64ToBlob(b64, type) { var bin = atob(b64); var u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: type }); }
  function params(q) { var o = {}; (q || '').replace(/^\?/, '').split('&').forEach(function (kv) { if (kv) { var p = kv.split('='); o[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); } }); return o; }
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function lookup(login, pathq) {
    var rec = D.users[login]; if (!rec) return null;
    if (rec.get[pathq]) return rec.get[pathq];
    var i = pathq.indexOf('?'); var path = i >= 0 ? pathq.slice(0, i) : pathq; var want = params(i >= 0 ? pathq.slice(i) : '');
    var best = null, bestScore = -1;
    Object.keys(rec.get).forEach(function (k) {
      var j = k.indexOf('?'); var kp = j >= 0 ? k.slice(0, j) : k;
      if (kp !== path) return;
      var kq = params(j >= 0 ? k.slice(j) : '');
      if ((want.format || '') !== (kq.format || '')) return;
      var s = 0; Object.keys(want).forEach(function (n) { if (kq[n] === want[n]) s++; });
      if (s > bestScore) { best = rec.get[k]; bestScore = s; }
    });
    return best;
  }

  var toastTimer = null;
  function demoToast(msg) {
    var el = document.getElementById('demo-toast');
    if (!el) { el = document.createElement('div'); el.id = 'demo-toast'; el.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:9999;background:#f47c20;color:#111;font:600 14px system-ui,sans-serif;padding:10px 16px;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.4);max-width:92vw;text-align:center'; document.body.appendChild(el); }
    el.textContent = msg; el.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.style.display = 'none'; }, 3800);
  }

  function handleApi(method, pathq, headers, body) {
    var login = userFromAuth(headers);
    var path = pathq.split('?')[0];
    if (path === '/health') return json(200, { status: 'ok', product: 'DITROID CCTVG', mode: 'demo-html' });
    if (path === '/auth/login' && method === 'POST') {
      var b = {}; try { b = JSON.parse(body || '{}'); } catch (e) { /* */ }
      var l = String(b.login || '').trim().toLowerCase();
      var u = D.users[l];
      if (!u) return json(401, { code: 'INVALID_CREDENTIALS', message: 'Nieprawidłowy login lub hasło. W wersji DEMO użyj przycisków kont poniżej.' });
      if (b.password !== D.password) return json(401, { code: 'INVALID_CREDENTIALS', message: 'Nieprawidłowe hasło. Hasło DEMO: ' + D.password });
      var r = JSON.parse(JSON.stringify(u.login)); r.accessToken = 'demo-' + l; r.refreshToken = 'demo-' + l; r.mustChangePassword = false;
      return json(200, r);
    }
    if (path === '/auth/refresh') { var lg = (JSON.parse(body || '{}').refreshToken || '').replace(/^demo-/, ''); return json(200, { accessToken: 'demo-' + lg, refreshToken: 'demo-' + lg }); }
    if (!login || !D.users[login]) return json(401, { code: 'UNAUTHORIZED', message: 'Zaloguj się.' });
    if (path === '/auth/logout') return json(200, { ok: true });
    if (path === '/events/poll') return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify({ cursor: 0, events: [] }), { status: 200, headers: { 'content-type': 'application/json' } })); }, 20000); });
    var E = window.__ditroidDemoEngine;
    var qi = pathq.indexOf('?'); var qp = params(qi >= 0 ? pathq.slice(qi) : '');
    if (method === 'GET') {
      try {
        var eg = E && E.get(login, path, qp);
        if (eg !== undefined) { if (eg && eg.blob) return Promise.resolve(new Response(eg.blob, { status: 200, headers: { 'content-type': eg.blob.type || 'application/octet-stream' } })); return json(200, eg); }
      } catch (ex) { return json(ex.status || 500, { code: ex.code || 'ERROR', message: ex.message }); }
      var hit = lookup(login, pathq);
      if (hit) {
        if (hit.b) { var bl = D.blobs[hit.b]; return Promise.resolve(new Response(b64ToBlob(bl.d, bl.t), { status: 200, headers: { 'content-type': bl.t, 'content-disposition': hit.disp || '' } })); }
        return json(hit.s, hit.s < 400 && E ? E.patch(login, path, qp, hit.j) : hit.j);
      }
      if (E && path === '/attachments' && qp.entityType) return json(200, E.patch(login, path, qp, []));
      var last = path.split('/').pop();
      if (UUID_RE.test(last) || /\.(pdf|xlsx|csv)$/.test(path) || /format=/.test(pathq)) return json(404, { code: 'DEMO', message: 'Ten element nie jest dostępny w wersji DEMO HTML (pełna wersja wymaga serwera).' });
      return json(200, []);
    }
    try {
      var bodyObj = {}; try { bodyObj = typeof body === 'string' ? JSON.parse(body || '{}') : {}; } catch (e2) { bodyObj = {}; }
      var ep = E && E.post(login, method, path, qp, bodyObj, headers, typeof body === 'string' ? null : body);
      if (ep !== undefined) return json(ep.status, ep.json);
    } catch (ex2) { return json(ex2.status || 500, { code: ex2.code || 'ERROR', message: ex2.message }); }
    // ---- zapisy: symulacja (bez trwałego zapisu) ----
    var inb = {}; try { inb = typeof body === 'string' ? JSON.parse(body || '{}') : {}; } catch (e) { inb = {}; }
        if (path === '/failures' && method === 'POST') {
      var n = 'AW/DEMO/' + String(++seq).slice(-4);
      demoToast('DEMO HTML: zgłoszenie ' + n + ' zasymulowane — w pełnej wersji trafia na serwer i do brygadzisty.');
      var ms = (lookup(login, '/machines') || {}).j || []; var mm = ms.filter(function (x) { return x.id === inb.machineId; })[0];
      return json(201, { id: uuid(), number: n, workOrderId: uuid(), workOrderNumber: 'ZL/DEMO/' + String(seq).slice(-4), receivedAtUtc: new Date().toISOString(), machineId: inb.machineId, machineNumber: mm ? mm.number : '', notifiedCount: 3 });
    }
    if (path === '/sync/push') { var res = (inb.mutations || []).map(function (m) { return { clientMutationId: m.clientMutationId, status: 'OK', response: { id: uuid(), number: 'AW/DEMO/' + String(++seq).slice(-4) } }; }); return json(200, { results: res }); }
    if (/\/read$/.test(path) || /notifications/.test(path)) return json(200, { ok: true });
    demoToast('Wersja DEMO HTML: operacja zasymulowana — zmiany nie są zapisywane (pełna wersja działa z serwerem zakładu).');
    return json(200, { ok: true, demo: true, id: uuid() });
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url;
    init = init || {};
    var m = /\/api\/v1(\/[^#]*)$/.exec(url);
    if (m) {
      var h = init.headers || {};
      if (typeof Headers !== 'undefined' && h instanceof Headers) { var o = {}; h.forEach(function (v, k) { o[k] = v; }); h = o; }
      var b = init.body;
      return handleApi((init.method || 'GET').toUpperCase(), m[1], h, b);
    }
    if (/\/bridge\//.test(url)) return Promise.resolve(new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } }));
    return origFetch ? origFetch(input, init) : Promise.reject(new Error('fetch'));
  };

  // WebSocket zdarzeń na żywo — atrapa (brak serwera)
  function FakeWS() {
    var self = this; this.readyState = 0;
    setTimeout(function () { self.readyState = 1; if (self.onopen) self.onopen({}); }, 30);
  }
  FakeWS.prototype.send = function (m) { var self = this; try { if (JSON.parse(m).type === 'auth') setTimeout(function () { if (self.onmessage) self.onmessage({ data: JSON.stringify({ type: 'ready', cursor: 0 }) }); }, 30); } catch (e) { /* */ } };
  FakeWS.prototype.close = function () { this.readyState = 3; };
  window.WebSocket = FakeWS;

  // Panel szybkiego logowania na ekranie logowania
  function quickLogin(login) {
    var u = document.querySelector('input[autocomplete=username]'), p = document.querySelector('input[type=password]');
    if (!u || !p) return;
    var set = function (el, v) { var d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    set(u, login); set(p, D.password);
    setTimeout(function () { var b = document.querySelector('button[type=submit]'); if (b) b.click(); }, 60);
  }
  window.__ditroidDemoLogin = quickLogin;
  function panel() {
    var form = document.querySelector('.login');
    var ex = document.getElementById('demo-panel');
    if (!form) { if (ex) ex.remove(); return; }
    var auto = sessionStorage.getItem('demo.autologin');
    if (auto && document.querySelector('input[autocomplete=username]')) { sessionStorage.removeItem('demo.autologin'); setTimeout(function () { quickLogin(auto); }, 50); }
    if (ex) return;
    var div = document.createElement('div'); div.id = 'demo-panel';
    div.style.cssText = 'margin:14px auto 0;max-width:560px;background:#222932;border:1px solid #f47c20;border-radius:12px;padding:14px;color:#e6e8eb;font:14px system-ui,sans-serif';
    div.innerHTML = '<b style="color:#f47c20">WERSJA DEMO HTML</b> — działa bez serwera, dane fikcyjne. Wybierz rolę:<div id="demo-btns" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"></div><div style="margin-top:10px;color:#9aa3ad;font-size:12px">Hasło do wszystkich kont: <b>' + D.password + '</b>. Wersja interaktywna: zgłoszenia, przydziały, naprawy, podpisy, akceptacje i dopuszczenia działają i są zapamiętywane w tej przeglądarce (przycisk „Testy DEMO” → reset). Pełna wersja: serwer w sieci zakładu (instalator Windows) + aplikacje Windows/Android.</div>';
    form.parentNode.appendChild(div);
    Object.keys(D.users).forEach(function (l) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = ROLE_NAMES[l] || l;
      b.style.cssText = 'background:#2f3843;color:#fff;border:1px solid #4a5563;border-radius:8px;padding:9px 12px;font:600 14px system-ui,sans-serif;cursor:pointer';
      b.onclick = function () { quickLogin(l); };
      div.querySelector('#demo-btns').appendChild(b);
    });
  }
  new MutationObserver(panel).observe(document.documentElement, { childList: true, subtree: true });

  // ---------------- Panel testów ręcznych ----------------
  var TESTS = [
    ['T01', 'Logowanie i role', 'Zaloguj się kolejno każdą rolą (przycisk „Zmień rolę”). Sprawdź menu: mechanik — praca na telefonie; dyrekcja — tylko KPI i raporty; IT — panel serwera, bez zleceń.', 'Każda rola widzi wyłącznie swoje moduły.'],
    ['T02', 'Zgłoszenie awarii (telefon)', 'Mechanik (telefon) → ZGŁOŚ AWARIĘ → wybierz maszynę → priorytet Wysoki + „Maszyna zatrzymana” → opis + zdjęcie (Dołącz) → WYŚLIJ.', 'Numer AW/DEMO/…; maszyna ma stan „Awaria / postój”.'],
    ['T03', 'Powiadomienie i przydział', 'Brygadzista A → dzwonek: nowa awaria → otwórz zlecenie ZL/DEMO/… → Przydziel → zaznacz Mechanik 01 → Przydziel.', 'Status „Przydzielone”, oś czasu: przydzielono; Mechanik 01 dostaje powiadomienie.'],
    ['T04', 'Realizacja naprawy', 'Mechanik → Zadania → zlecenie → Start → zakładka Zdjęcia: Zdjęcie PO → Czas i części: Stop, Wydaj część → Ukończ (podpis): opis + hasło.', 'Status „Ukończone”, licznik czasu, część na liście, maszyna „Czeka na dopuszczenie”.'],
    ['T05', 'Podpis złym hasłem', 'Przy „Ukończ (podpis)” lub akceptacji wpisz złe hasło.', 'Podpis odrzucony, status bez zmian.'],
    ['T06', 'Odrzucenie naprawy', 'Brygadzista A → zlecenie Ukończone → Odrzuć z uzasadnieniem.', 'Zlecenie wraca do „W trakcie”, wykonawca dostaje powiadomienie.'],
    ['T07', 'Akceptacja', 'Po ponownym ukończeniu: Brygadzista A → Akceptuj (hasło).', 'Status „Zaakceptowane”; kierownik dostaje informację o dopuszczeniu.'],
    ['T08', 'Blokada „Pracuje” przed dopuszczeniem', 'Kierownik → karta maszyny → Zmień stan → Pracuje.', 'Odmowa: maszyna czeka na dopuszczenie.'],
    ['T09', 'Dopuszczenie maszyny', 'Kierownik → karta maszyny → Dopuszczenie → Dopuść + „ustaw Pracuje” → hasło.', 'Stan „Pracuje”, dopuszczenie „Potwierdzona”.'],
    ['T10', 'Zakończenie formalne', 'Brygadzista/Kierownik → zlecenie Zaakceptowane → Zakończ formalnie.', 'Status „Zakończone”, zgłoszenie zamknięte, znika z otwartych.'],
    ['T11', 'Uprawnienia', 'Mechanik: wejdź na #/it i spróbuj zaakceptować cudzą naprawę; Dyrekcja: #/awarie; IT: #/awarie.', 'Brak dostępu / komunikat o uprawnieniach.'],
    ['T12', 'Messenger', 'Kierownik → Messenger → rozmowa → wyślij wiadomość; zmień rolę na odbiorcę.', 'Wiadomość widoczna w rozmowie.'],
    ['T13', 'Raporty', 'Kierownik → Raporty → PDF / Excel / CSV; Przekazanie zmiany → Podgląd A4.', 'Pliki otwierają się (dane fikcyjne).'],
    ['T14', 'Widok telefonu i tabletu', 'Na komputerze: F12 → Ctrl+Shift+M (telefon 412 px, tablet 800 px) lub otwórz link na telefonie.', 'Dolny pasek nawigacji, czytelne przyciski, brak uciętych elementów.'],
    ['T15', 'Pulpit i liczniki', 'Po T02–T10 sprawdź pulpit kierownika: otwarte awarie, zadania, do akceptacji, stan maszyn.', 'Liczby zgodne z wykonanymi krokami.'],
  ];
  var RES_KEY = 'ditroid.demo.tests.v1';
  var res = {}; try { res = JSON.parse(localStorage.getItem(RES_KEY) || '{}'); } catch (e) { res = {}; }
  var saveRes = function () { try { localStorage.setItem(RES_KEY, JSON.stringify(res)); } catch (e) { /* */ } };
  var css = document.createElement('style');
  css.textContent = '#dt-btn{position:fixed;right:14px;bottom:96px;z-index:9990;background:#f47c20;color:#111;border:0;border-radius:24px;padding:11px 16px;font:700 14px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45);cursor:pointer}' +
    '@media(min-width:900px){#dt-btn{bottom:18px}}' +
    '#dt-panel{position:fixed;right:10px;bottom:10px;top:10px;width:min(460px,calc(100vw - 20px));z-index:9995;background:#151a20;color:#e6e8eb;border:1px solid #f47c20;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.6);display:flex;flex-direction:column;font:14px system-ui,sans-serif}' +
    '#dt-panel header{padding:12px 14px;border-bottom:1px solid #39424e;display:flex;gap:8px;align-items:center}#dt-panel header b{color:#f47c20;flex:1;font-size:16px}' +
    '#dt-panel .body{overflow:auto;padding:10px 14px;flex:1}#dt-panel .t{border:1px solid #39424e;border-radius:10px;padding:10px;margin-bottom:10px;background:#1c222a}' +
    '#dt-panel .t h4{margin:0 0 4px;font-size:14px}#dt-panel .t p{margin:4px 0;color:#c4cad1;font-size:13px}#dt-panel .t .exp{color:#9fd6a0}' +
    '#dt-panel .r{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}#dt-panel button.s{border:1px solid #4a5563;background:#2f3843;color:#fff;border-radius:8px;padding:6px 10px;font:600 13px system-ui;cursor:pointer}' +
    '#dt-panel button.s.on.ok{background:#1f7a3a;border-color:#2ea44f}#dt-panel button.s.on.bad{background:#9b1c1c;border-color:#e5484d}#dt-panel button.s.on.skip{background:#555}' +
    '#dt-panel textarea{width:100%;box-sizing:border-box;margin-top:6px;background:#0f1318;color:#e6e8eb;border:1px solid #39424e;border-radius:8px;padding:6px;font:13px system-ui;min-height:34px}' +
    '#dt-panel footer{padding:10px 14px;border-top:1px solid #39424e;display:flex;gap:8px;flex-wrap:wrap}#dt-panel select{background:#2f3843;color:#fff;border:1px solid #4a5563;border-radius:8px;padding:6px}';
  document.head.appendChild(css);
  function summaryText() { var c = { ok: 0, bad: 0, skip: 0 }; TESTS.forEach(function (t) { var r = res[t[0]]; if (r && r.s) c[r.s]++; }); return 'Zaliczone ' + c.ok + ' • Błędy ' + c.bad + ' • Pominięte ' + c.skip + ' • z ' + TESTS.length; }
  function exportCsv() {
    var rows = [['ID', 'Test', 'Kroki', 'Oczekiwany rezultat', 'Wynik', 'Uwagi', 'Data']].concat(TESTS.map(function (t) { var r = res[t[0]] || {}; return [t[0], t[1], t[2], t[3], { ok: 'ZALICZONY', bad: 'BŁĄD', skip: 'POMINIĘTY' }[r.s] || 'NIE WYKONANO', r.n || '', r.at || '']; }));
    var csv = '\ufeff' + rows.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'DITROID_wyniki_testow_DEMO.csv'; a.click(); } catch (e) { /* */ }
  }
  function copyResults(btn) {
    var txt = TESTS.map(function (t) { var r = res[t[0]] || {}; return t[0] + '\t' + t[1] + '\t' + ({ ok: 'ZALICZONY', bad: 'BŁĄD', skip: 'POMINIĘTY' }[r.s] || 'NIE WYKONANO') + '\t' + (r.n || ''); }).join('\n');
    var done = function (ok) { btn.textContent = ok ? 'Skopiowano ✓' : 'Kopiowanie zablokowane'; setTimeout(function () { btn.textContent = 'Kopiuj wyniki'; }, 2000); };
    try { navigator.clipboard.writeText('DITROID — wyniki testów DEMO\n' + txt).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
  }
  // potwierdzenie bez window.confirm (zablokowane w osadzonej ramce): drugie kliknięcie w ciągu 4 s
  function twice(btn, label, fn) { if (btn.dataset.arm) { fn(); return; } btn.dataset.arm = '1'; var o = btn.textContent; btn.textContent = label; setTimeout(function () { delete btn.dataset.arm; btn.textContent = o; }, 4000); }
  function render() {
    var p = document.getElementById('dt-panel'); if (!p) return;
    var who = (JSON.parse(localStorage.getItem('ditroid.session') || 'null') || {}).user;
    p.innerHTML = '<header><b>Testy DEMO</b><button class="s" id="dt-close">Zamknij</button></header>' +
      '<div class="body"><p style="margin:0 0 8px;color:#c4cad1">Zalogowano: <b>' + (who ? who.displayName : '—') + '</b>. Dane DEMO są wspólne dla wszystkich ról w tej przeglądarce — zmień rolę, aby zobaczyć efekt u innej osoby. ' + summaryText() + '</p>' +
      TESTS.map(function (t) { var r = res[t[0]] || {}; return '<div class="t" data-id="' + t[0] + '"><h4>' + t[0] + ' — ' + t[1] + '</h4><p>' + t[2] + '</p><p class="exp">Oczekiwane: ' + t[3] + '</p><div class="r">' +
        ['ok:Zaliczony', 'bad:Błąd', 'skip:Pomiń'].map(function (x) { var k = x.split(':'); return '<button class="s ' + k[0] + (r.s === k[0] ? ' on' : '') + '" data-s="' + k[0] + '">' + k[1] + '</button>'; }).join('') +
        '</div><textarea placeholder="Uwagi (co nie działa, na jakim urządzeniu)">' + (r.n || '').replace(/</g, '&lt;') + '</textarea></div>'; }).join('') + '</div>' +
      '<footer><select id="dt-role"><option value="">Zmień rolę…</option>' + Object.keys(D.users).map(function (l) { return '<option value="' + l + '">' + (ROLE_NAMES[l] || l) + '</option>'; }).join('') + '</select>' +
      '<button class="s" id="dt-csv">Eksport wyników (CSV)</button><button class="s" id="dt-copy">Kopiuj wyniki</button><button class="s" id="dt-reset">Reset danych DEMO</button><button class="s" id="dt-clear">Wyczyść wyniki</button></footer>';
    p.querySelector('#dt-close').onclick = function () { p.remove(); };
    p.querySelectorAll('.t').forEach(function (el) {
      var id = el.getAttribute('data-id');
      el.querySelectorAll('button.s').forEach(function (b) { b.onclick = function () { res[id] = Object.assign(res[id] || {}, { s: b.getAttribute('data-s'), at: new Date().toLocaleString('pl-PL') }); saveRes(); render(); }; });
      el.querySelector('textarea').onchange = function (e) { res[id] = Object.assign(res[id] || {}, { n: e.target.value }); saveRes(); };
    });
    p.querySelector('#dt-role').onchange = function (e) { if (!e.target.value) return; localStorage.removeItem('ditroid.session'); sessionStorage.setItem('demo.autologin', e.target.value); location.hash = '#/'; location.reload(); };
    p.querySelector('#dt-csv').onclick = exportCsv;
    p.querySelector('#dt-copy').onclick = function (e) { copyResults(e.target); };
    p.querySelector('#dt-reset').onclick = function (e) { twice(e.target, 'Kliknij ponownie — reset', function () { window.__ditroidDemoEngine.reset(); location.reload(); }); };
    p.querySelector('#dt-clear').onclick = function (e) { twice(e.target, 'Kliknij ponownie — wyczyść', function () { res = {}; saveRes(); render(); }); };
  }
  function ensureBtn() {
    if (document.getElementById('dt-btn') || !document.body) return;
    var b = document.createElement('button'); b.id = 'dt-btn'; b.textContent = 'Testy DEMO';
    b.onclick = function () { var p = document.getElementById('dt-panel'); if (p) { p.remove(); return; } p = document.createElement('div'); p.id = 'dt-panel'; document.body.appendChild(p); render(); };
    document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureBtn); else ensureBtn();
})();
