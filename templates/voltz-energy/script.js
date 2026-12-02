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

const FONT = "https://unpkg.com/three@0.160.0/examples/fonts/helvetiker_bold.typeface.json";
Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js"), import("three/addons/objects/Reflector.js"), import("three/addons/loaders/FontLoader.js"),
  import("three/addons/geometries/TextGeometry.js"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/ShaderPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(async ([THREE, { RoomEnvironment }, { Reflector }, { FontLoader }, { TextGeometry }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  const PR = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(PR); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050505);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 120);
  const font = await new Promise((res, rej) => new FontLoader().load(FONT, res, undefined, rej));

  // NEW TECHNIQUE: real 3D lettering (TextGeometry), one mesh per letter, so each letter can fly in on its own
  const word = "VOLTZ", gap = .28, L = []; let xc = 0;
  for (const ch of word) { const g = new TextGeometry(ch, { font, size: 2.8, height: .8, curveSegments: 10, bevelEnabled: true, bevelThickness: .07, bevelSize: .05, bevelSegments: 4 });
    g.computeBoundingBox(); const w = g.boundingBox.max.x - g.boundingBox.min.x; g.translate(-g.boundingBox.min.x - w / 2, -1, -.4); L.push({ g, x: xc + w / 2 }); xc += w + gap; }
  const total = xc - gap, txt = new THREE.Group(); scene.add(txt);
  const letters = L.map(l => { const m = new THREE.Mesh(l.g, new THREE.MeshPhysicalMaterial({ color: 0xffe600, metalness: 1, roughness: .18, clearcoat: 1, emissive: 0xff8800, emissiveIntensity: .15, envMapIntensity: 1.4 }));
    l.fx = l.x - total / 2; l.s = [(Math.random() - .5) * 40, (Math.random() - .5) * 22, -30 + Math.random() * 38]; l.r = [(Math.random() - .5) * 6, (Math.random() - .5) * 6, (Math.random() - .5) * 6]; txt.add(m); return { m, l }; });

  // Reflective wet floor
  const floorY = -1.9, mirror = new Reflector(new THREE.PlaneGeometry(80, 80), { color: 0x9a9a9a, textureWidth: Math.floor(innerWidth / 2), textureHeight: Math.floor(innerHeight / 2), clipBias: .003 });
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = floorY; scene.add(mirror);
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x040404, transparent: true, opacity: .62, depthWrite: false })); wet.rotation.x = -Math.PI / 2; wet.position.y = floorY + .01; scene.add(wet);

  // NEW TECHNIQUE: procedural lightning. Midpoint displacement splits each bolt into 32 jagged segments, redrawn about 20 times a second.
  const lp = new Float32Array(4096 * 6), lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3)); let n = 0;
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(3, 2.6, 1), transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false })); lines.frustumCulled = false; scene.add(lines);
  function bolt(ax, ay, az, bx, by, bz, d) { if (d === 0) { if (n + 6 <= lp.length) { lp[n++] = ax; lp[n++] = ay; lp[n++] = az; lp[n++] = bx; lp[n++] = by; lp[n++] = bz; } return; }
    const o = Math.hypot(bx - ax, by - ay, bz - az) * .3, mx = (ax + bx) / 2 + (Math.random() - .5) * o, my = (ay + by) / 2 + (Math.random() - .5) * o, mz = (az + bz) / 2 + (Math.random() - .5) * o * .6;
    bolt(ax, ay, az, mx, my, mz, d - 1); bolt(mx, my, mz, bx, by, bz, d - 1); }
  const SPN = 1500, spp = new Float32Array(SPN * 3).fill(-100), spv = new Float32Array(SPN * 3), spl = new Float32Array(SPN); let sc = 0;
  const spark = (x, y, z) => { for (let q = 0; q < 5; q++) { const i = sc++ % SPN; spp.set([x, y, z], i * 3); spv.set([(Math.random() - .5) * 5, Math.random() * 5, (Math.random() - .5) * 5], i * 3); spl[i] = .4 + Math.random() * .6; } };
  const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(spp, 3)), new THREE.PointsMaterial({ color: new THREE.Color(3, 2.4, .6), size: .09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks);
  const ptr = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pl0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); let ptrOn = false, mx = 0, my = 0;
  addEventListener("pointermove", e => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ptrOn = true; mx = ndc.x; my = ndc.y; });
  function regen(A, surge) { n = 0; const cnt = Math.round(3 + A * 5 + surge * 9);
    for (let k = 0; k < cnt; k++) { const r = Math.random(), i = (Math.random() * letters.length) | 0, ax = letters[i].l.fx + (Math.random() - .5) * .8, ay = (Math.random() - .5) * 1.6, az = (Math.random() - .5) * .4; let bx, by, bz;
      if (r < .5) { const j = (Math.random() * letters.length) | 0; bx = letters[j].l.fx + (Math.random() - .5) * .8; by = (Math.random() - .5) * 1.6; bz = (Math.random() - .5) * .4; }
      else if (r < .8 || !ptrOn) { bx = ax + (Math.random() - .5) * 4; by = floorY; bz = (Math.random() - .5) * 3; spark(bx, by, bz); } else { bx = ptr.x; by = ptr.y; bz = ptr.z; }
      bolt(ax, ay, az, bx, by, bz, 5); bolt(ax, ay, az, bx, by, bz, 5); }
    lg.attributes.position.needsUpdate = true; lg.setDrawRange(0, n / 3); }

  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 1, .6, .55); composer.addPass(bloom);
  const chroma = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uAmt: { value: .002 } }, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uAmt;varying vec2 vUv;void main(){vec2 d=vUv-.5;float r=dot(d,d);vec2 o=d*(r*4.+.1)*uAmt*10.;
      vec4 c=vec4(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b,1.);c.rgb*=1.-r*.7;gl_FragColor=c;}` });
  composer.addPass(chroma); composer.addPass(new OutputPass());
  const KEYS = [[0, [0, 1, 16], [0, 0, 0]], [.2, [0, 0, 12], [0, 0, 0]], [.4, [7, 3, 11], [0, 0, 0]], [.6, [-8, 1, 10], [0, 0, 0]], [.8, [0, -1, 9], [0, 0, 0]], [1, [0, 2, 18], [0, 0, 0]]];
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const back = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const gov = governor(pr => { renderer.setPixelRatio(pr); fit(); }, PR), clock = new THREE.Clock(), look = new THREE.Vector3(); let last = 0, nextArc = 0;
  renderer.setAnimationLoop(() => {
    const t = calm ? 9 : clock.getElapsedTime(), dt = Math.min(.05, t - last) || .016; last = t; prog += (target - prog) * .05; const p = prog; if (bar) bar.style.transform = `scaleX(${p})`;
    const q = Math.max(p, Math.min(.2, t * .1)), surge = Math.max(0, 1 - Math.abs(p - .235) / .04), A = Math.max(ease(seg(p, .18, .26)), ease(seg(t, 2.5, 3.5)) * .5);
    letters.forEach(({ m, l }, i) => { const k = back(clamp(ease(seg(q, i * .025, .16 + i * .025))));
      m.position.set(lerp(l.s[0], l.fx, k), lerp(l.s[1], 0, k) + Math.sin(t * 1.2 + i) * .05, lerp(l.s[2], 0, k)); m.rotation.set(l.r[0] * (1 - k), l.r[1] * (1 - k), l.r[2] * (1 - k));
      m.material.emissiveIntensity = .15 + surge * 1.2 + (Math.random() < .03 * A ? .8 : 0); });
    txt.rotation.y = mx * .25; txt.rotation.x = -my * .12; txt.scale.setScalar(1 + surge * .06);
    ray.setFromCamera(ndc, camera); ray.ray.intersectPlane(pl0, ptr);
    if (A > .01 && t > nextArc) { regen(A, surge); nextArc = t + .05; } else if (A <= .01) { lg.setDrawRange(0, 0); }
    for (let i = 0; i < SPN; i++) if (spl[i] > 0) { spl[i] -= dt; spv[i * 3 + 1] -= 9 * dt; spp[i * 3] += spv[i * 3] * dt; spp[i * 3 + 1] += spv[i * 3 + 1] * dt; spp[i * 3 + 2] += spv[i * 3 + 2] * dt; if (spl[i] <= 0) spp[i * 3 + 1] = -100; }
    sparks.geometry.attributes.position.needsUpdate = true;
    bloom.strength = .9 + surge * 1.8 + A * .3; chroma.uniforms.uAmt.value = .002 + surge * .02 + A * .003;
    rig(KEYS, p, camera.position, look); camera.position.x += mx * 1.2; camera.lookAt(look);
    gov(); composer.render(); ready();
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
