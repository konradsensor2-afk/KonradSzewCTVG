// Tabele i rysunki zestawień (HTML). Te same funkcje zasilają panel na dole ekranu, arkusz A3 i plik CSV.
import { esc, fmt, mm } from './util.js';

const SHAPE_NAMES = { prosty: 'proste 90°', skos: 'skos z jednej strony', trapez: 'skosy zbieżne (trapez)', rownoleglobok: 'skosy równoległe', szpic: 'dwustronnie na szpic' };
const deg = (a) => fmt(a, a % 1 ? 1 : 0) + '°';

/** Szkic kawałka: widać, w którą stronę idą skosy. Kąty są prawdziwe, długość umowna. */
export function pieceSvg(row) {
  const W = 118, H = 24, h = 14, y0 = 5;
  if (row.bend || !row.shape) return '';
  const skew = (a) => Math.min(26, h / Math.tan((a * Math.PI) / 180));
  const [a, b] = row.cuts.map((c) => (c >= 89.95 ? 0 : skew(c)));
  let pts;
  if (row.shape === 'rownoleglobok') pts = [[2 + a, y0], [W - 2, y0], [W - 2 - b, y0 + h], [2, y0 + h]];
  else if (row.shape === 'szpic') pts = [[2 + a, y0], [W - 2 - b, y0], [W - 2, y0 + h / 2], [W - 2 - b, y0 + h], [2 + a, y0 + h], [2, y0 + h / 2]];
  else pts = [[2 + a, y0], [W - 2 - b, y0], [W - 2, y0 + h], [2, y0 + h]];
  return `<svg class="piece" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(SHAPE_NAMES[row.shape])}"><polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}"/></svg>`;
}

const cutsText = (row) => (row.cuts.length ? row.cuts.map((a) => (a >= 89.95 ? '90°' : deg(a))).join(' / ') : '—');
const rowNote = (row) => [row.bend, row.note].filter(Boolean).join('; ');

export function cutTable(list, { from = 0, to = list.length, total = true, print = false } = {}) {
  const rows = list.slice(from, to);
  const sumQty = list.reduce((s, r) => s + r.qty, 0);
  const sumLen = list.reduce((s, r) => s + r.length * r.qty, 0);
  const sumKg = list.reduce((s, r) => s + r.kg * r.qty, 0);
  const cell = (r) => {
    if (r.bend && !r.infill) return '<span class="muted">do uzgodnienia</span>';
    return `<div class="cutCell">${pieceSvg(r)}<span>${cutsText(r)}</span></div>`;
  };
  const length = (r) => `<b>${mm(r.length)}</b>${r.axisLen ? '<br><small>długość osi</small>' : r.axis && Math.abs(r.axis - r.length) > 0.05 ? `<br><small>oś ${mm(r.axis)}</small>` : ''}`;
  return `<table class="${print ? '' : 'tbl'}"><thead><tr><th>Poz.</th><th>Profil</th><th class="n">Długość [mm]</th><th>Cięcie</th><th class="n">Szt.</th><th class="n">Razem [m]</th><th class="n">kg/szt.</th><th class="n">kg</th><th>Uwagi</th></tr></thead><tbody>${
    rows.map((r) => `<tr data-ids="${r.ids.join(' ')}"><td><span class="pos">${r.pos}</span></td><td>${esc(r.profile.name)}</td><td class="n">${length(r)}</td><td>${cell(r)}</td><td class="n"><b>${r.qty}</b></td><td class="n">${fmt((r.length * r.qty) / 1000, 2)}</td><td class="n">${fmt(r.kg, 2)}</td><td class="n">${fmt(r.kg * r.qty, 2)}</td><td>${esc(rowNote(r))}</td></tr>`).join('') ||
    '<tr><td colspan="9" class="muted">Brak belek z profilu. Narysuj je narzędziem Belka (B) albo użyj Kreatora.</td></tr>'
  }</tbody>${total && list.length ? `<tfoot><tr><td colspan="4">Razem</td><td class="n">${sumQty}</td><td class="n">${fmt(sumLen / 1000, 2)}</td><td></td><td class="n">${fmt(sumKg, 2)}</td><td></td></tr></tfoot>` : ''}</table>`;
}

export function sheetTable(list, { print = false } = {}) {
  if (!list.length) return '';
  return `<h4>Blachy</h4><table class="${print ? '' : 'tbl'}"><thead><tr><th>Element</th><th class="n">Grubość</th><th>Materiał</th><th class="n">Szt.</th><th class="n">Pole brutto [m²]</th><th class="n">Otwory / wycięcia</th><th class="n">kg brutto</th><th class="n">kg netto</th></tr></thead><tbody>${list.map((s) => `<tr><td>${esc(s.name)}</td><td class="n">${fmt(s.t, s.t % 1 ? 1 : 0)} mm</td><td>${esc(s.material)}</td><td class="n">${s.qty}</td><td class="n">${fmt(s.gross / 1e6, 3)}</td><td class="n">${s.holes} / ${s.cutouts}</td><td class="n">${fmt(s.kgGross, 2)}</td><td class="n"><b>${fmt(s.kgNet, 2)}</b></td></tr>`).join('')}</tbody></table>`;
}

