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
  const st = makeStage(THREE, { EffectComposer, RenderPass, UnrealBloomPass, OutputPass }, { bg: 0x0a0604, fog: [24, 62], fov: 30, exposure: 1.05, bloom: [.35, .6, .8], env: [[0, 6, -16, 18, 4, 6, 0xffb060]] });
  const { scene, camera } = st, V = a => a.map(([x, y]) => new THREE.Vector2(x, y));
  const key = new THREE.SpotLight(0xffe0b0, 1500, 60, .45, .7, 1.2); key.position.set(7, 14, 9); key.target.position.set(0, 2.5, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0x806040, 0x100a06, .45)); scene.add(studioFloor(THREE, 0x1a120b, 0, .26));
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 1.4, roughness: .02, ior: 1.5, attenuationColor: new THREE.Color(0xdfeedd), attenuationDistance: 5, envMapIntensity: 1.8 });
  const liquidMat = yu => new THREE.ShaderMaterial({ uniforms: { uY: yu }, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW,vN;void main(){vN=normalize(mat3(modelMatrix)*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `uniform float uY;varying vec3 vW,vN;void main(){if(vW.y>uY)discard;vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-abs(dot(normalize(vN),V)),2.);gl_FragColor=vec4(mix(vec3(.6,.17,.02),vec3(1.1,.55,.12),fr*.8+.2),1.);}` });

  // ----- Bottle: lathe profile with a recessed punt, rounded shoulders, neck and lip; liquid cut to a level in world space, so it stays level when tilted
  const outer = [[0, .2], [.55, .14], [.82, .02], [.93, 0], [.99, .07], [1, .2], [1, 3.25]]; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; outer.push([.36 + .64 * Math.cos(a), 3.25 + 1.35 * Math.sin(a)]); }
  outer.push([.36, 5.45], [.44, 5.5], [.46, 5.6], [.44, 5.7], [.3, 5.72], [.3, 5.2], [0, 5.2]);
  const inner = [[0, .34], [.5, .32], [.85, .36], [.92, .5], [.92, 3.25]]; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; inner.push([.32 + .6 * Math.cos(a), 3.25 + 1.35 * Math.sin(a)]); } inner.push([.32, 5.0], [.32, 5.3], [0, 5.3]);
  const spin = new THREE.Group(), tiltG = new THREE.Group(); tiltG.add(spin); scene.add(tiltG);
  const bUY = { value: 4.3 }; spin.add(new THREE.Mesh(new THREE.LatheGeometry(V(outer), 96), glass), Object.assign(new THREE.Mesh(new THREE.LatheGeometry(V(inner), 64), liquidMat(bUY)), { castShadow: true }));
  const paper = noiseCanvas(THREE, 256, 18);
  const label = canvasTex(THREE, 1536, 1152, (x, w, h) => { x.fillStyle = "#efe3c8"; x.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(120,90,50,${Math.random() * .05})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1); }
    x.strokeStyle = "#9a7424"; x.lineWidth = 8; x.strokeRect(40, 40, w - 80, h - 80); x.lineWidth = 2; x.strokeRect(62, 62, w - 124, h - 124); x.textAlign = "center";
    x.fillStyle = "#2a1608"; x.font = "700 160px Cinzel,serif"; x.fillText("DUNMORE", w / 2, h * .32); x.fillStyle = "#7a5415"; x.font = "500 70px Cinzel,serif"; x.fillText("— RESERVE —", w / 2, h * .42);
    x.fillStyle = "#2a1608"; x.font = "italic 56px Lora,serif"; x.fillText("Single Malt Whisky", w / 2, h * .53); x.beginPath(); x.arc(w / 2, h * .69, h * .1, 0, 6.2832); x.fillStyle = "#8a5a10"; x.fill();
    x.fillStyle = "#f6e9c8"; x.font = "700 120px Cinzel,serif"; x.fillText("18", w / 2, h * .73); x.fillStyle = "#2a1608"; x.font = "500 46px Lora,serif"; x.fillText("YEARS OLD · CASK No. 412", w / 2, h * .88); x.font = "400 40px Lora,serif"; x.fillText("700 ml · 43% vol", w / 2, h * .94); });
  const paperMat = map => new THREE.MeshPhysicalMaterial({ map, roughness: .78, bumpMap: paper, bumpScale: .5 });
  spin.add(new THREE.Mesh(new THREE.CylinderGeometry(1.012, 1.012, 1.9, 64, 1, true, -1.25, 2.5), paperMat(label)));
  const back = canvasTex(THREE, 512, 512, (x, w, h) => { x.fillStyle = "#efe3c8"; x.fillRect(0, 0, w, h); x.fillStyle = "#2a1608"; x.textAlign = "center"; x.font = "500 34px Lora,serif"; ["Aged eighteen years in","sherry-seasoned oak casks,","bottled by hand at","Dunmore Distillery.","","Please enjoy responsibly."].forEach((s, i) => x.fillText(s, w / 2, 130 + i * 50)); });
  const backM = new THREE.Mesh(new THREE.CylinderGeometry(1.012, 1.012, 1.2, 48, 1, true, Math.PI - .5, 1), paperMat(back)); backM.position.y = 1.9; spin.add(backM);
  // Cork stopper with dark wooden head and brass ring
  const cork = new THREE.Group(), corkTex = canvasTex(THREE, 256, 256, (x, w, h) => { x.fillStyle = "#c9a36a"; x.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${90 + Math.random() * 60},${60 + Math.random() * 40},30,.35)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 0, 6.28); x.fill(); } });
  const wood = canvasTex(THREE, 256, 256, (x, w, h) => { x.fillStyle = "#2c1a10"; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${60 + Math.random() * 40},35,18,.5)`; x.lineWidth = 1 + Math.random() * 3; x.beginPath(); x.moveTo(0, Math.random() * h); x.bezierCurveTo(w * .3, Math.random() * h, w * .6, Math.random() * h, w, Math.random() * h); x.stroke(); } });
  const cm = new THREE.Mesh(new THREE.CylinderGeometry(.27, .29, .8, 32), new THREE.MeshStandardMaterial({ map: corkTex, roughness: .95 })); cm.position.y = 5.55;
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .42, 48), new THREE.MeshPhysicalMaterial({ map: wood, roughness: .35, clearcoat: .6 })); ch.position.y = 6.15;
  const cr = new THREE.Mesh(new THREE.TorusGeometry(.4, .03, 12, 48), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: .25 })); cr.rotation.x = Math.PI / 2; cr.position.y = 5.95; cork.add(cm, ch, cr); spin.add(cork);

  // ----- Rocks glass with a heavy base, a surface disc for the liquid, and a transparent ice sphere
  const tumbler = new THREE.Group(), tp = [[0, 0], [.8, 0], [.9, .05], [1, .25], [1.07, 2.1], [1.07, 2.2], [1.04, 2.25], [.99, 2.25], [.97, 2.2], [.93, 2.1], [.85, .55], [.8, .5], [0, .5]];
  const tUY = { value: 0 }; tumbler.add(new THREE.Mesh(new THREE.LatheGeometry(V(tp), 96), glass), new THREE.Mesh(new THREE.LatheGeometry(V([[0, .52], [.82, .52], [.93, 2.0], [.93, 2.0]]), 48), liquidMat(tUY)));
  const surf = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff9a20, emissive: 0xff7a10, emissiveIntensity: .7, roughness: .1 })); scene.add(tumbler, surf);
  const iceTex = noiseCanvas(THREE, 256, 30), ice = new THREE.Mesh(new THREE.SphereGeometry(.6, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 1.6, roughness: .12, ior: 1.31, bumpMap: iceTex, bumpScale: .15, attenuationColor: new THREE.Color(0xcfeaff), attenuationDistance: 2.5, envMapIntensity: 1.6 })); scene.add(ice);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(.06, .045, 1, 12).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xff9a20, emissive: 0xff7a10, emissiveIntensity: .8, roughness: .08 })); scene.add(stream);
  const sh1 = contactShadow(THREE, 1.9, .7), sh2 = contactShadow(THREE, 1.9, .7); scene.add(sh1, sh2);
  const MN = 700, mp = new Float32Array(MN * 3); for (let i = 0; i < MN; i++) mp.set([(Math.random() - .5) * 14, Math.random() * 9, (Math.random() - .5) * 8], i * 3);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(mp, 3)), new THREE.PointsMaterial({ color: 0xffd9a0, size: .035, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false })); motes.frustumCulled = false; scene.add(motes);
  const KEYS = [[0, [0, 3.2, 12], [0, 2.8, 0]], [.12, [2.5, 3.4, 9.5], [0, 2.9, 0]], [.3, [-5, 3.6, 9], [0, 3, 0]], [.45, [0, 3.6, 13], [0, 2.6, 0]], [.65, [3, 3, 9.5], [2.4, 1.6, 0]], [.82, [0, 2.6, 9.5], [2.4, 1.8, 0]], [1, [0, 3.4, 14], [0, 2.6, 0]]];
  const look = new THREE.Vector3(), mouthL = new THREE.Vector3(0, 5.72, 0), mouth = new THREE.Vector3();
  st.start((t, dt, p) => {
    const tilt = ease(seg(p, .32, .46)) * (1 - ease(seg(p, .72, .84))), th = tilt * 1.75, px = lerp(0, -2.8, ease(seg(p, .28, .4)));
    spin.rotation.y = ease(seg(p, .06, .3)) * Math.PI * 2 + Math.sin(t * .4) * .12;
    const off = new THREE.Vector3(5.72 * Math.sin(th), 5.72 * Math.cos(th), 0), tilted = new THREE.Vector3(2.1 - off.x, 4 - off.y, 0), w = tilt;
    tiltG.position.set(lerp(px, tilted.x, w), lerp(0, tilted.y, w), 0); tiltG.rotation.z = -th; tiltG.updateMatrixWorld(true);
    const lv = ease(seg(p, .44, .7)); bUY.value = tiltG.position.y + lerp(4.3, 3.1, lv) * Math.cos(th);
    const ts = ease(seg(p, .26, .38)); tumbler.scale.setScalar(Math.max(.001, 1.1 * ts)); tumbler.position.set(2.6, -(1 - ts), 0); tumbler.visible = ts > .01;
    const ly = tumbler.position.y + (.5 + lv * 1.2) * tumbler.scale.x; tUY.value = lv > .01 ? ly : -9; surf.visible = lv > .01; surf.position.set(2.6, ly, 0); const rr = lerp(.85, .95, lv * .7) * tumbler.scale.x; surf.scale.set(rr, 1, rr);
    mouth.copy(mouthL); spin.localToWorld(mouth); const flow = ease(seg(p, .43, .47)) * (1 - ease(seg(p, .68, .72))) * ease(seg(th, 1.3, 1.6)); stream.visible = flow > .02;
    if (stream.visible) { const ex = mouth.x + .15, L = Math.max(.01, mouth.y - ly); stream.position.set((mouth.x + ex) / 2, (mouth.y + ly) / 2, 0); stream.lookAt(ex, ly, 0); stream.scale.set(flow, flow, L); }
    const ip = seg(p, .58, .7); ice.visible = ip > 0; ice.position.set(2.6 + Math.sin(t) * .02, tumbler.position.y + lerp(8, .5 + lv * 1.2 + .1, bounceOut(ip)) * tumbler.scale.x, 0);
    const pop = seg(p, .24, .32); cork.position.set(pop * .8, pop * 1.8, 0); cork.rotation.z = pop; cork.visible = p < .36;
    sh1.position.set(tiltG.position.x, .01, 0); sh1.scale.setScalar(1 - tilt * .3); sh2.position.set(2.6, .01, 0); sh2.scale.setScalar(Math.max(.001, ts));
    const mpA = motes.geometry.attributes.position.array; for (let i = 0; i < MN; i++) { mpA[i * 3 + 1] += dt * .15; if (mpA[i * 3 + 1] > 9) mpA[i * 3 + 1] = 0; mpA[i * 3] += Math.sin(t + i) * .001; } motes.geometry.attributes.position.needsUpdate = true;
    camRig(KEYS, p, camera, look, 1);
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
