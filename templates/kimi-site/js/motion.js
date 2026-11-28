import { subscribe } from './ticker.js';

// react-spring style configs, as the spec names them.
export const CFG = {
  REVEAL: { tension: 90, friction: 26 },
  ROW: { tension: 170, friction: 24 },
  SHEET: { tension: 190, friction: 26 },
  FIGURE: { tension: 200, friction: 24 },
  TYPE: { tension: 210, friction: 24 },
  YEAR: { tension: 190, friction: 24 },
  COPY: { tension: 110, friction: 26 },
  NAME: { tension: 190, friction: 24 },
  VEIL: { tension: 70, friction: 24 },
  CLEAR: { tension: 140, friction: 26 },
  LABEL: { tension: 110, friction: 26 },
  PROGRESS_WAIT: { tension: 10, friction: 30 },
  PROGRESS_READY: { tension: 170, friction: 26 },
  YEAR_SETTLE: { tension: 32, friction: 26 },
  TRIGGER: { tension: 140, friction: 30 },
};

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Damped spring, mass 1, stepped in 1ms substeps capped at 64ms per frame.
export class Spring {
  constructor(cfg, value = 0) {
    this.cfg = cfg;
    this.value = value;
    this.velocity = 0;
    this.target = value;
  }
  // Returns true while still moving.
  step(ms) {
    let left = Math.min(Math.max(ms, 0), 64);
    const { tension: k, friction: c } = this.cfg;
    while (left > 0) {
      const h = Math.min(1, left);
      left -= h;
      const dt = h / 1000;
      const a = -k * (this.value - this.target) - c * this.velocity;
      this.velocity += a * dt;
      this.value += this.velocity * dt;
    }
    if (Math.abs(this.velocity) < 0.01 && Math.abs(this.target - this.value) < 0.01) {
      this.value = this.target;
      this.velocity = 0;
      return false;
    }
    return true;
  }
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Plays a list of { sp: Spring, at: ms, apply(v) } items from a single start.
// trigger: 'mount' plays now, 'view' plays on entering the viewport, 'manual' waits for .play().
export function animate(items, { trigger = 'mount', el = null, rootMargin = '0px', onDone } = {}) {
  let t0 = null;
  let lastT = null;
  let off = null;

  const frame = (now) => {
    const elapsed = now - t0;
    const dt = lastT === null ? 0 : now - lastT;
    lastT = now;
    let busy = false;
    for (const it of items) {
      if (!it.go && elapsed >= it.at) { it.go = true; it.sp.target = 1; }
      const moving = it.sp.step(dt);
      if (moving || !it.go) busy = true;
      it.apply(it.sp.value);
    }
    if (!busy) { if (off) off(); off = null; onDone?.(); }
  };

  const play = () => {
    if (t0 !== null) return;
    if (reduced) {
      for (const it of items) { it.go = true; it.sp.value = it.sp.target = 1; it.apply(1); }
      onDone?.();
      return;
    }
    t0 = performance.now();
    off = subscribe(frame);
  };

  if (trigger === 'mount') play();
  else if (trigger === 'view' && el) onEnter(el, play, { rootMargin });
  return { play };
}

// Word or letter reveal. Each unit fades and rises on its own spring.
export function reveal(el, o = {}) {
  const by = o.by ?? 'word';
  const stagger = o.stagger ?? (by === 'word' ? 110 : 26);
  const cfg = o.cfg ?? CFG.REVEAL;
  const delay = o.delay ?? 0;
  const fromY = o.fromY ?? (by === 'word' ? 0.35 : 0.3);
  const text = el.textContent.replace(/\s+/g, ' ').trim();
  el.textContent = '';
  el.classList.add('rv');
  if (by === 'letter') el.classList.add('rv-letter');
  if (o.gap) el.style.columnGap = o.gap;
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text;
  el.append(sr);

  const parts = by === 'word' ? text.split(' ') : [...text].map((c) => (c === ' ' ? '\u00a0' : c));
  const items = parts.map((part, i) => {
    const s = document.createElement('span');
    s.className = 'u';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = part;
    el.append(s);
    const sp = new Spring(cfg, 0);
    return {
      sp,
      at: delay + i * stagger,
      apply: (v) => {
        s.style.opacity = clamp01(v);
        s.style.transform = `translateY(${(1 - v) * fromY}em)`;
      },
    };
  });
  return animate(items, { trigger: o.trigger ?? 'mount', el, rootMargin: o.rootMargin });
}

// Whole-element rise: opacity 0 -> 1, translateY(dy) -> 0.
export function rise(el, o = {}) {
  const dy = o.dy ?? 0.75;
  const base = o.base ?? '';
  el.style.opacity = 0;
  const sp = new Spring(o.cfg ?? CFG.COPY, 0);
  return animate(
    [{
      sp,
      at: o.delay ?? 0,
      apply: (v) => {
        el.style.opacity = clamp01(v);
        el.style.transform = `${base} translateY(${(1 - v) * dy}rem)`.trim();
      },
    }],
    { trigger: o.trigger ?? 'mount', el, rootMargin: o.rootMargin },
  );
}

// Fade only.
export function fade(el, o = {}) {
  el.style.opacity = 0;
  const sp = new Spring(o.cfg ?? CFG.REVEAL, 0);
  return animate(
    [{ sp, at: o.delay ?? 0, apply: (v) => { el.style.opacity = clamp01(v); } }],
    { trigger: o.trigger ?? 'mount', el, rootMargin: o.rootMargin },
  );
}

// Fires cb once when el enters the viewport (inset by rootMargin).
export function onEnter(el, cb, { rootMargin = '0px', once = true } = {}) {
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      cb();
      if (once) io.disconnect();
    }
  }, { rootMargin });
  io.observe(el);
  return io;
}

// Time-based tween, used for the lap and the heat cool.
export function tween(ms, onFrame, { ease = (t) => t, onDone } = {}) {
  let t0 = null;
  let off = null;
  off = subscribe((now) => {
    if (t0 === null) t0 = now;
    const u = Math.min(1, (now - t0) / ms);
    onFrame(ease(u));
    if (u >= 1) { off(); onDone?.(); }
  });
  return () => off();
}
export const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeOutCubic = (t) => 1 - (1 - t) ** 3;
export const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);

// Scroll position of an element against the viewport.
// start/end are "<elementAnchor>_<viewportAnchor>", e.g. "top_bottom".
const pos = (bb, vh, key) => {
  const [a, b] = key.split('_');
  const y = a === 'top' ? bb.top : a === 'center' ? bb.top + bb.height / 2 : bb.bottom;
  const v = b === 'top' ? 0 : b === 'center' ? vh / 2 : vh;
  return y - v;
};
export function progressOf(el, start, end) {
  const bb = el.getBoundingClientRect();
  const vh = innerHeight || 1;
  const s = pos(bb, vh, start);
  const e = pos(bb, vh, end);
  const len = Math.abs(s - e) || 1;
  return Math.min(Math.max(0, 1 - (s + len) / len), 1);
}

// Scrub: calls fn(progress) each frame while the element is in view,
// plus 10 frames after it leaves.
export function watch(el, start, end, fn, { framerate = 10 } = {}) {
  let visible = false;
  let linger = 0;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    linger = visible ? 10 : linger;
  });
  io.observe(el);
  const off = subscribe(() => {
    if (!visible && linger <= 0) return;
    if (!visible) linger -= 1;
    fn(progressOf(el, start, end));
  }, () => framerate);
  return () => { io.disconnect(); off(); };
}
