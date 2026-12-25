// DITROID — silnik interaktywnego DEMO (bez serwera). Odtwarza zasady serwera dla głównych procesów:
// zgłoszenie → zlecenie → przydział → start/czas → zdjęcia → ukończenie z podpisem → akceptacja/odrzucenie → zakończenie
// → dopuszczenie maszyny; uprawnienia ról, powiadomienia, Messenger. Stan w localStorage przeglądarki (reset w panelu testów).
(function () {
  'use strict';
  var D = window.__DITROID_DEMO;
  var KEY = 'ditroid.demo.state.v2';
  var MEM = { att: {}, attByEntity: {} }; // zdjęcia z tej sesji (pamięć przeglądarki)
  var K = 'kierownik';
  var rec = function (login, p) { var u = D.users[login]; var h = u && u.get[p]; return h ? h.j : undefined; };
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  var now = function () { return new Date().toISOString(); };
  var uid = function () { return 'dddd' + Math.random().toString(16).slice(2, 6) + '-' + Math.random().toString(16).slice(2, 6) + '-4' + Math.random().toString(16).slice(2, 5) + '-8' + Math.random().toString(16).slice(2, 5) + '-' + (Date.now().toString(16) + Math.random().toString(16).slice(2)).slice(0, 12); };

  function initState() {
    var s = { v: 2, created: now(), seq: 100, wos: {}, fails: {}, machines: {}, notifs: {}, msgs: {}, nextEventId: 10000 };
    Object.keys(D.users[K].get).forEach(function (p) {
      var m = /^\/work-orders\/([0-9a-f-]{36})$/.exec(p); if (m) s.wos[m[1]] = clone(D.users[K].get[p].j);
      var f = /^\/failures\/([0-9a-f-]{36})$/.exec(p); if (f) s.fails[f[1]] = clone(D.users[K].get[p].j);
    });
    (rec(K, '/machines') || []).forEach(function (m) { s.machines[m.id] = { state: m.state, release_state: m.release_state }; });
    Object.keys(s.wos).forEach(function (id) { s.wos[id].origStatus = s.wos[id].status; });
    return s;
  }
  var S;
  function load() { try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; } if (!S || S.v !== 2) { S = initState(); save(); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* pełna pamięć — DEMO działa dalej w pamięci */ } }
  load();

  // ---------- tożsamość ----------
  function me(login) { return rec(login, '/me'); }
  function role(login) { return (me(login) || { user: {} }).user.role; }
  function perms(login) { return (me(login) || {}).permissions || []; }
  function empId(login) { var m = me(login); return m && m.employee ? m.employee.id : null; }
  function crewIds(login) { var m = me(login); return m ? (m.crews || []).map(function (c) { return c.id; }) : []; }
  function name(login) { var m = me(login); return m ? m.user.displayName : login; }
  function loginOfEmployee(eid) { var r = null; Object.keys(D.users).forEach(function (l) { if (empId(l) === eid) r = l; }); return r; }
  function employees() { return rec(K, '/employees') || []; }
  function machineList() { return rec(K, '/machines') || []; }
  function machineById(id) { return machineList().filter(function (m) { return m.id === id; })[0]; }
  function supervise(login, wo) { var r = role(login); return r === 'MANAGER' || (r === 'BRIGADIER' && (me(login).brigadierCrewIds || []).indexOf(wo.crew_id) >= 0); }
  function canSeeWo(login, wo) {
    var r = role(login);
    if (r === 'MANAGER' || r === 'BRIGADIER') return true;
    if (r === 'WORKER') return crewIds(login).indexOf(wo.crew_id) >= 0 || wo.assignments.some(function (a) { return !a.unassigned_at_utc && a.employee_id === empId(login); }) || (wo.failure && wo.failure.created_by_login === login);
    return false;
  }
  function err(status, code, message) { var e = new Error(message); e.status = status; e.code = code; throw e; }

  // ---------- widoki ----------
  function machineFields(wo) { var m = S.machines[wo.machine_id] || {}; wo.machine_state = m.state || wo.machine_state; wo.release_state = m.release_state || wo.release_state; return wo; }
  function totals(wo) {
    var mins = 0; wo.timeEntries.forEach(function (t) { if (t.kind === 'PRACA') mins += Math.round(((t.ended_at_utc ? new Date(t.ended_at_utc) : new Date()) - new Date(t.started_at_utc)) / 60000); });
    var cost = 0; wo.parts.forEach(function (p) { cost += (p.unit_price || 0) * p.qty; });
    return { workMinutes: mins, partsCost: cost, partsCostIncomplete: false, currency: 'PLN' };
  }
  function woDetail(login, wo) {
    var d = machineFields(clone(wo)); delete d.origStatus;
    d.totals = totals(d);
    d.photo_count = (MEM.attByEntity['WORK_ORDER:' + wo.id] || []).length + (d.photo_count || 0);
    d.canAct = {
      assign: (role(login) === 'MANAGER' || role(login) === 'BRIGADIER') && ['ZGLOSZONE', 'PRZYDZIELONE', 'NIEUKONCZONE'].indexOf(wo.status) >= 0,
      start: ['PRZYDZIELONE', 'NIEUKONCZONE'].indexOf(wo.status) >= 0,
      complete: wo.status === 'W_TRAKCIE', approve: wo.status === 'UKONCZONE' && supervise(login, wo), close: wo.status === 'ZAAKCEPTOWANE' && supervise(login, wo),
      reopen: wo.status === 'ZAKONCZONE' && perms(login).indexOf('wo.reopen') >= 0, release: perms(login).indexOf('machine.release') >= 0,
    };
    return d;
  }
  var LIST_KEYS = ['id', 'number', 'wo_type', 'title', 'description', 'status', 'priority', 'crew_id', 'due_at_utc', 'started_at_utc', 'completed_at_utc', 'created_at_utc', 'row_version', 'profession_codes', 'failure_id', 'machine_id', 'machine_number', 'machine_name', 'machine_state', 'release_state', 'area_name', 'line_name', 'crew_code', 'crew_name', 'failure_number', 'machine_stopped', 'assignees', 'photo_count'];
  function woItem(wo) { var d = machineFields(clone(wo)); var o = {}; LIST_KEYS.forEach(function (k) { o[k] = d[k]; }); return o; }
  var PR = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
  function woList(login, q) {
    var r = role(login); if (['WORKER', 'BRIGADIER', 'MANAGER'].indexOf(r) < 0) err(403, 'FORBIDDEN', 'Ta rola widzi wyłącznie dane zagregowane.');
    var list = Object.keys(S.wos).map(function (k) { return S.wos[k]; }).filter(function (w) { return canSeeWo(login, w); });
    if (q.mine === '1') list = list.filter(function (w) { return w.assignments.some(function (a) { return !a.unassigned_at_utc && a.employee_id === empId(login); }); });
    if (q.status) { var st = q.status.split(','); list = list.filter(function (w) { return st.indexOf(w.status) >= 0; }); }
    if (q.open === '1') list = list.filter(function (w) { return ['ZAKONCZONE', 'ODRZUCONE'].indexOf(w.status) < 0; });
    ['crewId:crew_id', 'machineId:machine_id', 'priority:priority', 'type:wo_type'].forEach(function (p) { var a = p.split(':'); if (q[a[0]]) list = list.filter(function (w) { return w[a[1]] === q[a[0]]; }); });
    if (q.q) { var t = q.q.toLowerCase(); list = list.filter(function (w) { return (w.number + ' ' + w.title + ' ' + w.machine_number + ' ' + w.machine_name).toLowerCase().indexOf(t) >= 0; }); }
    list.sort(function (a, b) { return (PR[a.priority] - PR[b.priority]) || (b.created_at_utc > a.created_at_utc ? 1 : -1); });
    return list.slice(0, Number(q.limit) || 50).map(woItem);
  }
  function failItem(f) {
    var w = Object.keys(S.wos).map(function (k) { return S.wos[k]; }).filter(function (x) { return x.failure_id === f.id; })[0];
    var m = machineById(f.machine_id) || {};
    return { id: f.id, number: f.number, title: f.title, description: f.description, priority: f.priority, status: f.status, source: f.source, machine_stopped: f.machine_stopped, received_at_utc: f.received_at_utc, category: f.category, row_version: f.row_version,
      machine_id: f.machine_id, machine_number: m.number, machine_name: m.name, machine_state: (S.machines[f.machine_id] || {}).state, reported_by_name: f.reported_by_name,
      work_order_id: w ? w.id : null, work_order_number: w ? w.number : null, wo_status: w ? w.status : null, crew_code: w ? w.crew_code : null };
  }
  function failList(login, q) {
    var r = role(login); if (['WORKER', 'BRIGADIER', 'MANAGER', 'TERMINAL'].indexOf(r) < 0) err(403, 'FORBIDDEN', 'Ta rola widzi wyłącznie dane zagregowane.');
    var list = Object.keys(S.fails).map(function (k) { return S.fails[k]; }).filter(function (f) {
      if (r !== 'WORKER') return true;
      if (f.created_by_login === login || f.reported_by === me(login).user.id) return true;
      return Object.keys(S.wos).some(function (k) { var w = S.wos[k]; return w.failure_id === f.id && canSeeWo(login, w); });
    });
    if (q.status) { var st = q.status.split(','); list = list.filter(function (f) { return st.indexOf(f.status) >= 0; }); }
    if (q.machineId) list = list.filter(function (f) { return f.machine_id === q.machineId; });
    list.sort(function (a, b) { return b.received_at_utc > a.received_at_utc ? 1 : -1; });
    return list.slice(0, Number(q.limit) || 50).map(failItem);
  }
  function failDetail(login, f) {
    var d = clone(f); var m = machineById(f.machine_id);
    if (m) d.machine = Object.assign({}, d.machine || {}, m, S.machines[m.id] || {});
    d.workOrders = Object.keys(S.wos).map(function (k) { return S.wos[k]; }).filter(function (w) { return w.failure_id === f.id; }).map(woItem);
    return d;
  }

  // ---------- zdarzenia, powiadomienia ----------
  function event(wo, login, type, from, to, note, data) { wo.events.push({ id: ++S.nextEventId, work_order_id: wo.id, type: type, from_status: from || null, to_status: to || null, note: note || null, data: data || {}, user_id: me(login).user.id, user_name: name(login), at_utc: now() }); }
  function notify(logins, n) {
    logins.forEach(function (l) { if (!l || !D.users[l]) return; (S.notifs[l] = S.notifs[l] || []).unshift(Object.assign({ id: uid(), body: null, priority: 'NORMAL', created_at_utc: now(), seen_at_utc: null, ack_at_utc: null }, n)); });
  }
  function supervisors(wo) { return Object.keys(D.users).filter(function (l) { return role(l) === 'MANAGER' || (role(l) === 'BRIGADIER' && (me(l).brigadierCrewIds || []).indexOf(wo.crew_id) >= 0); }); }
  function assigneeLogins(wo) { return wo.assignments.filter(function (a) { return !a.unassigned_at_utc; }).map(function (a) { return loginOfEmployee(a.employee_id); }); }
  function setStatus(wo, login, to, type, note) { var from = wo.status; wo.status = to; wo.row_version++; event(wo, login, type, from, to, note); }
  function getWo(login, id) { var wo = S.wos[id]; if (!wo || !canSeeWo(login, wo)) err(404, 'NOT_FOUND', 'Nie znaleziono zlecenia.'); return wo; }
  function needPw(h) { if (!h['x-confirm-password']) err(401, 'REAUTH_REQUIRED', 'Wymagane potwierdzenie hasłem.'); if (h['x-confirm-password'] !== D.password) err(401, 'REAUTH_FAILED', 'Nieprawidłowe hasło — podpis odrzucony.'); }
  function closeOpenTime(wo, login) { wo.timeEntries.forEach(function (t) { if (!t.ended_at_utc && (!login || t.employee_id === empId(login))) t.ended_at_utc = now(); }); }

  // ---------- operacje ----------
  function createFailure(login, b) {
    var m = machineById(b.machineId); if (!m) err(400, 'VALIDATION', 'Wybierz maszynę.');
    if (!b.title || !String(b.title).trim()) err(400, 'VALIDATION', 'Opisz, co się stało.');
    var crew = (me('brygadzista.a').crews || [])[0] || {};
    var n = ++S.seq; var fid = uid(), wid = uid(), t = now(), rid = me(login).user.id;
    S.fails[fid] = { id: fid, number: 'AW/DEMO/' + String(n).padStart(4, '0'), site_id: m.site_id, machine_id: m.id, title: b.title, description: b.description || null, category: b.category || null, priority: b.priority || 'MEDIUM', location_note: null,
      machine_stopped: !!b.machineStopped, source: b.source || 'APP', reported_by: rid, reporter_name: b.reporterName || null, received_at_utc: t, status: 'OTWARTA', cause: null, closed_at_utc: null, created_at_utc: t, created_by: rid, created_by_login: login, row_version: 1, reported_by_name: name(login), events: [] };
    var wo = { id: wid, number: 'ZL/DEMO/' + String(n).padStart(4, '0'), wo_type: 'CORRECTIVE', title: b.title, description: b.description || null, status: 'ZGLOSZONE', priority: b.priority || 'MEDIUM', crew_id: crew.id, due_at_utc: null, started_at_utc: null, completed_at_utc: null, created_at_utc: t, row_version: 1,
      profession_codes: [], failure_id: fid, machine_id: m.id, machine_number: m.number, machine_name: m.name, area_name: m.area_name, line_name: m.line_name, crew_code: crew.code, crew_name: crew.name, failure_number: S.fails[fid].number, machine_stopped: !!b.machineStopped,
      assignees: null, photo_count: 0, failure: clone(S.fails[fid]), assignments: [], events: [], timeEntries: [], parts: [], repairRecord: null, releases: [], rca: [], loto: [], origStatus: 'NOWE' };
    event(wo, login, 'UTWORZONO', null, 'ZGLOSZONE', null, { failureNumber: S.fails[fid].number });
    S.wos[wid] = wo;
    if (b.machineStopped) S.machines[m.id] = Object.assign({}, S.machines[m.id], { state: 'AWARIA_POSTOJ' });
    (b.attachmentIds || []).forEach(function (aid) { link(aid, 'FAILURE', fid, 'BEFORE'); });
    var who = supervisors(wo);
    notify(who, { type: 'FAILURE_REPORTED', title: 'Nowa awaria ' + S.fails[fid].number + ': ' + m.number + ' — ' + b.title, entity_type: 'WORK_ORDER', entity_id: wid, priority: ['HIGH', 'CRITICAL'].indexOf(b.priority) >= 0 ? 'URGENT' : 'NORMAL' });
    save();
    return { id: fid, number: S.fails[fid].number, workOrderId: wid, workOrderNumber: wo.number, receivedAtUtc: t, machineId: m.id, machineNumber: m.number, notifiedCount: who.length };
  }
  function woAction(login, id, action, b, h) {
    var wo = getWo(login, id); var r = role(login);
    if (b && b.rowVersion != null && b.rowVersion !== wo.row_version) err(409, 'CONFLICT', 'Zlecenie zostało zmienione na innym urządzeniu. Odśwież i porównaj wersje.');
    switch (action) {
      case 'assign': {
        if (r !== 'MANAGER' && r !== 'BRIGADIER') err(403, 'FORBIDDEN', 'Przydział wykonuje brygadzista lub kierownik.');
        if (!supervise(login, Object.assign({}, wo, { crew_id: b.crewId || wo.crew_id }))) err(403, 'FORBIDDEN', 'Możesz przydzielać tylko w swojej brygadzie.');
        if (['ZGLOSZONE', 'PRZYDZIELONE', 'NIEUKONCZONE'].indexOf(wo.status) < 0) err(409, 'INVALID_STATE', 'Nie można przydzielić zlecenia w tym statusie.');
        var emps = employees(); var t = now();
        wo.assignments.forEach(function (a) { if (!a.unassigned_at_utc && (b.employeeIds || []).indexOf(a.employee_id) < 0) a.unassigned_at_utc = t; });
        (b.employeeIds || []).forEach(function (eid, i) {
          if (wo.assignments.some(function (a) { return a.employee_id === eid && !a.unassigned_at_utc; })) return;
          var e = emps.filter(function (x) { return x.id === eid; })[0] || {};
          wo.assignments.push({ id: uid(), work_order_id: wo.id, employee_id: eid, assign_role: eid === b.responsibleEmployeeId || i === 0 ? 'ODPOWIEDZIALNY' : 'WYKONAWCA', assigned_by: me(login).user.id, assigned_at_utc: t, unassigned_at_utc: null, first_name: e.first_name, last_name: e.last_name, profession_code: e.profession_code, profession_name: e.profession_name, assigned_by_name: name(login) });
        });
        var crews = rec(K, '/crews') || []; var cr = crews.filter(function (c) { return c.id === (b.crewId || wo.crew_id); })[0];
        if (cr) { wo.crew_id = cr.id; wo.crew_code = cr.code; wo.crew_name = cr.name; }
        wo.profession_codes = b.professionCodes || wo.profession_codes; wo.due_at_utc = b.dueAt || wo.due_at_utc;
        wo.assignees = wo.assignments.filter(function (a) { return !a.unassigned_at_utc; }).map(function (a) { return a.first_name + ' ' + a.last_name; }).join(', ');
        var from = wo.status; if (from === 'ZGLOSZONE') wo.status = 'PRZYDZIELONE'; wo.row_version++;
        event(wo, login, 'PRZYDZIELONO', from, wo.status, null, { employees: wo.assignees });
        notify(assigneeLogins(wo), { type: 'WO_ASSIGNED', title: 'Przydzielono Ci zlecenie ' + wo.number + ': ' + wo.machine_number + ' — ' + wo.title, entity_type: 'WORK_ORDER', entity_id: wo.id, priority: 'NORMAL' });
        break; }
      case 'start': {
        if (['PRZYDZIELONE', 'NIEUKONCZONE'].indexOf(wo.status) < 0) err(409, 'INVALID_STATE', 'Pracę można rozpocząć po przydziale.');
        var mine = wo.assignments.some(function (a) { return !a.unassigned_at_utc && a.employee_id === empId(login); });
        if (!mine && r === 'WORKER') err(403, 'FORBIDDEN', 'Nie jesteś przypisany do tego zlecenia.');
        wo.started_at_utc = wo.started_at_utc || now();
        if (empId(login)) { var e = employees().filter(function (x) { return x.id === empId(login); })[0] || {}; wo.timeEntries.push({ id: uid(), work_order_id: wo.id, employee_id: empId(login), first_name: e.first_name, last_name: e.last_name, kind: 'PRACA', started_at_utc: now(), ended_at_utc: null }); }
        setStatus(wo, login, 'W_TRAKCIE', wo.status === 'NIEUKONCZONE' ? 'WZNOWIONO' : 'ROZPOCZETO');
        break; }
      case 'time-entries': {
        if (b.action === 'STOP') closeOpenTime(wo, login);
        else { var e2 = employees().filter(function (x) { return x.id === empId(login); })[0] || {}; wo.timeEntries.push({ id: uid(), work_order_id: wo.id, employee_id: empId(login), first_name: e2.first_name, last_name: e2.last_name, kind: 'PRACA', started_at_utc: now(), ended_at_utc: null }); }
        event(wo, login, b.action === 'STOP' ? 'STOP' : 'START');
        break; }
      case 'add-note': event(wo, login, 'NOTATKA', null, null, b.note); break;
      case 'incomplete': if (wo.status !== 'W_TRAKCIE') err(409, 'INVALID_STATE', 'Tylko zlecenie w trakcie.'); closeOpenTime(wo); setStatus(wo, login, 'NIEUKONCZONE', 'NIEUKONCZONO', b.reason); notify(supervisors(wo), { type: 'WO_INCOMPLETE', title: 'Nieukończone ' + wo.number + ': ' + b.reason, entity_type: 'WORK_ORDER', entity_id: wo.id }); break;
      case 'complete': {
        needPw(h);
        if (wo.status !== 'W_TRAKCIE') err(409, 'INVALID_STATE', 'Ukończyć można zlecenie w trakcie.');
        if (r === 'WORKER' && !wo.assignments.some(function (a) { return !a.unassigned_at_utc && a.employee_id === empId(login); })) err(403, 'FORBIDDEN', 'Ukończyć może wykonawca zlecenia.');
        closeOpenTime(wo);
        wo.completed_at_utc = now();
        wo.repairRecord = { what_done: b.whatDone, cause: b.cause || null, fault_removed: b.faultRemoved !== false, completed_by: me(login).user.id, completed_by_login: login, completed_by_name: name(login), completed_at_utc: now(), approved_by_name: null, handed_over_by_name: name(login), closed_by_name: null };
        S.machines[wo.machine_id] = Object.assign({}, S.machines[wo.machine_id], { release_state: 'OCZEKUJE' });
        setStatus(wo, login, 'UKONCZONE', 'UKONCZONO', b.whatDone);
        notify(supervisors(wo), { type: 'WO_COMPLETED', title: 'Do akceptacji: ' + wo.number + ' (' + wo.machine_number + ') — ukończył ' + name(login), entity_type: 'WORK_ORDER', entity_id: wo.id });
        break; }
      case 'approve': {
        needPw(h);
        if (wo.status !== 'UKONCZONE') err(409, 'INVALID_STATE', 'Akceptacja tylko po ukończeniu.');
        if (!supervise(login, wo)) err(403, 'FORBIDDEN', 'Akceptuje brygadzista brygady lub kierownik.');
        if (wo.repairRecord && wo.repairRecord.completed_by_login === login) err(409, 'SELF_APPROVAL', 'Nie można zaakceptować własnej naprawy.');
        wo.repairRecord = Object.assign({}, wo.repairRecord, { approved_by_name: name(login), approved_at_utc: now() });
        setStatus(wo, login, 'ZAAKCEPTOWANE', 'ZAAKCEPTOWANO');
        notify(Object.keys(D.users).filter(function (l) { return perms(l).indexOf('machine.release') >= 0; }), { type: 'RELEASE_PENDING', title: 'Maszyna ' + wo.machine_number + ' czeka na dopuszczenie (' + wo.number + ')', entity_type: 'MACHINE', entity_id: wo.machine_id });
        break; }
      case 'reject': {
        if (wo.status === 'UKONCZONE') { if (!supervise(login, wo)) err(403, 'FORBIDDEN', 'Brak uprawnień.'); setStatus(wo, login, 'W_TRAKCIE', 'ODRZUCONO_AKCEPTACJE', b.reason); notify(assigneeLogins(wo), { type: 'WO_REJECTED', title: 'Naprawa ' + wo.number + ' zwrócona: ' + b.reason, entity_type: 'WORK_ORDER', entity_id: wo.id }); }
        else if (wo.status === 'ZGLOSZONE') { setStatus(wo, login, 'ODRZUCONE', 'ODRZUCONO_ZGLOSZENIE', b.reason); var f = S.fails[wo.failure_id]; if (f) f.status = 'ODRZUCONA'; }
        else err(409, 'INVALID_STATE', 'Nie można odrzucić w tym statusie.');
        break; }
      case 'close': {
        if (wo.status !== 'ZAAKCEPTOWANE') err(409, 'INVALID_STATE', 'Zakończyć można zaakceptowane zlecenie.');
        if (!supervise(login, wo)) err(403, 'FORBIDDEN', 'Brak uprawnień.');
        wo.repairRecord = Object.assign({}, wo.repairRecord, { closed_by_name: name(login) });
        setStatus(wo, login, 'ZAKONCZONE', 'ZAKONCZONO');
        var fl = S.fails[wo.failure_id]; if (fl) { fl.status = 'ZAMKNIETA'; fl.closed_at_utc = now(); }
        break; }
      case 'reopen': if (perms(login).indexOf('wo.reopen') < 0) err(403, 'FORBIDDEN', 'Brak uprawnień.'); setStatus(wo, login, 'W_TRAKCIE', 'PONOWNIE_OTWARTO', b.reason); break;
      case 'parts': {
        var parts = rec(K, '/parts') || []; var p = parts.filter(function (x) { return x.id === b.partId; })[0] || { code: '?', name: 'Część', unit: 'szt.', unit_price: 0 };
        wo.parts.push({ id: uid(), work_order_id: wo.id, part_id: b.partId, qty: b.qty, unit_price: p.unit_price || p.last_price || 0, code: p.code, name: p.name, unit: p.unit, created_at_utc: now() });
        event(wo, login, 'CZESC', null, null, p.code + ' × ' + b.qty);
        break; }
      default: return null;
    }
    save();
    return woDetail(login, wo);
  }
  function releaseMachine(login, id, b, h) {
    needPw(h);
    if (perms(login).indexOf('machine.release') < 0) err(403, 'FORBIDDEN', 'Dopuszczenie maszyny wymaga osobnego uprawnienia osoby uprawnionej.');
    var st = S.machines[id] = Object.assign({}, S.machines[id]);
    st.release_state = b.decision === 'POTWIERDZONA' ? 'POTWIERDZONA' : 'NIEDOPUSZCZONA';
    if (b.decision === 'POTWIERDZONA' && b.setStateRunning) st.state = 'PRACUJE';
    Object.keys(S.wos).forEach(function (k) { var w = S.wos[k]; if (w.machine_id === id && ['ZAAKCEPTOWANE', 'ZAKONCZONE', 'UKONCZONE'].indexOf(w.status) >= 0) w.releases.push({ id: uid(), decision: b.decision, notes: b.notes || null, confirmed_at_utc: now(), confirmed_by_name: name(login) }); });
    save();
    return { ok: true, releaseState: st.release_state, state: st.state };
  }
  function machineState(login, id, b) {
    var st = S.machines[id] = Object.assign({}, S.machines[id]);
    if (b.state === 'PRACUJE' && ['OCZEKUJE', 'NIEDOPUSZCZONA'].indexOf(st.release_state) >= 0) err(409, 'RELEASE_REQUIRED', 'Maszyna czeka na dopuszczenie po naprawie — stan „Pracuje” możliwy dopiero po dopuszczeniu przez osobę uprawnioną.');
    st.state = b.state; save();
    return { ok: true, state: st.state };
  }

  // ---------- załączniki (pamięć sesji) ----------
  function link(aid, type, id, roleL) { var a = MEM.att[aid]; if (!a) return; a.meta.linkRole = roleL || 'GENERAL'; var k = type + ':' + id; (MEM.attByEntity[k] = MEM.attByEntity[k] || []).push(aid); }
  function upload(login, q, blob, headers) {
    var id = uid(); var nm = decodeURIComponent(headers['x-file-name'] || 'plik');
    var mime = (blob && blob.type) || (/\.pdf$/i.test(nm) ? 'application/pdf' : 'image/jpeg');
    MEM.att[id] = { blob: blob, meta: { id: id, mime: mime, kind: /^image/.test(mime) ? 'PHOTO' : 'DOCUMENT', originalName: nm, sizeBytes: blob ? blob.size : 0, hasThumbnail: false, uploadedBy: me(login).user.id, uploaderName: name(login), createdAt: now(), linkRole: 'GENERAL' } };
    if (q.linkType && q.linkId) { link(id, q.linkType, q.linkId, q.linkRole); if (q.linkType === 'WORK_ORDER' && S.wos[q.linkId]) { event(S.wos[q.linkId], login, 'ZDJECIE', null, null, (q.linkRole || '') + ' ' + nm); save(); } }
    return MEM.att[id].meta;
  }

  // ---------- publiczny interfejs dla shim ----------
  window.__ditroidDemoEngine = {
    reset: function () { S = initState(); save(); MEM.att = {}; MEM.attByEntity = {}; },
    summary: function () { var c = 0, f = 0; Object.keys(S.wos).forEach(function (k) { if (S.wos[k].origStatus === 'NOWE') c++; }); f = Object.keys(S.fails).length; return { newWos: c, failures: f, since: S.created }; },
    get: function (login, path, q) {
      var m;
      if ((m = /^\/work-orders\/([0-9a-f-]{36})$/.exec(path))) return woDetail(login, getWo(login, m[1]));
      if (path === '/work-orders') return woList(login, q);
      if ((m = /^\/failures\/([0-9a-f-]{36})$/.exec(path))) { var f = S.fails[m[1]]; if (!f) err(404, 'NOT_FOUND', 'Nie znaleziono.'); return failDetail(login, f); }
      if (path === '/failures') return failList(login, q);
      if ((m = /^\/attachments\/([0-9a-f-]{36})\/content$/.exec(path)) && MEM.att[m[1]]) return { blob: MEM.att[m[1]].blob };
      return undefined;
    },
    patch: function (login, path, q, data) {
      var m;
      if (path === '/attachments' && q.entityType && Array.isArray(data)) return data.concat((MEM.attByEntity[q.entityType + ':' + q.entityId] || []).map(function (a) { return MEM.att[a].meta; }));
      if (path === '/machines' && Array.isArray(data)) return data.map(function (x) { return Object.assign({}, x, S.machines[x.id] || {}); });
      if ((m = /^\/machines\/([0-9a-f-]{36})$/.exec(path)) && data) return Object.assign({}, data, S.machines[m[1]] || {});
      if (path === '/notifications' && data) {
        var extra = (S.notifs[login] || []).filter(function (n) { return q.unseen !== '1' || !n.seen_at_utc; });
        if (Array.isArray(data)) return extra.concat(data);
        return Object.assign({}, data, { items: extra.concat(data.items || []), unseen: (data.unseen || 0) + extra.filter(function (n) { return !n.seen_at_utc; }).length });
      }
      if ((m = /^\/conversations\/([0-9a-f-]{36})\/messages$/.exec(path)) && Array.isArray(data)) return data.concat(S.msgs[m[1]] || []);
      if (path === '/dashboard' && data && data.kpis) {
        var d = clone(data); var r = role(login);
        if (['WORKER', 'BRIGADIER', 'MANAGER'].indexOf(r) >= 0) {
          var open = Object.keys(S.wos).map(function (k) { return S.wos[k]; }).filter(function (w) { return ['ZAKONCZONE', 'ODRZUCONE'].indexOf(w.status) < 0 && (r !== 'WORKER' || crewIds(login).indexOf(w.crew_id) >= 0); });
          d.kpis.openTasks = open.length; d.kpis.toApprove = open.filter(function (w) { return w.status === 'UKONCZONE'; }).length;
          var of = Object.keys(S.fails).map(function (k) { return S.fails[k]; }).filter(function (f) { return f.status === 'OTWARTA'; });
          d.kpis.openFailures = of.length; d.kpis.urgentFailures = of.filter(function (f) { return f.priority === 'HIGH' || f.priority === 'CRITICAL'; }).length;
        }
        var bs = {}; Object.keys(S.machines).forEach(function (k) { var st = S.machines[k].state; bs[st] = (bs[st] || 0) + 1; });
        d.kpis.byState = bs; d.kpis.running = bs.PRACUJE || 0; d.kpis.attention = bs.WYMAGA_UWAGI || 0; d.kpis.stopped = bs.AWARIA_POSTOJ || 0; d.kpis.off = (bs.WYLACZONA || 0) + (bs.SERWIS || 0); d.kpis.unknown = bs.NIEZNANY || 0;
        var today = new Date().toISOString().slice(0, 10); var add = Object.keys(S.fails).filter(function (k) { return S.fails[k].created_by_login && S.fails[k].received_at_utc.slice(0, 10) === today; }).length;
        if (d.failures30d && d.failures30d.length) d.failures30d[d.failures30d.length - 1].n += add;
        return d;
      }
      return data;
    },
    post: function (login, method, path, q, body, headers, blob) {
      var m;
      if (path === '/failures' && method === 'POST') return { status: 201, json: createFailure(login, body) };
      if (path === '/sync/push') return { status: 200, json: { results: (body.mutations || []).map(function (x) { try { if (x.op === 'failure.create') return { clientMutationId: x.clientMutationId, status: 'OK', response: createFailure(login, x.payload) }; if (x.op === 'wo.note') { woAction(login, x.payload.workOrderId, 'add-note', x.payload, headers); return { clientMutationId: x.clientMutationId, status: 'OK' }; } return { clientMutationId: x.clientMutationId, status: 'OK' }; } catch (e) { return { clientMutationId: x.clientMutationId, status: 'ERROR', message: e.message }; } }) } };
      if (path === '/attachments' && method === 'POST') return { status: 201, json: upload(login, q, blob, headers) };
      if (/^\/attachments\/[0-9a-f-]{36}\/thumbnail$/.test(path)) return { status: 200, json: { ok: true } };
      if (path === '/attachment-links') { link(body.attachmentId, body.entityType, body.entityId, body.role); return { status: 200, json: { ok: true } }; }
      if ((m = /^\/work-orders\/([0-9a-f-]{36})\/([a-z-]+)$/.exec(path))) { var r = woAction(login, m[1], m[2], body, headers); if (r) return { status: 200, json: r }; }
      if (method === 'PATCH' && (m = /^\/work-orders\/([0-9a-f-]{36})$/.exec(path))) { var w = getWo(login, m[1]); if (body.rowVersion != null && body.rowVersion !== w.row_version) err(409, 'CONFLICT', 'Zlecenie zostało zmienione.'); ['title', 'description', 'priority'].forEach(function (k) { if (body[k] !== undefined) w[k] = body[k]; }); w.row_version++; event(w, login, 'EDYCJA'); save(); return { status: 200, json: woDetail(login, w) }; }
      if ((m = /^\/machines\/([0-9a-f-]{36})\/release-confirmation$/.exec(path))) return { status: 200, json: releaseMachine(login, m[1], body, headers) };
      if ((m = /^\/machines\/([0-9a-f-]{36})\/state$/.exec(path))) return { status: 200, json: machineState(login, m[1], body) };
      if ((m = /^\/conversations\/([0-9a-f-]{36})\/messages$/.exec(path))) {
        var msg = { id: uid(), seq: Date.now(), sender_id: me(login).user.id, sender_name: name(login), kind: body.kind || 'TEXT', body: body.body || '', attachment_id: body.attachmentId || null, urgent: !!body.urgent, created_at_utc: now(), recipients: 1, delivered: 0, read: 0 };
        (S.msgs[m[1]] = S.msgs[m[1]] || []).push(msg); save(); return { status: 201, json: msg };
      }
      if (/^\/notifications/.test(path)) { (S.notifs[login] || []).forEach(function (n) { n.seen_at_utc = n.seen_at_utc || now(); }); save(); return { status: 200, json: { ok: true } }; }
      return undefined;
    },
  };
})();
