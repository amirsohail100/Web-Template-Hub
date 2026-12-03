/* shared polish: scroll progress, camera rig, reveal-on-scroll, loader, adaptive resolution */
const bar = document.getElementById("bar");
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
function rig(keys, p, pos, look) { let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = ease(seg(p, a[0], b[0]));
  pos.set(lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)); look.set(lerp(a[2][0], b[2][0], t), lerp(a[2][1], b[2][1], t), lerp(a[2][2], b[2][2], t)); }
let isReady = false; const ready = () => { if (!isReady) { isReady = true; document.body.classList.add("ready"); } }; setTimeout(ready, 7000);
const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add("in")), { threshold: .2 });
document.querySelectorAll(".panel,article,.stats div,.cta,.hero>*").forEach((el, i) => { el.classList.add("rv"); el.style.setProperty("--d", i % 4); io.observe(el); });
// Adaptive quality: if frames get slow, drop the render resolution a little; if there is headroom, raise it again.
function governor(apply, start) { let ema = 16, last = performance.now(), cool = 90, pr = start; const max = start;
  return () => { const n = performance.now(), d = Math.min(100, n - last); last = n; ema += (d - ema) * .06; if (--cool > 0) return;
    if (ema > 27 && pr > .55) { pr = Math.max(.55, pr - .15); apply(pr); cool = 60; } else if (ema < 15 && pr < max) { pr = Math.min(max, pr + .1); apply(pr); cool = 120; } }; }

