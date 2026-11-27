import Lenis from "lenis";

/* ---- Lenis ---- */
const lenis = new Lenis({ smoothWheel: true });
window.lenis = lenis;
const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
requestAnimationFrame(raf);
lenis.stop();
window.scrollTo(0, 0);

/* ---- Adaptive grid above 1920 ---- */
const FONT_BASE = 16, BASE_W = 1920, COEF = 0.6666;
function applyAdaptiveGrid(){
  const w = window.innerWidth;
  const reduction = ((BASE_W - w) / BASE_W) * 100 * COEF;
  const size = FONT_BASE - (FONT_BASE * reduction) / 100;
  if (size > FONT_BASE) document.documentElement.style.fontSize = size + "px";
  else document.documentElement.style.removeProperty("font-size");
}
applyAdaptiveGrid();
addEventListener("resize", applyAdaptiveGrid);

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- Preloader: count 0→100 over 2000ms, then 200ms delay, then wipe ---- */
const pre = document.getElementById("preloader");
const plCount = document.getElementById("plCount");
const plBrand = document.getElementById("plBrand");
function finishPreloader(){
  lenis.start();
  pre.classList.add("done");
  pre.setAttribute("aria-hidden", "true");
  startHero();
}
if (reduced) {
  finishPreloader();
} else {
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / 2000);
    plCount.innerHTML = Math.round(p * 100) + '<span>%</span>';
    if (p < 1) { requestAnimationFrame(tick); return; }
    pre.classList.add("pl-fade");
    setTimeout(() => {
      pre.classList.add("up");
      setTimeout(finishPreloader, 650);
    }, 200 + 300);
  };
  requestAnimationFrame(tick);
}

/* ---- Hero reveal (letters + staged reveals, timed after preloader) ---- */
function startHero(){
  const name = document.getElementById("heroName");
  const words = ["Marcus", "Vane"];
  name.innerHTML = "";
  words.forEach((w, li) => {
    const line = document.createElement("span");
    [...w].forEach((ch, i) => {
      const s = document.createElement("span");
      s.className = "letter";
      s.textContent = ch;
      s.style.setProperty("--d", (li * 240 + i * 52) + "ms");
      line.appendChild(s);
    });
    name.appendChild(line);
  });
  const base = reduced ? 0 : 2500;
  name.querySelectorAll(".letter").forEach((el) => {
    const d = parseInt(el.style.getPropertyValue("--d"), 10);
    el.style.setProperty("--d", (base + d) + "ms");
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    name.querySelectorAll(".letter").forEach((el) => el.classList.add("on"));
  }));

  const roles = document.querySelectorAll("#roles .u");
  const rolesDelay = reduced ? 0 : 0;
  roles.forEach((el, i) => el.style.setProperty("--d", (reduced ? 0 : 2700 + i * 80) + "ms"));
  const roleItems = document.querySelectorAll("#roles .u");
  setTimeout(() => roleItems.forEach((el) => el.classList.add("on")), rolesDelay + 30);

  const desc = document.getElementById("heroDesc");
  setTimeout(() => desc.classList.add("in"), reduced ? 0 : 2900);
  setTimeout(() => document.getElementById("scrollCue").classList.add("on"), reduced ? 0 : 3400);
  // cue below: eyebrow rule
  document.querySelector("#scrollCue .eyebrow").innerHTML = '<i></i>Scroll to enter';
}

/* ---- In-view reveals (play once, threshold 0) ---- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add("in");
    if (el.dataset.lines !== undefined) {
      // line stagger already set via --d on each .u
    }
    io.unobserve(el);
  });
}, { threshold: 0 });
document.querySelectorAll("[data-in],[data-lines]").forEach((el) => {
  if (reduced) el.classList.add("in"); else io.observe(el);
});
// Heading lines trigger their own .on class via the section observer
const lineIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.querySelectorAll(".u").forEach((u) => u.classList.add("on"));
      lineIO.unobserve(e.target);
    }
  });
}, { threshold: 0 });
document.querySelectorAll("[data-lines]").forEach((el) => {
  if (reduced) el.querySelectorAll(".u").forEach((u) => u.classList.add("on"));
  else lineIO.observe(el);
});

/* ---- Liquid image: imperative spring on the SVG filter ---- */
const canHover = matchMedia("(hover:hover) and (min-width:769px)").matches;
class Spring {
  constructor(v){ this.v = v; this.x = v; this.t = v; this.k = 140; this.c = 13; this.raf = 0; }
  set(t){ this.t = t; if (!this.raf) this.raf = requestAnimationFrame(this.step.bind(this)); }
  step(){
    const dt = 1 / 60;
    const a = -this.k * (this.x - this.t) - this.c * this.v;
    this.v += a * dt; this.x += this.v * dt;
    this.apply(this.x);
    if (Math.abs(this.v) > 0.01 || Math.abs(this.t - this.x) > 0.01) this.raf = requestAnimationFrame(this.step.bind(this));
    else { this.x = this.t; this.v = 0; this.apply(this.x); this.raf = 0; }
  }
}
document.querySelectorAll(".liquid[data-liquid]").forEach((fig, idx) => {
  const img = fig.querySelector("img, video");
  const turb = fig.querySelector("[data-turb]");
  const disp = fig.querySelector("[data-disp]");
  const filterEl = fig.querySelector("filter");
  if (!img || !turb || !disp) return;
  filterEl.id = filterEl.id + "-" + idx;
  img.style.filter = `url(#${filterEl.id})`;
  const maxScale = parseFloat(fig.dataset.liquid) || 1;
  const s = new Spring(1);
  const f = new Spring(0.009);
  s.apply = (v) => disp.setAttribute("scale", v.toFixed(3));
  f.apply = (v) => turb.setAttribute("baseFrequency", v.toFixed(5));
  if (maxScale <= 1 && !canHover) return;
  if (!canHover) return;
  fig.addEventListener("pointerenter", () => { s.set(maxScale); f.set(0.022); });
  fig.addEventListener("pointerleave", () => { s.set(1); f.set(0.009); });
});

