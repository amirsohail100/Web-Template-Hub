import * as THREE from 'three';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================= Renderer / scene ================= */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x00030a, 0.012);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 400);
camera.position.set(0, 0.6, 7.5);

/* ================= Nebula dome (3D environment) ================= */
const nebulaMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec3 vDir; uniform float uTime;
    float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
    float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){
      vec3 d = normalize(vDir);
      float f = n(d*3.0 + uTime*0.01)*0.6 + n(d*7.0)*0.3 + n(d*16.0)*0.1;
      vec3 col = mix(vec3(0.0,0.02,0.05), vec3(0.02,0.12,0.20), f);
      col += vec3(0.0,0.25,0.35) * pow(max(0.0,f-0.55),2.0) * 1.4;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const nebula = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), nebulaMat);
scene.add(nebula);

/* ================= Stars (twinkle shader) ================= */
const STAR_N = 7000;
const sPos = new Float32Array(STAR_N * 3);
const sSeed = new Float32Array(STAR_N);
const sSize = new Float32Array(STAR_N);
for (let i = 0; i < STAR_N; i++) {
  const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = 60 + Math.random() * 130;
  const s = Math.sqrt(1 - u * u);
  sPos[i * 3] = r * s * Math.cos(th); sPos[i * 3 + 1] = r * u; sPos[i * 3 + 2] = r * s * Math.sin(th);
  sSeed[i] = Math.random() * 100;
  sSize[i] = 0.6 + Math.random() * 2.2;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
starGeo.setAttribute('seed', new THREE.BufferAttribute(sSeed, 1));
starGeo.setAttribute('size', new THREE.BufferAttribute(sSize, 1));
const starMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() * innerHeight / 900 } },
  vertexShader: `attribute float seed; attribute float size; uniform float uTime; uniform float uPx; varying float vTw;
    void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0);
      vTw = 0.55 + 0.45*sin(uTime*(1.2+fract(seed)*2.0) + seed);
      gl_PointSize = size * uPx * (60.0/ -mv.z); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying float vTw; void main(){ vec2 p=gl_PointCoord-.5; float l=length(p); if(l>.5) discard;
    float a = smoothstep(.5,0.,l) * vTw; gl_FragColor = vec4(vec3(.75,.93,1.), a); }`,
});
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

/* ================= Hologram assistant (3D bust) ================= */
const holo = new THREE.Group();
scene.add(holo);

// Lathe profile: shoulders → neck → head (silhouette of a bust)
const prof = [
  [0.001, -1.9], [1.25, -1.9], [1.35, -1.65], [1.25, -1.35], [0.8, -1.15],
  [0.42, -0.95], [0.36, -0.7], [0.5, -0.38], [0.66, 0.0], [0.66, 0.48],
  [0.56, 0.86], [0.36, 1.12], [0.15, 1.24], [0.001, 1.28],
].map(([r, y]) => new THREE.Vector2(r, y));
const bustGeo = new THREE.LatheGeometry(prof, 64);

const holoMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uBreath: { value: 0 }, uHover: { value: 0 }, uPower: { value: 0 } },
  vertexShader: `
    uniform float uTime; uniform float uBreath; varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){
      vec3 p = position;
      // breathing: chest expands in/out, slight swell in the middle of the body
      float chest = smoothstep(-1.9,-0.4,p.y) * (1.0 - smoothstep(0.5,1.3,p.y));
      p.xz *= 1.0 + uBreath * 0.035 * chest;
      p.y += uBreath * 0.02 * chest;
      // subtle ripple for a live-hologram feel
      p += normal * sin(p.y*9.0 - uTime*2.0) * 0.012;
      vec4 mv = modelViewMatrix * vec4(p,1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      vY = p.y;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float uTime; uniform float uHover; uniform float uPower;
    varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){
      float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.8);
      float scan = 0.5 + 0.5*sin(vY*110.0 - uTime*5.0);
      float sweep = smoothstep(0.0,0.02, abs(fract(vY*0.25 - uTime*0.15) - 0.5));
      vec3 cyan = vec3(0.35,0.92,1.0);
      vec3 hot  = vec3(0.85,0.98,1.0);
      vec3 col = mix(cyan, hot, fres*0.6 + uHover*0.3);
      float a = (0.22 + fres*0.9 + scan*0.10) * (0.7 + uPower*0.5);
      a *= mix(0.85, 1.0, sweep);
      gl_FragColor = vec4(col * (0.6 + fres) * (0.9 + uHover*0.4), a);
    }`,
});
const bust = new THREE.Mesh(bustGeo, holoMat);
holo.add(bust);

// wireframe over the surface for the mesh detail
const wireMat = new THREE.MeshBasicMaterial({ color: 0x5ddcff, wireframe: true, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending });
const wire = new THREE.Mesh(bustGeo, wireMat);
wire.scale.setScalar(1.004);
holo.add(wire);

