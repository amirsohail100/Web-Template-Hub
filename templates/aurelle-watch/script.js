const bar = document.getElementById("bar");
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
function rig(keys, p, pos, look) { let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = ease(seg(p, a[0], b[0]));
  pos.set(lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)); look.set(lerp(a[2][0], b[2][0], t), lerp(a[2][1], b[2][1], t), lerp(a[2][2], b[2][2], t)); }

Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/BokehPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { RoomEnvironment }, { EffectComposer }, { RenderPass }, { BokehPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07110d);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(36, 1, .5, 120);
  const key = new THREE.DirectionalLight(0xfff0d8, 2.4); key.position.set(5, 8, 12); const gold = new THREE.PointLight(0xffc870, 160, 50); gold.position.set(-8, 4, 10); const rim = new THREE.PointLight(0x66ffd0, 60, 50); rim.position.set(8, -6, -4); scene.add(key, gold, rim);

  // Gear train layout: 8 wheels, each meshing with its parent. Angles were searched offline so no two unrelated wheels collide.
  const N = [60, 30, 40, 20, 36, 24, 32, 16], PAR = [-1, 0, 1, 0, 3, 2, 4, 0], PHI = [0, 108, 107, -172, -169, 160, 124, -84].map(d => d * Math.PI / 180);
  const base = N.map(n => n * .05), P = [[0, 0]];
  for (let i = 1; i < 8; i++) { const d = base[PAR[i]] + base[i]; P.push([P[PAR[i]][0] + d * Math.cos(PHI[i]), P[PAR[i]][1] + d * Math.sin(PHI[i])]); }
  const BAL = [5.5, -3.5], BALR = 1.5, cx = P.reduce((s, p) => s + p[0], 0) / 8, cy = P.reduce((s, p) => s + p[1], 0) / 8;
  P.forEach(p => { p[0] -= cx; p[1] -= cy; }); BAL[0] -= cx; BAL[1] -= cy;
  let ext = Math.hypot(BAL[0], BAL[1]) + BALR; P.forEach((p, i) => ext = Math.max(ext, Math.hypot(p[0], p[1]) + base[i]));
  const S = 7.4 / ext, M = .1 * S;                              // scale so the whole movement fits inside the dial
  function makeGear(n) {
    const R = n * M / 2, pitch = Math.PI * 2 / n, rr = R - 1.25 * M, ro = R + M, sh = new THREE.Shape();
    for (let i = 0; i < n; i++) { const a = i * pitch; [[a - .27 * pitch, rr], [a - .13 * pitch, ro], [a + .13 * pitch, ro], [a + .27 * pitch, rr]].forEach(([ang, r], k) => { const x = Math.cos(ang) * r, y = Math.sin(ang) * r; (i === 0 && k === 0) ? sh.moveTo(x, y) : sh.lineTo(x, y); }); }
    sh.closePath(); const axle = new THREE.Path(); axle.absarc(0, 0, .1 * R + .04, 0, 6.2832, true); sh.holes.push(axle);
    const hc = Math.max(3, Math.floor(n / 8)); for (let i = 0; i < hc; i++) { const a = i / hc * 6.2832, h = new THREE.Path(); h.absarc(Math.cos(a) * R * .55, Math.sin(a) * R * .55, R * .17, 0, 6.2832, true); sh.holes.push(h); }
    return new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 8 });
  }
  const mat = c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: .22, clearcoat: .3, envMapIntensity: 1.3 });
  const mats = [mat(0xd9a441), mat(0xd99a7a), mat(0xc4cbd2)];
  const gears = N.map((n, i) => { const m = new THREE.Mesh(makeGear(n), mats[i % 3]); m.position.set(P[i][0] * S, P[i][1] * S, 0); scene.add(m); return m; });

  // Plate with perlage (overlapping-circle) finish, three rose-gold bridges, and ruby jewels
  const pc = document.createElement("canvas"); pc.width = pc.height = 512; const px = pc.getContext("2d"); px.fillStyle = "#6a6f6a"; px.fillRect(0, 0, 512, 512); px.strokeStyle = "rgba(255,255,255,.22)"; px.lineWidth = 2;
  for (let y = 0; y < 560; y += 22) for (let x = (y / 22 % 2) * 11; x < 560; x += 22) { px.beginPath(); px.arc(x, y, 12, 0, 6.283); px.stroke(); }
  const pt = new THREE.CanvasTexture(pc); pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set(5, 5); pt.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.CircleGeometry(8.2, 96), new THREE.MeshStandardMaterial({ map: pt, metalness: .8, roughness: .35 })); scene.add(plate);
  const bridges = new THREE.Group(); [20, 140, 260].forEach(deg => { const a0 = (deg - 28) * Math.PI / 180, a1 = (deg + 28) * Math.PI / 180, sh = new THREE.Shape(), ri = 4.2, ro = 7.3;
    sh.absarc(0, 0, ro, a0, a1, false); sh.absarc(0, 0, ri, a1, a0, true); sh.closePath(); bridges.add(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .15, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }), mats[1])); });
  const jewels = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xd01030, roughness: .05, clearcoat: 1, emissive: 0x500010 }), 9), o = new THREE.Object3D();
  for (let i = 0; i < 8; i++) { o.position.set(P[i][0] * S, P[i][1] * S, .25); o.updateMatrix(); jewels.setMatrixAt(i, o.matrix); } o.position.set(BAL[0] * S, BAL[1] * S, .25); o.updateMatrix(); jewels.setMatrixAt(8, o.matrix);
  bridges.add(jewels); scene.add(bridges);

  // Balance wheel + hairspring (a spiral tube). It swings back and forth like the real thing.
  const balance = new THREE.Group(); balance.position.set(BAL[0] * S, BAL[1] * S, 0);
  balance.add(new THREE.Mesh(new THREE.TorusGeometry(1.1 * S * 1.1, .07, 12, 64), mats[0]));
  for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(1.1 * S * 2.2, .08, .08), mats[0]); sp.rotation.z = i * Math.PI / 3; balance.add(sp); }
  const hp = []; for (let k = 0; k <= 400; k++) { const t = k / 400, r = .12 * S + t * .9 * S, a = t * 7 * Math.PI * 2; hp.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, .12)); }
  balance.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 500, .018, 4), mats[2])); scene.add(balance);
  const bw = new THREE.Vector3(BAL[0] * S, BAL[1] * S, 0);

  // Dial, hands, sapphire crystal, case and crown
  const dcv = document.createElement("canvas"); dcv.width = dcv.height = 1024; const dx = dcv.getContext("2d"); dx.fillStyle = "#0c2a21"; dx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 240; i++) { const a = i / 240 * 6.283; dx.strokeStyle = `rgba(255,255,255,${i % 2 ? .035 : .015})`; dx.lineWidth = 6; dx.beginPath(); dx.moveTo(512, 512); dx.lineTo(512 + Math.cos(a) * 520, 512 + Math.sin(a) * 520); dx.stroke(); }
  dx.strokeStyle = "#d9a441"; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, big = i % 5 === 0; dx.lineWidth = big ? 14 : 4; dx.beginPath(); dx.moveTo(512 + Math.cos(a) * (big ? 400 : 430), 512 + Math.sin(a) * (big ? 400 : 430)); dx.lineTo(512 + Math.cos(a) * 470, 512 + Math.sin(a) * 470); dx.stroke(); }
  dx.fillStyle = "#d9a441"; dx.textAlign = "center"; dx.font = "62px Marcellus, Georgia, serif"; dx.fillText("AURELLE", 512, 340); dx.font = "300 28px Jost, sans-serif"; dx.fillText("AUTOMATIC  ·  CALIBRE 1", 512, 700);
  const dialTex = new THREE.CanvasTexture(dcv); dialTex.colorSpace = THREE.SRGBColorSpace; dialTex.anisotropy = 8;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(8.6, 128), new THREE.MeshStandardMaterial({ map: dialTex, roughness: .55, metalness: .3 })); scene.add(dial);
  const goldM = mat(0xe0b050), hand = (w, len, back, z) => { const g = new THREE.BoxGeometry(w, len + back, .08).translate(0, (len - back) / 2, 0), m = new THREE.Mesh(g, goldM); m.position.z = z; return m; };
  const hands = new THREE.Group(), hH = hand(.5, 4.4, .6, 0), hM = hand(.36, 6.8, .8, .12), hS = hand(.09, 7.6, 1.6, .24); hH.geometry.translate(0, 0, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .5, 32).rotateX(Math.PI / 2), goldM); hub.position.z = .2; hands.add(hH, hM, hS, hub); scene.add(hands);
  const crystal = new THREE.Mesh(new THREE.CircleGeometry(8.9, 96), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, thickness: .05, ior: 1.5, clearcoat: 1 })); scene.add(crystal);
  const caseG = new THREE.Group(), steel = mat(0xcfd6dc); caseG.add(new THREE.Mesh(new THREE.TorusGeometry(9.1, .75, 32, 128), steel));
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, 1, 24).rotateZ(Math.PI / 2), steel); crown.position.set(9.9, 1.2, 0); caseG.add(crown); scene.add(caseG);

  const KEYS = [[0, [0, 0, 26], [0, 0, 3]], [.12, [0, 0, 24], [0, 0, 3]], [.28, [13, -9, 20], [0, 0, 4]], [.45, [24, -3, 10], [0, 0, 3]], [.58, [-10, 8, 18], [-2, 0, 1]],
    [.7, [bw.x + 3, bw.y - 3.5, 9], [bw.x, bw.y, 0]], [.85, [0, 0, 28], [0, 0, 3]], [1, [0, 0, 26], [0, 0, 3]]];
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // NEW TECHNIQUE: depth of field. The focus distance is racked to wherever the camera is looking, so things in front and behind blur softly.
  const bokeh = new BokehPass(scene, camera, { focus: 26, aperture: .0012, maxblur: .012 }); composer.addPass(bokeh);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .3, .5, .9)); composer.addPass(new OutputPass());
  let mx = 0; addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(), look = new THREE.Vector3(), th = new Array(8).fill(0); let last = 0, gearA = 0, T = 10 * 3600 + 8 * 60 + 35;
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(), dt = Math.min(.05, t - last) || .016; last = t; prog += (target - prog) * .05; const p = prog; bar.style.transform = `scaleX(${p})`;
    const E1 = clamp(ease(seg(p, .12, .3)) - ease(seg(p, .8, .94)), 0, 1), E2 = clamp(ease(seg(p, .28, .5)) - ease(seg(p, .64, .8)), 0, 1), lapse = seg(p, .55, .65) * (1 - seg(p, .78, .88));
    crystal.position.z = lerp(5.2, 16, E1); hands.position.z = lerp(4.5, 11, E1); dial.position.z = lerp(4, 7.5, E1);
    bridges.position.z = lerp(.55, 5.5, E2); plate.position.z = lerp(-.35, -3, E2); balance.position.z = lerp(0, 3, E2); caseG.position.z = lerp(1, -6, E2);
    // meshing: each wheel turns opposite to its parent, with the tooth phase offset so teeth sit in the gaps
    gearA += dt * (.35 + 5 * lapse); th[0] = gearA;
    for (let i = 1; i < 8; i++) { const q = PAR[i]; th[i] = -th[q] * N[q] / N[i] + (1 + N[q] / N[i]) * PHI[i] + Math.PI / N[i]; }
    gears.forEach((g, i) => { g.rotation.z = th[i]; g.position.z = lerp(0, 1.2 + i * .55, E2); });
    balance.rotation.z = Math.sin(t * 3.5 + lapse * 20) * 1.3;
    T += dt * (1 + 2400 * lapse); hS.rotation.z = -(T % 60) * Math.PI * 2 / 60; hM.rotation.z = -(T / 60 % 60) * Math.PI * 2 / 60; hH.rotation.z = -(T / 3600 % 12) * Math.PI * 2 / 12;
    gold.position.x = -8 + Math.sin(t * .5) * 6;
    rig(KEYS, p, camera.position, look); camera.position.x += mx * 2; camera.lookAt(look);
    ((bokeh.uniforms || bokeh.materialBokeh.uniforms).focus).value = camera.position.distanceTo(look);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