/* ---- Voices: active selection + word-by-word quote reveal ---- */
const VOICES = [
  { q: "Marcus saw the market three years before the rest of us. Betting alongside him changed the trajectory of my entire career.", n: "Elena Cardoso", r: "Managing Partner, Meridian Ventures", img: "voice-01.webp", alt: "Elena Cardoso" },
  { q: "He doesn't just write checks — he gets in the trenches at 6am and refuses to leave until the impossible part is solved.", n: "David Okonkwo", r: "Founder & CEO, Cadence Health", img: "voice-02.webp", alt: "David Okonkwo" },
  { q: "The most demanding mentor I've ever had, and the only reason our company survived its first winter. Relentless, generous, right.", n: "Priya Nandakumar", r: "CEO, Northwind Energy", img: "voice-03.webp", alt: "Priya Nandakumar" },
];
const ASSET_V = "https://api.getlayers.ai/storage/v1/object/public/public/assets/marcus-vane-6799bd1fb6/voices/";
const quoteEl = document.getElementById("quoteText");
const byEl = document.getElementById("quoteBy");
const voiceImg = document.getElementById("voiceImg");
const voicePortrait = document.getElementById("voicePortrait");
function renderQuote(i){
  const v = VOICES[i];
  quoteEl.innerHTML = "";
  const open = document.createTextNode("“");
  quoteEl.appendChild(open);
  v.q.split(" ").forEach((w, wi, arr) => {
    const s = document.createElement("span");
    s.className = "word";
    s.textContent = w;
    s.style.setProperty("--d", (wi * 22) + "ms");
    quoteEl.appendChild(s);
    if (wi < arr.length - 1) quoteEl.appendChild(document.createTextNode(" "));
  });
  quoteEl.appendChild(document.createTextNode("”"));
  byEl.textContent = v.n + " — " + v.r;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    quoteEl.querySelectorAll(".word").forEach((s) => s.classList.add("on"));
  }));
  voiceImg.src = ASSET_V + v.img;
  voiceImg.alt = v.alt;
}
const buttons = document.querySelectorAll("#voiceList button");
function setVoice(i){
  buttons.forEach((b, k) => {
    const on = k === i;
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.parentElement.classList.toggle("on", on);
  });
  renderQuote(i);
}
buttons.forEach((b, i) => {
  b.addEventListener("mouseenter", () => { if (matchMedia("(hover:hover)").matches) setVoice(i); });
  b.addEventListener("focus", () => setVoice(i));
  b.addEventListener("click", () => setVoice(i));
});
setVoice(0);
if (!reduced) {
  const vIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { voicePortrait.classList.add("in"); vIO.disconnect(); } }), { threshold: 0 });
  vIO.observe(voicePortrait);
} else voicePortrait.classList.add("in");

/* ---- Mobile menu ---- */
const burger = document.getElementById("burger");
const menu = document.getElementById("menu");
function closeMenu(){ menu.classList.remove("open"); burger.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }
burger.addEventListener("click", () => {
  const open = !menu.classList.contains("open");
  menu.classList.toggle("open", open);
  burger.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", open ? "true" : "false");
});

/* ---- Smooth anchor scroll via Lenis ---- */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    closeMenu();
    lenis.scrollTo(target);
  });
});

/* ---- Scroll cue: hide when the hero scrolls away ---- */
addEventListener("scroll", () => {
  const cue = document.getElementById("scrollCue");
  if (cue && cue.classList.contains("on") && scrollY > innerHeight * 0.2) cue.classList.remove("on");
}, { passive: true });
