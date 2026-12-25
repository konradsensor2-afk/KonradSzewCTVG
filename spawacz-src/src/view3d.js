import {
  Shape,
  Path,
  Vector3,
  ExtrudeGeometry,
  Mesh,
  Quaternion,
  Curve,
  WebGLRenderer,
  PMREMGenerator,
  ACESFilmicToneMapping,
  Scene,
  PerspectiveCamera,
  MOUSE,
  HemisphereLight,
  DirectionalLight,
  Group,
  GridHelper,
  MeshStandardMaterial,
  LineBasicMaterial,
  LineSegments,
  EdgesGeometry,
  Color,
  TorusGeometry,
  Box3,
  Raycaster,
  Vector2,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { curvePoint, curveCycles } from './curves.js';
import { isClosedPath, ornamentPaths } from './ornaments.js';
import { extensionAt, memberEndsCached } from './cuts.js';
import { byId } from './profiles.js';
import { balusterGeometry, sheetGeometry } from './frames.js';

function profileShape(n) {
  let t = new Shape(),
    e = (i, s, r) => {
      i.moveTo(-s / 2, -r / 2);
      i.lineTo(s / 2, -r / 2);
      i.lineTo(s / 2, r / 2);
      i.lineTo(-s / 2, r / 2);
      i.closePath();
    };
  switch (n.kind) {
    case 'rura': {
      t.absarc(0, 0, n.d / 2, 0, Math.PI * 2, false);
      let i = new Path();
      i.absarc(0, 0, n.d / 2 - n.t, 0, Math.PI * 2, true);
      t.holes.push(i);
      break;
    }
    case 'pret':
      t.absarc(0, 0, n.d / 2, 0, Math.PI * 2, false);
      break;
    case 'zamkniety': {
      e(t, n.b, n.h);
      let i = new Path();
      i.moveTo(-n.b / 2 + n.t, -n.h / 2 + n.t);
      i.lineTo(-n.b / 2 + n.t, n.h / 2 - n.t);
      i.lineTo(n.b / 2 - n.t, n.h / 2 - n.t);
      i.lineTo(n.b / 2 - n.t, -n.h / 2 + n.t);
      i.closePath();
      t.holes.push(i);
      break;
    }
    case 'plaskownik':
      e(t, n.t, n.b);
      break;
    case 'katownik': {
      let i = n.b,
        s = n.h,
        r = n.t;
      t.moveTo(-i / 2, -s / 2);
      t.lineTo(i / 2, -s / 2);
      t.lineTo(i / 2, -s / 2 + r);
      t.lineTo(-i / 2 + r, -s / 2 + r);
      t.lineTo(-i / 2 + r, s / 2);
      t.lineTo(-i / 2, s / 2);
      t.closePath();
      break;
    }
    case 'pretsz':
      for (let i = 0; i < 6; i++) {
        const w = (i * Math.PI) / 3, R = n.b / Math.sqrt(3);
        i ? t.lineTo(R * Math.sin(w), R * Math.cos(w)) : t.moveTo(0, R);
      }
      t.closePath();
      break;
    case 'pretkw':
      e(t, n.b, n.h);
      break;
    case 'teownik': {
      let { b: i, h: s, t: r } = n,
        w = n.tw || r;
      t.moveTo(-i / 2, s / 2);
      t.lineTo(i / 2, s / 2);
      t.lineTo(i / 2, s / 2 - r);
      t.lineTo(w / 2, s / 2 - r);
      t.lineTo(w / 2, -s / 2);
      t.lineTo(-w / 2, -s / 2);
      t.lineTo(-w / 2, s / 2 - r);
      t.lineTo(-i / 2, s / 2 - r);
      t.closePath();
      break;
    }
    case 'zetownik': {
      let { b: i, h: s, t: r } = n;
      t.moveTo(-r / 2, -s / 2);
      t.lineTo(i - r / 2, -s / 2);
      t.lineTo(i - r / 2, -s / 2 + r);
      t.lineTo(r / 2, -s / 2 + r);
      t.lineTo(r / 2, s / 2);
      t.lineTo(-i + r / 2, s / 2);
      t.lineTo(-i + r / 2, s / 2 - r);
      t.lineTo(-r / 2, s / 2 - r);
      t.closePath();
      break;
    }
    case 'ipe':
    case 'ceownik': {
      let { h: i, b: s, tw: r, tf: o } = n,
        a = n.kind === 'ceownik',
        l = -s / 2,
        c = a ? -s / 2 : -r / 2,
        h = a ? -s / 2 + r : r / 2;
      t.moveTo(l, -i / 2);
      t.lineTo(s / 2, -i / 2);
      if (n.lip) {
        t.lineTo(s / 2, -i / 2 + n.lip);
        t.lineTo(s / 2 - o, -i / 2 + n.lip);
        t.lineTo(s / 2 - o, -i / 2 + o);
      } else t.lineTo(s / 2, -i / 2 + o);
      t.lineTo(h, -i / 2 + o);
      t.lineTo(h, i / 2 - o);
      if (n.lip) {
        t.lineTo(s / 2 - o, i / 2 - o);
        t.lineTo(s / 2 - o, i / 2 - n.lip);
        t.lineTo(s / 2, i / 2 - n.lip);
      } else t.lineTo(s / 2, i / 2 - o);
      t.lineTo(s / 2, i / 2);
      t.lineTo(l, i / 2);
      a || (t.lineTo(l, i / 2 - o), t.lineTo(c, i / 2 - o), t.lineTo(c, -i / 2 + o), t.lineTo(l, -i / 2 + o));
      t.closePath();
      break;
    }
    default:
      e(t, 20, 20);
  }
  return t;
}
function beamMesh(n, t, e, i, s, ends) {
  let r = new Vector3(n.x, 0, n.y),
    o = new Vector3(t.x, 0, t.y),
    a = r.distanceTo(o);
  if (a < 0.5) return null;
  let l = new ExtrudeGeometry(profileShape(e), {
      depth: a,
      bevelEnabled: false,
      curveSegments: 24,
    }),
    c = new Mesh(l, s),
    h = o.clone().sub(r).normalize(),
    u = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), h),
    d = new Vector3(0, 1, 0).applyQuaternion(u),
    f = new Vector3(-h.z, 0, h.x),
    m = Math.atan2(d.clone().cross(f).dot(h), d.dot(f));
  u.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), m));
  let x = (e.kind === 'plaskownik' ? Math.PI / 2 : 0) + (i === 90 ? Math.PI / 2 : 0);
  x && u.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), x));
  c.quaternion.copy(u);
  c.position.copy(r);
  if (ends) cutBeamEnds(l, u, new Vector3(-h.z, 0, h.x), a, ends);
  return c;
}
/** Przesuwa wierzchołki obu końców bryły na płaszczyzny cięcia – ucios widać także w 3D. */
function cutBeamEnds(geometry, quaternion, normal, length, ends) {
  const pos = geometry.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = v.set(pos.getX(i), pos.getY(i), 0).applyQuaternion(quaternion).dot(normal);
    pos.setZ(i, z < length / 2 ? -extensionAt(ends.a.planes, t) : length + extensionAt(ends.b.planes, t));
  }
  pos.needsUpdate = true;
}
function curveGeometry(n, t) {
  class e extends Curve {
    getPoint(s, r = new Vector3()) {
      let o = curvePoint(n, s);
      return r.set(o.x, 0, o.y);
    }
    getPointAt(s, r) {
      return this.getPoint(s, r);
    }
    getTangent(s, r = new Vector3()) {
      let o = this.getPoint(Math.max(0, s - 1e-5)),
        a = this.getPoint(Math.min(1, s + 1e-5));
      return r.copy(a).sub(o).normalize();
    }
    getTangentAt(s, r) {
      return this.getTangent(s, r);
    }
    computeFrenetFrames(s) {
      let r = [],
        o = [],
        a = [];
      for (let l = 0; l <= s; l++) {
        let c = this.getTangent(l / s),
          h = new Vector3(0, 1, 0);
        r.push(c);
        o.push(h);
        a.push(c.clone().cross(h).normalize());
      }
      return {
        tangents: r,
        normals: o,
        binormals: a,
      };
    }
  }
  return new ExtrudeGeometry(profileShape(t), {
    extrudePath: new e(),
    steps: Math.max(96, curveCycles(n) * 48),
    bevelEnabled: false,
    curveSegments: 18,
  });
}
function pathGeometry(n, t) {
  let e = isClosedPath(n),
    i = n.length - 1;
  class s extends Curve {
    getPoint(o, a = new Vector3()) {
      let l = Math.max(0, Math.min(i, o * i)),
        c = Math.min(i - 1, Math.floor(l)),
        h = l - c,
        u = n[c],
        d = n[c + 1];
      return a.set(u.x + (d.x - u.x) * h, 0, u.y + (d.y - u.y) * h);
    }
    getPointAt(o, a) {
      return this.getPoint(o, a);
    }
    computeFrenetFrames(o) {
      let a = [],
        l = [],
        c = [];
      for (let h = 0; h <= o; h++) {
        let u = n[h === 0 && e ? i - 1 : Math.max(0, h - 1)],
          d = n[h === i && e ? 1 : Math.min(i, h + 1)],
          f = new Vector3(d.x - u.x, 0, d.y - u.y).normalize(),
          m = new Vector3(0, 1, 0);
        a.push(f);
        l.push(m);
        c.push(f.clone().cross(m).normalize());
      }
      return {
        tangents: a,
        normals: l,
        binormals: c,
      };
    }
  }
  return new ExtrudeGeometry(profileShape(t), {
    extrudePath: new s(),
    steps: i,
    bevelEnabled: false,
    curveSegments: 12,
  });
}
function createView3D(n, t, e) {
  let i = new WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  i.setPixelRatio(Math.min(devicePixelRatio, 2));
  n.appendChild(i.domElement);
  i.toneMapping = ACESFilmicToneMapping;
  let s = new Scene(),
    r = new PerspectiveCamera(40, 1, 1, 2e5);
  r.up.set(0, 0, 1);
  let o = new OrbitControls(r, i.domElement);
  o.enableDamping = true;
  o.dampingFactor = 0.12;
  o.mouseButtons = {
    LEFT: MOUSE.ROTATE,
    MIDDLE: MOUSE.PAN,
    RIGHT: MOUSE.PAN,
  };
  // odbicia pomieszczenia dają stali połysk bez wczytywania obrazów
  const pmrem = new PMREMGenerator(i);
  s.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  s.environmentIntensity = 0.75;
  pmrem.dispose();
  s.add(new HemisphereLight(16777215, 9079434, 0.8));
  let a = new DirectionalLight(16777215, 1.8);
  a.position.set(1, -2, 3);
  s.add(a);
  let l = new Group();
  s.add(l);
  let c = new GridHelper(1e4, 100, 0xb3bcc6, 0xd3d9e0);
  c.rotation.x = Math.PI / 2;
  s.add(c);
  let h = new Set(),
    u = false,
    d = false,
    needsFrame = true;
  function f() {
    let C = e() === 'dark';
    const steel = (color, metalness = 0.6, roughness = 0.42) => new MeshStandardMaterial({ color, metalness, roughness });
    return {
      body: steel(C ? 0xaab4c0 : 0xb4bdc7),
      sel: steel(0xff7a24, 0.15, 0.55),
      plate: steel(C ? 0x7f93ab : 0x9db3cc, 0.5, 0.45),
      weld: steel(C ? 0xffc24a : 0xa8561c, 0.4, 0.6),
      edge: new LineBasicMaterial({ color: C ? 0x0b0d10 : 0x39424d, transparent: true, opacity: C ? 0.7 : 0.55 }),
    };
  }
  function m(C, L) {
    let S = new LineSegments(new EdgesGeometry(C.geometry, 25), L.edge);
    C.add(S);
  }
  function x() {
    needsFrame = true;
    let C = t(),
      L = f();
    l.children.slice().forEach((_) => {
      l.remove(_);
      _.traverse((R) => {
        R.geometry?.dispose?.();
      });
    });
    const cuts = memberEndsCached(C.entities);
    let S = e() === 'dark';
    s.background = new Color(S ? 0x15181d : 0xf3f5f7);
    for (let _ of C.entities)
      if (_.type === 'line' && _.profile) {
        let R = byId(_.profile);
        if (!R) continue;
        let V = beamMesh(_.a, _.b, R, _.secRot, h.has(_.id) ? L.sel : L.body, cuts.get(_.id));
        if (!V) continue;
        V.userData.id = _.id;
        m(V, L);
        l.add(V);
      } else if (_.type === 'infill' && _.kind === 'tralki') {
        let R = balusterGeometry(C.entities, _);
        if (!R.ok) continue;
        for (let V of R.bars) {
          let N = beamMesh(V.a, V.b, R.profile, _.secRot, h.has(_.id) ? L.sel : L.body);
          if (N) {
            N.userData.id = _.id;
            m(N, L);
            l.add(N);
          }
        }
      } else if (_.type === 'infill' && _.kind === 'blacha') {
        let R = sheetGeometry(C.entities, _);
        if (!R.ok) continue;
        let V = new Shape();
        R.outline.forEach((F, U) => (U ? V.lineTo(F.x, F.y) : V.moveTo(F.x, F.y)));
        V.closePath();
        for (let F of R.holes) {
          let U = new Path();
          U.absarc(F.c.x, F.c.y, F.r, 0, Math.PI * 2, true);
          V.holes.push(U);
        }
        let N = new ExtrudeGeometry(V, {
            depth: R.t,
            bevelEnabled: false,
            curveSegments: 32,
          }),
          I = new Mesh(N, h.has(_.id) ? L.sel : L.plate);
        I.rotation.x = Math.PI / 2;
        I.position.set(0, R.z1, 0);
        I.userData.id = _.id;
        m(I, L);
        l.add(I);
      } else if (_.type === 'ornament' && _.profile) {
        let R = byId(_.profile);
        if (!R) continue;
        for (let V of ornamentPaths(_)) {
          if (V.length < 2) continue;
          let N = pathGeometry(V, R),
            I = new Mesh(N, h.has(_.id) ? L.sel : L.body);
          I.userData.id = _.id;
          m(I, L);
          l.add(I);
        }
      } else if (_.type === 'curve' && _.profile) {
        let R = byId(_.profile);
        if (!R || Math.hypot(_.b.x - _.a.x, _.b.y - _.a.y) < 0.5) continue;
        let V = curveGeometry(_, R),
          N = new Mesh(V, h.has(_.id) ? L.sel : L.body);
        N.userData.id = _.id;
        m(N, L);
        l.add(N);
      } else if (_.type === 'rect' && _.plate) {
        let R = Math.abs(_.b.x - _.a.x),
          V = Math.abs(_.b.y - _.a.y);
        if (R < 0.5 || V < 0.5) continue;
        let N = new Shape();
        N.moveTo(0, 0);
        N.lineTo(R, 0);
        N.lineTo(R, V);
        N.lineTo(0, V);
        N.closePath();
        for (let U of C.entities)
          if (
            U.type === 'circle' &&
            U.hole &&
            U.c.x > Math.min(_.a.x, _.b.x) &&
            U.c.x < Math.max(_.a.x, _.b.x) &&
            U.c.y > Math.min(_.a.y, _.b.y) &&
            U.c.y < Math.max(_.a.y, _.b.y)
          ) {
            let q = new Path();
            q.absarc(U.c.x - Math.min(_.a.x, _.b.x), U.c.y - Math.min(_.a.y, _.b.y), U.r, 0, Math.PI * 2, true);
            N.holes.push(q);
          }
        let I = new ExtrudeGeometry(N, {
            depth: _.plate,
            bevelEnabled: false,
            curveSegments: 32,
          }),
          F = new Mesh(I, h.has(_.id) ? L.sel : L.plate);
        F.rotation.x = Math.PI / 2;
        F.position.set(Math.min(_.a.x, _.b.x), -_.plate / 2, Math.min(_.a.y, _.b.y));
        F.userData.id = _.id;
        m(F, L);
        l.add(F);
      } else if (_.type === 'weld') {
        let R = Math.max(4, (_.a || 4) * 1.3),
          V = new Mesh(new TorusGeometry(R * 2.2, R * 0.55, 10, 28), L.weld);
        V.rotation.x = Math.PI / 2;
        V.position.set(_.p.x, 0, _.p.y);
        V.userData.id = _.id;
        l.add(V);
      }
    {
      let _ = new Box3().setFromObject(l);
      if (!_.isEmpty()) {
        let R = _.getSize(new Vector3()),
          V = Math.max(1e3, Math.ceil((Math.max(R.x, R.y) * 1.6) / 1e3) * 1e3);
        if (c.userData.span !== V) {
          s.remove(c);
          c.geometry.dispose();
          c = new GridHelper(V, V / 100, 0xb3bcc6, 0xd3d9e0);
          c.rotation.x = Math.PI / 2;
          c.userData.span = V;
          s.add(c);
        }
        let N = _.getCenter(new Vector3());
        c.position.set(N.x, N.y, _.min.z - 1);
        c.material.color = new Color(S ? 0x5a6573 : 0xffffff);
        c.material.transparent = true;
        c.material.opacity = 0.7;
      }
    }
    if (!u && l.children.length) {
      A();
      u = true;
    }
  }
  function y() {
    let C = new Box3().setFromObject(l);
    C.isEmpty() && C.set(new Vector3(-500, -500, -50), new Vector3(500, 500, 50));
    return C;
  }
  function p(C) {
    let L = y(),
      S = L.getCenter(new Vector3()),
      R = ((L.getSize(new Vector3()).length() || 1e3) / (2 * Math.tan((r.fov * Math.PI) / 360))) * (r.aspect < 1 ? 1.25 / r.aspect : 1.05),
      V = {
        przod: [0, -1, 1e-4],
        tyl: [0, 1, 1e-4],
        gora: [1e-4, -1e-4, 1],
        bok: [1, 0, 1e-4],
        lewy: [-1, 0, 1e-4],
        izo: [0.75, -1.3, 0.7],
        izo2: [-0.9, -1.2, 0.85],
      },
      N = new Vector3(...(V[C] || V.izo)).normalize().multiplyScalar(R);
    r.position.copy(S.clone().add(N));
    o.target.copy(S);
    r.near = R / 500;
    r.far = R * 50;
    r.updateProjectionMatrix();
    o.update();
    needsFrame = true;
  }
  let A = () => p('izo');
  function E() {
    needsFrame = true;
    let C = n.clientWidth,
      L = n.clientHeight;
    !C ||
      !L ||
      (i.setSize(C, L, false),
      (i.domElement.style.width = C + 'px'),
      (i.domElement.style.height = L + 'px'),
      (r.aspect = C / L),
      r.updateProjectionMatrix());
  }
  new ResizeObserver(E).observe(n);
  E();
  let M = new Raycaster(),
    z = new Vector2(),
    P_15 = null;
  i.domElement.addEventListener('pointerdown', (C) => {
    P_15 = [C.clientX, C.clientY];
  });
  i.domElement.addEventListener('pointerup', (C) => {
    if (!P_15 || Math.hypot(C.clientX - P_15[0], C.clientY - P_15[1]) > 4) return;
    let L = i.domElement.getBoundingClientRect();
    z.set(((C.clientX - L.left) / L.width) * 2 - 1, (-(C.clientY - L.top) / L.height) * 2 + 1);
    M.setFromCamera(z, r);
    let S = M.intersectObjects(l.children, false)[0];
    n.dispatchEvent(
      new CustomEvent('pick3d', {
        detail: {
          id: S?.object?.userData?.id || null,
          add: C.shiftKey,
        },
      }),
    );
  });
  // Rysujemy klatkę tylko wtedy, gdy coś się zmieniło – laptop w warsztacie dłużej pracuje na baterii.
  o.addEventListener('change', () => (needsFrame = true));
  (function frame() {
    requestAnimationFrame(frame);
    if (!n.clientWidth || !n.clientHeight) return;
    if (d) {
      const from = r.position.clone().sub(o.target).applyAxisAngle(new Vector3(0, 0, 1), 6e-3);
      r.position.copy(o.target.clone().add(from));
      needsFrame = true;
    }
    o.update();
    if (!needsFrame) return;
    needsFrame = false;
    i.render(s, r);
  })();
  return {
    rebuild: x,
    view: p,
    fit: A,
    resize: E,
    select(C) {
      h = new Set(C);
      x();
    },
    setAutoRotate(C) {
      d = C;
    },
    snapshot() {
      i.render(s, r);
      return i.domElement.toDataURL('image/png');
    },
    refit() {
      u = false;
    },
  };
}
export { createView3D };
