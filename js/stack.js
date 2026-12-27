// =====================================================================
// Stack: a parts bin. Every skill is a physical part poured in with
// gravity. Grab and throw them, shake the bin, or tilt your phone.
// Collisions click from where they happen when sound is on.
// =====================================================================
import { ramp } from './heat.js';
import { STACK } from './data.js';
import { reduced, sound } from './common.js';

const bin = document.getElementById('bin');
if (bin && window.Matter && !reduced) start();

async function start() {
  document.documentElement.classList.add('has-bin');
  const { Engine, Bodies, Body, Composite, Query, Constraint, Events } = Matter;
  const cvs = bin.querySelector('canvas'), c = cvs.getContext('2d');
  const hint = bin.querySelector('.bin-hint');
  const engine = Engine.create(); engine.gravity.scale = 0.0012;
  const world = engine.world;
  let W = 0, H = 0, dpr = 1, walls = [], parts = [], queue = [], scale = 1, grab = null, hover = null, poured = false, visible = false;
  await document.fonts.load('700 15px "Courier Prime"').catch(() => {});

  const font = px => `700 ${px}px "Courier Prime", "Courier New", monospace`;
  function size() {
    dpr = Math.min(devicePixelRatio, 2); W = cvs.clientWidth; H = cvs.clientHeight;
    cvs.width = W * dpr; cvs.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    Composite.remove(world, walls);
    const t = 200;
    walls = [
      Bodies.rectangle(W / 2, H + t / 2, W * 3, t, { isStatic: true }),
      Bodies.rectangle(-t / 2, H / 2 - 600, t, H * 3 + 1200, { isStatic: true }),
      Bodies.rectangle(W + t / 2, H / 2 - 600, t, H * 3 + 1200, { isStatic: true }),
      Bodies.rectangle(W / 2, -1400, W * 3, t, { isStatic: true }),
    ];
    Composite.add(world, walls);
    parts.forEach(b => { if (b.position.x > W) Body.setPosition(b, { x: W - 40, y: b.position.y }); });
  }
  new ResizeObserver(size).observe(cvs); size();

  // size parts so a full bin fills about half the space, whatever the screen
  function fitScale(items) {
    c.font = font(15); const area = items.reduce((s, t) => s + (c.measureText(t).width + 24) * 34, 0);
    return Math.max(0.6, Math.min(1.1, Math.sqrt((W * H * 0.3) / area)));
  }
  function pour(cat) {
    Composite.remove(world, parts); parts = []; queue = [];
    const items = cat === 'all' ? Object.values(STACK).flat() : STACK[cat];
    scale = fitScale(items);
    queue = items.map(t => ({ t, cat: cat === 'all' ? Object.keys(STACK).find(k => STACK[k].includes(t)) : cat })).sort(() => Math.random() - 0.5);
  }
  function spawn({ t, cat }) {
    const fs = 15 * scale; c.font = font(fs);
    const w = c.measureText(t).width + 24 * scale, h = 34 * scale;
    const b = Bodies.rectangle(w / 2 + Math.random() * Math.max(1, W - w), -h - Math.random() * 80, w, h, {
      chamfer: { radius: 3 }, restitution: 0.25, friction: 0.4, frictionAir: 0.012, density: 0.002, angle: (Math.random() - 0.5) * 0.9,
    });
    b.label = t; b.cat = cat; b.w = w; b.h = h; b.fs = fs;
    Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.2);
    parts.push(b); Composite.add(world, b);
  }

  // pointer: grab and throw
  const at = e => { const r = cvs.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const hitTest = p => Query.point(parts, p)[0] || null;
  cvs.addEventListener('touchstart', e => { const t = e.touches[0]; if (t && hitTest(at(t))) e.preventDefault(); }, { passive: false });
  cvs.addEventListener('pointerdown', e => {
    const p = at(e), b = hitTest(p); if (!b) return;
    grab = Constraint.create({ pointA: p, bodyB: b, pointB: { x: p.x - b.position.x, y: p.y - b.position.y }, angleB: b.angle, stiffness: 0.18, damping: 0.08, length: 0 });
    Composite.add(world, grab); cvs.setPointerCapture(e.pointerId);
    if (hint) hint.style.opacity = 0;
    sound.click(sound.thetaAt(e.clientX), 0.7);
  });
  cvs.addEventListener('pointermove', e => {
    const p = at(e);
    if (grab) grab.pointA = p;
    else if (e.pointerType === 'mouse') { hover = hitTest(p); cvs.style.cursor = hover ? 'grab' : 'default'; }
  });
  const release = () => { if (grab) { Composite.remove(world, grab); grab = null; } };
  cvs.addEventListener('pointerup', release); cvs.addEventListener('pointercancel', release);

  // collisions click from where they happen
  let lastSnd = 0;
  Events.on(engine, 'collisionStart', ev => {
    const now = performance.now(); if (!sound.on || now - lastSnd < 40) return;
    for (const pr of ev.pairs) {
      const a = pr.bodyA, b = pr.bodyB, v = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      if (v > 3) { lastSnd = now; const r = cvs.getBoundingClientRect(); sound.click(sound.thetaAt(r.left + pr.collision.supports[0]?.x || W / 2), Math.min(1, v / 14) * 0.6); break; }
    }
  });

  // filters
  const btns = [...document.querySelectorAll('.filters [data-cat]')];
  btns.forEach(b => b.addEventListener('click', () => { btns.forEach(x => x.setAttribute('aria-pressed', x === b)); pour(b.dataset.cat); }));
  const shake = () => {
    parts.forEach(b => { Body.setVelocity(b, { x: (Math.random() - 0.5) * 18, y: -10 - Math.random() * 14 }); Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.5); });
  };
  bin.querySelector('[data-shake]').addEventListener('click', shake);
  addEventListener('kt:overclock', shake);
  // tilt (phones). iOS asks permission first.
  const tiltBtn = bin.querySelector('[data-tilt]');
  if ('DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches) {
    tiltBtn.hidden = false;
    const onTilt = e => {
      if (e.gamma == null) return;
      engine.gravity.x = Math.max(-1, Math.min(1, Math.sin(e.gamma * Math.PI / 180) * 1.6));
      engine.gravity.y = Math.max(-1, Math.min(1, Math.sin(e.beta * Math.PI / 180) * 1.3));
    };
    tiltBtn.addEventListener('click', async () => {
      try { if (typeof DeviceOrientationEvent.requestPermission === 'function' && await DeviceOrientationEvent.requestPermission() !== 'granted') return; } catch { return; }
      addEventListener('deviceorientation', onTilt); tiltBtn.textContent = 'Tilt on'; tiltBtn.disabled = true;
    });
  }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !poured) { poured = true; pour('all'); }
    if (visible) requestAnimationFrame(frame);
  }, { threshold: 0.25 }).observe(bin);

  let lastSpawn = 0, prev = performance.now();
  function frame(now) {
    if (queue.length && now - lastSpawn > 38) { spawn(queue.shift()); lastSpawn = now; }
    const dt = Math.min(1000 / 60, now - prev); prev = now;
    Engine.update(engine, dt);
    c.clearRect(0, 0, W, H);
    for (const b of parts) {
      if (b.position.y > H + 300) Body.setPosition(b, { x: W / 2, y: -60 });
      const on = (grab && grab.bodyB === b) || hover === b;
      const sp = Math.hypot(b.velocity.x, b.velocity.y) + Math.abs(b.angularVelocity) * 20;
      b.t = Math.max((b.t || 0.9) * 0.975, Math.min(1, Math.max(0, sp - 1.5) / 14), on ? 0.66 : 0);
      const hot = b.t > 0.08, [hr, hg, hb] = ramp(0.12 + b.t * 0.88);
      c.save(); c.translate(b.position.x, b.position.y); c.rotate(b.angle);
      c.beginPath(); c.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 3);
      c.fillStyle = hot ? `rgb(${hr},${hg},${hb})` : '#111a4a'; c.fill();
      c.lineWidth = 1.3; c.strokeStyle = hot ? `rgb(${hr},${hg},${hb})` : 'rgba(238,241,255,.7)'; c.stroke();
      c.fillStyle = hot && b.t > 0.3 ? '#0a1033' : '#eef1ff'; c.font = font(b.fs); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(b.label, 0, 1);
      c.restore();
    }
    if (visible && !document.hidden) requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) { prev = performance.now(); requestAnimationFrame(frame); } });
}
