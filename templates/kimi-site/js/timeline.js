import { reveal, rise, animate, Spring, CFG, clamp01, progressOf, watch } from './motion.js';
import { subscribe } from './ticker.js';
import { UI } from './config.js';

// Entries, copy and alt verbatim from the spec.
const ENTRIES = [
  { year: '2012', frame: 'centre', copy: '<b>The first kart.</b> At six, Kimi discovered karting — turning a childhood curiosity into something of his own.', alt: 'Kimi in kart overalls in the paddock, aged six' },
  { year: '2015', frame: 'side', align: 'right', alt: 'Kimi holding a karting trophy at sunset' },
  { year: '2019', frame: 'centre', copy: '<b>Finding his people.</b> Kimi joined the Mercedes Junior Programme, marking his first major step into professional motorsport.', alt: 'Kimi signing with the Mercedes junior team' },
  { year: '2021', frame: 'side', align: 'left', alt: 'Kimi beside a single-seater in the garage' },
  { year: '2024', frame: 'centre', copy: '<b>The year everything changed.</b> Formula 2 brought Kimi closer to F1, while Mercedes confirmed him as their future race driver.', alt: 'Kimi walking the pit lane in Mercedes kit' },
  { year: '2025', frame: 'side', align: 'right', alt: 'Kimi in the Mercedes garage' },
  { year: '2026', frame: 'centre', copy: '<b>From karts to f1.</b> Kimi is now racing at the highest level, with Bologna still his anchor — family, home and life beyond racing.', alt: 'The Mercedes-AMG F1 car on track' },
];

const PARALLAX = { plate: { side: 60, centre: 20 }, copy: 110 };
const COPY_LEFT = 1020;
const PX = (v) => `${((v / 1440) * 100).toFixed(4)}cqw`;
const DASHES = 0;
void DASHES;

// Plate outline path, normalised clip path and outline in plate box units.
const PLATE_OUTLINE = "M13.6168 0.497469H697.378C700.858 0.497469 704.195 1.38786 706.655 2.97277C709.115 4.55769 710.498 6.70729 710.498 8.94869V411.208C710.498 413.449 709.115 415.599 706.655 417.183C704.195 418.768 700.858 419.659 697.378 419.659H460.249C454.073 419.659 447.976 420.555 442.411 422.281C436.847 424.008 431.958 426.519 428.107 429.63L399.246 452.95C395.559 455.928 390.878 458.333 385.55 459.986C380.223 461.639 374.385 462.497 368.472 462.497H13.6168C10.1373 462.497 6.80038 461.607 4.34003 460.022C1.87968 458.437 0.497469 456.288 0.497469 454.046V8.94869C0.497469 6.70729 1.87968 4.55769 4.34003 2.97277C6.80038 1.38786 10.1373 0.497469 13.6168 0.497469Z";
const PLATE_CLIP = "M 0.01915,0.00107H 0.98085C 0.98574,0.00107 0.99044,0.00300 0.99390,0.00642C 0.99736,0.00984 0.99930,0.01449 0.99930,0.01933V 0.88815C 0.99930,0.89299 0.99736,0.89763 0.99390,0.90105C 0.99044,0.90448 0.98574,0.90640 0.98085,0.90640H 0.64733C 0.63864,0.90640 0.63007,0.90834 0.62224,0.91206C 0.61442,0.91579 0.60754,0.92122 0.60212,0.92794L 0.56153,0.97830C 0.55635,0.98474 0.54976,0.98993 0.54227,0.99350C 0.53478,0.99707 0.52656,0.99892 0.51825,0.99892H 0.01915C 0.01426,0.99892 0.00956,0.99700 0.00610,0.99358C 0.00264,0.99016 0.00070,0.98551 0.00070,0.98067V 0.01933C 0.00070,0.01449 0.00264,0.00984 0.00610,0.00642C 0.00956,0.00300 0.01426,0.00107 0.01915,0.00107Z";

