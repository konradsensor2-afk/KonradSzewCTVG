import test from 'node:test';
import assert from 'node:assert/strict';
import { ago, surplus } from '../src/recent.js';
import { search, plain } from '../src/search.js';
import { edgeSnaps } from '../src/frames.js';

test('zostaje 12 najnowszych projektów', () => {
  const rows = Array.from({ length: 15 }, (_, i) => ({ id: 'p' + i, at: i }));
  assert.deepEqual(surplus(rows).sort(), ['p0', 'p1', 'p2']);
  assert.deepEqual(surplus(rows.slice(0, 12)), []);
});
test('czas ostatniej zmiany po polsku', () => {
  const now = new Date(2026, 11, 25, 15, 0).getTime();
  assert.equal(ago(now - 2e4, now), 'przed chwilą');
  assert.equal(ago(now - 12 * 6e4, now), '12 min temu');
  assert.match(ago(now - 5 * 36e5, now), /^dziś 10:00/);
  assert.match(ago(now - 24 * 36e5, now), /^wczoraj/);
});
test('wyszukiwarka działa bez polskich znaków i stawia trafienia w nazwę wyżej', () => {
  const items = [{ name: 'Wycena', words: 'koszt cięcie' }, { name: 'Lista cięcia', words: '' }, { name: 'Łuk', words: '' }];
  assert.equal(plain('Łuk × Ø48'), 'luk x 48');
  assert.deepEqual(search(items, 'ciecia').map((i) => i.name), ['Lista cięcia']);
  assert.deepEqual(search(items, 'CIEC').map((i) => i.name), ['Lista cięcia', 'Wycena']);
  assert.deepEqual(search(items, 'luk').map((i) => i.name), ['Łuk']);
  assert.deepEqual(search(items, 'xyz'), []);
});
test('przyciąganie przy 1500 belkach nie zacina rysowania', () => {
  const list = Array.from({ length: 1500 }, (_, i) => {
    const x = (i % 50) * 300, y = Math.floor(i / 50) * 1200;
    return { id: 'b' + i, type: 'line', a: { x, y }, b: { x, y: y + 1000 }, profile: 'zamkniety-40x40x3' };
  });
  edgeSnaps(list, { x: 0, y: 0 }, 20);
  const from = performance.now();
  for (let i = 0; i < 10; i++) assert.ok(edgeSnaps(list, { x: 300 * i + 19, y: 5 }, 20).length);
  assert.ok((performance.now() - from) / 10 < 100, 'jedno przyciąganie trwa za długo');
});
