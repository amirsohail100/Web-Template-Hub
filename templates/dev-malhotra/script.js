const tracks = document.querySelectorAll(".track");
tracks.forEach(t => t.addEventListener("click", () => {
  const on = t.classList.contains("on");
  tracks.forEach(x => x.classList.remove("on"));
  if (!on) t.classList.add("on");
  document.getElementById("now").textContent = on ? "Select a track to preview the player." : `Now playing: ${t.dataset.n}`;
}));
// Count up the numbers when they scroll into view
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; io.unobserve(e.target);
  const el = e.target, end = +el.dataset.n, t0 = performance.now();
  const step = t => { const p = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: .6 });
document.querySelectorAll(".stats b").forEach(b => io.observe(b));
document.getElementById("form").addEventListener("submit", e => {
  e.preventDefault();
  document.getElementById("ok").textContent = `Thanks ${e.target.name.value}. Dev will reply within two days.`;
  e.target.reset();
});

/* ---------- 3D: reactive shader core with bloom (three.js) ---------- */
Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const host = document.getElementById("host"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x08080a);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 60); camera.position.z = 8;
  const U = { uT: { value: 0 }, uA: { value: 0 } };
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 7), new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `uniform float uT,uA;varying float vD;varying vec3 vN;
      float h(vec3 p){return sin(p.x*3.+uT)*sin(p.y*3.+uT*1.3)*sin(p.z*3.+uT*.7);}
      void main(){float d=h(position*1.5)*(.22+uA*.6);vD=d;vN=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*d,1.);}`,
    fragmentShader: `varying float vD;varying vec3 vN;
      void main(){float f=pow(1.-abs(vN.z),2.);
        vec3 c=mix(vec3(.04,.015,.015),vec3(1.,.23,.11),smoothstep(-.15,.5,vD)+f*.55);gl_FragColor=vec4(c,1.);}` }));
  const g = new THREE.Group(); g.add(core); scene.add(g);

  const P = 3500, pp = new Float32Array(P * 3);                       // Fibonacci shell of particles
  for (let i = 0; i < P; i++) { const y = 1 - 2 * i / P, r = Math.sqrt(1 - y * y), a = i * 2.39996, R = 2.5 + Math.random() * 1.2;
    pp.set([Math.cos(a) * r * R, y * R, Math.sin(a) * r * R], i * 3); }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pp, 3)),
    new THREE.PointsMaterial({ color: 0xff3b1d, size: .022, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(dust);
  const rings = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(2.3 + i * .38, .007, 8, 220),
    new THREE.MeshBasicMaterial({ color: i === 1 ? 0xf3f1ea : 0xff3b1d, transparent: true, opacity: .55 })); r.rotation.set(1 + i, i * .8, 0); g.add(r); return r; });
  const EQ = 72, eq = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, 1, .05), new THREE.MeshBasicMaterial({ color: 0xff3b1d }), EQ), o = new THREE.Object3D();
  g.add(eq);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 1.1, .6, .12));
  composer.addPass(new OutputPass());
  let mx = 0, my = 0, vis = true, amp = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  new IntersectionObserver(e => vis = e[0].isIntersecting).observe(host);
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix(); g.position.x = w > 900 ? 2.6 : 0; };
  new ResizeObserver(fit).observe(host); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!vis) return;
    const t = calm ? 0 : clock.getElapsedTime(), playing = !!document.querySelector(".track.on");
    amp += ((playing ? 1 : 0) - amp) * .05; U.uT.value = t * (.5 + amp); U.uA.value = amp;
    const beat = playing ? Math.pow(Math.abs(Math.sin(t * 5.2)), 6) : 0;   // fake kick drum while a track is selected
    core.scale.setScalar(1 + beat * .09 + Math.sin(t) * .02);
    for (let i = 0; i < EQ; i++) { const a = i / EQ * Math.PI * 2, len = .12 + (.2 + amp * 1.1) * Math.abs(Math.sin(t * 3 + i * .5) * Math.sin(t * 1.7 + i * .21)) + beat * .25 * amp;
      o.position.set(Math.cos(a) * (3.55 + len / 2), Math.sin(a) * (3.55 + len / 2), 0); o.rotation.z = a - Math.PI / 2; o.scale.set(1, len, 1); o.updateMatrix(); eq.setMatrixAt(i, o.matrix); }
    eq.instanceMatrix.needsUpdate = true;
    dust.rotation.y = t * .06; rings.forEach((r, i) => r.rotation.z += .002 * (i + 1) * (1 + amp * 3));
    g.rotation.y += (mx * .6 - g.rotation.y) * .05; g.rotation.x += (my * .4 - g.rotation.x) * .05;
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
