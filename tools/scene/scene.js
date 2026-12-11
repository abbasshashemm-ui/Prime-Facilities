// Prime Facilities hero scene: a small architectural model of one street,
// built from primitives in the brand palette. Every service has a part here.
// Build: cd tools/scene && npm ci && npm run build  ->  /assets/scene.js
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, CylinderGeometry,
  IcosahedronGeometry, CircleGeometry, SphereGeometry, PlaneGeometry, MeshStandardMaterial, ShadowMaterial, Box3,
  HemisphereLight, DirectionalLight, Shape, ExtrudeGeometry, Vector3, Vector2, Raycaster, PCFSoftShadowMap, SRGBColorSpace, Matrix4,
  ACESFilmicToneMapping, PMREMGenerator, CanvasTexture, EdgesGeometry, LineSegments, LineBasicMaterial, LineDashedMaterial, GreaterDepth, BufferGeometry, Float32BufferAttribute
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import LEBANON from './lebanon.json';

const C = {
  // architect's presentation model: white and warm-grey card, glass, one navy base, copper only on the team's van
  slab: 0x23457d, board: 0xe6e3dd, dirt: 0xd6d0c4, mound: 0xcbc4b6, road: 0x5d6168, walk: 0xd9d6cf, paint: 0xf2f1ed,
  bldg: 0xf0eee9, band: 0xf8f7f3, win: 0x2f3e52, lit: 0x4d6078, rail: 0xa4a8ad,
  white: 0xf4f3ef, pale: 0xe3e1dc, concrete: 0xd0cec8, steel: 0x9ea2a8, dark: 0x4a4e55,
  tree: 0xe9e8e3, tree2: 0xdfded8, trunk: 0xb5b3ad, lawn: 0xd3d6cb, pool: 0x8fb3c0,
  roof: 0xb8bbbf, pv: 0x222f42, damp: 0xa79f90, yellow: 0xdcd8cf, chalet: 0xedebe6
};
const FH = 1.3, NF = 5;

// Points the page pins its buttons to, in model space.
export const PARTS = ['solar', 'maintenance', 'fm', 'construction', 'engineering', 'civil', 'materials', 'transport', 'prefab', 'gardens'];
const ANCHOR = {
  solar: [1.1, 7.35, -1.2], maintenance: [2.1, 3.3, 1.6], fm: [0, 1.75, 2.0],
  construction: [-8.2, 3.6, -2.6], engineering: [-11, 1.5, 1.2], civil: [-7, 2.3, 1.5],
  materials: [-4.3, 1.15, 2.8], transport: [-8.3, 2.1, 6.4], prefab: [7.4, 3.25, -2.4], gardens: [9.9, 2.75, 2.1]
};

