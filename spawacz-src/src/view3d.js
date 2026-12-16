import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { byId } from './profiles.js';

// Przekrój profilu jako THREE.Shape (oś belki = Z lokalne, środek przekroju w (0,0))
function section(p) {
  const s = new THREE.Shape();
  const rect = (sh, w, h) => { sh.moveTo(-w / 2, -h / 2); sh.lineTo(w / 2, -h / 2); sh.lineTo(w / 2, h / 2); sh.lineTo(-w / 2, h / 2); sh.closePath(); };
  switch (p.kind) {
    case 'rura': { s.absarc(0, 0, p.d / 2, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, p.d / 2 - p.t, 0, Math.PI * 2, true); s.holes.push(h); break; }
    case 'pret': s.absarc(0, 0, p.d / 2, 0, Math.PI * 2, false); break;
    case 'zamkniety': { rect(s, p.b, p.h); const h = new THREE.Path(); h.moveTo(-p.b / 2 + p.t, -p.h / 2 + p.t); h.lineTo(-p.b / 2 + p.t, p.h / 2 - p.t); h.lineTo(p.b / 2 - p.t, p.h / 2 - p.t); h.lineTo(p.b / 2 - p.t, -p.h / 2 + p.t); h.closePath(); s.holes.push(h); break; }
    case 'plaskownik': rect(s, p.t, p.b); break;
    case 'katownik': { const a = p.b, c = p.h, t = p.t; s.moveTo(-a / 2, -c / 2); s.lineTo(a / 2, -c / 2); s.lineTo(a / 2, -c / 2 + t); s.lineTo(-a / 2 + t, -c / 2 + t); s.lineTo(-a / 2 + t, c / 2); s.lineTo(-a / 2, c / 2); s.closePath(); break; }
    case 'pretkw': rect(s, p.b, p.h); break;
    case 'teownik': { const { b, h, t } = p; s.moveTo(-b / 2, h / 2); s.lineTo(b / 2, h / 2); s.lineTo(b / 2, h / 2 - t); s.lineTo(t / 2, h / 2 - t); s.lineTo(t / 2, -h / 2); s.lineTo(-t / 2, -h / 2); s.lineTo(-t / 2, h / 2 - t); s.lineTo(-b / 2, h / 2 - t); s.closePath(); break; }
    case 'zetownik': { const { b, h, t } = p; s.moveTo(-t / 2, -h / 2); s.lineTo(b - t / 2, -h / 2); s.lineTo(b - t / 2, -h / 2 + t); s.lineTo(t / 2, -h / 2 + t); s.lineTo(t / 2, h / 2); s.lineTo(-b + t / 2, h / 2); s.lineTo(-b + t / 2, h / 2 - t); s.lineTo(-t / 2, h / 2 - t); s.closePath(); break; }
    case 'ipe': case 'ceownik': { const { h, b, tw, tf } = p; const c = p.kind === 'ceownik';
      const x0 = c ? -b / 2 : -b / 2, wl = c ? -b / 2 : -tw / 2, wr = c ? -b / 2 + tw : tw / 2;
      s.moveTo(x0, -h / 2); s.lineTo(b / 2, -h / 2); s.lineTo(b / 2, -h / 2 + tf); s.lineTo(wr, -h / 2 + tf); s.lineTo(wr, h / 2 - tf); s.lineTo(b / 2, h / 2 - tf); s.lineTo(b / 2, h / 2); s.lineTo(x0, h / 2);
      if (!c) { s.lineTo(x0, h / 2 - tf); s.lineTo(wl, h / 2 - tf); s.lineTo(wl, -h / 2 + tf); s.lineTo(x0, -h / 2 + tf); }
      s.closePath(); break; }
    default: rect(s, 20, 20);
  }
  return s;
}

