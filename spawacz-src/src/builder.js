// Kreator: gotowe konstrukcje z kilku wymiarów. Zwraca zwykłe elementy rysunku, które dalej można edytować.
import { byId } from './profiles.js';
import { BALUSTER_DEFAULTS, SHEET_DEFAULTS, sectionSize } from './frames.js';
import { uid } from './util.js';

const PROFILE = { k: 'profile', def: 'zamkniety-40x40x3' };
const FILL = { k: 'fill', label: 'Wypełnienie', type: 'select', def: 'brak', options: [['brak', 'brak'], ['tralki', 'tralki'], ['blacha', 'blacha 2 mm']] };
const GAP = { k: 'gap', label: 'Maks. prześwit tralek [mm]', def: 110, min: 5, max: 1000, when: (p) => p.fill === 'tralki' };
const BAR = { k: 'bar', label: 'Profil tralki', type: 'profile', def: 'zamkniety-20x20x2', when: (p) => p.fill === 'tralki' };
const DIMS = { k: 'dims', label: 'Wstaw wymiary', type: 'check', def: true };
const size = (k, label, def, min = 50, max = 50000) => ({ k, label, def, min, max });
const count = (k, label, def, max = 40) => ({ k, label, def, min: 0, max, int: true });

export const BUILDERS = {
  rama: {
    name: 'Rama / krata',
    info: 'Rama z uciosem, podziały, przekątne i wypełnienie. Wymiary zewnętrzne.',
    fields: [size('w', 'Szerokość zewn. [mm]', 1200), size('h', 'Wysokość zewn. [mm]', 800), { ...PROFILE, label: 'Profil ramy', type: 'profile' }, count('nx', 'Słupki pośrednie', 0), count('ny', 'Poprzeczki pośrednie', 0), { k: 'inner', label: 'Profil podziałów', type: 'profile', def: 'zamkniety-40x40x3', when: (p) => p.nx > 0 || p.ny > 0 }, { k: 'diag', label: 'Przekątne', type: 'select', def: 'brak', options: [['brak', 'brak'], ['jedna', 'jedna'], ['x', 'krzyż X']], when: (p) => p.fill === 'brak' }, FILL, BAR, GAP, DIMS],
  },
  brama: {
    name: 'Brama dwuskrzydłowa',
    info: 'Dwa skrzydła i słupki. Wymiar to światło między słupkami.',
    fields: [size('w', 'Światło wjazdu [mm]', 3500, 600), size('h', 'Wysokość skrzydła [mm]', 1400, 300), size('hinge', 'Luz przy słupku [mm]', 20, 0, 300), size('mid', 'Luz na środku [mm]', 20, 0, 300), size('ground', 'Prześwit od ziemi [mm]', 60, 0, 500), { ...PROFILE, label: 'Profil skrzydła', type: 'profile' }, { k: 'post', label: 'Profil słupka', type: 'profile', def: 'zamkniety-80x80x4' }, size('foot', 'Słupek w gruncie [mm]', 800, 0, 3000), count('ny', 'Poprzeczki w skrzydle', 0, 6), { ...FILL, def: 'tralki' }, BAR, GAP, DIMS],
  },
  furtka: {
    name: 'Furtka',
    info: 'Jedno skrzydło i dwa słupki. Wymiar to światło przejścia.',
    fields: [size('w', 'Światło przejścia [mm]', 1000, 300), size('h', 'Wysokość skrzydła [mm]', 1400, 300), size('hinge', 'Luz od zawiasów [mm]', 20, 0, 300), size('mid', 'Luz od zamka [mm]', 10, 0, 300), size('ground', 'Prześwit od ziemi [mm]', 60, 0, 500), { ...PROFILE, label: 'Profil skrzydła', type: 'profile' }, { k: 'post', label: 'Profil słupka', type: 'profile', def: 'zamkniety-80x80x4' }, size('foot', 'Słupek w gruncie [mm]', 800, 0, 3000), count('ny', 'Poprzeczki w skrzydle', 1, 6), { ...FILL, def: 'tralki' }, BAR, GAP, DIMS],
  },
  ogrodzenie: {
    name: 'Przęsła ogrodzenia',
    info: 'Powtarzalne przęsła między słupkami. Rozstaw liczony w osiach słupków.',
    fields: [{ ...count('n', 'Liczba przęseł', 3, 40), min: 1 }, size('w', 'Rozstaw słupków w osiach [mm]', 2500, 300), size('h', 'Wysokość przęsła [mm]', 1200, 200), size('ground', 'Prześwit od ziemi [mm]', 50, 0, 500), { k: 'post', label: 'Profil słupka', type: 'profile', def: 'zamkniety-60x60x3' }, { ...PROFILE, label: 'Profil poprzeczek', type: 'profile', def: 'zamkniety-40x40x3' }, size('foot', 'Słupek w gruncie [mm]', 800, 0, 3000), { ...FILL, def: 'tralki' }, BAR, GAP, DIMS],
  },
  balustrada: {
    name: 'Balustrada (prosta / schodowa)',
    info: 'Słupki, pochwyt i dolna listwa. Spadek większy od zera daje balustradę schodową.',
    fields: [size('w', 'Długość w rzucie [mm]', 3000, 300), size('drop', 'Różnica poziomów [mm]', 0, 0, 20000), size('h', 'Wysokość pochwytu [mm]', 1100, 300, 2000), size('low', 'Dolna listwa nad podłogą [mm]', 100, 30, 800), { ...count('n', 'Liczba pól', 2, 40), min: 1 }, { ...PROFILE, label: 'Profil', type: 'profile' }, { ...FILL, def: 'tralki' }, BAR, GAP, DIMS],
  },
  kratownica: {
    name: 'Kratownica płaska',
    info: 'Pasy równoległe z krzyżulcami. To rysunek i lista cięcia – nośność musi sprawdzić projektant.',
    fields: [size('w', 'Długość w osiach [mm]', 6000, 500), size('h', 'Wysokość w osiach [mm]', 500, 100, 5000), { ...count('n', 'Liczba pól', 6, 60), min: 2 }, { k: 'kind', label: 'Układ', type: 'select', def: 'warren', options: [['warren', 'krzyżulce V (Warren)'], ['pratt', 'słupki i krzyżulce (Pratt)']] }, { ...PROFILE, label: 'Profil pasów', type: 'profile', def: 'zamkniety-60x60x3' }, { k: 'inner', label: 'Profil krzyżulców', type: 'profile', def: 'zamkniety-40x40x3' }, DIMS],
  },
};