// orbital rings
const rings = [];
const ringDefs = [
  { r: 2.3, tube: 0.012, tilt: [Math.PI / 2.2, 0, 0], speed: 0.18 },
  { r: 2.6, tube: 0.008, tilt: [Math.PI / 2.9, 0.4, 0], speed: -0.11 },
  { r: 1.9, tube: 0.010, tilt: [Math.PI / 1.7, -0.5, 0.3], speed: 0.27 },
];
for (const d of ringDefs) {
  const m = new THREE.Mesh(
    new THREE.TorusGeometry(d.r, d.tube, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0x5ddcff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  m.rotation.set(...d.tilt);
  m.userData.speed = d.speed;
  holo.add(m);
  rings.push(m);
}

// base projection grid
const grid = new THREE.Mesh(
  new THREE.RingGeometry(2.6, 2.62, 120),
  new THREE.MeshBasicMaterial({ color: 0x5ddcff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
);
grid.rotation.x = -Math.PI / 2;
grid.position.y = -2.0;
holo.add(grid);
const gridRing2 = new THREE.Mesh(
  new THREE.RingGeometry(3.6, 3.62, 160),
  new THREE.MeshBasicMaterial({ color: 0x5ddcff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
);
gridRing2.rotation.x = -Math.PI / 2;
gridRing2.position.y = -2.0;
holo.add(gridRing2);

// floating data motes around the bust
const MOTE_N = 500;
const mPos = new Float32Array(MOTE_N * 3);
const mSeed = new Float32Array(MOTE_N);
for (let i = 0; i < MOTE_N; i++) {
  const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 2.2, y = (Math.random() - 0.5) * 4.6;
  mPos[i * 3] = Math.cos(a) * r; mPos[i * 3 + 1] = y; mPos[i * 3 + 2] = Math.sin(a) * r;
  mSeed[i] = Math.random() * 10;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
moteGeo.setAttribute('seed', new THREE.BufferAttribute(mSeed, 1));
const moteMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() * innerHeight / 900 } },
  vertexShader: `attribute float seed; uniform float uTime; uniform float uPx; varying float vA;
    void main(){ vec3 p = position; float a = uTime*0.12 + seed; p.x = p.x*cos(a*0.2)-p.z*sin(a*0.2); p.z = p.x*sin(a*0.2)+p.z*cos(a*0.2);
      vec4 mv = modelViewMatrix*vec4(p,1.0); vA = 0.4+0.6*sin(uTime*2.0+seed);
      gl_PointSize = 3.0*uPx*(10.0/-mv.z); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying float vA; void main(){ vec2 p=gl_PointCoord-.5; float l=length(p); if(l>.5) discard;
    gl_FragColor = vec4(0.45,0.95,1.0, smoothstep(.5,0.,l)*vA); }`,
});
const motes = new THREE.Points(moteGeo, moteMat);
holo.add(motes);

/* ================= Mouse + scroll ================= */
const mouse = { x: 0, y: 0, sx: 0, sy: 0, hover: 0 };
addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
  const ch = document.getElementById('crosshair');
  ch.style.left = e.clientX + 'px';
  ch.style.top = e.clientY + 'px';
});
const scroll = { p: 0 };
const updateScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  scroll.p = max > 0 ? scrollY / max : 0;
};
addEventListener('scroll', updateScroll, { passive: true });
updateScroll();

const reduced = reduce;

/* ================= Telemetry + log (simulated, labeled) ================= */
const tele = { cpu: 42, pwr: 88, shd: 96 };
const set = (id, v) => {
  document.getElementById('v' + id).textContent = Math.round(v) + '%';
  document.getElementById('b' + id).style.width = Math.round(v) + '%';
};
setInterval(() => {
  tele.cpu = Math.min(99, Math.max(8, tele.cpu + (Math.random() - 0.5) * 9));
  tele.pwr = Math.min(100, Math.max(60, tele.pwr + (Math.random() - 0.5) * 3));
  tele.shd = Math.min(100, Math.max(85, tele.shd + (Math.random() - 0.5) * 2));
  set('Cpu', tele.cpu); set('Pwr', tele.pwr); set('Shd', tele.shd);
  document.getElementById('vBear').textContent = String(Math.floor(Math.random() * 360)).padStart(3, '0') + '°';
  document.getElementById('vRange').textContent = (Math.random() * 2).toFixed(2) + ' AU';
  document.getElementById('vDepth').textContent = (Math.random()).toFixed(3);
}, 900);

const logLines = [
  'Hologram projector: nominal', 'Spatial lock acquired', 'Environment: deep-space dome active',
  'Breathing cycle: synchronised', 'Gesture channel: cursor tracking', 'Scroll channel: phase control',
  'Star field: 7000 points rendered', 'Ring stabiliser: online', 'Memory bank: sealed',
];
const logEl = document.getElementById('log');
let li = 0;
const pushLog = (t) => {
  const d = document.createElement('div');
  d.textContent = '> ' + t;
  logEl.appendChild(d);
  while (logEl.children.length > 7) logEl.removeChild(logEl.firstChild);
};
setInterval(() => { pushLog(logLines[li % logLines.length]); li++; }, 2600);
pushLog('Interface initialised');