export function createView3D(host, getDoc, getTheme) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 200000);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.12;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
  scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1, -2, 3); scene.add(sun);
  const group = new THREE.Group(); scene.add(group);
  let grid = new THREE.GridHelper(10000, 100); grid.rotation.x = Math.PI / 2; scene.add(grid);
  let selectedIds = new Set(), fitted = false, autoRotate = false;

  function materials() {
    const dark = getTheme() === 'dark';
    return {
      body: new THREE.MeshStandardMaterial({ color: dark ? 0x9aa3ad : 0xd9dde2, metalness: 0.55, roughness: 0.42 }),
      sel: new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.3, roughness: 0.5 }),
      plate: new THREE.MeshStandardMaterial({ color: dark ? 0x7d8690 : 0xc4c9cf, metalness: 0.5, roughness: 0.5 }),
      weld: new THREE.MeshStandardMaterial({ color: dark ? 0xfbbf24 : 0x374151, metalness: 0.4, roughness: 0.6 }),
      edge: new THREE.LineBasicMaterial({ color: dark ? 0xe5e7eb : 0x111111 })
    };
  }
  function addEdges(mesh, m) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), m.edge); mesh.add(e); }

  function rebuild() {
    const doc = getDoc(), m = materials();
    group.children.slice().forEach(c => { group.remove(c); c.traverse(o => { o.geometry?.dispose?.(); }); });
    const dark = getTheme() === 'dark';
    scene.background = new THREE.Color(dark ? 0x0b0b0c : 0xffffff);
        for (const e of doc.entities) {
      if (e.type === 'line' && e.profile) {
        const p = byId(e.profile); if (!p) continue;
        const a = new THREE.Vector3(e.a.x, 0, e.a.y), b = new THREE.Vector3(e.b.x, 0, e.b.y);
        const len = a.distanceTo(b); if (len < 0.5) continue;
        const geo = new THREE.ExtrudeGeometry(section(p), { depth: len, bevelEnabled: false, curveSegments: 24 });
        const mesh = new THREE.Mesh(geo, selectedIds.has(e.id) ? m.sel : m.body);
        const dir = b.clone().sub(a).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        // obróć przekrój tak, żeby wysokość profilu leżała w płaszczyźnie rysunku
        const side = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
        const want = new THREE.Vector3(-dir.z, 0, dir.x);
        const ang = Math.atan2(side.clone().cross(want).dot(dir), side.dot(want));
        q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang));
        mesh.quaternion.copy(q); mesh.position.copy(a);
        mesh.userData.id = e.id; addEdges(mesh, m); group.add(mesh);
      } else if (e.type === 'rect' && e.plate) {
        const w = Math.abs(e.b.x - e.a.x), h = Math.abs(e.b.y - e.a.y); if (w < 0.5 || h < 0.5) continue;
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(w, 0); sh.lineTo(w, h); sh.lineTo(0, h); sh.closePath();
        for (const c of doc.entities) if (c.type === 'circle' && c.hole && c.c.x > Math.min(e.a.x, e.b.x) && c.c.x < Math.max(e.a.x, e.b.x) && c.c.y > Math.min(e.a.y, e.b.y) && c.c.y < Math.max(e.a.y, e.b.y)) {
          const hp = new THREE.Path(); hp.absarc(c.c.x - Math.min(e.a.x, e.b.x), c.c.y - Math.min(e.a.y, e.b.y), c.r, 0, Math.PI * 2, true); sh.holes.push(hp); }
        const geo = new THREE.ExtrudeGeometry(sh, { depth: e.plate, bevelEnabled: false, curveSegments: 32 });
        const mesh = new THREE.Mesh(geo, selectedIds.has(e.id) ? m.sel : m.plate);
        mesh.rotation.x = Math.PI / 2; mesh.position.set(Math.min(e.a.x, e.b.x), -e.plate / 2, Math.min(e.a.y, e.b.y));
        mesh.userData.id = e.id; addEdges(mesh, m); group.add(mesh);
      } else if (e.type === 'weld') {
        const r = Math.max(4, (e.a || 4) * 1.3);
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(r * 2.2, r * 0.55, 10, 28), m.weld);
        mesh.rotation.x = Math.PI / 2; mesh.position.set(e.p.x, 0, e.p.y); mesh.userData.id = e.id; group.add(mesh);
      }
    }
    { const bx = new THREE.Box3().setFromObject(group); if (!bx.isEmpty()) { const sz = bx.getSize(new THREE.Vector3()); const span = Math.max(1000, Math.ceil(Math.max(sz.x, sz.y) * 1.6 / 1000) * 1000); if (grid.userData.span !== span) { scene.remove(grid); grid.geometry.dispose(); grid = new THREE.GridHelper(span, span / 100); grid.rotation.x = Math.PI / 2; grid.userData.span = span; scene.add(grid); } const c = bx.getCenter(new THREE.Vector3()); grid.position.set(c.x, c.y, bx.min.z - 1); grid.material.color = new THREE.Color(dark ? 0x2a2a2a : 0xe5e5e5); grid.material.transparent = true; grid.material.opacity = 0.7; } }
    if (!fitted && group.children.length) { fit(); fitted = true; }
  }
  function bounds() { const box = new THREE.Box3().setFromObject(group); if (box.isEmpty()) box.set(new THREE.Vector3(-500, -500, -50), new THREE.Vector3(500, 500, 50)); return box; }
  function view(name) {
    const box = bounds(), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length() || 1000;
    const d = size / (2 * Math.tan(camera.fov * Math.PI / 360)) * (camera.aspect < 1 ? 1.25 / camera.aspect : 1.05);
    const dirs = { przod: [0, -1, 0.0001], tyl: [0, 1, 0.0001], gora: [0.0001, -0.0001, 1], bok: [1, 0, 0.0001], lewy: [-1, 0, 0.0001], izo: [0.75, -1.3, 0.7], izo2: [-0.9, -1.2, 0.85] };
    const v = new THREE.Vector3(...(dirs[name] || dirs.izo)).normalize().multiplyScalar(d);
    camera.position.copy(c.clone().add(v)); controls.target.copy(c); camera.near = d / 500; camera.far = d * 50; camera.updateProjectionMatrix(); controls.update();
  }
  const fit = () => view('izo');
  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host); resize();
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let downAt = null;
  renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return;
    const r = renderer.domElement.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(group.children, false)[0];
    host.dispatchEvent(new CustomEvent('pick3d', { detail: { id: hit?.object?.userData?.id || null, add: e.shiftKey } }));
  });
  (function loop() { requestAnimationFrame(loop); if (autoRotate) { const t = controls.target; const v = camera.position.clone().sub(t); v.applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.006); camera.position.copy(t.clone().add(v)); } controls.update(); renderer.render(scene, camera); })();
  return {
    rebuild, view, fit, resize,
    select(ids) { selectedIds = new Set(ids); rebuild(); },
    setAutoRotate(v) { autoRotate = v; },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    refit() { fitted = false; }
  };
}
