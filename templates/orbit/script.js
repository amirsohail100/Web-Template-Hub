import * as THREE from 'three';

/* ================= Utilities ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (k, n) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
const PRIO = { 3: { name: 'High', cls: 'hi', hex: '#ff6b8a' }, 2: { name: 'Medium', cls: 'md', hex: '#ffb86b' }, 1: { name: 'Low', cls: 'lo', hex: '#7cf7d4' } };
const STATUS = { todo: 'To do', doing: 'Doing', done: 'Done' };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ================= State ================= */
const KEY = 'orbit.v2';
const defaults = () => ({
  v: 2, seeded: false, tasks: [], projects: [{ id: 'p-general', name: 'General', color: '#7cf7d4' }],
  goals: [], habits: [], days: {}, settings: { focus: 25, short: 5, long: 15, accent: '#7cf7d4', sound: true },
});
let S;
function load() {
  const base = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return base;
    return { ...base, ...o, settings: { ...base.settings, ...(o.settings || {}) } };
  } catch (e) { return base; }
}
function save() {
  const keys = Object.keys(S.days).sort().slice(-60);
  const days = {};
  keys.forEach(k => { days[k] = S.days[k]; });
  S.days = days;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable */ }
}
S = load();
if (!S.seeded) {
  S.seeded = true;
  S.tasks.push(
    { id: uid(), title: 'Plan the week', status: 'todo', priority: 3, project: 'p-general', due: dayKey(), est: 20, spent: 0, created: Date.now() - 3000, doneAt: 0 },
    { id: uid(), title: 'Reply to 5 emails', status: 'todo', priority: 2, project: 'p-general', due: '', est: 15, spent: 0, created: Date.now() - 2000, doneAt: 0 },
    { id: uid(), title: '30 min deep work', status: 'doing', priority: 3, project: 'p-general', due: '', est: 30, spent: 0, created: Date.now() - 1000, doneAt: 0 },
  );
  S.goals.push({ id: uid(), title: 'Read 12 books', target: 12, current: 0, unit: 'books', created: Date.now() });
  S.habits.push({ id: uid(), name: 'Water', log: {} }, { id: uid(), name: 'Walk', log: {} });
  save();
}
const projById = (id) => S.projects.find(p => p.id === id) || S.projects[0];
const openTasks = () => S.tasks.filter(t => t.status !== 'done');
const dayStats = (k) => S.days[k] || { focusMin: 0, sessions: 0 };

/* ================= Toasts + title ================= */
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 380); }, 3200);
}
let titleT = 0;
function flashTitle() {
  document.title = 'DONE · ORBIT';
  clearTimeout(titleT);
  titleT = setTimeout(() => { document.title = 'ORBIT — Productivity Command Center'; }, 6000);
}
function beep() {
  if (!S.settings.sound) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    beep.ctx = beep.ctx || new AC();
    const o = beep.ctx.createOscillator(), g = beep.ctx.createGain();
    o.frequency.value = 880; g.gain.value = 0.15;
    o.connect(g); g.connect(beep.ctx.destination);
    o.start(); o.stop(beep.ctx.currentTime + 0.25);
  } catch (e) { /* no audio */ }
}

/* ================= Accent ================= */
function applyAccent() {
  document.documentElement.style.setProperty('--accent', S.settings.accent);
  if (typeof coreLight !== 'undefined') coreLight.color.set(S.settings.accent);
}

/* ================= Views ================= */
const VIEW_CAM = { dash: [0, 0.4, 9], focus: [0, 0, 6.5] };
const DEFAULT_CAM = [0, 0, 12];
let view = 'dash';
function go(v) {
  view = v;
  $$('.view').forEach(s => s.classList.toggle('on', s.dataset.view === v));
  $$('.nav-btn').forEach(b => b.setAttribute('aria-current', b.dataset.view === v ? 'page' : 'false'));
  $('#vTitle').textContent = $(`.view[data-view="${v}"]`).dataset.title;
  renderView();
  if (v === 'focus') renderFocusSelect();
  sceneVisibility();
}
$$('.nav-btn').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
const DATE_TXT = () => new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase();
$('#vDate').textContent = DATE_TXT();

function renderView() {
  if (view === 'dash') renderDash();
  if (view === 'tasks') renderKanban();
  if (view === 'goals') renderGoals();
  if (view === 'habits') renderHabits();
  if (view === 'insights') renderInsights();
  if (view === 'settings') renderSettings();
  if (view === 'focus') { renderSessions(); renderFocusClock(); }
  renderBadges();
  syncOrbs();
}

/* ================= Tasks: mutate ================= */
function addTask(title, opts = {}) {
  const t = {
    id: uid(), title: title.trim().slice(0, 120), status: opts.status || 'todo',
    priority: opts.priority || 2, project: opts.project || S.projects[0].id,
    due: opts.due || '', est: opts.est || 0, spent: 0, created: Date.now(), doneAt: 0,
  };
  S.tasks.push(t);
  save();
  renderView();
  toast('Task added');
  return t;
}
function setStatus(id, status) {
  const t = S.tasks.find(x => x.id === id);
  if (!t || t.status === status) return;
  t.status = status;
  t.doneAt = status === 'done' ? Date.now() : 0;
  save();
  renderView();
  if (status === 'done') { burst(new THREE.Vector3(0, 0, 0), accentColor(), 70); toast(`Moved to DONE: ${t.title}`); }
}
function removeTask(id) {
  S.tasks = S.tasks.filter(x => x.id !== id);
  save(); renderView();
}

