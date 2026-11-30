let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js")]).then(([THREE, { RoomEnvironment }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9e1d3); scene.fog = new THREE.Fog(0xe9e1d3, 14, 40);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 80);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9ad, .7));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.8); key.position.set(4, 6, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xe3d8c5, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.35; floor.receiveShadow = true; scene.add(floor);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 5.8, 16), new THREE.MeshStandardMaterial({ color: 0xb88a3e, metalness: 1, roughness: .3 })); rod.rotation.z = Math.PI / 2; rod.position.set(0, 1.92, 0); rod.castShadow = true; scene.add(rod);
  const BALL = { x: .25, y: -1.15, z: .5, r: .8 };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 64, 48), new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: .2 })); ball.position.set(BALL.x, BALL.y, BALL.z); ball.castShadow = ball.receiveShadow = true; scene.add(ball);

  // NEW TECHNIQUE: CPU physics. Verlet integration + distance constraints (structural, shear and bend springs)
  // on a 64 x 40 particle grid, with wind, a sphere collider, a floor, and pointer poking.
  const GW = 64, GH = 40, S = .085, NP = GW * GH, P = new Float32Array(NP * 3), Q = new Float32Array(NP * 3);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = (j * GW + i) * 3; P[k] = Q[k] = (i - (GW - 1) / 2) * S; P[k + 1] = Q[k + 1] = 1.9 - j * S; P[k + 2] = Q[k + 2] = 0; }
  const ca = [], cb = [], cr = [], link = (a, b) => { ca.push(a); cb.push(b); cr.push(Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2])); };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i;
    if (i < GW - 1) link(k, k + 1); if (j < GH - 1) link(k, k + GW);
    if (i < GW - 1 && j < GH - 1) { link(k, k + GW + 1); link(k + 1, k + GW); }
    if (i < GW - 2) link(k, k + 2); if (j < GH - 2) link(k, k + 2 * GW); }
  const CN = ca.length;
  const geo = new THREE.BufferGeometry(), uv = new Float32Array(NP * 2), idx = [];
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { uv.set([i / (GW - 1) * 30, j / (GH - 1) * 18], (j * GW + i) * 2);
    if (i < GW - 1 && j < GH - 1) { const a = j * GW + i, b = a + 1, c = a + GW, d = c + 1; idx.push(a, c, b, b, c, d); } }
  const posAttr = new THREE.BufferAttribute(P, 3); posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", posAttr); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const wv = document.createElement("canvas"); wv.width = wv.height = 64; const wx = wv.getContext("2d"); wx.fillStyle = "#808080"; wx.fillRect(0, 0, 64, 64);
  wx.strokeStyle = "#e0e0e0"; wx.lineWidth = 3; for (let i = -64; i < 128; i += 8) { wx.beginPath(); wx.moveTo(i, 0); wx.lineTo(i + 64, 64); wx.stroke(); }
  const weave = new THREE.CanvasTexture(wv); weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  const cloth = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x7a1626, roughness: .5, sheen: 1, sheenColor: new THREE.Color(0xff9aa8), sheenRoughness: .35,
    bumpMap: weave, bumpScale: .6, side: THREE.DoubleSide, envMapIntensity: .7 }));
  cloth.castShadow = true; cloth.frustumCulled = false; scene.add(cloth);
  const DN = 500, dp = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) dp.set([(Math.random() - .5) * 9, Math.random() * 5 - 2, (Math.random() - .5) * 5], i * 3);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: 0xd7b370, size: .03, transparent: true, opacity: .7, depthWrite: false })); scene.add(dust);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), pv = { x: 0, y: 0, v: 0 };
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { const nx = e.clientX / innerWidth, ny = e.clientY / innerHeight; pv.v = Math.min(1, Math.hypot(nx - mx - .5, ny - my - .5) * 12); mx = nx - .5; my = ny - .5; ndc.set(nx * 2 - 1, -ny * 2 + 1); });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); const off = innerWidth > 900 ? 2 : 0; cloth.position.x = rod.position.x = off; ball.position.x = BALL.x + off; };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(), dt2 = 1 / 3600;
  function step(t, wind) {
    for (let k = GW; k < NP; k++) { const o = k * 3, x = P[o], y = P[o + 1], z = P[o + 2];
      const w = (Math.sin(x * 1.1 + t * 1.6) * .5 + 1) * wind, ax = w * 2 * Math.sin(t * .7), ay = -9.8, az = w * 14 * (.6 + .4 * Math.sin(y * 2 + t * 2.3));
      let vx = (x - Q[o]) * .992, vy = (y - Q[o + 1]) * .992, vz = (z - Q[o + 2]) * .992; Q[o] = x; Q[o + 1] = y; Q[o + 2] = z;
      P[o] += vx + ax * dt2; P[o + 1] += vy + ay * dt2; P[o + 2] += vz + az * dt2;
      if (pv.v > .02) { const lx = P[o] - hit.x - cloth.position.x, ly = P[o + 1] - hit.y, d2 = lx * lx + ly * ly; if (d2 < .35) P[o + 2] -= (1 - d2 / .35) * pv.v * .05; } }
    for (let it = 0; it < 5; it++) {
      for (let c = 0; c < CN; c++) { const a = ca[c] * 3, b = cb[c] * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-6, diff = (d - cr[c]) / d, pa = ca[c] < GW ? 0 : .5, pb = cb[c] < GW ? 0 : .5, s = pa + pb || 1;
        const fa = pa / s * diff, fb = pb / s * diff; P[a] += dx * fa; P[a + 1] += dy * fa; P[a + 2] += dz * fa; P[b] -= dx * fb; P[b + 1] -= dy * fb; P[b + 2] -= dz * fb; }
      for (let k = GW; k < NP; k++) { const o = k * 3, dx = P[o] - BALL.x, dy = P[o + 1] - BALL.y, dz = P[o + 2] - BALL.z, d = Math.hypot(dx, dy, dz), r = BALL.r + .03;
        if (d < r) { const f = r / d; P[o] = BALL.x + dx * f; P[o + 1] = BALL.y + dy * f; P[o + 2] = BALL.z + dz * f; } if (P[o + 1] < -2.3) P[o + 1] = -2.3; }
    }
  }
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05;
    ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(plane, hit)) hit.set(99, 99, 0);
    step(t, .35 + prog * 1.3 + (Math.sin(t * .4) + 1) * .15); pv.v *= .9;
    posAttr.needsUpdate = true; geo.computeVertexNormals();
    camera.position.set(mx * 1.6, .6 - my * .8, 8.4 - prog * 1.6); camera.lookAt(0, -.1, 0);
    renderer.render(scene, camera);
  });
}).catch(e => console.warn("3D disabled:", e));
