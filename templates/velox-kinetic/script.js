const spdEl = document.getElementById("spd");
Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/AfterimagePass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/ShaderPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { AfterimagePass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x040404);
  const camera = new THREE.PerspectiveCamera(62, 1, .1, 400);
  const lime = new THREE.Color(1.6, 2, .4), hot = new THREE.Color(2.2, .5, .1), white = new THREE.Color(2, 2, 2);

  // 90 glowing rings that rush toward the camera and recycle at the far end
  const RN = 90, GAP = 4.5, LEN = RN * GAP, rings = new THREE.InstancedMesh(new THREE.TorusGeometry(7, .06, 8, 96), new THREE.MeshBasicMaterial(), RN), o = new THREE.Object3D();
  for (let i = 0; i < RN; i++) rings.setColorAt(i, i % 5 === 0 ? hot : lime);
  rings.frustumCulled = false; scene.add(rings);
  const rz = Array.from({ length: RN }, (_, i) => -i * GAP);

  // 2,600 speed streaks. Their length grows with speed.
  const SN = 2600, streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(.025, .025, 1), new THREE.MeshBasicMaterial(), SN), sd = [];
  for (let i = 0; i < SN; i++) { const a = Math.random() * 6.283, r = 2.5 + Math.random() * 9; sd.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -Math.random() * LEN }); streaks.setColorAt(i, i % 7 === 0 ? hot : i % 3 === 0 ? white : lime); }
  streaks.frustumCulled = false; scene.add(streaks);

  // The "core": a wireframe icosahedron around a glowing dodecahedron. Its spin leaves long trails.
  const core = new THREE.Group();
  core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), new THREE.MeshBasicMaterial({ color: lime, wireframe: true })),
           new THREE.Mesh(new THREE.DodecahedronGeometry(.8), new THREE.MeshBasicMaterial({ color: hot })));
  core.position.z = -11; scene.add(core);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // NEW TECHNIQUE: AfterimagePass keeps the previous frame and fades it, so anything that moves leaves a motion trail
  const after = new AfterimagePass(.84); composer.addPass(after);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .8, .5, .5));
  const chroma = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uAmt: { value: .002 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uAmt;varying vec2 vUv;
      void main(){vec2 d=vUv-.5;float r=dot(d,d);vec2 o=d*(r*4.+.1)*uAmt*10.;
        vec4 c=vec4(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b,1.);c.rgb*=1.-r*.8;gl_FragColor=c;}` });
  composer.addPass(chroma); composer.addPass(new OutputPass());

  let mx = 0, speed = 18, lastY = scrollY, sv = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(); let last = 0;
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(), dt = Math.min(.05, t - last) || .016; last = t;
    // NEW TECHNIQUE: scroll velocity drives the whole scene (speed, field of view, streak length, colour fringing)
    const dy = Math.abs(scrollY - lastY); lastY = scrollY; sv += (dy - sv) * .15;
    speed += ((calm ? 18 : 18 + Math.min(70, sv * 3.5)) - speed) * .08;
    camera.fov = 62 + (speed - 18) * .45; camera.updateProjectionMatrix(); camera.rotation.z = -mx * .25;
    chroma.uniforms.uAmt.value = .002 + (speed - 18) / 70 * .012; spdEl.textContent = Math.round(speed * 3.2);
    for (let i = 0; i < RN; i++) { rz[i] += speed * dt; if (rz[i] > 5) rz[i] -= LEN; o.position.set(0, 0, rz[i]); o.rotation.set(0, 0, i * .15 + t * .2); o.scale.setScalar(1); o.updateMatrix(); rings.setMatrixAt(i, o.matrix); }
    rings.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < SN; i++) { const s = sd[i]; s.z += speed * 1.3 * dt; if (s.z > 5) s.z -= LEN; o.position.set(s.x, s.y, s.z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 2 + speed * .2); o.updateMatrix(); streaks.setMatrixAt(i, o.matrix); }
    streaks.instanceMatrix.needsUpdate = true;
    core.rotation.set(t * (.6 + speed * .02), t * (.9 + speed * .03), 0); core.position.x = Math.sin(t * .8) * 1.2;
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