export const builderDefaults = (kind) => Object.fromEntries(BUILDERS[kind].fields.map((f) => [f.k, f.def]));

const pt = (x, y) => ({ x, y });
const widthOf = (id) => sectionSize(byId(id), 0).inPlane;

function kit() {
  const list = [];
  return {
    list,
    beam(a, b, profile) {
      const e = { id: uid(), type: 'line', a, b, profile };
      list.push(e);
      return e.id;
    },
    dim(a, b, off) {
      list.push({ id: uid(), type: 'dim', a, b, off });
    },
    fill(p, members) {
      if (p.fill === 'tralki') list.push({ id: uid(), type: 'infill', ...BALUSTER_DEFAULTS, kind: 'tralki', profile: p.bar, mode: 'maxgap', g: p.gap, members });
      if (p.fill === 'blacha') list.push({ id: uid(), type: 'infill', ...SHEET_DEFAULTS, kind: 'blacha', members });
    },
  };
}

/** Rama prostokątna o wymiarach zewnętrznych, z podziałami i wypełnieniem każdego pola. */
function frame(k, x, y, w, h, p) {
  const r = widthOf(p.profile) / 2;
  const x0 = x + r, x1 = x + w - r, y0 = y + r, y1 = y + h - r;
  if (x1 - x0 < 4 * r || y1 - y0 < 4 * r) throw Error('Rama jest za mała dla wybranego profilu.');
  const bottom = k.beam(pt(x0, y0), pt(x1, y0), p.profile);
  const right = k.beam(pt(x1, y0), pt(x1, y1), p.profile);
  const top = k.beam(pt(x1, y1), pt(x0, y1), p.profile);
  const left = k.beam(pt(x0, y1), pt(x0, y0), p.profile);
  const inner = p.inner || p.profile;
  const ri = widthOf(inner) / 2;
  const nx = p.nx || 0, ny = p.ny || 0;
  // podziały wyrównują światło pól, a nie rozstaw osi
  const split = (from, to, n) => {
    const clear = (to - from - 2 * r - n * 2 * ri) / (n + 1);
    if (clear <= 0) throw Error('Za dużo podziałów – pola nie mieszczą się w ramie.');
    return Array.from({ length: n }, (_, i) => from + r + (i + 1) * clear + (2 * i + 1) * ri);
  };
  const ys = split(y0, y1, ny), xs = split(x0, x1, nx);
  const rows = [{ id: bottom, y: y0 }, ...ys.map((v) => ({ id: k.beam(pt(x0, v), pt(x1, v), inner), y: v })), { id: top, y: y1 }];
  for (let j = 1; j < rows.length; j++) {
    const lo = rows[j - 1], hi = rows[j];
    const cols = [left, ...xs.map((v) => k.beam(pt(v, lo.y), pt(v, hi.y), inner)), right];
    for (let i = 1; i < cols.length; i++) k.fill(p, { left: cols[i - 1], right: cols[i], bottom: lo.id, top: hi.id });
  }
  if (p.fill === 'brak' && p.diag && p.diag !== 'brak' && !nx && !ny) {
    k.beam(pt(x0, y0), pt(x1, y1), p.profile);
    if (p.diag === 'x') {
      const c = pt((x0 + x1) / 2, (y0 + y1) / 2);
      k.beam(pt(x1, y0), c, p.profile);
      k.beam(pt(x0, y1), c, p.profile);
    }
  }
}

