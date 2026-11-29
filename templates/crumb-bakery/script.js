const header = document.querySelector("header");
addEventListener("scroll", () => header.classList.toggle("stuck", scrollY > 10), { passive: true });
document.getElementById("tabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll("#items article").forEach(a => a.hidden = b.dataset.c !== "all" && a.dataset.c !== b.dataset.c);
});

/* ---------- 3D: procedural sourdough loaf (three.js) ---------- */
import("three").then(THREE => {
  const host = document.getElementById("host"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .1, 50);
  camera.position.set(0, 2.8, 7.4); camera.lookAt(0, .15, 0);
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x7a5430, 1.5));
  const sun = new THREE.DirectionalLight(0xffd9a0, 3.4); sun.position.set(3, 6, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(sun);

  // Loaf: a sphere pushed around with layered noise, scored with slashes, vertex-coloured like a real crust
  const g = new THREE.SphereGeometry(1, 160, 110), p = g.attributes.position, col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone();
    let r = 1 + .045 * Math.sin(n.x * 9 + n.z * 4) * Math.sin(n.y * 7 + n.x * 3) + .02 * Math.sin(n.z * 23 + n.x * 17);
    const t = Math.abs(((n.x + .5 * n.z) * 2.2 + 10) % 1 - .5);
    const cut = n.y > .1 ? Math.max(0, 1 - t / .13) * Math.min(1, (n.y - .1) * 3) : 0;
    r -= .09 * cut; v.multiplyScalar(r);
    p.setXYZ(i, v.x * 1.6, v.y * .85, v.z * .95);
    c.setHSL(.075 + .02 * cut, .62, .2 + .2 * Math.max(0, n.y) + .32 * cut + .03 * Math.sin(n.x * 31));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const loaf = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }));
  loaf.castShadow = true; loaf.position.y = .6;
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.4, .2, 2.9), new THREE.MeshStandardMaterial({ color: 0xb9894f, roughness: .6 }));
  board.position.y = -.35; board.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(loaf, board); scene.add(grp);

  // Drifting flour
  const N = 1100, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) pos.set([(Math.random() - .5) * 8, Math.random() * 5 - 1, (Math.random() - .5) * 6], i * 3);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ color: 0xfff6e6, size: .035, transparent: true, opacity: .8, depthWrite: false }));
  scene.add(dust);

  let mx = 0, my = 0, vis = true;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  new IntersectionObserver(e => vis = e[0].isIntersecting).observe(host);
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(host); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!vis) return;
    const t = calm ? 0 : clock.getElapsedTime();
    grp.rotation.y += ((t * .25 + mx * 1.2 + scrollY * .002) - grp.rotation.y) * .06;
    grp.rotation.x += (my * .25 - grp.rotation.x) * .06; grp.position.y = Math.sin(t * .9) * .08;
    for (let i = 0; i < N; i++) { pos[i * 3 + 1] -= .003; pos[i * 3] += Math.sin(t + i) * .0008; if (pos[i * 3 + 1] < -1) pos[i * 3 + 1] = 4; }
    dust.geometry.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  });
}).catch(e => console.warn("3D disabled:", e));
