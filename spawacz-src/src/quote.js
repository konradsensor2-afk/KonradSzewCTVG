// Wycena zlecenia: materiał z rozkroju, robocizna, wykończenie, narzut i VAT. Stawki wpisuje użytkownik.
import { kgPerM } from './profiles.js';

export const QUOTE_FIELDS = [
  ['steel', 'Stal – cena zakupu [zł/kg]'],
  ['inox', 'Profile nierdzewne [zł/kg]'],
  ['alu', 'Profile aluminiowe [zł/kg]'],
  ['hours', 'Robocizna [h]'],
  ['rate', 'Stawka [zł/h]'],
  ['paint', 'Malowanie [zł/m²]'],
  ['zinc', 'Ocynk [zł/kg]'],
  ['wire', 'Drut, gaz, tarcze [zł]'],
  ['extra', 'Okucia i inne [zł]'],
  ['transport', 'Transport i montaż [zł]'],
  ['margin', 'Narzut [%]'],
];
export const QUOTE_DEFAULTS = { steel: 0, inox: 0, alu: 0, hours: 0, rate: 0, paint: 0, zinc: 0, wire: 0, extra: 0, transport: 0, margin: 0, vat: 23, waste: true };

const round = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

/** @param sum wynik totals(), plan wynik stockPlan() */
export function quote(sum, plan, params) {
  const q = { ...QUOTE_DEFAULTS, ...params };
  const mass = (mat, length) => plan.reduce((s, p) => s + ((p.profile.mat || 'stal') === mat ? (kgPerM(p.profile) * length(p)) / 1000 : 0), 0);
  const paid = (p) => (q.waste ? p.bought : p.total);
  const bars = mass('stal', paid), inox = mass('inox', paid), alu = mass('alu', paid);
  // ocynk ogniowy dotyczy tylko stali czarnej
  const zinc = Math.max(0, sum.kg - mass('inox', (p) => p.total) - mass('alu', (p) => p.total));
  const sheets = sum.sheets.reduce((s, b) => s + (q.waste ? b.kgGross : b.kgNet) * b.qty, 0);
  const kg = bars + sheets;
  const rows = [
    ['Stal' + (q.waste ? ' (całe pręty i blachy brutto)' : ' (bez odpadu)'), kg, 'kg', q.steel],
    ['Profile nierdzewne', inox, 'kg', q.inox],
    ['Profile aluminiowe', alu, 'kg', q.alu],
    ['Robocizna', q.hours, 'h', q.rate],
    ['Malowanie', sum.paint, 'm²', q.paint],
    ['Ocynk', zinc, 'kg', q.zinc],
    ['Drut, gaz, tarcze', null, '', q.wire],
    ['Okucia i inne', null, '', q.extra],
    ['Transport i montaż', null, '', q.transport],
  ]
    .map(([name, amount, unit, price]) => ({ name, amount, unit, price, value: round(amount === null ? price : amount * price) }))
    .filter((r) => r.value > 0);
  const cost = round(rows.reduce((s, r) => s + r.value, 0));
  const margin = round((cost * q.margin) / 100);
  const net = round(cost + margin);
  const vat = round((net * q.vat) / 100);
  return { rows, kg, cost, margin, net, vat, gross: round(net + vat), params: q };
}
