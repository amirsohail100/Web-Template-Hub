import Lenis from 'lenis';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ASSETS = 'https://api.getlayers.ai/storage/v1/object/public/public/assets/lumora-e8b711fc68/hero/';

/* ---------- Adaptive grid (scale-up above 1920) ---------- */
function applyAdaptiveGrid() {
  const FONT_BASE = 16, baseWidth = 1920, coef = 0.6666;
  const w = window.innerWidth;
  const widthReduction = ((baseWidth - w) / baseWidth) * 100;
  const size = FONT_BASE - (FONT_BASE * (widthReduction * coef)) / 100;
  if (size > FONT_BASE) document.documentElement.style.fontSize = size + 'px';
  else document.documentElement.style.removeProperty('font-size');
}
applyAdaptiveGrid();
addEventListener('resize', applyAdaptiveGrid);

/* ---------- Scroll control ---------- */
window.scrollTo(0, 0);
history.scrollRestoration = 'manual';
const lenis = new Lenis({ smoothWheel: true });
const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
requestAnimationFrame(raf);

function stopScroll() {
  lenis.stop();
  Object.assign(document.documentElement.style, { position: 'relative', overflow: 'hidden', height: '100%' });
}
function startScroll() {
  lenis.start();
  ['position', 'overflow', 'height'].forEach((p) => document.documentElement.style.removeProperty(p));
}
window.scrollToId = (id) => {
  stopScroll();
  setTimeout(() => {
    const el = document.getElementById(id);
    const top = el ? el.getBoundingClientRect().top + window.pageYOffset : 0;
    window.scrollTo({ top, behavior: 'smooth' });
    setTimeout(startScroll, 100);
  }, 50);
};

/* ---------- Intro loader ---------- */
const loader = document.getElementById('loader');
const loaderFill = document.getElementById('loaderFill');
const loaderCount = document.getElementById('loaderCount');
const loaderCenter = document.getElementById('loaderCenter');
stopScroll();
const FILL_MS = 1300;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let t0 = null;
function countLoop(now) {
  if (t0 === null) t0 = now;
  const t = Math.min(1, (now - t0) / FILL_MS);
  const p = Math.round(easeInOutCubic(t) * 100);
  loaderFill.style.width = p + '%';
  loaderCount.textContent = String(p).padStart(3, '0');
  if (t < 1) requestAnimationFrame(countLoop);
  else exitLoader();
}
function exitLoader() {
  loader.classList.add('leaving');
  setTimeout(() => {
    loader.classList.add('gone');
    loader.addEventListener('transitionend', () => {
      loader.remove();
      startScroll();
      document.body.classList.add('ready');
      armReveals();
    }, { once: true });
  }, reduced ? 0 : 200);
}
if (reduced) { loaderFill.style.width = '100%'; loaderCount.textContent = '100'; setTimeout(exitLoader, 0); }
else requestAnimationFrame(countLoop);

/* ---------- Reveals (gated on loader exit) ---------- */
document.querySelectorAll('[data-words]').forEach((el) => {
  // split words, keeping the muted span styling
  const out = [];
  let i = 0;
  const walk = (node, muted) => {
    node.childNodes.forEach((c) => {
      if (c.nodeType === 3) {
        c.textContent.split(/(\s+)/).forEach((tok) => {
          if (!tok.trim()) { out.push(' '); return; }
          const s = document.createElement('span');
          s.className = 'w' + (muted ? ' mut' : '');
          s.style.setProperty('--d', (i * 35) + 'ms');
          s.textContent = tok;
          out.push(s); i++;
        });
      } else if (c.nodeType === 1) walk(c, true);
    });
  };
  walk(el, false);
  el.textContent = '';
  out.forEach((n) => (typeof n === 'string' ? el.appendChild(document.createTextNode(n)) : el.appendChild(n)));
  el.classList.add('words', 'rv-words');
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
});

const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    revealIO.unobserve(e.target);

  });
}, { rootMargin: '0px 0px -10% 0px', threshold: 0 });

