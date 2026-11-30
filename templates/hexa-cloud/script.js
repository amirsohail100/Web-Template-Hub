let mode = "idle";
const status = document.getElementById("status");
const MSG = { idle: "Cluster idle. 7,056 nodes healthy.", load: "Peak load. Autoscaler is adding capacity.", failover: "Failover. Traffic is rerouting around failed nodes." };
document.getElementById("modes").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#modes button").forEach(x => x.classList.toggle("on", x === b)); mode = b.dataset.m; status.textContent = MSG[mode]; });
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.getElementById("gl");
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x04060f); scene.fog = new THREE.Fog(0x04060f, 22, 62);
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 120);
  scene.add(new THREE.AmbientLight(0x6070ff, 1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(5, 10, 5); scene.add(sun);
  const l1 = new THREE.PointLight(0x4de8ff, 320, 40); l1.position.set(-12, 6, 0); const l2 = new THREE.PointLight(0xff4de1, 320, 40); l2.position.set(12, 6, 0); scene.add(l1, l2);

  // 84 x 84 = 7,056 hexagonal prisms in one draw call, resized and recoloured every frame on the CPU
  const COLS = 84, ROWS = 84, DX = .624, DZ = .54, N = COLS * ROWS;
  const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(.34, .34, 1, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .45, metalness: .25 }), N);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); inst.frustumCulled = false;
  const px = new Float32Array(N), pz = new Float32Array(N), o = new THREE.Object3D(), c = new THREE.Color();
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const k = j * COLS + i; px[k] = (i + (j & 1) * .5 - COLS / 2) * DX; pz[k] = (j - ROWS / 2) * DZ; inst.setColorAt(k, c.setRGB(0, 0, 0)); }
  inst.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(inst);

  // 300 glowing data packets flying along the grid lanes
  const PK = 300, pk = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial(), PK); pk.frustumCulled = false;
  const pd = Array.from({ length: PK }, (_, i) => { pk.setColorAt(i, c.setRGB(1.5, 3, 3)); return { ax: i % 2, lane: (Math.random() - .5) * 44, p: (Math.random() - .5) * 52, s: 3 + Math.random() * 6, y: 1.2 + Math.random() * 2.2 }; });
  scene.add(pk);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(0, 0, 999);
  addEventListener("pointermove", e => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); });
  const rip = [], spawn = (x, z, t) => { rip.push({ x, z, t0: t }); if (rip.length > 6) rip.shift(); };
  let T = 0; canvas.parentElement.addEventListener("click", e => { if (e.target.closest("a,button,.seg")) return; spawn(hit.x, hit.z, T); });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .85, .5, .55));
  composer.addPass(new OutputPass());
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(); let nextAuto = 0;
  renderer.setAnimationLoop(() => {
    const t = T = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05;
    camera.position.set(Math.sin(t * .05) * 3 + ndc.x * 2, 16 - prog * 8, 20 - prog * 6 + Math.cos(t * .05) * 2); camera.lookAt(0, 0, -2 - prog * 8);
    ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(plane, hit)) hit.set(0, 0, 999);
    if (mode === "failover" && t > nextAuto) { spawn((Math.random() - .5) * 40, (Math.random() - .5) * 30, t); nextAuto = t + 1.1; }
    const wv = mode === "load" ? .55 : mode === "failover" ? .2 : .12, spk = mode === "load" ? 1.8 : 0;
    for (let k = 0; k < N; k++) {
      const x = px[k], z = pz[k], dx = x - hit.x, dz = z - hit.z;
      let h = .1 + wv * (Math.sin(x * .45 + t * 1.1) * Math.cos(z * .4 + t * .9) * .5 + .5) + 1.8 * Math.exp(-(dx * dx + dz * dz) * .25);
      if (spk) h += Math.pow(Math.max(0, Math.sin(x * 1.7 + t * 3) * Math.sin(z * 1.9 - t * 2.4)), 3) * spk;
      for (let r = 0; r < rip.length; r++) { const age = t - rip[r].t0; if (age > 3) continue; const d = Math.hypot(x - rip[r].x, z - rip[r].z) - age * 6; h += 2.2 * Math.exp(-d * d * 1.2) * (1 - age / 3); }
      o.position.set(x, 0, z); o.scale.set(1, h, 1); o.updateMatrix(); inst.setMatrixAt(k, o.matrix);
      c.setHSL((.52 + Math.min(h, 3) * .1) % 1, .85, Math.min(.55, .07 + h * .16)).multiplyScalar(1 + Math.min(h, 3) * .9); inst.setColorAt(k, c);
    }
    inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
    for (let i = 0; i < PK; i++) { const p = pd[i]; p.p += p.s * .016; if (p.p > 26) p.p = -26;
      o.position.set(p.ax ? p.lane : p.p, p.y, p.ax ? p.p : p.lane); o.scale.setScalar(1); o.rotation.set(0, 0, 0); o.updateMatrix(); pk.setMatrixAt(i, o.matrix); }
    pk.instanceMatrix.needsUpdate = true;
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
