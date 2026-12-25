import { addMore, addHalves } from './profiles-more.js';
var list = [],
  add = (n, t, e, i) =>
    list.push({
      id: `${t}-${e}`.replace(/[^a-z0-9.x-]/gi, '_'),
      group: n,
      kind: t,
      name: e,
      ...i,
    });
for (let [n, t] of [
  [17.2, [2]],
  [21.3, [2, 2.6]],
  [26.9, [2, 2.6, 3.2]],
  [33.7, [2, 2.6, 3.2, 4]],
  [42.4, [2, 2.6, 3.2, 4]],
  [48.3, [2, 2.6, 3, 3.2, 4, 5]],
  [60.3, [2, 2.9, 3, 3.2, 4, 5]],
  [76.1, [2, 2.9, 3, 3.2, 4, 5]],
  [88.9, [3, 3.2, 4, 5, 6.3]],
  [101.6, [3.2, 4, 5]],
  [108, [3.6, 4, 5]],
  [114.3, [3.2, 3.6, 4, 5, 6.3]],
  [133, [4, 5]],
  [139.7, [4, 5, 6.3]],
  [159, [4.5, 6]],
  [168.3, [4, 5, 6.3, 8]],
  [193.7, [5, 6.3]],
  [219.1, [5, 6.3, 8]],
  [244.5, [6.3, 8]],
  [273, [6.3, 8, 10]],
  [323.9, [6.3, 8, 10]],
])
  for (let e of t)
    add('Rury okrągłe konstrukcyjne', 'rura', `Ø${n}x${e}`, {
      d: n,
      t: e,
    });
for (let [n, t] of [
  [12, 1],
  [16, 1.5],
  [20, 1.5],
  [22, 1.5],
  [25, 1.5],
  [28, 1.5],
  [30, 1.5],
  [32, 2],
  [35, 2],
  [38, 2],
  [40, 2],
  [42, 2],
  [45, 2],
  [50, 2],
])
  add('Rury cienkościenne (ogrodzenia, balustrady)', 'rura', `Ø${n}x${t}`, {
    d: n,
    t,
  });
for (let [n, t, e] of [
  ['3/8"', 17.2, 2.35],
  ['1/2"', 21.3, 2.65],
  ['3/4"', 26.9, 2.65],
  ['1"', 33.7, 3.25],
  ['5/4"', 42.4, 3.25],
  ['6/4"', 48.3, 3.25],
  ['2"', 60.3, 3.65],
  ['2 1/2"', 76.1, 3.65],
  ['3"', 88.9, 4.05],
  ['4"', 114.3, 4.5],
])
  add('Rury gwintowane (calowe)', 'rura', `${n} Ø${t}x${e}`, {
    d: t,
    t: e,
  });
for (let [n, t] of [
  [10, [1, 1.5]],
  [12, [1.5]],
  [15, [1.5, 2]],
  [20, [1.5, 2, 2.5]],
  [25, [1.5, 2, 2.5, 3]],
  [30, [1.5, 2, 2.5, 3]],
  [35, [2, 3]],
  [40, [1.5, 2, 2.5, 3, 4]],
  [45, [2, 3]],
  [50, [2, 2.5, 3, 4, 5]],
  [60, [2, 2.5, 3, 4, 5]],
  [70, [3, 4, 5]],
  [80, [2, 3, 4, 5, 6]],
  [90, [3, 4, 5, 6]],
  [100, [3, 4, 5, 6, 8]],
  [120, [4, 5, 6, 8]],
  [140, [4, 5, 6, 8]],
  [150, [5, 6, 8, 10]],
  [160, [5, 6, 8]],
  [180, [6, 8, 10]],
  [200, [6, 8, 10, 12.5]],
  [250, [8, 10, 12.5]],
  [300, [8, 10, 12.5]],
])
  for (let e of t)
    add('Profile zamknięte kwadratowe', 'zamkniety', `${n}x${n}x${e}`, {
      b: n,
      h: n,
      t: e,
    });
