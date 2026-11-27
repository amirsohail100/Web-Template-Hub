import * as THREE from 'three';

/* ================= Shared state ================= */
const control = { progress: 0, started: false };
const mousePos = { x: 99, y: 99, isDown: false };
const loaderState = { ready: false };

window.addEventListener('pointermove', (e) => {
  mousePos.x = (e.clientX / window.innerWidth) * 2 - 1;
  mousePos.y = -(e.clientY / window.innerHeight) * 2 + 1;
});
window.addEventListener('mousedown', () => { mousePos.isDown = true; });
window.addEventListener('mouseup', () => { mousePos.isDown = false; });

/* ================= Themes ================= */
const THEMES = [
  { id: 'roseGold', name: 'Royal Blue & Pearl', desc: 'Hyper-distinct cobalt spheres floating in soft white-slate gradients.', swatch: '#2F69FF', ball: '#2F69FF' },
  { id: 'pinkBlush', name: 'Rose Blush & Crème', desc: 'Sweet candy pinks and juicy strawberry accents in a pearl studio.', swatch: '#FFA6B3', ball: '#FFC5C2' },
  { id: 'voltLime', name: 'Volt Lime & Slate', desc: 'Electric neon volt-lime against a clean white-slate horizon.', swatch: '#E1FC03', ball: '#E1FC03' },
  { id: 'arcticBlue', name: 'Arctic Sky & Crystal', desc: 'Cool arctic crystal blues with a translucent glass sheen.', swatch: '#96E5FF', ball: '#96E5FF' },
];
const DEFAULT_BALL = '#2F69FF';
let selectedId = 'roseGold';

/* ================= Renderer / camera (created once) ================= */
const canvas = document.getElementById('scene');
const container = { clientWidth: window.innerWidth, clientHeight: window.innerHeight };
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.1, 100);
camera.position.set(0, 0, 11);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

let ballColor = DEFAULT_BALL;
let hemiLight, keyLight, rimLight, frontLight, sideBounceLight;

