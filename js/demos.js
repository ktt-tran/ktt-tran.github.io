// =====================================================================
// Live demos inside the project datasheets. Each one takes a host
// element, builds itself, and returns a cleanup function.
// =====================================================================
import { heat } from './heat.js';
import { PROJECTS, ROLES, STACK, PAGES } from './data.js';
import { reduced, sound } from './common.js';

const SIGNAL = '#ffcc3d';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
function canvasIn(host, ratio) {
  const cvs = el('canvas'); host.append(cvs);
  const c = cvs.getContext('2d'); const s = { cvs, c, W: 0, H: 0 };
  const fit = () => { const dpr = Math.min(devicePixelRatio, 2); s.W = cvs.clientWidth; s.H = Math.round(s.W * ratio); cvs.style.height = s.H + 'px'; cvs.width = s.W * dpr; cvs.height = s.H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); s.onfit && s.onfit(); };
  s.ro = new ResizeObserver(fit); s.ro.observe(cvs);
  return s;
}
function head(host, title, note) { host.append(el('div', 'demo-head', `<b>${title}</b><span>${note}</span>`)); }
function loopWhile(alive, fn) { let prev = performance.now(); const go = now => { if (!alive()) return; fn(Math.min(0.05, (now - prev) / 1000), now); prev = now; requestAnimationFrame(go); }; requestAnimationFrame(go); }

// ---------------------------------------------------------------------
// En Route: Dijkstra over a city grid. Click anywhere to route there.
// ---------------------------------------------------------------------
function route(host) {
  head(host, 'Shortest path, live', 'Dijkstra on a city grid');
  const s = canvasIn(host, 0.6);
  const ro = el('div', 'readout', '<span>Settled <b data-n>0</b> nodes</span><span>Cost <b data-c>0</b></span><span data-msg>Click the map to pick a destination.</span>');
  const ctl = el('div', 'demo-ctl', '<button type="button" data-new>New city</button><button type="button" data-run>Run again</button>');
  host.append(ro, ctl);
  let alive = true, cols, rows, cell, cost, start, goal, order = [], prevOf, shown = 0, path = [], pathShown = 0;
  function city() {
    cols = s.W < 520 ? 26 : 42; rows = Math.round(cols * 0.6); cell = s.W / cols;
    cost = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const road = x % 4 === 0 || y % 4 === 0;
      cost[y * cols + x] = road ? (Math.random() < 0.08 ? Infinity : 1) : (Math.random() < 0.55 ? Infinity : 4);
    }
    start = { x: 0, y: 4 * Math.floor(rows / 8) }; goal = { x: cols - 1 - ((cols - 1) % 4), y: 4 };
    cost[start.y * cols + start.x] = 1; cost[goal.y * cols + goal.x] = 1;
    solve();
  }
  function solve() {
    const N = cols * rows, dist = new Float32Array(N).fill(Infinity), done = new Uint8Array(N); prevOf = new Int32Array(N).fill(-1);
    const heap = []; const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r = l + 1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const si = start.y * cols + start.x, gi = goal.y * cols + goal.x;
    dist[si] = 0; push(0, si); order = [];
    while (heap.length) {
      const [d, i] = pop(); if (done[i]) continue; done[i] = 1; order.push(i);
      if (i === gi) break;
      const x = i % cols, y = (i / cols) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const j = ny * cols + nx, nd = d + cost[j]; if (nd < dist[j]) { dist[j] = nd; prevOf[j] = i; push(nd, j); }
      }
    }
    path = []; if (done[gi]) for (let i = gi; i !== -1; i = prevOf[i]) path.unshift(i);
    shown = reduced ? order.length : 0; pathShown = reduced ? path.length : 0;
    ro.querySelector('[data-c]').textContent = path.length ? Math.round(dist[gi]) : 'none';
    ro.querySelector('[data-msg]').textContent = path.length ? 'Click the map to pick a destination.' : 'Walled in. Try another spot.';
  }
  s.onfit = () => { if (!cost || Math.abs(cell - s.W / cols) > 0.5) city(); };
  s.cvs.addEventListener('pointerdown', e => {
    const r = s.cvs.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / cell), y = Math.floor((e.clientY - r.top) / cell);
    if (x < 0 || y < 0 || x >= cols || y >= rows || cost[y * cols + x] === Infinity) return;
    goal = { x, y }; solve(); sound.click(sound.thetaAt(e.clientX), 0.8);
  });
  ctl.querySelector('[data-new]').onclick = city;
  ctl.querySelector('[data-run]').onclick = solve;
  loopWhile(() => alive, () => {
    const { c, W, H } = s; if (!cost) return;
    shown = Math.min(order.length, shown + 14);
    if (shown >= order.length) pathShown = Math.min(path.length, pathShown + 1.2);
    ro.querySelector('[data-n]').textContent = Math.floor(shown);
    c.clearRect(0, 0, W, H);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const v = cost[y * cols + x];
      c.fillStyle = v === Infinity ? '#050822' : v > 1 ? '#0f1748' : '#111a4a';
      c.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
    }
    for (let k = 0; k < shown; k++) { const i = order[k], age = Math.min(1, (shown - k) / 260); c.fillStyle = heat(0.92 - age * 0.72, 0.85 - age * 0.45); c.fillRect((i % cols) * cell + 0.5, ((i / cols) | 0) * cell + 0.5, cell - 1, cell - 1); }
    if (pathShown > 1) {
      c.strokeStyle = '#fff4d6'; c.shadowColor = '#ff6b1a'; c.shadowBlur = 12; c.lineWidth = Math.max(3, cell * 0.28); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      for (let k = 0; k < Math.floor(pathShown); k++) { const i = path[k], px = (i % cols + 0.5) * cell, py = (((i / cols) | 0) + 0.5) * cell; k ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.stroke(); c.shadowBlur = 0;
    }
    const dot = (p, col, r) => { c.fillStyle = col; c.beginPath(); c.arc((p.x + 0.5) * cell, (p.y + 0.5) * cell, r, 0, Math.PI * 2); c.fill(); };
    dot(start, '#eef1ff', cell * 0.5); dot(goal, SIGNAL, cell * 0.55);
    c.strokeStyle = SIGNAL; c.lineWidth = 2; c.beginPath(); c.arc((goal.x + 0.5) * cell, (goal.y + 0.5) * cell, cell * 0.95, 0, Math.PI * 2); c.stroke();
  });
  return () => { alive = false; s.ro.disconnect(); };
}

