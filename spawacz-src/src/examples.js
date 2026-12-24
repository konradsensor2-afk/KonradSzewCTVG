// Przykładowe projekty
import { BALUSTER_DEFAULTS, SHEET_DEFAULTS } from './frames.js';
import { ORNAMENTS, makeOrnament } from './ornaments.js';
import { CURVE_KINDS } from './curves.js';
import { blankDoc } from './document.js';
import { uid } from './util.js';

export function sampleGateParabola() {
  let n = [],
    t = 'zamkniety-40x40x3',
    e = (r) => 'g' + r;
  n.push(
    {
      id: e('L'),
      type: 'line',
      a: {
        x: 0,
        y: 0,
      },
      b: {
        x: 0,
        y: 1e3,
      },
      profile: t,
    },
    {
      id: e('R'),
      type: 'line',
      a: {
        x: 2040,
        y: 0,
      },
      b: {
        x: 2040,
        y: 1e3,
      },
      profile: t,
    },
  );
  n.push(
    {
      id: e('B'),
      type: 'line',
      a: {
        x: 0,
        y: 0,
      },
      b: {
        x: 2040,
        y: 0,
      },
      profile: t,
    },
    {
      id: e('T'),
      type: 'curve',
      shape: 'parabola',
      a: {
        x: 0,
        y: 1e3,
      },
      b: {
        x: 2040,
        y: 1e3,
      },
      rise: 300,
      cycles: 1,
      profile: t,
    },
  );
  n.push({
    id: e('I'),
    type: 'infill',
    ...BALUSTER_DEFAULTS,
    kind: 'tralki',
    members: {
      left: e('L'),
      right: e('R'),
      bottom: e('B'),
      top: e('T'),
    },
  });
  n.push(
    {
      id: e('D1'),
      type: 'dim',
      a: {
        x: -20,
        y: 0,
      },
      b: {
        x: 2060,
        y: 0,
      },
      off: -160,
    },
    {
      id: e('D2'),
      type: 'dim',
      a: {
        x: 2040,
        y: 0,
      },
      b: {
        x: 2040,
        y: 1e3,
      },
      off: -180,
    },
  );
  n.push({
    id: e('A1'),
    type: 'angdim',
    v: {
      x: 0,
      y: 0,
    },
    p1: {
      x: 300,
      y: 0,
    },
    p2: {
      x: 0,
      y: 300,
    },
    mode: 'inner',
    from: 'front',
  });
  n.push({
    id: e('S'),
    type: 'weld',
    p: {
      x: 0,
      y: 0,
    },
    q: {
      x: -200,
      y: -260,
    },
    kind: 'pachwinowa',
    a: 3,
    around: true,
  });
  n.push({
    id: e('X'),
    type: 'text',
    p: {
      x: 0,
      y: 1520,
    },
    text: 'Skrzydło bramy 2080 mm – łuk paraboliczny H 300, tralki 20×20 (maks. prześwit 110)',
    h: 50,
  });
  return {
    ...blankDoc(),
    name: 'Brama z łukiem parabolicznym',
    client: 'Przykład',
    author: 'CCTVG',
    entities: n,
  };
}
export function sampleBalustrade() {
  let n = [],
    t = 'zamkniety-40x40x3',
    e = (i) => 'b' + i;
  for (let [i, s] of [
    ['P0', 0],
    ['P1', 1040],
    ['P2', 2080],
  ])
    n.push({
      id: e(i),
      type: 'line',
      a: {
        x: s,
        y: -20,
      },
      b: {
        x: s,
        y: 960,
      },
      profile: t,
    });
  n.push(
    {
      id: e('B'),
      type: 'line',
      a: {
        x: 0,
        y: 0,
      },
      b: {
        x: 2080,
        y: 0,
      },
      profile: t,
    },
    {
      id: e('T'),
      type: 'line',
      a: {
        x: 0,
        y: 940,
      },
      b: {
        x: 2080,
        y: 940,
      },
      profile: t,
    },
  );
  n.push({
    id: e('S'),
    type: 'infill',
    ...SHEET_DEFAULTS,
    kind: 'blacha',
    thickness: 2,
    clearance: 5,
    position: 'przod',
    members: {
      left: e('P0'),
      right: e('P1'),
      bottom: e('B'),
      top: e('T'),
    },
  });
  for (let i = 0; i < 3; i++)
    for (let s = 0; s < 5; s++)
      n.push({
        id: e(`h${i}${s}`),
        type: 'circle',
        c: {
          x: 180 + s * 170,
          y: 250 + i * 220,
        },
        r: 30,
        hole: true,
      });
  n.push({
    id: e('I'),
    type: 'infill',
    ...BALUSTER_DEFAULTS,
    kind: 'tralki',
    members: {
      left: e('P1'),
      right: e('P2'),
      bottom: e('B'),
      top: e('T'),
    },
  });
  n.push(
    {
      id: e('D1'),
      type: 'dim',
      a: {
        x: 20,
        y: 470,
      },
      b: {
        x: 1020,
        y: 470,
      },
      off: 520,
      label: 'światło 1000',
    },
    {
      id: e('D2'),
      type: 'dim',
      a: {
        x: -20,
        y: -20,
      },
      b: {
        x: 2100,
        y: -20,
      },
      off: -150,
    },
  );
  n.push({
    id: e('X'),
    type: 'text',
    p: {
      x: 0,
      y: 1200,
    },
    text: 'Balustrada: pole 1 – blacha 2 mm z otworami Ø60, pole 2 – tralki 20×20',
    h: 50,
  });
  return {
    ...blankDoc(),
    name: 'Balustrada z blachą i otworami',
    client: 'Przykład',
    author: 'CCTVG',
    entities: n,
  };
}
export function sampleControl() {
  let n = 'zamkniety-40x40x3',
    t = [];
  [0, 200, 400].forEach((e, i) =>
    t.push({
      id: 'k' + i,
      type: 'line',
      a: {
        x: 0,
        y: e,
      },
      b: {
        x: 1200,
        y: e,
      },
      profile: n,
    }),
  );
  t.push({
    id: 'k3',
    type: 'line',
    a: {
      x: 0,
      y: 600,
    },
    b: {
      x: 800,
      y: 600,
    },
    profile: n,
  });
  t.push({
    id: 'k4',
    type: 'curve',
    shape: 'arc',
    a: {
      x: 1500,
      y: 0,
    },
    b: {
      x: 2500,
      y: 0,
    },
    rise: 500,
    cycles: 1,
    profile: 'zamkniety-20x20x2',
  });
  t.push({
    id: 'k5',
    type: 'curve',
    shape: 'wave',
    a: {
      x: 1500,
      y: 900,
    },
    b: {
      x: 2500,
      y: 900,
    },
    rise: 60,
    cycles: 2,
    profile: 'pret-_12',
  });
  t.push({
    id: 'k6',
    ...makeOrnament(
      {
        x: 3e3,
        y: 300,
      },
      {
        shape: 'voluteC',
        width: 230,
        height: 420,
        profile: 'pret-_12',
      },
    ),
  });
  t.push({
    id: 'k7',
    type: 'text',
    p: {
      x: 0,
      y: 1300,
    },
    text: 'Projekt kontrolny: 3×1200 + 1×800, półokrąg R500, fala, woluta C',
    h: 50,
  });
  return {
    ...blankDoc(),
    name: 'Projekt kontrolny',
    client: 'Kontrola zestawienia',
    author: 'CCTVG',
    entities: t,
  };
}
export function sampleGate() {
  let n = [],
    t = (o, a, l) =>
      n.push({
        id: uid(),
        type: 'line',
        a: o,
        b: a,
        profile: l,
      });
  t(
    {
      x: -100,
      y: -400,
    },
    {
      x: -100,
      y: 1600,
    },
    'zamkniety-80x80x4',
  );
  t(
    {
      x: 2 * 1500 + 100,
      y: -400,
    },
    {
      x: 2 * 1500 + 100,
      y: 1600,
    },
    'zamkniety-80x80x4',
  );
  for (let o of [0, 1520]) {
    t(
      {
        x: o,
        y: 0,
      },
      {
        x: o + 1480,
        y: 0,
      },
      'zamkniety-60x40x3',
    );
    t(
      {
        x: o + 1480,
        y: 0,
      },
      {
        x: o + 1480,
        y: 1400,
      },
      'zamkniety-60x40x3',
    );
    t(
      {
        x: o + 1480,
        y: 1400,
      },
      {
        x: o,
        y: 1400,
      },
      'zamkniety-60x40x3',
    );
    t(
      {
        x: o,
        y: 1400,
      },
      {
        x: o,
        y: 0,
      },
      'zamkniety-60x40x3',
    );
    for (let l = o + 120; l < o + 1480 - 60; l += 120)
      t(
        {
          x: l,
          y: 30,
        },
        {
          x: l,
          y: 1370,
        },
        'zamkniety-20x20x2',
      );
    n.push({
      id: uid(),
      type: 'weld',
      p: {
        x: o,
        y: 1400,
      },
      q: {
        x: o + 180,
        y: 1620,
      },
      kind: 'pachwinowa',
      a: 3,
      around: true,
    });
  }
  n.push({
    id: uid(),
    type: 'rect',
    a: {
      x: 1440,
      y: 600,
    },
    b: {
      x: 1600,
      y: 800,
    },
    plate: 5,
  });
  n.push({
    id: uid(),
    type: 'circle',
    c: {
      x: 1520,
      y: 700,
    },
    r: 9,
    hole: true,
  });
  n.push({
    id: uid(),
    type: 'dim',
    a: {
      x: -100,
      y: -400,
    },
    b: {
      x: 3100,
      y: -400,
    },
    off: -180,
  });
  n.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 0,
      y: 0,
    },
    b: {
      x: 0,
      y: 1400,
    },
    off: 260,
  });
  n.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 0,
      y: 1400,
    },
    b: {
      x: 1480,
      y: 1400,
    },
    off: 160,
  });
  n.push({
    id: uid(),
    type: 'text',
    p: {
      x: 0,
      y: 1850,
    },
    text: 'Brama dwuskrzydłowa 3000 × 1400 – profile zamknięte',
    h: 60,
  });
  return {
    ...blankDoc(),
    name: 'Brama dwuskrzydłowa',
    client: 'Klient przykładowy',
    author: 'CCTVG',
    entities: n,
  };
}
export function sampleCurves() {
  let n = [],
    t = 'zamkniety-20x20x2';
  for (let [e, i] of Object.keys(CURVE_KINDS).entries()) {
    let s = (e % 2) * 1550,
      r = 1400 - Math.floor(e / 2) * 800,
      o = i === 's' ? 120 : i === 'wave' ? 125 : 180;
    n.push({
      id: uid(),
      type: 'curve',
      a: {
        x: s,
        y: r,
      },
      b: {
        x: s + 1150,
        y: r,
      },
      shape: i,
      rise: o,
      cycles: 2,
      profile: t,
    });
    n.push({
      id: uid(),
      type: 'text',
      p: {
        x: s,
        y: r + 315,
      },
      h: 46,
      text: CURVE_KINDS[i],
    });
    n.push({
      id: uid(),
      type: 'dim',
      a: {
        x: s,
        y: r,
      },
      b: {
        x: s + 1150,
        y: r,
      },
      off: -230,
    });
  }
  return {
    ...blankDoc(),
    name: 'Biblioteka profili giętych',
    author: 'CCTVG',
    entities: n,
  };
}
export function sampleArtCatalog() {
  let n = [];
  Object.values(ORNAMENTS).forEach((t, e) => {
    let i = (e % 5) * 700,
      s = 1600 - Math.floor(e / 5) * 880,
      r = Math.min(430 / t.width, 530 / t.height);
    n.push({
      id: uid(),
      ...makeOrnament(
        {
          x: i,
          y: s,
        },
        {
          shape: t.key,
          width: t.width * r,
          height: t.height * r,
          profile: 'pret-_12',
        },
      ),
    });
    n.push({
      id: uid(),
      type: 'text',
      p: {
        x: i - 245,
        y: s - 345,
      },
      h: 46,
      text: t.name,
    });
  });
  return {
    ...blankDoc(),
    name: 'Wzornik kowalstwa · 15 wzorów',
    author: 'CCTVG',
    entities: n,
  };
}
export function sampleArtFence(n) {
  let t = [],
    s = (a, l, c = 'zamkniety-40x40x3') =>
      t.push({
        id: uid(),
        type: 'line',
        a,
        b: l,
        profile: c,
      }),
    r = (a, l, c, h, u, d = 'pret-_12') =>
      t.push({
        id: uid(),
        ...makeOrnament(
          {
            x: l,
            y: c,
          },
          {
            shape: a,
            width: h,
            height: u,
            profile: d,
          },
        ),
      }),
    o =
      {
        classic: 'Przęsło klasyczne',
        rose: 'Przęsło z rozetami',
        geo: 'Przęsło geometryczne',
      }[n] || 'Przęsło ozdobne';
  s(
    {
      x: 0,
      y: -140,
    },
    {
      x: 0,
      y: 1300,
    },
    'zamkniety-80x80x4',
  );
  s(
    {
      x: 2400,
      y: -140,
    },
    {
      x: 2400,
      y: 1300,
    },
    'zamkniety-80x80x4',
  );
  for (let a of [100, 390, 1100])
    s(
      {
        x: 40,
        y: a,
      },
      {
        x: 2360,
        y: a,
      },
    );
  for (let a = 0; a < 6; a++) {
    let l = 230 + a * 388;
    s(
      {
        x: l - 178,
        y: 120,
      },
      {
        x: l - 178,
        y: 1080,
      },
      'zamkniety-20x20x2',
    );
    if (n === 'classic') {
      r('classical', l, 745, 335, 665);
      r('ring', l, 245, 210, 250);
    } else if (n === 'rose') {
      r('rose6', l, 750, 300, 300);
      s(
        {
          x: l,
          y: 410,
        },
        {
          x: l,
          y: 595,
        },
        'pret-_12',
      );
      s(
        {
          x: l,
          y: 905,
        },
        {
          x: l,
          y: 1080,
        },
        'pret-_12',
      );
      r('heart', l, 245, 220, 250);
    } else {
      r('diamond', l, 745, 330, 665);
      r('ring', l, 745, 155, 155);
      r('diamond', l, 245, 210, 250);
    }
  }
  s(
    {
      x: 2348,
      y: 120,
    },
    {
      x: 2348,
      y: 1080,
    },
    'zamkniety-20x20x2',
  );
  t.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 0,
      y: 100,
    },
    b: {
      x: 2400,
      y: 100,
    },
    off: -330,
  });
  t.push({
    id: uid(),
    type: 'dim',
    a: {
      x: 2400,
      y: 100,
    },
    b: {
      x: 2400,
      y: 1100,
    },
    off: -240,
  });
  t.push({
    id: uid(),
    type: 'text',
    p: {
      x: 0,
      y: 1430,
    },
    h: 55,
    text: o + ' · koncepcja',
  });
  return {
    ...blankDoc(),
    name: o + ' 2400 mm',
    author: 'CCTVG',
    entities: t,
  };
}