function armReveals() {
  document.querySelectorAll('[data-rv], .words').forEach((el) => revealIO.observe(el));

}

/* ---------- Stats count-up (scroll-driven) ---------- */
const counters = [...document.querySelectorAll('[data-count]')];
function updateCounts() {
  const vh = innerHeight;
  const host = document.querySelector('.stat-grid');
  if (!host) return;
  const r = host.getBoundingClientRect();
  // start: top at viewport bottom (0); end: centre at viewport centre (1)
  const denom = vh / 2 + r.height / 2;
  const p = Math.min(1, Math.max(0, (vh - r.top) / denom));
  counters.forEach((el) => { el.textContent = Math.round(p * Number(el.dataset.count)); });
}
let countQueued = false;
addEventListener('scroll', () => {
  if (countQueued) return;
  countQueued = true;
  setTimeout(() => { countQueued = false; updateCounts(); }, 30);
}, { passive: true });
updateCounts();

/* ---------- Carousel ---------- */
const items = [...document.querySelectorAll('#carSlot .car-item')];
const dots = [...document.querySelectorAll('#carDots .dot')];
let ci = 0;
function showCar(next, dir = 1) {
  const n = items.length;
  const to = ((next % n) + n) % n;
  if (to === ci) return;
  items[ci].classList.remove('on');
  items[ci].classList.add('out');
  items[ci].style.transform = `translateY(${-14 * dir}px)`;
  items[to].classList.remove('out');
  items[to].style.transform = `translateY(${14 * dir}px)`;
  void items[to].offsetWidth;
  items[to].classList.add('on');
  items[to].style.transform = '';
  dots.forEach((d, k) => d.classList.toggle('on', k === to));
  ci = to;
}
const carousel = document.getElementById('carousel');
carousel.addEventListener('click', (e) => { if (!e.target.closest('.car-nav')) showCar(ci + 1, 1); });
carousel.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showCar(ci + 1, 1); } });
document.getElementById('carNext').addEventListener('click', (e) => { e.stopPropagation(); showCar(ci + 1, 1); });
document.getElementById('carPrev').addEventListener('click', (e) => { e.stopPropagation(); showCar(ci - 1, -1); });

/* ---------- Liquid reveal (brush paints the second image under the pointer) ---------- */
(function liquid() {
  const box = document.getElementById('liquid');
  const cv = document.getElementById('brushCanvas');
  if (reduced) return;
  const ctx = cv.getContext('2d');
  const R = 143;
  const DECAY = 0.016;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0, H = 0, cover = null, brush = null, bctx = null, last = null, idle = 0;
  const pts = [];
  const src = new Image();
  src.crossOrigin = 'anonymous';
  src.src = ASSETS + 'before.jpg';

  function buildCover() {
    if (!src.naturalWidth) return;
    cover = document.createElement('canvas');
    cover.width = W; cover.height = H;
    const c = cover.getContext('2d');
    const s = Math.max(W / src.naturalWidth, H / src.naturalHeight);
    const dw = src.naturalWidth * s, dh = src.naturalHeight * s;
    c.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  function resize() {
    const r = box.getBoundingClientRect();
    W = Math.round(r.width * DPR); H = Math.round(r.height * DPR);
    cv.width = W; cv.height = H;
    cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    const d = Math.ceil(R * DPR * 2);
    brush = document.createElement('canvas');
    brush.width = d; brush.height = d;
    bctx = brush.getContext('2d');
    buildCover();
    ctx.clearRect(0, 0, W, H);
  }
  function stamp(x, y) {
    const rad = R * DPR;
    const d = Math.ceil(rad * 2), c = d / 2;
    bctx.globalCompositeOperation = 'source-over';
    bctx.clearRect(0, 0, d, d);
    const g = bctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.82)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, d, d);
    bctx.globalCompositeOperation = 'source-in';
    if (cover) bctx.drawImage(cover, x - c, y - c, d, d, 0, 0, d, d);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(brush, x - c, y - c);
  }
  function tick() {
    requestAnimationFrame(tick);
    if (!W || !cover) return;
    if (!pts.length && idle > 120) return;
    if (pts.length) idle = 0; else idle++;
    const fade = pts.length ? DECAY : Math.min(DECAY + idle * 0.004, 0.5);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0,0,0,${fade})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    while (pts.length) { const p = pts.shift(); stamp(p[0], p[1]); }
    if (idle === 120) ctx.clearRect(0, 0, W, H);
  }
  addEventListener('pointermove', (e) => {
    if (!W) return;
    const r = box.getBoundingClientRect();
    const x = (e.clientX - r.left) * DPR, y = (e.clientY - r.top) * DPR;
    const pad = R * DPR;
    if (x < -pad || x > W + pad || y < -pad || y > H + pad) { last = null; return; }
    if (last) {
      const dx = x - last[0], dy = y - last[1];
      const dist = Math.hypot(dx, dy);
      const step = Math.max(R * DPR * 0.3, 1);
      const n = Math.min(Math.ceil(dist / step), 60);
      for (let i = 1; i <= n; i++) pts.push([last[0] + (dx * i) / n, last[1] + (dy * i) / n]);
    } else pts.push([x, y]);
    last = [x, y];
  }, { passive: true });
  src.addEventListener('load', () => { if (W) buildCover(); });
  new ResizeObserver(resize).observe(box);
  resize();
  requestAnimationFrame(tick);
})();

