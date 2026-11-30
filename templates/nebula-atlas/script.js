const bar = document.getElementById("bar"), pct = document.getElementById("pct");
let target = 0, prog = 0;
const upd = () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; };
addEventListener("scroll", upd, { passive: true }); upd();

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const camera = new THREE.PerspectiveCamera(55, 1, .05, 600);

  // 70,000 stars on four spiral arms. Colour runs from warm core to blue rim; the vertex shader spins them at different speeds.
  const N = 70000, R = 14, arms = 4, spin = 1.15;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), aR = new Float32Array(N), aS = new Float32Array(N);
  const inner = new THREE.Color(0xffb27a), outer = new THREE.Color(0x5a7bff), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const r = Math.pow(Math.random(), 1.7) * R, a = (i % arms) / arms * Math.PI * 2 + r * spin;
    const j = () => Math.pow(Math.random(), 3) * (Math.random() < .5 ? 1 : -1) * (.35 + r * .12);
    pos.set([Math.cos(a) * r + j(), j() * .5 * (1.2 - r / R * .6), Math.sin(a) * r + j()], i * 3);
    c.copy(inner).lerp(outer, Math.min(1, r / R * 1.1)); col.set([c.r, c.g, c.b], i * 3); aR[i] = r; aS[i] = .5 + Math.random() * 1.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("aC", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aR", new THREE.BufferAttribute(aR, 1)); geo.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
  const U = { uT: { value: 0 }, uPx: { value: 30 * renderer.getPixelRatio() } };
  const galaxy = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT,uPx;attribute float aR,aS;attribute vec3 aC;varying vec3 vC;
      void main(){vec3 p=position;float th=uT*.25/(aR*.25+1.);float cs=cos(th),sn=sin(th);p.xz=mat2(cs,-sn,sn,cs)*p.xz;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=min(aS*uPx/-mv.z,42.);gl_Position=projectionMatrix*mv;vC=aC;}`,
    fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=pow(1.-d*2.,2.);gl_FragColor=vec4(vC*a*1.5,a);}` }));
  scene.add(galaxy);

  // Distant background stars + a soft core glow
  const S = 9000, sp = new Float32Array(S * 3), v = new THREE.Vector3();
  for (let i = 0; i < S; i++) { v.randomDirection().multiplyScalar(160 + Math.random() * 200); sp.set([v.x, v.y, v.z], i * 3); }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)),
    new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: .8 })));
  const gc = document.createElement("canvas"); gc.width = gc.height = 128; const gx = gc.getContext("2d"), gg = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gg.addColorStop(0, "rgba(255,200,150,1)"); gg.addColorStop(.3, "rgba(255,150,90,.35)"); gg.addColorStop(1, "rgba(255,120,60,0)"); gx.fillStyle = gg; gx.fillRect(0, 0, 128, 128);
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3)),
    new THREE.PointsMaterial({ map: new THREE.CanvasTexture(gc), size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 1, .7, .05));
  composer.addPass(new OutputPass());
  const path = new THREE.CatmullRomCurve3([[0, 9, 22], [6, 5, 13], [3, 1.8, 6], [0, .6, 1.5], [-3, .3, -5], [-8, 3, -11], [-14, 7, -8]].map(a => new THREE.Vector3(...a)));
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(), pos3 = new THREE.Vector3(), ahead = new THREE.Vector3(), look = new THREE.Vector3(), origin = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    prog += (target - prog) * .05; U.uT.value = calm ? 0 : clock.getElapsedTime();
    path.getPoint(prog, pos3); ahead.copy(pos3).addScaledVector(path.getTangent(prog), 5);
    look.lerpVectors(origin, ahead, Math.min(1, prog * 3));
    camera.position.copy(pos3).add(new THREE.Vector3(mx * 1.2, -my * .8, 0)); camera.lookAt(look);
    bar.style.transform = `scaleY(${prog})`; pct.textContent = Math.round(prog * 100) + "%";
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