export function initTimeline() {
  // Shared clipPath for every plate (objectBoundingBox).
  const svgNS = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(svgNS, 'svg');
  defs.setAttribute('width', '0');
  defs.setAttribute('height', '0');
  defs.setAttribute('style', 'position:absolute');
  defs.innerHTML = `<defs><clipPath id="plate-clip" clipPathUnits="objectBoundingBox"><path d="${PLATE_CLIP}"/></clipPath></defs>`;
  document.body.appendChild(defs);

  const section = document.querySelector('[data-timeline]');
  const rows = section.querySelector('[data-rows]');
  const railSvg = section.querySelector('[data-rail-svg]');
  const railProgress = section.querySelector('[data-rail-progress]');
  const railMark = section.querySelector('[data-rail-mark]');

  // Build rows.
  const rowEls = ENTRIES.map((entry, i) => {
    const row = document.createElement('div');
    row.className = `row ${entry.frame}`;
    row.dataset.index = String(i);

    const plate = document.createElement('div');
    plate.className = 'plate';
    const plateStyle = entry.frame === 'centre'
      ? `left: 50%; transform: translateX(-50%); width: ${PX(710)};`
      : entry.align === 'right'
        ? `right: ${PX(32)}; width: ${PX(333)};`
        : `left: ${PX(32)}; width: ${PX(333)};`;
    plate.setAttribute('style', plateStyle);
    plate.innerHTML = `
      <div class="plate-clip"><div class="plate-slot"><img src="${UI.replace('/hero/ui', '')}/timeline/${entry.year}.webp" alt="${entry.alt}" loading="lazy" style="top:-10%"></div></div>
      <svg class="plate-outline" viewBox="0 0 710.995 462.995" preserveAspectRatio="none" aria-hidden="true"><path d="${PLATE_OUTLINE}" fill="none"/></svg>`;
    row.appendChild(plate);

    const year = document.createElement('span');
    year.className = 'year';
    year.textContent = entry.year;
    year.style.fontSize = PX(36);
    year.style.left = entry.frame === 'centre' ? '50%' : entry.align === 'right' ? `calc(100% - ${PX(32 + 166)})` : `calc(${PX(32 + 166)})`;
    row.appendChild(year);

    if (entry.copy) {
      const p = document.createElement('p');
      p.className = 'copy';
      p.style.left = PX(COPY_LEFT);
      p.style.width = PX(entry.copy.length > 240 ? 278 : 272);
      p.innerHTML = entry.copy;
      row.appendChild(p);
    }
    rows.appendChild(row);
    return { row, plate, year, entry, copy: row.querySelector('.copy') };
  });

  // Plate hover dims the other rows.
  rowEls.forEach(({ row, plate }) => {
    plate.addEventListener('pointerenter', () => {
      rows.classList.add('dim');
      row.classList.add('hovered');
    });
    plate.addEventListener('pointerleave', () => {
      rows.classList.remove('dim');
      row.classList.remove('hovered');
    });
  });

  // Year letters, then settle to 0.4 on centre rows.
  rowEls.forEach(({ year, entry }) => {
    reveal(year, { by: 'letter', stagger: 26, cfg: CFG.YEAR, trigger: 'view', rootMargin: '0px 0px -25% 0px' });
    if (entry.frame === 'centre') {
      year.addEventListener('transitionend', () => {});
      const settle = new Spring(CFG.YEAR_SETTLE, 1);
      let t0 = null;
      const trig = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        trig.disconnect();
        setTimeout(() => {
          const off = subscribe((now) => {
            if (t0 === null) t0 = now;
            if (now - t0 < 2200) return;
            settle.target = 0.4;
            const moving = settle.step(16);
            year.style.opacity = String(settle.value);
            if (!moving) off();
          });
        }, 0);
      }, { rootMargin: '0px 0px -25% 0px' });
      trig.observe(year);
    }
  });

  // Copy rise at +220.
  rowEls.forEach(({ copy }) => { if (copy) rise(copy, { delay: 220, base: 'translateY(-50%)', trigger: 'view', rootMargin: '0px 0px -25% 0px' }); });

  // Parallax: each layer moves on top from +travel to -travel.
  rowEls.forEach(({ row, plate, copy }) => {
    const side = row.classList.contains('side');
    const plateTravel = side ? PARALLAX.plate.side : PARALLAX.plate.centre;
    const slot = plate.querySelector('.plate-slot');
    const img = slot.querySelector('img');
    watch(row, 'top_bottom', 'bottom_top', (p) => {
      const off = (1 - 2 * p);
      if (copy) copy.style.top = `calc(50% + ${PX(off * PARALLAX.copy)})`;
      plate.style.top = `${PX(off * plateTravel)}`;
    });
    watch(plate, 'top_bottom', 'top_center', (p) => {
      const v = -10 + 10 * clamp01(p);
      img.style.top = `${v}%`;
    });
  });

  // Rail: drawn in real pixels. Solid to 98, gap, dashed to the foot.
  // Progress fills to the resting point; the marker turns five times over that run.
  const heights = ENTRIES.map((e) => (e.frame === 'centre' ? 462 : 217));
  const restingFrac = (() => {
    const lastTop = 169 + heights.slice(0, -1).reduce((a, b) => a + b, 0);
    const rest = lastTop + heights[heights.length - 1] / 2 - 50;
    const total = 169 + heights.reduce((a, b) => a + b, 0);
    return rest / total;
  })();
  const railLines = railSvg.querySelectorAll('line');
  const drawRail = () => {
    const h = railSvg.clientHeight || 1;
    railSvg.setAttribute('viewBox', `0 0 16 ${h}`);
    railLines[0].setAttribute('y2', '98');
    railLines[1].setAttribute('y1', '102');
    railLines[1].setAttribute('y2', String(h));
  };
  drawRail();
  addEventListener('resize', drawRail);
  watch(section, 'center_top', 'bottom_bottom', (p) => {
    const h = railSvg.clientHeight || 1;
    const runFrac = p * restingFrac;
    const runPx = runFrac * h;
    railProgress.setAttribute('y', '0');
    railProgress.setAttribute('height', String(runPx));
    const turns = (runFrac / restingFrac) * 1800;
    railMark.setAttribute('transform', `translate(8 ${runPx}) rotate(${turns}) translate(-4.5 -4.5)`);
  });
}
