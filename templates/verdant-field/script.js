let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xf2a066, .008);
  const camera = new THREE.PerspectiveCamera(55, 1, .1, 600);
  const hillH = (x, z) => Math.sin(x * .07) * Math.cos(z * .06) * 1.8 + Math.sin(x * .16 + z * .11) * .45 + Math.cos(z * .21 - x * .05) * .25;

  // Dusk sky with a low sun
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vP;void main(){vec3 d=normalize(vP);float s=max(dot(d,normalize(vec3(0.,.1,-1.))),0.);
      vec3 c=mix(vec3(.95,.62,.42),vec3(.14,.17,.42),pow(clamp(d.y,0.,1.),.45));c+=vec3(1.,.7,.35)*(pow(s,900.)*4.+pow(s,10.)*.45);
      gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}` })));
  // Three layers of mountain silhouettes
  [[-130, 22, 0x39375a, 1], [-165, 34, 0x4d4668, 2.3], [-200, 46, 0x6a5878, 4.1]].forEach(([z, h, col, seed]) => {
    const sh = new THREE.Shape(); sh.moveTo(-260, -10);
    for (let x = -260; x <= 260; x += 4) sh.lineTo(x, h * (.45 + .3 * Math.sin(x * .021 + seed) * Math.sin(x * .047 + seed * 2) + .25 * Math.sin(x * .13 + seed * 3)));
    sh.lineTo(260, -10); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col })); m.position.set(0, -3, z); scene.add(m); });
  const ground = new THREE.PlaneGeometry(300, 300, 200, 200).rotateX(-Math.PI / 2), gp = ground.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, hillH(gp.getX(i), gp.getZ(i)) - .04);
  scene.add(new THREE.Mesh(ground, new THREE.MeshBasicMaterial({ color: 0x24401a })));

  // 180,000 grass blades: ONE draw call. Each blade is a 9-vertex strip bent by layered wind in the vertex shader.
  const seg = 4, vt = [], ix = [];
  for (let s = 0; s < seg; s++) { const y = s / seg, w = .5 * (1 - y * .9); vt.push(-w, y, 0, w, y, 0); }
  vt.push(0, 1, 0);
  for (let s = 0; s < seg - 1; s++) { const a = s * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  ix.push((seg - 1) * 2, (seg - 1) * 2 + 1, seg * 2);
  const COUNT = 180000, off = new Float32Array(COUNT * 3), par = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) { const r = 46 * Math.sqrt(Math.random()), a = Math.random() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r;
    off.set([x, hillH(x, z), z], i * 3); par.set([Math.random() * 6.283, .6 + Math.random() * .9, Math.random()], i * 3); }
  const bg = new THREE.InstancedBufferGeometry(); bg.setIndex(ix); bg.setAttribute("position", new THREE.Float32BufferAttribute(vt, 3)); bg.instanceCount = COUNT;
  bg.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 3)); bg.setAttribute("aP", new THREE.InstancedBufferAttribute(par, 3));
  const GU = { uT: { value: 0 }, uFog: { value: new THREE.Vector3(.95, .62, .42) } };
  const grass = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: GU, side: THREE.DoubleSide,
    vertexShader: `uniform float uT;attribute vec3 aOff,aP;varying float vY,vD;varying vec3 vC;
      void main(){float y=position.y;vec3 p=position;p.y*=aP.y;p.x*=.09;float c=cos(aP.x),s=sin(aP.x);p.xz=mat2(c,-s,s,c)*p.xz;
        float w=sin(aOff.x*.35+uT*1.6)*cos(aOff.z*.28+uT*1.1)+sin(aOff.x*1.3+aOff.z*.9+uT*2.7)*.3;
        float b=y*y*w*.4*aP.y;p.x+=b;p.z+=b*.5*sin(aOff.x);
        vec4 mv=modelViewMatrix*vec4(aOff+p,1.);vY=y;vD=-mv.z;vC=mix(vec3(.05,.22,.04),vec3(.45,.75,.2),aP.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 uFog;varying float vY,vD;varying vec3 vC;
      void main(){vec3 c=vC*(.25+.95*vY)+vec3(.9,.55,.2)*pow(vY,3.)*.35;c=mix(c,uFog,1.-exp(-vD*vD*.000064));gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}` }));
  grass.frustumCulled = false; scene.add(grass);

  // 2,200 fireflies that blink on their own schedule
  const F = 2200, fb = new Float32Array(F * 3), fph = new Float32Array(F);
  for (let i = 0; i < F; i++) { const r = 30 * Math.sqrt(Math.random()), a = Math.random() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r; fb.set([x, hillH(x, z) + .4 + Math.random() * 2.6, z], i * 3); fph[i] = Math.random(); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(fb, 3)); fg.setAttribute("aPh", new THREE.BufferAttribute(fph, 1));
  const FU = { uT: GU.uT, uPx: { value: 40 * renderer.getPixelRatio() } };
  const flies = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: FU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aPh;uniform float uT,uPx;varying float vA;
      void main(){vec3 p=position+vec3(sin(uT*.6+aPh*6.),sin(uT*.8+aPh*9.)*.5,cos(uT*.5+aPh*7.))*1.2;vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_PointSize=min(uPx/-mv.z,18.);vA=pow(.5+.5*sin(uT*2.+aPh*30.),3.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(.8,1.,.3)*3.,(1.-d*2.)*vA);}` }));
  flies.frustumCulled = false; scene.add(flies);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .7, .6, .75)); composer.addPass(new OutputPass());
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); FU.uPx.value = 40 * renderer.getPixelRatio(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; GU.uT.value = t;
    const cx = mx * 2 + Math.sin(t * .05) * 1.5, cz = 22 - prog * 36, cy = hillH(cx, cz) + 1.7 + prog * 2.5;
    camera.position.set(cx, cy, cz); camera.lookAt(cx * .6, cy + .4 - my * 1.2, cz - 30);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
