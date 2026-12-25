import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, CATEGORIES, byId, kgPerM, perimeter } from '../src/profiles.js';
import { quote } from '../src/quote.js';

const named = (name) => PROFILES.find((p) => p.name === name);
// Masy tablicowe [kg/m] – kontrola, czy wymiary w katalogu są wpisane poprawnie
const TABLE = {
  'IPE 200': 22.4, 'IPE 600': 122, 'IPE 750x137': 137, 'IPE 750x147': 147, 'IPE 750x173': 173, 'IPE 750x196': 196,
  'IPE A 100': 6.9, 'IPE A 120': 8.7, 'IPE A 140': 10.5, 'IPE A 160': 12.7, 'IPE A 180': 15.4, 'IPE A 200': 18.4, 'IPE A 220': 22.2, 'IPE A 240': 26.2, 'IPE A 270': 30.7, 'IPE A 300': 36.5, 'IPE A 330': 43, 'IPE A 360': 50.2, 'IPE A 400': 57.4, 'IPE A 450': 67.2, 'IPE A 500': 79.4, 'IPE A 550': 92.1, 'IPE A 600': 108,
  'IPE O 180': 21.3, 'IPE O 200': 25.1, 'IPE O 220': 29.4, 'IPE O 240': 34.3, 'IPE O 270': 42.3, 'IPE O 300': 49.3, 'IPE O 330': 57, 'IPE O 360': 66, 'IPE O 400': 75.7, 'IPE O 450': 92.4, 'IPE O 500': 107, 'IPE O 550': 123, 'IPE O 600': 154,
  'HEAA 100': 12.2, 'HEAA 120': 14.6, 'HEAA 140': 18.1, 'HEAA 160': 23.8, 'HEAA 180': 28.7, 'HEAA 200': 34.6, 'HEAA 220': 40.4, 'HEAA 240': 47.4, 'HEAA 260': 54.1, 'HEAA 280': 61.2, 'HEAA 300': 69.8, 'HEAA 320': 74.2, 'HEAA 340': 78.9, 'HEAA 360': 83.7, 'HEAA 400': 92.4, 'HEAA 450': 99.7, 'HEAA 500': 107,
  'HEA 550': 166, 'HEA 600': 178, 'HEA 650': 190, 'HEA 700': 204, 'HEA 800': 224, 'HEA 900': 252, 'HEA 1000': 272,
  'HEB 550': 199, 'HEB 600': 212, 'HEB 650': 225, 'HEB 700': 241, 'HEB 800': 262, 'HEB 900': 291, 'HEB 1000': 314,
  'HEM 100': 41.8, 'HEM 120': 52.1, 'HEM 140': 63.2, 'HEM 160': 76.2, 'HEM 180': 88.9, 'HEM 200': 103, 'HEM 220': 117, 'HEM 240': 157, 'HEM 260': 172, 'HEM 280': 189, 'HEM 300': 238, 'HEM 320': 245, 'HEM 340': 248, 'HEM 360': 250, 'HEM 400': 256, 'HEM 450': 263, 'HEM 500': 270, 'HEM 550': 278, 'HEM 600': 285,
  'IPN 450': 115, 'IPN 500': 141, 'IPN 550': 166,
  'U 30x15': 1.74, 'U 40x20': 2.87, 'U 40x35': 4.87, 'U 50x25': 3.86, 'U 60x30': 5.07,
  'UPN 320': 59.5, 'UPN 350': 60.6, 'UPN 380': 63.1, 'UPN 400': 71.8, 'UPE 330': 53.2, 'UPE 360': 61.2, 'UPE 400': 72.2,
  'TB30 (60x30x5.5)': 3.64, 'TB35 (70x35x6)': 4.66, 'TB40 (80x40x7)': 6.21, 'TB50 (100x50x8.5)': 9.42, 'TB60 (120x60x10)': 13.4,
  'T z ½ IPE 200': 11.2, 'T z ½ HEB 200': 30.65,
};
test('masa profili zgadza się z tablicami (do 4%)', () => {
  const off = Object.entries(TABLE).map(([name, kg]) => {
    assert.ok(named(name), `brak ${name}`);
    return [name, kg, +kgPerM(named(name)).toFixed(2), +((kgPerM(named(name)) / kg - 1) * 100).toFixed(1)];
  }).filter((r) => Math.abs(r[3]) > 4);
  assert.deepEqual(off, []);
});
test('każda pozycja ma własny identyfikator, dodatnią masę i kategorię', () => {
  assert.equal(new Set(PROFILES.map((p) => p.id)).size, PROFILES.length);
  assert.equal(new Set(PROFILES.map((p) => p.group + p.name)).size, PROFILES.length);
  for (const p of PROFILES) {
    assert.ok(kgPerM(p) > 0 && perimeter(p) > 0, p.name);
    assert.ok(CATEGORIES.slice(1).some(([, f]) => f(p)), p.name);
    if (p.t && p.kind === 'zamkniety') assert.ok(2 * p.t < Math.min(p.b, p.h), p.name);
    if (p.kind === 'rura') assert.ok(2 * p.t < p.d, p.name);
  }
});
test('IPN i UPN mają masę z tablic, a nie z przybliżenia', () => {
  for (const p of PROFILES.filter((x) => /^(IPN|UPN) /.test(x.name))) assert.ok(p.kgm > 0, p.name);
  assert.equal(kgPerM(byId('ipe-IPN_200')), 26.2);
  assert.equal(kgPerM(byId('ceownik-UPN_100')), 10.6);
  // masa rośnie z rozmiarem – wyłapuje literówki
  for (const s of ['IPN', 'UPN', 'UPE', 'HEM', 'HEAA', 'HEA', 'HEB', 'IPE A', 'IPE O']) {
    const kg = PROFILES.filter((x) => new RegExp(`^${s} \\d+$`).test(x.name)).map(kgPerM);
    assert.ok(kg.length > 9 && kg.every((v, i) => !i || v > kg[i - 1]), s);
  }
});
test('profile ze starych projektów nadal istnieją', () => {
  for (const id of ['zamkniety-40x40x3', 'pret-_10', 'ipe-IPE_200', 'ceownik-UPN_100', 'teownik-T50x50x6', 'zetownik-Z100x50x3']) assert.ok(byId(id), id);
});
test('nierdzewka i aluminium mają własną gęstość i cenę', () => {
  const steel = named('40x40x2'), inox = named('40x40x2 inox'), alu = named('40x40x2 alu');
  assert.ok(Math.abs(kgPerM(alu) / kgPerM(steel) - 2700 / 7850) < 1e-9);
  const plan = [steel, inox, alu].map((profile) => ({ profile, bought: 6000, total: 5000 }));
  const kg = [steel, inox, alu].map((p) => kgPerM(p) * 5);
  const q = quote({ sheets: [], paint: 0, kg: kg[0] + kg[1] + kg[2] }, plan, { steel: 5, inox: 20, alu: 25, zinc: 3 });
  const row = (n) => q.rows.find((r) => r.name.startsWith(n));
  assert.ok(Math.abs(row('Stal').amount - kgPerM(steel) * 6) < 1e-9);
  assert.ok(Math.abs(row('Profile nierdzewne').amount - kgPerM(inox) * 6) < 1e-9);
  assert.equal(row('Profile aluminiowe').price, 25);
  assert.ok(Math.abs(row('Ocynk').amount - kg[0]) < 1e-9);
});
