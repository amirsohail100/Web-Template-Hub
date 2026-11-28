import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SCENE, DRACO_PATH } from './config.js';

const DEG = Math.PI / 180;
const CAMERA_FOV = 35;
const CAMERA_Y = 0.1;
const HEAD_HEIGHT = 5.4;
const HEAD_EXTEND = 0.14;
const BACKDROP_Z = -3;
const STATIC_POSE = { x: 0.3, y: 0.1 };
const HELMET_WORN_OFFSET = new THREE.Vector3(0, -0.56, 0.35);
const REFERENCE_ASPECT = 1.778;
const PORT_WIDTH = 1440;
const MIN_FIT = 0.9;
const NARROW_STEP = 0.25;
const STEP_UNDER = 1280;

const P = {
  cameraZ: 6.5, subjectScale: 1.15, subjectX: 0, subjectY: 0.42, subjectParallax: 0.02,
  riseDistance: 200, riseDuration: 2,
  headScale: 0.8, headY: 0.58, headParallax: 0.005, headRelight: 0.32,
  helmetScale: 0.69, helmetX: -0.08, helmetY: 0.45, helmetFollow: 0.01,
  helmetAmpX: 2.5, helmetAmpY: 2.1,
  trailRadius: 0.46, trailIdleScale: 0.28, trailTaper: 1.9, trailTaperIdle: 1.6, trailTaperFast: 1.25,
  trailLength: 0.64, revealThreshold: 0.08, revealEdge: 0.005, revealWarp: 1.29, revealWarpScale: 2.9,
  revealSpeed: 1.25, pointerLerp: 0.17, pacePeak: 0.029, paceAttack: 0.09, paceRelease: 0.205,
  paceThreshold: 0.06, paceRamp: 0.15,
  outlinePeriod: 3.1, outlineStagger: 1.2, outlineOpacity: 0.09, outlineWidth: 0.15, outlineLightness: 0.64,
  bgLineScale: 3.8, bgLineCount: 2.5, bgLineThickness: 1.4, bgLineOpacity: 0.85,
  bgWaveAmount: 0.37, bgWaveSpeed: 1.66, bgRevealLightness: 0.62, bgRevealLightnessAlt: 0.44,
  introDuration: 4, burnStart: 0.14, burnSoftness: 0.02, burnGlow: 4,
};

