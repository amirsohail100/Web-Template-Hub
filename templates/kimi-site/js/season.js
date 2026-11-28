import { subscribe } from './ticker.js';
import { onEnter, watch, tween, easeInOutSine, easeOutCubic, reveal, rise, fade, reduced, Spring, CFG, clamp01 } from './motion.js';
import { CIRCUIT_PATH, CIRCUIT_MARKERS, CUMULATIVE, TOTAL } from './circuit.js';

const LAP_MS = 6000;
const LINE_WIDTH = 5.9;
const GLOW_WIDTH = 15;
const HEAD_UNITS = 210;
const CORNER_BRAKE = 9;
const accentRGB = [2, 210, 227];
const brightRGB = [141, 243, 250];
const whiteRGB = [255, 255, 255];
const rgb = (c, a) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${a})`;
const mixC = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// Pacing from curvature: slower in corners, quicker on straights.
const TIME_AT = (() => {
  const P = CIRCUIT_PATH;
  const count = P.length;
  const turn = new Array(count).fill(0);
  for (let i = 1; i < count - 1; i += 1) {
    const [ax, ay] = P[i - 1]; const [bx, by] = P[i]; const [cx, cy] = P[i + 1];
    const ux = bx - ax; const uy = by - ay; const vx = cx - bx; const vy = cy - by;
    const l = (Math.hypot(ux, uy) || 1) * (Math.hypot(vx, vy) || 1);
    turn[i] = Math.acos(Math.min(1, Math.max(-1, (ux * vx + uy * vy) / l)));
  }
  const w = 6;
  const smoothed = turn.map((_, i) => {
    let sum = 0; let n = 0;
    for (let j = Math.max(0, i - w); j <= Math.min(count - 1, i + w); j += 1) { sum += turn[j]; n += 1; }
    return sum / n;
  });
  const acc = [0];
  for (let i = 1; i < count; i += 1) {
    const span = CUMULATIVE[i] - CUMULATIVE[i - 1];
    const speed = 1 / (1 + CORNER_BRAKE * smoothed[i]);
    acc.push(acc[i - 1] + span / speed);
  }
  const total = acc[count - 1] || 1;
  return acc.map((v) => v / total);
})();

const distanceAtTime = (time) => {
  if (time <= 0) return 0;
  if (time >= 1) return TOTAL;
  let lo = 0; let hi = TIME_AT.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (TIME_AT[mid] <= time) lo = mid; else hi = mid; }
  const span = TIME_AT[hi] - TIME_AT[lo] || 1;
  const ratio = (time - TIME_AT[lo]) / span;
  return CUMULATIVE[lo] + (CUMULATIVE[hi] - CUMULATIVE[lo]) * ratio;
};

const trailUpTo = (distance) => {
  const out = [];
  for (let i = 0; i < CIRCUIT_PATH.length; i += 1) {
    if (CUMULATIVE[i] <= distance) { out.push(CIRCUIT_PATH[i]); continue; }
    const a = CIRCUIT_PATH[i - 1]; const b = CIRCUIT_PATH[i];
    const r = (distance - CUMULATIVE[i - 1]) / (CUMULATIVE[i] - CUMULATIVE[i - 1]);
    out.push([a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]);
    break;
  }
  return out;
};

// ---------- Season trace: lap canvas ----------
function initTrace(canvas) {
  const ctx = canvas.getContext('2d');
  const bpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = 1440 * bpr; canvas.height = 800 * bpr;
  canvas.style.width = '1440px'; canvas.style.height = '800px';
  ctx.setTransform(bpr, 0, 0, bpr, 0, 0);

  let heat = 1;
  let lap = 0;

  const drawTrail = (points) => {
    if (points.length < 2) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = (pts, from = 0) => {
      ctx.beginPath(); ctx.moveTo(pts[from][0], pts[from][1]);
      for (let i = from + 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    };
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgb(accentRGB, 0.05); ctx.lineWidth = GLOW_WIDTH; stroke(points);
    ctx.strokeStyle = rgb(accentRGB, 0.1); ctx.lineWidth = GLOW_WIDTH * 0.45; stroke(points);
    ctx.restore();
    const head = Math.max(2, Math.round(HEAD_UNITS / 3));
    const from = Math.max(0, points.length - head);
    const tip = points[points.length - 1];
    const hot = ctx.createLinearGradient(points[from][0], points[from][1], tip[0], tip[1]);
    hot.addColorStop(0, rgb(accentRGB, 0));
    hot.addColorStop(0.45, rgb(accentRGB, 0.9));
    hot.addColorStop(1, rgb(mixC(accentRGB, brightRGB, heat), 1));
    ctx.strokeStyle = hot; ctx.lineWidth = LINE_WIDTH; stroke(points, from);
    const coreFrom = Math.max(0, points.length - Math.round(head * 0.42));
    if (points.length - coreFrom > 1) {
      const core = ctx.createLinearGradient(points[coreFrom][0], points[coreFrom][1], tip[0], tip[1]);
      core.addColorStop(0, rgb(brightRGB, 0));
      core.addColorStop(1, rgb(whiteRGB, 0.95 * heat));
      ctx.strokeStyle = core; ctx.lineWidth = LINE_WIDTH * 0.38; stroke(points, coreFrom);
    }
  };

  const render = () => {
    ctx.clearRect(0, 0, 1440, 800);
    const distance = distanceAtTime(lap);
    const points = trailUpTo(distance);
    drawTrail(points);
    if (points.length > 1) {
      const [tx, ty] = points[points.length - 1];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const spark = ctx.createRadialGradient(tx, ty, 0, tx, ty, LINE_WIDTH * 2.6);
      spark.addColorStop(0, rgb(whiteRGB, 0.85 * heat));
      spark.addColorStop(0.35, rgb(brightRGB, 0.4 * heat));
      spark.addColorStop(1, rgb(accentRGB, 0));
      ctx.fillStyle = spark; ctx.beginPath(); ctx.arc(tx, ty, LINE_WIDTH * 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const m of CIRCUIT_MARKERS) {
      if (distance < m.d) continue;
      const age = Math.min(1, (distance - m.d) / 90);
      const radius = 12 + (1 - age) * 14;
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, radius);
      g.addColorStop(0, rgb(brightRGB, 0.5 + 0.45 * (1 - age)));
      g.addColorStop(0.45, rgb(accentRGB, 0.32));
      g.addColorStop(1, rgb(accentRGB, 0));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(m.x, m.y, radius, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  };

  let armed = false;
  const onArrive = () => {
    tween(LAP_MS, (u) => { lap = u; render(); }, { ease: easeInOutSine, onDone: () => {
      tween(800, (u) => { heat = 1 - u; render(); }, { ease: easeOutCubic, onDone: () => { armed = true; } });
    } });
  };
  onEnter(canvas, onArrive, { rootMargin: '0px', once: true });
  return { isArmed: () => armed, render };
}

// ---------- Halftone: stand-in landmass, lit by the reticle ----------
const PITCH_X = 7.8; const PITCH_Y = 7.7; const ORIGIN_X = 5.0; const ORIGIN_Y = 16.64;
const DOT_R = 1.75;
const MAP_W = 2560; const MAP_H = 1440;
const MAP_SX = 1438.43 / MAP_W;     // map units -> artboard px
const MAP_SY = 809.11 / MAP_H;
const MAP_OY = -4.559;
const SEED_T = 0.7; const FILL_T = 1;
const THRESH = 0.34;
const RETICLE_OPEN = 420; const RETICLE_CORE = 54; const RETICLE_ARM = 0.82;

function buildDots() {
  const xs = []; const ys = []; const cols = []; const rows = [];
  for (let j = 0; ORIGIN_Y + j * PITCH_Y < MAP_H; j += 1) {
    for (let i = 0; ORIGIN_X + i * PITCH_X < MAP_W; i += 1) {
      const x = ORIGIN_X + i * PITCH_X; const y = ORIGIN_Y + j * PITCH_Y;
      const nx = (x / MAP_W) * 2 - 1; const ny = (y / MAP_H) * 2 - 1;
      const land = nx * nx * 0.9 + ny * ny * 1.6 + 0.3 * Math.sin(3 * nx + 1.2) * Math.cos(2.2 * ny) < 0.78;
      if (!land) continue;
      xs.push(x); ys.push(y); cols.push(i); rows.push(j);
    }
  }
  return { xs, ys, cols, rows, count: xs.length };
}

function initHalftone(canvas, stage, section) {
  const dots = buildDots();
  const bpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = 1440 * bpr; canvas.height = 800 * bpr;
  canvas.style.width = '1440px'; canvas.style.height = '800px';
  const ctx = canvas.getContext('2d');

  const baked = document.createElement('canvas');
  baked.width = canvas.width; baked.height = canvas.height;
  const bctx = baked.getContext('2d');
  const toArt = () => [bpr * MAP_SX, 0, 0, bpr * MAP_SY, 0, bpr * MAP_OY];
  bctx.setTransform(...toArt());
  bctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--map-dot').trim() || '#7a7a7a';
  bctx.beginPath();
  for (let k = 0; k < dots.count; k += 1) {
    bctx.moveTo(dots.xs[k] + DOT_R, dots.ys[k]);
    bctx.arc(dots.xs[k], dots.ys[k], DOT_R, 0, Math.PI * 2);
  }
  bctx.fill();

  const level = new Float32Array(dots.count);
  const pointer = { x: MAP_W / 2, y: MAP_H / 2, heat: 0, on: false, tx: MAP_W / 2, ty: MAP_H / 2 };
  let spread = 0;
  let armed = false;
  const accent = '#02d2e3'; const white = '#ffffff';

  const onMove = (e) => {
    const r = section.getBoundingClientRect();
    const sx = stage.getBoundingClientRect();
    const scale = sx.width / 1440 || 1;
    const artX = (e.clientX - sx.left) / scale;
    const artY = (e.clientY - sx.top) / scale;
    pointer.tx = (artX - 0) / MAP_SX;
    pointer.ty = (artY - MAP_OY) / MAP_SY;
    pointer.on = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  const off = () => { pointer.on = false; };

  let last = null;
  let dirty = true;
  const frame = (now) => {
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!armed) return;
    if (!pointer.on && pointer.heat <= 0.001) return;
    const k = 1 - Math.exp(-dt / 0.07);
    const prevX = pointer.x; const prevY = pointer.y;
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    const speed = Math.hypot(pointer.x - prevX, pointer.y - prevY) / Math.max(dt, 1e-3);
    const wantSpread = Math.max(0, 1 - speed / 900);
    spread += (wantSpread - spread) * (1 - Math.exp(-dt / (wantSpread > spread ? 0.2 : 0.1)));
    const wantHeat = pointer.on ? 0.95 : 0;
    pointer.heat += (wantHeat - pointer.heat) * (1 - Math.exp(-dt / (wantHeat > pointer.heat ? 0.14 : 0.3)));
    if (pointer.heat < 0.005) { pointer.heat = 0; spread = 0; }

    level.fill(0);
    const reach = RETICLE_OPEN * spread;
    const arm = RETICLE_ARM * pointer.heat;
    if (pointer.heat > 0) {
      for (let k2 = 0; k2 < dots.count; k2 += 1) {
        const dx = Math.abs(dots.xs[k2] - pointer.x);
        const dy = Math.abs(dots.ys[k2] - pointer.y);
        let v = 0;
        if (reach > 1 && dy < PITCH_Y * 0.5) v = Math.max(v, (1 - dx / reach) * arm);
        if (reach > 1 && dx < PITCH_X * 0.5) v = Math.max(v, (1 - dy / reach) * arm);
        const d = Math.hypot(dx, dy) / RETICLE_CORE;
        if (d < 1) v = Math.max(v, (1 - d) * (1 - d) * pointer.heat);
        if (v > 0) level[k2] = Math.max(level[k2], v);
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baked, 0, 0);
    ctx.setTransform(...toArt());
    const span = 1 - THRESH;
    for (let k2 = 0; k2 < dots.count; k2 += 1) {
      if (level[k2] < THRESH) continue;
      ctx.clearRect(dots.xs[k2] - DOT_R - 0.5, dots.ys[k2] - DOT_R - 0.5, DOT_R * 2 + 1, DOT_R * 2 + 1);
    }
    for (let k2 = 0; k2 < dots.count; k2 += 1) {
      const v = level[k2];
      if (v < THRESH) continue;
      if ((dots.cols[k2] + dots.rows[k2]) & 1) continue;
      const t = Math.min(1, (v - THRESH) / span);
      const side = PITCH_X * (SEED_T + (FILL_T - SEED_T) * t);
      ctx.fillStyle = v > 0.8 ? white : v > 0.5 ? brightOf() : accent;
      ctx.fillRect(dots.xs[k2] - side / 2, dots.ys[k2] - side / 2, side, side);
    }
    dirty = false;
  };
  const brightOf = () => '#8df3fa';

  const drawBase = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(baked, 0, 0); };
  drawBase();
  void dirty;

  section.addEventListener('pointermove', onMove);
  section.addEventListener('pointerleave', off);
  document.addEventListener('pointerleave', off);
  window.addEventListener('blur', off);
  if (!matchMedia('(hover: none) and (pointer: coarse)').matches && !reduced) {
    subscribe(frame, () => 0);
  }
  return { arm: () => { armed = true; } };
}

// ---------- Chequered seam (carry light into dark) ----------
export function initChequer(band, canvas, sectionEl, carry = 'light') {
  const ctx = canvas.getContext('2d');
  const CELL = 24; const SOLID_UNTIL = 0.16; const LIFT = 2; const ACCENT_SHARE = 0.06;
  const noise = (x, y) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const surface = carry === 'light' ? '#f7fafb' : '#090a0b';
  const accent = '#02d2e3';
  const render = (progress) => {
    const r = Math.min(devicePixelRatio || 1, 2);
    const w = band.clientWidth; const h = band.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
      canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
    }
    ctx.setTransform(r, 0, 0, r, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cell = CELL;
    const columns = Math.ceil(w / cell); const rows = Math.ceil(h / cell);
    const lift = progress * LIFT;
    for (let y = 0; y < rows; y += 1) {
      const depth = y / Math.max(1, rows - 1) + lift;
      if (depth > 1) break;
      const solid = depth <= SOLID_UNTIL;
      const fade = clamp01(1 - (depth - SOLID_UNTIL) / (1 - SOLID_UNTIL));
      if (!solid && fade <= 0) break;
      for (let x = 0; x < columns; x += 1) {
        if (!solid) {
          if ((x + y) % 2 !== 0) continue;
          if (noise(x, y) > fade) continue;
        }
        ctx.fillStyle = !solid && noise(x + 101, y + 57) < ACCENT_SHARE ? accent : surface;
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  };
  const off = watch(band, 'top_bottom', 'top_top', (p) => render(p));
  window.addEventListener('resize', () => render(progressOfBand(band)));
  return { render, off };
}
const progressOfBand = (band) => {
  const bb = band.getBoundingClientRect();
  return Math.min(1, Math.max(0, 1 - bb.top / (innerHeight || 1)));
};

// ---------- Stage fit ----------
function fitStage(stage, section) {
  const apply = () => {
    const w = section.clientWidth; const h = section.clientHeight;
    const holder = stage.parentElement;
    let s;
    let tx; let ty;
    if (w >= 1024) {
      s = Math.max(w / 1440, h / 800);
      tx = (w - 1440 * s) / 2; ty = (h - 800 * s) / 2;
    } else {
      const box = { x: 130, y: 90, w: 1180, h: 620 };
      s = w / box.w;
      tx = (w - box.w * s) / 2 - box.x * s;
      ty = (h - box.h * s) / 2 - box.y * s;
    }
    holder.querySelector('[data-season-map]').style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
  };
  apply();
  addEventListener('resize', apply);
}

export function initSeason() {
  const section = document.querySelector('[data-season]');
  const stage = section.querySelector('[data-season-stage]');
  const map = section.querySelector('[data-season-map]');
  const traceCanvas = section.querySelector('[data-trace]');
  const haltCanvas = section.querySelector('[data-halftone]');
  const chequerEl = section.querySelector('[data-chequer]');
  const chequerCanvas = section.querySelector('[data-chequer-canvas]');

  fitStage(stage, section);
  const trace = initTrace(traceCanvas);
  const halftone = initHalftone(haltCanvas, map, section);

  // Standings and rule.
  const standings = section.querySelector('[data-standings]');
  onEnter(section, () => {
    fade(standings, { delay: 260, trigger: 'mount' });
  }, { rootMargin: '0px 0px -20% 0px' });

  // Headline and intro.
  section.querySelectorAll('[data-reveal="word"]').forEach((el) => {
    const stagger = Number(el.dataset.stagger) || 110;
    const r = reveal(el, { by: 'word', stagger, delay: el.classList.contains('season-intro') ? 260 : 0, trigger: 'view', rootMargin: '0px 0px -25% 0px' });
    void r;
  });
  section.querySelectorAll('[data-reveal="letter"]').forEach((el) => reveal(el, { by: 'letter', stagger: 22, trigger: 'view', rootMargin: '0px 0px -25% 0px' }));

  // Rule draws in.
  const rule = section.querySelector('[data-rule]');
  rule.style.transformOrigin = 'left';
  const ruleSp = new Spring(CFG.REVEAL, 0);
  onEnter(rule, () => {
    const t0 = performance.now() + 260;
    const off = subscribe(() => {
      if (performance.now() < t0) return;
      ruleSp.target = 1;
      if (!ruleSp.step(16)) off();
      rule.style.transform = `scaleX(${ruleSp.value})`;
      rule.style.opacity = clamp01(ruleSp.value);
    });
  });

  // Chequer seam.
  initChequer(chequerEl, chequerCanvas, section, 'light');

  // Standings: globe spin and letter reveals.
  const meridian = section.querySelector('[data-meridian]');
  let turn = 0;
  subscribe((now) => {
    turn = ((now % 10000) / 10000) * Math.PI * 2;
    meridian.setAttribute('rx', String(Math.max(0.5, Math.abs(Math.cos(turn)) * 18)));
  }, () => 16);

  // Standings rows.
  standings.querySelectorAll('dd').forEach((dd, i) => {
    const dt = dd.previousElementSibling;
    if (dt) reveal(dt, { by: 'letter', stagger: 22, delay: 430 + i * 110, trigger: 'view' });
    reveal(dd, { by: 'letter', stagger: 22, delay: 430 + i * 110 + 70, trigger: 'view' });
  });

  // Reticle arms on once the lap cools (halftone watches its own armed flag).
  // Trace and halftone are driven by the same section; halftone arms after the lap.
  const armTimer = setInterval(() => {
    if (trace.isArmed()) { halftone.arm(); clearInterval(armTimer); }
  }, 100);

  // Map grid crawl and ping.
  const axes = [...section.querySelectorAll('[data-axis]')];
  let offset = 0;
  subscribe((now) => {
    offset = ((now % 7000) / 7000) * 20.5;
    axes.forEach((a) => a.style.strokeDashoffset = String(-offset));
  }, () => 16);
  const ping = section.querySelector('[data-ping]');
  subscribe((now) => {
    const v = (now % 4200) / 4200;
    const e = 1 - (1 - v) * (1 - v);
    ping.setAttribute('r', String(10.63 + e * 86));
    ping.style.opacity = String(0.4 * (1 - e) * (1 - e));
  }, () => 16);
}