/* ================= Dashboard ================= */
function renderDash() {
  const today = dayKey();
  const open = openTasks();
  const doneToday = S.tasks.filter(t => t.doneAt && dayKey(new Date(t.doneAt)) === today).length;
  const hab = S.habits.length;
  const habDone = S.habits.filter(h => h.log[today]).length;
  $('#kOpen').textContent = open.length;
  $('#kDone').textContent = doneToday;
  $('#kFocus').textContent = dayStats(today).focusMin;
  $('#kHab').textContent = `${habDone}/${hab}`;

  const next = [...open].sort((a, b) => b.priority - a.priority || (a.due || '9999').localeCompare(b.due || '9999') || a.created - b.created).slice(0, 5);
  const ul = $('#nextList');
  ul.innerHTML = '';
  if (!next.length) ul.innerHTML = '<li class="empty" style="cursor:default">Nothing open. Enjoy the quiet.</li>';
  next.forEach(t => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="dot ${PRIO[t.priority].cls}" style="background:currentColor"></span><span class="t">${esc(t.title)}</span><span class="d">${t.due ? esc(t.due.slice(5)) : ''}</span>`;
    li.addEventListener('click', () => openEditor(t));
    ul.appendChild(li);
  });
}
$('#quickAdd').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const v = e.target.value.trim();
  if (!v) return;
  addTask(v, { priority: 2, status: 'todo' });
  e.target.value = '';
});

/* ================= Kanban ================= */
const dragState = { id: null };
function renderKanban() {
  const f = $('#projFilter');
  if (!f.dataset.ready || f.dataset.n !== String(S.projects.length)) {
    const cur = f.value;
    f.innerHTML = '<option value="">All projects</option>' + S.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    f.value = S.projects.some(p => p.id === cur) ? cur : '';
    f.dataset.ready = '1'; f.dataset.n = String(S.projects.length);
  }
  const pf = f.value;
  $$('.col').forEach(col => {
    const st = col.dataset.status;
    const list = col.querySelector('.list');
    const items = S.tasks.filter(t => t.status === st && (!pf || t.project === pf))
      .sort((a, b) => b.priority - a.priority || a.created - b.created);
    col.querySelector('.cnt').textContent = items.length;
    list.innerHTML = '';
    if (!items.length) { list.innerHTML = '<div class="empty">Drop tasks here</div>'; }
    items.forEach(t => {
      const p = projById(t.project);
      const c = document.createElement('div');
      c.className = 'card';
      c.draggable = true;
      c.dataset.id = t.id;
      const idx = ['todo', 'doing', 'done'].indexOf(st);
      c.innerHTML = `
        <div class="ttl">${esc(t.title)}</div>
        <div class="meta">
          <span class="dot ${PRIO[t.priority].cls}" style="background:currentColor"></span>${PRIO[t.priority].name}
          <span class="chip" style="border-color:${esc(p.color)}66">${esc(p.name)}</span>
          ${t.due ? `<span>due ${esc(t.due.slice(5))}</span>` : ''}
          <span class="mono">${t.spent}/${t.est || 0}m</span>
        </div>
        <div class="acts">
          <div class="l">
            <button class="btn sm" data-mv="-1" aria-label="Move left" ${idx === 0 ? 'disabled' : ''}>◀</button>
            <button class="btn sm" data-mv="1" aria-label="Move right" ${idx === 2 ? 'disabled' : ''}>▶</button>
          </div>
          <div class="l"><button class="btn sm" data-edit aria-label="Edit task">Edit</button></div>
        </div>`;
      c.addEventListener('dragstart', () => { dragState.id = t.id; c.classList.add('dragging'); });
      c.addEventListener('dragend', () => { c.classList.remove('dragging'); dragState.id = null; });
      c.querySelectorAll('[data-mv]').forEach(b => b.addEventListener('click', () => {
        const order = ['todo', 'doing', 'done'];
        const ni = clamp(idx + Number(b.dataset.mv), 0, 2);
        setStatus(t.id, order[ni]);
      }));
      c.querySelector('[data-edit]').addEventListener('click', () => openEditor(t));
      list.appendChild(c);
    });
  });
}
$$('.col').forEach(col => {
  col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
  col.addEventListener('dragleave', () => col.classList.remove('over'));
  col.addEventListener('drop', (e) => {
    e.preventDefault();
    col.classList.remove('over');
    if (dragState.id) setStatus(dragState.id, col.dataset.status);
  });
});
$('#projFilter').addEventListener('change', renderKanban);

/* ================= Focus timer ================= */
const timer = { mode: 'focus', running: false, remainingMs: 0, endAt: 0, cycle: 1 };
const MODE_LABEL = { focus: 'FOCUS', short: 'SHORT BREAK', long: 'LONG BREAK' };
const durMs = (m) => (S.settings[m] || 25) * 60000;
const remainMs = () => (timer.running ? Math.max(0, timer.endAt - Date.now()) : timer.remainingMs);
timer.remainingMs = durMs('focus');
const clockEl = $('#clock');
const flabelEl = $('#flabel');
const startBtn = $('#startBtn');
const fmt = (ms) => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function renderFocusSelect() {
  const sel = $('#focusTask');
  const cur = sel.value;
  const open = openTasks();
  sel.innerHTML = '<option value="">No task</option>' + open.map(t => `<option value="${t.id}">${esc(t.title)}</option>`).join('');
  if (open.some(t => t.id === cur)) sel.value = cur;
}
function renderFocusClock() {
  clockEl.textContent = fmt(remainMs());
  flabelEl.textContent = MODE_LABEL[timer.mode];
  startBtn.textContent = timer.running ? 'PAUSE' : (remainMs() < durMs(timer.mode) ? 'RESUME' : 'START');
  $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === timer.mode)));
}
function renderSessions() {
  const today = dayKey();
  const st = dayStats(today);
  const el = $('#sessList');
  el.innerHTML = '';
  for (let i = 0; i < st.sessions; i++) {
    const s = document.createElement('span');
    s.textContent = `#${i + 1} · ${S.settings.focus}m`;
    el.appendChild(s);
  }
  if (!st.sessions) el.innerHTML = '<span>No sessions yet today</span>';
}
function setMode(m, opts = {}) {
  timer.mode = m;
  timer.running = !!opts.run;
  timer.remainingMs = durMs(m);
  if (timer.running) timer.endAt = Date.now() + timer.remainingMs;
  renderFocusClock();
  flare = 0.4;
  arcDirty = true;
}
function toggleTimer() {
  if (timer.running) { timer.remainingMs = Math.max(0, timer.endAt - Date.now()); timer.running = false; }
  else { timer.running = true; timer.endAt = Date.now() + timer.remainingMs; }
  renderFocusClock();
}
function resetTimer() { timer.running = false; timer.remainingMs = durMs(timer.mode); renderFocusClock(); arcDirty = true; }
function skipTimer() {
  const nm = timer.mode === 'focus' ? (timer.cycle % 4 === 0 ? 'long' : 'short') : 'focus';
  setMode(nm);
}
function completeTimer() {
  timer.running = false;
  timer.remainingMs = 0;
  beep();
  flashTitle();
  flare = 1;
  burst(new THREE.Vector3(0, 0, 0), accentColor(), 90);
  if (timer.mode === 'focus') {
    const today = dayKey();
    S.days[today] = { focusMin: 0, sessions: 0, ...(S.days[today] || {}) };
    S.days[today].focusMin += S.settings.focus;
    S.days[today].sessions += 1;
    const t = S.tasks.find(x => x.id === $('#focusTask').value);
    if (t) t.spent += S.settings.focus;
    save();
    toast('Session complete. Take a break.');
    const nm = timer.cycle % 4 === 0 ? 'long' : 'short';
    timer.cycle += 1;
    setMode(nm);
  } else {
    save();
    toast('Break over. Back to focus.');
    setMode('focus');
  }
  renderView();
}
$$('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
startBtn.addEventListener('click', toggleTimer);
$('#resetBtn').addEventListener('click', resetTimer);
$('#skipBtn').addEventListener('click', skipTimer);

/* ================= Goals ================= */
function renderGoals() {
  const list = $('#goalList');
  list.innerHTML = '';
  if (!S.goals.length) list.innerHTML = '<div class="empty">No goals yet. Add one above.</div>';
  S.goals.forEach(g => {
    const pct = g.target ? clamp(g.current / g.target, 0, 1) : 0;
    const el = document.createElement('div');
    el.className = 'panel goal';
    el.innerHTML = `
      <div style="font-weight:600;font-size:15px">${esc(g.title)}</div>
      <div class="bar"><i style="width:${(pct * 100).toFixed(1)}%"></i></div>
      <div class="nums">${g.current} / ${g.target} ${esc(g.unit)} · ${Math.round(pct * 100)}%</div>
      <div class="ctl">
        <button class="btn sm" data-d="-1" aria-label="Decrease">−</button>
        <button class="btn sm" data-d="1" aria-label="Increase">+</button>
        <input type="number" min="1" max="1000" value="1" aria-label="Step" class="step">
        <span style="flex:1"></span>
        <button class="btn sm danger" data-del>Delete</button>
      </div>`;
    el.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
      const step = clamp(Number(el.querySelector('.step').value) || 1, 1, 1000);
      const before = g.current;
      g.current = clamp(g.current + Number(b.dataset.d) * step, 0, g.target * 10);
      save(); renderGoals(); renderBadges();
      if (before < g.target && g.current >= g.target) { burst(new THREE.Vector3(0, 0, 0), accentColor(), 120); toast(`Goal reached: ${g.title}`); }
    }));
    el.querySelector('[data-del]').addEventListener('click', () => {
      S.goals = S.goals.filter(x => x.id !== g.id); save(); renderGoals();
    });
    list.appendChild(el);
  });
}
$('#goalForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('#gTitle').value.trim().slice(0, 120);
  const target = clamp(Number($('#gTarget').value) || 1, 1, 100000);
  const unit = $('#gUnit').value.trim().slice(0, 20) || 'items';
  if (!title) return;
  S.goals.push({ id: uid(), title, target, current: 0, unit, created: Date.now() });
  save(); e.target.reset(); $('#gTarget').value = 10; $('#gUnit').value = 'items';
  renderGoals(); toast('Goal added');
});