// ---------------------------------------------------------------------
// Nircha: real BM25 ranking over everything on this site.
// ---------------------------------------------------------------------
const STOP = new Set('a an and are as at be by for from has have i in is it its of on or that the this to with was were my me we you your into using use over'.split(' '));
const toks = s => (s.toLowerCase().match(/[a-z0-9+#.]+/g) || []).map(t => t.replace(/\.$/, '')).filter(t => t && !STOP.has(t));
function corpus() {
  const docs = PROJECTS.map(p => ({ title: p.name, kind: 'Project', slug: p.slug, text: [p.line, ...p.built, p.stack.join(', ')].join(' ') }));
  ROLES.forEach(r => docs.push({ title: r.title, kind: r.org, href: PAGES.experience, text: `${r.org}. ${r.text}` }));
  Object.entries(STACK).forEach(([k, v]) => docs.push({ title: k, kind: 'Stack', href: PAGES.stack, text: v.join(', ') }));
  docs.forEach(d => { d.t = toks(`${d.title} ${d.title} ${d.text}`); d.tf = new Map(); d.t.forEach(w => d.tf.set(w, (d.tf.get(w) || 0) + 1)); });
  const avg = docs.reduce((s, d) => s + d.t.length, 0) / docs.length, df = new Map();
  docs.forEach(d => new Set(d.t).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
  return { docs, avg, df };
}
function search(host) {
  head(host, 'BM25 search over this site', 'k1 = 1.2, b = 0.75');
  const wrap = el('div', 'search');
  wrap.innerHTML = '<label class="sr-only" for="q">Search</label><input id="q" type="search" placeholder="Search projects, roles, skills" autocomplete="off" value="embedded"><ul class="results" aria-live="polite"></ul><div class="suggest"></div>';
  host.append(wrap);
  const q = wrap.querySelector('input'), out = wrap.querySelector('.results'), sug = wrap.querySelector('.suggest');
  ['rust', 'signal processing', 'react native', 'encryption', 'docker', 'hearing'].forEach(w => { const b = el('button', '', w); b.type = 'button'; b.onclick = () => { q.value = w; run(); q.focus(); }; sug.append(b); });
  const { docs, avg, df } = corpus(), N = docs.length, K1 = 1.2, B = 0.75;
  function run() {
    const qt = [...new Set(toks(q.value))];
    const scored = docs.map(d => {
      let s = 0; qt.forEach(w => { const f = d.tf.get(w) || 0; if (!f) return; const n = df.get(w); s += Math.log((N - n + 0.5) / (n + 0.5) + 1) * (f * (K1 + 1)) / (f + K1 * (1 - B + B * d.t.length / avg)); });
      return { d, s };
    }).filter(r => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 6);
    out.innerHTML = '';
    if (!qt.length) { out.append(el('li', 'none', 'Type something. Every word is scored by how rare it is and how often it shows up.')); return; }
    if (!scored.length) { out.append(el('li', 'none', `Nothing here mentions "${q.value.replace(/[<>&]/g, '')}". Try one of the words below.`)); return; }
    const re = new RegExp(`\\b(${qt.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    scored.forEach(({ d, s }) => {
      const li = el('li');
      const sentence = (d.text.split(/(?<=\.)\s/).find(x => re.test(x)) || d.text).slice(0, 160); re.lastIndex = 0;
      li.innerHTML = `<b>${d.title}</b><em>${s.toFixed(2)}</em><span>${d.kind}. ${sentence.replace(/[<>&]/g, '').replace(re, '<mark>$1</mark>')}</span>`;
      li.style.cursor = 'pointer';
      li.onclick = () => { if (d.slug) dispatchEvent(new CustomEvent('kt:open', { detail: d.slug })); else location.href = d.href; };
      out.append(li);
    });
  }
  q.addEventListener('input', run); run();
  return () => {};
}

// ---------------------------------------------------------------------
// PhaseLock: the waveform is the key. A toy XOR stream cipher seeded by
// a hash of the samples, to show the idea (the app uses XChaCha20).
// ---------------------------------------------------------------------
function cipher(host) {
  head(host, 'The waveform is the key', 'drag on it to redraw');
  const s = canvasIn(host, 0.32);
  const box = el('div', 'cipher', '<label class="sr-only" for="msg">Message</label><textarea id="msg" rows="2">meet me at the lab at nine</textarea><div class="hex" aria-live="polite"></div><div class="plain"></div>');
  const ro = el('div', 'readout', '<span>Key fingerprint <b data-fp></b></span><span>Samples <b>256</b></span><span data-diff></span>');
  const ctl = el('div', 'demo-ctl', '<button type="button" data-new>Record a new key</button><button type="button" data-nudge>Change one sample</button>');
  const note = el('p', 'demo-note', 'A toy cipher to show the idea: one changed sample scrambles every byte. PhaseLock itself uses XChaCha20-Poly1305, so a wrong key is also detected.');
  host.append(box, ro, ctl, note);
  const msg = box.querySelector('textarea'), hex = box.querySelector('.hex'), plain = box.querySelector('.plain');
  let wave = new Float32Array(256), alive = true, prevCt = null, prevKeyWave = null;
  const fresh = () => { const f = [1 + Math.random() * 3, 4 + Math.random() * 6, 9 + Math.random() * 9], ph = f.map(() => Math.random() * 6.28); wave = wave.map((_, i) => f.reduce((a, fr, k) => a + Math.sin(2 * Math.PI * fr * i / 256 + ph[k]) / (k + 1), 0) * 0.55); };
  const q8 = v => Math.max(0, Math.min(255, Math.round((v + 1) * 127.5)));
  function key(wv) { let h1 = 0x811c9dc5, h2 = 0x9e3779b9; for (const v of wv) { const b = q8(v); h1 = Math.imul(h1 ^ b, 16777619) >>> 0; h2 = Math.imul(h2 ^ (b + h1), 2654435761) >>> 0; } return [h1 || 1, h2 || 2]; }
  function stream(k, n) { let [a, b] = k; const out = new Uint8Array(n); for (let i = 0; i < n; i++) { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; b = (Math.imul(b, 1103515245) + 12345) >>> 0; out[i] = (a ^ (b >>> 16)) & 255; } return out; }
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: false });
  function render() {
    const k = key(wave), pt = enc.encode(msg.value), ks = stream(k, pt.length), ct = pt.map((b, i) => b ^ ks[i]);
    hex.textContent = [...ct].map(b => b.toString(16).padStart(2, '0')).join(' ') || ' ';
    ro.querySelector('[data-fp]').textContent = k[0].toString(16).padStart(8, '0');
    if (prevCt && prevKeyWave) {
      const ok = stream(key(wave), prevCt.length), garbage = prevCt.map((b, i) => b ^ ok[i]);
      const txt = [...garbage].map(b => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·')).join('');
      plain.innerHTML = `Old message, new key: <b>${txt.replace(/[<>&]/g, '·')}</b>`;
      const diff = ct.reduce((n, b, i) => n + (b !== prevCt[i] ? 1 : 0), 0);
      ro.querySelector('[data-diff]').textContent = `${diff} of ${ct.length} bytes changed`;
    } else { plain.innerHTML = `Decrypts to: <b>${dec.decode(pt).replace(/[<>&]/g, '')}</b>`; ro.querySelector('[data-diff]').textContent = ''; }
    return ct;
  }
  let drawing = false, lastI = -1;
  const paint = e => {
    const r = s.cvs.getBoundingClientRect(), i = Math.max(0, Math.min(255, Math.round((e.clientX - r.left) / r.width * 255)));
    const v = Math.max(-1, Math.min(1, 1 - 2 * (e.clientY - r.top) / r.height));
    const a = lastI < 0 ? i : lastI; for (let j = Math.min(a, i); j <= Math.max(a, i); j++) wave[j] = v; lastI = i;
    prevCt = null; render();
  };
  s.cvs.addEventListener('pointerdown', e => { drawing = true; lastI = -1; s.cvs.setPointerCapture(e.pointerId); paint(e); });
  s.cvs.addEventListener('pointermove', e => drawing && paint(e));
  s.cvs.addEventListener('pointerup', () => { drawing = false; });
  msg.addEventListener('input', () => { prevCt = null; render(); });
  ctl.querySelector('[data-new]').onclick = () => { fresh(); prevCt = null; render(); };
  ctl.querySelector('[data-nudge]').onclick = () => { prevCt = render(); prevKeyWave = wave.slice(); const i = (Math.random() * 256) | 0; wave[i] += wave[i] > 0 ? -0.01 : 0.01; render(); sound.click(0, 0.8); };
  fresh(); render();
  loopWhile(() => alive, (dt, now) => {
    const { c, W, H } = s; c.clearRect(0, 0, W, H);
    c.strokeStyle = 'rgba(238,241,255,.08)'; c.lineWidth = 1; for (let j = 1; j < 4; j++) { c.beginPath(); c.moveTo(0, j * H / 4); c.lineTo(W, j * H / 4); c.stroke(); }
    c.strokeStyle = SIGNAL; c.lineWidth = 2; c.beginPath();
    wave.forEach((v, i) => { const x = i / 255 * W, y = H / 2 - v * H * 0.42; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
    if (!reduced) { const sx = ((now / 2600) % 1) * W; c.fillStyle = 'rgba(255,176,46,.12)'; c.fillRect(sx - 30, 0, 30, H); }
  });
  return () => { alive = false; s.ro.disconnect(); };
}

// ---------------------------------------------------------------------
// X-Traction Man OTV: ultrasonic obstacle avoidance, grab, return home.
// Click to drop a rock in its way.
// ---------------------------------------------------------------------
function otv(host) {
  head(host, 'Mission run', 'click to drop a rock in its path');
  const s = canvasIn(host, 0.56);
  const ro = el('div', 'readout', '<span>Ultrasonic <b data-us>0 cm</b></span><span>Heading <b data-hd>0°</b></span><span>Mission <b data-ms>seeking payload</b></span>');
  host.append(ro);
  let alive = true, rocks = [], bot, mode, timer = 0, trail = [];
  const R = () => s.W / 900; // scale
  function arena() {
    const k = R(); rocks = [];
    while (rocks.length < 10) {
      const r = (22 + Math.random() * 26) * k, x = s.W * (0.22 + Math.random() * 0.56), y = s.H * (0.12 + Math.random() * 0.76);
      if (rocks.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r + 46 * k)) rocks.push({ x, y, r });
    }
    bot = { x: s.W * 0.07, y: s.H * 0.5, a: 0, carrying: false }; mode = 'seek'; trail = []; timer = 0;
  }
  s.onfit = () => { if (!bot) arena(); };
  s.cvs.addEventListener('pointerdown', e => { const r = s.cvs.getBoundingClientRect(); rocks.push({ x: e.clientX - r.left, y: e.clientY - r.top, r: 26 * R() }); sound.click(sound.thetaAt(e.clientX), 0.9); });
  function ray(x, y, a, max) {
    let best = max; const dx = Math.cos(a), dy = Math.sin(a);
    rocks.forEach(o => { const fx = o.x - x, fy = o.y - y, t = fx * dx + fy * dy; if (t < 0) return; const d2 = fx * fx + fy * fy - t * t, r2 = o.r * o.r; if (d2 > r2) return; const hit = t - Math.sqrt(r2 - d2); if (hit < best) best = Math.max(0, hit); });
    if (dx > 0) best = Math.min(best, (s.W - x) / dx); if (dx < 0) best = Math.min(best, -x / dx);
    if (dy > 0) best = Math.min(best, (s.H - y) / dy); if (dy < 0) best = Math.min(best, -y / dy);
    return best;
  }
  const home = () => ({ x: s.W * 0.07, y: s.H * 0.5 }), pay = () => ({ x: s.W * 0.92, y: s.H * 0.5 });
  loopWhile(() => alive, dt => {
    if (!bot) return; const { c, W, H } = s, k = R();
    const target = mode === 'return' ? home() : pay();
    const max = 150 * k, ahead = ray(bot.x, bot.y, bot.a, max), lft = ray(bot.x, bot.y, bot.a - 0.5, max), rgt = ray(bot.x, bot.y, bot.a + 0.5, max);
    if (mode === 'seek' || mode === 'return') {
      let want = Math.atan2(target.y - bot.y, target.x - bot.x) - bot.a; want = Math.atan2(Math.sin(want), Math.cos(want));
      let turn = want * 2.2;
      if (ahead < 80 * k || lft < 50 * k || rgt < 50 * k) turn = (rgt > lft ? 1 : -1) * 3.2 * (1 - Math.min(ahead, max) / max + 0.4);
      bot.a += Math.max(-3, Math.min(3, turn)) * dt;
      const sp = (ahead < 30 * k ? 20 : 78) * k;
      bot.x += Math.cos(bot.a) * sp * dt; bot.y += Math.sin(bot.a) * sp * dt;
      bot.x = Math.max(12, Math.min(W - 12, bot.x)); bot.y = Math.max(12, Math.min(H - 12, bot.y));
      if (!reduced) { trail.push([bot.x, bot.y]); if (trail.length > 600) trail.shift(); }
      if (Math.hypot(target.x - bot.x, target.y - bot.y) < 22 * k) { mode = mode === 'seek' ? 'grab' : 'done'; timer = 0; sound.click(0.6, 1); }
    } else { timer += dt; if (mode === 'grab' && timer > 0.9) { bot.carrying = true; mode = 'return'; } if (mode === 'done' && timer > 1.4) arena(); }
    ro.querySelector('[data-us]').textContent = `${Math.round(Math.min(ahead, max) / k / 1.5)} cm`;
    ro.querySelector('[data-hd]').textContent = `${Math.round(((bot.a * 180 / Math.PI) % 360 + 360) % 360)}°`;
    ro.querySelector('[data-ms]').textContent = { seek: 'seeking payload', grab: 'closing claw', return: 'returning home', done: 'payload delivered' }[mode];

    c.clearRect(0, 0, W, H);
    c.strokeStyle = 'rgba(238,241,255,.08)'; c.lineWidth = 1; for (let x = 0; x < W; x += 40 * k) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 40 * k) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    const h = home(), p = pay();
    c.setLineDash([5, 5]); c.strokeStyle = '#eef1ff'; c.lineWidth = 1.2; c.beginPath(); c.arc(h.x, h.y, 34 * k, 0, 7); c.stroke(); c.beginPath(); c.arc(p.x, p.y, 34 * k, 0, 7); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#8d97c9'; c.font = `${Math.max(11, 13 * k)}px "Courier Prime", monospace`; c.textAlign = 'center'; c.fillText('start', h.x, h.y + 52 * k); c.fillText('payload', p.x, p.y + 52 * k);
    if (!bot.carrying) { c.fillStyle = SIGNAL; c.fillRect(p.x - 9 * k, p.y - 9 * k, 18 * k, 18 * k); }
    c.fillStyle = 'rgba(255,176,46,.35)'; trail.forEach(([x, y], i) => i % 6 || c.fillRect(x - 1, y - 1, 2, 2));
    rocks.forEach(o => { c.fillStyle = '#1a2560'; c.strokeStyle = '#eef1ff'; c.lineWidth = 1.3; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.fill(); c.stroke(); });
    // sensor cone and rays
    c.fillStyle = 'rgba(255,176,46,.08)'; c.beginPath(); c.moveTo(bot.x, bot.y); c.arc(bot.x, bot.y, max, bot.a - 0.5, bot.a + 0.5); c.closePath(); c.fill();
    c.strokeStyle = SIGNAL; c.lineWidth = 1.2; [[bot.a, ahead], [bot.a - 0.5, lft], [bot.a + 0.5, rgt]].forEach(([a, d]) => { c.beginPath(); c.moveTo(bot.x, bot.y); c.lineTo(bot.x + Math.cos(a) * d, bot.y + Math.sin(a) * d); c.stroke(); });
    // the OTV
    c.save(); c.translate(bot.x, bot.y); c.rotate(bot.a); c.scale(k, k);
    c.fillStyle = '#eef1ff'; [[-14, -16], [6, -16], [-14, 12], [6, 12]].forEach(([x, y]) => c.fillRect(x, y, 10, 4));
    c.fillStyle = '#111a4a'; c.strokeStyle = '#eef1ff'; c.lineWidth = 1.6; c.fillRect(-18, -12, 34, 24); c.strokeRect(-18, -12, 34, 24);
    const claw = mode === 'grab' ? Math.min(1, timer / 0.9) : bot.carrying ? 1 : 0;
    c.beginPath(); c.moveTo(16, -9); c.lineTo(26, -9 + claw * 5); c.moveTo(16, 9); c.lineTo(26, 9 - claw * 5); c.stroke();
    if (bot.carrying) { c.fillStyle = SIGNAL; c.fillRect(19, -5, 10, 10); }
    c.restore();
  });
  return () => { alive = false; s.ro.disconnect(); };
}

export const DEMOS = { route, search, cipher, otv };
