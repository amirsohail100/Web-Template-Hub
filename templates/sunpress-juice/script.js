const bar = document.getElementById("bar");
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const bounceOut = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };
const KEYS = [[0, [0, .6, 11], [0, .4, 0]], [.15, [0, 1, 10], [0, .5, 0]], [.3, [-3, 2, 9], [0, .8, 0]], [.48, [3, 1, 10], [0, .8, 0]], [.62, [0, 0, 13], [0, -.5, 0]], [.84, [0, -1, 11], [0, -1.8, 0]], [1, [0, 0, 15], [0, -.5, 0]]];
function rig(p, pos, look) { let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], t = ease(seg(p, a[0], b[0]));
  pos.set(lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)); look.set(lerp(a[2][0], b[2][0], t), lerp(a[2][1], b[2][1], t), lerp(a[2][2], b[2][2], t)); }

Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js"), import("three/addons/postprocessing/EffectComposer.js"),
  import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { RoomEnvironment }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xff9d1a);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
  const sun = new THREE.DirectionalLight(0xfff0cc, 3); sun.position.set(4, 6, 6); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xff8a00, .9));

  const BU = { uT: { value: 0 } };
  const burst = new THREE.Mesh(new THREE.PlaneGeometry(70, 45), new THREE.ShaderMaterial({ uniforms: BU,
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float uT;varying vec2 vUv;void main(){vec2 p=vUv-.5;p.x*=1.5;float a=atan(p.y,p.x),r=length(p);float rays=smoothstep(.3,.7,sin(a*10.-uT*.3)*.5+.5);
      vec3 c=mix(vec3(1.,.42,.02),vec3(1.,.72,.12),rays*.8)*(1.1-r*.5);c+=vec3(1.,.9,.5)*smoothstep(.45,0.,r)*.5;gl_FragColor=vec4(c,1.);}` }));
  burst.position.z = -14; scene.add(burst);
  // 220 soft bokeh discs drifting upward
  const KN = 220, bokeh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending }), KN), kd = [], o = new THREE.Object3D();
  for (let i = 0; i < KN; i++) kd.push({ x: (Math.random() - .5) * 30, y: (Math.random() - .5) * 18, z: -2 - Math.random() * 12, s: .3 + Math.random() * 1.4, v: .1 + Math.random() * .3 });
  bokeh.frustumCulled = false; scene.add(bokeh);

  // Orange: dimpled peel in two halves (with pith discs) around a wheel of ten extruded segments
  const dc = document.createElement("canvas"); dc.width = dc.height = 256; const dx = dc.getContext("2d"); dx.fillStyle = "#999"; dx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 2 + Math.random() * 3, g = dx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "#333"); g.addColorStop(1, "rgba(153,153,153,0)"); dx.fillStyle = g; dx.fillRect(x - r, y - r, r * 2, r * 2); }
  const bump = new THREE.CanvasTexture(dc); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(4, 2);
  const peelMat = new THREE.MeshPhysicalMaterial({ color: 0xff8a00, roughness: .5, bumpMap: bump, bumpScale: 2.2, clearcoat: .25, side: THREE.DoubleSide });
  const pithMat = new THREE.MeshStandardMaterial({ color: 0xffeab0, roughness: .9, side: THREE.DoubleSide });
  const half = flip => { const g = new THREE.Group(), h = new THREE.Mesh(new THREE.SphereGeometry(1.5, 64, 48, 0, Math.PI), peelMat), d = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), pithMat); g.add(h, d); if (flip) g.rotation.y = Math.PI; return g; };
  const orange = new THREE.Group(), halfA = new THREE.Group(), halfB = new THREE.Group(); halfA.add(half(false)); halfB.add(half(true)); orange.add(halfA, halfB);
  const lune = new THREE.Shape(); lune.moveTo(0, .15); lune.quadraticCurveTo(.62, .8, 0, 1.45); lune.quadraticCurveTo(-.62, .8, 0, .15);
  const luneGeo = new THREE.ExtrudeGeometry(lune, { depth: .5, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 3, curveSegments: 18 }); luneGeo.translate(0, 0, -.25);
  const pulp = new THREE.MeshPhysicalMaterial({ color: 0xffa31a, emissive: 0xff6a00, emissiveIntensity: .25, roughness: .3, clearcoat: 1 });
  const lunes = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(luneGeo, pulp); orange.add(m); return m; });
  const rind = new THREE.Mesh(new THREE.TorusGeometry(1.5, .07, 16, 96), peelMat); rind.scale.z = 3; orange.add(rind);
  scene.add(orange);

  // 2,600 juice droplets: launched while the slice bursts, each on its own ballistic arc driven by scroll progress
  const DN = 2600, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xff9a14, roughness: .06, clearcoat: 1, emissive: 0xff7a00, emissiveIntensity: .35 }), DN), dd = [];
  for (let i = 0; i < DN; i++) { const a = Math.random() * 6.283, r = Math.random() * 1.4; dd.push({ tl: .28 + Math.random() * .34, ox: Math.cos(a) * r, oy: Math.sin(a) * r, vx: Math.cos(a) * (2 + Math.random() * 4), vy: Math.sin(a) * (2 + Math.random() * 4) + 1 + Math.random() * 2, vz: 1 + Math.random() * 4, s: .05 + Math.random() * .08 }); }
  drops.frustumCulled = false; scene.add(drops);

  // Glass with clipped liquid, flowing stream, and a ring of orbiting orange slices at the end
  const glass = new THREE.Group(), GH = 2.8, gmat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: .15, roughness: .03, ior: 1.5, side: THREE.DoubleSide });
  const gbase = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .2, 64), gmat); gbase.position.y = -1.5; glass.add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, .85, 3, 64, 1, true), gmat), gbase);
  const LU = { uL: { value: -1.4 } };
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(1.04, .82, GH, 48), new THREE.ShaderMaterial({ uniforms: LU, side: THREE.DoubleSide,
    vertexShader: `varying float vY;varying vec3 vN,vW;void main(){vY=position.y;vN=normalize(mat3(modelMatrix)*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `uniform float uL;varying float vY;varying vec3 vN,vW;void main(){if(vY>uL)discard;vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-abs(dot(normalize(vN),V)),2.);
      vec3 c=mix(vec3(1.,.42,.02),vec3(1.,.68,.12),smoothstep(-1.4,uL,vY));c+=vec3(1.,.8,.4)*fr*.6;gl_FragColor=vec4(c,1.);}` }));
  const surf = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffb830, roughness: .4 })); glass.add(liquid, surf);
  glass.scale.setScalar(.9); glass.position.set(0, -2.9, 0); scene.add(glass);
  const SU = { uT: { value: 0 }, uA: { value: 0 } };
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 1, 12, 1, true), new THREE.ShaderMaterial({ uniforms: SU, transparent: true, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float uT,uA;varying vec2 vUv;void main(){float s=sin(vUv.y*40.-uT*10.)*.5+.5;vec3 c=mix(vec3(1.,.45,.02),vec3(1.,.8,.3),s);gl_FragColor=vec4(c,uA);}` })); scene.add(stream);
  const sc = document.createElement("canvas"); sc.width = sc.height = 256; const sx = sc.getContext("2d"); sx.fillStyle = "#ffe9b0"; sx.beginPath(); sx.arc(128, 128, 120, 0, 6.283); sx.fill(); sx.fillStyle = "#ff9a14"; sx.beginPath(); sx.arc(128, 128, 108, 0, 6.283); sx.fill();
  sx.strokeStyle = "#ffe9b0"; sx.lineWidth = 7; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; sx.beginPath(); sx.moveTo(128, 128); sx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); sx.stroke(); }
  const SLN = 26, slices = new THREE.InstancedMesh(new THREE.CircleGeometry(.6, 40), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, side: THREE.DoubleSide }), SLN); slices.frustumCulled = false; scene.add(slices);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .35, .6, .9)); composer.addPass(new OutputPass());
  let mx = 0; addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(), look = new THREE.Vector3(); let last = 0;
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(), dt = Math.min(.05, t - last) || .016; last = t; prog += (target - prog) * .05; const p = prog; BU.uT.value = t; SU.uT.value = t; bar.style.transform = `scaleX(${p})`;
    // Act 1: the orange rolls in from the right and bounces to a stop
    const roll = ease(seg(p, 0, .15)); orange.position.set(8 * (1 - roll), .6 + Math.abs(Math.sin(roll * 9)) * (1 - roll) * .8 + Math.sin(t) * .05, 0); orange.rotation.set(0, 0, -8 * (1 - roll) / 1.5);
    // Act 2: the peel splits open
    const open = ease(seg(p, .15, .3)), gone = 1 - ease(seg(p, .5, .6));
    halfA.position.set(-3.4 * open, 2.2 * open, 3.5 * open); halfA.rotation.set(-1.2 * open, .8 * open, 0); halfB.position.set(3.4 * open, -2 * open, -3 * open); halfB.rotation.set(1 * open, -.7 * open, 0);
    halfA.scale.setScalar(Math.max(.001, gone)); halfB.scale.setScalar(Math.max(.001, gone)); rind.scale.set(Math.max(.001, gone), Math.max(.001, gone), 3 * Math.max(.001, gone));
    // Act 3: segments burst outward, then get pulled into the press and squeezed
    const ex = ease(seg(p, .3, .48)), pull = ease(seg(p, .5, .66)), squeeze = ease(seg(p, .6, .76));
    lunes.forEach((m, i) => { const a = i / 10 * 6.283, D = 3.2 * ex, bx = Math.cos(a) * D, by = Math.sin(a) * D + .4 * ex;
      m.position.set(lerp(bx, 0, pull), lerp(by, 2.3, pull), ex * (1 - pull) * 1.2); m.rotation.set(ex * Math.sin(i + t) * .5, ex * Math.cos(i) * .5, a - Math.PI / 2 + ex * Math.sin(t + i) * .3);
      m.scale.setScalar(Math.max(.001, (1 - .9 * squeeze) * (p > .76 ? 0 : 1))); m.visible = p < .77; });
    for (let i = 0; i < DN; i++) { const d = dd[i], tau = (p - d.tl) * 14, on = tau > 0 && tau < 2.2;
      o.position.set(d.ox + d.vx * tau, d.oy + .6 + d.vy * tau - 1.6 * tau * tau, d.vz * tau); o.rotation.set(0, 0, 0); o.scale.setScalar(on ? d.s * (1 - tau / 2.2) : .0001); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); }
    drops.instanceMatrix.needsUpdate = true;
    // Act 4: juice runs from the press into the glass
    const lv = ease(seg(p, .6, .84)), ly = -1.4 + lv * 2.6; LU.uL.value = ly; const gy = glass.position.y, surfaceY = gy + ly * .9;
    surf.position.y = ly; const rr = lerp(.82, 1.04, (ly + 1.4) / GH) - .02; surf.scale.set(rr, 1, rr); surf.visible = lv > .01;
    const top = 1.9, L = Math.max(.01, top - surfaceY); stream.scale.y = L; stream.position.set(0, surfaceY + L / 2, 0); SU.uA.value = seg(p, .58, .62) * (1 - seg(p, .8, .84)); stream.visible = SU.uA.value > .01;
    // Act 5: ring of orange slices orbits the full glass
    const sv = ease(seg(p, .84, .95)); for (let i = 0; i < SLN; i++) { const a = i / SLN * 6.283 + t * .25, r = 4.2 + Math.sin(i * 1.7) * .5;
      o.position.set(Math.cos(a) * r, -1 + Math.sin(a * 2 + i) * .9, Math.sin(a) * r * .5 - 1); o.rotation.set(0, 0, t * .3 + i); o.scale.setScalar(Math.max(.001, sv * (.6 + (i % 4) * .2))); o.updateMatrix(); slices.setMatrixAt(i, o.matrix); }
    slices.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < KN; i++) { const k = kd[i]; k.y += k.v * dt; if (k.y > 10) k.y = -10; o.position.set(k.x, k.y, k.z); o.rotation.set(0, 0, 0); o.scale.setScalar(k.s); o.updateMatrix(); bokeh.setMatrixAt(i, o.matrix); } bokeh.instanceMatrix.needsUpdate = true;
    rig(p, camera.position, look); camera.position.x += mx * 1.2; camera.lookAt(look);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
