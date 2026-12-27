// =====================================================================
// Lab badge on a lanyard: a verlet rope you can grab, swing and throw.
// The badge spins in 3D when flung and settles face-forward.
// =====================================================================
import { reduced, sound } from './common.js';
import { ramp } from './heat.js';

const box = document.getElementById('lanyard');
const badge = document.getElementById('badge');
if (box && badge) {
  const cvs = box.querySelector('canvas'), c = cvs.getContext('2d');
  const SEG = 16, N = 15, BW = 250, HOLE_Y = 14;
  let W = 0, H = 0, dpr = 1, ax = 0, ay = -60;
  let pts = [];
  let ry = 0, wy = 0, ang = 0, wa = 0;
  let drag = null, sleeping = true, calm = 0, raf = 0, started = false;

  function size() {
    dpr = Math.min(devicePixelRatio, 2);
    W = box.clientWidth; H = box.clientHeight;
    cvs.width = W * dpr; cvs.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    ax = W * 0.5;
    if (!pts.length) {
      if (reduced) { reset(true); started = true; }
      else pts = Array.from({ length: N }, () => ({ x: ax, y: ay, px: ax, py: ay }));
    }
    if (started) { sleeping = true; wake(); } else badge.style.visibility = 'hidden';
  }
  function reset() {
    pts = Array.from({ length: N }, (_, i) => ({ x: ax, y: ay + i * SEG, px: ax, py: ay + i * SEG }));
    for (let k = 0; k < 200; k++) step(1 / 60); // settle quietly
  }
  new ResizeObserver(size).observe(box);

  // start the drop when the section first scrolls into view
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; wake(); } }, { threshold: 0.3 }).observe(box);

  function step(dt) {
    const g = 2200 * dt * dt;
    for (let i = 1; i < N; i++) {
      const p = pts[i];
      if (drag && i === N - 1) continue;
      const vx = (p.x - p.px) * 0.992, vy = (p.y - p.py) * 0.992;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + g * (i === N - 1 ? 1.4 : 1);
    }
    for (let it = 0; it < 24; it++) {
      pts[0].x = ax; pts[0].y = ay;
      for (let i = 1; i < N; i++) {
        const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d <= SEG) continue; // a rope pulls but never pushes
        const diff = (d - SEG) / d;
        const wa_ = i === 1 ? 0 : (drag && i === N - 1 ? 1 : 0.5), wb = 1 - wa_;
        if (i === N - 1 && drag) { a.x += dx * diff; a.y += dy * diff; continue; }
        a.x += dx * diff * wa_; a.y += dy * diff * wa_;
        b.x -= dx * diff * wb; b.y -= dy * diff * wb;
      }
      const e = pts[N - 1];
      e.x = Math.min(W - BW * 0.3, Math.max(BW * 0.3, e.x));
    }
  }

  function draw(now) {
    c.clearRect(0, 0, W, H);
    // strap
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = '#eef1ff'; c.lineWidth = 15;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    c.strokeStyle = '#ffcc3d'; c.lineWidth = 1.5; c.setLineDash([5, 5]);
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); c.setLineDash([]);
    // clip
    const e = pts[N - 1], q = pts[N - 2];
    const a = Math.atan2(e.x - q.x, e.y - q.y);
    c.save(); c.translate(e.x, e.y); c.rotate(-a);
    c.fillStyle = '#d6d9df'; c.strokeStyle = '#eef1ff'; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(-11, -8, 22, 20, 4); c.fill(); c.stroke();
    c.restore();

    // badge hangs from the last point; its swing lags the strap a little
    const target = -a;
    wa += (target - ang) * 0.12; wa *= 0.78; ang += wa;
    const vx = e.x - e.px;
    if (Math.abs(vx) > 6) wy += vx * 0.09;
    wy += ((Math.round(ry / 360) * 360) - ry) * 0.012; wy *= 0.94; ry += wy;
    badge.style.transform = `translate(${e.x - BW / 2}px, ${e.y - HOLE_Y + 6}px) rotate(${ang}rad) rotateY(${ry}deg)`;
    badge.style.transformOrigin = `${BW / 2}px ${HOLE_Y}px`;
  }

  let prev = 0, acc = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - (prev || now)) / 1000); prev = now; acc += dt;
    while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; }
    draw(now);
    const e = pts[N - 1], speed = Math.hypot(e.x - e.px, e.y - e.py) + Math.abs(wy) + Math.abs(wa) * 20;
    calm = speed < 0.05 && !drag ? calm + 1 : 0;
    if (calm > 90) { sleeping = true; return; }
    raf = requestAnimationFrame(loop);
  }
  function wake() {
    if (!started) return;
    badge.style.visibility = '';
    if (sleeping) { sleeping = false; calm = 0; prev = 0; raf = requestAnimationFrame(loop); }
  }

  // grabbing
  let gx = 0, gy = 0, last = [];
  badge.addEventListener('pointerdown', e => {
    e.preventDefault(); badge.setPointerCapture(e.pointerId);
    const r = box.getBoundingClientRect(), p = pts[N - 1];
    gx = e.clientX - r.left - p.x; gy = e.clientY - r.top - p.y;
    drag = true; last = []; started = true; wake();
    sound.click(sound.thetaAt(e.clientX), 0.7);
  });
  badge.addEventListener('pointermove', e => {
    if (!drag) return;
    const r = box.getBoundingClientRect(), p = pts[N - 1];
    p.px = p.x; p.py = p.y;
    p.x = e.clientX - r.left - gx; p.y = Math.max(ay + 20, e.clientY - r.top - gy);
    last.push({ x: p.x, y: p.y, t: performance.now() }); if (last.length > 5) last.shift();
  });
  const drop = () => {
    if (!drag) return; drag = false;
    const p = pts[N - 1];
    if (last.length > 1) { // throw: carry the hand's velocity into the rope
      const a = last[0], b = last[last.length - 1], ms = Math.max(8, b.t - a.t);
      p.px = p.x - (b.x - a.x) / ms * 8; p.py = p.y - (b.y - a.y) / ms * 8;
    }
    wake();
  };
  badge.addEventListener('pointerup', drop); badge.addEventListener('pointercancel', drop);
  badge.addEventListener('dblclick', () => { wy += 26; wake(); });
}

// The badge photo as a thermal camera would see it, with a switch back to visible light.
const photo = document.querySelector('#badge img');
if (photo) {
  const visibleSrc = photo.src; let thermalSrc = null;
  const make = () => {
    const w = photo.naturalWidth, h = photo.naturalHeight; if (!w) return;
    const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = cv.getContext('2d');
    c.drawImage(photo, 0, 0); const img = c.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
      const skin = Math.max(0, Math.min(1, (d[i] - d[i + 2]) / 90)); // warm tones read as body heat
      const [r, g, b] = ramp(Math.min(1, 0.08 + l * 0.5 + skin * 0.45));
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    c.putImageData(img, 0, 0); thermalSrc = cv.toDataURL('image/jpeg', 0.86); photo.src = thermalSrc;
  };
  if (photo.complete) make(); else photo.addEventListener('load', make, { once: true });
  document.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b === btn));
    photo.src = btn.dataset.view === 'thermal' && thermalSrc ? thermalSrc : visibleSrc;
  }));
}
