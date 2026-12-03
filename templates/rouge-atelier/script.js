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
  const st = makeStage(THREE, { EffectComposer, RenderPass, UnrealBloomPass, OutputPass }, { bg: 0xf3dcd6, fog: [28, 70], fov: 30, exposure: 1.0, bloom: [.12, .5, .97], env: [[0, 6, 12, 14, 6, 3, 0xffd9d0]] });
  const { scene, camera } = st, V = a => a.map(([x, y]) => new THREE.Vector2(x, y)), at = (m, x, y, z) => (m.position.set(x, y, z), m);
  const key = new THREE.SpotLight(0xfff0e6, 1100, 60, .6, .8, 1.2); key.position.set(6, 13, 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; scene.add(key, key.target);
  const floor = studioFloor(THREE, 0xf1dcd8, 0, .16); const marble = canvasTex(THREE, 512, 512, (x, w, h) => { x.fillStyle = "#f4e6e1"; x.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(150,110,115,${.06 + Math.random() * .12})`; x.lineWidth = .6 + Math.random() * 2; x.beginPath(); x.moveTo(Math.random() * w, 0); x.bezierCurveTo(Math.random() * w, h * .3, Math.random() * w, h * .6, Math.random() * w, h); x.stroke(); } }); marble.wrapS = marble.wrapT = THREE.RepeatWrapping; marble.repeat.set(7, 7); floor.material.map = marble; scene.add(floor);
  const goldM = new THREE.MeshPhysicalMaterial({ color: 0xd6b25a, metalness: 1, roughness: .2, anisotropy: .6, envMapIntensity: 1.4, clearcoat: .3 }), lacq = new THREE.MeshPhysicalMaterial({ color: 0x0c0b0d, roughness: .1, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.3 });
  const flute = canvasTex(THREE, 128, 16, (x, w, h) => { x.fillStyle = "#808080"; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; for (let i = 0; i < w; i += 4) x.fillRect(i, 0, 2, h); }, false); flute.wrapS = flute.wrapT = THREE.RepeatWrapping; flute.repeat.set(2, 1);
  const capText = canvasTex(THREE, 1024, 256, (x, w, h) => { x.fillStyle = "#2a1a10"; x.font = "400 120px Italiana,serif"; x.textAlign = "center"; x.fillText("ROUGE ATELIER", w / 2, 160); });
  // A lipstick built the way the real one works: lacquer base, fluted sleeve that turns, carrier cup, bullet with a slanted tip, and a lift-off cap
  function makeLip(shade, ext, withCap) {
    const g = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .9, 64), lacq); base.position.y = .45; g.add(base);
    const sm = goldM.clone(); sm.side = THREE.DoubleSide; sm.bumpMap = flute; sm.bumpScale = 1.5; const sleeve = new THREE.Mesh(new THREE.LatheGeometry(V([[.4, 0], [.445, 0], [.445, 1.2], [.47, 1.2], [.47, 1.3], [.4, 1.3], [.4, 0]]), 96), sm); sleeve.position.y = .9; g.add(sleeve);
    const bull = new THREE.Group(), cup = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .7, 48), new THREE.MeshStandardMaterial({ color: 0x151517, roughness: .5 })); cup.position.y = .35; bull.add(cup);
    const pts = [[0, 0], [.34, 0], [.34, .9]]; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push([.34 * Math.cos(a), .9 + .38 * Math.sin(a)]); }
    const bg = new THREE.LatheGeometry(V(pts), 64), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); if (y > .7) { const k = Math.min(1, (y - .7) / .58); bp.setY(i, y + bp.getX(i) * .55 * k * k * (3 - 2 * k)); } } bg.computeVertexNormals();
    const bullet = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ color: shade, roughness: .3, clearcoat: .9, clearcoatRoughness: .15, sheen: .4, sheenColor: new THREE.Color(0xff9aa8), envMapIntensity: 1.1 })); bullet.position.y = .7; bull.add(bullet);
    bull.position.y = -.25 + 1.3 * ext; g.add(bull); let cap = null;
    if (withCap) { cap = new THREE.Group(); cap.add(new THREE.Mesh(new THREE.LatheGeometry(V([[.46, 0], [.5, 0], [.5, 2.4], [.47, 2.44], [0, 2.45]]), 96), (() => { const m = goldM.clone(); m.side = THREE.DoubleSide; return m; })()), at(new THREE.Mesh(new THREE.CylinderGeometry(.505, .505, .36, 64), lacq), 0, .18, 0),
      at(new THREE.Mesh(new THREE.CylinderGeometry(.503, .503, .8, 64, 1, true), new THREE.MeshStandardMaterial({ map: capText, transparent: true, roughness: .4, metalness: .6 })), 0, 1.4, 0)); }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; }); return { g, sleeve, bull, cap };
  }
  const hero = makeLip(0xb0123a, 0, true); hero.g.position.set(-.3, 0, 0); scene.add(hero.g); scene.add(hero.cap);
  const shades = [0xe58a9a, 0xd2455a, 0xb0123a, 0x7b1230, 0x4a0d20].map((c, i) => { const l = makeLip(c, 1, false); l.g.position.set(-3.6 + i * 1.8, 0, 0); l.g.scale.setScalar(.01); l.g.visible = false; scene.add(l.g); return l; });
  // Swatch card: strokes are painted into its canvas texture while the lipstick sweeps across it
  const paper = () => canvasTex(THREE, 1024, 540, (x, w, h) => { x.fillStyle = "#f7ebe6"; x.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(140,100,90,${Math.random() * .06})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 1); } });
  const cardTex = paper(), card = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cardTex, roughness: .8 })); card.position.set(2.3, .012, .4); card.receiveShadow = true; scene.add(card);
  const cs = contactShadow(THREE, 1.2, .45); cs.position.set(-.3, .01, 0); scene.add(cs);
  const GP = 800, gpp = new Float32Array(GP * 3).fill(-100), gpv = new Float32Array(GP * 3), gpl = new Float32Array(GP); let gc = 0;
  const glit = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(gpp, 3)), new THREE.PointsMaterial({ color: 0xd6a850, size: .07, transparent: true, opacity: .95, depthWrite: false })); glit.frustumCulled = false; scene.add(glit);
  const PN = 70, petals = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 10, 8).scale(1, .12, 1.5), new THREE.MeshStandardMaterial({ roughness: .5, side: THREE.DoubleSide }), PN), pd = [], o = new THREE.Object3D(), pc = new THREE.Color(); petals.frustumCulled = false;
  for (let i = 0; i < PN; i++) { pd.push({ x: (Math.random() - .5) * 14, y: Math.random() * 10, z: -4 + Math.random() * 7, v: .35 + Math.random() * .45, s: Math.random() * 6 }); petals.setColorAt(i, pc.setHSL(.97 + Math.random() * .03, .6, .35 + Math.random() * .2)); } scene.add(petals);
  const KEYS = [[0, [0, 3.2, 12], [0, 2.1, 0]], [.12, [3, 4, 9], [0, 2.3, 0]], [.26, [-3, 2.5, 8], [0, 2.3, 0]], [.36, [.8, 3.8, 4.3], [-.3, 2.9, 0]], [.46, [0, 4, 10], [1.2, 1.5, 0]], [.62, [2, 5.5, 7.5], [2.2, .3, .3]], [.78, [0, 3, 11], [1, 1, 0]], [.9, [0, 2.6, 12], [0, 1.6, 0]], [1, [0, 2.8, 13], [0, 1.5, 0]]];
  const look = new THREE.Vector3(), seat = new THREE.Vector3(), up = new THREE.Vector3(), rest = new THREE.Vector3(-3.4, .52, 1.6), tip = new THREE.Vector3(), target = new THREE.Vector3(), base = hero.g.position.clone();
  let prev = null, dirty = false; const ctx = cardTex.userData.ctx;
  st.start((t, dt, p) => {
    const ts = ease(seg(p, .24, .4)); hero.bull.position.y = -.25 + 1.3 * ts; hero.sleeve.rotation.y = ts * Math.PI * 6;
    const cp = ease(seg(p, .1, .2)), cq = ease(seg(p, .18, .28)); seat.copy(base).add(new THREE.Vector3(0, .8, 0)); up.copy(seat).add(new THREE.Vector3(0, 3.2, 0));
    hero.cap.position.lerpVectors(seat, up, cp).lerp(rest, cq); hero.cap.rotation.set(0, cq * 1.2, cq * Math.PI / 2);
    // Swipe: tilt the lipstick and slide it so the tip touches the card; paint two strokes
    const tw = ease(seg(p, .44, .5)) * (1 - ease(seg(p, .74, .8))), s1 = seg(p, .5, .58), s2 = seg(p, .62, .7), m = ease(seg(p, .58, .62));
    const sw = (p > .5 && p < .58) || (p > .62 && p < .7), xs = p < .58 ? lerp(-1.1, 1.1, ease(s1)) : p < .62 ? lerp(1.1, -1.1, m) : lerp(-1.1, 1.1, ease(s2)), zs = p < .58 ? -.25 : p < .62 ? lerp(-.25, .3, m) : .3, lift = p >= .58 && p < .62 ? Math.sin(m * Math.PI) * .8 : 0;
    hero.g.rotation.z = -.7 * tw; hero.g.position.copy(base); hero.g.updateMatrixWorld(true);
    tip.set(0, hero.bull.position.y + 1.88, 0); hero.g.localToWorld(tip); target.set(card.position.x + xs, .07 + lift, card.position.z + zs);
    const w = ease(seg(p, .46, .52)) * (1 - ease(seg(p, .72, .78))); hero.g.position.add(target.sub(tip).multiplyScalar(w));
    if (p < .48 && dirty) { cardTex.userData.redraw(); dirty = false; prev = null; }
    if (sw && tw > .9) { const cx = (xs / 3.6 + .5) * 1024, cy = (zs / 1.9 + .5) * 540; if (prev) { ctx.lineCap = "round"; ctx.strokeStyle = "#b0123a"; ctx.lineWidth = 56; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.strokeStyle = "rgba(255,150,170,.35)"; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(prev[0], prev[1] - 14); ctx.lineTo(cx, cy - 14); ctx.stroke(); ctx.strokeStyle = "rgba(90,0,20,.35)"; ctx.beginPath(); ctx.moveTo(prev[0], prev[1] + 16); ctx.lineTo(cx, cy + 16); ctx.stroke(); cardTex.needsUpdate = true; dirty = true;
        for (let q = 0; q < 4; q++) { const i = gc++ % GP; gpp.set([target.x + (Math.random() - .5) * .3, .1, target.z + (Math.random() - .5) * .3], i * 3); gpv.set([(Math.random() - .5) * 1.5, 1 + Math.random() * 2, (Math.random() - .5) * 1.5], i * 3); gpl[i] = .5 + Math.random() * .6; } } prev = [cx, cy]; } else prev = null;
    for (let i = 0; i < GP; i++) if (gpl[i] > 0) { gpl[i] -= dt; gpv[i * 3 + 1] -= 4 * dt; for (let k = 0; k < 3; k++) gpp[i * 3 + k] += gpv[i * 3 + k] * dt; if (gpl[i] <= 0) gpp[i * 3 + 1] = -100; } glit.geometry.attributes.position.needsUpdate = true;
    const gone = ease(seg(p, .8, .86)); hero.g.scale.setScalar(Math.max(.001, 1 - gone)); card.visible = gone < .99; hero.cap.visible = gone < .99; cs.visible = gone < .99; hero.g.visible = gone < .99;
    shades.forEach((l, i) => { const k = seg(p, .84 + i * .025, .94 + i * .025); l.g.visible = k > 0; l.g.scale.setScalar(Math.max(.01, .8 * ease(Math.min(1, k * 1.5)))); l.g.position.y = (1 - bounceOut(k)) * 5; l.sleeve.rotation.y = i; });
    for (let i = 0; i < PN; i++) { const d = pd[i]; d.y -= d.v * dt; if (d.y < 0) d.y = 10; o.position.set(d.x + Math.sin(t * .6 + d.s) * .5, d.y, d.z); o.rotation.set(t * .8 + d.s, t * .5 + d.s, d.s); o.updateMatrix(); petals.setMatrixAt(i, o.matrix); } petals.instanceMatrix.needsUpdate = true;
    camRig(KEYS, p, camera, look, 1);
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
