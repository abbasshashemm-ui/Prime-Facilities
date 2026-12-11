// The page ribbon: a glass tube that flows down the home page behind the content.
// One fixed, transparent canvas the size of the window; an orthographic camera follows the scroll,
// so one unit is one CSS pixel and the tube sits exactly on the page's own coordinates.
// Its thickness swells and narrows along its length and slowly over time, and it is only drawn
// as far as the page tells it (opt.reveal), so it grows as you scroll.
import {
  WebGLRenderer, Scene, OrthographicCamera, Mesh, Group, TubeGeometry, SphereGeometry, CatmullRomCurve3, Vector3,
  MeshPhysicalMaterial, MeshBasicMaterial, DirectionalLight, HemisphereLight, PMREMGenerator, SRGBColorSpace,
  ACESFilmicToneMapping, Float32BufferAttribute
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function createRibbon(host, opt = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const cv = renderer.domElement;
  host.appendChild(cv);

  const scene = new Scene();
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
  scene.add(new HemisphereLight(0xffffff, 0x9fb4d3, .6));
  const sun = new DirectionalLight(0xffffff, 1.6); sun.position.set(-300, 500, 900); scene.add(sun);
  const cam = new OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  cam.position.z = 1000;

  const U = { uLen: { value: 1 }, uReveal: { value: 0 }, uTime: { value: 0 }, uK: { value: 1 }, uDark: { value: [0, 0, 0, 0, 0, 0, 0, 0] } };
  const glass = new MeshPhysicalMaterial({
    color: 0x9fb4d3, roughness: .12, metalness: .05, clearcoat: 1, clearcoatRoughness: .05,
    transparent: true, opacity: .62, envMapIntensity: 1.6, sheen: .5, sheenColor: 0xdbe7f6
  });
  glass.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aCenter; attribute float aU;
        uniform float uLen, uReveal, uTime, uK;
        varying float vPy;
        float ribbonR(float s) {
          float d = uReveal - s;
          if (d <= 0.) return 0.;
          float head = sqrt(smoothstep(0., 110., d)), tail = smoothstep(0., 90., s);
          float wave = .5 + .5 * sin(s / 230. - uTime * .55) * cos(s / 610. + uTime * .21);
          return uK * (5. + 25. * wave) * head * tail;
        }`)
      .replace('#include <begin_vertex>', `vec3 transformed = aCenter + (position - aCenter) * ribbonR(aU * uLen); vPy = -transformed.y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vPy; uniform float uDark[8];`);
    // a soft fresnel rim so the edges read as glass
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float rim = pow(1. - abs(dot(normalize(vNormal), vec3(0., 0., 1.))), 2.2);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.24, .36, .55), rim * .5);
      gl_FragColor.a = clamp(gl_FragColor.a + rim * .3, 0., 1.);
      // quieter over the dark bands, where white text sits on top
      for (int i = 0; i < 4; i++) { if (vPy > uDark[i * 2] && vPy < uDark[i * 2 + 1]) { gl_FragColor.a *= .38; } }`);
  };
  const wireMat = new MeshBasicMaterial({ color: 0x7f9cc6, transparent: true, opacity: .7 });
  const nodeMat = new MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xbcd3f0, emissiveIntensity: .5, roughness: .2, clearcoat: 1 });
  const haloMat = new MeshBasicMaterial({ color: 0xbcd3f0, transparent: true, opacity: .25, depthWrite: false });

  const root = new Group(); scene.add(root);
  let startY = 0, tube = null, wires = [], nodes = [], len = 1, segs = 1, W = 1, Hh = 1, raf = 0, alive = true, t0 = performance.now(), viewTop = 0, stopsAt = [];

  // pts: [[x, y], ...] in page pixels (y down). stops: arc lengths of the four stops.
  function setPath(pts, stops) {
    root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    root.clear();
    startY = pts.length ? pts[0][1] : 0;
    const v = pts.map(([x, y], i) => new Vector3(x, -y, 40 * Math.sin(i / 7)));
    const curve = new CatmullRomCurve3(v, false, 'centripetal');
    len = curve.getLength();
    segs = Math.max(8, Math.ceil(len / 7));
    const R = 24, geo = new TubeGeometry(curve, segs, 1, R, false);
    // each ring of vertices shares its centre and its position along the tube
    const n = geo.attributes.position.count, cen = new Float32Array(n * 3), uu = new Float32Array(n), p = new Vector3();
    for (let i = 0; i <= segs; i++) {
      curve.getPointAt(i / segs, p);
      for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; cen.set([p.x, p.y, p.z], k * 3); uu[k] = i / segs; }
    }
    geo.setAttribute('aCenter', new Float32BufferAttribute(cen, 3));
    geo.setAttribute('aU', new Float32BufferAttribute(uu, 1));
    tube = new Mesh(geo, glass); tube.frustumCulled = false; root.add(tube);
    U.uLen.value = len;

    // two thin wires spiralling round the tube at different pitches
    const frames = curve.computeFrenetFrames(segs, false);
    wires = [[34, 140, 0], [46, 230, 2.2]].map(([a, pitch, ph]) => {
      const wp = [];
      for (let i = 0; i <= segs; i += 2) {
        const s = i / segs * len, t = s / pitch + ph;
        curve.getPointAt(i / segs, p);
        wp.push(p.clone().addScaledVector(frames.normals[i], a * Math.cos(t) * U.uK.value).addScaledVector(frames.binormals[i], a * Math.sin(t) * U.uK.value));
      }
      const g = new TubeGeometry(new CatmullRomCurve3(wp), Math.ceil(segs / 2), .9, 5, false);
      const m = new Mesh(g, wireMat); m.frustumCulled = false; root.add(m); return m;
    });
    // small glowing beads on the first wire at each stop
    stopsAt = stops.map(s => Math.min(1, s / len));
    nodes = stopsAt.map(u => {
      const g = new Group(), i = Math.round(u * segs), t = (u * len) / 140;
      curve.getPointAt(u, p);
      g.position.copy(p).addScaledVector(frames.normals[i], 34 * Math.cos(t) * U.uK.value).addScaledVector(frames.binormals[i], 34 * Math.sin(t) * U.uK.value);
      g.add(new Mesh(new SphereGeometry(5, 16, 12), nodeMat), new Mesh(new SphereGeometry(13, 16, 12), haloMat));
      g.scale.setScalar(0); root.add(g); return g;
    });
    // the wires and beads are only drawn as far as the tube
    wires.forEach(m => { m.userData.per = m.geometry.index.count / Math.ceil(segs / 2); });
    frame();
  }

  function size() {
    W = host.clientWidth; Hh = host.clientHeight;
    renderer.setSize(W, Hh, false);
  }
  size();
  const ro = new ResizeObserver(() => { size(); frame(); }); ro.observe(host);

  function frame() {
    if (raf || !alive) return;
    raf = requestAnimationFrame(draw);
  }
  function draw(now) {
    raf = 0;
    if (!alive || !tube) return;
    const r = opt.reveal ? opt.reveal() : len;      // revealed length in px
    viewTop = opt.viewTop ? opt.viewTop() : 0;      // page y of the window's top edge, in path coordinates
    cam.left = 0; cam.right = W; cam.top = -viewTop; cam.bottom = -viewTop - Hh; cam.updateProjectionMatrix();
    U.uReveal.value = r;
    if (!opt.still) U.uTime.value = (now - t0) / 1000;
    const f = Math.min(1, r / len);
    wires.forEach(m => m.geometry.setDrawRange(0, Math.floor(f * Math.ceil(segs / 2)) * m.userData.per));
    nodes.forEach((g, i) => { const on = f >= stopsAt[i]; const tgt = on ? 1 : 0; g.scale.setScalar(g.scale.x + (tgt - g.scale.x) * .15); if (opt.onStop) opt.onStop(i, on); });
    renderer.render(scene, cam);
    // keep breathing while the ribbon is on screen; scrolling wakes it again
    if (!opt.still && !document.hidden && viewTop + Hh > startY - 60) frame();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) frame(); });

  return {
    setPath, frame,
    setScale(k) { U.uK.value = k; },
    setDark(bands) { const a = [0, 0, 0, 0, 0, 0, 0, 0]; bands.slice(0, 4).forEach(([t, b], i) => { a[i * 2] = t; a[i * 2 + 1] = b; }); U.uDark.value = a; },
    destroy() { alive = false; ro.disconnect(); renderer.dispose(); cv.remove(); }
  };
}
