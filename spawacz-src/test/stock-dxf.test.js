import test from 'node:test';
import assert from 'node:assert/strict';
import { stockPlan } from '../src/stock.js';
import { dxfText, toDXF } from '../src/dxf.js';

const profile = { id: 'p', name: 'P' };
const row = (length, qty, pos = 1) => ({ profile, length, qty, pos });

test('rozkrój uwzględnia rzaz', () => {
  assert.equal(stockPlan([row(1500, 4)])[0].bars, 2);
  assert.equal(stockPlan([row(1497, 4)])[0].bars, 1);
});
test('naddatek i odcięcie końca pręta', () => {
  assert.equal(stockPlan([row(1497, 4)], {}, 5)[0].bars, 2);
  assert.equal(stockPlan([row(3000, 1), row(2990, 1)], { trim: 20 })[0].bars, 2);
});
test('kawałek dłuższy niż pręt jest oznaczony i liczony pełnymi sztukami', () => {
  const p = stockPlan([row(7000, 1)])[0];
  assert.equal(p.over, 1);
  assert.equal(p.bars, 2);
  assert.equal(p.waste, 5000);
});
test('żaden pręt nie jest przepełniony, a wszystkie kawałki są przydzielone', () => {
  const list = [row(2210, 5, 1), row(1340, 11, 2), row(870, 9, 3), row(415, 14, 4)];
  const p = stockPlan(list)[0];
  assert.equal(p.detail.flatMap((b) => b.pieces).length, 39);
  for (const b of p.detail) assert.ok(b.pieces.reduce((s, x) => s + x.len, 0) + 3 * (b.pieces.length - 1) <= 6000);
  assert.equal(p.layouts.reduce((s, l) => s + l.count, 0), p.detail.length);
});
test('polskie znaki i symbole w DXF', () => {
  assert.equal(dxfText('Łuk Ø60 – 90° □20×2'), 'Luk %%c60 - 90%%d kw.20x2');
});
test('DXF: poprawne pary kod/wartość, warstwy i zamknięte kontury', () => {
  const doc = {
    entities: [
      { id: '1', type: 'rect', a: { x: 0, y: 0 }, b: { x: 600, y: 400 }, plate: 5 },
      { id: '2', type: 'circle', c: { x: 100, y: 100 }, r: 9, hole: true },
      { id: '3', type: 'line', a: { x: 0, y: 500 }, b: { x: 600, y: 500 }, profile: 'zamkniety-40x40x3' },
      { id: '4', type: 'dim', a: { x: 0, y: 0 }, b: { x: 600, y: 0 }, off: -80, label: 'światło 600' },
    ],
  };
  const rows = toDXF(doc).split('\r\n');
  rows.pop();
  assert.equal(rows.length % 2, 0);
  for (let i = 0; i < rows.length; i += 2) assert.match(rows[i], /^\d+$/);
  const txt = rows.join('\n');
  assert.ok(txt.includes('swiatlo 600') && txt.includes('POLYLINE') && !/NaN|undefined/.test(txt));
  const laser = toDXF(doc, { only: 'blachy' }).split('\r\nENTITIES')[1];
  assert.ok(laser.includes('BLACHY') && laser.includes('OTWORY') && !laser.includes('PROFILE') && !laser.includes('WYMIARY'));
});
