let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/objects/Reflector.js"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { Reflector }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0420);
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 400);
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // ~5,000 towers in one instanced draw. Windows, colours, flicker and distance haze are all computed per pixel in the shader.
  const list = [];
  for (let i = -40; i < 40; i++) for (let j = -40; j < 40; j++) {
    if ((i + 40) % 8 === 0 || (j + 40) % 8 === 0) continue;                 // leave avenues open
    const d = Math.hypot(i, j), h = 2 + Math.pow(rnd(), 2.2) * 34 * Math.max(.15, 1.1 - d / 70) + (rnd() > .97 ? 25 : 0);
    list.push([i * 2.2 + (rnd() - .5) * .3, j * 2.2 + (rnd() - .5) * .3, 1.2 + rnd() * .7, h, 1.2 + rnd() * .7]);
  }
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } },
    vertexShader: `varying vec3 vW,vN;varying float vS,vLy;
      void main(){mat4 m=modelMatrix*instanceMatrix;vec4 wp=m*vec4(position,1.);vW=wp.xyz;vN=normalize(mat3(m)*normal);
        vS=fract(sin(dot(m[3].xz,vec2(12.9898,78.233)))*43758.5453);vLy=position.y;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `uniform float uT;varying vec3 vW,vN;varying float vS,vLy;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){float side=1.-step(.5,abs(vN.y));vec2 g=vec2((vW.x+vW.z)*1.25,vW.y*1.1),id=floor(g),f=fract(g);
        float win=step(.15,f.x)*step(f.x,.8)*step(.2,f.y)*step(f.y,.75);
        float on=step(.58,h(id+vS*50.+floor(uT*.08+vS*20.)));
        vec3 pal=mix(vec3(.2,.9,1.),vec3(1.,.2,.8),step(.5,h(id.yx+vS)));pal=mix(pal,vec3(1.,.8,.4),step(.8,h(id+3.1)));
        vec3 c=vec3(.025,.03,.055)+vec3(.02,.01,.04)*vLy;c+=pal*win*on*side*2.2;
        c+=mix(vec3(1.,.2,.7),vec3(.2,.8,1.),vS)*smoothstep(.985,1.,vLy)*(side*2.5+.5);
        float d=length(vW-cameraPosition);c=mix(c,vec3(.1,.02,.2),1.-exp(-d*.012));gl_FragColor=vec4(c,1.);}` }), list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach(([x, z, w, h, d], i) => towers.setMatrixAt(i, m4.compose(p.set(x, 0, z), q, s.set(w, h, d)))); towers.frustumCulled = false; scene.add(towers);

  // Wet street: a real planar reflection of the whole city, darkened by a translucent layer
  const mirror = new Reflector(new THREE.PlaneGeometry(400, 400), { color: 0xb8a8ff, textureWidth: Math.floor(innerWidth / 2), textureHeight: Math.floor(innerHeight / 2), clipBias: .003 });
  mirror.rotation.x = -Math.PI / 2; scene.add(mirror);
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x05030c, transparent: true, opacity: .68, depthWrite: false }));
  wet.rotation.x = -Math.PI / 2; wet.position.y = .02; scene.add(wet);

  // 420 flying cars on the avenues
  const CN = 420, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), CN), o = new THREE.Object3D(), c = new THREE.Color(), cd = [];
  for (let i = 0; i < CN; i++) { cars.setColorAt(i, Math.random() < .5 ? c.setRGB(3, .2, 1.4) : c.setRGB(.3, 2.2, 3));
    cd.push({ ax: i % 2, lane: ((1 + Math.floor(Math.random() * 9)) * 8 - 40) * 2.2, p: (Math.random() - .5) * 180, s: (6 + Math.random() * 12) * (Math.random() < .5 ? -1 : 1), y: 2 + Math.random() * 12 }); }
  cars.frustumCulled = false; scene.add(cars);

  // 20,000 rain streaks wrapped around the camera, animated in the vertex shader
  const RN = 20000, rp = new Float32Array(RN * 6), ra = new Float32Array(RN * 2), re = new Float32Array(RN * 2);
  for (let i = 0; i < RN; i++) { const x = (Math.random() - .5) * 80, y = Math.random() * 50, z = (Math.random() - .5) * 80, sp = 25 + Math.random() * 15;
    rp.set([x, y, z, x, y, z], i * 6); ra[i * 2] = ra[i * 2 + 1] = sp; re[i * 2] = 0; re[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(rp, 3)); rg.setAttribute("aSp", new THREE.BufferAttribute(ra, 1)); rg.setAttribute("aE", new THREE.BufferAttribute(re, 1));
  const RU = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ uniforms: RU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT;uniform vec3 uCam;attribute float aSp,aE;
      void main(){vec3 p=position;p.xz=mod(p.xz-uCam.xz+40.,80.)-40.+uCam.xz;p.y=mod(p.y-uT*aSp,50.)+aE*1.1;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `void main(){gl_FragColor=vec4(pow(vec3(.5,.7,1.),vec3(2.2))*.9,.35);}` }));
  rain.frustumCulled = false; scene.add(rain);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 1.1, .6, .3)); composer.addPass(new OutputPass());
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(); let last = 0;
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(), dt = Math.min(.05, t - last); last = t; prog += (target - prog) * .05;
    towers.material.uniforms.uT.value = t; RU.uT.value = t;
    for (let i = 0; i < CN; i++) { const k = cd[i]; k.p += k.s * dt; if (k.p > 90) k.p = -90; if (k.p < -90) k.p = 90;
      o.position.set(k.ax ? k.lane : k.p, k.y, k.ax ? k.p : k.lane); o.rotation.set(0, k.ax ? Math.PI / 2 : 0, 0); o.scale.set(1.3, .16, .45); o.updateMatrix(); cars.setMatrixAt(i, o.matrix); }
    cars.instanceMatrix.needsUpdate = true;
    const z = 75 - prog * 150, y = 9 + Math.sin(prog * 6) * 3 + prog * 6 - my * 3;
    camera.position.set(Math.sin(t * .2) * 1.2 + mx * 4, y, z); camera.lookAt(mx * 8, y - 2.5, z - 25); RU.uCam.value.copy(camera.position);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