for (let [n, t, e] of [
  [20, 10, [1.5, 2]],
  [25, 15, [1.5, 2]],
  [30, 15, [1.5, 2]],
  [30, 20, [1.5, 2, 3]],
  [40, 20, [1.5, 2, 2.5, 3]],
  [40, 25, [2]],
  [40, 30, [2, 3]],
  [50, 20, [2, 3]],
  [50, 25, [2, 3]],
  [50, 30, [2, 2.5, 3, 4]],
  [50, 40, [2, 3]],
  [60, 20, [2, 3]],
  [60, 30, [2, 3, 4]],
  [60, 40, [2, 2.5, 3, 4]],
  [70, 30, [2, 3]],
  [70, 40, [3, 4]],
  [70, 50, [3, 4]],
  [80, 20, [2, 3]],
  [80, 30, [3]],
  [80, 40, [2, 2.5, 3, 4, 5]],
  [80, 50, [3, 4]],
  [80, 60, [3, 4, 5]],
  [90, 50, [3, 4]],
  [100, 40, [2, 3, 4]],
  [100, 50, [3, 4, 5, 6]],
  [100, 60, [3, 4, 5]],
  [100, 80, [4, 5, 6]],
  [120, 40, [3, 4]],
  [120, 60, [3, 4, 5, 6]],
  [120, 80, [4, 5, 6]],
  [140, 60, [4, 5]],
  [140, 80, [4, 5, 6]],
  [150, 50, [4, 5]],
  [150, 100, [4, 5, 6, 8]],
  [160, 80, [4, 5, 6, 8]],
  [180, 100, [5, 6, 8]],
  [200, 100, [5, 6, 8, 10]],
  [200, 120, [6, 8, 10]],
  [250, 150, [6, 8, 10]],
  [300, 200, [8, 10, 12.5]],
])
  for (let i of e)
    add('Profile zamknięte prostokątne', 'zamkniety', `${n}x${t}x${i}`, {
      b: n,
      h: t,
      t: i,
    });
for (let [n, t] of [
  [20, [3]],
  [25, [3, 4]],
  [30, [3, 4]],
  [35, [3, 4]],
  [40, [3, 4, 5]],
  [45, [4, 5]],
  [50, [4, 5, 6]],
  [60, [5, 6, 8]],
  [65, [6, 7]],
  [70, [6, 7]],
  [75, [6, 8]],
  [80, [6, 8, 10]],
  [90, [7, 8, 9]],
  [100, [8, 10, 12]],
  [110, [10]],
  [120, [10, 12]],
  [130, [12]],
  [140, [13]],
  [150, [12, 15]],
  [160, [15]],
  [180, [16, 18]],
  [200, [16, 20]],
])
  for (let e of t)
    add('Kątowniki równoramienne', 'katownik', `L${n}x${n}x${e}`, {
      b: n,
      h: n,
      t: e,
    });
for (let [n, t, e] of [
  [30, 20, 3],
  [40, 20, 4],
  [40, 25, 4],
  [45, 30, 4],
  [50, 30, 5],
  [60, 30, 5],
  [60, 40, 5],
  [60, 40, 6],
  [65, 50, 5],
  [70, 50, 6],
  [75, 50, 6],
  [75, 50, 8],
  [80, 40, 6],
  [80, 60, 7],
  [100, 50, 6],
  [100, 50, 8],
  [100, 65, 7],
  [100, 75, 8],
  [120, 80, 8],
  [120, 80, 10],
  [125, 75, 8],
  [150, 75, 9],
  [150, 90, 10],
  [150, 100, 10],
  [200, 100, 10],
  [200, 150, 12],
])
  add('Kątowniki nierównoramienne', 'katownik', `L${n}x${t}x${e}`, {
    b: n,
    h: t,
    t: e,
  });
for (let n of [10, 12, 15, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 140, 150, 160, 180, 200, 250, 300])
  for (let t of [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30])
    if (t <= n / 2.5 || (n <= 12 && t <= 4))
      add('Płaskowniki', 'plaskownik', `${n}x${t}`, {
        b: n,
        h: t,
        t,
      });
for (let n of [4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 32, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100])
  add('Pręty okrągłe gładkie', 'pret', `Ø${n}`, {
    d: n,
  });
for (let n of [6, 8, 10, 12, 14, 16, 20, 25, 28, 32])
  add('Pręty zbrojeniowe żebrowane', 'pret', `#${n} żebr.`, {
    d: n,
  });
for (let n of [6, 8, 10, 12, 14, 16, 18, 20, 25, 30, 35, 40, 50, 60])
  add('Pręty kwadratowe', 'pretkw', `□${n}`, {
    b: n,
    h: n,
  });
for (let n of [8, 10, 12, 14, 16, 20, 25, 30])
  add('Pręty kwadratowe skręcane (kowalstwo)', 'pretkw', `□${n} skręt`, {
    b: n,
    h: n,
  });