export function createScene(host, opt = {}) {
  // blueprint: navy faces drawn with fine light-blue outlines, like a technical drawing come to life
  const BP = opt.style !== 'model';
  const gsap = opt.gsap;
  const fine = matchMedia('(pointer: fine)').matches;
  const small = host.clientWidth < 560;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opt.still, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = .85;
  // soft daylight shadows; pass shadows: false for the flat look
  renderer.shadowMap.enabled = !BP && opt.shadows !== false;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  const cv = renderer.domElement;
  cv.className = 'gl'; cv.setAttribute('aria-hidden', 'true');
  const ps = host.querySelector('.pst'); if (ps) ps.after(cv); else host.prepend(cv);

  const scene = new Scene();
  const cam = new PerspectiveCamera(26, 1, 1, 200);
  // soft daylight: a dim studio environment for reflections on glass, water and metal, a sky/ground fill and a warm low sun
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
  scene.environmentIntensity = .3;
  scene.add(new HemisphereLight(0xe3eaf4, 0x5e574c, .9));
  const sun = new DirectionalLight(0xffeccf, 3.4);
  sun.position.set(-10, 15, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sun);

  const root = new Group(); scene.add(root);

  // materials: one per colour per part, so a part can be lit up on its own
  const mats = new Map(), partMats = new Map(), partMeshes = new Map();
  // Surface finish, drawn in the shader in model space so it stays put when the model turns:
  // stone coursing on walls, a fine grain like card, sand and flock, and a soft shade where
  // walls meet the ground. s: stone, g: grain strength, f: grain scale, a: contact shade.
  const FIN = {
    [C.bldg]: { s: 1, g: .07, f: 22 }, [C.chalet]: { s: 1, g: .07, f: 22 },
    [C.dirt]: { g: .2, f: 34 }, [C.mound]: { g: .24, f: 30 }, [C.lawn]: { g: .26, f: 38 },
    [C.road]: { g: .14, f: 46 }, [C.walk]: { g: .08, f: 30 }, [C.board]: { g: .06, f: 26 },
    [C.tree]: { g: .12, f: 9 }, [C.tree2]: { g: .12, f: 9 }, [C.slab]: { g: .03, f: 20, a: 0 }
  };
  const RINV = { value: new Matrix4() };
  const finish = (m, c) => {
    const o = Object.assign({ s: 0, g: .05, f: 24, a: 1 }, FIN[c]);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uInv: RINV, uS: { value: o.s }, uG: { value: o.g }, uF: { value: o.f }, uA: { value: o.a } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uInv;\nvarying vec3 vP;\nvarying vec3 vN;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvP = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz;\nvN = normalize(mat3(uInv) * mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uS, uG, uF, uA;
varying vec3 vP;
varying vec3 vN;
float h31(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  float g = vn(vP * uF) * .6 + vn(vP * uF * 2.7) * .4;
  float k = 1. + (g - .5) * uG;
  vec3 n = abs(vN);
  if (uS > .5 && n.y < .5) {
    float u = n.x > n.z ? vP.z : vP.x;
    float row = floor(vP.y / .217);
    float uu = u / .54 + mod(row, 2.) * .5;
    float line = max(smoothstep(.465, .5, abs(fract(uu) - .5)), smoothstep(.43, .5, abs(fract(vP.y / .217) - .5)));
    k *= (1. - line * .13) * (1. + (h31(vec3(floor(uu), row, 3.)) - .5) * .06);
  }
  if (uA > .5 && n.y < .5) k *= mix(.8, 1., smoothstep(0., .5, vP.y));
  diffuseColor.rgb *= k;
}`);
    };
    m.customProgramCacheKey = () => 'pf-finish';
  };
  // physical surface per colour: r roughness, m metalness. Glass, water, panels and metal reflect the environment.
  const SURF = {
    [C.win]: { r: .08, m: .2 }, [C.lit]: { r: .1, m: .2 }, [C.pool]: { r: .06, m: 0 }, [C.pv]: { r: .22, m: .35 },
    [C.steel]: { r: .45, m: .55 }, [C.rail]: { r: .4, m: .6 }, [C.dark]: { r: .8, m: 0 }, [C.road]: { r: .95, m: 0 },
    [C.roof]: { r: .7, m: .15 }, [C.paint]: { r: .7, m: 0 }, [C.yellow]: { r: .55, m: .05 }, [C.white]: { r: .6, m: 0 },
    [C.slab]: { r: .5, m: 0 }, 0xd9772f: { r: .5, m: 0 }
  };
  const BPF = { def: 0x163463, [C.win]: 0x1f4378, [C.lit]: 0x1f4378, [C.pool]: 0x2a5d8f, [C.pv]: 0x10284d, [C.road]: 0x122c55, [C.slab]: 0x0f2449, 0xd9772f: 0x163463 };
  // outlines: one material per part so a hovered or selected part can turn copper
  const LINE = 0xbcd3f0, LINE_CU = 0xe58a45;
  const lineMats = new Map(), edgeCache = new Map();
  // two line weights, like a drawing: main outlines bright, small details fainter
  const LW = { main: .9, fine: .45 };
  const lmat = (part, w) => { const k = (part || '') + '|' + w; let m = lineMats.get(k); if (!m) { m = new LineBasicMaterial({ color: LINE, transparent: true, opacity: LW[w] }); m.userData = { part: part || '', w }; lineMats.set(k, m); } return m; };
  // hidden edges show through as faint dashes, the way a draughtsman marks what's behind a wall
  const hidMat = new LineDashedMaterial({ color: LINE, transparent: true, opacity: .16, dashSize: .14, gapSize: .12, depthFunc: GreaterDepth, depthWrite: false });
  const edgesOf = (g, a = 28) => { const k = g.uuid + a; let e = edgeCache.get(k); if (!e) { e = new EdgesGeometry(g, a); edgeCache.set(k, e); } return e; };
  const sz = new Vector3();
  const outline = (m, part, color, angle) => {
    if (!BP || !m.geometry || m.material.transparent) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    m.geometry.boundingBox.getSize(sz).multiply(m.scale);
    const big = Math.max(sz.x, sz.y, sz.z);
    const e = edgesOf(m.geometry, angle);
    const l = new LineSegments(e, color ? new LineBasicMaterial({ color, transparent: true, opacity: .95 }) : lmat(part, big < .6 ? 'fine' : 'main'));
    l.raycast = () => {}; m.add(l);
    if (big > 2.5 && sz.y > 1) { const h = new LineSegments(e, hidMat); h.computeLineDistances(); h.raycast = () => {}; h.renderOrder = 2; m.add(h); }
  };
  const mat = (c, part, extra) => {
    const k = c + '|' + (part || '') + (extra ? '|f' : '');
    let m = mats.get(k);
    if (!m) {
      const sf = SURF[c] || { r: .88, m: 0 };
      m = BP
        ? new MeshStandardMaterial({ color: BPF[c] || BPF.def, roughness: .85, metalness: 0, envMapIntensity: .25, flatShading: !!extra, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
        : new MeshStandardMaterial({ color: c, roughness: sf.r, metalness: sf.m, flatShading: !!extra });
      finish(m, c);
      mats.set(k, m);
      if (part) { if (!partMats.has(part)) partMats.set(part, new Set()); partMats.get(part).add(m); }
    }
    return m;
  };
  const UB = new BoxGeometry(1, 1, 1); UB.translate(0, .5, 0);
  const CB = new BoxGeometry(1, 1, 1);
  const tag = (m, part) => { if (!part) return; m.userData.part = part; if (!partMeshes.has(part)) partMeshes.set(part, []); partMeshes.get(part).push(m); };
  const add = (p, m, part, o = {}) => { m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; tag(m, part); p.add(m); outline(m, part, o.line, o.angle); return m; };
  const box = (p, w, h, d, c, x, y, z, part, o = {}) => {
    const m = new Mesh(o.center ? CB : UB, mat(c, part));
    m.scale.set(w, h, d); m.position.set(x, y, z);
    if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
    return add(p, m, part, o);
  };
  const cyl = (p, r, h, c, x, y, z, part, seg = 20, o = {}) => {
    const m = new Mesh(new CylinderGeometry(r, r, h, seg), mat(c, part));
    m.position.set(x, y + h / 2, z); if (o.rz) m.rotation.z = o.rz; if (o.rx) m.rotation.x = o.rx;
    return add(p, m, part, o);
  };
  const tree = (p, x, z, s, part, c = C.tree) => {
    const g = new Group(); g.position.set(x, 0, z); p.add(g);
    cyl(g, .07 * s, .7 * s, C.trunk, 0, 0, 0, part, 6);
    if (BP) {
      // a faceted crown reads as a drawn tree; every facet edge is a line
      const crown = new Mesh(new IcosahedronGeometry(.62 * s, 1), mat(c, part, true));
      crown.position.y = 1.15 * s; crown.scale.set(1, 1.18, 1); add(g, crown, part, { angle: 1 });
      return g;
    }
    let cg = new IcosahedronGeometry(.62 * s, 3); cg.deleteAttribute('normal'); cg.deleteAttribute('uv'); cg = mergeVertices(cg);
    const cp = cg.attributes.position, cv = new Vector3(), ph = x * 1.7 + z * 2.3;
    for (let i = 0; i < cp.count; i++) {
      cv.fromBufferAttribute(cp, i); const n = cv.clone().normalize();
      cv.multiplyScalar(1 + .05 * Math.sin(n.x * 5.1 + ph) * Math.sin(n.y * 4.3 + 1.7) * Math.sin(n.z * 4.7 + ph * .5) + .025 * Math.sin(n.x * 11 + n.z * 9 + ph));
      cp.setXYZ(i, cv.x, cv.y, cv.z);
    }
    cg.computeVertexNormals();
    const crown = new Mesh(cg, mat(c, part));
    crown.position.y = 1.15 * s; crown.scale.set(1, 1.18, 1); add(g, crown, part);
    return g;
  };

  // ---- base: the model's plinth, street and pavement
  const base = new Group(); root.add(base);
  box(base, 24.3, .62, 14.1, C.slab, 0, -.82, .8, null, { cast: false });
  box(base, 24, .14, 13.8, C.board, 0, -.14, .8, null, { cast: false });
  box(base, 24, .03, 2.4, C.road, 0, 0, 5.8, 'civil', { cast: false });
  box(base, 24, .06, .7, C.walk, 0, 0, 4.25, 'civil', { cast: false });
  box(base, 24, .06, .55, C.walk, 0, 0, 7.3, 'civil', { cast: false });
  for (let x = -11; x <= 11; x += 2) box(base, .9, .035, .08, C.paint, x, 0, 5.8, 'civil', { cast: false });
  box(base, .7, .07, .24, C.dark, .9, 0, 4.75, 'civil', { cast: false });
  // the street carries on past the model on both sides and fades into the page, so it doesn't stop at the edge
  {
    const cvs = document.createElement('canvas'); cvs.width = 64; cvs.height = 1;
    const cx = cvs.getContext('2d'), gr = cx.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, '#fff'); gr.addColorStop(.3, '#8a8a8a'); gr.addColorStop(.85, '#000'); gr.addColorStop(1, '#000');
    cx.fillStyle = gr; cx.fillRect(0, 0, 64, 1);
    const fade = new CanvasTexture(cvs);
    const LEN = 6;
    const ext = (c, w, h, z, side, ro = -1) => {
      const m = new MeshStandardMaterial({ color: c, roughness: (SURF[c] || { r: .88 }).r, transparent: true, alphaMap: fade, depthWrite: false });
      const g = new BoxGeometry(1, 1, 1); g.translate(side * .5, .5, 0);
      if (side < 0) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }
      const e = new Mesh(g, m); e.scale.set(w, h, 1); e.scale.z = z[1]; e.position.set(side * 12, z[2] || 0, z[0]);
      e.receiveShadow = true; e.castShadow = false; e.renderOrder = ro; base.add(e); return e;
    };
    if (BP) {
      // the street's edges carry on as lines that thin out
      const pos = [], col = [];
      const Z = [-6.1, 4.25 - .35, 4.25 + .35, 5.8 - 1.2, 5.8 + 1.2, 7.3 - .275, 7.3 + .275, 7.7];
      const lc = { r: 0xbc / 255, g: 0xd3 / 255, b: 0xf0 / 255 };
      for (const sd of [-1, 1]) {
        for (const z of Z) { pos.push(sd * 12, 0, z, sd * 22, 0, z); col.push(lc.r, lc.g, lc.b, 0, 0, 0); }
        for (let x = 13; x < 21; x += 2) { const a = Math.max(0, 1 - (x - 12) / 9); pos.push(sd * x, .02, 5.8, sd * (x + .9), .02, 5.8); col.push(lc.r * a, lc.g * a, lc.b * a, lc.r * a * .8, lc.g * a * .8, lc.b * a * .8); }
      }
      // dimension lines along the front and the side of the plinth, with end ticks and a scale every 2 m
      const dc = [lc.r * .7, lc.g * .7, lc.b * .7];
      const seg = (a, b) => { pos.push(...a, ...b); col.push(...dc, ...dc); };
      const DZ = 7.85 + .9, DX = 12.15 + .9, Y = -.82;
      seg([-12.15, Y, DZ], [12.15, Y, DZ]);
      for (const x of [-12.15, 12.15]) { seg([x, Y, 7.85 + .15], [x, Y, DZ + .3]); seg([x - .18, Y, DZ + .18], [x + .18, Y, DZ - .18]); }
      for (let x = -10; x <= 10; x += 2) seg([x, Y, DZ - .1], [x, Y, DZ + .1]);
      seg([DX, Y, -6.25], [DX, Y, 7.85]);
      for (const z of [-6.25, 7.85]) { seg([12.15 + .15, Y, z], [DX + .3, Y, z]); seg([DX - .18, Y, z + .18], [DX + .18, Y, z - .18]); }
      for (let z = -4; z <= 6; z += 2) seg([DX - .1, Y, z], [DX + .1, Y, z]);
      const lg = new BufferGeometry(); lg.setAttribute('position', new Float32BufferAttribute(pos, 3)); lg.setAttribute('color', new Float32BufferAttribute(col, 3));
      // additive blending: black is invisible, so the vertex colours fade the lines out
      const ln = new LineSegments(lg, new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, blending: 2, depthWrite: false }));
      ln.raycast = () => {}; base.add(ln);
    } else for (const sd of [-1, 1]) {
      ext(C.slab, LEN, .62, [.8, 14.1, -.82], sd, -4);
      ext(C.board, LEN, .14, [.8, 13.8, -.14], sd, -3);
      ext(C.road, LEN, .03, [5.8, 2.4], sd);
      ext(C.walk, LEN, .06, [4.25, .7], sd);
      ext(C.walk, LEN, .06, [7.3, .55], sd);
      for (let i = 0; i < 2; i++) {
        const x = 13 + i * 2, a = i ? .25 : .6;
        const dm = new MeshStandardMaterial({ color: C.paint, roughness: .7, transparent: true, opacity: a, depthWrite: false });
        const d = new Mesh(UB, dm); d.scale.set(.9, .035, .08); d.position.set(sd * x, 0, 5.8); d.renderOrder = -1; base.add(d);
      }
    }
  }

  // ---- main building, floor by floor so the intro can build it
  const bld = new Group(); bld.position.set(0, 0, -1); root.add(bld);
  const floors = [];
  const LIT = new Set(['1:3', '2:0', '3:2', '4:1', 's1:0', 's3:2', 's4:1']);
  for (let f = 0; f < NF; f++) {
    const g = new Group(); g.position.y = f * FH; bld.add(g); floors.push(g);
    box(g, 6, FH, 5, C.bldg, 0, 0, 0);
    box(g, 6.12, .1, 5.12, C.band, 0, FH - .1, 0);
    const front = f === 0 ? [-2.1, 2.1] : [-2.1, -.7, .7, 2.1];
    front.forEach((x, i) => {
      const leak = f === 2 && x === 2.1;
      const lit = LIT.has(f + ':' + i);
      box(g, f === 0 ? 1.1 : .86, f === 0 ? .9 : .78, .06, lit ? C.lit : C.win, x, f === 0 ? .2 : .3, 2.5, leak ? 'maintenance' : null);
      if (f > 0) box(g, .98, .05, .12, C.band, x, .25, 2.53);
    });
    [-1.6, 0, 1.6].forEach((z, i) => { box(g, .06, .78, .86, LIT.has('s' + f + ':' + i) ? C.lit : C.win, 3, .3, z); box(g, .12, .05, .98, C.band, 3.03, .25, z); });
    if (f > 0) {
      box(g, 3.1, .08, .6, C.band, 0, 0, 2.8);
      box(g, 3.1, .42, .04, C.rail, 0, .08, 3.08);
    }
  }
  const f0 = floors[0];
  box(f0, 1.3, 1.02, .06, C.lit, 0, 0, 2.5, 'fm');
  box(f0, 2, .08, .8, C.white, 0, 1.08, 2.9, 'fm');
  box(f0, .08, 1.08, .08, C.steel, -.9, 0, 3.22, 'fm'); box(f0, .08, 1.08, .08, C.steel, .9, 0, 3.22, 'fm');
  // the leak: a damp patch under the second-floor window
  const dampMat = new MeshStandardMaterial({ color: BP ? 0xd9772f : C.damp, emissive: BP ? 0xd9772f : 0, emissiveIntensity: BP ? .6 : 0, roughness: .9, transparent: true, opacity: .9, depthWrite: false });
  const damp = new Mesh(new CircleGeometry(.5, 18), dampMat);
  damp.scale.set(.9, 1.25, 1); damp.position.set(2.1, 2 * FH - .1, 2.515); bld.add(damp);
  // roof
  const roof = new Group(); roof.position.y = NF * FH; bld.add(roof);
  const roofItems = [];
  [[6, .35, .1, 0, 2.45], [6, .35, .1, 0, -2.45], [.1, .35, 5, 2.95, 0], [.1, .35, 5, -2.95, 0]].forEach(([w, h, d, x, z]) => box(roof, w, h, d, C.band, x, 0, z));
  roofItems.push(box(roof, 1.4, 1, 1.5, C.bldg, -2, 0, .6));
  roofItems.push(cyl(roof, .36, .85, C.white, -2.2, 0, -1.6, 'maintenance'));
  roofItems.push(cyl(roof, .36, .85, C.white, -1.3, 0, -1.6, 'maintenance'));
  [-.2, 1.1, 2.4].forEach(x => {
    const pv = new Group(); pv.position.set(x, .55, -.6); roof.add(pv); roofItems.push(pv);
    const pan = new Mesh(CB, mat(C.pv, 'solar')); pan.scale.set(1.15, .06, 1.7); pan.rotation.x = .42; add(pv, pan, 'solar');
    const edge = new Mesh(CB, mat(C.steel, 'solar')); edge.scale.set(1.17, .03, .05); edge.position.set(0, -.3, .78); add(pv, edge, 'solar');
    box(pv, .06, .55, .06, C.steel, -.45, -.55, -.5, 'solar'); box(pv, .06, .55, .06, C.steel, .45, -.55, -.5, 'solar');
  });
  // Lebanese flag on the front corner of the roof: red, white with the green cedar, red (3:2)
  const flag = new Group(); flag.position.set(-2.62, 0, 2.02); flag.visible = false; roof.add(flag);
  cyl(flag, .04, 2.3, C.white, 0, 0, 0, null, 8);
  const FW = 1.35, FHh = .9, fx = FW / 2 + .05, fy = 2.26 - FHh;
  box(flag, FW, FHh / 4, .025, 0xd52b1e, fx, fy, 0, null, { center: false });
  box(flag, FW, FHh / 2, .025, 0xf7f7f2, fx, fy + FHh / 4, 0);
  box(flag, FW, FHh / 4, .025, 0xd52b1e, fx, fy + FHh * .75, 0);
  const cs = new Shape(), CP = [[-.02, -.15], [.02, -.15], [.02, -.11], [.15, -.11], [.05, -.04], [.12, -.04], [.04, .03], [.09, .03], [0, .15], [-.09, .03], [-.04, .03], [-.12, -.04], [-.05, -.04], [-.15, -.11], [-.02, -.11]];
  CP.forEach(([x, y], i) => i ? cs.lineTo(x, y) : cs.moveTo(x, y));
  const cg = new ExtrudeGeometry(cs, { depth: .045, bevelEnabled: false }); cg.translate(0, 0, -.0225);
  const cedar = new Mesh(cg, mat(0x00a651)); cedar.position.set(fx, fy + FHh / 2, 0); cedar.scale.setScalar(1.25); add(flag, cedar, null, { cast: false });

  // generator next to the building
  const gen = new Group(); gen.position.set(3.75, 0, .5); root.add(gen);
  box(gen, .7, .62, .95, C.steel, 0, 0, 0, 'maintenance');
  box(gen, .72, .06, .97, C.band, 0, .62, 0, 'maintenance');

  // ---- building site on the left: frame, scaffold, excavator, materials, survey
  const site = new Group(); root.add(site);
  box(site, 7.2, .04, 7.6, C.dirt, -8.3, 0, -1.6, 'civil', { cast: false });
  const frm = new Group(); frm.position.set(-8.2, 0, -2.7); site.add(frm);
  const lv = [];
  for (let l = 0; l < 3; l++) {
    const g = new Group(); g.position.y = l * 1.4; frm.add(g); lv.push(g);
    box(g, 3.8, .14, 3.2, C.concrete, 0, 0, 0, 'construction');
    if (l < 2) for (const x of [-1.75, 0, 1.75]) for (const z of [-1.45, 1.45]) box(g, .2, 1.26, .2, C.pale, x, .14, z, 'construction');
    else for (const x of [-1.75, 0, 1.75]) for (const z of [-1.45, 1.45]) box(g, .05, .45, .05, C.steel, x, .14, z, 'construction');
  }
  const sc = new Group(); sc.position.set(-8.2, 0, -.85); site.add(sc);
  for (let i = 0; i < 5; i++) box(sc, .05, 3.3, .05, C.steel, -2 + i, 0, 0, 'construction');
  for (const y of [1.3, 2.7]) { box(sc, 4.1, .04, .42, C.pale, 0, y, .05, 'construction'); box(sc, 4.1, .04, .04, C.steel, 0, y + .55, 0, 'construction'); }
  lv.push(sc);
  // excavator digging the foundations next door
  const mound = new Mesh(new IcosahedronGeometry(.75, BP ? 1 : 2), mat(C.mound, 'civil', BP));
  mound.scale.set(1.2, .55, 1); mound.position.set(-9.1, .15, 1.6); add(site, mound, 'civil', { angle: BP ? 1 : undefined });
  const ex = new Group(); ex.position.set(-6.8, 0, 1.4); ex.rotation.y = .25; site.add(ex);
  box(ex, 1.35, .3, .3, C.dark, 0, 0, -.38, 'civil'); box(ex, 1.35, .3, .3, C.dark, 0, 0, .38, 'civil');
  box(ex, 1.05, .42, 1, C.yellow, .1, .3, 0, 'civil');
  box(ex, .5, .55, .55, C.pale, -.12, .72, .18, 'civil');
  const boom = new Mesh(CB, mat(C.yellow, 'civil')); boom.scale.set(1.5, .16, .16); boom.position.set(-.85, 1.05, -.15); boom.rotation.z = -.55; add(ex, boom, 'civil');
  const stick = new Mesh(CB, mat(C.yellow, 'civil')); stick.scale.set(.14, .95, .14); stick.position.set(-1.6, .9, -.15); stick.rotation.z = -.25; add(ex, stick, 'civil');
  box(ex, .4, .3, .45, C.steel, -1.78, .2, -.15, 'civil');
  // materials stacked on pallets by the pavement
  const mt = new Group(); mt.position.set(-4.3, 0, 2.6); site.add(mt);
  for (const [x, z, h] of [[0, 0, .6], [.95, .1, .42]]) { box(mt, .85, .1, .85, C.steel, x, 0, z, 'materials'); box(mt, .78, h, .78, C.pale, x, .1, z, 'materials'); }
  for (let i = 0; i < 5; i++) box(mt, 2, .05, .05, C.rail, .3, .06 + (i % 2) * .05, .8 + i * .07, 'materials');
  // survey tripod
  const tp = new Group(); tp.position.set(-11, 0, 1.2); site.add(tp);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; const leg = new Mesh(CB, mat(C.white, 'engineering')); leg.scale.set(.04, 1.1, .04); leg.position.set(Math.cos(a) * .18, .52, Math.sin(a) * .18); leg.rotation.set(Math.sin(a) * .3, 0, -Math.cos(a) * .3); add(tp, leg, 'engineering'); }
  box(tp, .26, .2, .2, C.white, 0, 1.05, 0, 'engineering');
  box(tp, .14, .1, .3, C.steel, 0, 1.25, 0, 'engineering');
  // flatbed truck parked on the street
  const tr = new Group(); tr.position.set(-8.3, 0, 6.4); root.add(tr);
  box(tr, 1, .95, 1.05, C.white, 1.25, .25, 0, 'transport');
  box(tr, .06, .35, .9, C.win, 1.76, .72, 0, 'transport');
  box(tr, 2.5, .15, 1.1, C.steel, -.5, .3, 0, 'transport');
  box(tr, 1.7, .62, .85, C.pale, -.55, .45, 0, 'transport');
  for (const x of [-1.3, .1, 1.3]) for (const z of [-.52, .52]) cyl(tr, .2, .14, C.dark, x, .2, z, 'transport', 12, { rx: Math.PI / 2 });

  // ---- prefab chalet and garden on the right
  const ch = new Group(); ch.position.set(7.4, 0, -2.4); root.add(ch);
  box(ch, 4, .2, 3.2, C.white, 0, 0, 0, 'prefab');
  box(ch, 3.4, 1.45, 2.5, C.chalet, 0, .2, 0, 'prefab');
  const rf = new Mesh(new CylinderGeometry(1.75, 1.75, 3.9, 3), mat(C.roof, 'prefab', true));
  rf.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  rf.scale.set(1, 1, .62); rf.position.set(0, 2.15, 0); add(ch, rf, 'prefab');
  box(ch, .7, .95, .05, C.win, -.7, .2, 1.26, 'prefab'); box(ch, .9, .62, .05, C.lit, .75, .55, 1.26, 'prefab');
  const gd = new Group(); root.add(gd);
  box(gd, 7, .07, 3.4, C.lawn, 7.9, 0, 1.9, 'gardens', { cast: false });
  box(gd, 2.7, .09, 1.6, C.white, 6.6, 0, 2.15, 'gardens', { cast: false });
  box(gd, 2.3, .1, 1.2, C.pool, 6.6, .005, 2.15, 'gardens', { cast: false });
  const pg = new Group(); pg.position.set(9.9, 0, 2.15); gd.add(pg);
  for (const x of [-.7, .7]) for (const z of [-.6, .6]) box(pg, .08, 1.2, .08, C.white, x, 0, z, 'gardens');
  for (let i = 0; i < 6; i++) box(pg, .06, .06, 1.45, C.white, -.75 + i * .3, 1.2, 0, 'gardens');
  const trees = [tree(gd, 4.9, 3, 1, 'gardens'), tree(gd, 11, .8, 1.15, 'gardens', C.tree2), tree(gd, 8.4, .7, .8, 'gardens'),
    tree(root, -3.9, -4.6, 1.2, null), tree(root, 4.2, -4.9, 1, null, C.tree2), tree(root, -1.6, 4.2, .75, null)];

  // ---- the team's van, which drives up during the job story
  const van = new Group(); root.add(van);
  box(van, 1.75, .9, .95, C.white, 0, .22, 0);
  box(van, .5, .5, .9, C.white, -1.05, .22, 0);
  box(van, .05, .32, .8, C.win, -1.31, .48, 0);
  box(van, 1.75, .07, .97, 0xd9772f, 0, .62, 0, null, { cast: false, line: 0xe58a45 });
  for (const x of [-.85, .55]) for (const z of [-.48, .48]) cyl(van, .19, .12, C.dark, x, .2, z, null, 12, { rx: Math.PI / 2 });
  const VAN0 = 10.4, VAN1 = 3.3;
  van.position.set(VAN0, 0, 5.22);

  // ---- camera framing: fit the model to the box we are given
  const T = new Vector3(), tmp = new Vector3();
  const DIR = new Vector3(.62, .82, 1).normalize();
  const KEY = [], C0 = new Vector3(0, 2, .5);
  if (opt.focus) {
    // a close-up of one corner of the street: frame a box instead of the whole model
    const f = opt.focus, bx = new Box3();
    if (Array.isArray(f) && typeof f[0] === 'number') bx.set(new Vector3(f[0], f[1], f[2]), new Vector3(f[3], f[4], f[5]));
    else { root.updateMatrixWorld(true); for (const id of [].concat(f)) for (const m of partMeshes.get(id) || []) bx.expandByObject(m); }
    for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) KEY.push(new Vector3(x, y, z));
    bx.getCenter(C0);
  } else {
    const XR = opt.tight ? [-11.5, 11.5] : [-12, 12];
    for (const x of XR) for (const z of [-5.5, 7.6]) KEY.push(new Vector3(x, 0, z));
    for (const x of [-3, 3]) for (const z of [-3.5, 1.5]) KEY.push(new Vector3(x, 7.7, z));
  }
  let W = 1, H = 1;
  function fit() {
    W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
    renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    const fr = opt.frame ? opt.frame() : {}, m = fr.margin || .9, lift = fr.lift || 0;
    T.copy(C0); let d = opt.focus ? 25 : 50;
    for (let it = 0; it < (opt.focus ? 12 : 6); it++) {
      cam.position.copy(T).addScaledVector(DIR, d); cam.lookAt(T); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of KEY) { tmp.copy(p).project(cam); x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); }
      const s = Math.max((x1 - x0) / 2, (y1 - y0) / 2) / m;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const hh = Math.tan(cam.fov * Math.PI / 360) * d, hw = hh * cam.aspect;
      const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      T.addScaledVector(right, cx * hw).addScaledVector(up, (cy + lift) * hh);
      d *= s;
    }
    cam.position.copy(T).addScaledVector(DIR, d); cam.lookAt(T); cam.updateMatrixWorld();
    invalidate();
  }

  // ---- interaction: a little parallax on mouse, drag to turn the model
  let yaw = 0, yawT = 0, rest = 0, drag = null, hover = null, sel = null, visible = true, busy = 0, raf = 0, dead = false;
  const LIM = .55;
  const ray = new Raycaster(), nv = new Vector2();
  const pick = e => {
    const r = cv.getBoundingClientRect();
    nv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(nv, cam);
    const hit = ray.intersectObject(root, true).find(h => h.object.visible && !h.object.material.transparent);
    return hit && hit.object.userData.part || null;
  };
  const glow = () => {
    if (BP) for (const m of lineMats.values()) { const p = m.userData.part, on = p && (p === sel || p === hover); m.color.setHex(on ? LINE_CU : LINE); m.opacity = on ? 1 : LW[m.userData.w]; }
    for (const [p, set] of partMats) for (const m of set) {
      // blueprint: the copper outline carries the highlight, the navy faces only lift a little; model: a white lift
      if (p === sel) m.emissive.setHex(BP ? 0x4a78c0 : 0xffffff).multiplyScalar(BP ? .16 : .22);
      else if (p === hover) m.emissive.setHex(BP ? 0x4a78c0 : 0xffffff).multiplyScalar(BP ? .08 : .1);
      else m.emissive.setHex(0);
    }
    invalidate();
  };
  if (!opt.still) {
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, b: rest, moved: false, id: e.pointerId }; });
    addEventListener('pointerup', e => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved && e.target === cv) { const p = pick(e), r = cv.getBoundingClientRect(); if (opt.onPick) opt.onPick(p, { x: e.clientX - r.left, y: e.clientY - r.top }); }
    });
    addEventListener('pointercancel', () => { drag = null; });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      if (drag) {
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 6 || Math.abs(e.clientY - drag.y) > 6) drag.moved = true;
        rest = Math.max(-LIM, Math.min(LIM, drag.b + dx / r.width * 1.6));
        yawT = rest; invalidate();
        return;
      }
      if (fine) {
        if (!opt.calm) yawT = Math.max(-LIM, Math.min(LIM, rest + ((e.clientX - r.left) / r.width - .5) * .06));
        // parts only light up when the page listens for them (the hero no longer does)
        const p = opt.onPick || opt.onHover ? pick(e) : null;
        if (p !== hover) { hover = p; cv.style.cursor = p ? 'pointer' : ''; glow(); if (opt.onHover) opt.onHover(p); }
        invalidate();
      }
    });
    cv.addEventListener('pointerleave', () => { if (hover) { hover = null; cv.style.cursor = ''; glow(); if (opt.onHover) opt.onHover(null); } yawT = rest; invalidate(); });
  }

  // ---- projection of anchors for the page's buttons
  const occ = new Raycaster();
  function anchors() {
    const out = {};
    const camPos = cam.position;
    for (const id of PARTS) {
      const w = tmp.fromArray(ANCHOR[id]).applyMatrix4(root.matrixWorld);
      const dist = w.distanceTo(camPos);
      occ.set(camPos, w.clone().sub(camPos).normalize()); occ.far = dist - .2;
      const hit = occ.intersectObject(root, true).find(h => h.object.userData.part !== id && h.object.visible && h.object.material && !h.object.material.transparent);
      const p = w.project(cam);
      out[id] = { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, hid: !!hit };
    }
    return out;
  }

  function frame() {
    raf = 0;
    if (dead) return;
    const dy = yawT - yaw;
    yaw = Math.abs(dy) < 1e-4 ? yawT : yaw + dy * (drag ? .3 : .06);
    root.rotation.y = yaw;
    root.updateMatrixWorld();
    RINV.value.copy(root.matrixWorld).invert();
    renderer.render(scene, cam);
    if (opt.onFrame) opt.onFrame(anchors());
    if (yaw !== yawT || busy > 0) invalidate();
  }
  function invalidate() { if (!raf && visible && !dead) raf = requestAnimationFrame(frame); }
  const tw = (target, vars) => gsap.to(target, Object.assign({ onStart: () => busy++, onComplete: () => busy--, onInterrupt: () => busy--, onUpdate: invalidate }, vars));

  const ro = new ResizeObserver(fit); ro.observe(host);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; invalidate(); }); io.observe(host);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; if (opt.onLost) opt.onLost(); });
  fit();

  // ---- the build-up when the page opens
  function intro(tl, at) {
    // calm: the finished model fades in and settles a little; nothing pops
    root.position.y = -.35;
    const t = gsap.timeline({ defaults: { onUpdate: invalidate }, onStart: () => { busy++; invalidate(); }, onComplete: () => { busy--; invalidate(); } });
    t.set(cv, { autoAlpha: 0 }, 0)
      .to(cv, { autoAlpha: 1, duration: 1.1, ease: 'power1.out' }, 0)
      .to(root.position, { y: 0, duration: 1.6, ease: 'power2.out' }, 0);
    if (BP) {
      const fills = [...mats.values()].filter(m => !m.transparent);
      const k = { v: 0 };
      t.call(() => { for (const m of fills) { m.transparent = true; m.opacity = 0; m.needsUpdate = true; } }, null, 0)
        .to(k, { v: 1, duration: 1.3, ease: 'power1.inOut', onUpdate: () => { for (const m of fills) m.opacity = k.v; invalidate(); },
          onComplete: () => { for (const m of fills) { m.transparent = false; m.opacity = 1; m.needsUpdate = true; } invalidate(); } }, .9);
    }
    gsap.set(cv, { autoAlpha: 0 });
    tl.add(t, at);
    return t;
  }

  // ---- the job story: 0 reported, 1 team booked and on site, 2 fixed and signed off
  let stage = -1;
  function story(n, instant) {
    if (n === stage) return;
    stage = n;
    const now = instant || !gsap;
    const vx = n >= 1 ? VAN1 : VAN0, op = n >= 2 ? 0 : .9;
    if (gsap) gsap.killTweensOf([van.position, dampMat]);
    if (now) { van.position.x = vx; dampMat.opacity = op; damp.visible = op > 0; invalidate(); return; }
    if (op > 0) damp.visible = true;
    if (n === 0) { van.position.x = VAN0; }
    if (n === 1) tw(van.position, { x: vx, duration: 2.2, ease: 'power1.inOut' });
    tw(dampMat, { opacity: op, duration: 1.4, ease: 'power1.inOut', onComplete: () => { busy--; damp.visible = dampMat.opacity > 0; invalidate(); } });
  }

  return {
    intro, story, anchors, invalidate,
    select(p) { sel = p; glow(); },
    hover(p) { hover = p; glow(); },
    turnTo(p) {
      if (!p) return;
      const a = ANCHOR[p][0];
      const t = Math.max(-LIM, Math.min(LIM, -a * .028));
      rest = t;
      if (opt.calm || !gsap) { yawT = yaw = t; invalidate(); return; }
      tw({ v: yawT }, { v: t, duration: 1.1, ease: 'power2.inOut', onUpdate() { yawT = this.targets()[0].v; yaw = yawT; invalidate(); } });
    },
    destroy() { dead = true; ro.disconnect(); io.disconnect(); renderer.dispose(); cv.remove(); }
  };
}


// Coverage map: Lebanon's border as a raised slab, one post per area served.
export function createMap(host, opt = {}) {
  const gsap = opt.gsap;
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
  let yaw = 0, yawT = 0, tilt = 0, tiltT = 0, raf = 0, busy = 0, visible = false, dead = false, hot = null;
  const fine = matchMedia('(pointer: fine)').matches;
  const ray = new Raycaster(), nv = new Vector2();
  if (fine && !opt.calm) {
    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect();
      yawT = ((e.clientX - r.left) / r.width - .5) * .08; tiltT = ((e.clientY - r.top) / r.height - .5) * .04;
      nv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(nv, cam);
      const h = ray.intersectObject(root, true).find(x => x.object.userData.area);
      const a = h ? h.object.userData.area : null;
      if (a !== hot) { focus(a); if (opt.onHover) opt.onHover(a); }
      invalidate();
    });
    host.addEventListener('pointerleave', () => { yawT = tiltT = 0; if (hot) { focus(null); if (opt.onHover) opt.onHover(null); } invalidate(); });
  }
  function focus(id) {
    hot = id;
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
    const dy = yawT - yaw, dt = tiltT - tilt;
    yaw = Math.abs(dy) < 1e-4 ? yawT : yaw + dy * .05; tilt = Math.abs(dt) < 1e-4 ? tiltT : tilt + dt * .05;
    root.rotation.set(tilt, yaw, 0); root.updateMatrixWorld();
    renderer.render(scene, cam);
    if (opt.onFrame) opt.onFrame(anchors());
    if (yaw !== yawT || tilt !== tiltT || busy) invalidate();
  }
  function invalidate() { if (!raf && visible && !dead) raf = requestAnimationFrame(frame); }
  // reveal once, the first time the map scrolls into view
  let shown = !gsap || opt.calm;
  const S = .001;
  if (!shown) { slab.scale.y = S; for (const k in pins) pins[k].g.scale.setScalar(S); }
  function reveal() {
    if (shown) return; shown = true;
    const t = gsap.timeline({ defaults: { onUpdate: invalidate }, onStart: () => busy++, onComplete: () => { busy--; invalidate(); if (opt.onShown) opt.onShown(); } });
    t.to(slab.scale, { y: 1, duration: 1.1, ease: 'power2.out' })
      .to(Object.values(pins).map(p => p.g.scale), { x: 1, y: 1, z: 1, duration: .6, ease: 'power2.out', stagger: .05 }, '-=.4');
  }
  const ro = new ResizeObserver(fit); ro.observe(host);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && es[0].intersectionRatio > .35) reveal(); invalidate(); }, { threshold: [0, .35] });
  io.observe(host);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; if (opt.onLost) opt.onLost(); });
  fit();
  if (shown && opt.onShown) opt.onShown();
  return { focus, anchors, invalidate, destroy() { dead = true; ro.disconnect(); io.disconnect(); renderer.dispose(); cv.remove(); } };
}
