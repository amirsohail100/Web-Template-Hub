const bar = document.getElementById("bar"), beatBtn = document.getElementById("beat"), tagEls = [...document.querySelectorAll(".tag")];
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const KEYS = [[0, [0, 1, 14], [0, .2, 0]], [.15, [5, 2, 12], [0, 0, 0]], [.3, [0, 0, 18], [0, 0, 0]], [.5, [-8, .5, 10], [-4, -.4, 0]], [.62, [0, 0, 17], [0, 0, 0]], [.8, [0, 0, 10], [0, 0, 0]], [1, [0, .5, 13], [0, 0, 0]]];
function rig(p, pos, look) { let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], t = ease(seg(p, a[0], b[0]));
  pos.set(lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)); look.set(lerp(a[2][0], b[2][0], t), lerp(a[2][1], b[2][1], t), lerp(a[2][2], b[2][2], t)); }

// NEW TECHNIQUE: a tiny drum machine built with the Web Audio API (kick, hat, bass), feeding an AnalyserNode whose spectrum drives the visuals
let ac = null, an = null, spec = null, playing = false;
function startAudio() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); an = ac.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .72; spec = new Uint8Array(an.frequencyBinCount);
  const out = ac.createGain(); out.gain.value = .6; out.connect(an); an.connect(ac.destination);
  const nb = ac.createBuffer(1, Math.floor(ac.sampleRate * .1), ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const kick = t => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(40, t + .15); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + .32); o.connect(g); g.connect(out); o.start(t); o.stop(t + .33); };
  const hat = t => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; f.type = "highpass"; f.frequency.value = 7000; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .08); s.connect(f); f.connect(g); g.connect(out); s.start(t); };
  const bass = (t, fr) => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.value = fr; f.type = "lowpass"; f.frequency.value = 420; g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + .3); };
  const spb = 60 / 112 / 2; let next = ac.currentTime + .05, step = 0;
  const sched = () => { while (next < ac.currentTime + .3) { if (step % 4 === 0) kick(next); if (step % 2 === 1) hat(next); if (step % 8 === 6 || step % 16 === 0) bass(next, [55, 55, 65.4, 49][(step >> 4) % 4]); next += spb; step++; } setTimeout(sched, 100); };
  sched();
}
beatBtn.addEventListener("click", () => {
  if (!ac) { startAudio(); playing = true; } else if (playing) { ac.suspend(); playing = false; } else { ac.resume(); playing = true; }
  beatBtn.textContent = playing ? "■ Stop the beat" : "▶ Play a demo beat"; beatBtn.setAttribute("aria-pressed", playing);
});

Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js"), import("three/addons/postprocessing/EffectComposer.js"),
  import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { RoomEnvironment }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07070b);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 120);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 6, 8); const pl = new THREE.PointLight(0xff6a2b, 120, 40); pl.position.set(-6, 3, 6); const pr = new THREE.PointLight(0xff3d8b, 90, 40); pr.position.set(7, -3, 4); scene.add(key, pl, pr);

  // Procedural headphones. Each part has an assembled and an exploded position; scroll blends between them.
  const graphite = new THREE.MeshPhysicalMaterial({ color: 0x16161c, roughness: .35, metalness: .6, clearcoat: .5 }), leather = new THREE.MeshStandardMaterial({ color: 0x241a1a, roughness: .85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xaab0b8, metalness: 1, roughness: .25 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.2, .4) });
  const dc = document.createElement("canvas"); dc.width = dc.height = 256; const dx = dc.getContext("2d"); dx.fillStyle = "#1c1c24"; dx.fillRect(0, 0, 256, 256);
  for (let r = 120; r > 8; r -= 14) { dx.strokeStyle = r % 28 ? "#2e2e3a" : "#ff6a2b"; dx.lineWidth = 4; dx.beginPath(); dx.arc(128, 128, r, 0, 6.283); dx.stroke(); }
  const driverMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(dc), roughness: .5, metalness: .3, side: THREE.DoubleSide });
  const HP = new THREE.Group(), parts = [];
  const part = (geo, mat, a, e, rot) => { const m = new THREE.Mesh(geo, mat); if (rot) m.rotation.set(...rot); HP.add(m); const d = { obj: m, a: new THREE.Vector3(...a), e: new THREE.Vector3(...e) }; parts.push(d); return d; };
  const band = part(new THREE.TorusGeometry(2, .11, 20, 96, Math.PI), metal, [0, 0, 0], [0, 2.4, 0]);
  const side = {};
  [1, -1].forEach(s => {
    const k = s > 0 ? "R" : "L";
    side["yoke" + k] = part(new THREE.BoxGeometry(.14, .7, .22), graphite, [s * 2.05, .15, 0], [s * 3.8, 1.4, 0]);
    side["cup" + k] = part(new THREE.CylinderGeometry(1, 1, .8, 64), graphite, [s * 2.1, -.4, 0], [s * 5, -.4, 0], [0, 0, Math.PI / 2]);
    side["ring" + k] = part(new THREE.TorusGeometry(.82, .05, 12, 64), glow, [s * 2.52, -.4, 0], [s * 6.4, -.4, 0], [0, Math.PI / 2, 0]);
    side["cush" + k] = part(new THREE.TorusGeometry(.75, .3, 24, 64), leather, [s * 1.62, -.4, 0], [s * 2.6, -.4, 0], [0, Math.PI / 2, 0]);
    side["drv" + k] = part(new THREE.CircleGeometry(.72, 48), driverMat, [s * 1.3, -.4, 0], [s * 3.8, -.4, 0], [0, -s * Math.PI / 2, 0]);
  });
  scene.add(HP);
  const tagParts = [side.cushR, side.drvR, side.cupR, side.ringR, band, side.yokeR];

  // 96-bar equalizer ring, 30,000-point particle shell and expanding shock rings, all driven by the same "bass" and spectrum values
  const EQ = 96, eq = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, 1, .12), new THREE.MeshBasicMaterial(), EQ), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < EQ; i++) eq.setColorAt(i, c.setRGB(3, 1.2 + i / EQ * 0, .4).lerp(new THREE.Color(3, .3, 1.2), i / EQ)); eq.frustumCulled = false; eq.position.z = -1.5; scene.add(eq);
  const PN = 30000, pp = new Float32Array(PN * 3), v = new THREE.Vector3(); for (let i = 0; i < PN; i++) { v.randomDirection(); pp.set([v.x, v.y, v.z], i * 3); }
  const PU = { uT: { value: 0 }, uB: { value: 0 }, uPx: { value: 20 * renderer.getPixelRatio() } };
  const shell = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pp, 3)), new THREE.ShaderMaterial({ uniforms: PU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT,uB,uPx;varying float vK;void main(){vec3 d=position;float k=sin(d.x*5.+uT)*sin(d.y*4.-uT*1.3)*sin(d.z*6.+uT*.7);vK=k*.5+.5;
      vec3 p=d*(11.+uB*1.6*k);vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=min(uPx*(1.+uB)/-mv.z,6.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vK;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(mix(vec3(1.,.4,.1),vec3(1.,.15,.5),vK)*1.3,(1.-d*2.)*.7);}` }));
  shell.position.z = -3; scene.add(shell);
  const rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .015, 8, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1, .3), transparent: true, depthWrite: false })); m.position.z = -1; scene.add(m); return m; });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .9, .5, .6)); composer.addPass(new OutputPass());
  let mx = 0, bass = 0; addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); PU.uPx.value = 20 * renderer.getPixelRatio(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; const p = prog; bar.style.transform = `scaleX(${p})`;
    const E = clamp(ease(seg(p, .12, .3)) - ease(seg(p, .62, .8)), 0, 1);
    parts.forEach(d => d.obj.position.lerpVectors(d.a, d.e, E));
    HP.rotation.y = Math.sin(t * .4) * .35 * (1 - E * .8) + mx * .4 + (p < .15 ? (1 - ease(seg(p, 0, .15))) * 3 : 0); HP.rotation.x = Math.sin(t * .3) * .05;
    // audio levels: real spectrum when the demo beat plays, a gentle synthetic pulse otherwise
    let b;
    if (playing && an) { an.getByteFrequencyData(spec); b = (spec[0] + spec[1] + spec[2] + spec[3]) / 4 / 255; } else b = .12 + .1 * Math.pow(Math.abs(Math.sin(t * 1.9)), 6);
    bass += (b - bass) * .35; PU.uB.value = bass * 1.4; PU.uT.value = t;
    for (let i = 0; i < EQ; i++) { const a = i / EQ * Math.PI * 2, f = playing && an ? spec[Math.floor(i / EQ * 60)] / 255 : .12 + .3 * Math.abs(Math.sin(t * 2 + i * .3) * Math.sin(t * .7 + i * .1)); const len = .15 + f * 3.2;
      o.position.set(Math.cos(a) * (6.4 + len / 2), Math.sin(a) * (6.4 + len / 2), 0); o.rotation.set(0, 0, a - Math.PI / 2); o.scale.set(1, len, 1); o.updateMatrix(); eq.setMatrixAt(i, o.matrix); }
    eq.instanceMatrix.needsUpdate = true; shell.rotation.y = t * .05;
    rings.forEach((m, i) => { const ph = (t * (.25 + bass * .6) + i / 5) % 1; m.scale.setScalar(2 + ph * 13); m.material.opacity = (1 - ph) * (.15 + bass * .9); });
    // floating labels: project each tagged part to the screen
    tagParts.forEach((d, i) => { tmp.copy(d.obj.position); HP.localToWorld(tmp); tmp.project(camera); const el = tagEls[i], x = (tmp.x * .5 + .5) * innerWidth, y = (-tmp.y * .5 + .5) * innerHeight;
      el.style.transform = `translate(${x + 14}px,${y - 12}px)`; el.style.opacity = tmp.z < 1 ? Math.max(0, (E - .6) / .4) : 0; });
    rig(p, camera.position, look); camera.position.x += mx * .8; camera.lookAt(look);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