for (let [n, t] of [
  [20, 3],
  [25, 3.5],
  [30, 4],
  [35, 4.5],
  [40, 5],
  [45, 5.5],
  [50, 6],
  [60, 7],
  [70, 8],
  [80, 9],
  [100, 11],
  [120, 13],
  [140, 15],
])
  add('Teowniki T', 'teownik', `T${n}x${n}x${t}`, {
    b: n,
    h: n,
    t,
  });
for (let [n, t, e, i] of [
  [80, 46, 3.8, 5.2],
  [100, 55, 4.1, 5.7],
  [120, 64, 4.4, 6.3],
  [140, 73, 4.7, 6.9],
  [160, 82, 5, 7.4],
  [180, 91, 5.3, 8],
  [200, 100, 5.6, 8.5],
  [220, 110, 5.9, 9.2],
  [240, 120, 6.2, 9.8],
  [270, 135, 6.6, 10.2],
  [300, 150, 7.1, 10.7],
  [330, 160, 7.5, 11.5],
  [360, 170, 8, 12.7],
  [400, 180, 8.6, 13.5],
  [450, 190, 9.4, 14.6],
  [500, 200, 10.2, 16],
  [550, 210, 11.1, 17.2],
  [600, 220, 12, 19],
])
  add('Dwuteowniki IPE', 'ipe', `IPE ${n}`, {
    h: n,
    b: t,
    tw: e,
    tf: i,
    walc: true,
  });
for (let [n, t, e, i, s] of [
  [100, 96, 100, 5, 8],
  [120, 114, 120, 5, 8],
  [140, 133, 140, 5.5, 8.5],
  [160, 152, 160, 6, 9],
  [180, 171, 180, 6, 9.5],
  [200, 190, 200, 6.5, 10],
  [220, 210, 220, 7, 11],
  [240, 230, 240, 7.5, 12],
  [260, 250, 260, 7.5, 12.5],
  [280, 270, 280, 8, 13],
  [300, 290, 300, 8.5, 14],
  [320, 310, 300, 9, 15.5],
  [340, 330, 300, 9.5, 16.5],
  [360, 350, 300, 10, 17.5],
  [400, 390, 300, 11, 19],
  [450, 440, 300, 11.5, 21],
  [500, 490, 300, 12, 23],
])
  add('Dwuteowniki szerokostopowe HEA', 'ipe', `HEA ${n}`, {
    h: t,
    b: e,
    tw: i,
    tf: s,
    walc: true,
  });
for (let [n, t, e, i, s] of [
  [100, 100, 100, 6, 10],
  [120, 120, 120, 6.5, 11],
  [140, 140, 140, 7, 12],
  [160, 160, 160, 8, 13],
  [180, 180, 180, 8.5, 14],
  [200, 200, 200, 9, 15],
  [220, 220, 220, 9.5, 16],
  [240, 240, 240, 10, 17],
  [260, 260, 260, 10, 17.5],
  [280, 280, 280, 10.5, 18],
  [300, 300, 300, 11, 19],
  [320, 320, 300, 11.5, 20.5],
  [340, 340, 300, 12, 21.5],
  [360, 360, 300, 12.5, 22.5],
  [400, 400, 300, 13.5, 24],
  [450, 450, 300, 14, 26],
  [500, 500, 300, 14.5, 28],
])
  add('Dwuteowniki szerokostopowe HEB', 'ipe', `HEB ${n}`, {
    h: t,
    b: e,
    tw: i,
    tf: s,
    walc: true,
  });
for (let [n, t, e, i] of [
  [80, 42, 3.9, 5.9],
  [100, 50, 4.5, 6.8],
  [120, 58, 5.1, 7.7],
  [140, 66, 5.7, 8.6],
  [160, 74, 6.3, 9.5],
  [180, 82, 6.9, 10.4],
  [200, 90, 7.5, 11.3],
  [220, 98, 8.1, 12.2],
  [240, 106, 8.7, 13.1],
  [260, 113, 9.4, 14.1],
  [280, 119, 10.1, 15.2],
  [300, 125, 10.8, 16.2],
  [320, 131, 11.5, 17.3],
  [340, 137, 12.2, 18.3],
  [360, 143, 13, 19.5],
  [400, 155, 14.4, 21.6],
])
  add('Dwuteowniki normalne IPN', 'ipe', `IPN ${n}`, {
    h: n,
    b: t,
    tw: e,
    tf: i,
    walc: true,
  });
