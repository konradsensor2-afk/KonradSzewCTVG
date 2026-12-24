import test from 'node:test';
import assert from 'node:assert/strict';
import { memberEnds, memberOutline, crossings } from '../src/cuts.js';
import { cutList, totals } from '../src/geom.js';

const P40 = 'zamkniety-40x40x3';
const beam = (id, ax, ay, bx, by, extra = {}) => ({ id, type: 'line', a: { x: ax, y: ay }, b: { x: bx, y: by }, profile: P40, ...extra });
const close = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const frame = (w, h) => [beam('1', 0, 0, w, 0), beam('2', w, 0, w, h), beam('3', w, h, 0, h), beam('4', 0, h, 0, 0)];

test('rama z uciosem: długość po zewnętrznym boku = wymiar zewnętrzny', () => {
  const e = memberEnds(frame(1200, 800));
  close(e.get('1').cut, 1240);
  close(e.get('2').cut, 840);
  assert.equal(e.get('1').a.angle, 45);
  close(e.get('1').net, 1200);
});
test('kształt skosów: rama daje trapezy, zygzak równoległoboki', () => {
  assert.ok(cutList({ entities: frame(1200, 800) }).every((r) => r.shape === 'trapez'));
  const z = [beam('a', 0, 0, 500, 0), beam('b', 500, 0, 500, 500), beam('c', 500, 500, 1000, 500)];
  assert.equal(cutList({ entities: z }).find((r) => r.ids.includes('b')).shape, 'rownoleglobok');
});
test('swobodny koniec i przedłużenie w linii prostej są cięte pod 90°', () => {
  const e = memberEnds([beam('a', 0, 0, 500, 0), beam('b', 500, 0, 900, 0)]);
  close(e.get('a').cut, 500);
  assert.equal(e.get('a').b.angle, 90);
});
test('połączenie T narysowane do osi skraca element do lica', () => {
  const e = memberEnds([beam('rail', 0, 0, 1000, 0), beam('post', 500, 0, 500, 600)]);
  close(e.get('post').cut, 580);
  close(e.get('rail').cut, 1000);
});
test('połączenie T narysowane do lica nie zmienia długości', () => {
  const e = memberEnds([beam('rail', 0, 0, 1000, 0), beam('post', 500, 20, 500, 600)]);
  close(e.get('post').cut, 580);
});
test('zastrzał 45° na belce: kąt 45° zamiast 90° i długość do ostrego czubka', () => {
  const e = memberEnds([beam('rail', 0, 0, 1000, 0), beam('brace', 300, 0, 800, 500)]).get('brace');
  assert.equal(e.a.angle, 45);
  close(e.cut, Math.hypot(500, 500) - 20 * Math.SQRT2 + 20);
});
test('ucios elementów o różnej szerokości schodzi się w narożach', () => {
  const list = [beam('w', 0, 0, 1000, 0, { profile: 'zamkniety-80x80x4' }), beam('n', 0, 0, 0, 1000)];
  const e = memberEnds(list);
  close(e.get('w').cut, 1020);
  close(e.get('n').cut, 1040);
  close(e.get('w').a.angle, 63.4);
  close(e.get('n').a.angle, 26.6);
  const near = (p) => memberOutline(list[0], e.get('w')).some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.01) && memberOutline(list[1], e.get('n')).some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.01);
  assert.ok(near({ x: -20, y: -40 }) && near({ x: 20, y: 40 }));
});
test('przekątna w narożu ramy: dwa cięcia, nie wychodzi w profile ramy', () => {
  const list = [...frame(1200, 800), beam('d', 0, 0, 1200, 800)];
  const info = memberEnds(list).get('d');
  assert.equal(info.a.kind, 'naroże');
  assert.equal(info.a.angles.length, 2);
  for (const p of memberOutline(list[4], info)) assert.ok(p.x > 19.9 && p.x < 1180.1 && p.y > 19.9 && p.y < 780.1);
});
test('belka przelotowa i dochodząca', () => {
  const e = memberEnds([beam('a', 0, 0, 1000, 0, { jointA: 'przelot' }), beam('b', 0, 0, 0, 600)]);
  close(e.get('a').cut, 1020);
  close(e.get('b').cut, 580);
  assert.equal(e.get('b').a.angle, 90);
});
test('połączenie czołowe zachowuje długość osi (zgodność z 1.2.1)', () => {
  const e = memberEnds([beam('a', 0, 0, 1000, 0, { jointA: 'czolowe' }), beam('b', 0, 0, 0, 600, { jointA: 'czolowe' })]);
  close(e.get('a').cut, 1000);
  close(e.get('b').cut, 600);
});
test('przecinające się belki są zgłaszane, ale nie skracane', () => {
  const list = [beam('a', 0, 0, 1000, 0), beam('b', 500, -500, 500, 500)];
  assert.equal(crossings(list).length, 1);
  close(memberEnds(list).get('b').cut, 1000);
});
test('masa liczona z objętości, a nie z długości po czubku', () => {
  const t = totals({ entities: frame(1000, 1000) });
  const row = t.cl[0];
  close(row.kg / row.net, row.kg / 1000, 1e-6);
  close(row.length, 1040);
});
test('losowe układy nie dają NaN ani ujemnych długości', () => {
  let s = 7;
  const rnd = (m) => (s = (s * 16807) % 2147483647) % m;
  for (let k = 0; k < 300; k++) {
    const pts = Array.from({ length: 4 }, () => ({ x: rnd(10) * 50, y: rnd(10) * 50 }));
    const list = [];
    for (let i = 0; i < 6; i++) {
      const a = pts[rnd(4)], b = pts[rnd(4)];
      list.push({ id: 'x' + i, type: 'line', a, b, profile: P40 });
    }
    for (const r of cutList({ entities: list })) assert.ok(Number.isFinite(r.length) && r.length > 0 && Number.isFinite(r.kg) && r.kg > 0, JSON.stringify([list, r]));
  }
});
