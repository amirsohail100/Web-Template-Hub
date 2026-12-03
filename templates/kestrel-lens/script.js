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

const fnumEl = document.getElementById("fnum");
Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const st = makeStage(THREE, { EffectComposer, RenderPass, UnrealBloomPass, OutputPass }, { bg: 0x0b0c0e, fog: [26, 64], fov: 28, exposure: 1.0, bloom: [.3, .5, .85], env: [[0, 2, 16, 8, 5, 3, 0xffb020]], shift: .12 });
  const { scene, camera } = st, V = a => a.map(([x, y]) => new THREE.Vector2(x, y));
  const key = new THREE.SpotLight(0xffffff, 1100, 60, .6, .8, 1.2); key.position.set(8, 12, 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; scene.add(key, key.target);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, .3, 96), new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: .18, metalness: .6, envMapIntensity: 1.2 })); plinth.position.y = -2.9; plinth.receiveShadow = true; scene.add(plinth);
  // A clipping plane slices the barrel in half (x > c is removed) so the glass inside is visible. The glass itself is not clipped.
  const plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 4), cl = [plane];
  const black = new THREE.MeshPhysicalMaterial({ color: 0x121214, roughness: .5, metalness: .3, side: THREE.DoubleSide, clippingPlanes: cl, clipShadows: true });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .92, side: THREE.DoubleSide, clippingPlanes: cl });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xc9ced4, metalness: 1, roughness: .26, anisotropy: .5, side: THREE.DoubleSide, clippingPlanes: cl, envMapIntensity: 1.3 });
  const amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, .2), clippingPlanes: cl });
  const yaw = new THREE.Group(), rot = new THREE.Group(), lens = new THREE.Group(); rot.rotation.x = Math.PI / 2; lens.position.y = -2.35; rot.add(lens); yaw.add(rot); scene.add(yaw);
  const parts = []; const add = (o, y0, mid) => { o.position.y = y0; lens.add(o); parts.push({ o, y0, dy: (mid - 2.35) * 1.15 }); return o; };
  const shell = (len, rOut, rIn, m) => new THREE.Mesh(new THREE.LatheGeometry(V([[rIn, 0], [rOut, 0], [rOut, len], [rIn, len], [rIn, 0]]), 128), m);
  const ribs = (n, r, len, w, m) => { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, len, w), m, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.position.set(Math.cos(a) * r, len / 2 + .05, Math.sin(a) * r); o.rotation.set(0, -a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.frustumCulled = false; return im; };
  const band = (r, len, w, h, draw, y) => { const t = canvasTex(THREE, w, h, draw); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 160, 1, true), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, clippingPlanes: cl })); m.position.y = y; return m; };
  // Barrel parts, from the rear mount to the filter ring
  const mount = shell(.4, 1.38, 1.1, steel); for (let i = 0; i < 3; i++) { const a = i * 2.094, t = new THREE.Mesh(new THREE.BoxGeometry(.5, .12, .35), steel); t.position.set(Math.cos(a) * 1.4, .2, Math.sin(a) * 1.4); t.rotation.y = -a; mount.add(t); }
  const gold = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, .03, .12), new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 1, roughness: .25 }), 8), go = new THREE.Object3D(); for (let i = 0; i < 8; i++) { const a = -1 + i * .29; go.position.set(Math.cos(a) * 1.22, -.005, Math.sin(a) * 1.22); go.updateMatrix(); gold.setMatrixAt(i, go.matrix); } mount.add(gold); add(mount, 0, .2);
  const rear = add(shell(1.2, 1.46, 1.34, black), .4, 1.0);
  const apRing = add(shell(.5, 1.52, 1.36, black), 1.6, 1.85); apRing.add(ribs(60, 1.525, .22, .05, rubber).translateY(.2));
  apRing.add(band(1.528, .18, 2048, 96, (x, w, h) => { x.fillStyle = "#f2f2ee"; x.font = "700 70px 'Barlow Condensed',sans-serif"; x.textAlign = "center"; ["1.4", "2", "2.8", "4", "5.6", "8", "11", "16", "22"].forEach((s, i) => x.fillText(s, (i + .5) / 9 * w * .5 + w * .25, 76)); }, .14));
  const focus = add(shell(1.6, 1.57, 1.4, rubber), 2.1, 2.9); focus.add(ribs(72, 1.585, 1.3, .09, rubber).translateY(.05));
  focus.add(band(1.592, .32, 2048, 112, (x, w, h) => { x.fillStyle = "#f2f2ee"; x.font = "700 78px 'Barlow Condensed',sans-serif"; x.textAlign = "center"; ["∞", "10", "5", "3", "2", "1.5", "1", ".7 m"].forEach((s, i) => x.fillText(s, (i + .5) / 8 * w * .55 + w * .22, 84)); }, 1.44));
  const front = add(shell(.8, 1.5, 1.36, black), 3.7, 4.1);
  front.add(band(1.506, .5, 2048, 160, (x, w, h) => { x.fillStyle = "#f2f2ee"; x.font = "800 96px 'Barlow Condensed',sans-serif"; x.textAlign = "center"; x.fillText("KESTREL   50mm   1:1.4   ASPH   Ø67", w / 2, 110); }, .4));
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.5, .035, 12, 96).rotateX(Math.PI / 2), amber); ring1.position.y = .8; front.add(ring1);
  add(shell(.2, 1.44, 1.24, steel), 4.5, 4.6);
  // Seven glass elements, each a lathe of two curved faces (convex or concave), with an iridescent coating
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, ior: 1.52, iridescence: .7, iridescenceIOR: 1.7, thickness: .5, envMapIntensity: 2, attenuationColor: new THREE.Color(0xe6ffee), attenuationDistance: 8 });
  const elem = (R, s1, s2) => { const t = Math.max(.2, s1 + s2 + .14), pts = []; for (let i = 0; i <= 12; i++) { const h = i / 12 * R; pts.push([h, -t / 2 + s2 * (h / R) ** 2]); } for (let i = 12; i >= 0; i--) { const h = i / 12 * R; pts.push([h, t / 2 - s1 * (h / R) ** 2]); } return new THREE.Mesh(new THREE.LatheGeometry(V(pts), 96), glassMat); };
  const E = [[1.15, .55, .15, 4.15], [1.1, -.15, .35, 3.75], [1.05, .4, .1, 3.35], [1, .2, -.2, 3.0], [1, .3, .3, 2.15], [1.05, -.25, .25, 1.7], [1.1, .35, .05, 1.15]];
  const els = E.map(([R, a, b, y]) => add(elem(R, a, b), y, y));
  // Iris: nine overlapping blades, each swung about a pivot on the carrier ring. Rotating the pivots opens or closes the aperture.
  const iris = new THREE.Group(); iris.add(shell(.08, 1.34, 1.2, black)); const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, metalness: .9, roughness: .35, side: THREE.DoubleSide });
  const leaf = new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.absellipse(-.62, 0, .66, .34, 0, Math.PI * 2); return s; })(), 32).rotateX(-Math.PI / 2), pivots = [];
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.rotation.y = i / 9 * Math.PI * 2; const pv = new THREE.Group(); pv.position.set(1.2, .04 + i * .004, 0); pv.add(new THREE.Mesh(leaf, bladeMat)); g.add(pv); iris.add(g); pivots.push(pv); }
  add(iris, 2.55, 2.55);
  const KEYS = [[0, [5, 2.4, 10], [0, 0, 0]], [.12, [6, 2, 9], [0, 0, 0]], [.2, [11, 1.2, 2.5], [0, 0, 0]], [.34, [9, 2.5, 9], [0, 0, 0]], [.5, [13, 3, 11], [0, 0, 0]], [.62, [0, 0, 12], [0, 0, 0]], [.72, [0, 0, 5.4], [0, 0, 0]], [.82, [7, 1.6, 8], [0, 0, 0]], [1, [5, 2.4, 10], [0, 0, 0]]];
  const yawK = [[0, .7], [.12, .5], [.2, 0], [.8, 0], [.92, .5], [1, .7]], look = new THREE.Vector3(), tagObjs = [els[0], els[2], iris, focus, mount];
  st.start((t, dt, p) => {
    yaw.rotation.y = kf(yawK, p) + (p < .15 ? Math.sin(t * .4) * .1 : 0);
    plane.constant = clamp(4 - 6.2 * (ease(seg(p, .15, .26)) - ease(seg(p, .78, .88))), -2.2, 4);
    const X = ease(seg(p, .34, .46)) * (1 - ease(seg(p, .6, .7)));
    parts.forEach(d => d.o.position.y = d.y0 + d.dy * X);
    apRing.rotation.y = p * 8; focus.rotation.y = -p * 14 + Math.sin(t * .5) * .1;
    const close = Math.pow(Math.sin(seg(p, .58, .84) * Math.PI * 2), 2), a = lerp(1.25, .3, close); pivots.forEach(pv => pv.rotation.y = a);
    if (fnumEl) fnumEl.textContent = "f/" + (1.4 * Math.pow(Math.SQRT2, close * 7)).toFixed(1);
    camRig(KEYS, p, camera, look, 1.2);
    placeTags(THREE, camera, tagObjs, ease(seg(p, .4, .48)) * (1 - ease(seg(p, .56, .62))), 20, -10);
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
