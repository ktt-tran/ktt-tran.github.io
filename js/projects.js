// =====================================================================
// Projects: packages lift out of their sockets toward the cursor, and
// each opens into a full-screen datasheet that grows out of the card.
// =====================================================================
import { PROJECTS } from './data.js';
import { DEMOS } from './demos.js';
import { reduced, sound } from './common.js';

const sheet = document.getElementById('sheet');
const body = sheet.querySelector('.sheet-body');
const crumb = sheet.querySelector('[data-crumb]');
const repo = sheet.querySelector('[data-repo]');
let cleanup = null, openSlug = null, opener = null, pushed = false, closing = false;

// tilt each package toward the pointer
document.querySelectorAll('.socket').forEach(sock => {
  const pkg = sock.querySelector('.pkg');
  sock.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced) return;
    const r = sock.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    pkg.style.setProperty('--ry', `${x * 16}deg`); pkg.style.setProperty('--rx', `${-y * 14}deg`);
    pkg.style.setProperty('--cx', `${(x + 0.5) * 100}%`); pkg.style.setProperty('--cy', `${(y + 0.5) * 100}%`);
  });
  sock.addEventListener('pointerleave', () => { pkg.style.setProperty('--ry', '0deg'); pkg.style.setProperty('--rx', '0deg'); });
  sock.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { const r = sock.getBoundingClientRect(); sound.click(sound.thetaAt(r.left + r.width / 2), 0.5); } });
});
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open, true)));

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function open(slug, push) {
  const p = PROJECTS.find(x => x.slug === slug); if (!p) return;
  if (openSlug) teardown();
  openSlug = slug;
  opener = document.getElementById(slug);
  crumb.textContent = slug; repo.href = p.repo;
  body.innerHTML = `
    <div>
      <h2 id="sheet-title">${esc(p.name)}</h2>
      <p class="line">${esc(p.line)}</p>
      <ul class="chips">${p.stack.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <ul class="built">${p.built.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <div class="btns"><a class="btn solid" href="${p.repo}" target="_blank" rel="noopener"><span class="ico gh"></span>Read the code</a></div>
    </div>
    <div class="demo"></div>`;
  const host = body.querySelector('.demo');
  if (p.demo && DEMOS[p.demo]) cleanup = DEMOS[p.demo](host);
  else host.outerHTML = `<div class="demo"><div class="demo-head"><b>No live demo</b><span>${esc(p.stack[0])}</span></div><p class="no-demo">This one lives on a phone, not in a browser tab. The code is on GitHub.</p></div>`;

  sheet.classList.add('open'); sheet.scrollTop = 0;
  document.documentElement.style.overflow = 'hidden';
  if (push) { history.pushState({ sheet: slug }, '', `#${slug}`); pushed = true; }
  // grow out of the card that was clicked
  const r = opener ? opener.getBoundingClientRect() : null;
  if (r && !reduced) {
    const from = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 8px)`;
    sheet.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
    body.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 180, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  }
  sound.click(0, 1);
  sheet.tabIndex = -1; setTimeout(() => sheet.focus({ preventScroll: true }), 40);
}
function teardown() { if (cleanup) cleanup(); cleanup = null; body.innerHTML = ''; }
function close(fromPop) {
  if (!openSlug || closing) return;
  closing = true;
  const done = () => { closing = false; sheet.classList.remove('open'); document.documentElement.style.overflow = ''; teardown(); const o = opener; openSlug = null; o?.querySelector('.open')?.focus(); };
  const r = opener ? opener.getBoundingClientRect() : null;
  if (r && !reduced) {
    const to = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 8px)`;
    sheet.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: to }], { duration: 420, easing: 'cubic-bezier(.6,0,.4,1)' }).onfinish = done;
  } else done();
  if (!fromPop) { if (pushed) history.back(); else history.replaceState(null, '', location.pathname); }
  pushed = false;
}
sheet.querySelector('[data-close]').addEventListener('click', () => close(false));
sheet.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.stopPropagation(); close(false); }
  if (e.key === 'Tab') { // keep focus inside the datasheet
    const f = [...sheet.querySelectorAll('a,button,input,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
addEventListener('popstate', () => { const h = location.hash.slice(1); if (h && PROJECTS.some(p => p.slug === h)) open(h, false); else close(true); });
addEventListener('kt:open', e => { if (openSlug === e.detail) return; open(e.detail, true); });
// deep link: projects.html#phaselock opens straight into the datasheet
const first = location.hash.slice(1);
if (first && PROJECTS.some(p => p.slug === first)) requestAnimationFrame(() => open(first, false));