/* ================= Habits ================= */
function habitStreak(h) {
  const today = dayKey();
  let d = h.log[today] ? today : addDays(today, -1);
  let n = 0;
  while (h.log[d]) { n++; d = addDays(d, -1); }
  return n;
}
function renderHabits() {
  const tbl = $('#habitTable');
  const days = [];
  for (let i = 13; i >= 0; i--) days.push(addDays(dayKey(), -i));
  const today = dayKey();
  let html = '<thead><tr><th style="text-align:left">HABIT</th>';
  days.forEach(d => {
    const dt = new Date(d + 'T00:00:00');
    html += `<th>${dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}<span class="n">${dt.getDate()}</span></th>`;
  });
  html += '<th></th></tr></thead><tbody>';
  if (!S.habits.length) html += `<tr><td colspan="${days.length + 2}" class="empty">No habits yet. Add one above.</td></tr>`;
  S.habits.forEach(h => {
    html += `<tr data-h="${h.id}"><td class="name">${esc(h.name)}<span class="streak">STREAK ${habitStreak(h)}</span></td>`;
    days.forEach(d => {
      html += `<td><button class="cell ${h.log[d] ? 'on' : ''} ${d === today ? 'today' : ''}" data-d="${d}" aria-label="${esc(h.name)} ${d}" aria-pressed="${!!h.log[d]}"></button></td>`;
    });
    html += `<td><button class="btn sm danger" data-del="${h.id}">Delete</button></td></tr>`;
  });
  html += '</tbody>';
  tbl.innerHTML = html;
  tbl.querySelectorAll('.cell').forEach(b => b.addEventListener('click', () => {
    const h = S.habits.find(x => x.id === b.closest('tr').dataset.h);
    if (!h) return;
    h.log[b.dataset.d] = !h.log[b.dataset.d];
    if (!h.log[b.dataset.d]) delete h.log[b.dataset.d];
    save(); renderHabits(); renderBadges();
  }));
  tbl.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    S.habits = S.habits.filter(x => x.id !== b.dataset.del); save(); renderHabits(); renderBadges();
  }));
}
$('#habitForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#hName').value.trim().slice(0, 60);
  if (!name) return;
  S.habits.push({ id: uid(), name, log: {} });
  save(); e.target.reset(); renderHabits(); renderBadges(); toast('Habit added');
});

