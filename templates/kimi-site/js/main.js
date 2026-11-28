import Lenis from 'lenis';
import { subscribe } from './ticker.js';
import { CFG, Spring, reveal, rise, fade, reduced, watch, clamp01 } from './motion.js';
import { HeroScene } from './hero-scene.js';
import { initSeason, initChequer } from './season.js';
import { initTimeline } from './timeline.js';
import { initPaddock } from './paddock.js';
import { initFooter } from './footer.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Start at the top, behind the veil.
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// Lazy-set image sources (data-src holds the asset URL).
$$('img[data-src]').forEach((img) => { img.src = img.dataset.src; img.crossOrigin = 'anonymous'; });

// Root font bands; above 1920 keep scaling with the viewport.
const setRootFont = () => {
  if (innerWidth > 1920) document.documentElement.style.fontSize = `${(16 * innerWidth) / 1920}px`;
  else document.documentElement.style.fontSize = '';
};
setRootFont();
addEventListener('resize', setRootFont);

// Smooth scroll, driven by the shared ticker so readers see this frame's scrollY.
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ smoothWheel: true });
  subscribe((t) => lenis.raf(t), () => 0);
}

// ---------- Sticky stack recede ----------
const RECEDE_SCALE = 0.9;
const RECEDE_SHADE = 0.55;
function initStack() {
  const phone = matchMedia('(max-width: 639px)');
  const pinned = [];
  const layers = $$('[data-layer]');
  layers.forEach((layer, i) => {
    const inner = layer.querySelector('[data-inner]') ?? layer;
    const shade = inner.querySelector('.shade');
    const next = layers[i + 1];
    if (next && shade) pinned.push({ inner, shade, next });
  });
  let queued = false;
  const apply = () => {
    queued = false;
    const view = innerHeight || 1;
    const shrink = phone.matches ? 0 : 1 - RECEDE_SCALE;
    for (const { inner, shade, next } of pinned) {
      const p = Math.min(1, Math.max(0, 1 - next.getBoundingClientRect().top / view));
      inner.style.transform = p > 0 && shrink > 0 ? `scale(${1 - shrink * p})` : '';
      inner.style.willChange = p > 0 && shrink > 0 ? 'transform' : '';
      shade.style.opacity = `${RECEDE_SHADE * p}`;
      inner.style.visibility = p >= 1 ? 'hidden' : 'visible';
    }
  };
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(apply);
  }, { passive: true });
  addEventListener('resize', apply);
  apply();
}

// ---------- Menu sheet ----------
function initMenu() {
  const sheet = $('#sheet');
  const open = $('[data-open-sheet]');
  const close = $$('[data-close-sheet]');
  const items = $$('[data-sheet-item]', sheet);
  const closeBtn = $('.sheet-close', sheet);
  const showSheet = () => {
    sheet.hidden = false;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    items.forEach((el, i) => {
      el.classList.add('sheet-item');
      el.style.opacity = 0;
      el.style.transition = 'none';
      const sp = new Spring(CFG.ROW, 0);
      const t0 = performance.now() + 120 + i * 55;
      const off = subscribe(() => {
        if (performance.now() < t0) return;
        sp.target = 1;
        const moving = sp.step(16);
        el.style.opacity = clamp01(sp.value);
        el.style.transform = `translateY(${(1 - sp.value) * 0.75}rem)`;
        if (!moving) off();
      });
    });
    closeBtn.focus();
  };
  const hideSheet = () => {
    sheet.hidden = true;
    lenis?.start();
    document.documentElement.style.overflow = '';
    open.focus();
  };
  open?.addEventListener('click', showSheet);
  close.forEach((el) => el.addEventListener('click', hideSheet));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) hideSheet(); });
  matchMedia('(min-width: 1280px)').addEventListener('change', (e) => { if (e.matches && !sheet.hidden) hideSheet(); });
}