for (let [n, t, e, i] of [
  [50, 38, 5, 7],
  [65, 42, 5.5, 7.5],
  [80, 45, 6, 8],
  [100, 50, 6, 8.5],
  [120, 55, 7, 9],
  [140, 60, 7, 10],
  [160, 65, 7.5, 10.5],
  [180, 70, 8, 11],
  [200, 75, 8.5, 11.5],
  [220, 80, 9, 12.5],
  [240, 85, 9.5, 13],
  [260, 90, 10, 14],
  [280, 95, 10, 15],
  [300, 100, 10, 16],
])
  add('Ceowniki UPN', 'ceownik', `UPN ${n}`, {
    h: n,
    b: t,
    tw: e,
    tf: i,
    walc: true,
  });
for (let [n, t, e, i] of [
  [80, 50, 4, 7],
  [100, 55, 4.5, 7.5],
  [120, 60, 5, 8],
  [140, 65, 5, 9],
  [160, 70, 5.5, 9.5],
  [180, 75, 5.5, 10.5],
  [200, 80, 6, 11],
  [220, 85, 6.5, 12],
  [240, 90, 7, 12.5],
  [270, 95, 7.5, 13.5],
  [300, 100, 9.5, 15],
])
  add('Ceowniki UPE', 'ceownik', `UPE ${n}`, {
    h: n,
    b: t,
    tw: e,
    tf: i,
    walc: true,
  });
for (let [n, t, e] of [
  [30, 15, 2],
  [40, 20, 2],
  [40, 20, 3],
  [50, 25, 2],
  [50, 25, 3],
  [60, 30, 3],
  [80, 40, 3],
  [80, 40, 4],
  [100, 50, 3],
  [100, 50, 4],
  [120, 50, 4],
  [120, 60, 4],
  [140, 60, 4],
  [160, 60, 5],
  [160, 80, 5],
  [180, 70, 5],
  [200, 80, 5],
  [200, 80, 6],
])
  add('Ceowniki gięte C (zimnogięte)', 'ceownik', `C${n}x${t}x${e}`, {
    h: n,
    b: t,
    tw: e,
    tf: e,
  });
for (let [n, t, e] of [
  [60, 40, 3],
  [80, 40, 3],
  [100, 50, 3],
  [120, 50, 3],
  [120, 50, 4],
  [140, 60, 4],
  [160, 60, 4],
  [180, 70, 4],
  [200, 70, 5],
  [250, 80, 5],
])
  add('Zetowniki gięte Z (płatwie)', 'zetownik', `Z${n}x${t}x${e}`, {
    h: n,
    b: t,
    t: e,
  });
for (let [n, t] of [
  [8, 1],
  [10, 1],
  [14, 1],
  [18, 1.5],
  [20, 1],
  [25, 1],
  [30, 1.2],
  [32, 1.5],
  [38, 1.5],
  [40, 1.5],
  [50, 1.5],
  [60, 2],
])
  add('Rury do gięcia i dekoracji', 'rura', `Ø${n}x${t}`, {
    d: n,
    t,
  });
for (let n of [3, 7, 9, 11, 13, 15, 17, 19, 21, 24])
  add('Pręty ozdobne', 'pret', `Ø${n}`, {
    d: n,
  });
for (let n of [4, 5, 7, 9, 11, 13, 15, 17, 22, 24])
  add('Pręty ozdobne', 'pretkw', `□${n}`, {
    b: n,
    h: n,
  });
for (let [n, t] of [
  [8, 2],
  [8, 3],
  [10, 1.5],
  [12, 1.5],
  [15, 1.5],
  [16, 1.5],
  [20, 1.5],
  [25, 1.5],
  [30, 1.5],
  [40, 1.5],
  [50, 1.5],
])
  add('Płaskowniki do dekoracji', 'plaskownik', `${n}x${t}`, {
    b: n,
    h: t,
    t,
  });
