import { subscribe } from './ticker.js';
import { reveal, fade, rise, watch, onEnter, Spring, CFG, clamp01 } from './motion.js';

const LINE_SCALE = 3.8; const LINE_COUNT = 2.5; const WAVE_AMOUNT = 0.37; const WAVE_SPEED = 1.66; const LINE_OPACITY = 0.85;
const CELLS = 96;

// The hero's contour field, marched on a 2D canvas (same field, same constants).
const field = (x, y, t) => {
  let f = Math.sin(x * 1.0 + t * 0.6) * 0.5;
  f += Math.sin(y * 0.85 - t * 0.45) * 0.45;
  f += Math.sin((x + y) * 0.65 + t * 0.35) * 0.35;
  f += Math.sin((x - y) * 0.95 - t * 0.55) * 0.25;
  return f * 0.5 + 0.5;
};

export function contourCanvas(canvas, colour, { onlyInView = true } = {}) {
  const ctx = canvas.getContext('2d');
  const start = performance.now();
  let inView = true;
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; });
  io.observe(canvas);

  const draw = (now) => {
    if (!inView && onlyInView) return;
    const r = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
      canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
    }
    ctx.setTransform(r, 0, 0, r, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const t = ((now - start) / 1000) * WAVE_SPEED;
    const cols = w >= h ? CELLS : Math.max(8, Math.round((CELLS * w) / h));
    const rows = Math.max(8, Math.round((cols * h) / w));
    const stepX = w / cols; const stepY = h / rows; const aspect = w / h;
    const values = new Float32Array((cols + 1) * (rows + 1));
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i <= cols; i += 1) {
        const nx = ((i / cols) * 2 - 1) * aspect * LINE_SCALE;
        const ny = ((j / rows) * 2 - 1) * LINE_SCALE;
        const qx = nx + Math.sin(ny * 0.8 + t * 0.7) * WAVE_AMOUNT;
        const qy = ny + Math.cos(nx * 0.7 - t * 0.6) * WAVE_AMOUNT;
        values[j * (cols + 1) + i] = field(qx, qy, t) * LINE_COUNT;
      }
    }
    ctx.strokeStyle = colour; ctx.lineWidth = 1; ctx.globalAlpha = LINE_OPACITY;
    ctx.beginPath();
    for (let level = 0.5; level < LINE_COUNT; level += 1) {
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          const a = values[j * (cols + 1) + i]; const b = values[j * (cols + 1) + i + 1];
          const c = values[(j + 1) * (cols + 1) + i + 1]; const d = values[(j + 1) * (cols + 1) + i];
          const index = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
          if (index === 0 || index === 15) continue;
          const x0 = i * stepX; const y0 = j * stepY;
          const top = [x0 + stepX * ((level - a) / (b - a)), y0];
          const right = [x0 + stepX, y0 + stepY * ((level - b) / (c - b))];
          const bottom = [x0 + stepX * ((level - d) / (c - d)), y0 + stepY];
          const left = [x0, y0 + stepY * ((level - a) / (d - a))];
          const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
          switch (index) {
            case 1: case 14: seg(left, bottom); break;
            case 2: case 13: seg(bottom, right); break;
            case 3: case 12: seg(left, right); break;
            case 4: case 11: seg(top, right); break;
            case 6: case 9: seg(top, bottom); break;
            case 7: case 8: seg(left, top); break;
            case 5: seg(left, top); seg(bottom, right); break;
            case 10: seg(left, bottom); seg(top, right); break;
            default: break;
          }
        }
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  subscribe((now) => draw(now), () => 24);
  return draw;
}

export function initPaddock() {
  const section = document.querySelector('[data-paddock]');
  const contours = section.querySelector('[data-paddock-contours]');
  contourCanvas(contours, 'rgba(9,10,11,0.08)');

  const figure = section.querySelector('[data-paddock-figure]');
  watch(section, 'top_bottom', 'bottom_top', (p) => {
    figure.style.top = `${-3.3333 * p}cqw`;
  });

  // Dark band carried in from the figure's fade is CSS; calendar draws
  // connectors and rounds in the band.
  const cal = section.querySelector('[data-calendar]');
  const links = cal.querySelector('[data-cal-links]');
  const linkDefs = [
    { x: 416, w: 126, dir: 1 }, { x: 580, w: 128, dir: 1 },
    { x: 743, w: 136, dir: -1 }, { x: 914, w: 124, dir: -1 },
  ];
  const svgNS = 'http://www.w3.org/2000/svg';
  const lines = linkDefs.map((l) => {
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', String(l.x));
    line.setAttribute('x2', String(l.x + l.w));
    line.setAttribute('y1', '131.5');
    line.setAttribute('y2', '131.5');
    links.appendChild(line);
    return { line, dir: l.dir };
  });
  // Dash crawl: the two left of live crawl right, the two right crawl left.
  subscribe((now) => {
    const u = (now % 5200) / 5200;
    lines.forEach(({ line, dir }) => {
      line.style.strokeDashoffset = String(-dir * u * 11.45);
    });
  }, () => 16);

  // Live pulse.
  const pulse = section.querySelector('[data-pulse]');
  subscribe((now) => {
    const v = (now % 3200) / 3200;
    const e = 1 - (1 - v) * (1 - v);
    pulse.setAttribute('r', String(5.5 + e * 5.5 * 3.4));
    pulse.style.opacity = String(0.5 * (1 - e) * (1 - e));
  }, () => 16);

  // Intro, masthead, report, button.
  section.querySelectorAll('[data-reveal="word"]').forEach((el) => {
    reveal(el, { by: 'word', stagger: Number(el.dataset.stagger) || 130, trigger: 'view', rootMargin: '0px 0px -25% 0px' });
  });
  section.querySelectorAll('.cta-story').forEach((el) => rise(el, { delay: 260, trigger: 'view' }));

  // Panels with rule draws.
  section.querySelectorAll('.stats-panel dd').forEach((dd, i) => {
    reveal(dd, { by: 'letter', stagger: 24, cfg: CFG.FIGURE, delay: 120 + i * 90, trigger: 'view' });
  });
  section.querySelectorAll('.panel[data-enter="fade"]').forEach((el) => fade(el, { delay: Number(el.dataset.delay) || 0, trigger: 'view' }));
}