/* ================= Insights ================= */
function renderInsights() {
  const today = dayKey();
  const week = []; for (let i = 6; i >= 0; i--) week.push(addDays(today, -i));
  const doneWeek = S.tasks.filter(t => t.doneAt && week.includes(dayKey(new Date(t.doneAt)))).length;
  const focusWeek = week.reduce((a, d) => a + dayStats(d).focusMin, 0);
  const habCells = S.habits.length * 7;
  const habHit = habCells ? week.reduce((a, d) => a + S.habits.filter(h => h.log[d]).length, 0) : 0;
  const habRate = habCells ? Math.round(habHit / habCells * 100) : 0;
  const goalAvg = S.goals.length ? Math.round(S.goals.reduce((a, g) => a + clamp(g.current / g.target, 0, 1), 0) / S.goals.length * 100) : 0;
  const cards = [
    ['TASKS DONE · 7D', doneWeek, ''], ['FOCUS MIN · 7D', focusWeek, ''],
    ['HABIT RATE · 7D', habRate, '%'], ['GOALS AVG', goalAvg, '%'],
  ];
  $('#insCards').innerHTML = cards.map(([k, v, s]) => `<div class="panel tilt stat"><div class="k">${k}</div><div class="v">${v}${s}</div></div>`).join('');
  $$('#insCards .tilt').forEach(c => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.transform = `perspective(700px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
    });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });
  const max = Math.max(60, ...week.map(d => dayStats(d).focusMin));
  $('#chart').innerHTML = week.map(d => {
    const m = dayStats(d).focusMin;
    const dt = new Date(d + 'T00:00:00');
    return `<div class="bar-col"><b>${m}</b><div class="bar" data-h="${(m / max * 100).toFixed(1)}" style="height:0"></div><span>${dt.toLocaleDateString(undefined, { weekday: 'short' })}</span></div>`;
  }).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('#chart .bar').forEach(b => { b.style.height = b.dataset.h + '%'; });
  }));
}

/* ================= Settings ================= */
const ACCENTS = ['#7cf7d4', '#ffb86b', '#a58bff', '#ff6b8a'];
function renderSettings() {
  $('#sFocus').value = S.settings.focus;
  $('#sShort').value = S.settings.short;
  $('#sLong').value = S.settings.long;
  $('#sSound').checked = S.settings.sound;
  $('#swatches').innerHTML = ACCENTS.map(c => `<button type="button" style="background:${c};color:${c}" data-c="${c}" aria-pressed="${S.settings.accent === c}" aria-label="Accent ${c}"></button>`).join('');
  $$('#swatches button').forEach(b => b.addEventListener('click', () => {
    S.settings.accent = b.dataset.c; save(); applyAccent(); renderSettings();
  }));
  $('#projList').innerHTML = S.projects.map(p => `
    <div class="proj" data-p="${p.id}">
      <span class="dot" style="background:${esc(p.color)};color:${esc(p.color)}"></span>
      <input type="text" value="${esc(p.name)}" maxlength="30" aria-label="Project name">
      <button class="btn sm danger" data-pdel ${p.id === 'p-general' ? 'disabled' : ''}>Delete</button>
    </div>`).join('');
  $$('#projList .proj').forEach(row => {
    const p = S.projects.find(x => x.id === row.dataset.p);
    row.querySelector('input').addEventListener('change', (e) => {
      p.name = e.target.value.trim().slice(0, 30) || p.name; save(); renderSettings(); renderKanban();
    });
    row.querySelector('[data-pdel]').addEventListener('click', () => {
      S.tasks.forEach(t => { if (t.project === p.id) t.project = 'p-general'; });
      S.projects = S.projects.filter(x => x.id !== p.id);
      save(); renderSettings(); renderView(); toast('Project removed, tasks moved to General');
    });
  });
}
['sFocus', 'sShort', 'sLong'].forEach((id, i) => {
  const key = ['focus', 'short', 'long'][i];
  $('#' + id).addEventListener('change', (e) => {
    S.settings[key] = clamp(Number(e.target.value) || 1, 1, 120);
    e.target.value = S.settings[key];
    save();
    if (!timer.running && timer.mode === key) resetTimer();
    if (!timer.running && timer.mode === 'focus' && key === 'focus') resetTimer();
    renderFocusClock();
  });
});
$('#sSound').addEventListener('change', (e) => { S.settings.sound = e.target.checked; save(); });
$('#pAdd').addEventListener('click', () => {
  const name = $('#pName').value.trim().slice(0, 30);
  if (!name) return;
  const color = ACCENTS[S.projects.length % ACCENTS.length];
  S.projects.push({ id: uid(), name, color });
  $('#pName').value = '';
  save(); renderSettings(); renderKanban(); toast('Project added');
});
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `orbit-backup-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Exported');
});
$('#importFile').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const o = JSON.parse(r.result);
      if (!o || !Array.isArray(o.tasks)) throw new Error('bad');
      S = { ...defaults(), ...o, settings: { ...defaults().settings, ...(o.settings || {}) } };
      save(); applyAccent(); renderView(); renderSettings(); toast('Imported');
    } catch (err) { toast('Import failed: not a valid ORBIT backup'); }
  };
  r.readAsText(f);
  e.target.value = '';
});
$('#sampleBtn').addEventListener('click', () => {
  S.tasks.push({ id: uid(), title: 'Prototype the new idea', status: 'todo', priority: 3, project: S.projects[0].id, due: addDays(dayKey(), 2), est: 90, spent: 0, created: Date.now(), doneAt: 0 });
  S.goals.push({ id: uid(), title: 'Ship v1', target: 5, current: 1, unit: 'steps', created: Date.now() });
  save(); renderView(); toast('Sample data added');
});
$('#resetAll').addEventListener('click', () => {
  if (!confirm('Erase all tasks, goals, habits and stats? This cannot be undone.')) return;
  S = defaults(); S.seeded = true; save(); applyAccent(); resetTimer(); renderView(); renderSettings(); toast('Data reset');
});

