const bar = document.getElementById("bar");
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (p, a, b) => clamp((p - a) / (b - a)), ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const bounceOut = t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };
// Camera keyframes: [progress, position, look-at]. Interpolated with easing between each pair.
const KEYS = [[0, [0, 1.5, 10], [0, 0, 0]], [.12, [0, 1, 8], [0, .5, 0]], [.25, [3, 2.5, 6.5], [0, 1, 0]], [.4, [-4, 1, 6], [0, 1.2, 0]], [.5, [0, 0, 11], [0, 0, 0]], [.7, [3.5, .5, 7.5], [2.8, 0, 0]], [.82, [1, 2, 9], [1, 0, 0]], [1, [0, .5, 13], [0, 0, 0]]];
function rig(p, pos, look) { let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], t = ease(seg(p, a[0], b[0]));
  pos.set(lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)); look.set(lerp(a[2][0], b[2][0], t), lerp(a[2][1], b[2][1], t), lerp(a[2][2], b[2][2], t)); }

Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js"), import("three/addons/geometries/RoundedBoxGeometry.js"), import("three/addons/postprocessing/EffectComposer.js"),
  import("three/addons/postprocessing/RenderPass.js"), import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { RoomEnvironment }, { RoundedBoxGeometry }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x240409);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 6); scene.add(key);
  const rimR = new THREE.PointLight(0xff3040, 90, 25); rimR.position.set(-5, 2, -3); const rimW = new THREE.PointLight(0xffffff, 45, 25); rimW.position.set(5, 3, -2); scene.add(rimR, rimW);

  // Retro sunburst poster behind everything
  const BU = { uT: { value: 0 } };
  const burst = new THREE.Mesh(new THREE.PlaneGeometry(70, 45), new THREE.ShaderMaterial({ uniforms: BU,
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float uT;varying vec2 vUv;void main(){vec2 p=vUv-.5;p.x*=1.5;float a=atan(p.y,p.x),r=length(p);
      float rays=smoothstep(.35,.65,sin(a*12.+uT*.25)*.5+.5);vec3 c=mix(vec3(.2,.01,.03),vec3(.55,.03,.08),rays*.7)*(1.15-r*1.3);c+=vec3(1.,.2,.15)*smoothstep(.4,0.,r)*.5;gl_FragColor=vec4(c,1.);}` }));
  burst.position.z = -14; scene.add(burst);

  // The can: lathe body, canvas label, pull tab, condensation
  const prof = [[0, -1.9], [.7, -1.9], [.8, -1.82], [.9, -1.6], [.9, 1.6], [.82, 1.8], [.74, 1.86], [.72, 1.92], [0, 1.92]].map(([x, y]) => new THREE.Vector2(x, y));
  const can = new THREE.Group();
  can.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshPhysicalMaterial({ color: 0xd4141f, metalness: 1, roughness: .3, clearcoat: 1, clearcoatRoughness: .15, envMapIntensity: 1.2 })));
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 400; const cx = cv.getContext("2d"), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const drawLabel = () => { cx.fillStyle = "#d4141f"; cx.fillRect(0, 0, 1024, 400); cx.fillStyle = "#fff6ee"; cx.beginPath(); cx.moveTo(0, 270); cx.bezierCurveTo(250, 190, 500, 370, 1024, 240); cx.lineTo(1024, 300); cx.bezierCurveTo(500, 430, 250, 250, 0, 330); cx.fill();
    cx.textAlign = "center"; cx.fillStyle = "#fff6ee"; cx.font = "150px 'Lilita One', Impact, sans-serif"; cx.fillText("Fizzo", 512, 190); cx.font = "600 40px Poppins, sans-serif"; cx.fillText("ICE COLD COLA", 512, 360); tex.needsUpdate = true; };
  drawLabel(); document.fonts.ready.then(drawLabel);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(.915, .915, 2.2, 96, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: .4, metalness: .25 })); label.rotation.y = Math.PI; can.add(label);
  const silver = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: .25 });
  const lid = new THREE.Mesh(new THREE.TorusGeometry(.6, .04, 16, 64), silver); lid.rotation.x = Math.PI / 2; lid.position.y = 1.9; can.add(lid);
  const tabPivot = new THREE.Group(); tabPivot.position.set(0, 1.94, -.3); const tab = new THREE.Mesh(new THREE.BoxGeometry(.32, .03, .55), silver); tab.position.z = .3; tabPivot.add(tab); can.add(tabPivot);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transparent: true, opacity: .55 }), 200), o = new THREE.Object3D();
  for (let i = 0; i < 200; i++) { const a = Math.random() * 6.283, y = -1.6 + Math.random() * 3.1, s = .02 + Math.random() * .03;
    o.position.set(Math.sin(a) * .93, y, Math.cos(a) * .93); o.lookAt(Math.sin(a) * 3, y, Math.cos(a) * 3); o.scale.set(s, s * 1.3, s * .5); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); }
  can.add(drops); scene.add(can);

  // 30,000 fizz particles, flying on ballistic arcs worked out entirely in the vertex shader.
  // Because position depends only on a "spray time" uniform, scrolling backwards un-fizzes the can.
  const SN = 30000, sdir = new Float32Array(SN * 3), ssp = new Float32Array(SN), sst = new Float32Array(SN), ssz = new Float32Array(SN), v = new THREE.Vector3();
  for (let i = 0; i < SN; i++) { v.set((Math.random() - .5) * .9, 1, (Math.random() - .5) * .9).normalize(); sdir.set([v.x, v.y, v.z], i * 3); ssp[i] = 3 + Math.random() * 6; sst[i] = Math.random() * 4.2; ssz[i] = .6 + Math.random() * 1.6; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SN * 3), 3)); sg.setAttribute("aDir", new THREE.BufferAttribute(sdir, 3));
  sg.setAttribute("aSp", new THREE.BufferAttribute(ssp, 1)); sg.setAttribute("aSt", new THREE.BufferAttribute(sst, 1)); sg.setAttribute("aSz", new THREE.BufferAttribute(ssz, 1));
  const SU = { uS: { value: 0 }, uO: { value: new THREE.Vector3() }, uPx: { value: 36 * renderer.getPixelRatio() } };
  const spray = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: SU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aDir;attribute float aSp,aSt,aSz;uniform float uS,uPx;uniform vec3 uO;varying float vA;
      void main(){float tau=max(0.,uS-aSt),life=1.6;vec3 p=uO+aDir*aSp*tau+vec3(0.,-4.5*tau*tau,0.);vA=(tau>0.&&tau<life)?(1.-tau/life):0.;
        vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=aSz*uPx*(.5+vA)/-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vA<=0.)discard;gl_FragColor=vec4(vec3(1.,.85,.8)*1.4,(1.-d*2.)*vA*.7);}` }));
  spray.frustumCulled = false; scene.add(spray);

  // The glass: transmissive wall, a clipped liquid shader with foam, and bubbles that only exist below the liquid line
  const glass = new THREE.Group(), GH = 2.8;
  const gmat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: .15, roughness: .03, ior: 1.5, side: THREE.DoubleSide });
  glass.add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, .85, 3, 64, 1, true), gmat), Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .2, 64), gmat), { }));
  glass.children[1].position.y = -1.5;
  const LU = { uL: { value: -1.4 } };
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(1.04, .82, GH, 48), new THREE.ShaderMaterial({ uniforms: LU, side: THREE.DoubleSide,
    vertexShader: `varying float vY;varying vec3 vN,vW;void main(){vY=position.y;vN=normalize(mat3(modelMatrix)*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `uniform float uL;varying float vY;varying vec3 vN,vW;void main(){if(vY>uL)discard;vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-abs(dot(normalize(vN),V)),2.);
      vec3 c=mix(vec3(.04,.012,.008),vec3(.28,.09,.035),smoothstep(-1.4,uL,vY));c+=vec3(.5,.18,.08)*fr*.5;gl_FragColor=vec4(c,1.);}` }));
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .14, 48), new THREE.MeshStandardMaterial({ color: 0xe9d0a8, roughness: .9 }));
  glass.add(liquid, foam);
  const BN = 3500, bpos = new Float32Array(BN * 3), bsp = new Float32Array(BN);
  for (let i = 0; i < BN; i++) { let x, z; do { x = Math.random() * 2 - 1; z = Math.random() * 2 - 1; } while (x * x + z * z > 1); bpos.set([x, Math.random() * 2.8 - 1.4, z], i * 3); bsp[i] = .25 + Math.random() * .6; }
  const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.BufferAttribute(bpos, 3)); bg.setAttribute("aS", new THREE.BufferAttribute(bsp, 1));
  const BUU = { uT: { value: 0 }, uL: LU.uL, uPx: { value: 30 * renderer.getPixelRatio() } };
  const bubbles = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: BUU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS;uniform float uT,uL,uPx;varying float vA;void main(){vec3 p=position;p.y=mod(p.y+1.4+uT*aS,2.8)-1.4;p.xz*=mix(.82,1.04,(p.y+1.4)/2.8)*.9;vA=step(p.y,uL-.03);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=uPx*(.4+aS)/-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vA<.5)discard;gl_FragColor=vec4(vec3(1.,.9,.8),smoothstep(.5,.3,d)*.5);}` }));
  bubbles.frustumCulled = false; glass.add(bubbles); scene.add(glass);

  // 36 tumbling ice cubes (rounded boxes with real transmission): they orbit the can, then fall into the glass
  const IN = 36, ice = new THREE.InstancedMesh(new RoundedBoxGeometry(.5, .5, .5, 5, .09), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 1.2, roughness: .08, ior: 1.31,
    attenuationColor: new THREE.Color(0xbfe9ff), attenuationDistance: 3, envMapIntensity: 1.5 }), IN), id = [];
  for (let i = 0; i < IN; i++) id.push({ r: 1.8 + Math.random() * 1.4, a: Math.random() * 6.283, w: .6 + Math.random() * .8, y: (Math.random() - .5) * 3.4, ax: Math.random() * 6, ay: Math.random() * 6,
    sx: (Math.random() - .5) * .5, sz: (Math.random() - .5) * .5, sy: -1 + Math.random() * 1.7 });
  ice.frustumCulled = false; scene.add(ice);
  // Lime slice that lands on the rim at the end
  const lc = document.createElement("canvas"); lc.width = lc.height = 256; const lx = lc.getContext("2d"); lx.fillStyle = "#6fb52c"; lx.fillRect(0, 0, 256, 256); lx.fillStyle = "#cfe98a"; lx.beginPath(); lx.arc(128, 128, 116, 0, 6.283); lx.fill();
  lx.strokeStyle = "#f4ffd0"; lx.lineWidth = 6; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; lx.beginPath(); lx.moveTo(128, 128); lx.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116); lx.stroke(); }
  const lime = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .14, 48), [new THREE.MeshStandardMaterial({ color: 0x4f8f1c, roughness: .6 }), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(lc), roughness: .5 }), new THREE.MeshStandardMaterial({ color: 0x4f8f1c })]);
  scene.add(lime);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .6, .6, .85)); composer.addPass(new OutputPass());
  let mx = 0; addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    SU.uPx.value = 36 * renderer.getPixelRatio(); BUU.uPx.value = 30 * renderer.getPixelRatio(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(), look = new THREE.Vector3(), gp = new THREE.Vector3(2.8, -.2, 0);
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; const p = prog; BU.uT.value = t; BUU.uT.value = t; bar.style.transform = `scaleX(${p})`;
    // can: drop and bounce, spin, wobble at the pop, then slide left and shrink
    const side = ease(seg(p, .45, .62)); can.position.set(-3.4 * side, 8 * (1 - bounceOut(seg(p, 0, .12))) + Math.sin(t * .9) * .08, 0);
    can.scale.setScalar(1 - .25 * side); can.rotation.set(0, p * 18, .25 * Math.sin(seg(p, .12, .3) * Math.PI)); tabPivot.rotation.x = -1.2 * ease(seg(p, .17, .22));
    // glass rises in, fills, and gets a lime on the rim
    const gs = ease(seg(p, .45, .58)), lv = ease(seg(p, .58, .82)); glass.scale.setScalar(Math.max(.001, gs)); glass.position.set(gp.x, gp.y - (1 - gs) * 2, 0); glass.visible = gs > .01;
    const ly = -1.4 + lv * 2.6; LU.uL.value = ly; const rr = lerp(.82, 1.04, (ly + 1.4) / GH) - .02; foam.scale.set(rr, 1, rr); foam.position.y = ly - .05; foam.visible = lv > .01;
    const ls = ease(seg(p, .84, .92)); lime.scale.setScalar(Math.max(.001, ls)); lime.position.set(gp.x + .9, gp.y + 1.5 * gs + (1 - ls) * 2.5, 0); lime.rotation.set(1.1, 0, .5); lime.visible = ls > .01;
    // fizz: first eruption from the can, second celebration burst from the glass
    if (p < .8) { SU.uO.value.set(can.position.x, can.position.y + 1.9 * can.scale.x, 0); SU.uS.value = Math.max(0, p - .2) * 14; }
    else { SU.uO.value.set(gp.x, gp.y + 1.5, 0); SU.uS.value = Math.max(0, p - .86) * 40; }
    // ice
    const vis = ease(seg(p, .22, .34)), settle = ease(seg(p, .5, .72));
    for (let i = 0; i < IN; i++) { const d = id[i], a = d.a + t * d.w + p * 4;
      const ox = can.position.x + Math.cos(a) * d.r, oy = can.position.y + d.y, oz = Math.sin(a) * d.r;
      const fall = bounceOut(seg(settle, .0, 1)), sx = gp.x + d.sx * gs, sz = d.sz * gs, sy = gp.y + (d.sy + (1 - fall) * 5) * gs;
      o.position.set(lerp(ox, sx, settle), lerp(oy, sy, settle), lerp(oz, sz, settle)); o.rotation.set(d.ax + t * .8, d.ay + t * .6, 0); o.scale.setScalar(Math.max(.001, vis * (settle > 0 ? lerp(1, .85 * gs, settle) : 1))); o.updateMatrix(); ice.setMatrixAt(i, o.matrix); }
    ice.instanceMatrix.needsUpdate = true;
    rig(p, camera.position, look); camera.position.x += mx * 1.2; camera.lookAt(look);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
