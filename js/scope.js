// =====================================================================
// Experience: an oscilloscope that morphs to a different trace for
// whichever role is in view. Research shows two ears, app work a clean
// digital square, the chatbot role a burst of speech.
// =====================================================================
import { reduced, sound } from './common.js';
import { heat } from './heat.js';

const cvs = document.getElementById('scope');
const roles = [...document.querySelectorAll('.role')];
if (cvs && roles.length) {
  const c = cvs.getContext('2d');
  const sName = document.getElementById('s-name'), sDt = document.getElementById('s-dt'), sWhen = document.getElementById('s-when');
  let W = 0, H = 0, dpr = 1;
  function size() { dpr = Math.min(devicePixelRatio, 2); W = cvs.clientWidth; H = cvs.clientHeight; cvs.width = W * dpr; cvs.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); }
  new ResizeObserver(size).observe(cvs); size();

  const months = el => {
    const parse = s => s === 'now' ? new Date() : new Date(+s.slice(0, 4), +s.slice(5, 7) - 1);
    const a = parse(el.dataset.start), b = parse(el.dataset.end);
    return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1;
  };
  const WAVES = {
    ears: (x, t) => [Math.sin(2 * Math.PI * (3 * x - t * 0.6)) * 0.62, Math.sin(2 * Math.PI * (3 * x - t * 0.6) - 0.9 - Math.sin(t * 0.7) * 0.6) * 0.62],
    square: (x, t) => { let s = 0; for (let k = 1; k <= 13; k += 2) s += Math.sin(2 * Math.PI * k * (2.5 * x - t * 0.4)) / k; return [s * 0.78, 0]; },
    speech: (x, t) => {
      const env = Math.pow(Math.abs(Math.sin(Math.PI * (2.2 * x - t * 0.5))), 2.2) * (0.55 + 0.45 * Math.sin(5.1 * x + t));
      const carrier = Math.sin(2 * Math.PI * 31 * x + t * 7) * 0.6 + Math.sin(2 * Math.PI * 47 * x - t * 5) * 0.4;
      return [env * carrier * 0.85, 0];
    },
  };
  const weights = roles.map((_, i) => (i ? 0 : 1));
  const history = []; let lastSweep = 0;
  let active = -1, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) requestAnimationFrame(frame); }).observe(cvs);

  function frame(now) {
    const t = reduced ? 0 : now / 1000;
    // which role sits nearest the reading line?
    const line = innerHeight * 0.45;
    const target = roles.map(r => { const b = r.getBoundingClientRect(); return b.top < line && b.bottom > line ? 1 : 0; });
    if (!target.some(Boolean)) target[roles[0].getBoundingClientRect().top > line ? 0 : roles.length - 1] = 1;
    target.forEach((v, i) => { weights[i] += (v - weights[i]) * (reduced ? 1 : 0.08); });
    const top = target.indexOf(1);
    if (top !== active) {
      active = top; const r = roles[top];
      sName.textContent = r.dataset.name; sDt.textContent = `${months(r)} mo`; sWhen.textContent = r.querySelector('time').textContent;
      sound.click(-0.6, 0.5);
    }

    c.fillStyle = '#080d2b'; c.fillRect(0, 0, W, H);
    // graticule: 10 x 8 divisions
    c.lineWidth = 1;
    for (let i = 0; i <= 10; i++) { const x = Math.round(i * W / 10) + 0.5; c.strokeStyle = i === 5 ? 'rgba(238,241,255,.2)' : 'rgba(238,241,255,.08)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let j = 0; j <= 8; j++) { const y = Math.round(j * H / 8) + 0.5; c.strokeStyle = j === 4 ? 'rgba(238,241,255,.2)' : 'rgba(238,241,255,.08)'; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.fillStyle = '#8d97c9'; c.font = '12px "Courier Prime", monospace';
    c.textAlign = 'left'; c.fillText('500 mV/div', 10, 18);
    c.textAlign = 'right'; c.fillText('2 ms/div', W - 10, 18);
    // trigger arrow
    c.fillStyle = '#ffcc3d'; c.beginPath(); c.moveTo(0, H / 2 - 6); c.lineTo(8, H / 2); c.lineTo(0, H / 2 + 6); c.fill();

    const kinds = roles.map(r => WAVES[r.dataset.wave] || WAVES.square);
    const n = Math.max(120, Math.floor(W / 2));
    // waterfall: older sweeps recede up and back, cooling as they go
    const sweep = []; for (let q = 0; q <= 90; q++) { const x = q / 90; let y = 0; kinds.forEach((f, i) => { if (weights[i] > 0.001) y += f(x, t)[0] * weights[i]; }); sweep.push(y); }
    if (!reduced && now - lastSweep > 70) { history.unshift(sweep); lastSweep = now; if (history.length > 26) history.pop(); }
    for (let k = history.length - 1; k >= 1; k--) {
      const dpt = k / 26, sc = 1 - dpt * 0.5, ox = W * (1 - sc) / 2 + dpt * W * 0.1, oy = H * 0.62 - dpt * H * 0.5;
      c.strokeStyle = heat(0.5 - dpt * 0.38, 0.42 * (1 - dpt)); c.lineWidth = 1; c.beginPath();
      history[k].forEach((y, q) => { const px = ox + (q / 90) * W * sc, py = oy - y * H * 0.2 * sc; q ? c.lineTo(px, py) : c.moveTo(px, py); });
      c.stroke();
    }
    for (const ch of [1, 0]) {
      const w2 = weights.reduce((s, w, i) => s + (roles[i].dataset.wave === 'ears' ? w : 0), 0);
      if (ch === 1 && w2 < 0.02) continue;
      c.strokeStyle = ch ? `rgba(25,195,214,${w2})` : '#ffcc3d';
      c.lineWidth = ch ? 1.6 : 2.4; c.lineJoin = 'round'; c.shadowColor = ch ? '#19c3d6' : '#ff6b1a'; c.shadowBlur = 10;
      c.beginPath();
      for (let s = 0; s <= n; s++) {
        const x = s / n; let y = 0;
        kinds.forEach((f, i) => { if (weights[i] > 0.001) y += f(x, t)[ch] * weights[i]; });
        const py = H * 0.62 - y * H * 0.3;
        s ? c.lineTo(x * W, py) : c.moveTo(x * W, py);
      }
      c.stroke(); c.shadowBlur = 0;
    }
    if (visible && !document.hidden) requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) requestAnimationFrame(frame); });
}
