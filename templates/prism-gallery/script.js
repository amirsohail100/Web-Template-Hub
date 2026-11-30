const EXH = [
  { name: "Refraction", p: 2, q: 3, color: 0x7cf7ff, css: "#7cf7ff", text: "A single knot of cast glass that splits white light into its colours as you move." },
  { name: "Spectrum", p: 3, q: 5, color: 0xff7ad9, css: "#ff7ad9", text: "A denser knot that folds the room into pink and violet bands." },
  { name: "Still water", p: 1, q: 3, color: 0xa8ff9a, css: "#a8ff9a", text: "A loop of green glass, as calm and clear as a pool at night." }
];
const tabs = document.getElementById("tabs");
tabs.innerHTML = EXH.map((x, i) => `<button type="button" role="tab" data-i="${i}" aria-selected="${i === 0}" class="${i === 0 ? "on" : ""}">${x.name}</button>`).join("");
function show(i) {
  tabs.querySelectorAll("button").forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", k === i); });
  document.getElementById("xName").textContent = EXH[i].name; document.getElementById("xName").style.color = EXH[i].css;
  document.getElementById("xDesc").textContent = EXH[i].text; dispatchEvent(new CustomEvent("exhibit", { detail: i }));
}
tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(+b.dataset.i); });
show(0);

Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js"), import("three/addons/postprocessing/EffectComposer.js"),
  import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/ShaderPass.js"),
  import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { RoomEnvironment }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0a14);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 60); camera.position.z = 7;

  // Real glass: transmission + thickness + iridescence. It refracts whatever is behind it, so we hang 110 bright shapes back there.
  const glass = (color, dist) => new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 1.4, roughness: .03, ior: 1.45, iridescence: 1, iridescenceIOR: 1.4,
    iridescenceThicknessRange: [200, 700], clearcoat: 1, attenuationColor: new THREE.Color(color), attenuationDistance: dist, envMapIntensity: 1.4 });
  const knotMat = glass(EXH[0].color, 2.5);
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.1, .36, 360, 64, 2, 3), knotMat);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.55, 64, 48), glass(0xffc27a, 3)); orb.position.set(2.6, .9, .6);
  const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 1), glass(0xb18cff, 2)); gem.position.set(-2.7, -.8, .4);
  const hero = new THREE.Group(); hero.add(knot, orb, gem); scene.add(hero);

  const blobs = Array.from({ length: 110 }, (_, i) => {
    const m = new THREE.Mesh(i % 2 ? new THREE.IcosahedronGeometry(.28, 1) : new THREE.SphereGeometry(.24, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(Math.random(), .9, .55).multiplyScalar(2.2) }));
    const d = { m, r: 2.6 + Math.random() * 3.6, a: Math.random() * 6.283, y: (Math.random() - .5) * 5, s: .1 + Math.random() * .25, z: -1 - Math.random() * 3 }; scene.add(m); return d; });
  const l1 = new THREE.PointLight(0xff4de1, 40, 20); l1.position.set(-4, 3, 4); const l2 = new THREE.PointLight(0x4de8ff, 40, 20); l2.position.set(4, -2, 4); scene.add(l1, l2);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .7, .6, .6));
  const chroma = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uAmt: { value: .004 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uAmt;varying vec2 vUv;
      void main(){vec2 d=vUv-.5;float r=dot(d,d);vec2 o=d*(r*4.+.15)*uAmt*10.;
        vec4 c=vec4(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b,1.);c.rgb*=1.-r*.9;gl_FragColor=c;}` });
  composer.addPass(chroma); composer.addPass(new OutputPass());

  let mx = 0, my = 0, vx = 0, last = [0, 0];
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; vx += Math.hypot(mx - last[0], my - last[1]); last = [mx, my]; });
  const goal = new THREE.Color(EXH[0].color);
  addEventListener("exhibit", e => { const x = EXH[e.detail]; goal.set(x.color);
    knot.geometry.dispose(); knot.geometry = new THREE.TorusKnotGeometry(1.1, .36, 360, 64, x.p, x.q); });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); hero.position.x = innerWidth > 900 ? 2.3 : 0; hero.scale.setScalar(innerWidth > 900 ? 1 : .75); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime();
    knot.rotation.set(t * .2 + my * 1.2, t * .3 + mx * 1.6, 0); orb.position.y = .9 + Math.sin(t) * .25; gem.rotation.set(t * .5, t * .4, 0);
    knotMat.attenuationColor.lerp(goal, .05);
    blobs.forEach(b => { const a = b.a + t * b.s; b.m.position.set(Math.cos(a) * b.r, b.y + Math.sin(t * .6 + b.a) * .4, b.z + Math.sin(a) * 1.4); b.m.rotation.set(a, a * .7, 0); });
    scrollY > 0 && (camera.position.y = -scrollY * .0008);
    vx *= .92; chroma.uniforms.uAmt.value += ((.004 + Math.min(vx, 1) * .012) - chroma.uniforms.uAmt.value) * .1;
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
