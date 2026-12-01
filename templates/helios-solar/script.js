let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });
const clockEl = document.getElementById("clock"), kwEl = document.getElementById("kw");

Promise.all([import("three"), import("three/addons/objects/Sky.js"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { Sky }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .55;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, .5, 12000);

  // NEW TECHNIQUE: physically based atmosphere (Sky addon). Two copies: one to look at, one to bake a live reflection map for the panels.
  const mkSky = () => { const s = new Sky(); s.scale.setScalar(4000); const u = s.material.uniforms; u.turbidity.value = 7; u.rayleigh.value = 2.2; u.mieCoefficient.value = .005; u.mieDirectionalG.value = .8; return s; };
  const sky = mkSky(), skyEnv = mkSky(), envScene = new THREE.Scene(); scene.add(sky); envScene.add(skyEnv);
  const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
  const updateEnv = () => { const rt = pmrem.fromScene(envScene); scene.environment = rt.texture; if (envRT) envRT.dispose(); envRT = rt; };

  const sunV = new THREE.Vector3();
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 600 }); sun.shadow.bias = -.0004; sun.target.position.set(0, 0, -20); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x9bbcff, 0x8a6a40, .3); scene.add(hemi);

  // Dunes, flatter around the farm
  const dune = (x, z) => { const r = Math.hypot(x, z), a = .2 + .8 * Math.min(1, Math.max(0, (r - 50) / 150));
    return (3.2 * Math.sin(x * .03 + Math.sin(z * .02) * 2) * Math.cos(z * .025) + 1.4 * Math.sin(x * .09 + z * .05)) * a; };
  const tg = new THREE.PlaneGeometry(700, 700, 260, 260).rotateX(-Math.PI / 2), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) tp.setY(i, dune(tp.getX(i), tp.getZ(i))); tg.computeVertexNormals();
  const ground = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0xd9b47a, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);

  // 1,152 panels (one instanced draw) that tilt east-west to follow the sun
  const COLS = 24, ROWS = 48, list = [];
  for (let i = 0; i < COLS; i++) { if (i === 11 || i === 12) continue; for (let j = 0; j < ROWS; j++) { const x = (i - 11.5) * 5, z = (j - 30) * 4; list.push([x, dune(x, z) + 1.3, z]); } }
  const PN = list.length, panels = new THREE.InstancedMesh(new THREE.BoxGeometry(3, .08, 1.8), new THREE.MeshStandardMaterial({ color: 0x0c1c38, metalness: .85, roughness: .18, envMapIntensity: 1.6 }), PN);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .06, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0x8a8f99, metalness: .6, roughness: .5 }), PN);
  const o = new THREE.Object3D(); panels.castShadow = panels.receiveShadow = true; posts.castShadow = true; panels.frustumCulled = false;
  list.forEach(([x, y, z], i) => { o.position.set(x, y - .65, z); o.rotation.set(0, 0, 0); o.updateMatrix(); posts.setMatrixAt(i, o.matrix); }); scene.add(panels, posts);

  const SN = 3000, sp = new Float32Array(SN * 3), tv = new THREE.Vector3();
  for (let i = 0; i < SN; i++) { tv.randomDirection(); tv.y = Math.abs(tv.y); tv.multiplyScalar(3500); sp.set([tv.x, tv.y, tv.z], i * 3); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })); scene.add(stars);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .35, .6, .9)); composer.addPass(new OutputPass());
  let mx = 0, frame = 0, sunTint = new THREE.Color();
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .04;
    // Time of day follows scroll: night, dawn, noon, dusk, night
    const elev = -9 + 78 * Math.sin(prog * Math.PI), az = 100 + prog * 160;
    sunV.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(az));
    sky.material.uniforms.sunPosition.value.copy(sunV); skyEnv.material.uniforms.sunPosition.value.copy(sunV);
    sun.position.copy(sunV).multiplyScalar(250); sun.intensity = 3.5 * ss(-2, 12, elev); sun.color.copy(sunTint.set(0xffa860).lerp(new THREE.Color(0xffffff), ss(2, 30, elev)));
    hemi.intensity = .12 + .5 * ss(-6, 20, elev); stars.material.opacity = 1 - ss(-9, 2, elev) * 1; stars.material.opacity = Math.max(0, 1 - ss(-9, 1, elev) - (elev > 1 ? 1 : 0));
    if (frame++ % 20 === 0) updateEnv();
    const tilt = elev < 0 ? 0 : Math.max(-1, Math.min(1, Math.atan2(sunV.x, Math.max(sunV.y, .05))));
    for (let i = 0; i < PN; i++) { o.position.set(list[i][0], list[i][1], list[i][2]); o.rotation.set(0, 0, -tilt); o.updateMatrix(); panels.setMatrixAt(i, o.matrix); }
    panels.instanceMatrix.needsUpdate = true;
    const z = 60 - prog * 110;
    camera.position.set(mx * 6, 6 + Math.sin(t * .2) * .5, z); camera.lookAt(mx * 2, 3.5, z - 40);
    const hrs = 4.5 + prog * 15; clockEl.textContent = String(Math.floor(hrs)).padStart(2, "0") + ":" + String(Math.floor(hrs % 1 * 60)).padStart(2, "0");
    kwEl.textContent = Math.round(Math.max(0, Math.sin(THREE.MathUtils.degToRad(elev))) * PN * .4).toLocaleString("en-IN") + " kW";
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
