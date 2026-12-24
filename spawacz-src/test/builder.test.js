import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDERS, build, builderDefaults } from '../src/builder.js';
import { validateDoc } from '../src/document.js';
import { balusterGeometry, sheetGeometry } from '../src/frames.js';
import { crossings, memberEnds } from '../src/cuts.js';
import { bbox, cutList, totals } from '../src/geom.js';
import { duplicate, gridArray, mirror, rectToFrame, rotate, splitLine } from '../src/edit.js';
import { quote } from '../src/quote.js';
import { stockPlan } from '../src/stock.js';

const check = (entities, label) => {
  const v = validateDoc({ entities });
  assert.ok(v.ok, `${label}: ${v.error}`);
  for (const e of entities.filter((x) => x.type === 'infill')) {
    const g = e.kind === 'tralki' ? balusterGeometry(entities, e) : sheetGeometry(entities, e);
    assert.ok(g.ok, `${label}: ${g.error}`);
  }
  for (const r of cutList({ entities })) assert.ok(r.length > 0 && Number.isFinite(r.kg), label);
};
for (const kind of Object.keys(BUILDERS))
  test(`kreator: ${kind} – każde wypełnienie jest poprawne`, () => {
    const fills = BUILDERS[kind].fields.some((f) => f.k === 'fill') ? ['brak', 'tralki', 'blacha'] : [undefined];
    for (const fill of fills) {
      const r = build(kind, fill ? { fill } : {});
      assert.ok(r.ok, r.error);
      check(r.entities, `${kind}/${fill}`);
      assert.equal(crossings(r.entities).length, 0, `${kind}/${fill}: belki się przenikają`);
    }
  });
test('kreator: rama 1200×800 ma dokładnie takie wymiary zewnętrzne', () => {
  const r = build('rama', { dims: false, nx: 2, ny: 1 });
  const list = cutList({ entities: r.entities });
  assert.ok(list.some((x) => Math.abs(x.length - 1200) < 0.01) && list.some((x) => Math.abs(x.length - 800) < 0.01));
});
test('kreator: balustrada schodowa i krzyż X', () => {
  const s = build('balustrada', { drop: 1700, fill: 'tralki' });
  assert.ok(s.ok, s.error);
  check(s.entities, 'schody');
  const x = build('rama', { diag: 'x' });
  check(x.entities, 'x');
  assert.equal(crossings(x.entities).length, 0);
});
test('kreator odrzuca złe dane z czytelnym opisem', () => {
  assert.match(build('rama', { w: NaN }).error, /podaj liczbę/);
  assert.match(build('rama', { w: 90, h: 90 }).error, /za mała/);
  assert.equal(build('rama', { nx: 40, w: 1000 }).ok, false);
});
test('kopia ramy z tralkami ma własną ramę, a nie oryginalną', () => {
  const src = build('rama', { fill: 'tralki' }).entities;
  const copy = duplicate(src, 2000, 0);
  assert.equal(copy.length, src.length);
  const all = [...src, ...copy];
  check(all, 'kopia');
  const inf = copy.find((e) => e.type === 'infill');
  assert.ok(balusterGeometry(all, inf).bars.every((b) => b.a.x > 2000));
  assert.equal(duplicate([src.find((e) => e.type === 'infill')]).length, 0);
});
test('szyk 3×2 daje pięć kopii', () => assert.equal(gridArray([{ id: 'a', type: 'circle', c: { x: 0, y: 0 }, r: 5 }], 3, 2, 100, 100).length, 5));
test('obrót ramy z tralkami o 90° i lustro zachowują poprawność', () => {
  const src = build('rama', { fill: 'tralki' }).entities;
  for (const deg of [90, 180, 270]) check(src.flatMap((e) => rotate(e, deg, { x: 0, y: 0 })), 'obrót ' + deg);
  check(src.map((e) => mirror(e, 300)), 'lustro');
});
test('obrót prostokąta o 30° zachowuje boki', () => {
  const r = rotate({ id: 'r', type: 'rect', a: { x: 0, y: 0 }, b: { x: 300, y: 100 } }, 30, { x: 0, y: 0 });
  assert.equal(r.length, 4);
  assert.ok(Math.abs(Math.hypot(r[0].b.x - r[0].a.x, r[0].b.y - r[0].a.y) - 300) < 1e-9);
});
test('podział belki i zamiana prostokąta na ramę', () => {
  const parts = splitLine({ id: 'l', type: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 }, profile: 'x' }, [{ x: 600, y: 0 }, { x: 250, y: 0 }]);
  assert.deepEqual(parts.map((p) => p.b.x), [250, 600, 1000]);
  const f = rectToFrame({ type: 'rect', a: { x: 0, y: 0 }, b: { x: 500, y: 400 } }, 'zamkniety-40x40x3', 40);
  assert.ok(Math.abs(memberEnds(f).get(f[0].id).cut - 500) < 1e-6);
  assert.ok(bbox(f));
});
test('wycena: sumy, narzut i VAT', () => {
  const doc = { entities: build('rama', {}).entities };
  const t = totals(doc);
  const q = quote(t, stockPlan(t.cl), { steel: 5, hours: 4, rate: 100, margin: 20, vat: 23 });
  assert.equal(q.rows.length, 2);
  assert.ok(Math.abs(q.net - q.cost * 1.2) < 0.011);
  assert.ok(Math.abs(q.gross - q.net * 1.23) < 0.011);
  assert.ok(q.kg > t.kg);
});
