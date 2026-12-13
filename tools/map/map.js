// Coverage map in "Where we work": Lebanon's border as a navy slab with a post at each area served.
// It holds still; the page highlights a post when its area is hovered in the list.
// Build: cd tools/map && npm ci && npm run build  ->  /assets/map.js
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CylinderGeometry, SphereGeometry, PlaneGeometry, MeshStandardMaterial, ShadowMaterial, HemisphereLight, DirectionalLight, Shape, ExtrudeGeometry, Vector3, Vector2, PCFSoftShadowMap, SRGBColorSpace, ACESFilmicToneMapping, PMREMGenerator
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import LEBANON from './lebanon.json';

export function createMap(host, opt = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = opt.shadows !== false; renderer.shadowMap.type = PCFSoftShadowMap;
  const cv = renderer.domElement; cv.className = 'gl'; cv.setAttribute('aria-hidden', 'true');
  host.prepend(cv);
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, 1, 200);
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
  scene.environmentIntensity = .45;
  scene.add(new HemisphereLight(0xeef3fa, 0x8a9bb6, 1.4));
  const sun = new DirectionalLight(0xfff4e6, 2.4);
  sun.position.set(-6, 14, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  sun.shadow.bias = -0.0008; sun.shadow.radius = 6;
  scene.add(sun);
  const root = new Group(); scene.add(root);
  const LON0 = 35.86, LAT0 = 33.87, K = 10, CL = Math.cos(LAT0 * Math.PI / 180);
  const px = lon => (lon - LON0) * CL * K, py = lat => (lat - LAT0) * K;
  const shape = new Shape(LEBANON.map(([lo, la]) => new Vector2(px(lo), py(la))));
  const geo = new ExtrudeGeometry(shape, { depth: .55, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 1, curveSegments: 1 });
  // corporate palette: a navy slab with a slightly lighter top, read as a scale model rather than a toy
  const land = new Mesh(geo, [new MeshStandardMaterial({ color: 0x173059, roughness: .9 }), new MeshStandardMaterial({ color: 0x0c1d3a, roughness: .8 })]);
  land.rotation.x = -Math.PI / 2; land.castShadow = true; land.receiveShadow = true;
  const slab = new Group(); slab.add(land); root.add(slab);
  const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: .1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.07; floor.receiveShadow = true; root.add(floor);
  const TOP = .62;
  const post = new CylinderGeometry(.045, .045, 1, 8); post.translate(0, .5, 0);
  const head = new SphereGeometry(.2, 18, 12);
  const pins = {};
  for (const p of opt.points || []) {
    const g = new Group(); g.position.set(px(p.lon), TOP, -py(p.lat)); root.add(g);
    const mp = new MeshStandardMaterial({ color: 0xc9d1dd, roughness: .5, metalness: .2 }), mh = new MeshStandardMaterial({ color: 0xffffff, roughness: .4 });
    const st = new Mesh(post, mp); st.scale.y = .9; st.castShadow = true; g.add(st);
    const hd = new Mesh(head, mh); hd.position.y = 1.05; hd.castShadow = true; hd.userData.area = p.id; st.userData.area = p.id; g.add(hd);
    pins[p.id] = { g, mh, top: new Vector3(px(p.lon), TOP + 1.05, -py(p.lat)) };
  }
  // framing
  const T = new Vector3(), tmp = new Vector3(), DIR = new Vector3(.18, 1.25, 1).normalize();
  const KEY = LEBANON.filter((_, i) => i % 6 === 0).map(([lo, la]) => new Vector3(px(lo), 0, -py(la)));
  Object.values(pins).forEach(p => KEY.push(p.top));
  let W = 1, H = 1;
  function fit() {
    W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
    renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    T.set(0, 0, 0); let d = 40;
    for (let it = 0; it < 6; it++) {
      cam.position.copy(T).addScaledVector(DIR, d); cam.lookAt(T); cam.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of KEY) { tmp.copy(p).project(cam); x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); }
      const hh = Math.tan(cam.fov * Math.PI / 360) * d, hw = hh * cam.aspect;
      const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      T.addScaledVector(right, (x0 + x1) / 2 * hw).addScaledVector(up, (y0 + y1) / 2 * hh);
      d *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / .86;
    }
    cam.position.copy(T).addScaledVector(DIR, d); cam.lookAt(T); cam.updateMatrixWorld();
    invalidate();
  }
  let raf = 0, visible = false, dead = false;
  function focus(id) {
    for (const k in pins) { pins[k].mh.color.setHex(k === id ? 0xbcd3f0 : 0xffffff); pins[k].g.scale.setScalar(k === id ? 1.25 : 1); }
    invalidate();
  }
  function anchors() {
    const out = {};
    for (const k in pins) { const p = tmp.copy(pins[k].top).applyMatrix4(root.matrixWorld).project(cam); out[k] = { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H }; }
    return out;
  }
  function frame() {
    raf = 0; if (dead) return;
    renderer.render(scene, cam);
    if (opt.onFrame) opt.onFrame(anchors());
  }
  function invalidate() { if (!raf && visible && !dead) raf = requestAnimationFrame(frame); }
  const ro = new ResizeObserver(fit); ro.observe(host);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; invalidate(); });
  io.observe(host);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; if (opt.onLost) opt.onLost(); });
  fit();
  return { focus, anchors, invalidate, destroy() { dead = true; ro.disconnect(); io.disconnect(); renderer.dispose(); cv.remove(); } };
}
