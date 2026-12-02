/* shared polish: scroll progress, camera rig, reveal-on-scroll, loader, adaptive resolution */
const bar = document.getElementById("bar");
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
function rig(keys, p, pos, look) { let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = ease(seg(p, a[0], b[0]));
  pos.set(lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)); look.set(lerp(a[2][0], b[2][0], t), lerp(a[2][1], b[2][1], t), lerp(a[2][2], b[2][2], t)); }
let isReady = false; const ready = () => { if (!isReady) { isReady = true; document.body.classList.add("ready"); } }; setTimeout(ready, 7000);
const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add("in")), { threshold: .2 });
document.querySelectorAll(".panel,article,.stats div,.cta,.hero>*").forEach((el, i) => { el.classList.add("rv"); el.style.setProperty("--d", i % 4); io.observe(el); });
// Adaptive quality: if frames get slow, drop the render resolution a little; if there is headroom, raise it again.
function governor(apply, start) { let ema = 16, last = performance.now(), cool = 90, pr = start; const max = start;
  return () => { const n = performance.now(), d = Math.min(100, n - last); last = n; ema += (d - ema) * .06; if (--cool > 0) return;
    if (ema > 27 && pr > .55) { pr = Math.max(.55, pr - .15); apply(pr); cool = 60; } else if (ema < 15 && pr < max) { pr = Math.min(max, pr + .1); apply(pr); cool = 120; } }; }

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  const PR = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(PR);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02040a);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 400);
  const NOISE = `float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec3(7.1);a*=.5;}return s;}`;
  const SU = { uSun: { value: new THREE.Vector3(1, .25, .5).normalize() }, uT: { value: 0 } };
  const vert = r => `varying vec3 vP,vN,vW;void main(){vP=position/${r};vN=normalize(mat3(modelMatrix)*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
  const earthGroup = new THREE.Group(); scene.add(earthGroup);
  // A whole planet from noise: continents, ice caps, ocean glint, day/night terminator and city lights on the dark side
  earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(2, 128, 96), new THREE.ShaderMaterial({ uniforms: SU, vertexShader: vert("2."),
    fragmentShader: `${NOISE}uniform vec3 uSun;varying vec3 vP,vN,vW;
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSun);float h=fbm(vP*2.1+3.),land=smoothstep(.5,.525,h);
        vec3 ocean=mix(vec3(.01,.06,.18),vec3(.03,.22,.42),fbm(vP*7.));vec3 lc=mix(vec3(.1,.3,.08),vec3(.45,.37,.24),smoothstep(.52,.75,h));lc=mix(lc,vec3(.9),smoothstep(.84,.9,abs(vP.y)));
        vec3 surf=mix(ocean,lc,land);float ndl=dot(N,L),day=smoothstep(-.08,.25,ndl);vec3 c=surf*(day*1.15+.02);
        float city=step(.8,hash(floor(vP*140.)))*land*(1.-smoothstep(-.12,.02,ndl))*smoothstep(0.,.2,fbm(vP*9.)-.1);c+=vec3(1.,.72,.35)*city*2.2;
        c+=vec3(.8,.9,1.)*pow(max(dot(reflect(-L,N),V),0.),50.)*(1.-land)*day*.6;gl_FragColor=vec4(c,1.);}` })));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(2.035, 96, 64), new THREE.ShaderMaterial({ uniforms: SU, vertexShader: vert("2.035"), transparent: true, depthWrite: false,
    fragmentShader: `${NOISE}uniform vec3 uSun;uniform float uT;varying vec3 vP,vN,vW;
      void main(){float cl=smoothstep(.5,.72,fbm(vP*3.2+vec3(uT*.01,0.,0.)));float day=smoothstep(-.1,.3,dot(normalize(vN),normalize(uSun)));gl_FragColor=vec4(vec3(1.)*(day*1.05+.05),cl*(.25+.7*day));}` }));
  earthGroup.add(clouds);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(2.24, 96, 64), new THREE.ShaderMaterial({ uniforms: SU, vertexShader: vert("1."), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    fragmentShader: `uniform vec3 uSun;varying vec3 vP,vN,vW;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uSun);float f=pow(1.-max(dot(N,V),0.),2.5),sd=dot(N,L);
      vec3 col=mix(vec3(1.,.45,.15),vec3(.25,.55,1.),smoothstep(-.1,.45,sd));gl_FragColor=vec4(col*f*(.12+smoothstep(-.35,.35,sd)*1.1),f);}` })));

  // 600 satellites on 24 orbital planes, joined into a mesh (each links to its neighbour in the same orbit and the same slot in the next one)
  const NO = 24, NS = 25, NT = NO * NS, orb = [], satR = new Float32Array(NT), sat = new Float32Array(NT * 3);
  for (let j = 0; j < NO; j++) { const inc = .2 + j / NO * 2.6, raan = j * 2.39996, r = 2.45 + (j % 3) * .16, n = new THREE.Vector3(Math.sin(inc) * Math.cos(raan), Math.cos(inc), Math.sin(inc) * Math.sin(raan));
    const u = new THREE.Vector3().crossVectors(n, new THREE.Vector3(.3, 1, .2)).normalize(), w = new THREE.Vector3().crossVectors(n, u); orb.push({ r, u, w, om: .32 / Math.pow(r, 1.5) * (j % 2 ? 1 : -1) }); for (let k = 0; k < NS; k++) satR[j * NS + k] = r; }
  const sats = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .012, .06), new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 2, 3) }), NT); sats.frustumCulled = false; scene.add(sats);
  const lp = new Float32Array(NT * 4 * 3), lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
  const links = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(.15, .6, 1), transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })); links.frustumCulled = false; scene.add(links);
  // Ground stations on the surface, each beaming up to whichever satellite is highest above its horizon
  const ST = [[28.6, 77.2], [51.5, -.1], [35.7, 139.7], [-33.9, 151.2], [40.7, -74], [-1.3, 36.8]], stations = ST.map(([la, lo]) => { la *= Math.PI / 180; lo *= Math.PI / 180;
    const m = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, .4) })); m.position.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)).multiplyScalar(2.015); earthGroup.add(m);
    const bg = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)), beam = new THREE.Line(bg, new THREE.LineBasicMaterial({ color: new THREE.Color(3, 1.6, .5), transparent: true, opacity: .9 })); beam.frustumCulled = false; scene.add(beam); return { m, bg, beam }; });
  const SN = 8000, sp = new Float32Array(SN * 3), v3 = new THREE.Vector3(); for (let i = 0; i < SN; i++) { v3.randomDirection().multiplyScalar(120 + Math.random() * 200); sp.set([v3.x, v3.y, v3.z], i * 3); }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xdfeaff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: .8 })));

  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .8, .55, .25)); composer.addPass(new OutputPass());
  const KEYS = [[0, [0, 1, 13], [0, 0, 0]], [.2, [6, 3, 9], [0, 0, 0]], [.4, [0, 5, 6.5], [0, 0, 0]], [.6, [-4, 1, 5], [0, 0, 0]], [.8, [2.2, .9, 3.4], [0, 0, 0]], [1, [0, 1.5, 12], [0, 0, 0]]];
  let mx = 0; addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const gov = governor(pr => { renderer.setPixelRatio(pr); fit(); }, PR), clock = new THREE.Clock(), look = new THREE.Vector3(), m4 = new THREE.Matrix4(), wp = new THREE.Vector3(), dir = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; if (bar) bar.style.transform = `scaleX(${prog})`; SU.uT.value = t;
    const sa = t * .04 + prog * 1.2; SU.uSun.value.set(Math.cos(sa), .25, Math.sin(sa)).normalize(); earthGroup.rotation.y = t * .05 + prog * .8; clouds.rotation.y = t * .006;
    for (let j = 0; j < NO; j++) { const o = orb[j]; for (let k = 0; k < NS; k++) { const th = k / NS * 6.28318 + t * o.om, c = Math.cos(th) * o.r, s = Math.sin(th) * o.r, i = j * NS + k;
      sat[i * 3] = o.u.x * c + o.w.x * s; sat[i * 3 + 1] = o.u.y * c + o.w.y * s; sat[i * 3 + 2] = o.u.z * c + o.w.z * s; sats.setMatrixAt(i, m4.makeTranslation(sat[i * 3], sat[i * 3 + 1], sat[i * 3 + 2])); } }
    sats.instanceMatrix.needsUpdate = true;
    for (let j = 0, q = 0; j < NO; j++) for (let k = 0; k < NS; k++) { const a = (j * NS + k) * 3, b1 = (j * NS + (k + 1) % NS) * 3, b2 = (((j + 1) % NO) * NS + k) * 3;
      for (let c = 0; c < 3; c++) lp[q++] = sat[a + c]; for (let c = 0; c < 3; c++) lp[q++] = sat[b1 + c]; for (let c = 0; c < 3; c++) lp[q++] = sat[a + c]; for (let c = 0; c < 3; c++) lp[q++] = sat[b2 + c]; }
    lg.attributes.position.needsUpdate = true;
    earthGroup.updateMatrixWorld();
    stations.forEach(st => { st.m.getWorldPosition(wp); dir.copy(wp).normalize(); let best = -1, bd = .35; for (let i = 0; i < NT; i++) { const d = (dir.x * sat[i * 3] + dir.y * sat[i * 3 + 1] + dir.z * sat[i * 3 + 2]) / satR[i]; if (d > bd) { bd = d; best = i; } }
      const a = st.bg.attributes.position.array; if (best < 0) { st.beam.visible = false; return; } st.beam.visible = true; a[0] = wp.x; a[1] = wp.y; a[2] = wp.z; a[3] = sat[best * 3]; a[4] = sat[best * 3 + 1]; a[5] = sat[best * 3 + 2]; st.bg.attributes.position.needsUpdate = true;
      st.m.scale.setScalar(1 + .4 * Math.sin(t * 3 + wp.x * 5)); });
    rig(KEYS, prog, camera.position, look); camera.position.x += mx * 1.5; camera.lookAt(look);
    gov(); composer.render(); ready();
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