const MAKE = {
  rama(p) {
    const k = kit();
    frame(k, 0, 0, p.w, p.h, p);
    if (p.dims) {
      k.dim(pt(0, 0), pt(p.w, 0), -140);
      k.dim(pt(p.w, 0), pt(p.w, p.h), -140);
    }
    return k.list;
  },
  brama: (p) => gate(p, 2),
  furtka: (p) => gate(p, 1),
  ogrodzenie(p) {
    const k = kit();
    const rp = widthOf(p.post) / 2, r = widthOf(p.profile) / 2;
    if (p.w - 2 * rp < 100 || p.h < 6 * r) throw Error('Przęsło jest za małe dla wybranych profili.');
    const top = p.ground + p.h;
    const posts = Array.from({ length: p.n + 1 }, (_, i) => k.beam(pt(i * p.w, -p.foot), pt(i * p.w, top + 50), p.post));
    for (let i = 0; i < p.n; i++) {
      const lo = k.beam(pt(i * p.w, p.ground + r), pt((i + 1) * p.w, p.ground + r), p.profile);
      const hi = k.beam(pt(i * p.w, top - r), pt((i + 1) * p.w, top - r), p.profile);
      k.fill(p, { left: posts[i], right: posts[i + 1], bottom: lo, top: hi });
    }
    if (p.dims) {
      k.dim(pt(0, -p.foot), pt(p.w, -p.foot), -140);
      if (p.n > 1) k.dim(pt(0, -p.foot), pt(p.n * p.w, -p.foot), -300);
      k.dim(pt(p.n * p.w + rp, 0), pt(p.n * p.w + rp, top + 50), -160);
    }
    return k.list;
  },
  balustrada(p) {
    const k = kit();
    const r = widthOf(p.profile) / 2;
    const slope = p.drop / p.w;
    const cos = 1 / Math.hypot(1, slope);
    const lift = r / cos;
    if (p.h - p.low < 8 * r) throw Error('Za mało miejsca między dolną listwą a pochwytem.');
    const floor = (x) => x * slope;
    const x0 = 0, x1 = p.w;
    const top = k.beam(pt(x0, floor(x0) + p.h - lift), pt(x1, floor(x1) + p.h - lift), p.profile);
    const step = (p.w - 2 * r) / p.n;
    if (step < 6 * r) throw Error('Za dużo pól na tej długości.');
    const posts = Array.from({ length: p.n + 1 }, (_, i) => {
      const x = r + i * step;
      return { x, id: k.beam(pt(x, floor(x)), pt(x, floor(x) + p.h - lift), p.profile) };
    });
    for (let i = 0; i < p.n; i++) {
      const a = posts[i], b = posts[i + 1];
      const lo = k.beam(pt(a.x, floor(a.x) + p.low + lift), pt(b.x, floor(b.x) + p.low + lift), p.profile);
      k.fill(p, { left: a.id, right: b.id, bottom: lo, top });
    }
    if (p.dims) {
      k.dim(pt(0, 0), pt(p.w, 0), -160);
      k.dim(pt(0, 0), pt(0, p.h), 160);
      if (p.drop) k.dim(pt(p.w, 0), pt(p.w, p.drop), -160);
    }
    return k.list;
  },
  kratownica(p) {
    const k = kit();
    k.beam(pt(0, 0), pt(p.w, 0), p.profile);
    k.beam(pt(0, p.h), pt(p.w, p.h), p.profile);
    const s = p.w / p.n;
    if (p.kind === 'pratt') {
      for (let i = 0; i <= p.n; i++) k.beam(pt(i * s, 0), pt(i * s, p.h), i && i < p.n ? p.inner : p.profile);
      for (let i = 0; i < p.n; i++) i < p.n / 2 ? k.beam(pt(i * s, p.h), pt((i + 1) * s, 0), p.inner) : k.beam(pt(i * s, 0), pt((i + 1) * s, p.h), p.inner);
    } else {
      k.beam(pt(0, 0), pt(0, p.h), p.profile);
      k.beam(pt(p.w, 0), pt(p.w, p.h), p.profile);
      for (let i = 0; i < p.n; i++) {
        k.beam(pt(i * s, 0), pt((i + 0.5) * s, p.h), p.inner);
        k.beam(pt((i + 0.5) * s, p.h), pt((i + 1) * s, 0), p.inner);
      }
    }
    if (p.dims) {
      k.dim(pt(0, 0), pt(p.w, 0), -180);
      k.dim(pt(0, 0), pt(0, p.h), 180);
    }
    return k.list;
  },
};

