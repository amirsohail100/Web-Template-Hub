import * as THREE from 'three';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Palette ---------- */
const STOPS = [new THREE.Color('#ff5a1f'), new THREE.Color('#ff1f4b'), new THREE.Color('#8a2bff')];
const paletteAt = (p) => {
  const x = Math.min(2, Math.max(0, p));
  if (x <= 1) return new THREE.Color().lerpColors(STOPS[0], STOPS[1], x);
  return new THREE.Color().lerpColors(STOPS[1], STOPS[2], x - 1);
};

/* ---------- Renderer ---------- */
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05020a);
scene.fog = new THREE.FogExp2(0x05020a, 0.035);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 0, 12);

scene.add(new THREE.AmbientLight(0x221015, 1.2));
const coreLight = new THREE.PointLight(0xff5a1f, 40, 40);
scene.add(coreLight);
const rim = new THREE.DirectionalLight(0xffffff, 1.5);
rim.position.set(-5, 6, 5);
scene.add(rim);

/* ---------- Core ---------- */
const coreMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff5a1f, emissiveIntensity: 1.6, roughness: 0.35, metalness: 0.2 });
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 3), coreMat);
scene.add(core);
const wire = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.6, 1),
  new THREE.MeshBasicMaterial({ color: 0xff5a1f, wireframe: true, transparent: true, opacity: 0.35 })
);
scene.add(wire);

/* ---------- Shards ---------- */
const N = 4000;
const shardMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.6, emissive: 0x331005, emissiveIntensity: 0.8 });
const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.09, 0), shardMat, N);
shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(shards);

const S = [];
const dummy = new THREE.Object3D();
const tint = new THREE.Color();
for (let i = 0; i < N; i++) {
  S.push({
    r: 2.2 + Math.random() * 7,
    a: Math.random() * Math.PI * 2,
    y: (Math.random() - 0.5) * 5,
    sp: (0.15 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1),
    spin: 0.5 + Math.random() * 2,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    tintK: 0.7 + Math.random() * 0.5,
    scale: 0.6 + 0.4 * Math.abs(Math.sin(i)),
  });
  shards.setColorAt(i, tint.setRGB(1, 0.4, 0.12));
}

/* ---------- Shock rings ---------- */
const rings = [];
for (let k = 0; k < 4; k++) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.13, 96),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  m.visible = false;
  scene.add(m);
  rings.push({ mesh: m, age: 1 });
}
const shocks = [];
let flash = 0;
let shakeAmp = 0;
let ringCursor = 0;

function detonate() {
  shocks.push({ origin: new THREE.Vector3(0, 0, 0), age: 0 });
  flash = 1.5;
  shakeAmp = 1.0;
  const r = rings[ringCursor];
  ringCursor = (ringCursor + 1) % rings.length;
  r.age = 0;
  r.mesh.visible = true;
}
document.getElementById('boom').addEventListener('click', detonate);

/* ---------- Pointer (ray hit on z=0 plane) ---------- */
const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const mouseNDC = new THREE.Vector2(9, 9);
const mouseWorld = new THREE.Vector3();
let wellStrength = 0;
let hasPointer = false;
window.addEventListener('pointermove', (e) => {
  mouseNDC.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  hasPointer = true;
});
document.addEventListener('pointerleave', () => { hasPointer = false; });

/* ---------- Scroll state ---------- */
let progress = 0;
let lastScrollY = scrollY;
let scrollVel = 0;
const statusEl = document.getElementById('status');
const wellEl = document.getElementById('well');
let lastBucket = -1;
let lastState = '';

