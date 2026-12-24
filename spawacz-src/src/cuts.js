// Zakończenia belek: skąd bierze się kąt cięcia i prawdziwa długość kawałka.
// Każdy koniec opisuje zestaw płaszczyzn cięcia w układzie belki:
//   wysunięcie(t) = base + k·t   (mm poza punkt końcowy osi, t = odległość od osi w płaszczyźnie rysunku)
// Jeżeli płaszczyzn jest kilka (belka wchodzi w naroże), obowiązuje najmniejsze wysunięcie.
import { byId } from './profiles.js';
import { drawWidth } from './frames.js';

const TOUCH = 1; // mm – tolerancja styku
const MIN_ANGLE = 8; // ° – poniżej tego kąta nie liczymy połączenia (elementy prawie równoległe)
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < TOUCH;
const isRound = (id) => ['rura', 'pret'].includes(byId(id)?.kind);

export const JOINTS = {
  '': 'ucios (auto)',
  przelot: 'przelotowa – przykrywa sąsiednią',
  doczolo: 'dochodzi do lica sąsiedniej',
  czolowe: 'czołowe 90° (długość osi)',
};

function member(line) {
  const len = Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y);
  if (len < 0.01) return null;
  const dir = { x: (line.b.x - line.a.x) / len, y: (line.b.y - line.a.y) / len };
  const r = drawWidth(line) / 2;
  const m = r + TOUCH; // zapas prostokąta, w którym koniec innej belki może stykać się z tą
  return {
    line,
    len,
    dir,
    normal: { x: -dir.y, y: dir.x },
    r,
    x0: Math.min(line.a.x, line.b.x) - m,
    x1: Math.max(line.a.x, line.b.x) + m,
    y0: Math.min(line.a.y, line.b.y) - m,
    y1: Math.max(line.a.y, line.b.y) + m,
  };
}

const angleBetween = (p, q) => (Math.atan2(Math.abs(cross(p, q)), dot(p, q)) * 180) / Math.PI;

/** Płaszczyzna równoległa do osi elementu `other`, odległa od niej o `offset` w stronę belki `m`. */
function facePlane(m, into, other, d, offset) {
  const out = { x: -into.x, y: -into.y };
  const sin = Math.abs(cross(into, other.dir));
  return { base: -(offset - d) / sin, k: dot(other.dir, out) / dot(other.dir, m.normal) };
}

/** Ucios między dwoma elementami wychodzącymi z jednego punktu (także o różnej szerokości). */
function mitrePlane(m, into, other, otherInto) {
  const sin = Math.abs(cross(into, otherInto));
  const ext = (other.r + m.r * dot(into, otherInto)) / sin;
  const t = (-m.r * dot(otherInto, m.normal)) / sin;
  return { base: 0, k: ext / t };
}

function solveEnd(m, end, all) {
  const p = m.line[end];
  const into = end === 'a' ? m.dir : { x: -m.dir.x, y: -m.dir.y };
  const square = { planes: [{ base: 0, k: 0 }], kind: 'prosto' };
  const own = (end === 'a' ? m.line.jointA : m.line.jointB) || '';
  if (own === 'czolowe') return square;

  const members = all.filter((o) => p.x >= o.x0 && p.x <= o.x1 && p.y >= o.y0 && p.y <= o.y1);
  // 1. Styk typu T – koniec leży na długości innego elementu
  const faces = [];
  let coped = false;
  for (const o of members) {
    if (o === m || angleBetween(into, o.dir) < MIN_ANGLE || angleBetween(into, o.dir) > 180 - MIN_ANGLE) continue;
    const rel = { x: p.x - o.line.a.x, y: p.y - o.line.a.y };
    const along = dot(rel, o.dir);
    if (along < TOUCH || along > o.len - TOUCH) continue;
    const side = Math.sign(dot(into, o.normal));
    const d = dot(rel, o.normal) * side;
    if (d > o.r + TOUCH || d < -TOUCH) continue;
    faces.push(facePlane(m, into, o, Math.min(d, o.r), o.r));
    coped ||= isRound(o.line.profile);
  }
  if (faces.length) return { planes: faces, kind: 'T', coped };

  // 2. Naroże – w tym samym punkcie kończą się inne elementy
  const node = [];
  for (const o of members)
    for (const e of ['a', 'b'])
      if (near(o.line[e], p) && !(o === m && e !== end))
        node.push({ m: o, end: e, into: e === 'a' ? o.dir : { x: -o.dir.x, y: -o.dir.y }, joint: (e === 'a' ? o.line.jointA : o.line.jointB) || '' });
  if (node.length < 2) return square;
  const me = node.find((n) => n.m === m);
  let pair = null;
  let straight = false;
  for (let i = 0; i < node.length && !straight; i++)
    for (let j = i + 1; j < node.length; j++) {
      const angle = angleBetween(node[i].into, node[j].into);
      if (angle > 179) {
        pair = [node[i], node[j]];
        straight = true;
        break;
      }
      if (!pair && angle >= MIN_ANGLE) pair = [node[i], node[j]];
    }
  if (!pair) return square;
  if (pair.includes(me)) {
    if (straight) return square;
    const other = pair.find((n) => n !== me);
    if (other.joint === 'czolowe') return square;
    const through = own === 'przelot' || (own !== 'doczolo' && other.joint === 'doczolo');
    const butt = !through && (own === 'doczolo' || other.joint === 'przelot');
    if (through) return { planes: [facePlane(m, into, other.m, 0, -other.m.r)], kind: 'przelotowa' };
    if (butt) return { planes: [facePlane(m, into, other.m, 0, other.m.r)], kind: 'T', coped: isRound(other.m.line.profile) };
    return { planes: [mitrePlane(m, into, other.m, other.into)], kind: 'ucios' };
  }
  // trzeci i kolejny element w narożu: dopasowany do lic obu głównych
  const corner = (straight ? pair.slice(0, 1) : pair).filter((n) => {
    const a = angleBetween(into, n.into);
    return a >= MIN_ANGLE && a <= 180 - MIN_ANGLE;
  });
  if (!corner.length) return square;
  return { planes: corner.map((n) => facePlane(m, into, n.m, 0, n.m.r)), kind: corner.length > 1 ? 'naroże' : 'T', coped: corner.some((n) => isRound(n.m.line.profile)) };
}