/* ---------- Clock ---------- */
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function tickClock() {
  const d = new Date();
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'pm' : 'am';
  const time = `${h % 12 || 12}:${m}${ap}`;
  const date = `${d.getDate()} ${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
  document.getElementById('clockTime').textContent = time;
  document.getElementById('clockDate').textContent = date;
  document.getElementById('navClock').textContent = time;
}
tickClock();
setInterval(tickClock, 1000);

/* ---------- Nav menu ---------- */
const navmenu = document.getElementById('navmenu');
const navItems = [...navmenu.querySelectorAll('.nm-item')];
window.openNav = () => {
  navmenu.classList.add('open');
  stopScroll();
  navItems.forEach((el, i) => {
    el.classList.remove('in');
    el.style.transitionDelay = (i * 45 + 80) + 'ms';
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  });
};
window.closeNav = () => {
  navmenu.classList.remove('open');
  startScroll();
};
navItems.forEach((el) => el.addEventListener('click', () => {
  const go = el.dataset.go;
  closeNav();
  if (go === 'contact') openModal();
  else setTimeout(() => scrollToId(go), 300);
}));

/* ---------- Request modal ---------- */
const modal = document.getElementById('modal');
const form = document.getElementById('requestForm');
const formWrap = document.getElementById('formWrap');
const success = document.getElementById('success');
const submitLabel = document.getElementById('submitLabel');
window.openModal = () => {
  modal.classList.add('open');
  stopScroll();
};
window.closeModal = () => {
  modal.classList.remove('open');
  startScroll();
  setTimeout(() => {
    form.reset();
    formWrap.classList.remove('hide');
    success.classList.remove('show');
    submitLabel.textContent = 'Send request';
  }, 300);
};
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
document.getElementById('modalPanel').addEventListener('click', (e) => e.stopPropagation());
form.addEventListener('submit', (e) => {
  e.preventDefault();
  submitLabel.textContent = 'Sending…';
  setTimeout(() => {
    formWrap.classList.add('hide');
    success.classList.add('show');
  }, 600);
});

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (modal.classList.contains('open')) closeModal();
  else if (navmenu.classList.contains('open')) closeNav();
});

/* ---------- Header scroll-free state ---------- */
// Fallback if the loader is skipped by a broken script: never leave the page locked.
setTimeout(() => { if (loader.isConnected && t0 === null) { loader.remove(); startScroll(); document.body.classList.add('ready'); armReveals(); } }, 6000);