function addLights(){
  hemiLight = new THREE.HemisphereLight(0xffffff, new THREE.Color(ballColor), 1.6);
  scene.add(hemiLight);
  keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
  keyLight.position.set(-6, 10, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 30;
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.radius = 12.0;
  scene.add(keyLight);
  rimLight = new THREE.DirectionalLight(0xffffff, 1.25);
  rimLight.position.set(8, 7, -8);
  scene.add(rimLight);
  frontLight = new THREE.DirectionalLight(0xffffff, 0.4);
  frontLight.position.set(0, 0, 11);
  scene.add(frontLight);
  sideBounceLight = new THREE.DirectionalLight(0xffffff, 0.3);
  sideBounceLight.position.set(-9, -2, 4);
  scene.add(sideBounceLight);
}

/* ================= Frustum ================= */
let viewportWidth = 10;
let viewportHeight = 6;
const updateFrustumBounds = () => {
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  viewportHeight = 2 * Math.tan(fovRad / 2) * camera.position.z;
  viewportWidth = viewportHeight * (container.clientWidth / container.clientHeight);
};
updateFrustumBounds();
const isMobile = window.innerWidth < 768;
const ballCount = isMobile ? 54 : 96;

/* ================= Palette ================= */
const getDynamicColors = (baseColor) => {
  const hex = baseColor.toLowerCase();
  if (hex === '#e1fc03') {
    return { pastel: new THREE.Color('#FBFFE2'), light: new THREE.Color('#EFFE69'), medium: new THREE.Color('#E1FC03'), deep: new THREE.Color('#B1E200'), glass: new THREE.Color('#DCFF32') };
  } else if (hex === '#ffc5c2' || hex === '#ffa19e') {
    return { pastel: new THREE.Color('#FFF5F4'), light: new THREE.Color('#FFECEB'), medium: new THREE.Color('#FFA6B3'), deep: new THREE.Color('#FF4D6D'), glass: new THREE.Color('#FFA6B3') };
  } else if (hex === '#96e5ff') {
    return { pastel: new THREE.Color('#F0F9FF'), light: new THREE.Color('#C9F1FF'), medium: new THREE.Color('#96E5FF'), deep: new THREE.Color('#2BA5FF'), glass: new THREE.Color('#98E4FF') };
  } else if (hex === '#2f69ff') {
    return { pastel: new THREE.Color('#ECEFFF'), light: new THREE.Color('#A8C1FF'), medium: new THREE.Color('#2F69FF'), deep: new THREE.Color('#0A33BF'), glass: new THREE.Color('#4D80FF') };
  } else if (hex === '#141414' || hex === '#000000') {
    return { pastel: new THREE.Color('#D8D8D8'), light: new THREE.Color('#555555'), medium: new THREE.Color('#242424'), deep: new THREE.Color('#0A0A0A'), glass: new THREE.Color('#1F1F1F') };
  }
  const c = new THREE.Color(baseColor);
  return { pastel: c.clone().offsetHSL(0, -0.15, 0.25), light: c.clone().offsetHSL(0, -0.05, 0.12), medium: c.clone(), deep: c.clone().offsetHSL(0.01, 0.1, -0.12), glass: c.clone() };
};

let palette, palHero, palLime, palPink, isBlack = false;
const ROLES = ['pastel', 'light', 'medium', 'deep', 'glass'];
const curPal = { pastel: new THREE.Color(), light: new THREE.Color(), medium: new THREE.Color(), deep: new THREE.Color(), glass: new THREE.Color() };

/* ================= Spheres ================= */
const sphereGeometry = new THREE.SphereGeometry(1, 48, 48);
let balls = [];
let meanRadius = 0.5;
let shapeScale = 1;

function buildBalls(){
  for (const b of balls) { scene.remove(b.meshGroup); b.material.dispose(); }
  balls = [];
  palette = getDynamicColors(ballColor);
  isBlack = ['#141414', '#18181b', '#000000'].includes(ballColor.toLowerCase());
  palHero = palette;
  palLime = getDynamicColors('#E1FC03');
  palPink = getDynamicColors('#FFC5C2');

  for (let i = 0; i < ballCount; i++) {
    let radius;
    const rand = Math.random();
    if (rand < 0.3) radius = 0.27 + Math.random() * 0.12;
    else if (rand < 0.8) radius = 0.42 + Math.random() * 0.18;
    else radius = 0.66 + Math.random() * 0.21;
    const mass = Math.pow(radius, 3);

    let chosenColor = palette.medium;
    let color = palette.medium;
    let sphereMat;
    let role = 'medium';
    const isGlass = Math.random() < 0.22 && !isBlack;

    if (isGlass) {
      sphereMat = new THREE.MeshPhysicalMaterial({
        color: palette.glass, roughness: 0.08, metalness: 0.0,
        clearcoat: 1.0, clearcoatRoughness: 0.03, transmission: 0.95,
        ior: 1.485, thickness: 2.2,
        specularColor: new THREE.Color('#ffffff'), specularIntensity: 1.0,
        attenuationColor: palette.pastel, attenuationDistance: 1.0,
        emissive: palette.glass, emissiveIntensity: 0.12,
        transparent: true,
      });
      color = palette.glass;
      role = 'glass';
    } else {
      const colorRand = Math.random();
      if (colorRand < 0.25) { chosenColor = palette.pastel; role = 'pastel'; }
      else if (colorRand < 0.55) { chosenColor = palette.light; role = 'light'; }
      else if (colorRand < 0.85) { chosenColor = palette.medium; role = 'medium'; }
      else { chosenColor = palette.deep; role = 'deep'; }
      sphereMat = new THREE.MeshPhysicalMaterial({
        color: chosenColor, roughness: 0.44, metalness: 0.0,
        clearcoat: 0.24, clearcoatRoughness: 0.35,
        emissive: isBlack ? new THREE.Color('#000000') : chosenColor,
        emissiveIntensity: isBlack ? 0.0 : 0.08,
        transparent: true,
      });
      color = chosenColor;
    }

    const group = new THREE.Group();
    const sphereMesh = new THREE.Mesh(sphereGeometry, sphereMat);
    sphereMesh.scale.setScalar(radius);
    sphereMesh.castShadow = true;
    sphereMesh.receiveShadow = true;
    group.add(sphereMesh);
    scene.add(group);

    balls.push({
      id: i, radius, mass,
      position: new THREE.Vector3(0, 0, 0),
      velocity: new THREE.Vector3(),
      meshGroup: group, sphere: sphereMesh, material: sphereMat, role, isGlass,
      visualScale: radius, color,
      restPosition: new THREE.Vector3(0, 0, 0),
      shapeTarget: new THREE.Vector3(),
      angleY: Math.random() * Math.PI * 2,
      angleZ: 0.1 + Math.random() * 0.45,
    });
  }
  meanRadius = balls.reduce((sum, b) => sum + b.radius, 0) / balls.length;
  shapeScale = 1;
}

/* ================= Heart targets ================= */
const inHeart = (x, y) => {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
};
const assignHeartTargets = () => {
  const S = Math.min(viewportWidth * 0.30, viewportHeight * 0.27);
  const baseCY = -viewportHeight * 0.03;
  shapeScale = Math.max(0.3, Math.min(1, (S * 0.45 / 2.3) / meanRadius));
  for (let i = 0; i < balls.length; i++) {
    let x = 0, y = 0, tries = 0;
    do {
      x = (Math.random() * 2 - 1) * 1.25;
      y = Math.random() * 2.55 - 1.4;
      tries++;
    } while (!inHeart(x, y) && tries < 60);
    balls[i].shapeTarget.set(x * S, (y + 0.12) * S + baseCY, (Math.random() - 0.5) * 0.35);
  }
};

/* ================= Entrance scatter ================= */
const scatterFar = (withInwardVelocity) => {
  const R = Math.max(viewportWidth, viewportHeight) * 1.5;
  for (const b of balls) {
    const a = Math.random() * Math.PI * 2;
    const px = Math.cos(a) * R * 1.25;
    const py = Math.sin(a) * R * 0.85;
    const pz = (Math.random() - 0.5) * 4;
    b.position.set(px, py, pz);
    b.meshGroup.position.copy(b.position);
    if (withInwardVelocity) {
      b.velocity.set(-px, -py, -pz).normalize().multiplyScalar(0.08 + Math.random() * 0.05);
    } else {
      b.velocity.set(0, 0, 0);
    }
  }
};

/* ================= Physics params & helpers ================= */
const params = { gravity: 0, rebound: -0.3, mouseRepelForce: 0.05, mouseRepelRadius: 4.4, damping: 0.91, centerAttractForce: 0.0035, bounciness: 0.02 };
const mouseProjVec = new THREE.Vector3();
const mouseWorld3D = new THREE.Vector3();
const updateMouse3D = () => {
  mouseProjVec.set(mousePos.x, mousePos.y, 0.5);
  mouseProjVec.unproject(camera);
  const dir = mouseProjVec.sub(camera.position).normalize();
  const distance = -camera.position.z / dir.z;
  mouseWorld3D.copy(camera.position).add(dir.multiplyScalar(distance));
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/* ================= Build the scene (also used for palette swaps) ================= */
const clock = new THREE.Clock();
let localStarted = false;
let entranceStart = 0;
let reportedReady = false;
const diffVec = new THREE.Vector3();
const collideDiff = new THREE.Vector3();
const relVel = new THREE.Vector3();
const deltaPos = new THREE.Vector3();
const rotAxis = new THREE.Vector3();
const prevMouseWorld = new THREE.Vector3();
let mouseSpeed = 0;

function buildScene(color){
  ballColor = color;
  scene.clear();
  addLights();
  buildBalls();
  assignHeartTargets();
  if (localStarted) { entranceStart = clock.getElapsedTime(); scatterFar(true); }
  else scatterFar(false);
}

buildScene(DEFAULT_BALL);

/* ================= Animation loop ================= */
const simulateAndRender = () => {
  requestAnimationFrame(simulateAndRender);
  const time = clock.getElapsedTime();
  clock.getDelta();
  updateMouse3D();

  if (control.started && !localStarted) {
    localStarted = true;
    entranceStart = time;
    scatterFar(true);
  }

  if (!localStarted) {
    renderer.render(scene, camera);
    if (!reportedReady) { reportedReady = true; loaderState.ready = true; }
    return;
  }

  const progress = control.progress;

  const heroF = 1 - smoothstep(0.30, 0.80, progress);
  const dropRaw = smoothstep(0.40, 0.95, progress);
  const flyF = smoothstep(2.7, 3.45, progress);
  const shapeF = smoothstep(1.40, 2.05, progress) * (1 - smoothstep(2.55, 3.0, progress));
  const dropF = dropRaw * (1 - smoothstep(1.25, 1.75, progress));

  const bLime = smoothstep(0.55, 1.05, progress);
  const bPink = smoothstep(1.40, 1.95, progress);
  for (const role of ROLES) {
    curPal[role].copy(palHero[role]).lerp(palLime[role], bLime).lerp(palPink[role], bPink);
  }
  hemiLight.groundColor.copy(curPal.medium);

  const entranceT = easeOutCubic(clamp01((time - entranceStart) / 2.2));
  const attractionBoost = lerp(7.5, 1, entranceT);

  const isMouseInteracting = Math.abs(mousePos.x) < 0.99 || Math.abs(mousePos.y) < 0.99;
  mouseSpeed = isMouseInteracting ? mouseWorld3D.distanceTo(prevMouseWorld) : 0;
  if (mouseSpeed > 3) mouseSpeed = 3;
  prevMouseWorld.copy(mouseWorld3D);

  let damping = 0.91;
  damping = lerp(damping, 0.992, dropF);
  damping = lerp(damping, 0.90, shapeF);
  damping = lerp(damping, 0.985, flyF);

  const camZ = camera.position.z;
  const clusterActive = Math.max(heroF, entranceT < 1 ? 1 : 0);

  // 1. Accelerations
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];

    if (heroF > 0.01) {
      b.velocity.x += Math.sin(time * 0.4 + b.id * 1.5) * 0.0004 * b.radius * heroF;
      b.velocity.y += Math.cos(time * 0.5 + b.id * 1.2) * 0.0004 * b.radius * heroF;
      b.velocity.z += Math.sin(time * 0.35 + b.id) * 0.0001 * heroF;
    }

    const clusterStrength = params.centerAttractForce * attractionBoost * clusterActive;
    if (clusterStrength > 0.00001) {
      b.velocity.x += (0 - b.position.x) * clusterStrength * 0.38;
      b.velocity.y += (0 - b.position.y) * clusterStrength * 1.85;
      b.velocity.z += (0 - b.position.z) * clusterStrength * 1.8;
    }

    if (dropF > 0.001) b.velocity.y -= 0.011 * dropF;

    if (shapeF > 0.001) {
      const k = 0.06 * shapeF;
      b.velocity.x += (b.shapeTarget.x - b.position.x) * k;
      b.velocity.y += (b.shapeTarget.y - b.position.y) * k;
      b.velocity.z += (b.shapeTarget.z - b.position.z) * k;
    }

    if (flyF > 0.001) {
      const stagger = (b.id * 0.6180339887) % 1;
      const local = smoothstep(stagger * 0.55, stagger * 0.55 + 0.45, flyF);
      b.velocity.z += 0.05 * local;
      b.velocity.x += b.position.x * 0.006 * local;
      b.velocity.y += b.position.y * 0.006 * local;
    }

    if (isMouseInteracting) {
      diffVec.subVectors(b.position, mouseWorld3D);
      const rawDist = diffVec.length();
      const down = mousePos.isDown;
      const activeRepelRadius = down ? params.mouseRepelRadius * 1.4 : params.mouseRepelRadius;
      const activeRepelForce = down ? params.mouseRepelForce * 1.7 : params.mouseRepelForce;
      if (rawDist < activeRepelRadius && rawDist > 0.0001) {
        const ratio = rawDist / activeRepelRadius;
        const smoothFactor = 1.0 - (ratio * ratio * (3.0 - 2.0 * ratio));
        const speedBoost = 1 + mouseSpeed * 3.2;
        const push = smoothFactor * activeRepelForce * speedBoost;
        diffVec.normalize();
        diffVec.z *= 0.12;
        diffVec.normalize();
        b.velocity.addScaledVector(diffVec, push);
      }
    }

    b.velocity.multiplyScalar(damping);
    b.position.addScaledVector(b.velocity, 1);

    const c = b.isGlass ? curPal.glass : curPal[b.role];
    b.material.color.copy(c);
    if (!isBlack) b.material.emissive.copy(c);

    b.material.opacity = flyF > 0.001 ? 1 - smoothstep(camZ - 2.6, camZ - 0.3, b.position.z) : 1;

    const targetVis = b.radius * (1 - (1 - shapeScale) * shapeF);
    b.visualScale += (targetVis - b.visualScale) * 0.12;
    b.sphere.scale.setScalar(b.visualScale);
  }

  // 2. Pairwise collisions (weakened in shape mode so balls snap onto the silhouette)
  const collideScale = 0.28 * (1 - 0.93 * shapeF) * (1 - flyF);
  const subSteps = 4;
  for (let step = 0; step < subSteps; step++) {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const b1 = balls[i];
        const b2 = balls[j];
        collideDiff.subVectors(b2.position, b1.position);
        const dist = collideDiff.length();
        const minDist = b1.visualScale + b2.visualScale;
        if (dist < minDist && dist > 0.001) {
          const overlap = minDist - dist;
          collideDiff.multiplyScalar(1 / dist);
          const totalMass = b1.mass + b2.mass;
          const ratio1 = b2.mass / totalMass;
          const ratio2 = b1.mass / totalMass;
          b1.position.addScaledVector(collideDiff, -overlap * ratio1 * collideScale);
          b2.position.addScaledVector(collideDiff, overlap * ratio2 * collideScale);
          relVel.subVectors(b2.velocity, b1.velocity);
          const velAlongNormal = relVel.dot(collideDiff);
          if (velAlongNormal < -0.0001) {
            const impulse = -(1 + params.bounciness) * velAlongNormal / (1 / b1.mass + 1 / b2.mass);
            b1.velocity.addScaledVector(collideDiff, -impulse / b1.mass);
            b2.velocity.addScaledVector(collideDiff, impulse / b2.mass);
          }
        }
      }
    }
  }

  // 3. Viewport walls + bouncy floor
  const borderPad = 0.2;
  const xBound = viewportWidth / 2 - borderPad;
  const topY = viewportHeight / 2 - 0.05;
  const floorY = -viewportHeight / 2 + 0.05;
  const zBound = 2.0;
  const restitution = 0.30 + 0.35 * dropF;
  const contain = flyF < 0.5;
  const zContain = flyF < 0.02;

  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    const r = b.visualScale;
    if (contain) {
      if (b.position.x < -xBound - r) { b.position.x = -xBound - r; b.velocity.x *= params.rebound; }
      else if (b.position.x > xBound + r) { b.position.x = xBound + r; b.velocity.x *= params.rebound; }
      if (b.position.y - r < floorY) {
        b.position.y = floorY + r;
        if (b.velocity.y < 0) b.velocity.y = -b.velocity.y * restitution;
        if (dropF > 0.3) { b.velocity.x *= 0.86; b.velocity.z *= 0.86; }
      }
      if (b.position.y + r > topY) {
        b.position.y = topY - r;
        if (b.velocity.y > 0) b.velocity.y *= params.rebound;
      }
    }
    if (zContain) {
      if (b.position.z < -zBound) { b.position.z = -zBound; b.velocity.z *= params.rebound; }
      else if (b.position.z > zBound) { b.position.z = zBound; b.velocity.z *= params.rebound; }
    }
    deltaPos.copy(b.position).sub(b.meshGroup.position);
    if (deltaPos.lengthSq() > 0.000001) {
      rotAxis.set(deltaPos.y, -deltaPos.x, 0).normalize();
      const rotAngle = (deltaPos.length() / b.radius) * 0.95;
      b.meshGroup.rotateOnWorldAxis(rotAxis, rotAngle);
    }
    b.meshGroup.position.copy(b.position);
  }

  renderer.render(scene, camera);
  if (!reportedReady) { reportedReady = true; loaderState.ready = true; }
};
simulateAndRender();