// Trail samples per tier (fewer on a phone).
function tierSamples() {
  const w = innerWidth;
  const coarse = matchMedia('(hover: none) and (pointer: coarse)').matches;
  if (w < 768 || (coarse && w < 1024)) return 28;
  if (coarse || w < 1280) return 44;
  return 72;
}
const readToken = (name) => {
  const probe = document.createElement('span');
  probe.style.cssText = `position:absolute;visibility:hidden;color:var(${name})`;
  document.body.appendChild(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return c;
};

// Cursor rotation: linear, degrees at the window edge.
const swing = (v, ampDeg) => v * ampDeg * DEG;

export function fitSubjectToBox(params, box, canvasHeight) {
  if (canvasHeight <= 0 || box.height <= 0) return { subjectScale: params.subjectScale, subjectY: params.subjectY };
  const ratio = box.height / canvasHeight;
  const world = 2 * params.cameraZ * Math.tan((CAMERA_FOV * Math.PI) / 360);
  const centreShift = canvasHeight / 2 - (box.top + box.height / 2);
  return {
    subjectScale: params.subjectScale * ratio,
    subjectY: CAMERA_Y + (params.subjectY - CAMERA_Y) * ratio + (centreShift * world) / canvasHeight,
  };
}

// Reveal GLSL shared by the helmet and backdrop materials.
const revealDecl = (N) => /* glsl */ `
  uniform vec2 uTrail[${N}];
  uniform vec2 uTrailMin;
  uniform vec2 uTrailMax;
  uniform float uPace;
  uniform float uAspect;
  uniform float uRadius;
  uniform float uIdleScale;
  uniform float uTaper;
  uniform float uTaperIdle;
  uniform float uTaperFast;
  uniform float uLength;
  uniform float uGateStart;
  uniform float uGateWidth;
  uniform float uWarpScale;
  uniform float uTime;
  uniform float uEdge;
  uniform float uThreshold;
  uniform float uWarp;
  uniform float uRevealMix;
  uniform sampler2D uNoiseTex;

  float revealSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a; vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    return length(pa - ba * h);
  }

  float revealTrail(vec2 ndc) {
    float gate = smoothstep(uGateStart, uGateStart + uGateWidth, uPace);
    if (gate <= 0.0) return 0.0;
    vec2 p = vec2(ndc.x * uAspect, ndc.y);
    if (any(lessThan(p, uTrailMin)) || any(greaterThan(p, uTrailMax))) return 0.0;
    if (uWarp > 0.001) {
      vec2 nu = ndc * 0.5 + 0.5;
      float nx = texture2D(uNoiseTex, nu * uWarpScale + vec2(uTime * 0.07, uTime * 0.05)).r;
      float ny = texture2D(uNoiseTex, nu * uWarpScale * 1.4 - vec2(uTime * 0.06, uTime * 0.09)).r;
      p += (vec2(nx, ny) - 0.5) * uWarp * 0.22;
    }
    float radius = uRadius * mix(uIdleScale, 1.0, uPace);
    float taper = uTaper * mix(uTaperIdle, uTaperFast, uPace);
    float span = max(uLength * float(${N - 1}), 1.0);
    float trail = 0.0;
    for (int i = 0; i < ${N - 1}; i++) {
      if (float(i) >= span) break;
      float w = pow(1.0 - float(i) / span, taper);
      if (w <= trail) break;
      vec2 a = vec2(uTrail[i].x * uAspect, uTrail[i].y);
      vec2 b = vec2(uTrail[i + 1].x * uAspect, uTrail[i + 1].y);
      float r = radius * w;
      trail = max(trail, w * smoothstep(r, r * 0.35, revealSegment(p, a, b)));
      if (trail >= uThreshold + uEdge) break;
    }
    return smoothstep(uThreshold - uEdge, uThreshold + uEdge, trail) * gate;
  }
`;

const outlineVertex = /* glsl */ `
  varying float vHeight;
  uniform float uMinY; uniform float uRangeY;
  void main() {
    vHeight = (position.y - uMinY) / max(uRangeY, 0.0001);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const outlineFragment = /* glsl */ `
  varying float vHeight;
  uniform float uTime; uniform float uPeriod; uniform float uStagger;
  uniform float uOpacity; uniform float uBase; uniform float uWidth;
  uniform float uLightness; uniform float uRevealMix; uniform vec3 uColor;
  void main() {
    float width = max(uWidth, 0.0001);
    float period = max(uPeriod, 0.0001);
    float stagger = max(uStagger, 0.0001);
    float start = 1.0 + width * 3.0;
    float travel = 1.0 + width * 6.0;
    float wave = 0.0;
    for (int i = 0; i < 8; i++) {
      float age = mod(uTime, stagger) + float(i) * stagger;
      if (age > period) break;
      float centre = start - (age / period) * travel;
      float d = (vHeight - centre) / width;
      wave = max(wave, exp(-d * d));
    }
    vec3 stroke = mix(uColor, vec3(1.0), uLightness);
    gl_FragColor = vec4(stroke, (uBase + wave * uOpacity) * uRevealMix);
  }`;

const backdropVertex = /* glsl */ `
  varying vec4 vBackdropClip;
  void main() {
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vBackdropClip = clip;
    gl_Position = clip;
  }`;
const backdropFragment = (N) => /* glsl */ `
  varying vec4 vBackdropClip;
  uniform vec3 uBackground; uniform vec3 uLineColor;
  uniform vec3 uRevealColor; uniform vec3 uRevealColorAlt;
  uniform float uLineScale; uniform float uLineCount; uniform float uLineThickness;
  uniform float uLineOpacity; uniform float uWaveAmount; uniform float uWaveSpeed;
  uniform float uRevealOpacity;
  ${revealDecl(N)}
  float backdropField(vec2 p, float t) {
    float f = sin(p.x * 1.00 + t * 0.60) * 0.50;
    f += sin(p.y * 0.85 - t * 0.45) * 0.45;
    f += sin((p.x + p.y) * 0.65 + t * 0.35) * 0.35;
    f += sin((p.x - p.y) * 0.95 - t * 0.55) * 0.25;
    return f * 0.5 + 0.5;
  }
  void main() {
    vec2 ndc = vBackdropClip.xy / vBackdropClip.w;
    vec2 p = vec2(ndc.x * uAspect, ndc.y) * uLineScale;
    float t = uTime * uWaveSpeed;
    vec2 q = p;
    q.x += sin(p.y * 0.8 + t * 0.7) * uWaveAmount;
    q.y += cos(p.x * 0.7 - t * 0.6) * uWaveAmount;
    float scaled = backdropField(q, t) * uLineCount;
    float w = max(fwidth(scaled) * uLineThickness, 1e-5);
    float line = 1.0 - smoothstep(0.0, w, abs(fract(scaled) - 0.5));
    vec3 color = mix(uBackground, uLineColor, line * uLineOpacity);
    float parity = mod(floor(scaled + 0.5), 2.0);
    vec3 revealShade = mix(uRevealColor, uRevealColorAlt, parity);
    if (uRevealOpacity > 0.001) {
      color = mix(color, revealShade, revealTrail(ndc) * uRevealMix * uRevealOpacity);
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

const headVertex = /* glsl */ `
  uniform float uExtend; varying vec2 vUv;
  void main() {
    vUv = vec2(uv.x, 1.0 - (1.0 - uv.y) * (1.0 + uExtend));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const headFragment = /* glsl */ `
  uniform sampler2D uDiffuse; uniform sampler2D uDepth; uniform sampler2D uAlpha; uniform sampler2D uNormal;
  uniform vec2 uParallax; uniform float uReveal; uniform float uDepthScale; uniform float uRelight;
  varying vec2 vUv;
  void main() {
    float depth = texture2D(uDepth, vUv).r;
    vec2 offset = uParallax * (depth - 0.5) * uDepthScale;
    vec2 uv = vUv + offset;
    vec4 color = texture2D(uDiffuse, uv);
    float alpha = texture2D(uAlpha, uv).r;
    vec3 normal = normalize(texture2D(uNormal, uv).rgb * 2.0 - 1.0);
    vec3 lightDir = normalize(vec3(uParallax * 1.6, 1.0));
    float lambert = max(dot(normal, lightDir), 0.0) - 0.72;
    vec3 lit = color.rgb * (1.0 + lambert * uRelight);
    gl_FragColor = vec4(clamp(lit, 0.0, 1.0), alpha * uReveal);
    #include <colorspace_fragment>
  }`;

export class HeroScene {
  constructor(canvas, { onReady, onError }) {
    this.canvas = canvas;
    this.onReady = onReady;
    this.onError = onError;
    this.samples = tierSamples();
    this.params = { ...P };
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: innerWidth >= 1280, powerPreference: 'high-performance' });
    this.renderer.setClearColor(new THREE.Color(getComputedStyle(document.body).backgroundColor));
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 50);
    this.camera.position.set(0, CAMERA_Y, P.cameraZ);
    this.subjectGroup = new THREE.Group();
    this.helmetGroup = new THREE.Group();
    this.helmetPivot = new THREE.Group();
    this.helmetGroup.add(this.helmetPivot);
    this.subjectGroup.add(this.helmetGroup);
    this.scene.add(this.subjectGroup);

    this.trail = Array.from({ length: this.samples }, () => new THREE.Vector2(STATIC_POSE.x, -STATIC_POSE.y));
    this.pointer = { x: STATIC_POSE.x, y: STATIC_POSE.y };
    this.smoothed = { x: STATIC_POSE.x, y: STATIC_POSE.y };
    this.lastSmoothed = { ...this.smoothed };
    this.pointerSeen = false;
    this.pace = 0;
    this.tilt = 0;
    this.yaw = 0;
    this.intro = 0;
    this.ready = false;
    this.readyAt = null;
    this.riseStarted = false;
    this.riseAt = null;
    this.t0 = null;
    this.viewportHeight = 1;
    this.viewportWidth = 1;
    this.aspect = 1;
    this.disposed = false;
    this.uniforms = null;
    this.load().catch((err) => { this.onError?.(err); });
  }

  setPointer(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
    if (!this.pointerSeen) {
      this.pointerSeen = true;
      this.smoothed.x = this.lastSmoothed.x = x;
      this.smoothed.y = this.lastSmoothed.y = y;
      this.tilt = swing(y, this.params.helmetAmpX);
      this.yaw = swing(x, this.params.helmetAmpY);
    }
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.viewportHeight = Math.max(h, 1);
    this.viewportWidth = Math.max(w, 1);
    this.aspect = w / Math.max(h, 1);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  setParams(partial) { Object.assign(this.params, partial); }

  beginRise() { this.riseStarted = true; }

  narrowFit() {
    if (this.viewportWidth >= PORT_WIDTH || this.aspect < 1.2) return 1;
    return Math.max(MIN_FIT, Math.min(1, this.aspect / REFERENCE_ASPECT));
  }

  riseOffset(t) {
    const p = this.params;
    let remaining = 1;
    if (this.riseStarted) {
      if (this.riseAt === null) this.riseAt = t;
      const u = Math.min(1, (t - this.riseAt) / p.riseDuration);
      remaining = (1 - u) * (1 - u);
    }
    const visible = 2 * p.cameraZ * Math.tan((CAMERA_FOV * Math.PI) / 360);
    return remaining * p.riseDistance * (visible / this.viewportHeight);
  }

  burnProgress() {
    const p = this.params;
    const span = Math.max(1 - p.burnStart, 1e-4);
    const x = Math.min(1, Math.max(0, (this.intro - p.burnStart) / span));
    return x * x * (3 - 2 * x);
  }

  update(now) {
    if (this.disposed || !this.ready) return;
    if (this.t0 === null) this.t0 = now;
    const t = (now - this.t0) / 1000;
    const p = this.params;

    // Pointer follow.
    this.smoothed.x += (this.pointer.x - this.smoothed.x) * p.pointerLerp;
    this.smoothed.y += (this.pointer.y - this.smoothed.y) * p.pointerLerp;

    // Pace (gates the reveal by pointer speed).
    const step = Math.hypot(this.smoothed.x - this.lastSmoothed.x, this.smoothed.y - this.lastSmoothed.y);
    const target = Math.min(1, step / p.pacePeak);
    this.pace += (target - this.pace) * (target > this.pace ? p.paceAttack : p.paceRelease);
    this.lastSmoothed.x = this.smoothed.x;
    this.lastSmoothed.y = this.smoothed.y;

    // Trail history.
    const oldest = this.trail.pop();
    oldest.set(this.smoothed.x, -this.smoothed.y);
    this.trail.unshift(oldest);

    // Entrance burn clock.
    if (this.readyAt === null) this.readyAt = t;
    this.intro = Math.min(1, (t - this.readyAt) / p.introDuration);

    // Subject placement.
    const narrowStep = innerWidth < STEP_UNDER && this.aspect >= 1.2 ? NARROW_STEP : 0;
    this.subjectGroup.scale.setScalar(p.subjectScale * this.narrowFit());
    this.subjectGroup.position.x = p.subjectX + narrowStep + this.smoothed.x * p.subjectParallax;
    this.subjectGroup.position.y = p.subjectY - this.smoothed.y * p.subjectParallax - this.riseOffset(t);

    // Portrait.
    if (this.headMaterial) {
      const u = this.headMaterial.uniforms;
      u.uParallax.value.set(this.smoothed.x, -this.smoothed.y);
      u.uReveal.value = 1;
      u.uDepthScale.value = p.headParallax;
      u.uRelight.value = p.headRelight;
    }
    if (this.headMesh) {
      this.headMesh.scale.setScalar(p.headScale);
      this.headMesh.position.y = -0.55 + p.headY - (HEAD_HEIGHT * HEAD_EXTEND * p.headScale) / 2;
    }

    // Helmet turn about its own centre, filtered once more so it leans.
    this.tilt += (swing(this.smoothed.y, p.helmetAmpX) - this.tilt) * p.pointerLerp;
    this.yaw += (swing(this.smoothed.x, p.helmetAmpY) - this.yaw) * p.pointerLerp;
    this.helmetPivot.rotation.x = this.tilt;
    this.helmetPivot.rotation.y = this.yaw;
    this.helmetGroup.position.x = p.helmetX + this.smoothed.x * p.helmetFollow;
    this.helmetGroup.position.y = p.helmetY - this.smoothed.y * p.helmetFollow * 0.8;
    this.helmetGroup.scale.setScalar(p.helmetScale);

    // Uniforms for both reveal materials.
    const U = this.uniforms;
    if (U) {
      U.uAspect.value = this.aspect;
      U.uRadius.value = p.trailRadius;
      U.uIdleScale.value = p.trailIdleScale;
      U.uTaper.value = p.trailTaper;
      U.uTaperIdle.value = p.trailTaperIdle;
      U.uTaperFast.value = p.trailTaperFast;
      U.uLength.value = p.trailLength;
      U.uPace.value = this.pace;
      U.uGateStart.value = p.paceThreshold;
      U.uGateWidth.value = p.paceRamp;
      U.uWarpScale.value = p.revealWarpScale;
      U.uTime.value = t * p.revealSpeed;
      U.uRevealMix.value = 1;
      U.uThreshold.value = p.revealThreshold;
      U.uEdge.value = p.revealEdge;
      U.uWarp.value = p.revealWarp;
      U.uIntro.value = this.intro;
      U.uBurnStart.value = p.burnStart;
      U.uBurnSoft.value = p.burnSoftness;
      U.uBurnGlow.value = p.burnGlow;
      this.writeBounds(U.uTrailMin.value, U.uTrailMax.value);
    }

    // Backdrop fills the frustum.
    if (this.backdrop) {
      const d = this.camera.position.z - BACKDROP_Z;
      const h = 2 * d * Math.tan((this.camera.fov * Math.PI) / 360) * 1.06;
      this.backdrop.scale.set(h * this.aspect, h, 1);
      const bu = this.backdrop.material.uniforms;
      bu.uLineScale.value = p.bgLineScale;
      bu.uLineCount.value = p.bgLineCount;
      bu.uLineThickness.value = p.bgLineThickness;
      bu.uLineOpacity.value = p.bgLineOpacity;
      bu.uWaveAmount.value = p.bgWaveAmount;
      bu.uWaveSpeed.value = p.bgWaveSpeed;
      bu.uTime.value = t;
      bu.uAspect.value = this.aspect;
    }

    // Wireframe: appears on the burn's own curve.
    if (this.outlineMaterial) {
      const o = this.outlineMaterial.uniforms;
      o.uTime.value = t;
      o.uPeriod.value = p.outlinePeriod;
      o.uStagger.value = p.outlineStagger;
      o.uOpacity.value = p.outlineOpacity;
      o.uWidth.value = p.outlineWidth;
      o.uLightness.value = p.outlineLightness;
      o.uBase.value = 0;
      o.uRevealMix.value = this.burnProgress();
    }

    this.renderer.render(this.scene, this.camera);
  }

  writeBounds(min, max) {
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
    for (const s of this.trail) {
      const x = s.x * this.aspect;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
    }
    const m = this.params.trailRadius + this.params.revealWarp * 0.22 + 0.05;
    min.set(minX - m, minY - m);
    max.set(maxX + m, maxY + m);
  }

  async load() {
    const tex = (file, srgb = false) => new Promise((resolve, reject) => {
      new THREE.TextureLoader().load(`${SCENE}/${file}`, (t) => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.generateMipmaps = true;
        resolve(t);
      }, undefined, () => reject(new Error(`Could not load ${SCENE}/${file}`)));
    });

    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_PATH);
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(draco);

    const [env, diffuse, depth, alpha, normal, noise, helmet] = await Promise.all([
      new RGBELoader().loadAsync(`${SCENE}/studio-light.hdr`),
      tex('person-diffuse.webp', true),
      tex('person-depth.webp'),
      tex('person-alpha.webp'),
      tex('person-normal.webp'),
      tex('noise.webp'),
      gltfLoader.loadAsync(`${SCENE}/helmet3.glb`),
    ]);
    if (this.disposed) return;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(env).texture;
    env.dispose(); pmrem.dispose();

    noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
    this.buildUniforms(noise);
    this.buildHead(diffuse, depth, alpha, normal);
    this.buildHelmet(helmet.scene);
    this.buildBackdrop(noise);

    // Prewarm, then report ready.
    this.renderer.compileAsync(this.scene, this.camera).then(() => {
      if (this.disposed) return;
      this.renderer.render(this.scene, this.camera);
      this.ready = true;
      this.onReady?.();
    });
  }

  buildUniforms(noise) {
    const vec2 = () => new THREE.Vector2();
    this.uniforms = {
      uTrail: { value: this.trail },
      uTrailMin: { value: new THREE.Vector2(-1e3, -1e3) },
      uTrailMax: { value: new THREE.Vector2(1e3, 1e3) },
      uPace: { value: 0 }, uAspect: { value: this.aspect },
      uRadius: { value: P.trailRadius }, uIdleScale: { value: P.trailIdleScale },
      uTaper: { value: P.trailTaper }, uTaperIdle: { value: P.trailTaperIdle }, uTaperFast: { value: P.trailTaperFast },
      uLength: { value: P.trailLength }, uGateStart: { value: P.paceThreshold }, uGateWidth: { value: P.paceRamp },
      uWarpScale: { value: P.revealWarpScale }, uTime: { value: 0 }, uThreshold: { value: P.revealThreshold },
      uEdge: { value: P.revealEdge }, uWarp: { value: P.revealWarp }, uRevealMix: { value: 1 },
      uNoiseTex: { value: noise }, uIntro: { value: 0 }, uBurnStart: { value: P.burnStart },
      uBurnSoft: { value: P.burnSoftness }, uBurnGlow: { value: P.burnGlow },
      uBurnColor: { value: new THREE.Color(readToken('--accent')) },
    };
    void vec2;
  }

  buildHead(diffuse, depth, alpha, normal) {
    this.headMaterial = new THREE.ShaderMaterial({
      vertexShader: headVertex,
      fragmentShader: headFragment,
      uniforms: {
        uDiffuse: { value: diffuse }, uDepth: { value: depth }, uAlpha: { value: alpha }, uNormal: { value: normal },
        uParallax: { value: new THREE.Vector2() }, uReveal: { value: 0 },
        uDepthScale: { value: P.headParallax }, uRelight: { value: P.headRelight }, uExtend: { value: HEAD_EXTEND },
      },
      transparent: true,
    });
    this.headMesh = new THREE.Mesh(new THREE.PlaneGeometry(HEAD_HEIGHT, HEAD_HEIGHT * (1 + HEAD_EXTEND)), this.headMaterial);
    this.headMesh.position.set(0, -0.55, 0);
    this.subjectGroup.add(this.headMesh);
  }

  buildHelmet(root) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const shell = obj.material;
      shell.side = THREE.FrontSide;
      shell.transparent = true;
      shell.depthWrite = false;
      shell.envMapIntensity = 1.3;
      const uniforms = this.uniforms;
      shell.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, uniforms);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec4 vRevealClip;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvRevealClip = gl_Position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec4 vRevealClip;
            uniform float uIntro; uniform float uBurnStart; uniform float uBurnSoft; uniform float uBurnGlow; uniform vec3 uBurnColor;
            ${revealDecl(this.samples)}`)
          .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
            vec2 revealNdc = vRevealClip.xy / vRevealClip.w;
            float burnFront = smoothstep(uBurnStart, 1.0, uIntro);
            float burnNoise = texture2D(uNoiseTex, revealNdc * 0.5 + 0.5).r;
            float burnHeight = 1.0 - (revealNdc.y * 0.5 + 0.5);
            float burnAt = mix(burnHeight, burnNoise, 0.45);
            float intact = smoothstep(burnFront - uBurnSoft, burnFront + uBurnSoft, burnAt);
            float mask = max(revealTrail(revealNdc), intact);
            diffuseColor.a *= mask * uRevealMix;
            float burnEdge = 4.0 * intact * (1.0 - intact);
            diffuseColor.rgb += uBurnColor * burnEdge * uBurnGlow * uRevealMix;`);
      };
      obj.renderOrder = 1;
      this.shell = shell;
    });

    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    root.scale.setScalar((HEAD_HEIGHT * 0.56) / size.y);
    box.setFromObject(root);
    root.position.sub(box.getCenter(new THREE.Vector3()));
    this.helmetPivot.position.copy(HELMET_WORN_OFFSET);
    this.helmetPivot.add(root);
    this.helmetGroup.updateMatrixWorld(true);
    this.buildOutline(root);
  }

  buildOutline(root) {
    const toLocal = this.helmetPivot.matrixWorld.clone().invert();
    const geos = [];
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const g = obj.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, obj.matrixWorld));
      for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
      geos.push(g);
    });
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) return;
    merged.computeBoundingBox();
    const b = merged.boundingBox;
    this.outlineMaterial = new THREE.ShaderMaterial({
      vertexShader: outlineVertex,
      fragmentShader: outlineFragment,
      wireframe: true,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uPeriod: { value: P.outlinePeriod }, uStagger: { value: P.outlineStagger },
        uOpacity: { value: P.outlineOpacity }, uWidth: { value: P.outlineWidth }, uLightness: { value: P.outlineLightness },
        uBase: { value: 0 }, uRevealMix: { value: 0 },
        uColor: { value: new THREE.Color(readToken('--foreground')) },
        uMinY: { value: b.min.y }, uRangeY: { value: b.max.y - b.min.y },
      },
    });
    const outline = new THREE.Mesh(merged, this.outlineMaterial);
    outline.renderOrder = 3;
    this.helmetPivot.add(outline);
  }

  buildBackdrop(noise) {
    const u = this.uniforms;
    const mat = new THREE.ShaderMaterial({
      vertexShader: backdropVertex,
      fragmentShader: backdropFragment(this.samples),
      depthWrite: false,
      uniforms: {
        ...u,
        uBackground: { value: new THREE.Color(readToken('--background')) },
        uLineColor: { value: new THREE.Color(readToken('--surface-soft')) },
        uRevealColor: { value: new THREE.Color().setScalar(P.bgRevealLightness) },
        uRevealColorAlt: { value: new THREE.Color().setScalar(P.bgRevealLightnessAlt) },
        uLineScale: { value: P.bgLineScale }, uLineCount: { value: P.bgLineCount },
        uLineThickness: { value: P.bgLineThickness }, uLineOpacity: { value: P.bgLineOpacity },
        uWaveAmount: { value: P.bgWaveAmount }, uWaveSpeed: { value: P.bgWaveSpeed },
        uRevealOpacity: { value: 1 }, uNoiseTex: { value: noise }, uAspect: { value: this.aspect },
      },
    });
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.backdrop.position.z = BACKDROP_Z;
    this.backdrop.renderOrder = -1;
    this.scene.add(this.backdrop);
  }

  dispose() {
    this.disposed = true;
    this.renderer.dispose();
  }
}
