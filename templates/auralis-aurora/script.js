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

Promise.all([import("three"), import("three/addons/misc/GPUComputationRenderer.js"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { GPUComputationRenderer }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  const PR = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(PR);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02050c);
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 400);

  // NEW TECHNIQUE: GPGPU particle system. Position and velocity of all 262,144 particles live in float textures and are updated on the GPU every frame.
  // Velocity steers toward a curl-noise flow field (which is divergence-free, so it swirls like real plasma), plus the cursor as a swirling attractor.
  const SIZE = 512, N = SIZE * SIZE, gpu = new GPUComputationRenderer(SIZE, SIZE, renderer);
  const pt = gpu.createTexture(), vt = gpu.createTexture(), d = pt.image.data;
  for (let i = 0; i < d.length; i += 4) { const x = (Math.random() - .5) * 80; d[i] = x; d[i + 1] = 6 + Math.random() * 30; d[i + 2] = -20 + Math.sin(x * .08) * 8 + (Math.random() - .5) * 6; d[i + 3] = Math.random(); }
  const NOISE = `float hash3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    vec3 F(vec3 p){return vec3(noise(p),noise(p+vec3(31.4,17.1,5.2)),noise(p+vec3(71.7,9.3,41.9)));}
    vec3 curl(vec3 p){float e=.1;vec3 dx=F(p+vec3(e,0.,0.))-F(p-vec3(e,0.,0.)),dy=F(p+vec3(0.,e,0.))-F(p-vec3(0.,e,0.)),dz=F(p+vec3(0.,0.,e))-F(p-vec3(0.,0.,e));return vec3(dy.z-dz.y,dz.x-dx.z,dx.y-dy.x)/(2.*e);}
    float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
  const posVar = gpu.addVariable("texturePosition", `${NOISE}uniform float uDt,uT;
    void main(){vec2 uv=gl_FragCoord.xy/resolution.xy;vec4 p=texture2D(texturePosition,uv);vec4 v=texture2D(textureVelocity,uv);
      p.xyz+=v.xyz*uDt;p.w-=uDt*(.08+hash2(uv)*.06);
      if(p.w<=0.){float r=hash2(uv+uT),r2=hash2(uv.yx+uT*1.7),x=(r-.5)*80.;p=vec4(x,6.+r2*3.,-20.+sin(x*.08)*8.+(hash2(uv*3.1+uT)-.5)*6.,1.);}
      gl_FragColor=p;}`, pt);
  const velVar = gpu.addVariable("textureVelocity", `${NOISE}uniform float uDt,uT,uPow;uniform vec3 uMouse;
    void main(){vec2 uv=gl_FragCoord.xy/resolution.xy;vec3 p=texture2D(texturePosition,uv).xyz,v=texture2D(textureVelocity,uv).xyz;
      vec3 c=curl(p*.045+vec3(0.,uT*.04,0.));vec3 tg=vec3(c.x*2.2,3.2+c.y*1.2,c.z*.9);v=mix(v,tg,.05);
      vec3 dd=uMouse-p;float k=uPow*exp(-dot(dd,dd)*.004);v+=(normalize(dd+vec3(.001))*.6+normalize(cross(vec3(0.,0.,1.),dd)+vec3(.001))*.8)*k*uDt*8.;
      gl_FragColor=vec4(v,1.);}`, vt);
  gpu.setVariableDependencies(posVar, [posVar, velVar]); gpu.setVariableDependencies(velVar, [posVar, velVar]);
  Object.assign(posVar.material.uniforms, { uDt: { value: 0 }, uT: { value: 0 } }); Object.assign(velVar.material.uniforms, { uDt: { value: 0 }, uT: { value: 0 }, uPow: { value: 1 }, uMouse: { value: new THREE.Vector3(0, 20, -20) } });
  const err = gpu.init(); if (err !== null) throw new Error(err);

  // Render them as additive points, coloured by height (green -> cyan -> violet) and faded by age
  const uvs = new Float32Array(N * 2); for (let i = 0; i < N; i++) { uvs[i * 2] = (i % SIZE + .5) / SIZE; uvs[i * 2 + 1] = (Math.floor(i / SIZE) + .5) / SIZE; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute("aUv", new THREE.BufferAttribute(uvs, 2));
  const PU = { uPos: { value: null }, uPx: { value: 90 * renderer.getPixelRatio() }, uA: { value: 1 } }, PU2 = { uPos: PU.uPos, uPx: PU.uPx, uA: { value: .22 } };
  const mkMat = u => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform sampler2D uPos;uniform float uPx;attribute vec2 aUv;varying float vA;varying vec3 vC;
      void main(){vec4 pd=texture2D(uPos,aUv);vec3 p=pd.xyz;float h=clamp((p.y-6.)/30.,0.,1.);
        vC=mix(vec3(.1,1.,.5),vec3(.1,.75,1.),h);vC=mix(vC,vec3(.75,.25,1.),smoothstep(.7,1.,h));vA=smoothstep(0.,.15,pd.w)*smoothstep(1.,.55,pd.w);
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=min(uPx/-mv.z,14.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uA;varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC*1.5,(1.-d*2.)*vA*.35*uA);}` });
  const sky = new THREE.Points(g, mkMat(PU)), mirror = new THREE.Points(g, mkMat(PU2)); mirror.scale.y = -1; sky.frustumCulled = mirror.frustumCulled = false; mirror.renderOrder = -1; scene.add(sky, mirror);
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(400, 300).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x02060d, transparent: true, opacity: .8, depthWrite: false })); lake.renderOrder = -2; scene.add(lake);
  [[-70, 0x04070f, 14, 1], [-55, 0x060a14, 9, 2.7]].forEach(([z, col, h, sd]) => { const sh = new THREE.Shape(); sh.moveTo(-200, -2);
    for (let x = -200; x <= 200; x += 5) sh.lineTo(x, h * (.5 + .5 * Math.sin(x * .03 + sd) * Math.sin(x * .071 + sd * 2) + .25 * Math.sin(x * .17 + sd))); sh.lineTo(200, -2); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col })); m.position.z = z; scene.add(m); });
  const SN = 7000, sp = new Float32Array(SN * 3), v3 = new THREE.Vector3(); for (let i = 0; i < SN; i++) { v3.randomDirection(); v3.y = Math.abs(v3.y) * .9 + .05; v3.multiplyScalar(300); sp.set([v3.x, v3.y, v3.z], i * 3); }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xdfeaff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: .8 })));

  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .9, .6, .12)); composer.addPass(new OutputPass());
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), 20), hit = new THREE.Vector3(0, 20, -20); let mx = 0;
  addEventListener("pointermove", e => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); mx = ndc.x; });
  const KEYS = [[0, [0, 5, 30], [0, 16, -20]], [.3, [0, 4, 20], [0, 20, -22]], [.6, [-8, 3, 12], [0, 24, -25]], [1, [0, 8, 26], [0, 18, -20]]];
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); PU.uPx.value = 90 * renderer.getPixelRatio(); };
  addEventListener("resize", fit); fit();
  const gov = governor(pr => { renderer.setPixelRatio(pr); fit(); }, PR), clock = new THREE.Clock(), look = new THREE.Vector3(); let last = 0;
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(), dt = Math.min(.05, t - last) || .016; last = t; prog += (target - prog) * .05; if (bar) bar.style.transform = `scaleX(${prog})`;
    rig(KEYS, prog, camera.position, look); camera.position.x += mx * 3; camera.lookAt(look);
    ray.setFromCamera(ndc, camera); ray.ray.intersectPlane(pl, hit); velVar.material.uniforms.uMouse.value.copy(hit);
    posVar.material.uniforms.uDt.value = velVar.material.uniforms.uDt.value = dt; posVar.material.uniforms.uT.value = velVar.material.uniforms.uT.value = t;
    gpu.compute(); PU.uPos.value = gpu.getCurrentRenderTarget(posVar).texture;
    gov(); composer.render(); ready();
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