/* ================= Resize ================= */
const handleResize = () => {
  container.clientWidth = window.innerWidth;
  container.clientHeight = window.innerHeight;
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
  updateFrustumBounds();
  assignHeartTargets();
};
window.addEventListener('resize', handleResize);

/* ================= Background gradient (scroll stage) ================= */
const bg = document.getElementById('bg');
const STAGE_BG = [
  'radial-gradient(circle at center,#ffffff 0%,#ecefff 35%,#c2d1ff 100%)',
  'radial-gradient(circle at center,#ffffff 0%,#fbffe5 38%,#e8ff9c 100%)',
  'radial-gradient(circle at center,#ffffff 0%,#fff0f1 38%,#ffd1d5 100%)',
];
let lastStage = -1;

/* ================= Smooth scroll (lerp 0.09) ================= */
let scrollTarget = window.scrollY;
let scrollCur = window.scrollY;
let wheeling = false;
const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
window.addEventListener('wheel', (e) => {
  e.preventDefault();
  wheeling = true;
  scrollTarget = Math.min(maxScroll(), Math.max(0, scrollTarget + e.deltaY));
}, { passive: false });
window.addEventListener('scroll', () => { if (!wheeling) { scrollTarget = scrollCur = window.scrollY; } }, { passive: true });
const smoothLoop = () => {
  requestAnimationFrame(smoothLoop);
  scrollCur += (scrollTarget - scrollCur) * 0.09;
  if (Math.abs(scrollTarget - scrollCur) > 0.1) {
    wheeling = true;
    window.scrollTo(0, scrollCur);
  } else { wheeling = false; }
  const vh = window.innerHeight || 1;
  control.progress = window.scrollY / vh;
  const stage = control.progress > 1.55 ? 2 : control.progress > 0.7 ? 1 : 0;
  if (stage !== lastStage) { lastStage = stage; bg.style.background = STAGE_BG[stage]; }
};
smoothLoop();

