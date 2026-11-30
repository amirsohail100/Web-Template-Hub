const MODES = [
  { name: "Understand", text: "Reads your documents, tickets and data, then explains what is going on in plain language." },
  { name: "Create", text: "Drafts reports, designs and code from a short brief, and refines them as you give feedback." },
  { name: "Reason", text: "Works through multi-step problems and shows each step so you can check the logic." },
  { name: "Act", text: "Carries out tasks across your tools, asking before anything that cannot be undone." }
];
const tabs = document.getElementById("tabs");
tabs.innerHTML = MODES.map((m, i) => `<button type="button" role="tab" data-i="${i}" aria-selected="${i === 0}" class="${i === 0 ? "on" : ""}">${m.name}</button>`).join("");
function pick(i) {
  tabs.querySelectorAll("button").forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", k === i); });
  document.getElementById("mName").textContent = MODES[i].name; document.getElementById("mText").textContent = MODES[i].text;
  dispatchEvent(new CustomEvent("shape", { detail: i }));
}
tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) pick(+b.dataset.i); });
pick(0);
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05030f);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);

  // NEW TECHNIQUE: morph targets stored as vertex attributes. Every point has a "from" and a "to" position;
  // the GPU blends them, so changing shape costs nothing on the CPU per frame.
  const N = 120000, R = 2.2, v = new THREE.Vector3(), rnd = () => Math.random() * 2 - 1;
  const gen = f => { const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { f(i); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; } return a; };
  const targets = [
    gen(() => v.randomDirection().multiplyScalar(R)),                                                       // sphere
    gen(() => { const t = Math.random() * 6.2832, k = 2 + Math.cos(3 * t);                                  // trefoil-style knot
      v.set(k * Math.cos(2 * t), k * Math.sin(2 * t), Math.sin(3 * t)).multiplyScalar(.62).add(new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(.12)); }),
    gen(() => { v.set(rnd(), rnd(), rnd()); v.setComponent(Math.floor(Math.random() * 3), Math.random() < .5 ? -1 : 1); v.multiplyScalar(1.7); }), // cube shell
    gen(i => { const u = Math.random(), y = (u - .5) * 4.6, a = u * Math.PI * 6, s = i % 3;                  // double helix with rungs
      if (s < 2) v.set(Math.cos(a + s * Math.PI) * 1.1, y, Math.sin(a + s * Math.PI) * 1.1).add(new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(.05));
      else { const w = 1 - 2 * Math.random(); v.set(Math.cos(a) * 1.1 * w, y, Math.sin(a) * 1.1 * w); } })
  ];
  const A = new THREE.BufferAttribute(targets[0].slice(), 3), B = new THREE.BufferAttribute(targets[0].slice(), 3), aR = new Float32Array(N);
  for (let i = 0; i < N; i++) aR[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", A); geo.setAttribute("aB", B); geo.setAttribute("aR", new THREE.BufferAttribute(aR, 1));
  const U = { uMix: { value: 1 }, uT: { value: 0 }, uPx: { value: 16 * renderer.getPixelRatio() } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aB;attribute float aR;uniform float uMix,uT,uPx;varying float vR;
      void main(){float e=smoothstep(0.,1.,uMix),k=sin(e*3.14159);vec3 p=mix(position,aB,e);
        p+=vec3(sin(p.y*2.+uT+aR*6.),sin(p.z*2.+uT*1.2+aR*5.),sin(p.x*2.+uT*.8+aR*7.))*k*1.4*(.4+aR);       // turbulence peaks mid-morph
        p+=vec3(sin(uT*.7+aR*20.),cos(uT*.6+aR*17.),sin(uT*.5+aR*13.))*.015;                                  // idle shimmer
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=(1.2+aR*1.6)*uPx/-mv.z;vR=aR;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vR;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
      gl_FragColor=vec4(mix(vec3(.65,.55,1.),vec3(.37,.9,1.),vR)*1.2,(1.-d*2.)*.55);}` }));
  scene.add(pts);
  let cur = 0;
  addEventListener("shape", e => { const i = e.detail; if (i === cur) return;
    A.array.set(B.array); A.needsUpdate = true; B.array.set(targets[i]); B.needsUpdate = true; cur = i; U.uMix.value = 0; });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .9, .6, .1)); composer.addPass(new OutputPass());
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); pts.position.x = innerWidth > 900 ? -2.2 : 0; U.uPx.value = 16 * renderer.getPixelRatio(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(); let last = 0;
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(), dt = Math.min(.05, t - last); last = t; prog += (target - prog) * .05;
    U.uT.value = t; U.uMix.value = Math.min(1, U.uMix.value + dt / 1.8);
    pts.rotation.y = t * .12 + mx * .8 + prog * 3; pts.rotation.x = my * .4; camera.position.set(0, 0, 8 - prog * 1.5);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