/* ================= Badges ================= */
function renderBadges() {
  $('#vDate').textContent = DATE_TXT();
}

/* ================= Task editor ================= */
const modal = $('#modal');
let editingId = null;
function fillProjects(sel, val) {
  sel.innerHTML = S.projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  sel.value = val || S.projects[0].id;
}
function openEditor(t) {
  editingId = t ? t.id : null;
  $('#mTitle').textContent = t ? 'Edit task' : 'New task';
  $('#tTitle').value = t ? t.title : '';
  fillProjects($('#tProj'), t ? t.project : null);
  $('#tPrio').value = t ? t.priority : 2;
  $('#tStatus').value = t ? t.status : 'todo';
  $('#tDue').value = t ? t.due : '';
  $('#tEst').value = t ? t.est : 0;
  $('#tDel').style.display = t ? '' : 'none';
  modal.classList.add('on');
  setTimeout(() => $('#tTitle').focus(), 30);
}
function closeEditor() { modal.classList.remove('on'); }
$('#newTask').addEventListener('click', () => openEditor(null));
$('#tCancel').addEventListener('click', closeEditor);
modal.addEventListener('click', (e) => { if (e.target === modal) closeEditor(); });
$('#taskForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('#tTitle').value.trim().slice(0, 120);
  if (!title) return;
  const data = {
    title, project: $('#tProj').value, priority: Number($('#tPrio').value),
    status: $('#tStatus').value, due: $('#tDue').value, est: clamp(Number($('#tEst').value) || 0, 0, 2000),
  };
  if (editingId) {
    const t = S.tasks.find(x => x.id === editingId);
    if (t) {
      const was = t.status;
      Object.assign(t, data);
      if (was !== t.status) t.doneAt = t.status === 'done' ? Date.now() : 0;
      if (t.status === 'done' && was !== 'done') burst(new THREE.Vector3(0, 0, 0), accentColor(), 70);
    }
    toast('Task saved');
  } else {
    S.tasks.push({ id: uid(), spent: 0, created: Date.now(), doneAt: data.status === 'done' ? Date.now() : 0, ...data });
    toast('Task added');
  }
  save(); closeEditor(); renderView();
});
$('#tDel').addEventListener('click', () => {
  if (editingId) removeTask(editingId);
  closeEditor(); toast('Task removed');
});