/* ================= Reveals ================= */
const rvIO = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); rvIO.unobserve(e.target); }
}, { threshold: 0.45 });
document.querySelectorAll('.rv').forEach((el) => rvIO.observe(el));

/* ================= Studio Controls drawer ================= */
const drawer = document.getElementById('drawer');
const scrim = document.getElementById('scrim');
const themesEl = document.getElementById('themes');
function renderThemes(){
  themesEl.innerHTML = '';
  for (const t of THEMES) {
    const btn = document.createElement('button');
    btn.className = 'theme' + (t.id === selectedId ? ' sel' : '');
    btn.innerHTML = `<div class="theme-hd"><span class="theme-n">${t.name}</span><span class="swatch" style="background:${t.swatch}"></span></div><div class="theme-d">${t.desc}</div>`;
    btn.addEventListener('click', () => selectTheme(t.id));
    themesEl.appendChild(btn);
  }
}
function selectTheme(id){
  const t = THEMES.find((x) => x.id === id);
  if (!t) return;
  selectedId = id;
  renderThemes();
  buildScene(t.ball);
}
function openDrawer(){ drawer.classList.add('on'); scrim.classList.add('on'); }
function closeDrawer(){ drawer.classList.remove('on'); scrim.classList.remove('on'); }
document.getElementById('openDrawer').addEventListener('click', openDrawer);
document.getElementById('closeDrawer').addEventListener('click', closeDrawer);
scrim.addEventListener('click', closeDrawer);
document.getElementById('resetBtn').addEventListener('click', () => selectTheme('roseGold'));
renderThemes();

