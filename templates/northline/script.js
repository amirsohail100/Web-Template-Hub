const items = document.querySelectorAll("#list li");
function select(li) {
  items.forEach(x => x.classList.toggle("on", x === li));
  document.getElementById("text").textContent = li.dataset.t;
  document.getElementById("year").textContent = li.dataset.y;
}
items.forEach(li => { li.tabIndex = 0;
  li.addEventListener("mouseenter", () => select(li));
  li.addEventListener("focus", () => select(li));
  li.addEventListener("click", () => select(li)); });

/* ---------- 3D: procedural massing model (three.js) ---------- */
import("three").then(THREE => {
  const host = document.querySelector(".hero"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 90);
  scene.fog = new THREE.Fog(0xf2f2ee, 14, 36);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8c8c0, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 2.8); sun.position.set(8, 14, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 50 }); scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const grid = new THREE.GridHelper(40, 40, 0x0a0a0a, 0xc9c9c2); grid.position.y = .01; scene.add(grid);

  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const list = [];
  for (let gx = -6; gx <= 6; gx++) for (let gz = -6; gz <= 6; gz++) {
    const d = Math.hypot(gx, gz); if (d > 7 || rnd() > .62) continue;
    list.push({ x: gx * 1.5 + (rnd() - .5) * .3, z: gz * 1.5 + (rnd() - .5) * .3, w: .8 + rnd() * .5, d: .8 + rnd() * .5, h: .4 + Math.pow(rnd(), 2) * 5.5 * (1 - d / 8) });
  }
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85 }), list.length);
  boxes.castShadow = boxes.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(), s = new THREE.Vector3();
  const base = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)).attributes.position, lines = [];
  list.forEach((b, i) => {
    boxes.setMatrixAt(i, m.compose(e.set(b.x, b.h / 2, b.z), q, s.set(b.w, b.h, b.d)));
    boxes.setColorAt(i, new THREE.Color(i % 11 === 0 ? 0x1b3dd9 : 0xffffff));
    for (let k = 0; k < base.count; k++) lines.push(base.getX(k) * b.w + b.x, base.getY(k) * b.h + b.h / 2, base.getZ(k) * b.d + b.z);
  });
  const edges = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)),
    new THREE.LineBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: .5 }));
  const city = new THREE.Group(); city.add(boxes, edges); scene.add(city);

  let mx = 0, my = 0, vis = true;
  addEventListener("pointermove", ev => { mx = ev.clientX / innerWidth - .5; my = ev.clientY / innerHeight - .5; });
  new IntersectionObserver(en => vis = en[0].isIntersecting).observe(host);
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.setViewOffset(w, h, w > 820 ? -w * .2 : 0, 0, w, h); camera.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(host); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!vis) return;
    const t = calm ? 9 : clock.getElapsedTime(), k = Math.min(1, t / 2.4), ease = 1 - Math.pow(1 - k, 4);
    city.scale.y = Math.max(.001, ease);                                  // the city grows out of the ground
    const a = t * .07 + mx * .9, r = 13.5, y = Math.min(12, 6.5 - my * 3 + scrollY * .004);
    camera.position.set(Math.sin(a) * r, y, Math.cos(a) * r); camera.lookAt(0, 1.2, 0);
    renderer.render(scene, camera);
  });
}).catch(err => console.warn("3D disabled:", err));