/** Rozkrój: każdy wiersz to jeden układ cięcia pręta (z liczbą powtórzeń). */
export function stockView(plan) {
  if (!plan.length) return '<p class="muted">Brak profili do pocięcia.</p>';
  return plan
    .map((p) => {
      const usable = p.bar - p.trim;
      const used = p.bought ? Math.round((p.total / p.bought) * 100) : 0;
      const bars = p.layouts
        .map((l) => {
          const span = l.over ? l.used : usable;
          const parts = l.pieces.map((x) => `<i style="width:${((x.len / span) * 100).toFixed(3)}%" title="poz. ${x.pos}: ${mm(x.len)} mm"><b>${x.pos}</b><span>${mm(x.len)}</span></i>`).join('');
          return `<div class="barRow${l.over ? ' over' : ''}"><span class="barN">${l.count}×</span><div class="bar">${parts}</div><span class="barRest">${l.over ? `dłuższy niż pręt – łączyć z ${Math.ceil(l.used / usable)} szt.` : `zostaje ${mm(l.rest)}`}</span></div>`;
        })
        .join('');
      return `<section class="stock"><header><b>${esc(p.profile.name)}</b><span>${p.bars} × ${mm(p.bar)} mm</span><span>potrzeba ${fmt(p.total / 1000, 2)} m</span><span>wykorzystanie ${used}%</span></header>${bars}</section>`;
    })
    .join('');
}

export function quoteTable(q, { print = false } = {}) {
  const zl = (v) => fmt(v, 2) + ' zł';
  if (!q.rows.length) return '<p class="muted">Wpisz stawki, a tabela policzy się sama. Ceny wpisujesz własne – program ich nie podpowiada.</p>';
  return `<table class="${print ? '' : 'tbl'}"><thead><tr><th>Pozycja</th><th class="n">Ilość</th><th class="n">Cena</th><th class="n">Wartość</th></tr></thead><tbody>${q.rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="n">${r.amount === null ? '' : `${fmt(r.amount, r.unit === 'm²' ? 2 : 1)} ${r.unit}`}</td><td class="n">${r.amount === null ? '' : zl(r.price)}</td><td class="n">${zl(r.value)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Koszt</td><td class="n">${zl(q.cost)}</td></tr>${q.margin ? `<tr><td colspan="3">Narzut ${fmt(q.params.margin, q.params.margin % 1 ? 1 : 0)}%</td><td class="n">${zl(q.margin)}</td></tr>` : ''}<tr><td colspan="3">Netto</td><td class="n">${zl(q.net)}</td></tr><tr><td colspan="3">VAT ${q.params.vat}%</td><td class="n">${zl(q.vat)}</td></tr><tr class="sumRow"><td colspan="3">Brutto</td><td class="n">${zl(q.gross)}</td></tr></tfoot></table>`;
}

const csvCell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
const dec = (v, n = 1) => Number(v).toFixed(n).replace('.', ',');
/** CSV pod polski Excel: średnik, przecinek dziesiętny, BOM. */
export function toCSV(list, sheets, plan) {
  const rows = [['Poz', 'Profil', 'Długość cięcia mm', 'Długość osi mm', 'Cięcie 1', 'Cięcie 2', 'Układ cięć', 'Szt', 'Suma długości mm', 'kg/szt', 'kg razem', 'Uwagi / kształt']];
  for (const r of list) rows.push([r.pos, r.profile.name, dec(r.length), dec(r.axis ?? r.length), r.cuts[0] == null ? '' : dec(r.cuts[0]), r.cuts[1] == null ? '' : dec(r.cuts[1]), SHAPE_NAMES[r.shape] || '', r.qty, dec(r.length * r.qty), dec(r.kg, 2), dec(r.kg * r.qty, 2), rowNote(r)]);
  for (const s of sheets) rows.push(['', s.name, '', '', '', '', '', s.qty, '', dec(s.kgNet, 2), dec(s.kgNet * s.qty, 2), `${s.material} gr. ${dec(s.t)} mm, brutto ${dec(s.kgGross, 2)} kg, otwory ${s.holes}, wycięcia ${s.cutouts}`]);
  if (plan.length) {
    rows.push([], ['Rozkrój', 'Profil', 'Pręt mm', 'Prętów', 'Zostaje mm', 'Kawałki (poz: długość)']);
    for (const p of plan) for (const l of p.layouts) rows.push(['', p.profile.name, dec(p.bar, 0), l.count, l.over ? 'dłuższy niż pręt' : dec(l.rest), l.pieces.map((x) => `${x.pos}: ${dec(x.len)}`).join(' + ')]);
  }
  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n');
}
