import { reveal, rise, watch, progressOf } from './motion.js';
import { contourCanvas } from './paddock.js';

export function initFooter() {
  const foot = document.querySelector('[data-foot]');
  const panelCanvas = foot.querySelector('[data-foot-contours]');
  contourCanvas(panelCanvas, 'rgba(255,255,255,0.1)');

  // Figure rides back into place as the page reaches its end.
  const figure = foot.querySelector('[data-foot-figure]');
  watch(foot, 'top_bottom', 'bottom_bottom', (p) => {
    const travel = 60 * (1 - progressOf(foot, 'top_bottom', 'bottom_bottom'));
    void p;
    figure.style.transform = `translateY(${travel}px)`;
  });

  // Nav letters, then the rest.
  foot.querySelectorAll('.foot-nav a').forEach((a) => {
    reveal(a, { by: 'letter', stagger: 22, delay: Number(a.dataset.delay) || 0, cfg: { tension: 170, friction: 24 }, trigger: 'view', rootMargin: '0px 0px -10% 0px' });
  });
  foot.querySelectorAll('[data-reveal="word"]').forEach((el) => {
    reveal(el, { by: 'word', stagger: 130, trigger: 'view', rootMargin: '0px 0px -10% 0px' });
  });
  foot.querySelectorAll('[data-enter="rise"]').forEach((el) => {
    rise(el, { delay: Number(el.dataset.delay) || 0, trigger: 'view', rootMargin: '0px 0px -10% 0px' });
  });
}