// ---------- Hero: scene, veil, entrance ----------
function initHero() {
  const canvas = $('[data-hero-canvas]');
  const hero = $('[data-hero]');
  const veil = $('[data-veil]');
  const meter = $('[data-meter-fill]');
  const helmetFill = $('[data-helmet-fill]');
  const veilContent = $('[data-veil-content]');
  const banner = $('#banner');

  const showBanner = (message) => {
    banner.hidden = false;
    banner.textContent = message;
  };

  // Progress: creeps to 0.7 while loading, completes on ready.
  const progress = new Spring(CFG.PROGRESS_WAIT, 0);
  progress.target = 0.7;
  const veilOpacity = new Spring(CFG.VEIL, 1);
  const contentOpacity = new Spring(CFG.CLEAR, 1);
  const contentY = new Spring(CFG.CLEAR, 0);
  let readyPhase = null;
  let lifted = false;

  const scene = new HeroScene(canvas, {
    onReady: () => {
      progress.cfg = CFG.PROGRESS_READY;
      progress.target = 1;
      readyPhase = performance.now();
      veil.classList.add('ready');
    },
    onError: (err) => {
      showBanner(`Asset load failed: ${err.message}. Check the network, or the asset host.`);
      progress.cfg = CFG.PROGRESS_READY;
      progress.target = 1;
      readyPhase = performance.now();
      veil.classList.add('ready');
    },
  });

  // Size the canvas to the hero.
  const resize = () => {
    const w = hero.clientWidth; const h = hero.clientHeight;
    scene.resize(w, h);
  };
  resize();
  addEventListener('resize', resize);

  // Pointer → scene, only on fine pointers.
  if (!matchMedia('(hover: none) and (pointer: coarse)').matches && !reduced) {
    addEventListener('pointermove', (e) => {
      scene.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    });
  }

  // Entrance reveals, played on handover.
  const entrance = [];
  entrance.push(reveal($('.hero-name'), { by: 'word', stagger: 110, cfg: CFG.REVEAL, trigger: 'manual', delay: 180 }));
  $$('.stats dd').forEach((el, i) => entrance.push(reveal(el, { by: 'letter', stagger: 26, cfg: CFG.FIGURE, delay: i * 90, trigger: 'manual' })));
  $$('.hero [data-enter]').forEach((el) => {
    const kind = el.dataset.enter;
    const delay = Number(el.dataset.delay) || 0;
    if (el.dataset.index !== undefined) { entrance.push(rise(el, { delay: 440 + Number(el.dataset.index) * 130, trigger: 'manual' })); return; }
    if (kind === 'fade') entrance.push(fade(el, { delay: 180, trigger: 'manual' }));
    else if (kind === 'rise') entrance.push(rise(el, { delay: delay || 180, trigger: 'manual' }));
  });
  $('.driver-id').style.opacity = 0;
  entrance.push(fade($('.driver-id'), { delay: 180, trigger: 'manual' }));
  entrance.push(rise($('.masthead'), { delay: 0, trigger: 'manual' }));

  // Veil drives: fill with progress, then the exit in three beats.
  const veilLoop = subscribe((now) => {
    progress.step(16);
    helmetFill.style.transform = `scaleY(${progress.value})`;
    meter.style.transform = `scaleX(${progress.value})`;

    if (readyPhase !== null) {
      const since = now - readyPhase;
      if (since >= 0) {
        contentOpacity.target = 0; contentY.target = -0.75;
        contentOpacity.step(16); contentY.step(16);
        veilContent.style.opacity = clamp01(contentOpacity.value);
        veilContent.style.transform = `translateY(${contentY.value * 1}rem)`;
      }
      if (since >= 430 + 240 && !lifted) {
        lifted = true;
        scene.beginRise();
        entrance.forEach((e) => e.play());
      }
      if (lifted) {
        veilOpacity.target = 0;
        veilOpacity.step(16);
        veil.style.opacity = clamp01(veilOpacity.value);
        if (veilOpacity.value <= 0.004) { veil.remove(); veilLoop(); }
      }
    }
  });

  // Scene render loop: only while the hero is near the viewport.
  let heroVisible = true;
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(hero);
  subscribe((now) => {
    if (!heroVisible || scrollY > innerHeight * 1.15) return;
    scene.update(now);
  }, () => (innerWidth < 1024 ? 1000 / 60 - 2 : 0));

  // Backstop: if the veil is still up after 3s with the scene ready, lift it.
  setTimeout(() => { if (readyPhase === null && !scene.ready) showBanner('Scene is still loading. If this persists, WebGL may be unavailable.'); }, 8000);
  void watch; void initChequer;
}

// ---------- Boot ----------
initStack();
initMenu();
initHero();
initSeason();
initTimeline();
initPaddock();
initFooter();
