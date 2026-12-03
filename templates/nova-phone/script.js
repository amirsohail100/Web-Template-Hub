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
  const st = makeStage(THREE, { EffectComposer, RenderPass, UnrealBloomPass, OutputPass }, { bg: 0x07080c, fog: [26, 70], fov: 30, exposure: 1.0, bloom: [.2, .5, .95], env: [[0, 4, -16, 20, 4, 5, 0x7aa2ff]] });
  const { scene, camera } = st, W = 3.2, H = 6.6, D = .36, at = (m, x, y, z) => (m.position.set(x, y, z), m);
  const key = new THREE.SpotLight(0xffffff, 900, 60, .6, .8, 1.2); key.position.set(6, 12, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; scene.add(key, key.target); scene.add(studioFloor(THREE, 0x0d0e14, -4.2, .2));
  const phone = new THREE.Group(); scene.add(phone);
  const ti = new THREE.MeshPhysicalMaterial({ color: 0x8d9096, metalness: 1, roughness: .34, anisotropy: .7, envMapIntensity: 1.3, clearcoat: .2 });
  // Titanium frame: a rounded-rectangle ring, extruded with bevels so the edges catch the light
  const fs = rrShape(THREE, W, H, .58); fs.holes.push(new THREE.Path(rrShape(THREE, W - .22, H - .22, .47).getPoints(24).reverse()));
  const fg = new THREE.ExtrudeGeometry(fs, { depth: D - .06, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 4, curveSegments: 24 }); fg.translate(0, 0, -(D - .06) / 2);
  const frame = new THREE.Mesh(fg, ti); frame.castShadow = true; phone.add(frame);
  const remapUV = g => { g.computeBoundingBox(); const b = g.boundingBox, uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y)); return g; };
  // Live screen: an animated UI drawn into a canvas texture (wallpaper blobs, clock, widgets, dock)
  let uiT = 0; const rp = (x, a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const ui = canvasTex(THREE, 540, 1110, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#0a1030"); g.addColorStop(1, "#2a0a40"); x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "lighter";
    ["#4a78ff", "#ff4ac8", "#2affc8"].forEach((c, i) => { const cx = w * (.5 + .32 * Math.sin(uiT * .6 + i * 2)), cy = h * (.42 + .25 * Math.cos(uiT * .5 + i)), rg = x.createRadialGradient(cx, cy, 0, cx, cy, 340); rg.addColorStop(0, c + "99"); rg.addColorStop(1, c + "00"); x.fillStyle = rg; x.fillRect(0, 0, w, h); }); x.globalCompositeOperation = "source-over";
    x.fillStyle = "#000"; rp(x, w / 2 - 74, 26, 148, 42, 21); x.fill(); const d = new Date(); x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "700 170px Sora,sans-serif"; x.fillText(String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"), w / 2, 330);
    x.font = "500 34px Sora,sans-serif"; x.fillStyle = "rgba(255,255,255,.8)"; x.fillText(d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }), w / 2, 390);
    [["Battery", "82%"], ["Steps", "8,420"]].forEach(([a, b], i) => { x.fillStyle = "rgba(255,255,255,.14)"; rp(x, 40 + i * 240, 470, 220, 180, 34); x.fill(); x.fillStyle = "#fff"; x.textAlign = "left"; x.font = "500 28px Sora,sans-serif"; x.fillText(a, 62 + i * 240, 520); x.font = "700 52px Sora,sans-serif"; x.fillText(b, 62 + i * 240, 600); });
    const ny = 700 + Math.sin(uiT * 1.4) * 6; x.fillStyle = "rgba(255,255,255,.18)"; rp(x, 40, ny, w - 80, 110, 36); x.fill(); x.fillStyle = "#fff"; x.font = "600 30px Sora,sans-serif"; x.fillText("Nova  ·  Your day looks clear", 74, ny + 62);
    ["#4a78ff", "#ff4ac8", "#2affc8", "#ffc84a"].forEach((c, i) => { x.fillStyle = c; rp(x, 54 + i * 118, 960, 96, 96, 28); x.fill(); }); });
  const sg = remapUV(new THREE.ShapeGeometry(rrShape(THREE, W - .2, H - .2, .47), 24)), screen = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: ui, toneMapped: false })); screen.position.z = D / 2 - .035;
  const cover = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .06, roughness: 0, clearcoat: 1, envMapIntensity: 2.4, depthWrite: false })); cover.position.z = .004; screen.add(cover); phone.add(screen);
  // Back glass, camera island with three lenses, flash and LiDAR, side buttons, USB-C and speaker holes
  const back = new THREE.Group(); back.rotation.y = Math.PI; back.position.z = -D / 2 + .02; phone.add(back);
  const bg = new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(THREE, W - .06, H - .06, .55), { depth: .03, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 24 }), new THREE.MeshPhysicalMaterial({ color: 0x2c3140, roughness: .3, metalness: .1, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.2 })); bg.position.z = -.04; back.add(bg);
  const isl = new THREE.Group(); isl.position.set(-.55, H / 2 - 1.25, .02); back.add(isl);
  isl.add(new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(THREE, 1.75, 1.75, .45), { depth: .06, bevelEnabled: true, bevelSize: .025, bevelThickness: .02, bevelSegments: 3, curveSegments: 20 }), new THREE.MeshPhysicalMaterial({ color: 0x3b4252, roughness: .25, metalness: .2, clearcoat: 1 })));
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x07080d, metalness: .2, roughness: .04, clearcoat: 1, iridescence: .8, iridescenceIOR: 1.6, envMapIntensity: 2.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .5 });
  [[-.38, .38], [-.38, -.38], [.38, 0]].forEach(([lx, ly]) => { const g = new THREE.Group(); g.position.set(lx, ly, .1);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(.37, .4, .14, 48).rotateX(Math.PI / 2), ti), at(new THREE.Mesh(new THREE.SphereGeometry(.29, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, .35), lensGlass), 0, 0, .06),
      at(new THREE.Mesh(new THREE.TorusGeometry(.19, .012, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .3, 2) })), 0, 0, .1)); isl.add(g); });
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .04, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.7, 1.1) })); fl.position.set(.5, .62, .09); isl.add(fl);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .04, 24).rotateX(Math.PI / 2), dark); lid.position.set(.5, -.45, .09); isl.add(lid);
  const btn = (x, y, l) => { const m = new THREE.Mesh(new RoundedBoxGeometry(.07, l, .14, 2, .03), ti); m.position.set(x, y, 0); phone.add(m); };
  btn(W / 2 + .01, .8, .8); btn(-W / 2 - .01, 1.9, .42); btn(-W / 2 - .01, 1.15, .6); btn(-W / 2 - .01, .35, .6);
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(.04, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 }), 14), o = new THREE.Object3D();
  for (let i = 0; i < 14; i++) { o.position.set((i < 7 ? -1 : 1) * (.55 + (i % 7) * .13), -H / 2 - .002, 0); o.updateMatrix(); holes.setMatrixAt(i, o.matrix); } phone.add(holes);
  const usb = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(THREE, .44, .13, .06)).rotateX(Math.PI / 2), dark); usb.position.set(0, -H / 2 - .004, 0); phone.add(usb);
  // Internals, revealed in the exploded view: display, logic board with chips, battery, wireless-charging coil
  const layers = {};
  const grp = (name, z0, dz) => { const g = new THREE.Group(); layers[name] = { g, z0, dz }; phone.add(g); return g; };
  const bat = grp("battery", -.04, .5), pcb = grp("pcb", -.02, 1.7), coil = grp("coil", -.11, -1.3);
  const batTex = canvasTex(THREE, 512, 700, (x, w, h) => { x.fillStyle = "#c9ced6"; x.fillRect(0, 0, w, h); x.fillStyle = "#223"; x.font = "700 56px Sora,sans-serif"; x.textAlign = "center"; x.fillText("Li-ion", w / 2, 150); x.font = "500 40px Sora,sans-serif"; x.fillText("4,500 mAh", w / 2, 220); x.fillText("3.88 V  ·  17.4 Wh", w / 2, 280); x.fillStyle = "#c33"; x.fillRect(60, 400, w - 120, 14); });
  const batM = new THREE.Mesh(new RoundedBoxGeometry(2.55, 3.7, .16, 2, .05), new THREE.MeshPhysicalMaterial({ color: 0xaab0ba, metalness: .8, roughness: .35 })); batM.position.y = -1.2; const batL = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.9), new THREE.MeshStandardMaterial({ map: batTex, roughness: .5 })); batL.position.set(0, -1.2, .085); bat.add(batM, batL);
  const pcbM = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.4, .05), new THREE.MeshPhysicalMaterial({ color: 0x0f4a3a, roughness: .45, metalness: .3, clearcoat: .6 })); pcbM.position.y = 1.9; pcb.add(pcbM);
  const chipTex = canvasTex(THREE, 128, 128, (x, w, h) => { x.fillStyle = "#17181c"; x.fillRect(0, 0, w, h); x.fillStyle = "#cfd3da"; x.font = "700 28px Sora,sans-serif"; x.textAlign = "center"; x.fillText("N-A1", w / 2, 62); x.font = "500 14px Sora,sans-serif"; x.fillText("NOVA SILICON", w / 2, 90); });
  [[-.6, 2.3, .8, .8], [.6, 2.4, .55, .55], [.5, 1.5, .6, .4], [-.7, 1.4, .5, .4]].forEach(([cx, cy, cw, ch], i) => { const c = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, .07), i === 0 ? new THREE.MeshStandardMaterial({ map: chipTex, metalness: .6, roughness: .3 }) : new THREE.MeshStandardMaterial({ color: 0x222428, metalness: .7, roughness: .35 })); c.position.set(cx, cy, .06); pcb.add(c); });
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, .04, .04), new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 1, roughness: .3 }), 70); for (let i = 0; i < 70; i++) { o.position.set((Math.random() - .5) * 2.3, 1.9 + (Math.random() - .5) * 2.1, .04); o.rotation.set(0, 0, Math.random() < .5 ? 0 : 1.57); o.updateMatrix(); caps.setMatrixAt(i, o.matrix); } o.rotation.set(0, 0, 0); pcb.add(caps);
  const cm = new THREE.MeshStandardMaterial({ color: 0xc87a45, metalness: 1, roughness: .3 }); for (let k = 0; k < 8; k++) { const r = new THREE.Mesh(new THREE.RingGeometry(.5 + .11 * k, .55 + .11 * k, 64), cm); r.position.y = -.4; r.material.side = THREE.DoubleSide; coil.add(r); }
  const dsp = { g: screen, z0: D / 2 - .035, dz: 3.4 }, bk = { g: back, z0: -D / 2 + .02, dz: -3.4 };
  const icons = new THREE.InstancedMesh(new THREE.ShapeGeometry(rrShape(THREE, .5, .5, .14), 8), new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }), 14), ic = new THREE.Color(); icons.frustumCulled = false;
  for (let i = 0; i < 14; i++) icons.setColorAt(i, ic.setHSL(i / 14, .85, .6).multiplyScalar(1.3)); phone.add(icons);
  const cs = contactShadow(THREE, 3.2, .6); cs.position.y = -4.18; scene.add(cs);
  const yaw = [[0, .25], [.1, .25], [.28, Math.PI], [.34, Math.PI + .2], [.5, Math.PI * 2 - .5], [.68, Math.PI * 2], [.78, Math.PI * 2 + 1.45], [.88, Math.PI * 2 + 1.45], [1, Math.PI * 2 + .3]];
  const KEYS = [[0, [0, 0, 17], [0, 0, 0]], [.12, [0, 0, 14], [0, 0, 0]], [.25, [.5, 1.5, 9], [0, 0, 0]], [.4, [7, 2, 13], [0, 0, 0]], [.55, [0, 0, 14], [0, 0, 0]], [.7, [0, 0, 13], [0, 0, 0]], [1, [0, 0, 17], [0, 0, 0]]];
  const look = new THREE.Vector3(), iw = new THREE.Vector3(), parts = [dsp.g, bat, pcb, coil, frame];
  st.start((t, dt, p) => {
    phone.rotation.set(Math.sin(t * .5) * .04 + ptr.y * .2, kf(yaw, p) + ptr.x * .35, 0); phone.position.y = Math.sin(t * .8) * .08;
    const E = ease(seg(p, .3, .4)) * (1 - ease(seg(p, .5, .6)));
    dsp.g.position.z = dsp.z0 + dsp.dz * E; bk.g.position.z = bk.z0 + bk.dz * E; Object.values(layers).forEach(l => l.g.position.z = l.z0 + l.dz * E);
    uiT = t; if (((t * 30) | 0) % 2 === 0) ui.userData.redraw();
    const ip = ease(seg(p, .52, .66)) * (1 - ease(seg(p, .68, .76)));
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + t * .5, r = 1 + ip * (3 + (i % 3) * .5); o.position.set(Math.cos(a) * r, Math.sin(a) * r * 1.2, .5 + ip * (1 + (i % 4) * .4)); o.rotation.set(0, 0, a); o.scale.setScalar(Math.max(.001, ip)); o.updateMatrix(); icons.setMatrixAt(i, o.matrix); } icons.instanceMatrix.needsUpdate = true;
    isl.getWorldPosition(iw); look.set(0, 0, 0); camRig(KEYS, p, camera, look, 1); const w = ease(seg(p, .14, .3)) * (1 - ease(seg(p, .3, .36))); look.lerp(iw, w * .8); camera.lookAt(look);
    placeTags(THREE, camera, parts, ease(seg(p, .34, .4)) * (1 - ease(seg(p, .48, .54))), 18, -10);
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
