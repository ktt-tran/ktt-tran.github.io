// =====================================================================
// Shared on every page: spatial sound, the terminal, nav state.
// =====================================================================
import { PAGES, LINKS, PROJECTS, ROLES, STACK } from './data.js';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// ---------------------------------------------------------------------
// Interaural time difference (Woodworth): the delay between your ears
// for a sound at azimuth theta. This is the cue my lab studies.
// ---------------------------------------------------------------------
export const HEAD_RADIUS = 0.0875; // m
export const SPEED_OF_SOUND = 343; // m/s
/** Fold any azimuth (radians, 0 = ahead, + = right) to the lateral angle the ears can hear. */
export function lateral(theta) {
  let t = Math.atan2(Math.sin(theta), Math.cos(theta));
  if (t > Math.PI / 2) t = Math.PI - t;
  if (t < -Math.PI / 2) t = -Math.PI - t;
  return t;
}
/** ITD in seconds; positive means the right ear hears it first. */
export function itd(theta) {
  const t = lateral(theta);
  return (HEAD_RADIUS / SPEED_OF_SOUND) * (t + Math.sin(t));
}

let ctx = null, merger = null, clickBuf = null;
const subs = new Set();
function makeClick(c) {
  const n = Math.floor(c.sampleRate * 0.012), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const env = Math.exp(-i / (c.sampleRate * 0.0011));
    lp += 0.55 * ((Math.random() * 2 - 1) - lp);
    d[i] = (lp * 0.8 + 0.5 * Math.sin(2 * Math.PI * 2400 * i / c.sampleRate)) * env;
  }
  return b;
}
export const sound = {
  on: store.get('kt-sound', false),
  ready() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      merger = ctx.createChannelMerger(2); merger.connect(master);
      clickBuf = makeClick(ctx);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  },
  set(v) { this.on = !!v; store.set('kt-sound', this.on); if (this.on) this.ready(); subs.forEach(f => f(this.on)); },
  toggle() { this.set(!this.on); },
  subscribe(f) { subs.add(f); f(this.on); return () => subs.delete(f); },
  /** A click placed at azimuth theta using real ITD plus a little level difference. */
  click(theta, gain = 1, when = 0) {
    if (!this.on) return;
    const c = this.ready(); if (!c || c.state !== 'running') return;
    const lat = lateral(theta), dt = itd(theta), t0 = c.currentTime + 0.01 + when;
    const ears = [[0, dt > 0 ? dt : 0, 1 - Math.max(0, Math.sin(lat)) * 0.4],
                  [1, dt < 0 ? -dt : 0, 1 - Math.max(0, -Math.sin(lat)) * 0.4]];
    for (const [ch, delay, g] of ears) {
      const s = c.createBufferSource(); s.buffer = clickBuf;
      const gn = c.createGain(); gn.gain.value = g * gain;
      s.connect(gn); gn.connect(merger, 0, ch); s.start(t0 + delay);
    }
  },
  /** Azimuth for a screen x: the left edge is 90° left, the right edge 90° right. */
  thetaAt(x) { return ((x / innerWidth) * 2 - 1) * (Math.PI / 2) * 0.95; },
};
// Browsers only start audio after a gesture; wake the context on the first one.
addEventListener('pointerdown', () => sound.on && sound.ready(), { once: true, capture: true });
addEventListener('keydown', () => sound.on && sound.ready(), { once: true, capture: true });

// UI ticks: every link and button clicks from where it sits on screen.
let lastHover = null;
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const t = e.target.closest('a,button,[data-tick]');
  if (t === lastHover) return;
  lastHover = t;
  if (t) { const r = t.getBoundingClientRect(); sound.click(sound.thetaAt(r.left + r.width / 2), 0.3); }
});
document.addEventListener('click', e => {
  const t = e.target.closest('a,button,[data-tick]');
  if (t) sound.click(sound.thetaAt(e.clientX || innerWidth / 2), 0.8);
});