/* ================= Command palette ================= */
const pal = $('#pal');
let palItems = [], palSel = 0;
function commands() {
  const base = [
    { label: 'Go to Dashboard', hint: '1', run: () => go('dash') },
    { label: 'Go to Tasks', hint: '2', run: () => go('tasks') },
    { label: 'Go to Focus', hint: '3', run: () => go('focus') },
    { label: 'Go to Goals', hint: '4', run: () => go('goals') },
    { label: 'Go to Habits', hint: '5', run: () => go('habits') },
    { label: 'Go to Insights', hint: '6', run: () => go('insights') },
    { label: 'Go to Settings', hint: '7', run: () => go('settings') },
    { label: 'New task', hint: 'N', run: () => openEditor(null) },
    { label: 'Start / pause focus timer', hint: 'Space', run: () => { go('focus'); toggleTimer(); } },
  ];
  return base;
}
function openPal() {
  pal.classList.add('on');
  $('#palIn').value = '';
  palSel = 0;
  renderPal();
  setTimeout(() => $('#palIn').focus(), 20);
}
function closePal() { pal.classList.remove('on'); }
function renderPal() {
  const q = $('#palIn').value.trim().toLowerCase();
  const cmds = commands().filter(c => !q || c.label.toLowerCase().includes(q));
  const tasks = S.tasks.filter(t => !q || t.title.toLowerCase().includes(q)).slice(0, 8)
    .map(t => ({ label: 'Task: ' + t.title, hint: STATUS[t.status], run: () => openEditor(t) }));
  palItems = [...cmds, ...tasks].slice(0, 12);
  palSel = clamp(palSel, 0, Math.max(0, palItems.length - 1));
  const ul = $('#palList');
  ul.innerHTML = '';
  palItems.forEach((it, i) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(i === palSel));
    li.innerHTML = `<span>${esc(it.label)}</span><kbd>${esc(it.hint || '')}</kbd>`;
    li.addEventListener('click', () => { closePal(); it.run(); });
    ul.appendChild(li);
  });
  if (!palItems.length) ul.innerHTML = '<li style="cursor:default">No matches</li>';
}
$('#palIn').addEventListener('input', () => { palSel = 0; renderPal(); });
$('#openPal').addEventListener('click', openPal);
pal.addEventListener('click', (e) => { if (e.target === pal) closePal(); });

/* ================= Keyboard ================= */
addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.classList.contains('on') ? closePal() : openPal(); return; }
  if (e.key === 'Escape') { closeEditor(); closePal(); return; }
  if (pal.classList.contains('on')) {
    if (e.key === 'ArrowDown') { e.preventDefault(); palSel = clamp(palSel + 1, 0, palItems.length - 1); renderPal(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); palSel = clamp(palSel - 1, 0, palItems.length - 1); renderPal(); }
    if (e.key === 'Enter') { e.preventDefault(); const it = palItems[palSel]; closePal(); if (it) it.run(); }
    return;
  }
  if (typing || modal.classList.contains('on')) return;
  if (/^[1-7]$/.test(e.key)) { go(['dash', 'tasks', 'focus', 'goals', 'habits', 'insights', 'settings'][Number(e.key) - 1]); return; }
  if (e.key.toLowerCase() === 'n') { e.preventDefault(); openEditor(null); return; }
  if (view === 'focus') {
    if (e.code === 'Space') { e.preventDefault(); toggleTimer(); }
    if (e.key.toLowerCase() === 'r') resetTimer();
  }
});

/* ================= 3D scene ================= */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x05060c, 1);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05060c, 0.04);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 0.4, 9);

const ambient = new THREE.AmbientLight(0x202437, 1.1);
scene.add(ambient);
const coreLight = new THREE.PointLight(0x7cf7d4, 45, 30);
scene.add(coreLight);
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(-4, 6, 5);
scene.add(sun);

function accentColor() { return new THREE.Color(S.settings.accent); }

// Core
const coreMat = new THREE.MeshStandardMaterial({ color: 0x7cf7d4, emissive: 0x7cf7d4, emissiveIntensity: 1.3, roughness: 0.35, metalness: 0.25 });
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 2), coreMat);
scene.add(core);
const coreWire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 1), new THREE.MeshBasicMaterial({ color: 0x7cf7d4, wireframe: true, transparent: true, opacity: 0.22 }));
scene.add(coreWire);

// Starfield + dust
const SN = 3000;
const sp = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) {
  const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 20 + Math.random() * 50;
  const s = Math.sqrt(1 - u * u);
  sp[i * 3] = r * s * Math.cos(th); sp[i * 3 + 1] = r * u; sp[i * 3 + 2] = r * s * Math.sin(th);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.05, color: 0xdfe8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
scene.add(stars);

const DN = 500;
const dp = new Float32Array(DN * 3);
for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - 0.5) * 18; dp[i * 3 + 1] = (Math.random() - 0.5) * 12; dp[i * 3 + 2] = (Math.random() - 0.5) * 18; }
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.035, color: 0x7cf7d4, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
scene.add(dust);