function onScroll() {
  const vh = innerHeight || 1;
  progress = scrollY / vh;
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- Loop ---------- */
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();

  // scroll velocity → shake
  scrollVel = Math.abs(scrollY - lastScrollY);
  lastScrollY = scrollY;
  if (!reduce) shakeAmp = Math.max(shakeAmp, Math.min(0.6, scrollVel * 0.02));
  shakeAmp *= 0.96;

  // palette + state
  const pal = paletteAt(progress);
  coreMat.color.copy(pal);
  coreMat.emissive.copy(pal);
  wire.material.color.copy(pal);
  coreLight.color.copy(pal);
  const bucket = Math.round(progress * 20);
  if (bucket !== lastBucket) {
    lastBucket = bucket;
    for (let i = 0; i < N; i++) {
      tint.copy(pal).multiplyScalar(S[i].tintK);
      shards.setColorAt(i, tint);
    }
    shards.instanceColor.needsUpdate = true;
    shardMat.emissive.copy(pal).multiplyScalar(0.25);
  }
  const state = progress < 0.9 ? 'STABLE' : progress < 1.8 ? 'UNSTABLE' : 'RUPTURE';
  if (state !== lastState) { lastState = state; statusEl.textContent = 'CORE: ' + state; }

  // core pulse
  flash *= 0.9;
  core.rotation.y += dt * 0.3;
  wire.rotation.y -= dt * 0.15;
  const pulse = 1.2 + 0.6 * Math.sin(t * 3);
  coreMat.emissiveIntensity = pulse + flash;
  const cs = 1 + 0.05 * Math.sin(t * 2.2) + flash * 0.05;
  core.scale.setScalar(cs);
  wire.scale.setScalar(cs);
  coreLight.intensity = 40 + flash * 60;

  // pointer well
  if (hasPointer) {
    ray.setFromCamera(mouseNDC, camera);
    ray.ray.intersectPlane(plane, mouseWorld);
  }
  wellStrength += ((hasPointer ? 1 : 0) - wellStrength) * Math.min(1, dt * 4);

  // shocks
  for (let s = shocks.length - 1; s >= 0; s--) {
    shocks[s].age += dt;
    if (shocks[s].age > 0.8) shocks.splice(s, 1);
  }

  // shards
  for (let i = 0; i < N; i++) {
    const sh = S[i];
    const a = sh.a + t * sh.sp;
    const bx = Math.cos(a) * sh.r;
    const bz = Math.sin(a) * sh.r;
    const by = sh.y + Math.sin(t * sh.spin + i) * 0.3;
    const p = sh.pos;
    const v = sh.vel;

    if (p.lengthSq() === 0) p.set(bx, by, bz);

    v.x += (bx - p.x) * 0.02;
    v.y += (by - p.y) * 0.02;
    v.z += (bz - p.z) * 0.02;

    if (wellStrength > 0.01) {
      const dx = mouseWorld.x - p.x, dy = mouseWorld.y - p.y, dz = mouseWorld.z - p.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 3.5 && d > 0.0001) {
        const f = (1 - d / 3.5) * wellStrength * 0.08;
        v.x += (dx / d) * f;
        v.y += (dy / d) * f;
        v.z += (dz / d) * f;
      }
    }

    for (const sk of shocks) {
      const k = Math.max(0, 1 - sk.age / 0.8);
      const dx = p.x - sk.origin.x, dy = p.y - sk.origin.y, dz = p.z - sk.origin.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 6 && d > 0.0001) {
        const f = (6 - d) * 0.9 * k * dt * 6;
        v.x += (dx / d) * f;
        v.y += (dy / d) * f;
        v.z += (dz / d) * f;
      }
    }

    v.multiplyScalar(0.92);
    p.add(v);

    dummy.position.copy(p);
    dummy.rotation.set(sh.spin * t, sh.spin * t * 0.7, 0);
    dummy.scale.setScalar(sh.scale);
    dummy.updateMatrix();
    shards.setMatrixAt(i, dummy.matrix);
  }
  shards.instanceMatrix.needsUpdate = true;

  // well readout
  if (hasPointer) {
    const force = Math.min(9.99, Math.max(0, (3.5 - Math.hypot(mouseWorld.x, mouseWorld.y)) * 3));
    wellEl.textContent = 'WELL FORCE: ' + force.toFixed(2);
  } else {
    wellEl.textContent = 'WELL FORCE: 0.00';
  }

  // rings
  for (const r of rings) {
    if (!r.mesh.visible) continue;
    r.age += dt / 0.9;
    const k = Math.min(1, r.age);
    r.mesh.scale.setScalar(0.1 + k * 13.9);
    r.mesh.material.opacity = 1 - k;
    r.mesh.material.color.copy(pal);
    if (k >= 1) r.mesh.visible = false;
  }

  // camera
  camera.position.z = 12 - Math.min(2.5, Math.max(0, progress)) * 1.4;
  const sx = reduce ? 0 : Math.sin(t * 40) * shakeAmp * 0.4;
  const sy = reduce ? 0 : Math.cos(t * 37) * shakeAmp * 0.4;
  camera.position.x = sx;
  camera.position.y = sy;
  camera.lookAt(0, 0, 0);

  renderer.render(scene, camera);
}

/* ---------- Resize ---------- */
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

/* ---------- Loader ---------- */
const DUR = 1800;
const lfill = document.getElementById('lfill');
const lcount = document.getElementById('lcount');
const loader = document.getElementById('loader');
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const t0 = performance.now();
function loadTick(now) {
  const p = Math.min(1, (now - t0) / DUR);
  const v = Math.round(easeOutCubic(p) * 100);
  lfill.style.width = v + '%';
  lcount.textContent = String(v).padStart(3, '0') + '%';
  if (p < 1) requestAnimationFrame(loadTick);
  else {
    loader.classList.add('done');
    setTimeout(() => loader.classList.add('gone'), 700);
  }
}
if (reduce) { loader.classList.add('gone'); }
else requestAnimationFrame(loadTick);

/* ---------- Reveal ---------- */
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}, { threshold: 0.2 });
document.querySelectorAll('[data-rv]').forEach((el) => io.observe(el));

frame();