// ---------------------------------------------------------------------
// Nav: sound toggle and terminal button (markup lives in each page)
// ---------------------------------------------------------------------
const sndBtn = document.querySelector('[data-sound]');
if (sndBtn) {
  sndBtn.addEventListener('click', () => sound.toggle());
  sound.subscribe(on => {
    sndBtn.setAttribute('aria-pressed', on);
    const t = sndBtn.querySelector('.txt'); if (t) t.textContent = on ? 'Sound on' : 'Sound off';
  });
}
document.querySelectorAll('[data-shell]').forEach(b => b.addEventListener('click', () => shell.open()));
const yr = document.querySelector('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();

// ---------------------------------------------------------------------
// Terminal
// ---------------------------------------------------------------------
const here = location.pathname.split('/').pop() || 'index.html';
const PROMPT = 'kt@umd ~ $';
const COMMANDS = ['help','ls','cd','cat','open','whoami','uname','date','echo','sound','overclock','github','linkedin','history','clear','exit','sudo','rm','ping','make'];

function tokenize(line) {
  const out = []; let cur = '', q = null, had = false;
  for (const ch of line) {
    if (q) { if (ch === q) q = null; else cur += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; had = true; continue; }
    if (/\s/.test(ch)) { if (cur || had) out.push(cur); cur = ''; had = false; continue; }
    cur += ch;
  }
  if (cur || had) out.push(cur);
  return out;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const findProject = q => { q = (q || '').toLowerCase().replace(/[^a-z0-9]/g, ''); return PROJECTS.find(p => p.slug.replace(/-/g, '') === q || p.name.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(q)); };

const shell = (() => {
  let root, veil, out, input, lastFocus = null, booted = false;
  const hist = store.get('kt-hist', []); let hi = hist.length;

  function build() {
    veil = Object.assign(document.createElement('div'), { className: 'shell-veil' });
    root = document.createElement('section');
    root.className = 'shell'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Terminal');
    root.innerHTML = `<div class="shell-bar"><span>kt@umd: ~</span><button type="button" data-close>Close <kbd>esc</kbd></button></div>
      <div class="shell-out" aria-live="polite"></div>
      <form class="shell-in"><label for="sh-in">${PROMPT}</label><input id="sh-in" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"></form>`;
    document.body.append(veil, root);
    out = root.querySelector('.shell-out'); input = root.querySelector('input');
    veil.addEventListener('click', close);
    root.querySelector('[data-close]').addEventListener('click', close);
    root.querySelector('form').addEventListener('submit', e => { e.preventDefault(); run(input.value); input.value = ''; });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) input.value = hist[--hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
      else if (e.key === 'Tab') { e.preventDefault(); complete(); }
      else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
    });
    root.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }
  function print(html, cls = '') { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; out.append(d); out.scrollTop = out.scrollHeight; }
  function complete() {
    const parts = tokenize(input.value); const lastSpace = /\s$/.test(input.value);
    let pool, word;
    if (parts.length <= 1 && !lastSpace) { pool = COMMANDS; word = parts[0] || ''; }
    else { const cmd = parts[0]; word = lastSpace ? '' : parts[parts.length - 1];
      pool = cmd === 'cd' || cmd === 'ls' ? Object.keys(PAGES) : cmd === 'sound' ? ['on', 'off'] : PROJECTS.map(p => p.slug).concat(cmd === 'cat' ? ['about', 'experience', 'stack'] : []); }
    const hits = pool.filter(c => c.startsWith(word.toLowerCase()));
    if (hits.length === 1) input.value = input.value.slice(0, input.value.length - word.length) + hits[0] + ' ';
    else if (hits.length > 1) print(hits.join('   '), 'dim');
  }
  function go(url) { print(`<span class="dim">loading ${esc(url)}</span>`); setTimeout(() => { location.href = url; }, 260); }

  function run(raw) {
    const line = raw.trim();
    print(`<span class="dim">${PROMPT}</span> <span class="cmd">${esc(line)}</span>`);
    if (!line) return;
    hist.push(line); if (hist.length > 50) hist.shift(); hi = hist.length; store.set('kt-hist', hist);
    const [cmd, ...args] = tokenize(line); const a = (args[0] || '').toLowerCase();
    sound.click(0, 0.5);
    switch (cmd) {
      case 'help': print(
`<b>help</b>              this list
<b>ls</b> [projects]     what's here
<b>cd</b> &lt;page&gt;         about, experience, projects, stack
<b>cat</b> &lt;thing&gt;       about, experience, stack, or a project
<b>open</b> &lt;project&gt;    open a project's datasheet
<b>whoami</b>            who built this
<b>sound</b> on|off      spatial clicks (wear headphones)
<b>github</b>, <b>linkedin</b>  links
<b>clear</b>, <b>exit</b>       tab completes, arrows recall history`); break;
      case 'ls':
        if (a.startsWith('proj')) print(PROJECTS.map(p => `${p.slug.padEnd(12)} <span class="dim">${esc(p.line)}</span>`).join('\n'));
        else print(Object.keys(PAGES).map(k => `<span class="sig">${k}/</span>`).join('   ') + '   README.md'); break;
      case 'cd':
        if (!a || a === '~' || a === '..' || a === '/') go(PAGES.about);
        else if (PAGES[a.replace(/\/$/, '')]) go(PAGES[a.replace(/\/$/, '')]);
        else print(`cd: no such directory: ${esc(a)}`); break;
      case 'cat': {
        if (!a) { print('cat: what should I read? Try <b>cat about</b>.'); break; }
        if (a === 'about' || a === 'readme.md') { print('Kiet Tran. Computer Engineering at the University of Maryland.\nI build things for the love of it: firmware, compilers, encryption, hearing models.\nResearch interests: embedded systems, computer architecture, cybersecurity.'); break; }
        if (a.startsWith('exp')) { print(ROLES.map(r => `<b>${esc(r.title)}</b>, ${esc(r.org)}\n<span class="dim">${esc(r.when)}</span>\n${esc(r.text)}`).join('\n\n')); break; }
        if (a === 'stack') { print(Object.entries(STACK).map(([k, v]) => `<b>${k}</b>\n<span class="dim">${v.join(', ')}</span>`).join('\n\n')); break; }
        const p = findProject(a);
        print(p ? `<b>${esc(p.name)}</b>\n${esc(p.line)}\n<span class="dim">${p.stack.join(', ')}</span>` : `cat: ${esc(a)}: no such file`); break;
      }
      case 'open': {
        const p = findProject(a);
        if (!p) { print(a ? `open: no project called ${esc(a)}. Try <b>ls projects</b>.` : 'open: which project?'); break; }
        if (here === PAGES.projects) { close(); dispatchEvent(new CustomEvent('kt:open', { detail: p.slug })); }
        else go(`${PAGES.projects}#${p.slug}`);
        break;
      }
      case 'whoami': print('Kiet Tran. Computer Engineering student at the University of Maryland, College Park.'); break;
      case 'uname': print('KT-OS 26.12 bring-up x86_64 College-Park-MD'); break;
      case 'date': print(new Date().toString()); break;
      case 'echo': print(esc(args.join(' '))); break;
      case 'history': print(hist.map((h, i) => `${String(i + 1).padStart(3)}  ${esc(h)}`).join('\n')); break;
      case 'sound':
        if (a === 'on' || a === 'off') { sound.set(a === 'on'); print(`sound ${a}${a === 'on' ? '. Headphones make the clicks move left and right.' : '.'}`); }
        else print(`sound is ${sound.on ? 'on' : 'off'}. Use <b>sound on</b> or <b>sound off</b>.`); break;
      case 'github': print(`<a href="${LINKS.github}" target="_blank" rel="noopener">${LINKS.github}</a>`); break;
      case 'linkedin': print(`<a href="${LINKS.linkedin}" target="_blank" rel="noopener">${LINKS.linkedin}</a>`); break;
      case 'clear': out.innerHTML = ''; break;
      case 'exit': close(); break;
      case 'sudo':
        if (args.join(' ').toLowerCase().includes('hire')) print(`Permission granted. Reach Kiet at <a href="${LINKS.linkedin}" target="_blank" rel="noopener">linkedin.com/in/ktttran</a>.`, 'sig');
        else print('kt is not in the sudoers file. This incident will be reported.'); break;
      case 'rm': print('rm: read-only file system. Like a ROM.'); break;
      case 'ping': print(`PING ${esc(a || 'kiet')}: 64 bytes, time=0.66 ms\n<span class="dim">(the longest delay your two ears can hear)</span>`); break;
      case 'overclock': print('Clock multiplier raised. Hold on.', 'sig'); setTimeout(() => { close(); overclock(); }, 350); break;
      case 'make': print(`make: *** No rule to make target '${esc(a || 'coffee')}'. Stop.`); break;
      default: print(`kt: command not found: ${esc(cmd)}. Type <b>help</b>.`);
    }
  }
  function open() {
    if (!root) build();
    if (root.classList.contains('open')) return;
    lastFocus = document.activeElement;
    veil.classList.add('open'); root.classList.add('open');
    if (!booted) { booted = true; print('KT-OS 26.12. Type <b>help</b> to see what this can do.', 'dim'); }
    setTimeout(() => input.focus(), 60);
    sound.click(0, 0.9);
  }
  function close() {
    if (!root || !root.classList.contains('open')) return;
    veil.classList.remove('open'); root.classList.remove('open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  return { open, close, run };
})();
export { shell };

// Overclock: the Konami code, or `overclock` in the terminal. Every page reacts its own way.
const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
let kpos = 0;
export function overclock() {
  dispatchEvent(new Event('kt:overclock'));
  if (!reduced) { document.body.classList.remove('oc'); void document.body.offsetWidth; document.body.classList.add('oc'); }
  for (let i = 0; i < 16; i++) sound.click((i / 16) * Math.PI * 2, 0.6, i * 0.045); // one lap around your head
}
addEventListener('keydown', e => { kpos = e.key === KONAMI[kpos] ? kpos + 1 : (e.key === KONAMI[0] ? 1 : 0); if (kpos === KONAMI.length) { kpos = 0; overclock(); } });

addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (!typing && (e.key === '`' || e.key === '~'))) { e.preventDefault(); shell.open(); }
});