const clockEl = document.getElementById('clock');
const dateEl = document.getElementById('date');
const tick = () => {
  const d = new Date();
  clockEl.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()].map(v => String(v).padStart(2, '0')).join(':');
  dateEl.textContent = d.toDateString().toUpperCase();
};
tick(); setInterval(tick, 1000);

/* ================= Command line (local canned replies) ================= */
const replies = {
  status: 'All systems nominal. Shields holding, projector stable.',
  scan: 'Scan complete. No anomalies in this sector.',
  shields: 'Shields at full strength.',
  help: 'Commands: status, scan, shields. Scroll to change the projection phase.',
};
const cmd = document.getElementById('cmd');
const reply = document.getElementById('reply');
cmd.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const k = cmd.value.trim().toLowerCase();
  reply.textContent = replies[k] || 'Command not recognised. Type help.';
  pushLog('Command: ' + (k || 'empty'));
  cmd.value = '';
  hoverBoost = 1;
});
let hoverBoost = 0;

/* ================= Boot sequence + title ================= */
const boot = document.getElementById('boot');
const bootText = document.getElementById('bootText');
const bootLines = ['ORION BOOT v4.2', 'Mounting spatial environment...', 'Loading star field...', 'Projecting holographic assistant...', 'Calibrating breathing cycle...', 'All systems online.'];
let bi = 0;
const bootTimer = setInterval(() => {
  if (bi < bootLines.length) { bootText.innerHTML += bootLines[bi] + '<br>'; bi++; }
  else {
    clearInterval(bootTimer);
    setTimeout(() => { boot.classList.add('gone'); document.getElementById('title').classList.add('on'); }, 500);
    setTimeout(() => document.getElementById('title').classList.remove('on'), 4200);
  }
}, reduced ? 0 : 380);
if (reduced) { boot.style.display = 'none'; document.getElementById('title').classList.add('on'); }

/* ================= Render loop ================= */
const clock = new THREE.Clock();
const ch = document.getElementById('crosshair');
const frame = () => {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();

  // smooth mouse
  mouse.sx += (mouse.x - mouse.sx) * 0.05;
  mouse.sy += (mouse.y - mouse.sy) * 0.05;
  mouse.hover += ((hoverBoost || 0) - mouse.hover) * 0.08;
  hoverBoost *= 0.98;

  // scroll drives orbit, zoom, and projection phase
  const p = scroll.p;
  const orbit = p * Math.PI * 1.2 + mouse.sx * 0.25;
  const radius = 7.5 - Math.sin(p * Math.PI) * 1.0;
  camera.position.x = Math.sin(orbit) * radius;
  camera.position.z = Math.cos(orbit) * radius;
  camera.position.y = 0.6 + mouse.sy * 0.5 + p * 0.8;
  camera.lookAt(0, -0.2, 0);

  // breathing: slow sine, slightly deeper in the chest
  const breath = Math.sin(t * 1.1) * 0.5 + 0.5;
  holoMat.uniforms.uTime.value = t;
  holoMat.uniforms.uBreath.value = breath;
  holoMat.uniforms.uHover.value = Math.min(1, mouse.hover);
  holoMat.uniforms.uPower.value = 0.7 + 0.3 * Math.sin(t * 0.8) + p * 0.3;
  wireMat.opacity = 0.07 + breath * 0.04;
  holo.position.y = Math.sin(t * 0.9) * 0.09 + p * -0.4;

  // bust follows the cursor, with breathing sway
  holo.rotation.y = mouse.sx * 0.45 + Math.sin(t * 0.3) * 0.08 + p * 0.6;
  holo.rotation.x = mouse.sy * 0.12;
  const sc = 1 + breath * 0.012 + mouse.hover * 0.03;
  holo.scale.setScalar(sc);

  // rings spin, faster with scroll
  for (const r of rings) r.rotation.z += dt * r.userData.speed * (1 + p * 2);
  grid.rotation.z += dt * 0.05;
  gridRing2.rotation.z -= dt * 0.03;

  // environment
  nebulaMat.uniforms.uTime.value = t;
  starMat.uniforms.uTime.value = t;
  moteMat.uniforms.uTime.value = t;
  stars.rotation.y = t * 0.005 + mouse.sx * 0.03;
  stars.rotation.x = mouse.sy * 0.02;

  // crosshair grows on hover-boost
  ch.classList.toggle('hot', mouse.hover > 0.3);

  renderer.render(scene, camera);
};

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio() * innerHeight / 900;
  starMat.uniforms.uPx.value = pr;
  moteMat.uniforms.uPx.value = pr;
});
frame();
