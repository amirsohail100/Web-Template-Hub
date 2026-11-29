const savings = [18, 24, 12, 31, 27, 36];            // in thousands, oldest first
const months = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const cats = [["Rent", 25000, 25000], ["Groceries", 9200, 12000], ["Travel", 11800, 10000], ["Eating out", 5400, 8000], ["Subscriptions", 2100, 3000]];
const goals = [["Emergency fund", 240000, 300000], ["Laptop", 62000, 95000], ["Goa trip", 38000, 40000]];
const inr = n => "₹" + n.toLocaleString("en-IN");
const $ = id => document.getElementById(id);
let range = 6;

function bars() {
  const s = savings.slice(-range), m = months.slice(-range), max = Math.max(...s);
  $("bars").innerHTML = s.map((v, i) => `<div><i style="height:0" data-h="${v / max * 85}%"></i>₹${v}k<span>${m[i]}</span></div>`).join("");
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll(".bars i").forEach(i => i.style.height = i.dataset.h)));
}
const rows = (data, hotWhenOver) => data.map(([n, v, cap]) => {
  const p = Math.min(100, v / cap * 100);
  return `<li class="${hotWhenOver && v > cap ? "hot" : ""}"><span>${n}</span><div class="t"><i style="width:${p}%"></i></div><em>${inr(v)}</em></li>`; }).join("");

$("bal").textContent = inr(486200); $("inc").textContent = inr(92000); $("out").textContent = inr(53500);
$("cats").innerHTML = rows(cats, true); $("goalList").innerHTML = rows(goals, false);
bars();

$("nav").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#nav button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === b.dataset.v));
  $("title").textContent = b.textContent; });
$("range").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#range button").forEach(x => x.classList.toggle("on", x === b)); range = +b.dataset.m; bars(); });

/* ---------- 3D: savings landscape with bloom (three.js) ---------- */
Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const host = $("host"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: $("gl"), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d1020); scene.fog = new THREE.Fog(0x0d1020, 10, 24);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 60); camera.position.set(0, 4.4, 9.5);
  scene.add(new THREE.AmbientLight(0x8fa0ff, .7));
  const key = new THREE.PointLight(0x7cf7d4, 70, 30); key.position.set(3, 6, 5); scene.add(key);
  const world = new THREE.Group(); scene.add(world);
  const grid = new THREE.GridHelper(18, 36, 0x7cf7d4, 0x1d2a46); grid.material.transparent = true; grid.material.opacity = .4; world.add(grid);

  const mint = new THREE.MeshStandardMaterial({ color: 0x7cf7d4, emissive: 0x7cf7d4, emissiveIntensity: .6, roughness: .35, metalness: .3 });
  const hot = mint.clone(); hot.color.set(0xff6b8a); hot.emissive.set(0xff6b8a);
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const bars = savings.map(() => { const b = new THREE.Mesh(geo, mint); b.scale.set(.9, .001, .9); world.add(b); return { m: b, h: 0, x: 0 }; });
  const rods = cats.map(([, val, cap], i) => { const b = new THREE.Mesh(geo, val > cap ? hot : mint);
    b.position.set((i - 2) * 1.7, 0, -3.2); b.scale.set(.5, .001, .5); world.add(b); return { m: b, h: Math.min(val / cap, 1.3) * 2.2 }; });
  const layout = () => { const s = savings.slice(-range), max = Math.max(...s), k = s.length;
    bars.forEach((b, i) => { const j = i - (savings.length - k); b.h = j >= 0 ? s[j] / max * 4 : 0; b.x = (j - (k - 1) / 2) * 1.6; }); };
  layout(); $("range").addEventListener("click", layout);          // existing handler already updated `range`

  const N = 700, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) sp.set([(Math.random() - .5) * 24, Math.random() * 9, Math.random() * -12 + 4], i * 3);
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)),
    new THREE.PointsMaterial({ color: 0x7cf7d4, size: .045, transparent: true, opacity: .7 })));

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .9, .55, .15));
  composer.addPass(new OutputPass());
  let mx = 0, vis = true;
  host.addEventListener("pointermove", e => { mx = (e.offsetX / host.clientWidth - .5); });
  new IntersectionObserver(e => vis = e[0].isIntersecting).observe(host);
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(host); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!vis) return; const t = calm ? 0 : clock.getElapsedTime();
    bars.forEach(b => { b.m.scale.y += (Math.max(.001, b.h) - b.m.scale.y) * .08; b.m.position.x += (b.x - b.m.position.x) * .1; b.m.visible = b.m.scale.y > .03; });
    rods.forEach(r => r.m.scale.y += (r.h - r.m.scale.y) * .05);
    world.rotation.y = Math.sin(t * .3) * .22 + mx * .6; camera.lookAt(0, 1.3, 0);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
