// =====================================================================
// Binaural field: a top-down head, a sound source you drag around it,
// and the interaural time difference it produces (Woodworth's model).
// With sound on, each click reaches one ear before the other for real.
// =====================================================================
import { heat } from './heat.js';
import { sound, itd, reduced } from './common.js';

const field = document.getElementById('ear-field');
const cvs = document.getElementById('ear-canvas');
if (field && cvs) {
  const c = cvs.getContext('2d');
  const rItd = document.getElementById('r-itd'), rAz = document.getElementById('r-az'), rNote = document.getElementById('r-note');
  const big = document.querySelector('[data-sound-big]');
  if (big) {
    big.addEventListener('click', () => sound.toggle());
    sound.subscribe(on => { big.textContent = on ? 'Turn sound off' : 'Turn sound on'; });
  }

  let W = 0, H = 0, dpr = 1;
  function size() {
    dpr = Math.min(devicePixelRatio, 2);
    W = cvs.clientWidth; H = cvs.clientHeight;
    cvs.width = W * dpr; cvs.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  new ResizeObserver(size).observe(cvs); size();

  // source position in polar coordinates around the head (radius in "head radii")
  let theta = 0.85, rad = 3.2, lastInput = 0, visible = false;
  const waves = []; // emitted wavefronts: { t0 }
  const flashes = [0, 0]; // last time each ear "heard" something
  let nextClick = 0;

  const geo = () => {
    const panel = H * 0.24, cx = W / 2, cy = (H - panel) * 0.54, hr = Math.min(W, H - panel) * 0.075;
    return { panel, cx, cy, hr };
  };
  function setFromPoint(x, y) {
    const { cx, cy, hr } = geo();
    const dx = x - cx, dy = y - cy;
    theta = Math.atan2(dx, -dy);
    rad = Math.max(1.8, Math.min(Math.hypot(dx, dy) / hr, 5.4));
    lastInput = performance.now();
  }
  let dragging = false;
  field.addEventListener('pointerdown', e => {
    const r = cvs.getBoundingClientRect(); if (e.clientY > r.bottom) return;
    dragging = true; field.setPointerCapture(e.pointerId); setFromPoint(e.clientX - r.left, e.clientY - r.top);
  });
  field.addEventListener('pointermove', e => { if (!dragging) return; const r = cvs.getBoundingClientRect(); setFromPoint(e.clientX - r.left, e.clientY - r.top); });
  field.addEventListener('pointerup', () => { dragging = false; });
  field.addEventListener('keydown', e => {
    const step = Math.PI / 36;
    if (e.key === 'ArrowLeft') theta -= step; else if (e.key === 'ArrowRight') theta += step;
    else if (e.key === 'ArrowUp') rad = Math.min(5.4, rad + 0.2); else if (e.key === 'ArrowDown') rad = Math.max(1.8, rad - 0.2);
    else return;
    e.preventDefault(); lastInput = performance.now();
  });

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) requestAnimationFrame(frame); }, { threshold: 0.15 }).observe(field);

  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) { prev = performance.now(); requestAnimationFrame(frame); } });
  const SLOW = 0.0011; // visual wave speed: head radii per ms (sound slowed ~4000x so you can see it)
  let prev = performance.now();
  function frame(now) {
    const dt = now - prev; prev = now;
    if (!reduced && now - lastInput > 3500 && !dragging) theta += dt * 0.00028;

    const { panel, cx, cy, hr } = geo();
    const az = Math.atan2(Math.sin(theta), Math.cos(theta));
    const d = itd(az), us = Math.round(d * 1e6);
    const deg = Math.round(az * 180 / Math.PI);
    rItd.textContent = `${us > 0 ? '+' : ''}${us}`;
    rAz.textContent = `${Math.abs(deg)}° ${deg === 0 ? 'ahead' : deg > 0 ? 'right' : 'left'}`;
    const behind = Math.abs(az) > Math.PI / 2 + 0.05;
    rNote.textContent = behind ? 'Behind you, yet the delay matches a spot in front: the cone of confusion.' : '';
    rNote.className = behind ? 'warn' : '';

    // emit a click on a steady beat
    if (now > nextClick) {
      nextClick = now + 520;
      waves.push({ t0: now, sx: Math.sin(theta) * rad, sy: -Math.cos(theta) * rad });
      if (waves.length > 6) waves.shift();
      sound.click(az, 0.9);
    }

    c.clearRect(0, 0, W, H);
    // polar grid
    c.lineWidth = 1;
    for (let k = 1; k <= 5; k++) { c.strokeStyle = k % 2 ? 'rgba(238,241,255,.08)' : 'rgba(238,241,255,.13)'; c.beginPath(); c.arc(cx, cy, hr * k * 1.1, 0, Math.PI * 2); c.stroke(); }
    for (let a = 0; a < 12; a++) {
      const ang = a * Math.PI / 6; c.strokeStyle = 'rgba(238,241,255,.06)';
      c.beginPath(); c.moveTo(cx + Math.sin(ang) * hr * 1.3, cy - Math.cos(ang) * hr * 1.3); c.lineTo(cx + Math.sin(ang) * hr * 5.6, cy - Math.cos(ang) * hr * 5.6); c.stroke();
    }
    c.fillStyle = '#8d97c9'; c.font = '13px "Courier Prime", monospace'; c.textAlign = 'center';
    c.fillText('front', cx, cy - hr * 5.85);
    // the median plane: where both ears hear it at once
    c.setLineDash([4, 6]); c.strokeStyle = 'rgba(238,241,255,.2)'; c.beginPath(); c.moveTo(cx, cy - hr * 5.6); c.lineTo(cx, cy + hr * 5.6); c.stroke(); c.setLineDash([]);

    const sx = cx + Math.sin(theta) * rad * hr, sy = cy - Math.cos(theta) * rad * hr;
    const ears = [[cx - hr, cy], [cx + hr, cy]];

    // wavefronts expanding from where each click was made; ears flash when a front reaches them
    c.lineWidth = 1.5;
    waves.forEach(wv => {
      const r = (now - wv.t0) * SLOW * hr * 6;
      const ox = cx + wv.sx * hr, oy = cy + wv.sy * hr;
      const alpha = Math.max(0, 1 - r / (hr * 9));
      if (alpha <= 0) return;
      c.strokeStyle = heat(0.35 + alpha * 0.6, alpha * 0.9); c.beginPath(); c.arc(ox, oy, r, 0, Math.PI * 2); c.stroke();
      ears.forEach(([ex, ey], i) => { const dist = Math.hypot(ex - ox, ey - oy); if (Math.abs(dist - r) < hr * 0.35) flashes[i] = now; });
    });

    // head, nose, ears
    c.fillStyle = '#111a4a'; c.strokeStyle = '#eef1ff'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(cx - hr * 0.22, cy - hr * 0.95); c.lineTo(cx, cy - hr * 1.32); c.lineTo(cx + hr * 0.22, cy - hr * 0.95); c.fill(); c.stroke();
    c.beginPath(); c.arc(cx, cy, hr, 0, Math.PI * 2); c.fill(); c.stroke();
    ears.forEach(([ex, ey], i) => {
      const hot = Math.max(0, 1 - (now - flashes[i]) / 260);
      c.fillStyle = hot > 0 ? heat(0.55 + hot * 0.45, 0.4 + hot * 0.6) : '#111a4a';
      c.beginPath(); c.ellipse(ex + (i ? 3 : -3), ey, hr * 0.2, hr * 0.38, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    });
    c.fillStyle = '#eef1ff'; c.font = '700 13px "Courier Prime", monospace';
    c.fillText('L', cx - hr * 1.55, cy + 4); c.fillText('R', cx + hr * 1.55, cy + 4);

    // source
    c.strokeStyle = '#ffcc3d'; c.lineWidth = 1; c.setLineDash([3, 5]);
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(sx, sy); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ffcc3d'; c.beginPath(); c.arc(sx, sy, 9, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,176,46,.35)'; c.lineWidth = 6; c.beginPath(); c.arc(sx, sy, 16, 0, Math.PI * 2); c.stroke();

    // waveform panel: the same click at each ear, one shifted by the ITD
    const py = H - panel, pl = 44, pw = W - pl - 20;
    c.fillStyle = '#0c1340'; c.fillRect(0, py, W, panel);
    c.strokeStyle = '#eef1ff'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, py + 0.5); c.lineTo(W, py + 0.5); c.stroke();
    const span = 0.0016, t0 = pl + pw * 0.3; // seconds across the panel; left of center = earlier
    const rows = [py + panel * 0.36, py + panel * 0.74];
    const lead = [d > 0 ? d : 0, d < 0 ? -d : 0];
    c.font = '700 13px "Courier Prime", monospace'; c.textAlign = 'left';
    rows.forEach((ry, i) => {
      c.fillStyle = '#eef1ff'; c.fillText(i ? 'R' : 'L', 16, ry + 4);
      c.strokeStyle = i === (d > 0 ? 1 : 0) && Math.abs(us) > 10 ? '#ffcc3d' : '#eef1ff'; c.lineWidth = 1.6;
      c.beginPath();
      for (let x = 0; x <= pw; x += 1.5) {
        const t = ((x + pl - t0) / pw) * span - lead[i];
        const y = Math.exp(-((t / 0.00006) ** 2)) * Math.cos(t * 2 * Math.PI * 4200) * panel * 0.16;
        x ? c.lineTo(pl + x, ry - y) : c.moveTo(pl + x, ry - y);
      }
      c.stroke();
    });
    // gap bracket
    if (Math.abs(us) > 10) {
      const xa = t0 + (lead[0] / span) * pw, xb = t0 + (lead[1] / span) * pw;
      c.strokeStyle = '#ffcc3d'; c.fillStyle = '#ffcc3d'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(xa, py + panel * 0.12); c.lineTo(xa, py + panel * 0.9); c.moveTo(xb, py + panel * 0.12); c.lineTo(xb, py + panel * 0.9); c.stroke();
      c.textAlign = 'center'; c.fillText(`${Math.abs(us)} µs`, (xa + xb) / 2, py + panel * 0.12 - 4 + 12);
    }

    if (visible && !document.hidden) requestAnimationFrame(frame);
  }
}
