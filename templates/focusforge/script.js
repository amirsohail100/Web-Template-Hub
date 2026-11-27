import * as THREE from 'three';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'focusforge.v1';
const DUR = { focus: 25, short: 5, long: 15 };
const ACCENT = { focus: '#7cf7d4', short: '#ffb86b', long: '#a58bff' };
const CYCLE_LONG_EVERY = 4;

/* ================= Storage ================= */
let state = { tasks: [], days: {}, streak: 0, lastDay: '' };
const load = () => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      state.tasks = Array.isArray(o.tasks) ? o.tasks : [];
      state.days = o.days && typeof o.days === 'object' ? o.days : {};
      state.streak = Number(o.streak) || 0;
      state.lastDay = typeof o.lastDay === 'string' ? o.lastDay : '';
    }
  } catch (e) { state = { tasks: [], days: {}, streak: 0, lastDay: '' }; }
};
const save = () => {
  const keys = Object.keys(state.days).sort().slice(-30);
  const days = {};
  keys.forEach(k => { days[k] = state.days[k]; });
  state.days = days;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
};
const dayKey = (d = new Date()) => {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};
const addDays = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return dayKey(dt);
};
load();

/* ================= Toast + title flash ================= */
const toastEl = document.getElementById('toast');
let toastTimer = 0;
const toast = (msg) => {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 3500);
};
let titleTimer = 0;
const flashTitle = () => {
  document.title = 'DONE · FOCUSFORGE';
  clearTimeout(titleTimer);
  titleTimer = setTimeout(() => { document.title = 'FOCUSFORGE — 3D Productivity Studio'; }, 6000);
};

/* ================= Beep ================= */
let audioCtx = null;
const beep = () => {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.15;
    o.connect(g); g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + 0.25);
  } catch (e) { /* audio not available */ }
};

/* ================= Timer state ================= */
const timer = {
  mode: 'focus',
  running: false,
  remainingMs: DUR.focus * 60000,
  endAt: 0,
  cycle: 1,
};
const totalMs = () => DUR[timer.mode] * 60000;
const remainMs = () => (timer.running ? Math.max(0, timer.endAt - Date.now()) : timer.remainingMs);

const clockEl = document.getElementById('clock');
const mlabelEl = document.getElementById('mlabel');
const startBtn = document.getElementById('startBtn');
const modeBtns = [...document.querySelectorAll('[data-mode]')];
const timerPanel = document.getElementById('timerPanel');

const fmt = (ms) => {
  const s = Math.ceil(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
const LABEL = { focus: 'FOCUS', short: 'SHORT BREAK', long: 'LONG BREAK' };

function applyAccent() {
  document.documentElement.style.setProperty('--accent', ACCENT[timer.mode]);
  modeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === timer.mode)));
  mlabelEl.textContent = LABEL[timer.mode];
  startBtn.textContent = timer.running ? 'PAUSE' : (remainMs() < totalMs() ? 'RESUME' : 'START');
  flashTarget = 0;
  rebuildArcSoon();
}

function setMode(mode, { keepRunning = false } = {}) {
  timer.mode = mode;
  timer.remainingMs = totalMs();
  timer.running = keepRunning;
  if (keepRunning) timer.endAt = Date.now() + timer.remainingMs;
  applyAccent();
  renderClock();
}

function start() {
  if (timer.running) return;
  timer.running = true;
  timer.endAt = Date.now() + timer.remainingMs;
  applyAccent();
}
function pause() {
  if (!timer.running) return;
  timer.remainingMs = Math.max(0, timer.endAt - Date.now());
  timer.running = false;
  applyAccent();
}
function toggle() { timer.running ? pause() : start(); }
function reset() {
  timer.running = false;
  timer.remainingMs = totalMs();
  applyAccent();
  renderClock();
}

function nextMode() {
  if (timer.mode === 'focus') return timer.cycle % CYCLE_LONG_EVERY === 0 ? 'long' : 'short';
  return 'focus';
}
function skip() {
  if (timer.mode === 'focus') timer.cycle = timer.cycle + 0;
  const nm = nextMode();
  setMode(nm);
}