/* ================= Footer ticker ================= */
const WORDS = ['Less noise', 'More gravity', 'Design with weight', "Let's build"];
const track = document.getElementById('tickerTrack');
const seq = WORDS.map((w) => `<span class="ticker-item">${w}</span>`).join('');
track.innerHTML = seq + seq;

/* ================= Loader + entrance ================= */
const ldFill = document.getElementById('ldFill');
const ldCount = document.getElementById('ldCount');
const ldStatus = document.getElementById('ldStatus');
const loader = document.getElementById('loader');
let ldValue = 0;
let ldDone = false;
let leaveAt = 0;
let doneAt = 0;
const ldTick = (now) => {
  requestAnimationFrame(ldTick);
  if (ldDone) return;
  const dt = Math.min(0.05, (now - (ldTick.last || now)) / 1000);
  ldTick.last = now;
  if (!loaderState.ready) {
    ldValue += (92 - ldValue) * 1.7 * dt;
  } else {
    ldValue += (100 - ldValue) * 6 * dt;
    if (ldValue >= 99.4) ldValue = 100;
  }
  ldFill.style.width = ldValue.toFixed(2) + '%';
  ldCount.textContent = String(Math.floor(ldValue)).padStart(3, '0') + '%';
  if (loaderState.ready && ldValue >= 99.9) {
    ldStatus.textContent = 'Entering orbit';
    if (!leaveAt) leaveAt = now + 140;
    if (now >= leaveAt && !doneAt) {
      loader.classList.add('leaving');
      doneAt = now + 520;
    }
    if (doneAt && now >= doneAt) {
      ldDone = true;
      loader.style.display = 'none';
      control.started = true;
      document.getElementById('top').classList.add('in');
      document.querySelectorAll('.hero-fade').forEach((el, i) => setTimeout(() => el.classList.add('in'), 200 + i * 150));
      const cue = document.querySelector('.scroll-cue');
      if (cue) setTimeout(() => cue.style.display = 'flex', 900);
    }
  }
};
requestAnimationFrame(ldTick);
// Staged loader text reveal
[...document.querySelectorAll('#loader .ld')].forEach((el, i) => setTimeout(() => el.classList.add('in'), 100 + i * 160));