/* product-studio helpers: custom softbox environment, contact shadow, MSAA composer, canvas textures, rounded-rect shapes */
function studioEnv(THREE, renderer, extra) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vP;void main(){float y=normalize(vP).y;gl_FragColor=vec4(mix(vec3(.015),vec3(.3),smoothstep(-.5,1.,y)),1.);}` })));
  // [x, y, z, width, height, intensity, colour]: emissive panels that act as photographic softboxes and give metal and glass their reflections
  [[-12, 14, 14, 18, 12, 7], [16, 4, 10, 10, 14, 2.2], [-18, 6, -12, 3, 22, 10], [18, 6, -12, 3, 22, 10], [0, 24, 0, 16, 16, 3], [0, -3, 20, 20, 5, .8]].concat(extra || []).forEach(([x, y, z, w, h, i, c]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c || 0xffffff).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); });
  return new THREE.PMREMGenerator(renderer).fromScene(s, .015).texture;
}
function contactShadow(THREE, r, op = .55) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, `rgba(0,0,0,${op})`); g.addColorStop(.5, `rgba(0,0,0,${op * .4})`); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.renderOrder = 1; return m;
}
function studioFloor(THREE, color, y, rough = .3) { const m = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMapIntensity: .7 })); m.position.y = y; m.receiveShadow = true; return m; }
const msaaComposer = (THREE, EffectComposer, renderer) => new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
function canvasTex(THREE, w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const go = () => { draw(x, w, h); t.needsUpdate = true; }; go(); if (document.fonts) document.fonts.ready.then(go); t.userData = { ctx: x, canvas: c, redraw: go }; return t;
}
function rrShape(THREE, w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
const noiseCanvas = (THREE, size = 256, amt = 40) => canvasTex(THREE, size, size, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (Math.random() - .5) * amt * 2; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }, false);

const ptr = { x: 0, y: 0 }; addEventListener("pointermove", e => { ptr.x = e.clientX / innerWidth - .5; ptr.y = e.clientY / innerHeight - .5; });
function kf(keys, p) { let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1]; return lerp(a[1], b[1], ease(seg(p, a[0], b[0]))); }
const bounceOut = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };
// Builds renderer, scene with a custom softbox environment, MSAA post chain (bloom + output) and the render loop
function makeStage(THREE, P, o) {
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  const PR = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(PR); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = o.exposure || 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(o.bg); if (o.fog) scene.fog = new THREE.Fog(o.bg, o.fog[0], o.fog[1]);
  scene.environment = studioEnv(THREE, renderer, o.env);
  const camera = new THREE.PerspectiveCamera(o.fov || 32, 1, .1, 200);
  const composer = msaaComposer(THREE, P.EffectComposer, renderer); composer.addPass(new P.RenderPass(scene, camera));
  const bloom = new P.UnrealBloomPass(new THREE.Vector2(1, 1), ...(o.bloom || [.25, .5, .9])); composer.addPass(bloom); composer.addPass(new P.OutputPass());
  const fit = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); camera.aspect = w / h; camera.setViewOffset(w, h, w > 900 ? -w * (o.shift == null ? .14 : o.shift) : 0, 0, w, h); camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, clock = new THREE.Clock(), gov = governor(pr => { renderer.setPixelRatio(pr); fit(); }, PR); let last = 0;
  const start = frame => renderer.setAnimationLoop(() => { const t = calm ? 8 : clock.getElapsedTime(), dt = Math.min(.05, t - last) || .016; last = t; prog += (target - prog) * .05;
    if (bar) bar.style.transform = `scaleX(${prog})`; frame(t, dt, prog); gov(); composer.render(); ready(); });
  return { renderer, scene, camera, composer, bloom, fit, start, calm };
}
// Floating part labels: projects each 3D object to the screen. `a` is the label opacity (0 to 1).
const tagEls = [...document.querySelectorAll(".tag")]; let _tv = null;
function placeTags(THREE, camera, objs, a, dx = 16, dy = -12) { _tv = _tv || new THREE.Vector3();
  objs.forEach((ob, i) => { const el = tagEls[i]; if (!el) return; ob.getWorldPosition(_tv); _tv.project(camera); el.style.transform = `translate(${(_tv.x * .5 + .5) * innerWidth + dx}px,${(-_tv.y * .5 + .5) * innerHeight + dy}px)`; el.style.opacity = _tv.z < 1 ? Math.max(0, a) : 0; }); }
const camRig = (KEYS, p, camera, look, L) => { rig(KEYS, p, camera.position, look); camera.position.x += ptr.x * (L || 1.2); camera.position.y -= ptr.y * .6; camera.lookAt(look); };

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const st = makeStage(THREE, { EffectComposer, RenderPass, UnrealBloomPass, OutputPass }, { bg: 0x0a3a4f, fog: [24, 60], fov: 30, exposure: 1.0, bloom: [.2, .5, .92], env: [[0, 4, -15, 18, 4, 4, 0x7df0d4]] });
  const { scene, camera } = st, V = a => a.map(([x, y]) => new THREE.Vector2(x, y));
  const key = new THREE.SpotLight(0xffffff, 1100, 60, .6, .8, 1.2); key.position.set(6, 13, 11); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; scene.add(key, key.target); scene.add(studioFloor(THREE, 0x0b4a63, 0, .2));
  // Label artwork, drawn per flavour. The wrap is 2048 x 820 px: front is the centre, the barcode and nutrition panel sit on the back edge.
  const FL = [{ a: "#0e7a96", b: "#0a3a58", c: "#9ef0d8", name: "LIME + SEA SALT", fruit: "#8fd13a" }, { a: "#ee6a8a", b: "#8a1f4a", c: "#ffd6df", name: "GRAPEFRUIT", fruit: "#ff8a9a" }, { a: "#f2c230", b: "#a86a10", c: "#fff2b8", name: "YUZU", fruit: "#ffe45a" }];
  const label = f => canvasTex(THREE, 2048, 820, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, f.a); g.addColorStop(1, f.b); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 4; k++) { x.fillStyle = `rgba(255,255,255,${.05 + k * .03})`; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 16) x.lineTo(i, h * (.62 + k * .08) + Math.sin(i * .008 + k * 1.7) * 36); x.lineTo(w, h); x.fill(); }
    x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 4; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(Math.random() * w, Math.random() * h * .8, 6 + Math.random() * 22, 0, 6.2832); x.stroke(); }
    x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "800 250px Rubik,sans-serif"; x.fillText("Tideline", w / 2, 360); x.fillStyle = f.c; x.font = "700 70px Rubik,sans-serif"; x.fillText(f.name, w / 2, 470);
    x.fillStyle = "#fff"; x.font = "500 44px Rubik,sans-serif"; x.fillText("SPARKLING WATER  ·  330 ml", w / 2, 548); x.beginPath(); x.arc(w / 2, 660, 62, 0, 6.2832); x.fillStyle = f.fruit; x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; x.beginPath(); x.moveTo(w / 2, 660); x.lineTo(w / 2 + Math.cos(a) * 58, 660 + Math.sin(a) * 58); x.stroke(); }
    x.fillStyle = "#fff"; x.fillRect(80, 230, 230, 300); x.fillStyle = "#000"; for (let i = 0; i < 38; i++) x.fillRect(96 + i * 5.6, 250, 1 + (i % 3), 190); x.font = "500 26px Rubik,sans-serif"; x.fillText("5 012345 678900", 195, 490);
    x.fillStyle = "rgba(255,255,255,.92)"; x.fillRect(1580, 200, 340, 380); x.fillStyle = "#123"; x.textAlign = "left"; x.font = "800 34px Rubik,sans-serif"; x.fillText("Per can", 1604, 252); x.font = "500 30px Rubik,sans-serif"; ["Energy 0 kcal", "Sugars 0 g", "Salt 0.05 g", "Fat 0 g"].forEach((s, i) => x.fillText(s, 1604, 310 + i * 52)); x.font = "700 30px Rubik,sans-serif"; x.fillText("RECYCLE ME", 1604, 540); });
  const bare = new THREE.MeshPhysicalMaterial({ color: 0xcfd3d8, metalness: 1, roughness: .24, envMapIntensity: 1.4, anisotropy: .5 });
  const lidBump = canvasTex(THREE, 8, 256, (x, w, h) => { x.fillStyle = "#808080"; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; [20, 21, 92, 93, 94, 150, 151].forEach(y => x.fillRect(0, y, w, 1)); x.fillStyle = "#333"; [60, 61, 200, 201].forEach(y => x.fillRect(0, y, w, 1)); }, false);
  const lidMat = bare.clone(); lidMat.bumpMap = lidBump; lidMat.bumpScale = 2;
  // A can built from its real profile: a domed base with a standing ring, a printed straight wall, a necked-in top, a double-seam rim and a recessed lid with a stay-on tab
  function makeCan(tex) {
    const g = new THREE.Group(), lathe = (pts, seg, m) => new THREE.Mesh(new THREE.LatheGeometry(V(pts), seg), m);
    const bottom = lathe([[0, .32], [.3, .3], [.55, .19], [.64, .06], [.68, 0], [.74, 0], [.8, .05], [.88, .18], [.98, .4], [1, .58]], 96, bare);
    const body = lathe([[1, .55], [1, 1.8], [1, 3.05]], 128, new THREE.MeshPhysicalMaterial({ map: tex, metalness: .85, roughness: .3, clearcoat: .85, clearcoatRoughness: .1, envMapIntensity: 1.3 })); body.rotation.y = Math.PI;
    const neck = lathe([[1, 3.05], [.99, 3.12], [.95, 3.26], [.88, 3.4], [.8, 3.52], [.73, 3.62], [.7, 3.67], [.7, 3.72], [.72, 3.75], [.76, 3.79], [.775, 3.83], [.76, 3.86], [.72, 3.85]], 96, bare);
    const lid = lathe([[.72, 3.85], [.69, 3.8], [.65, 3.7], [.62, 3.64], [.58, 3.64], [.55, 3.66], [0, 3.66]], 96, lidMat);
    const ts = rrShape(THREE, 1.05, .46, .22); ts.holes.push((() => { const h = new THREE.Path(); h.absarc(.27, 0, .13, 0, Math.PI * 2, true); return h; })());
    const tabG = new THREE.Mesh(new THREE.ExtrudeGeometry(ts, { depth: .03, bevelEnabled: true, bevelSize: .015, bevelThickness: .01, bevelSegments: 2, curveSegments: 20 }).translate(.38, 0, 0).rotateX(-Math.PI / 2), bare);
    const tab = new THREE.Group(); tab.position.set(0, 3.69, 0); tab.add(tabG, new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .06, 24), bare));
    const panel = new THREE.Group(); panel.position.set(-.1, 3.667, 0); const pm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape().absellipse(-.3, 0, .3, .21, 0, Math.PI * 2), 32).rotateX(-Math.PI / 2), bare); panel.add(pm);
    const hole = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape().absellipse(-.4, 0, .3, .21, 0, Math.PI * 2), 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.position.y = 3.663;
    g.add(bottom, body, neck, lid, tab, panel, hole); g.traverse(m => { if (m.isMesh) m.castShadow = true; }); return { g, tab, panel };
  }
  const pivot = new THREE.Group(); pivot.position.y = 1.9; scene.add(pivot); const C0 = makeCan(label(FL[0])); C0.g.position.y = -1.9; pivot.add(C0.g);
  const extras = [FL[1], FL[2]].map((f, i) => { const c = makeCan(label(f)); c.g.position.set(i ? 3.1 : -3.1, 0, 0); c.g.visible = false; scene.add(c.g); return c; });
  // 420 condensation droplets stuck to the wall. A fifth of them run down while you scroll.
  const DN = 420, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transparent: true, opacity: .55, envMapIntensity: 1.6 }), DN), dd = [], o = new THREE.Object3D();
  for (let i = 0; i < DN; i++) dd.push({ a: Math.random() * 6.283, y: .8 + Math.random() * 2.1, s: .018 + Math.random() * .035, run: i % 5 === 0 ? .8 + (i % 7) * .22 : 0 }); drops.frustumCulled = false; C0.g.add(drops);
  // Mist from the opened can: ballistic points computed in the vertex shader from a "spray time" uniform (reversible by scrolling back)
  const MN = 6000, md = new Float32Array(MN * 3), ms = new Float32Array(MN), mt = new Float32Array(MN), mz = new Float32Array(MN), v3 = new THREE.Vector3();
  for (let i = 0; i < MN; i++) { v3.set((Math.random() - .5) * .6, 1, (Math.random() - .5) * .6).normalize(); md.set([v3.x, v3.y, v3.z], i * 3); ms[i] = 1 + Math.random() * 2.5; mt[i] = Math.random() * 3; mz[i] = 1.5 + Math.random() * 2.5; }
  const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MN * 3), 3)); mg.setAttribute("aDir", new THREE.BufferAttribute(md, 3)); mg.setAttribute("aSp", new THREE.BufferAttribute(ms, 1)); mg.setAttribute("aSt", new THREE.BufferAttribute(mt, 1)); mg.setAttribute("aSz", new THREE.BufferAttribute(mz, 1));
  const MU = { uS: { value: 0 }, uO: { value: new THREE.Vector3() }, uPx: { value: 40 * st.renderer.getPixelRatio() } };
  const mist = new THREE.Points(mg, new THREE.ShaderMaterial({ uniforms: MU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aDir;attribute float aSp,aSt,aSz;uniform float uS,uPx;uniform vec3 uO;varying float vA;void main(){float tau=max(0.,uS-aSt),life=2.2;vec3 p=uO+aDir*aSp*tau+vec3(0.,-1.4*tau*tau,0.);vA=(tau>0.&&tau<life)?(1.-tau/life):0.;vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=aSz*uPx*(.4+vA)/-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vA<=0.)discard;gl_FragColor=vec4(vec3(.85,.97,1.),(1.-d*2.)*vA*.25);}` })); mist.frustumCulled = false; scene.add(mist);
  const cs = contactShadow(THREE, 1.9, .65); cs.position.y = .01; scene.add(cs); const cs2 = contactShadow(THREE, 1.9, .65), cs3 = contactShadow(THREE, 1.9, .65); cs2.position.set(-3.1, .01, 0); cs3.position.set(3.1, .01, 0); cs2.visible = cs3.visible = false; scene.add(cs2, cs3);
  const KEYS = [[0, [0, 2.4, 10.5], [0, 1.9, 0]], [.1, [0, 2.4, 9.5], [0, 1.9, 0]], [.26, [3, 2.8, 8], [0, 1.9, 0]], [.38, [0, 6.4, 4.5], [0, 3.6, 0]], [.46, [0, 5.6, 5.6], [0, 3.2, 0]], [.58, [0, -1.2, 9], [0, 1.6, 0]], [.7, [2.5, 2, 9], [0, 1.8, 0]], [.84, [0, 2.2, 11], [0, 1.9, 0]], [1, [0, 2.2, 13], [0, 1.9, 0]]];
  const look = new THREE.Vector3(), open = new THREE.Vector3(-.4, 3.7, 0);
  st.start((t, dt, p) => {
    const drop = 1 - bounceOut(seg(p, 0, .1)), lean = ease(seg(p, .5, .6)) * (1 - ease(seg(p, .64, .72)));
    pivot.position.set(0, 1.9 + drop * 7, 0); pivot.rotation.set(-1.3 * lean, ease(seg(p, .08, .26)) * Math.PI * 2 + Math.sin(t * .5) * .06, 0); cs.scale.setScalar(1 - Math.min(.7, drop * .08) - lean * .3);
    C0.tab.rotation.z = 1.25 * ease(seg(p, .34, .42)); C0.panel.rotation.z = 1 * ease(seg(p, .4, .46));
    pivot.updateMatrixWorld(true); MU.uO.value.copy(open); C0.g.localToWorld(MU.uO.value); MU.uS.value = Math.max(0, p - .42) * 12;
    const sl = ease(seg(p, .66, .82));
    for (let i = 0; i < DN; i++) { const d = dd[i], y = d.y - sl * d.run, ok = y > .75; o.position.set(Math.sin(d.a) * 1.004, y, Math.cos(d.a) * 1.004); o.lookAt(Math.sin(d.a) * 3, y, Math.cos(d.a) * 3); o.scale.set(d.s, d.s * (1 + d.run * sl * .8), d.s * .5); if (!ok) o.scale.setScalar(.0001); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); } drops.instanceMatrix.needsUpdate = true;
    const ls = seg(p, .84, 1); extras.forEach((c, i) => { const k = seg(p, .86 + i * .04, .96 + i * .04); c.g.visible = k > 0; c.g.position.y = (1 - bounceOut(k)) * 6; c.g.rotation.y = (1 - k) * 3; (i ? cs3 : cs2).visible = k > .6; });
    C0.g.parent.position.x = lerp(0, 0, ls);
    camRig(KEYS, p, camera, look, 1);
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