function completeSession() {
  const today = dayKey();
  if (timer.mode === 'focus') {
    state.days[today] = state.days[today] || { sessions: 0, minutes: 0 };
    state.days[today].sessions += 1;
    state.days[today].minutes += DUR.focus;
    if (state.lastDay === addDays(today, -1)) state.streak += 1;
    else if (state.lastDay !== today) state.streak = 1;
    state.lastDay = today;
    save();
    renderStats();
    toast('Session complete. Take a break.');
    const nm = timer.cycle % CYCLE_LONG_EVERY === 0 ? 'long' : 'short';
    timer.cycle += 1;
    setMode(nm);
  } else {
    toast('Break over. Back to focus.');
    setMode('focus');
  }
  beep();
  flashTitle();
  flare = 1;
}

/* ================= Stats ================= */
const sVal = document.getElementById('sVal');
const mVal = document.getElementById('mVal');
const kVal = document.getElementById('kVal');
const chart = document.getElementById('chart');
function renderStats() {
  const today = dayKey();
  const t = state.days[today] || { sessions: 0, minutes: 0 };
  sVal.textContent = t.sessions;
  mVal.textContent = t.minutes;
  kVal.textContent = (state.lastDay === today || state.lastDay === addDays(today, -1)) ? state.streak : 0;
  const bars = [];
  for (let i = 6; i >= 0; i--) bars.push(addDays(today, -i));
  const max = Math.max(25, ...bars.map(k => (state.days[k] || {}).minutes || 0));
  chart.innerHTML = '';
  bars.forEach(k => {
    const m = (state.days[k] || {}).minutes || 0;
    const d = document.createElement('div');
    d.style.height = Math.max(3, (m / max) * 100) + '%';
    if (k === today) d.className = 'today';
    d.title = k + ': ' + m + ' min';
    chart.appendChild(d);
  });
  document.getElementById('date').textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
}

/* ================= Tasks ================= */
const list = document.getElementById('list');
const counts = document.getElementById('counts');
const taskIn = document.getElementById('taskIn');
function renderTasks() {
  list.innerHTML = '';
  const open = state.tasks.filter(t => !t.done).sort((a, b) => a.created - b.created);
  const done = state.tasks.filter(t => t.done).sort((a, b) => a.created - b.created);
  const all = [...open, ...done];
  if (!all.length) {
    const e = document.createElement('li');
    e.className = 'empty';
    e.textContent = 'No tasks yet. Add one above.';
    list.appendChild(e);
  }
  all.forEach(t => {
    const li = document.createElement('li');
    li.className = 'task' + (t.done ? ' done' : '');
    const cb = document.createElement('button');
    cb.className = 'check';
    cb.type = 'button';
    cb.setAttribute('aria-label', (t.done ? 'Mark open: ' : 'Mark done: ') + t.text);
    cb.setAttribute('aria-pressed', String(t.done));
    cb.addEventListener('click', () => { t.done = !t.done; save(); renderTasks(); });
    const span = document.createElement('span');
    span.className = 't';
    span.textContent = t.text;
    const del = document.createElement('button');
    del.className = 'del';
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete task');
    del.textContent = '×';
    del.addEventListener('click', () => {
      state.tasks = state.tasks.filter(x => x.id !== t.id);
      save(); renderTasks(); toast('Task removed.');
    });
    li.append(cb, span, del);
    list.appendChild(li);
  });
  const openN = open.length, doneN = done.length;
  counts.textContent = `${openN} OPEN · ${doneN} DONE`;
}
document.getElementById('addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = taskIn.value.trim().slice(0, 120);
  if (!text) return;
  state.tasks.push({ id: Math.random().toString(36).slice(2, 10), text, done: false, created: Date.now() });
  taskIn.value = '';
  save(); renderTasks(); toast('Task added.');
});
document.getElementById('clearDone').addEventListener('click', () => {
  const before = state.tasks.length;
  state.tasks = state.tasks.filter(t => !t.done);
  if (state.tasks.length !== before) { save(); renderTasks(); toast('Done tasks cleared.'); }
});

