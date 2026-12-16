// Biblioteka profili stalowych (wymiary w mm). Masa liczona z pola przekroju (stal 7,85 g/cm³).
export const STEEL = 7.85e-3; // kg na mm² · m (A[mm²] * 7.85e-3 = kg/m)

const list = [];
const add = (group, kind, name, p) => list.push({ id: `${kind}-${name}`.replace(/[^a-z0-9.x-]/gi, '_'), group, kind, name, ...p });

// Rury okrągłe D x t
for (const [d, t] of [[21.3, 2], [26.9, 2], [33.7, 2.6], [42.4, 2.6], [48.3, 3], [60.3, 3], [76.1, 3], [88.9, 3.2], [114.3, 3.6]])
  add('Rury okrągłe', 'rura', `Ø${d}x${t}`, { d, t });
// Profile zamknięte kwadratowe / prostokątne b x h x t
for (const [b, h, t] of [[20, 20, 2], [25, 25, 2], [30, 30, 2], [40, 40, 2], [40, 40, 3], [50, 50, 3], [60, 60, 3], [80, 80, 4], [100, 100, 4]])
  add('Profile kwadratowe', 'zamkniety', `${b}x${h}x${t}`, { b, h, t });
for (const [b, h, t] of [[40, 20, 2], [50, 30, 2], [60, 40, 3], [80, 40, 3], [100, 50, 4], [120, 60, 4]])
  add('Profile prostokątne', 'zamkniety', `${b}x${h}x${t}`, { b, h, t });
// Kątowniki równoramienne a x a x t
for (const [a, t] of [[30, 3], [40, 4], [50, 5], [60, 6], [80, 8]])
  add('Kątowniki', 'katownik', `L${a}x${a}x${t}`, { b: a, h: a, t });
// Płaskowniki b x t
for (const [b, t] of [[20, 3], [30, 4], [40, 5], [50, 5], [60, 6], [80, 8], [100, 10]])
  add('Płaskowniki', 'plaskownik', `${b}x${t}`, { b, h: t, t });
// Pręty okrągłe
for (const d of [10, 12, 16, 20])
  add('Pręty', 'pret', `Ø${d}`, { d });
// Dwuteowniki IPE: h, b, tw, tf
for (const [h, b, tw, tf] of [[80, 46, 3.8, 5.2], [100, 55, 4.1, 5.7], [120, 64, 4.4, 6.3], [140, 73, 4.7, 6.9], [160, 82, 5, 7.4]])
  add('Dwuteowniki IPE', 'ipe', `IPE ${h}`, { h, b, tw, tf });
// Ceowniki UPE (uproszczone): h, b, tw, tf
for (const [h, b, tw, tf] of [[80, 50, 4, 7], [100, 55, 4.5, 7.5], [120, 60, 5, 8]])
  add('Ceowniki UPE', 'ceownik', `UPE ${h}`, { h, b, tw, tf });

export const PROFILES = list;
export const byId = id => list.find(p => p.id === id);

// Pole przekroju [mm²]
export function area(p) {
  switch (p.kind) {
    case 'rura': return Math.PI / 4 * (p.d ** 2 - (p.d - 2 * p.t) ** 2);
    case 'pret': return Math.PI / 4 * p.d ** 2;
    case 'zamkniety': return p.b * p.h - (p.b - 2 * p.t) * (p.h - 2 * p.t);
    case 'katownik': return p.t * (p.b + p.h - p.t);
    case 'plaskownik': return p.b * p.t;
    case 'ipe': return 2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw;
    case 'ceownik': return 2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw;
    default: return 0;
  }
}
export const kgPerM = p => area(p) * STEEL;
// Obwód zewnętrzny [mm] – długość spoiny obwodowej, powierzchnia malowania
export function perimeter(p) {
  switch (p.kind) {
    case 'rura': case 'pret': return Math.PI * p.d;
    case 'zamkniety': case 'plaskownik': return 2 * (p.b + p.h);
    case 'katownik': return 2 * (p.b + p.h);
    case 'ipe': case 'ceownik': return 2 * p.h + 4 * p.b - 2 * p.tw;
    default: return 0;
  }
}
// Szerokość profilu widoczna na rysunku 2D (rzut z przodu)
export const width2d = p => p.kind === 'rura' || p.kind === 'pret' ? p.d : p.kind === 'ipe' || p.kind === 'ceownik' ? p.h : p.h;
export const groups = () => [...new Set(list.map(p => p.group))];