function gate(p, wings) {
  const k = kit();
  const rp = widthOf(p.post) / 2;
  const wing = wings === 2 ? (p.w - 2 * p.hinge - p.mid) / 2 : p.w - p.hinge - p.mid;
  const top = p.ground + p.h;
  k.beam(pt(-rp, -p.foot), pt(-rp, top + 50), p.post);
  k.beam(pt(p.w + rp, -p.foot), pt(p.w + rp, top + 50), p.post);
  frame(k, p.hinge, p.ground, wing, p.h, { ...p, nx: 0, inner: p.profile });
  if (wings === 2) frame(k, p.w - p.hinge - wing, p.ground, wing, p.h, { ...p, nx: 0, inner: p.profile });
  if (p.dims) {
    k.dim(pt(0, 0), pt(p.w, 0), -200);
    k.dim(pt(p.hinge, top), pt(p.hinge + wing, top), 160);
    k.dim(pt(p.w + 2 * rp, p.ground), pt(p.w + 2 * rp, top), -160);
  }
  return k.list;
}

/** Sprawdza dane formularza i buduje konstrukcję. */
export function build(kind, params) {
  const def = BUILDERS[kind];
  if (!def) return { ok: false, error: 'Nieznany rodzaj konstrukcji.' };
  const p = { ...builderDefaults(kind), ...params };
  for (const f of def.fields) {
    if (f.when && !f.when(p)) continue;
    if (f.type === 'profile' && !byId(p[f.k])) return { ok: false, field: f.k, error: `Wybierz: ${f.label.toLowerCase()}.` };
    if (f.type) continue;
    const v = p[f.k];
    if (!Number.isFinite(v)) return { ok: false, field: f.k, error: `${f.label}: podaj liczbę.` };
    if (v < f.min || v > f.max) return { ok: false, field: f.k, error: `${f.label}: zakres ${f.min}–${f.max}.` };
    if (f.int && !Number.isInteger(v)) return { ok: false, field: f.k, error: `${f.label}: podaj liczbę całkowitą.` };
  }
  try {
    return { ok: true, entities: MAKE[kind](p), name: def.name };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
