import { CURVE_KINDS } from './curves.js';
import { ORNAMENTS } from './ornaments.js';
import { WELD_KINDS } from './geom.js';

var APP_NAME = 'CCTVG Spawacz CAD',
  FORMAT_BASE = 3,
  FORMAT_MAX = 4,
  NEW_TYPES = ['infill', 'angdim'],
  TYPE_NAMES = {
    line: 'linia/belka',
    curve: 'profil gięty',
    ornament: 'ornament',
    rect: 'prostokąt/blacha',
    circle: 'okrąg/otwór',
    dim: 'wymiar',
    text: 'tekst',
    weld: 'spoina',
    infill: 'wypełnienie ramy',
    angdim: 'wymiar kąta',
  },
  isNum = (n) => typeof n == 'number' && Number.isFinite(n),
  isPoint = (n) => n && typeof n == 'object' && isNum(n.x) && isNum(n.y);
const blankDoc = () => ({ app: APP_NAME, version: FORMAT_BASE, name: 'Nowy projekt', client: '', author: '', entities: [], underlay: null, created: new Date().toISOString() });
function checkEntity(n) {
  if (!n || typeof n != 'object' || Array.isArray(n)) return 'element nie jest obiektem';
  if (typeof n.type != 'string') return 'brak typu elementu';
  if (!(n.type in TYPE_NAMES)) return `nieznany typ elementu „${String(n.type).slice(0, 30)}” (plik z nowszej wersji programu?)`;
  let t = (...r) => {
      for (let o of r) if (!isPoint(n[o])) return `${TYPE_NAMES[n.type]}: brak lub błędny punkt „${o}” (wymagane liczby x i y)`;
      return null;
    },
    e = (r, { min: o = -1 / 0, opt: a = false, def: l } = {}) =>
      n[r] === void 0 || n[r] === null
        ? a
          ? (l !== void 0 && (n[r] = l), null)
          : `${TYPE_NAMES[n.type]}: brak wartości „${r}”`
        : isNum(n[r])
          ? n[r] < o
            ? `${TYPE_NAMES[n.type]}: „${r}” poza zakresem (${n[r]})`
            : null
          : `${TYPE_NAMES[n.type]}: „${r}” nie jest liczbą`,
    i = (r, o = true) =>
      n[r] === void 0 || n[r] === null
        ? o
          ? null
          : `${TYPE_NAMES[n.type]}: brak tekstu „${r}”`
        : typeof n[r] == 'string'
          ? null
          : `${TYPE_NAMES[n.type]}: „${r}” musi być tekstem`,
    s = null;
  switch (n.type) {
    case 'line':
      s = t('a', 'b') || i('profile');
      if (!s && n.secRot !== void 0 && ![0, 90].includes(n.secRot)) s = 'linia/belka: obrót przekroju musi wynosić 0 lub 90°';
      break;
    case 'curve':
      s =
        t('a', 'b') ||
        (n.shape in CURVE_KINDS ? null : `profil gięty: nieznany kształt „${n.shape}”`) ||
        e('rise') ||
        e('cycles', {
          opt: true,
          def: 1,
        }) ||
        i('profile');
      break;
    case 'ornament':
      s =
        t('a', 'b') ||
        (n.shape in ORNAMENTS ? null : `ornament: nieznany wzór „${n.shape}”`) ||
        e('height', {
          min: 1e-6,
        }) ||
        i('profile');
      break;
    case 'rect':
      s =
        t('a', 'b') ||
        e('plate', {
          opt: true,
          def: 0,
          min: 0,
        });
      break;
    case 'circle':
      s =
        t('c') ||
        e('r', {
          min: 1e-6,
        });
      s || (n.hole = !!n.hole);
      break;
    case 'dim':
      s =
        t('a', 'b') ||
        e('off', {
          opt: true,
          def: 0,
        }) ||
        i('label');
      break;
    case 'text':
      s =
        t('p') ||
        i('text', false) ||
        e('h', {
          opt: true,
          def: 40,
          min: 1e-6,
        }) ||
        e('rot', {
          opt: true,
          def: 0,
        });
      break;
    case 'weld':
      s =
        t('p', 'q') ||
        (n.kind in WELD_KINDS ? null : `spoina: nieznany rodzaj „${n.kind}”`) ||
        e('a', {
          opt: true,
          min: 0,
        }) ||
        e('len', {
          opt: true,
          min: 0,
        });
      break;
    case 'infill': {
      if (!['tralki', 'blacha'].includes(n.kind)) {
        s = 'wypełnienie ramy: nieznany rodzaj';
        break;
      }
      let r = n.members;
      if (!r || typeof r != 'object') {
        s = 'wypełnienie ramy: brak opisu krawędzi ramy';
        break;
      }
      for (let o of ['left', 'right', 'bottom', 'top'])
        if (r[o] != null && typeof r[o] != 'string') {
          s = `wypełnienie ramy: błędne odwołanie „${o}”`;
          break;
        }
      break;
    }
    case 'angdim':
      s = t('v', 'p1', 'p2');
      break;
  }
  return s;
}
function validateDoc(n, { blankDoc: t } = {}) {
  if (!n || typeof n != 'object' || Array.isArray(n))
    return {
      ok: false,
      error: 'Plik nie zawiera projektu (brak obiektu JSON).',
    };
  let e;
  try {
    e = JSON.parse(JSON.stringify(n));
  } catch {
    return {
      ok: false,
      error: 'Nie można skopiować danych projektu.',
    };
  }
  if (!Array.isArray(e.entities))
    return {
      ok: false,
      error: 'Brak listy elementów rysunku („entities”).',
    };
  if (e.version !== void 0 && (!isNum(e.version) || e.version > FORMAT_MAX))
    return {
      ok: false,
      error: `Plik zapisano w nowszym formacie (${e.version}). Ta wersja czyta formaty do ${FORMAT_MAX}.`,
    };
  let i = new Set(),
    s = [];
  for (let a = 0; a < e.entities.length; a++) {
    let l = e.entities[a],
      c = checkEntity(l);
    if (c)
      return {
        ok: false,
        index: a + 1,
        error: `Element nr ${a + 1}: ${c}.`,
      };
    if (typeof l.id != 'string' || !l.id)
      return {
        ok: false,
        index: a + 1,
        error: `Element nr ${a + 1} (${TYPE_NAMES[l.type]}): brak identyfikatora.`,
      };
    if (i.has(l.id))
      return {
        ok: false,
        index: a + 1,
        error: `Element nr ${a + 1} (${TYPE_NAMES[l.type]}): powtórzony identyfikator „${l.id}”.`,
      };
    i.add(l.id);
  }
  for (let a of e.entities)
    if (a.type === 'infill')
      for (let l of ['left', 'right', 'bottom', 'top'])
        if (a.members[l] && !i.has(a.members[l]))
          s.push(`Wypełnienie ${a.id}: brak elementu ramy „${l}” – wypełnienie zostanie oznaczone jako niekompletne.`);
  if (e.underlay != null) {
    let a = e.underlay;
    if (typeof a != 'object' || typeof a.src != 'string' || ![a.x, a.y, a.w, a.h].every(isNum))
      return {
        ok: false,
        error: 'Podkład zdjęcia ma błędny format (src, x, y, w, h).',
      };
  }
  let r = t
    ? t()
    : {
        app: APP_NAME,
        version: FORMAT_BASE,
        name: 'Nowy projekt',
        client: '',
        author: '',
        entities: [],
        underlay: null,
        created: new Date().toISOString(),
      };
  for (let a of ['name', 'client', 'author']) if (e[a] != null && typeof e[a] != 'string') e[a] = String(e[a]);
  let o = Object.assign(r, e);
  o.name || (o.name = 'Projekt bez nazwy');
  o.underlay === void 0 && (o.underlay = null);
  return {
    ok: true,
    doc: o,
    warnings: s,
  };
}
function formatOf(n) {
  return n.entities.some((t) => NEW_TYPES.includes(t.type)) ? FORMAT_MAX : FORMAT_BASE;
}
function serializeDoc(n) {
  return JSON.stringify(
    {
      ...n,
      app: APP_NAME,
      version: formatOf(n),
    },
    null,
    1,
  );
}
function readAutosave(n, t) {
  if (n == null || n === '')
    return {
      state: 'none',
    };
  let e;
  try {
    e = JSON.parse(n);
  } catch {
    return {
      state: 'corrupt',
      error: 'Kopia auto-zapisu nie jest poprawnym JSON (np. przerwany zapis).',
      raw: n,
    };
  }
  if (e === null)
    return {
      state: 'none',
    };
  let i = validateDoc(e, t);
  return i.ok
    ? {
        state: 'valid',
        doc: i.doc,
        warnings: i.warnings,
        empty: i.doc.entities.length === 0,
      }
    : {
        state: 'corrupt',
        error: i.error,
        raw: n,
      };
}
function createRevision() {
  let n = {
    rev: 0,
    saved: 0,
    how: null,
    at: null,
  };
  return {
    edit() {
      n.rev++;
    },
    get rev() {
      return n.rev;
    },
    get dirty() {
      return n.rev !== n.saved;
    },
    begin() {
      return n.rev;
    },
    commit(t, e) {
      n.saved = t;
      n.how = e;
      n.at = new Date();
    },
    reset(t = true) {
      n.rev++;
      n.saved = t ? n.rev : n.saved;
      n.how = null;
      n.at = null;
    },
    get info() {
      return {
        ...n,
      };
    },
  };
}
export { blankDoc, createRevision, serializeDoc, validateDoc, readAutosave };
