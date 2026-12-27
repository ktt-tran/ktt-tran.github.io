// =====================================================================
// Home hero: a windowed IC package in three.js. It drops in, powers on
// (current runs from the pads into the die), turns when you drag it,
// and comes apart layer by layer as you scroll.
// =====================================================================
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, BoxGeometry, PlaneGeometry, TubeGeometry,
  MeshStandardMaterial, MeshBasicMaterial, RingGeometry, CanvasTexture, HemisphereLight, DirectionalLight, PointLight, Vector3, Color,
  QuadraticBezierCurve3, SRGBColorSpace, ACESFilmicToneMapping, DoubleSide,
  ShaderMaterial, DataTexture, RedFormat, LinearFilter, RepeatWrapping, Raycaster, Vector2, Plane,
} from '../assets/vendor/three.min.js';
import { reduced, sound } from './common.js';
import { ramp } from './heat.js';

const canvas = document.getElementById('die');
const stage = document.querySelector('.stage');
const heroCopy = document.querySelector('.hero-copy');
const hint = document.querySelector('.die-hint');
const labels = [...document.querySelectorAll('.lbl')];
const cap = document.querySelector('.cap');

function hasGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch { return false; }
}
if (!canvas || !hasGL()) document.documentElement.classList.add('no-gl');
else document.fonts.load('700 64px "Courier Prime"').catch(() => {}).finally(init);

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const SIGNAL = '#ffcc3d';