// ---------------------------------------------------------------------
// Heat gun: the ground warms under the cursor, and the big name expands
// letter by letter where it gets hot (thermal expansion, roughly).
// ---------------------------------------------------------------------
import { ramp } from './heat.js';
let mx = -999, my = -999, pending = false;
const letters = [];
document.querySelectorAll('.hero-name .hero-mask > span').forEach(word => {
  const txt = word.textContent; word.textContent = '';
  for (const ch of txt) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; word.append(s); letters.push(s); }
});
function paintHeat() {
  pending = false;
  document.documentElement.style.setProperty('--mx', `${mx}px`);
  document.documentElement.style.setProperty('--my', `${my}px`);
  if (reduced) return;
  letters.forEach(s => {
    const r = s.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - mx, r.top + r.height / 2 - my);
    const t = Math.max(0, 1 - d / 420);
    s.style.fontStretch = `${75 + t * 25}%`;
    const [cr, cg, cb] = ramp(0.55 + t * 0.4);
    s.style.color = t > 0.05 ? `rgb(${Math.round(238 + (cr - 238) * t)},${Math.round(241 + (cg - 241) * t)},${Math.round(255 + (cb - 255) * t)})` : '';
  });
}
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  mx = e.clientX; my = e.clientY;
  if (!pending) { pending = true; requestAnimationFrame(paintHeat); }
}, { passive: true });