/* ================= Controls ================= */
startBtn.addEventListener('click', toggle);
document.getElementById('resetBtn').addEventListener('click', reset);
document.getElementById('skipBtn').addEventListener('click', skip);
modeBtns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if (e.key === 'r' || e.key === 'R') reset();
  else if (e.key === '1') setMode('focus');
  else if (e.key === '2') setMode('short');
  else if (e.key === '3') setMode('long');
});

/* ================= 3D scene ================= */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x06070d, 1);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x06070d, 0.05);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0.3, 7);

const ring = new THREE.Group();
scene.add(ring);
const trackMat = new THREE.MeshBasicMaterial({ color: 0x7888c8, transparent: true, opacity: 0.18 });
ring.add(new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.07, 24, 160), trackMat));
const glowMat = new THREE.MeshBasicMaterial({ color: 0x7cf7d4, transparent: true, opacity: 0.4 });
ring.add(new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.02, 8, 200), glowMat));
const arcMat = new THREE.MeshBasicMaterial({ color: 0x7cf7d4 });
const arc = new THREE.Mesh(new THREE.BufferGeometry(), arcMat);
ring.add(arc);

let lastArcProgress = -1;
let arcAt = 0;
let arcPending = true;
function rebuildArcSoon() { arcPending = true; }
function rebuildArc(p) {
  const geo = new THREE.TorusGeometry(2.1, 0.11, 24, 160, Math.max(0.0001, Math.PI * 2 * p));
  geo.rotateZ(Math.PI / 2);
  arc.geometry.dispose();
  arc.geometry = geo;
  lastArcProgress = p;
}

const grid = new THREE.GridHelper(30, 30, 0x2a3350, 0x161c2e);
grid.position.y = -2.6;
grid.material.transparent = true;
grid.material.opacity = 0.5;
scene.add(grid);

const PN = 2000;
const pPos = new Float32Array(PN * 3);
for (let i = 0; i < PN; i++) {
  const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 4 + Math.random() * 5;
  const s = Math.sqrt(1 - u * u);
  pPos[i * 3] = r * s * Math.cos(th); pPos[i * 3 + 1] = r * u; pPos[i * 3 + 2] = r * s * Math.sin(th);
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pMat = new THREE.PointsMaterial({ size: 0.02, color: 0x7cf7d4, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
const particles = new THREE.Points(pGeo, pMat);
scene.add(particles);

const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
});

let flare = 0;
let flashTarget = 0;
const clock = new THREE.Clock();
const TMP = new THREE.Color();

function renderClock() {
  clockEl.textContent = fmt(remainMs());
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();

  // mode-complete check
  if (timer.running && Date.now() >= timer.endAt) {
    timer.running = false;
    timer.remainingMs = 0;
    completeSession();
  }

  // clock text + progress arc (throttled rebuild)
  renderClock();
  const prog = totalMs() > 0 ? 1 - remainMs() / totalMs() : 0;
  const now = performance.now();
  if ((arcPending || Math.abs(prog - lastArcProgress) > 0.002) && now - arcAt > 100) {
    rebuildArc(Math.min(1, Math.max(0, prog)));
    arcAt = now;
    arcPending = false;
  }

  // breathing while running, flare on completion
  mouse.sx += (mouse.x - mouse.sx) * 0.06;
  mouse.sy += (mouse.y - mouse.sy) * 0.06;
  const breath = (!reduced && timer.running) ? 1 + 0.015 * Math.sin(t * 1.6) : 1;
  flare *= 0.96;
  ring.scale.setScalar(breath + flare * 0.05);
  glowMat.opacity = 0.4 + flare * 0.5;
  ring.rotation.x = mouse.sy * 0.25;
  ring.rotation.y = mouse.sx * 0.35 + (reduced ? 0 : t * 0.05);

  // accent colour everywhere
  TMP.set(ACCENT[timer.mode]);
  arcMat.color.copy(TMP);
  glowMat.color.copy(TMP);
  pMat.color.copy(TMP);

  // particles drift
  if (!reduced) particles.rotation.y += dt * 0.02;

  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

/* ================= Boot ================= */
applyAccent();
renderTasks();
renderStats();
renderClock();
// keep the day rollover correct while the app stays open
setInterval(renderStats, 60000);
frame();
