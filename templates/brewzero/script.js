const flavours = [["Classic", "#e8b27a"], ["Vanilla", "#f2e3a1"], ["Mocha", "#b5764a"], ["Coconut", "#8fd3c2"]];
const box = document.getElementById("flavours"), root = document.documentElement;
box.innerHTML = flavours.map(([n, c], i) => `<button type="button" style="--c:${c}" aria-pressed="${i === 0}"><i></i>${n}</button>`).join("");
function pick(i) {
  const [name, color] = flavours[i];
  root.style.setProperty("--a", color);
  dispatchEvent(new CustomEvent("flavour", { detail: { name, color } }));
  document.getElementById("cName").textContent = name;
  box.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", k === i));
}
box.addEventListener("click", e => { const b = e.target.closest("button"); if (b) pick([...box.children].indexOf(b)); });

/* ---------- 3D: physically-based can (three.js) ---------- */
Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js")]).then(([THREE, { RoomEnvironment }]) => {
  const canvas = document.getElementById("gl"), host = canvas.parentElement, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 50); camera.position.set(0, .2, 10);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(3, 4, 5); scene.add(sun);
  const glow = new THREE.PointLight(0xe8b27a, 45, 12); glow.position.set(-3, 1, 3); scene.add(glow);

  const prof = [[0, -1.9], [.7, -1.9], [.8, -1.82], [.9, -1.6], [.9, 1.6], [.82, 1.8], [.74, 1.86], [.72, 1.92], [0, 1.92]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshPhysicalMaterial({ color: flavours[0][1], metalness: 1, roughness: .28, clearcoat: .6, clearcoatRoughness: .2 }));
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 400; const cx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(.915, .915, 2.2, 96, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: .45, metalness: .2 }));
  label.rotation.y = Math.PI;                                           // seam at the back, label faces the viewer
  const drawLabel = (name, color) => {
    cx.fillStyle = "#14110f"; cx.fillRect(0, 0, 1024, 400); cx.fillStyle = color; cx.fillRect(0, 300, 1024, 100); cx.fillRect(0, 0, 1024, 24);
    cx.fillStyle = "#fff"; cx.textAlign = "center";
    cx.font = "88px Galada, cursive"; cx.fillText("Brew Zero", 512, 120);
    cx.font = "900 112px Outfit, sans-serif"; cx.fillText(name.toUpperCase(), 512, 245);
    cx.fillStyle = "#14110f"; cx.font = "700 46px Outfit, sans-serif"; cx.fillText("COLD BREW  ·  0g SUGAR", 512, 368);
    tex.needsUpdate = true; };
  drawLabel(flavours[0][0], flavours[0][1]); document.fonts.ready.then(() => drawLabel(flavours[0][0], flavours[0][1]));
  const lid = new THREE.Mesh(new THREE.TorusGeometry(.6, .04, 16, 64), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: .25 }));
  lid.rotation.x = Math.PI / 2; lid.position.y = 1.9;
  const tab = new THREE.Mesh(new THREE.BoxGeometry(.32, .03, .5), lid.material); tab.position.set(0, 1.93, .05);
  const can = new THREE.Group(); can.add(body, label, lid, tab); scene.add(can);

  // Condensation droplets stuck to the metal
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, metalness: 0, transparent: true, opacity: .55 }), 170), o = new THREE.Object3D();
  for (let i = 0; i < 170; i++) { const a = Math.random() * 6.283, y = -1.6 + Math.random() * 3.1, s = .02 + Math.random() * .03;
    o.position.set(Math.sin(a) * .93, y, Math.cos(a) * .93); o.lookAt(Math.sin(a) * 3, y, Math.cos(a) * 3); o.scale.set(s, s * 1.3, s * .5); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); }
  can.add(drops);

  // Coffee beans orbiting the can
  const bean = new THREE.InstancedMesh(new THREE.SphereGeometry(.18, 24, 16), new THREE.MeshStandardMaterial({ color: 0x4a2a17, roughness: .45 }), 22);
  const bd = Array.from({ length: 22 }, () => ({ r: 2.1 + Math.random() * 1.6, a: Math.random() * 6.283, s: .15 + Math.random() * .3, y: (Math.random() - .5) * 4, ph: Math.random() * 6, sc: .7 + Math.random() * .6 }));
  scene.add(bean);
  const BN = 260, bp = new Float32Array(BN * 3);
  for (let i = 0; i < BN; i++) bp.set([(Math.random() - .5) * 7, (Math.random() - .5) * 6, (Math.random() - .5) * 3], i * 3);
  const bubbles = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(bp, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: .05, transparent: true, opacity: .45, depthWrite: false }));
  scene.add(bubbles);
  const sc = document.createElement("canvas"); sc.width = sc.height = 128; const sx = sc.getContext("2d"), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,.6)"); gr.addColorStop(1, "rgba(0,0,0,0)"); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -2.35; scene.add(shadow);

  const target = new THREE.Color(flavours[0][1]);
  addEventListener("flavour", e => { target.set(e.detail.color); glow.color.set(e.detail.color); drawLabel(e.detail.name, e.detail.color); });
  let mx = 0, my = 0, vis = true;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  new IntersectionObserver(e => vis = e[0].isIntersecting).observe(host);
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(host); fit();
  const clock = new THREE.Clock(), d = new THREE.Object3D();
  renderer.setAnimationLoop(() => {
    if (!vis) return; const t = calm ? 0 : clock.getElapsedTime();
    body.material.color.lerp(target, .08);
    can.rotation.y += ((t * .45 + mx * 1.4) - can.rotation.y) * .08; can.rotation.x += (my * .25 + .08 - can.rotation.x) * .06; can.position.y = Math.sin(t * .9) * .12;
    bd.forEach((b, i) => { const a = b.a + t * b.s; d.position.set(Math.cos(a) * b.r, b.y + Math.sin(t + b.ph) * .25, Math.sin(a) * b.r * .6 - 1);
      d.rotation.set(t * b.s + b.ph, t * .7, b.ph); d.scale.set(b.sc, b.sc * .62, b.sc * .8); d.updateMatrix(); bean.setMatrixAt(i, d.matrix); });
    bean.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < BN; i++) { bp[i * 3 + 1] += .006; if (bp[i * 3 + 1] > 3) bp[i * 3 + 1] = -3; }
    bubbles.geometry.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  });
}).catch(e => console.warn("3D disabled:", e));