// Nowe pozycje dochodzą na koniec, a te o nazwie, która już jest w katalogu, są pomijane.
const known = new Set(list.map((p) => p.id));
const addNew = (group, kind, name, dims) => {
  add(group, kind, name, dims);
  const { id } = list.at(-1);
  if (known.has(id)) list.pop();
  else known.add(id);
};
// Skośne półki: masa [kg/m] z tablic. Liczona z wymiarów wychodziła o 3–7% za duża.
const TABLE_KG = {
  IPN: { 80: 5.94, 100: 8.34, 120: 11.1, 140: 14.3, 160: 17.9, 180: 21.9, 200: 26.2, 220: 31.1, 240: 36.2, 260: 41.9, 280: 47.9, 300: 54.2, 320: 61, 340: 68, 360: 76.1, 400: 92.4 },
  UPN: { 50: 5.59, 65: 7.09, 80: 8.64, 100: 10.6, 120: 13.4, 140: 16, 160: 18.8, 180: 22, 200: 25.3, 220: 29.4, 240: 33.2, 260: 37.9, 280: 41.8, 300: 46.2 },
};
for (const p of list) {
  const [series, size] = p.name.split(' ');
  if (TABLE_KG[series]) p.kgm = TABLE_KG[series][size];
}
addMore(addNew);
addHalves(addNew, list);
// Grupy razem, a w grupie stara kolejność i nowe rozmiary według wymiaru
const groupOrder = [...new Set(list.map((p) => p.group))];
const sizeOf = (p) => [p.d || Math.max(p.b, p.h), p.d ? 0 : Math.min(p.b, p.h), p.t || p.tw || 0];
list.sort((a, b) => groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group) || (a.group.includes('gwintowane') ? 0 : sizeOf(a).reduce((r, v, i) => r || v - sizeOf(b)[i], 0)));
var PROFILES = list,
  index = new Map(list.map((p) => [p.id, p])),
  byId = (n) => index.get(n);
function area(n) {
  switch (n.kind) {
    case 'rura':
      return (Math.PI / 4) * (n.d ** 2 - (n.d - 2 * n.t) ** 2);
    case 'pret':
      return (Math.PI / 4) * n.d ** 2;
    case 'zamkniety':
      return n.b * n.h - (n.b - 2 * n.t) * (n.h - 2 * n.t);
    case 'katownik':
      return n.t * (n.b + n.h - n.t);
    case 'pretsz':
      return (Math.sqrt(3) / 2) * n.b ** 2;
    case 'plaskownik':
      return n.b * n.t;
    case 'ipe':
      return 2 * n.b * n.tf + (n.h - 2 * n.tf) * n.tw + (n.walc ? 4 * (1 - Math.PI / 4) * (n.r || 1.3 * n.tf) ** 2 : 0);
    case 'ceownik':
      return 2 * n.b * n.tf + (n.h - 2 * n.tf) * n.tw + (n.walc ? 2 * (1 - Math.PI / 4) * (1.3 * n.tf) ** 2 : 0) + (n.lip ? 2 * (n.lip - n.tf) * n.tf : 0);
    case 'pretkw':
      return n.b * n.h;
    case 'teownik':
      return n.b * n.t + (n.h - n.t) * (n.tw || n.t) + (n.walc ? 2 * (1 - Math.PI / 4) * (1.3 * n.t) ** 2 : 0);
    case 'zetownik':
      return n.t * (n.h + 2 * n.b - 2 * n.t);
    default:
      return 0;
  }
}
var kgPerM = (n) => n.kgm || (area(n) * (n.rho || 7850)) / 1e6;
function perimeter(n) {
  switch (n.kind) {
    case 'rura':
    case 'pret':
      return Math.PI * n.d;
    case 'zamkniety':
    case 'plaskownik':
    case 'pretkw':
      return 2 * (n.b + n.h);
    case 'teownik':
      return 2 * (n.b + n.h);
    case 'zetownik':
      return 2 * n.h + 4 * n.b;
    case 'katownik':
      return 2 * (n.b + n.h);
    case 'ipe':
    case 'ceownik':
      return 2 * n.h + 4 * n.b - 2 * n.tw + (n.lip ? 4 * (n.lip - n.tf) : 0);
    case 'pretsz':
      return 2 * Math.sqrt(3) * n.b;
    default:
      return 0;
  }
}
var width2d = (n) => (n.kind === 'rura' || n.kind === 'pret' ? n.d : (n.kind === 'ipe' || n.kind === 'ceownik', n.h)),
  CATEGORIES = [
    ['Wszystkie', () => true],
    ['Rury', (n) => n.kind === 'rura'],
    ['Profile zamknięte', (n) => n.kind === 'zamkniety'],
    ['Kątowniki', (n) => n.kind === 'katownik'],
    ['Płaskowniki', (n) => n.kind === 'plaskownik'],
    ['Pręty', (n) => ['pret', 'pretkw', 'pretsz'].includes(n.kind)],
    ['Dwuteowniki', (n) => n.kind === 'ipe'],
    ['Ceowniki', (n) => n.kind === 'ceownik'],
    ['Teowniki', (n) => n.kind === 'teownik'],
    ['Zetowniki', (n) => n.kind === 'zetownik'],
    ['Nierdzewne', (n) => n.mat === 'inox'],
    ['Aluminium', (n) => n.mat === 'alu'],
  ];
export { width2d, byId, kgPerM, perimeter, PROFILES, CATEGORIES };