function init() {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch { document.documentElement.classList.add('no-gl'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new HemisphereLight(0xc9d2ff, 0x0a1033, 1.3));
  const key = new DirectionalLight(0xffffff, 2.0); key.position.set(4, 10, 6); scene.add(key);
  const rim = new DirectionalLight(0x19c3d6, 2.2); rim.position.set(-7, 3, -6); scene.add(rim);
  const warm = new PointLight(0xff6b1a, 0, 14, 1.6); warm.position.set(0, -0.2, 0); scene.add(warm);

  // ---------------- materials ----------------
  const epoxy = new MeshStandardMaterial({ color: 0x141c4a, roughness: 0.55, metalness: 0.1, emissive: new Color(0xff6b1a), emissiveIntensity: 0 });
  const well = new MeshStandardMaterial({ color: 0x0c1238, roughness: 0.8, side: DoubleSide });
  const metal = new MeshStandardMaterial({ color: 0xaab4e8, roughness: 0.25, metalness: 0.85, emissive: new Color(0xffcc3d), emissiveIntensity: 0 });
  const glass = new MeshStandardMaterial({ color: 0x1b2230, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.5, depthWrite: false });

  const root = new Group(); scene.add(root);         // spun by drag
  const chip = new Group(); root.add(chip);          // dropped in on load
  const L = { lid: new Group(), die: new Group(), frame: new Group(), base: new Group() };
  Object.values(L).forEach(g => chip.add(g));

  // ---------------- base + gull-wing pins ----------------
  const N = 12, PITCH = 0.27, S = 4;
  const base = new Mesh(new BoxGeometry(S, 0.26, S), epoxy); base.position.y = -0.13; L.base.add(base);
  const pinGeo = [new BoxGeometry(0.3, 0.05, 0.11), new BoxGeometry(0.05, 0.3, 0.11), new BoxGeometry(0.24, 0.05, 0.11)];
  const pinPos = [[0.15, -0.1, 0], [0.31, -0.23, 0], [0.42, -0.36, 0]];
  const pinSpots = [];
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < N; i++) {
      const off = (i - (N - 1) / 2) * PITCH;
      const pin = new Group();
      pinGeo.forEach((g, k) => { const m = new Mesh(g, metal); m.position.set(...pinPos[k]); pin.add(m); });
      const ang = side * Math.PI / 2;
      pin.rotation.y = -ang;
      const dir = new Vector3(Math.cos(ang), 0, Math.sin(ang)), tan = new Vector3(-Math.sin(ang), 0, Math.cos(ang));
      pin.position.copy(dir.clone().multiplyScalar(S / 2)).addScaledVector(tan, off);
      L.base.add(pin);
      pinSpots.push({ dir, tan, off, ang });
    }
  }

  // ---------------- leadframe + bond wires ----------------
  const paddle = new Mesh(new BoxGeometry(1.9, 0.03, 1.9), metal); paddle.position.y = 0.015; L.frame.add(paddle);
  const wires = [];
  pinSpots.forEach(({ dir, tan, off, ang }, i) => {
    const finger = new Mesh(new BoxGeometry(0.72, 0.025, 0.07), metal);
    finger.position.copy(dir.clone().multiplyScalar(1.6)).addScaledVector(tan, off * 0.86); finger.position.y = 0.013;
    finger.rotation.y = -ang; L.frame.add(finger);
    const a = dir.clone().multiplyScalar(0.62).addScaledVector(tan, off * 0.42); a.y = 0.13;
    const b = dir.clone().multiplyScalar(1.28).addScaledVector(tan, off * 0.86); b.y = 0.03;
    const c = a.clone().lerp(b, 0.45); c.y = 0.52;
    const mat = new MeshStandardMaterial({ color: 0x7f8bc4, roughness: 0.3, metalness: 0.8, emissive: new Color(SIGNAL), emissiveIntensity: 0 });
    const tube = new Mesh(new TubeGeometry(new QuadraticBezierCurve3(a, c, b), 16, 0.011, 5), mat);
    L.frame.add(tube);
    wires.push({ mat, theta: Math.atan2(dir.x, -dir.z), order: (side => side)(Math.floor(i / N)) * N + i % N });
  });

  // ---------------- the die: a procedural floorplan ----------------
  const D = 1024, dieBase = document.createElement('canvas'); dieBase.width = dieBase.height = D;
  const G = 512, dieGlow = document.createElement('canvas'); dieGlow.width = dieGlow.height = G;
  const traces = drawDie(dieBase.getContext('2d'), D);
  const glowCtx = dieGlow.getContext('2d');
  const dieTex = new CanvasTexture(dieBase); dieTex.colorSpace = SRGBColorSpace; dieTex.anisotropy = 4;
  const glowTex = new CanvasTexture(dieGlow); glowTex.colorSpace = SRGBColorSpace;
  const dieTop = new MeshStandardMaterial({ map: dieTex, emissiveMap: glowTex, emissive: 0xffffff, emissiveIntensity: 2.4, roughness: 0.32, metalness: 0.55 });
  const dieSide = new MeshStandardMaterial({ color: 0x8e95a2, roughness: 0.4, metalness: 0.6 });
  const die = new Mesh(new BoxGeometry(1.5, 0.08, 1.5), [dieSide, dieSide, dieTop, dieSide, dieSide, dieSide]);
  die.position.y = 0.07; L.die.add(die);
  const glow = new PointLight(0xffb347, 0, 5, 2); glow.position.set(0, 0.6, 0); L.die.add(glow);

  // ---------------- lid with a quartz window (like a UV-erasable EPROM) ----------------
  const W = 1.86, H = 0.36;
  const silk = document.createElement('canvas'); silk.width = silk.height = 1024;
  drawSilk(silk.getContext('2d'), 1024, W / S);
  const silkTex = new CanvasTexture(silk); silkTex.colorSpace = SRGBColorSpace; silkTex.anisotropy = 4;
  const lidTop = new MeshStandardMaterial({ map: silkTex, alphaTest: 0.5, roughness: 0.6, metalness: 0.05 });
  const lid = new Mesh(new BoxGeometry(S, H, S), [epoxy, epoxy, lidTop, epoxy, epoxy, epoxy]);
  lid.position.y = H / 2; L.lid.add(lid);
  for (let k = 0; k < 4; k++) {
    const wall = new Mesh(new PlaneGeometry(W, H), well);
    const ang = k * Math.PI / 2;
    wall.position.set(Math.sin(ang) * W / 2, H / 2, Math.cos(ang) * W / 2); wall.rotation.y = ang;
    L.lid.add(wall);
  }
  const pane = new Mesh(new PlaneGeometry(W, W), glass); pane.rotation.x = -Math.PI / 2; pane.position.y = H - 0.004; L.lid.add(pane);

  // ---------------- contact shadow and landing shockwave ----------------
  const shc = document.createElement('canvas'); shc.width = shc.height = 256;
  { const g = shc.getContext('2d'), rg = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    rg.addColorStop(0, 'rgba(3,5,20,.55)'); rg.addColorStop(0.55, 'rgba(3,5,20,.2)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256); }
  const shadow = new Mesh(new PlaneGeometry(7.2, 7.2), new MeshBasicMaterial({ map: new CanvasTexture(shc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.62; root.add(shadow);
  const shock = new Mesh(new RingGeometry(0.96, 1, 96), new MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0, depthWrite: false }));
  shock.rotation.x = -Math.PI / 2; shock.position.y = -0.6; root.add(shock);
  let shockAt = -1e9, boost = 0;

  // ---------------- the thermal board: a live heat simulation under the chip ----------------
  const GN = 128, SPAN = 28;                     // grid cells, world units covered
  let Hm = new Float32Array(GN * GN), Tm = new Float32Array(GN * GN);
  const heatBytes = new Uint8Array(GN * GN);
  const heatTex = new DataTexture(heatBytes, GN, GN, RedFormat); heatTex.magFilter = heatTex.minFilter = LinearFilter; heatTex.needsUpdate = true;
  const bc = document.createElement('canvas'); bc.width = bc.height = 512; drawBoard(bc.getContext('2d'), 512);
  const boardTex = new CanvasTexture(bc); boardTex.wrapS = boardTex.wrapT = RepeatWrapping;
  const stops = [0, 0.2, 0.42, 0.62, 0.8, 0.92, 1].map(t => ramp(t).map(v => (v / 255).toFixed(4)).join(','));
  const board = new Mesh(new PlaneGeometry(SPAN, SPAN), new ShaderMaterial({
    uniforms: { heat: { value: heatTex }, pcb: { value: boardTex } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      uniform sampler2D heat; uniform sampler2D pcb; varying vec2 vUv;
      vec3 ramp(float t){
        vec3 c0=vec3(${stops[0]}),c1=vec3(${stops[1]}),c2=vec3(${stops[2]}),c3=vec3(${stops[3]}),c4=vec3(${stops[4]}),c5=vec3(${stops[5]}),c6=vec3(${stops[6]});
        if(t<.2) return mix(c0,c1,t/.2); if(t<.42) return mix(c1,c2,(t-.2)/.22); if(t<.62) return mix(c2,c3,(t-.42)/.2);
        if(t<.8) return mix(c3,c4,(t-.62)/.18); if(t<.92) return mix(c4,c5,(t-.8)/.12); return mix(c5,c6,(t-.92)/.08);
      }
      void main(){
        float h = texture2D(heat, vUv).r;
        vec4 b = texture2D(pcb, vUv * 7.0);
        float t = clamp(h * (1. + b.r * .6 + b.g * .8) + b.r * .018 + b.g * .03, 0., 1.);
        vec3 col = ramp(t);
        float d = length(vUv - .5) * 2.;
        col = mix(col, vec3(${stops[0]}), smoothstep(.42, .95, d));
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  board.rotation.x = -Math.PI / 2; board.position.y = -0.64; scene.add(board);
  const toCell = (x, z) => [Math.round((x / SPAN + 0.5) * GN), Math.round((z / SPAN + 0.5) * GN)];
  function burst(x, z, amt, rad) {
    const [cx, cy] = toCell(x, z), r = Math.ceil(rad * 1.6);
    for (let y = cy - r; y <= cy + r; y++) for (let xx = cx - r; xx <= cx + r; xx++) {
      if (xx < 1 || y < 1 || xx >= GN - 1 || y >= GN - 1) continue;
      Hm[(GN - 1 - y) * GN + xx] += amt * Math.exp(-((xx - cx) ** 2 + (y - cy) ** 2) / (rad * rad));
    }
  }
  function diffuse(power) {
    burst(0, 0, 0.016 * power, 4.5);            // the chip dissipates power into the board
    for (let y = 1; y < GN - 1; y++) for (let x = 1, i = y * GN + 1; x < GN - 1; x++, i++) {
      Tm[i] = (Hm[i] + 0.22 * (Hm[i - 1] + Hm[i + 1] + Hm[i - GN] + Hm[i + GN] - 4 * Hm[i])) * 0.982;
    }
    [Hm, Tm] = [Tm, Hm];
  }
  // heat gun: wherever the pointer lands on the board
  const ray = new Raycaster(), ndc = new Vector2(), flat = new Plane(new Vector3(0, 1, 0), 0.64), hitPt = new Vector3();
  let gun = null, gunSpeed = 0, lastGun = null;
  addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(); if (e.clientY > r.bottom || e.clientY < r.top) { gun = null; return; }
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    flat.constant = -board.position.y;
    if (ray.ray.intersectPlane(flat, hitPt)) { if (lastGun) gunSpeed = Math.min(1, Math.hypot(hitPt.x - lastGun.x, hitPt.z - lastGun.z) * 2); gun = hitPt.clone(); lastGun = gun; }
  });
  document.addEventListener('pointerleave', () => { gun = null; });
  canvas.addEventListener('pointerdown', () => { if (gun) burst(gun.x, gun.z, 1.1, 4); });
  addEventListener('kt:overclock', () => { boost = 1; velY += 0.9; powerCycle(); shockAt = performance.now(); });

  // ---------------- interaction ----------------
  let rotY = -0.55, velY = 0, tiltX = 0, tiltZ = 0, dragging = false, moved = 0, lx = 0, ly = 0, hx = 0, hy = 0;
  canvas.addEventListener('pointerdown', e => {
    dragging = true; moved = 0; lx = e.clientX; ly = e.clientY;
    if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
  });
  addEventListener('pointermove', e => {
    hx = (e.clientX / innerWidth) * 2 - 1; hy = (e.clientY / innerHeight) * 2 - 1;
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    velY = dx * 0.006; rotY += dx * 0.009; tiltX = clamp(tiltX + dy * 0.004, -0.5, 0.6);
  });
  const release = () => {
    if (!dragging) return; dragging = false;
    if (moved < 6) powerCycle();
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') velY = -0.08; else if (e.key === 'ArrowRight') velY = 0.08;
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); powerCycle(); }
  });

  // ---------------- timeline: drop in, then power on ----------------
  const t0 = performance.now();
  let dropAt = reduced ? -1e9 : t0 + 250, powerAt = reduced ? -1e9 : t0 + 1250;
  let landed = reduced;
  function powerCycle() {
    powerAt = performance.now() + 120; velY += 0.12; burst(0, 0, 1.4, 9);
    wires.forEach(w => { w.mat.emissiveIntensity = 0; w.mat.color.set(0x7f8bc4); });
  }
  const pulses = Array.from({ length: 30 }, () => ({ tr: (Math.random() * traces.length) | 0, s: Math.random(), v: 0.25 + Math.random() * 0.5 }));
  let lastTick = -1;

  // ---------------- layout + render ----------------
  let w = 0, h = 0, mobile = false;
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight; mobile = w < 760;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { rootMargin: '100px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });

  const v = new Vector3(), cr = new Vector3(), right = new Vector3();
  let raf = 0, prev = performance.now(), frameNo = 0;
  function loop() { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;

    // scroll progress through the stage
    const r = stage.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    const k = smooth(p, 0.03, 0.2);
    const s1 = smooth(p, 0.14, 0.4), s2 = smooth(p, 0.32, 0.58), s4 = smooth(p, 0.52, 0.8);
    L.lid.position.y = 2.7 * s1; L.lid.rotation.x = -0.25 * s1 * (1 - s2 * 0.6);
    L.die.position.y = 1.35 * s2;
    L.base.position.y = -1.4 * s4;
    const spread = Math.max(s1, s2, s4);

    // drop in
    if (!landed) {
      const t = clamp((now - dropAt) / 900);
      chip.position.y = 7 * (1 - easeOutBounce(t)); chip.rotation.y = -1.2 * (1 - t);
      if (t >= 1) { landed = true; shockAt = now; burst(0, 0, 3, 10); sound.click(0, 1); }
    }
    // the shadow tightens as the chip falls toward it; the ring rolls out on impact
    const lift = Math.max(0, chip.position.y);
    shadow.scale.setScalar(1 + lift * 0.18); shadow.material.opacity = Math.max(0, 1 - lift / 7) * (1 - 0.6 * Math.max(0, L.base.position.y / -1.4));
    shadow.position.y = -0.62 + L.base.position.y;
    const st = clamp((now - shockAt) / 1100);
    shock.scale.setScalar(1.6 + st * 6); shock.material.opacity = st < 1 ? (1 - st) * 0.7 : 0; shock.position.y = shadow.position.y + 0.02;
    boost *= 0.985;

    // spin: inertia, idle drift, hover lean
    if (!dragging) { rotY += velY; velY *= 0.95 + boost * 0.04; if (!reduced && Math.abs(velY) < 0.002) rotY += dt * 0.18 * (1 - spread * 0.6); }
    root.rotation.y = rotY;
    const tx = dragging ? tiltX : tiltX * 0.97 + hy * 0.12 * 0.03, tz = -hx * 0.08;
    tiltX = tx; tiltZ += (tz - tiltZ) * 0.06;
    root.rotation.x = tiltX + 0.08 * spread; root.rotation.z = tiltZ;

    // heat: simulate, then let the chip's own temperature tint its materials
    const powered = clamp((now - powerAt) / 1400);
    if (gun) burst(gun.x, gun.z, 0.1 + gunSpeed * 0.35, 2.8);
    gunSpeed *= 0.9;
    diffuse(powered * (1 + boost * 4)); diffuse(powered * (1 + boost * 4));
    board.position.y = -0.64 + L.base.position.y;
    for (let i = 0; i < GN * GN; i++) heatBytes[i] = Math.min(255, (1 - Math.exp(-Hm[i] * 1.5)) * 255);
    heatTex.needsUpdate = true;
    const core = 1 - Math.exp(-Hm[(GN / 2) * GN + GN / 2] * 1.5);
    epoxy.emissiveIntensity = core * 0.18; metal.emissiveIntensity = core * 0.5; warm.intensity = Math.min(5, core * 10);

    // power: wires light in order around the package, then current runs through the die
    const pf = clamp((now - powerAt) / 1400);
    wires.forEach((wi, i) => {
      const on = clamp(pf * 1.5 - (i / wires.length) * 0.5) ;
      wi.mat.emissiveIntensity = on * 1.8; wi.mat.color.setRGB(0.5 + on * 0.5, 0.55 + on * 0.25, 0.77 - on * 0.5);
      if (on > 0 && on < 1 && i > lastTick && !reduced) { lastTick = i; if (i % 2 === 0) sound.click(wi.theta + rotY, 0.25); }
    });
    if (pf >= 1) lastTick = -1;
    glow.intensity = 6 * smooth(pf, 0.3, 1);
    // phones redraw the die's glow every other frame to save battery
    if (!mobile || (frameNo++ & 1) === 0) { drawGlow(glowCtx, G, traces, smooth(pf, 0.25, 1), reduced ? null : pulses, dt * (mobile ? 2 : 1) * (1 + boost * 5)); glowTex.needsUpdate = true; }

    // camera framing: chip sits right of the headline, then centers as it comes apart
    const aspect = w / h;
    const fit = (mobile ? 6.4 : 5.6) / (2 * Math.tan((camera.fov / 2) * Math.PI / 180) * Math.min(aspect, 1.25));
    const dist = Math.max(mobile ? 14 : 13.5, fit) * (1 + 0.14 * spread);
    const el = (34 - 8 * spread) * Math.PI / 180;
    const ty = 0.55 * spread;
    camera.position.set(0, ty + dist * Math.sin(el), dist * Math.cos(el));
    camera.lookAt(0, ty, 0);
    if (mobile) camera.setViewOffset(w, h, 0, h * (0.2 * (1 - k) + 0.05 * k), w, h);
    else camera.setViewOffset(w, h, -w * 0.22 * (1 - k), 0, w, h);
    camera.updateMatrixWorld();

    // hero copy fades as the chip takes over
    const fade = smooth(p, 0.02, 0.13);
    heroCopy.style.opacity = 1 - fade; heroCopy.style.visibility = fade > 0.98 ? 'hidden' : 'visible';
    heroCopy.style.translate = `0 ${-36 * fade}px`;
    if (hint) hint.style.opacity = 1 - fade;

    // labels: project each layer and pin a label to its left edge
    root.updateMatrixWorld(true);
    v.set(0, 0, 0).applyMatrix4(chip.matrixWorld).project(camera);
    const cx = (v.x + 1) / 2 * w;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    cr.set(0, 0, 0).applyMatrix4(chip.matrixWorld).addScaledVector(right, 2.7).project(camera);
    const radius = Math.abs((cr.x + 1) / 2 * w - cx);
    const layerY = [L.lid.position.y + 0.18, L.die.position.y + 0.1, 0.05, L.base.position.y - 0.12];
    const act = [s1 > 0.55, s2 > 0.55, s2 > 0.7, s4 > 0.55];
    let deepest = -1;
    labels.forEach((el, i) => {
      v.set(0, layerY[i], 0).applyMatrix4(chip.matrixWorld).project(camera);
      el.style.left = `${cx - radius - 30}px`; el.style.top = `${(1 - (v.y + 1) / 2) * h}px`;
      el.classList.toggle('on', act[i]);
      if (act[i]) deepest = i;
    });
    if (cap) {
      cap.classList.toggle('on', deepest >= 0 && p < 0.98);
      if (deepest >= 0 && cap.dataset.i !== String(deepest)) { cap.dataset.i = deepest; cap.innerHTML = labels[deepest].innerHTML; }
    }

    renderer.render(scene, camera);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  loop();
}

function easeOutBounce(x) {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}

// Floorplan: pad ring, four cores, a cache, and Manhattan routing from pads to blocks.
function drawDie(c, D) {
  const g = c.createLinearGradient(0, 0, D, D); g.addColorStop(0, '#9aa1ad'); g.addColorStop(1, '#c3c8d0');
  c.fillStyle = g; c.fillRect(0, 0, D, D);
  c.strokeStyle = '#6d7380'; c.lineWidth = 10; c.strokeRect(14, 14, D - 28, D - 28);
  const blocks = [
    { x: 0.2, y: 0.2, w: 0.26, h: 0.26 }, { x: 0.54, y: 0.2, w: 0.26, h: 0.26 },
    { x: 0.2, y: 0.54, w: 0.26, h: 0.26 }, { x: 0.54, y: 0.54, w: 0.26, h: 0.26 },
  ];
  // cores
  blocks.forEach(b => {
    c.fillStyle = '#7d8492'; c.fillRect(b.x * D, b.y * D, b.w * D, b.h * D);
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2;
    for (let i = 1; i < 10; i++) {
      c.beginPath(); c.moveTo(b.x * D + i * b.w * D / 10, b.y * D); c.lineTo(b.x * D + i * b.w * D / 10, (b.y + b.h) * D); c.stroke();
      c.beginPath(); c.moveTo(b.x * D, b.y * D + i * b.h * D / 10); c.lineTo((b.x + b.w) * D, b.y * D + i * b.h * D / 10); c.stroke();
    }
  });
  // cache strip through the middle
  c.fillStyle = '#a9afba'; c.fillRect(0.2 * D, 0.475 * D, 0.6 * D, 0.05 * D);
  c.strokeStyle = 'rgba(40,44,52,.35)'; c.lineWidth = 1.5;
  for (let x = 0.2 * D; x < 0.8 * D; x += 5) { c.beginPath(); c.moveTo(x, 0.475 * D); c.lineTo(x, 0.525 * D); c.stroke(); }
  // pads + traces (normalized coords)
  const traces = [], N = 12;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < N; i++) {
      const t = 0.12 + (i / (N - 1)) * 0.76;
      let pad, inward, turn;
      if (side === 0) { pad = [0.97, t]; inward = [0.88, t]; }
      if (side === 1) { pad = [1 - t, 0.97]; inward = [1 - t, 0.88]; }
      if (side === 2) { pad = [0.03, 1 - t]; inward = [0.12, 1 - t]; }
      if (side === 3) { pad = [t, 0.03]; inward = [t, 0.12]; }
      const b = blocks[((side + (i > 5 ? 1 : 0)) % 4)];
      const tx = clamp(inward[0], b.x, b.x + b.w), ty = clamp(inward[1], b.y, b.y + b.h);
      turn = side % 2 === 0 ? [inward[0], ty] : [tx, inward[1]];
      const end = side % 2 === 0 ? [clamp(inward[0], b.x, b.x + b.w), ty] : [tx, clamp(inward[1], b.y, b.y + b.h)];
      traces.push([pad, inward, turn, end]);
      c.fillStyle = '#e8eaee'; c.fillRect(pad[0] * D - 13, pad[1] * D - 13, 26, 26);
    }
  }
  // inter-core buses
  traces.push([[0.33, 0.46], [0.33, 0.54]], [[0.67, 0.46], [0.67, 0.54]], [[0.46, 0.33], [0.54, 0.33]], [[0.46, 0.67], [0.54, 0.67]]);
  c.strokeStyle = '#59606d'; c.lineWidth = 5; c.lineJoin = 'round';
  traces.forEach(tr => { c.beginPath(); tr.forEach(([x, y], j) => j ? c.lineTo(x * D, y * D) : c.moveTo(x * D, y * D)); c.stroke(); });
  // logo in the corner, like a real die mark
  c.fillStyle = 'rgba(255,255,255,.55)'; c.font = '700 34px "Courier Prime", monospace'; c.fillText('KT 2026', 0.21 * D, 0.865 * D);
  return traces.map(tr => { const segs = []; let len = 0; for (let j = 1; j < tr.length; j++) { const l = Math.hypot(tr[j][0] - tr[j - 1][0], tr[j][1] - tr[j - 1][1]); segs.push(l); len += l; } return { pts: tr, segs, len }; });
}
function pointAt(tr, f) {
  let d = f * tr.len;
  for (let j = 0; j < tr.segs.length; j++) {
    if (d <= tr.segs[j] || j === tr.segs.length - 1) { const u = tr.segs[j] ? Math.min(1, d / tr.segs[j]) : 0; const [a, b] = [tr.pts[j], tr.pts[j + 1]]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
    d -= tr.segs[j];
  }
  return tr.pts[tr.pts.length - 1];
}
function drawGlow(c, G, traces, on, pulses, dt) {
  c.fillStyle = '#000'; c.fillRect(0, 0, G, G);
  if (on <= 0) return;
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = `rgba(255,204,61,${0.6 * on})`; c.lineWidth = 3;
  traces.forEach((tr, i) => {
    const f = clamp(on * 1.6 - (i % 12) / 12 * 0.6);
    if (f <= 0) return;
    c.beginPath(); c.moveTo(tr.pts[0][0] * G, tr.pts[0][1] * G);
    const steps = 18; for (let s = 1; s <= steps; s++) { const [x, y] = pointAt(tr, f * s / steps); c.lineTo(x * G, y * G); }
    c.stroke();
  });
  if (!pulses || on < 1) return;
  c.strokeStyle = '#fff4d6'; c.lineWidth = 5;
  pulses.forEach(p => {
    p.s += p.v * dt; if (p.s > 1.15) { p.s = -0.1; p.tr = (Math.random() * traces.length) | 0; }
    const tr = traces[p.tr], a = clamp(p.s - 0.12), b = clamp(p.s);
    if (b <= a) return;
    c.beginPath(); for (let s = 0; s <= 6; s++) { const [x, y] = pointAt(tr, a + (b - a) * s / 6); s ? c.lineTo(x * G, y * G) : c.moveTo(x * G, y * G); } c.stroke();
  });
}
function drawSilk(c, S, wf) {
  c.fillStyle = '#141c4a'; c.fillRect(0, 0, S, S);
  const win = wf * S, x0 = (S - win) / 2;
  c.clearRect(x0, x0, win, win);
  c.fillStyle = '#eef1ff'; c.textAlign = 'center';
  c.font = '700 84px "Courier Prime", monospace'; c.fillText('KT-26CE', S / 2, 150);
  c.font = '400 34px "Courier Prime", monospace'; c.fillText('UNIVERSITY OF MARYLAND', S / 2, 210);
  c.fillText('BUILT FOR THE LOVE OF IT', S / 2, S - 180);
  c.fillStyle = '#ffcc3d'; c.fillText('COLLEGE PARK MD 2026', S / 2, S - 126);
  c.fillStyle = '#0a1033'; c.beginPath(); c.arc(90, 90, 26, 0, Math.PI * 2); c.fill();
}

// Board artwork for the heat shader: traces in red, pads/vias in green.
function drawBoard(c, S) {
  c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
  c.strokeStyle = '#f00'; c.lineCap = 'round'; c.lineJoin = 'round';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    let x = Math.round(rnd() * 16) * 32, y = Math.round(rnd() * 16) * 32;
    c.lineWidth = rnd() < 0.25 ? 9 : 4; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 4; k++) { if (k % 2) y += (rnd() < 0.5 ? -1 : 1) * Math.round(rnd() * 5 + 1) * 32; else x += (rnd() < 0.5 ? -1 : 1) * Math.round(rnd() * 5 + 1) * 32; c.lineTo(x, y); }
    c.stroke();
    c.fillStyle = '#0f0'; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill();
  }
}