export const extensionAt = (planes, t) => Math.min(...planes.map((q) => q.base + q.k * t));

/** Punkty krawędzi końca (t, wysunięcie) od t = -r do t = +r; załamanie, gdy tną dwie płaszczyzny. */
export function endProfile(planes, r) {
  const ts = [-r, r];
  for (let i = 0; i < planes.length; i++)
    for (let j = i + 1; j < planes.length; j++) {
      const dk = planes[i].k - planes[j].k;
      const t = dk ? (planes[j].base - planes[i].base) / dk : r;
      if (t > -r && t < r) ts.push(t);
    }
  return ts.sort((p, q) => p - q).map((t) => ({ t, ext: extensionAt(planes, t) }));
}

const planeAngle = (k) => Math.round((Math.atan2(1, Math.abs(k)) * 1800) / Math.PI) / 10;

function describe(planes, r, kind, coped) {
  const edge = endProfile(planes, r);
  const active = planes.filter((q) => edge.some((e) => Math.abs(q.base + q.k * e.t - e.ext) < 1e-6));
  const first = edge[0];
  const last = edge[edge.length - 1];
  let area = 0;
  for (let i = 1; i < edge.length; i++) area += ((edge[i].ext + edge[i - 1].ext) / 2) * (edge[i].t - edge[i - 1].t);
  const angles = [...new Set(active.map((q) => planeAngle(q.k)))].sort((p, q) => p - q);
  return {
    planes,
    edge,
    kind,
    coped: !!coped,
    angle: angles[0],
    angles,
    long: Math.max(...edge.map((e) => e.ext)),
    mean: r ? area / (2 * r) : first.ext,
    side: Math.abs(first.ext - last.ext) < 0.01 ? 0 : last.ext > first.ext ? 1 : -1,
  };
}

/** Mapa: id belki → { a, b, axis, cut, net }. Liczona dla wszystkich belek z profilem. */
export function memberEnds(entities) {
  const members = entities
    .filter((e) => e.type === 'line' && e.profile && byId(e.profile))
    .map(member)
    .filter(Boolean);
  const out = new Map();
  for (const m of members) {
    const ends = {};
    for (const e of ['a', 'b']) {
      const s = solveEnd(m, e, members);
      ends[e] = describe(s.planes, m.r, s.kind, s.coped);
    }
    let cut = m.len + ends.a.long + ends.b.long;
    let net = m.len + ends.a.mean + ends.b.mean;
    if (!(net > 1) || !Number.isFinite(cut)) {
      // sąsiedni element jest szerszy niż cała belka – zostaje długość osi
      ends.a = ends.b = describe([{ base: 0, k: 0 }], m.r, 'prosto');
      cut = net = m.len;
    }
    out.set(m.line.id, { ...ends, axis: m.len, cut, net, r: m.r, dir: m.dir, normal: m.normal });
  }
  return out;
}

let cacheKey = '';
let cache = new Map();
/** To samo co memberEnds, ale z pamięcią – rysowanie pyta o to przy każdym ruchu myszy. */
export function memberEndsCached(entities) {
  let key = '';
  for (const e of entities) if (e.type === 'line' && e.profile) key += `${e.id},${e.a.x},${e.a.y},${e.b.x},${e.b.y},${e.profile},${e.secRot || 0},${e.jointA || ''},${e.jointB || ''};`;
  if (key !== cacheKey) {
    cache = memberEnds(entities);
    cacheKey = key;
  }
  return cache;
}

/** Obrys belki w rysunku z uwzględnieniem cięć. */
export function memberOutline(line, info) {
  if (!info) {
    const m = member(line);
    if (!m) return [line.a, line.b];
    const flat = [{ t: -m.r, ext: 0 }, { t: m.r, ext: 0 }];
    info = { a: { edge: flat }, b: { edge: flat }, dir: m.dir, normal: m.normal };
  }
  const at = (p, sign) => (e) => ({
    x: p.x + info.normal.x * e.t + info.dir.x * sign * e.ext,
    y: p.y + info.normal.y * e.t + info.dir.y * sign * e.ext,
  });
  return [...info.a.edge.map(at(line.a, -1)), ...info.b.edge.map(at(line.b, 1)).reverse()];
}

/** Miejsca, w których belki się przenikają (żadna nie jest tam docięta). */
export function crossings(entities) {
  const members = entities.filter((e) => e.type === 'line' && e.profile && byId(e.profile)).map(member).filter(Boolean);
  const out = [];
  for (let i = 0; i < members.length; i++)
    for (let j = i + 1; j < members.length; j++) {
      const p = members[i];
      const q = members[j];
      const det = cross(p.dir, q.dir);
      if (Math.abs(det) < 0.05) continue;
      const rel = { x: q.line.a.x - p.line.a.x, y: q.line.a.y - p.line.a.y };
      const s = cross(rel, q.dir) / det;
      const t = cross(rel, p.dir) / det;
      if (s > TOUCH && s < p.len - TOUCH && t > TOUCH && t < q.len - TOUCH)
        out.push({ p: { x: p.line.a.x + p.dir.x * s, y: p.line.a.y + p.dir.y * s }, ids: [p.line.id, q.line.id] });
    }
  return out;
}
