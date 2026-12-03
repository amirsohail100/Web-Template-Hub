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

Promise.all([import("three"), import("three/addons/geometries/RoundedBoxGeometry.js"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { RoundedBoxGeometry }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const st = makeStage(THREE, { EffectComposer, RenderPass, UnrealBloomPass, OutputPass }, { bg: 0x0c1f22, fog: [24, 60], fov: 30, exposure: 1.05, bloom: [.22, .5, .9], env: [[0, 5, -15, 18, 4, 5, 0x6ee7c8]] });
  const { scene, camera } = st;
  const key = new THREE.SpotLight(0xffffff, 1000, 60, .6, .8, 1.2); key.position.set(6, 12, 11); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; scene.add(key, key.target); scene.add(studioFloor(THREE, 0x15332f, -1.15, .22));
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f2, roughness: .2, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.1, side: THREE.DoubleSide });
  const sil = new THREE.MeshPhysicalMaterial({ color: 0xd9dcdf, roughness: .65, sheen: 1, sheenColor: new THREE.Color(0xffffff), sheenRoughness: .5 });
  const goldM = new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 1, roughness: .25 }), darkM = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: .5 });
  const drvTex = canvasTex(THREE, 256, 256, (x, w, h) => { x.fillStyle = "#18191c"; x.fillRect(0, 0, w, h); for (let r = 120; r > 8; r -= 12) { x.strokeStyle = r % 24 ? "#2a2c31" : "#ff7a59"; x.lineWidth = 4; x.beginPath(); x.arc(128, 128, r, 0, 6.283); x.stroke(); } });
  // One earbud, built as separate parts (shell halves, nozzle, silicone tip, driver, battery, circuit board, stem) so it can be pulled apart
  function makeBud() {
    const g = new THREE.Group(), parts = [], N = {}; const P = (n, m, a, d) => { m.position.set(...a); g.add(m); parts.push({ m, a: new THREE.Vector3(...a), d: new THREE.Vector3(...d) }); N[n] = m; return m; };
    const half = ph => new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32, ph, Math.PI).scale(.52, .44, .47), white);
    P("shell", half(-Math.PI / 2), [0, 0, 0], [-1.3, 0, 0]); P("front", half(Math.PI / 2), [0, 0, 0], [1.2, 0, 0]);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(.19, 32).rotateY(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xe4e4e6, roughness: .05, clearcoat: 1 })); P("pad", pad, [-.527, .02, 0], [-1.3, 0, 0]);
    P("nozzle", new THREE.Mesh(new THREE.CylinderGeometry(.14, .19, .32, 32).rotateZ(-Math.PI / 2), white), [.62, 0, 0], [1.9, 0, 0]);
    const tip = new THREE.Group(); tip.add(new THREE.Mesh(new THREE.SphereGeometry(.27, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(1, 1.05, 1.05), sil), new THREE.Mesh(new THREE.CircleGeometry(.1, 24).rotateY(Math.PI / 2), darkM)); tip.children[1].position.x = .275; P("tip", tip, [.77, 0, 0], [2.6, 0, 0]);
    const stem = new THREE.Group(); stem.add(new THREE.Mesh(new THREE.CapsuleGeometry(.12, .86, 6, 20), white)); [-.045, .045].forEach(z => { const c = new THREE.Mesh(new THREE.BoxGeometry(.1, .03, .035), goldM); c.position.set(0, -.5, z + .09); stem.add(c); }); stem.rotation.z = .05; P("stem", stem, [-.12, -.7, -.1], [0, -.6, 0]);
    const drv = new THREE.Group(); drv.add(new THREE.Mesh(new THREE.CircleGeometry(.3, 48).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: drvTex, roughness: .5, metalness: .3 })), new THREE.Mesh(new THREE.TorusGeometry(.3, .035, 10, 48).rotateY(Math.PI / 2), darkM)); P("drv", drv, [.22, 0, 0], [.65, 0, 0]);
    P("bat", new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .12, 32).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 1, roughness: .3 })), [-.06, -.05, 0], [-.45, 0, 0]);
    const pcb = new THREE.Group(); pcb.add(new THREE.Mesh(new THREE.BoxGeometry(.03, .46, .36), new THREE.MeshStandardMaterial({ color: 0x0f4a3a, roughness: .5, metalness: .3 }))); [[.12, .1], [-.1, -.08], [.1, -.12]].forEach(([y, z]) => { const c = new THREE.Mesh(new THREE.BoxGeometry(.05, .12, .12), new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: .7, roughness: .35 })); c.position.set(.035, y, z); pcb.add(c); }); P("pcb", pcb, [-.3, .02, 0], [-.85, 0, 0]);
    return { g, parts, N };
  }
  const L = makeBud(), R = makeBud(); const mirror = new THREE.Group(); mirror.scale.x = -1; mirror.add(R.g);
  const wrapL = new THREE.Group(), wrapR = new THREE.Group(); wrapL.rotation.order = wrapR.rotation.order = "YXZ"; wrapL.add(L.g); wrapR.add(mirror); scene.add(wrapL, wrapR);
  [L.g, R.g].forEach(g => g.traverse(m => { if (m.isMesh) m.castShadow = true; }));
  // The charging case: soft-touch rounded boxes, a hinged lid, a dark tray with two cradles, an LED and a USB-C port
  const caseG = new THREE.Group(); scene.add(caseG);
  const soft = new THREE.MeshPhysicalMaterial({ color: 0xf2f0ea, roughness: .55, sheen: .6, sheenColor: new THREE.Color(0xffffff), clearcoat: .15 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(3.6, 1.35, 1.7, 10, .5), soft); base.position.y = -.4; base.castShadow = base.receiveShadow = true; caseG.add(base);
  const tray = new THREE.Mesh(new RoundedBoxGeometry(3.26, .14, 1.34, 3, .06), new THREE.MeshStandardMaterial({ color: 0x1b2224, roughness: .4 })); tray.position.y = .3; caseG.add(tray);
  const dishTex = canvasTex(THREE, 128, 128, (x, w, h) => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "#050607"); gr.addColorStop(.8, "#13181a"); gr.addColorStop(1, "#2a3234"); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  [-.85, .85].forEach(dx => { const d = new THREE.Mesh(new THREE.CircleGeometry(.62, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dishTex })); d.position.set(dx, .375, 0); caseG.add(d); const r = new THREE.Mesh(new THREE.TorusGeometry(.62, .02, 8, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3b4648, roughness: .3, metalness: .6 })); r.position.set(dx, .375, 0); caseG.add(r); });
  const hinge = new THREE.Group(); hinge.position.set(0, .3, -.85); caseG.add(hinge);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(3.6, .95, 1.7, 10, .45), soft); lid.position.set(0, .475, .85); lid.castShadow = true; hinge.add(lid);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(.28, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xdfe3e1, roughness: .3, clearcoat: .6 })); logo.position.set(0, .476, 0); lid.add(logo);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.3, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xaab0b8, metalness: 1, roughness: .3 })); pin.position.set(0, .3, -.85); caseG.add(pin);
  const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .5, .5) }), led = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .5, 4, 12).rotateZ(Math.PI / 2), ledM); led.position.set(0, -.15, .86); caseG.add(led);
  const usb = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(THREE, .46, .12, .05)), darkM); usb.position.set(0, -.55, .853); caseG.add(usb);
  // Noise-cancelling demo: three live waveforms. Noise (red) plus anti-noise (blue) adds up to a flat line (green).
  const NP = 200, mkLine = c => { const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(NP * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0 })); l.frustumCulled = false; scene.add(l); return l; };
  const lN = mkLine(new THREE.Color(3, .4, .3)), lA = mkLine(new THREE.Color(.3, .8, 3)), lS = mkLine(new THREE.Color(.3, 3, .6));
  const KEYS = [[0, [0, 2.4, 10], [0, 0, 0]], [.12, [2, 3.2, 8], [0, .2, 0]], [.24, [0, 4.5, 8], [0, .6, 0]], [.4, [0, 1.5, 12], [0, .8, 0]], [.52, [0, .8, 10], [0, .6, 1]], [.7, [0, .2, 13], [0, 0, 0]], [.88, [0, 1.5, 11], [0, .5, 0]], [1, [0, 2.4, 10], [0, 0, 0]]];
  const yawK = [[0, .5], [.1, .5], [.22, -.2], [.9, -.2], [1, .5]], look = new THREE.Vector3(), restL = new THREE.Vector3(), restR = new THREE.Vector3(), tmp = new THREE.Vector3(), tagObjs = [L.N.tip, L.N.drv, L.N.bat, L.N.pcb, L.N.shell];
  st.start((t, dt, p) => {
    const open = ease(seg(p, .1, .22)) * (1 - ease(seg(p, .9, .97))), out = ease(seg(p, .24, .4)) * (1 - ease(seg(p, .84, .92))), hero = ease(seg(p, .42, .5)) * (1 - ease(seg(p, .64, .72))), X = ease(seg(p, .46, .56)) * (1 - ease(seg(p, .6, .68)));
    hinge.rotation.x = -1.9 * open; const yw = kf(yawK, p) + Math.sin(t * .3) * .08; caseG.rotation.y = yw; caseG.position.y = lerp(0, -2.4, hero); caseG.scale.setScalar(lerp(1, .8, hero)); caseG.updateMatrixWorld(true);
    ledM.color.setRGB(...(open > .05 ? [.2 + .1 * Math.sin(t * 4), 2.2, .6] : [.7, .7, .7]));
    restL.set(-.85, .78, -.05); restR.set(.85, .78, -.05); caseG.localToWorld(restL); caseG.localToWorld(restR);
    const fL = new THREE.Vector3(-3.1, 1.6 + Math.sin(t) * .1, .8), fR = new THREE.Vector3(3.1, 1.4 + Math.cos(t) * .1, .8);
    tmp.lerpVectors(restL, fL, out).lerp(new THREE.Vector3(0, .9, 2.2), hero); wrapL.position.copy(tmp); wrapL.scale.setScalar(lerp(1, 2.3, hero));
    tmp.lerpVectors(restR, fR, out).lerp(new THREE.Vector3(5.6, 1.2, 0), hero); wrapR.position.copy(tmp); wrapR.scale.setScalar(lerp(1, .9, hero));
    wrapL.rotation.set(lerp(-Math.PI / 2, Math.sin(t * .6) * .15, out), lerp(yw, .5 + Math.sin(t * .5) * .3, out), 0); wrapR.rotation.set(lerp(-Math.PI / 2, Math.cos(t * .6) * .15, out), lerp(yw, -.5, out), 0);
    L.parts.forEach(d => d.m.position.copy(d.a).addScaledVector(d.d, X)); R.parts.forEach(d => d.m.position.copy(d.a));
    const vis = ease(seg(p, .66, .74)) * (1 - ease(seg(p, .86, .92))), anc = ease(seg(p, .72, .8)), pa = lN.geometry.attributes.position.array, pb = lA.geometry.attributes.position.array, pc = lS.geometry.attributes.position.array;
    for (let i = 0; i < NP; i++) { const x = (i / (NP - 1) - .5) * 10, n = Math.sin(x * 3 + t * 4) * .5 + Math.sin(x * 7 - t * 3) * .25 + Math.sin(x * 1.3 + t) * .2, an = -n * anc;
      pa.set([x, -3.4 + n * .8, -1], i * 3); pb.set([x, -3.4 + an * .8, -1.05], i * 3); pc.set([x, -3.4 + (n + an) * .8, -1.1], i * 3); }
    [lN, lA, lS].forEach(l => { l.geometry.attributes.position.needsUpdate = true; l.material.opacity = vis; l.visible = vis > .01; });
    camRig(KEYS, p, camera, look, 1);
    placeTags(THREE, camera, tagObjs, X > .3 ? (X - .3) / .7 : 0, 20, -12);
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