// Orbs (dashboard)
const orbGroup = new THREE.Group();
scene.add(orbGroup);
const orbs = [];
const RAD = { 3: 2.4, 2: 3.2, 1: 4.1 };
function syncOrbs() {
  const open = [...openTasks()].sort((a, b) => b.priority - a.priority || a.created - b.created).slice(0, 40);
  const existing = new Map(orbs.map(o => [o.id, o]));
  orbs.length = 0;
  orbGroup.clear();
  open.forEach((t, i) => {
    let o = existing.get(t.id);
    if (!o) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(1, 24, 24),
        new THREE.MeshStandardMaterial({ color: PRIO[t.priority].hex, emissive: PRIO[t.priority].hex, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.2 })
      );
      o = { id: t.id, mesh, hover: 0, angle: i * 2.39996, speed: 0.12 + 0.05 * t.priority, title: t.title, task: t };
    }
    o.task = t; o.title = t.title; o.priority = t.priority; o.index = i;
    o.mesh.material.color.set(PRIO[t.priority].hex);
    o.mesh.material.emissive.set(PRIO[t.priority].hex);
    o.mesh.userData.id = t.id;
    o.r = RAD[t.priority] + (i % 3) * 0.12;
    o.size = 0.18 + 0.05 * t.priority;
    orbs.push(o);
    orbGroup.add(o.mesh);
  });
}
syncOrbs();

// Focus ring
const ringGroup = new THREE.Group();
scene.add(ringGroup);
ringGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.07, 24, 180), new THREE.MeshBasicMaterial({ color: 0x7888c8, transparent: true, opacity: 0.18 })));
const glowMat = new THREE.MeshBasicMaterial({ color: 0x7cf7d4, transparent: true, opacity: 0.4 });
ringGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.02, 8, 200), glowMat));
const arcMat = new THREE.MeshBasicMaterial({ color: 0x7cf7d4 });
const arc = new THREE.Mesh(new THREE.BufferGeometry(), arcMat);
ringGroup.add(arc);
let arcDirty = true, lastArc = -1, arcAt = 0, flare = 0, lastArcAccent = '';
function rebuildArc(p) {
  const geo = new THREE.TorusGeometry(2.3, 0.12, 24, 180, Math.max(0.0001, Math.PI * 2 * p));
  geo.rotateZ(Math.PI / 2);
  arc.geometry.dispose();
  arc.geometry = geo;
  lastArc = p;
}

// Burst particles
const BN = 400;
const bpos = new Float32Array(BN * 3);
const bvel = new Float32Array(BN * 3);
const blife = new Float32Array(BN);
for (let i = 0; i < BN; i++) { bpos[i * 3 + 1] = -1000; }
const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
const burstMat = new THREE.PointsMaterial({ size: 0.13, color: 0x7cf7d4, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
const bursts = new THREE.Points(burstGeo, burstMat);
scene.add(bursts);
let bcur = 0;
function burst(origin, color, n = 60) {
  burstMat.color.copy(color);
  for (let k = 0; k < n; k++) {
    const i = bcur; bcur = (bcur + 1) % BN;
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const sp = 1.5 + Math.random() * 2.5;
    bpos[i * 3] = origin.x + Math.random() * 0.2;
    bpos[i * 3 + 1] = origin.y + Math.random() * 0.2;
    bpos[i * 3 + 2] = origin.z;
    bvel[i * 3] = s * Math.cos(th) * sp;
    bvel[i * 3 + 1] = u * sp;
    bvel[i * 3 + 2] = s * Math.sin(th) * sp;
    blife[i] = 1.2;
  }
}

function sceneVisibility() {
  orbGroup.visible = view === 'dash';
  ringGroup.visible = view === 'focus';
  if (view === 'focus') arcDirty = true;
}

/* ================= Pointer + camera ================= */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
const ndc = new THREE.Vector2(9, 9);
const ray = new THREE.Raycaster();
const tip = $('#tip');
let hovered = null;
addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
  ndc.set(mouse.x, -mouse.y);
  tip.style.left = (e.clientX + 14) + 'px';
  tip.style.top = (e.clientY + 14) + 'px';
});
function pickOrb() {
  if (view !== 'dash') return null;
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(orbs.map(o => o.mesh), false);
  return hits.length ? orbs.find(o => o.mesh === hits[0].object) : null;
}
addEventListener('click', (e) => {
  if (view !== 'dash' || modal.classList.contains('on') || pal.classList.contains('on')) return;
  const onScene = e.target === canvas || e.target === $('#orbArea') || e.target.closest?.('#orbArea');
  if (!onScene) return;
  const o = pickOrb();
  if (o) openEditor(o.task);
});

const BASE_CAM = () => VIEW_CAM[view] || DEFAULT_CAM;
const clock = new THREE.Clock();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tmpC = new THREE.Color();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();
  const accent = S.settings.accent;

  // timer state change
  if (timer.running && Date.now() >= timer.endAt) completeTimer();
  if (view === 'focus') {
    const el = remainMs();
    clockEl.textContent = fmt(el);
    const total = durMs(timer.mode) || 1;
    const p = clamp(1 - el / total, 0, 1);
    const now = performance.now();
    if ((arcDirty || Math.abs(p - lastArc) > 0.002) && now - arcAt > 100) {
      rebuildArc(p); arcAt = now; arcDirty = false;
    }
  }

  // accent everywhere
  if (lastArcAccent !== accent) {
    lastArcAccent = accent;
    tmpC.set(accent);
    coreMat.color.copy(tmpC); coreMat.emissive.copy(tmpC);
    arcMat.color.copy(tmpC); glowMat.color.copy(tmpC);
    coreWire.material.color.copy(tmpC);
    coreLight.color.copy(tmpC);
    stars.material.color.set(0xdfe8ff);
  }

  // breathing core, flare on completion
  const running = timer.running;
  flare *= 0.95;
  const breath = reduce ? 1 : 1 + 0.035 * Math.sin(t * 1.4) + (running ? 0.02 * Math.sin(t * 4) : 0);
  core.scale.setScalar(breath + flare * 0.15);
  coreWire.scale.setScalar(breath * 1.02 + flare * 0.1);
  coreMat.emissiveIntensity = 1.3 + 0.5 * Math.sin(t * 1.6) + flare * 2;
  coreLight.intensity = 45 + flare * 80;
  core.rotation.y += dt * 0.25;
  coreWire.rotation.y -= dt * 0.15;
  coreWire.rotation.x += dt * 0.05;

  // orbs orbit + hover
  const hoveredNow = pickOrb();
  hovered = hoveredNow;
  if (!reduce) {
    for (const o of orbs) {
      o.angle += dt * o.speed;
      const a = o.angle;
      const hoverK = (o === hoveredNow) ? 1 : 0;
      o.hover += (hoverK - o.hover) * 0.15;
      const s = o.size * (1 + o.hover * 0.6);
      o.mesh.scale.setScalar(s);
      o.mesh.position.set(Math.cos(a) * o.r, Math.sin(a * 0.7) * 0.9 + Math.sin(t * 0.8 + o.index) * 0.12, Math.sin(a) * o.r);
      o.mesh.material.emissiveIntensity = 0.5 + o.hover * 1.2;
    }
  }
  orbGroup.rotation.y = reduce ? 0 : 0.04 * Math.sin(t * 0.3);
  if (hoveredNow) {
    tip.innerHTML = `<b>${esc(hoveredNow.title)}</b><br><span class="muted">${PRIO[hoveredNow.priority].name} · ${STATUS[hoveredNow.task.status]}</span>`;
    tip.classList.add('on');
    canvas.style.cursor = 'pointer';
  } else {
    tip.classList.remove('on');
    canvas.style.cursor = '';
  }

  // focus ring breathing
  ringGroup.scale.setScalar(running && !reduce ? 1 + 0.015 * Math.sin(t * 1.6) + flare * 0.05 : 1 + flare * 0.05);
  glowMat.opacity = 0.4 + flare * 0.5;

  // bursts
  const pos = burstGeo.attributes.position;
  for (let i = 0; i < BN; i++) {
    if (blife[i] > 0) {
      blife[i] -= dt;
      bvel[i * 3 + 1] -= dt * 1.2;
      bpos[i * 3] += bvel[i * 3] * dt;
      bpos[i * 3 + 1] += bvel[i * 3 + 1] * dt;
      bpos[i * 3 + 2] += bvel[i * 3 + 2] * dt;
      if (blife[i] <= 0) bpos[i * 3 + 1] = -1000;
    }
  }
  pos.needsUpdate = true;
  burstMat.opacity = 0.95;

  // starfield + dust motion
  if (!reduce) {
    stars.rotation.y += dt * 0.01;
    const dpa = dustGeo.attributes.position.array;
    for (let i = 0; i < DN; i++) {
      dpa[i * 3 + 1] += dt * 0.15;
      if (dpa[i * 3 + 1] > 6) dpa[i * 3 + 1] = -6;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  // camera: view base + mouse parallax, eased
  mouse.sx += (mouse.x - mouse.sx) * 0.05;
  mouse.sy += (mouse.y - mouse.sy) * 0.05;
  const b = BASE_CAM();
  const tx = b[0] + mouse.sx * 0.6, ty = b[1] + (-mouse.sy) * 0.4, tz = b[2];
  camera.position.x += (tx - camera.position.x) * 0.05;
  camera.position.y += (ty - camera.position.y) * 0.05;
  camera.position.z += (tz - camera.position.z) * 0.05;
  camera.lookAt(0, 0, 0);

  renderer.render(scene, camera);
}
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

/* ================= Boot ================= */
applyAccent();
go('dash');
renderSettings();
renderKanban();
renderGoals();
renderHabits();
renderInsights();
renderFocusSelect();
renderFocusClock();
renderSessions();
setInterval(() => { renderBadges(); if (view === 'dash') renderDash(); }, 30000);
setInterval(() => {
  const d = new Date();
  $('#navClock') && ($('#navClock').textContent = '');
  if (view === 'focus') renderFocusClock();
}, 1000);
frame();
