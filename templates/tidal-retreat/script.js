let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 800);
  const sunDir = new THREE.Vector3(.25, .38, -.9).normalize();
  // Same wave function in GLSL (ocean) and JS (floating things) so boats and buoys ride the real surface
  const waveGLSL = `float waveH(vec2 p,float t){return sin(p.x*.18+t*.9)*.55+sin(p.y*.23-t*.7+p.x*.1)*.4+sin((p.x+p.y)*.41+t*1.6)*.18+sin((p.x-p.y)*.9+t*2.3)*.07;}`;
  const waveH = (x, z, t) => Math.sin(x * .18 + t * .9) * .55 + Math.sin(z * .23 - t * .7 + x * .1) * .4 + Math.sin((x + z) * .41 + t * 1.6) * .18 + Math.sin((x - z) * .9 + t * 2.3) * .07;

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(320, 320, 320, 320).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uSun: { value: sunDir } },
    vertexShader: `uniform float uT;varying vec3 vW,vN;varying float vH;${waveGLSL}
      void main(){vec2 q=position.xz;float h=waveH(q,uT),e=.3;
        float hx=waveH(q+vec2(e,0.),uT)-waveH(q-vec2(e,0.),uT),hz=waveH(q+vec2(0.,e),uT)-waveH(q-vec2(0.,e),uT);
        vN=normalize(vec3(-hx/(2.*e),1.,-hz/(2.*e)));vH=h;vW=vec3(q.x,h,q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `uniform vec3 uSun;varying vec3 vW,vN;varying float vH;
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float fr=pow(1.-max(dot(N,V),0.),3.);
        vec3 deep=vec3(.02,.2,.32),shal=vec3(.1,.55,.6),sky=vec3(.55,.75,.92);
        vec3 c=mix(deep,shal,smoothstep(-.6,.9,vH));c=mix(c,sky,fr*.8);
        c+=vec3(1.,.95,.8)*pow(max(dot(N,normalize(normalize(uSun)+V)),0.),180.)*2.5;
        c=mix(c,vec3(1.),smoothstep(.78,1.05,vH)*.65);
        c=mix(c,vec3(.62,.8,.95),smoothstep(40.,150.,length(vW.xz-cameraPosition.xz)));gl_FragColor=vec4(c,1.);}` }));
  scene.add(sea);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: sunDir } },
    vertexShader: `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 uSun;varying vec3 vP;void main(){vec3 d=normalize(vP);float s=max(dot(d,normalize(uSun)),0.);
      vec3 c=mix(vec3(.62,.8,.95),vec3(.12,.38,.75),pow(max(d.y,0.),.5));c+=vec3(1.,.9,.7)*(pow(s,600.)*4.+pow(s,12.)*.25);gl_FragColor=vec4(c,1.);}` })));

  // Island: a displaced grid coloured by height (wet sand, sand, grass, rock)
  const islandH = (x, z) => Math.max(-.8, 2.6 - Math.hypot(x, z) * .45 + Math.sin(x * .9) * .18 + Math.sin(z * 1.3 + x * .4) * .14 + Math.sin(x * 2.3 - z * 1.7) * .05);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ig = new THREE.PlaneGeometry(16, 16, 150, 150).rotateX(-Math.PI / 2), ip = ig.attributes.position, ic = new Float32Array(ip.count * 3);
  const sand = new THREE.Color(.9, .8, .55), grass = new THREE.Color(.16, .42, .18), rock = new THREE.Color(.4, .36, .32), cc = new THREE.Color();
  for (let i = 0; i < ip.count; i++) { const h = islandH(ip.getX(i), ip.getZ(i)); ip.setY(i, h);
    cc.copy(sand).lerp(grass, ss(.9, 1.3, h)).lerp(rock, ss(2, 2.5, h)); if (h < .05) cc.multiplyScalar(.75); ic.set([cc.r, cc.g, cc.b], i * 3); }
  ig.setAttribute("color", new THREE.BufferAttribute(ic, 3)); ig.computeVertexNormals();
  scene.add(new THREE.Mesh(ig, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x8a7a55, 1.6));
  const sun = new THREE.DirectionalLight(0xfff0d0, 3); sun.position.copy(sunDir).multiplyScalar(50); scene.add(sun);

  // 120 palm-style trees on the grass band
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .09, 1.4, 6), new THREE.MeshStandardMaterial({ color: 0x6b4a2b }), 120);
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(.55, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: .9 }), 120), o = new THREE.Object3D();
  for (let n = 0; n < 120;) { const a = Math.random() * 6.283, r = Math.random() * 6.5, x = Math.cos(a) * r, z = Math.sin(a) * r, h = islandH(x, z); if (h < 1.1 || h > 2.2) continue;
    const s = .7 + Math.random() * .6; o.rotation.set(0, Math.random() * 6, 0); o.scale.setScalar(s);
    o.position.set(x, h + .7 * s, z); o.updateMatrix(); trunks.setMatrixAt(n, o.matrix); o.position.y = h + 1.7 * s; o.updateMatrix(); leaves.setMatrixAt(n, o.matrix); n++; }
  scene.add(trunks, leaves);

  // Sailboats, buoys, birds, clouds
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, side: THREE.DoubleSide });
  const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0, 2); tri.lineTo(.9, 0);
  const part = (geo, y, ry = 0, z = 0) => { const m = new THREE.Mesh(geo, white); m.position.set(0, y, z); m.rotation.y = ry; return m; };
  const boats = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group();
    g.add(part(new THREE.BoxGeometry(.7, .28, 2), 0), part(new THREE.CylinderGeometry(.02, .02, 2.2), 1.1), part(new THREE.ShapeGeometry(tri), .3, Math.PI / 2, .1));
    scene.add(g); return { g, r: 12 + i * 2.2, a: i * .9, s: .02 + Math.random() * .02 }; });
  const buoys = new THREE.InstancedMesh(new THREE.SphereGeometry(.3, 16, 12), new THREE.MeshStandardMaterial({ roughness: .4 }), 16), bd = [];
  for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, r = 10 + Math.random() * 18; bd.push([Math.cos(a) * r, Math.sin(a) * r]); buoys.setColorAt(i, new THREE.Color(i % 2 ? 0xff4a3a : 0xffffff)); }
  buoys.frustumCulled = false; scene.add(buoys);
  const wing = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, .2, -.6, .08, -.15, 0, 0, -.1, 0, 0, .2, .6, .08, -.15, 0, 0, -.1], 3));
  const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 36); birds.frustumCulled = false; scene.add(birds);
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; const cx = cv.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  const cmat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: .75, depthWrite: false });
  const clouds = Array.from({ length: 24 }, () => { const s = new THREE.Sprite(cmat); const a = Math.random() * 6.283, r = 40 + Math.random() * 120;
    s.position.set(Math.cos(a) * r, 28 + Math.random() * 20, Math.sin(a) * r); s.scale.set(26 + Math.random() * 30, 10 + Math.random() * 8, 1); scene.add(s); return s; });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .35, .5, .9));
  composer.addPass(new OutputPass());
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05;
    sea.material.uniforms.uT.value = t;
    boats.forEach(b => { const a = b.a + t * b.s, x = Math.cos(a) * b.r, z = Math.sin(a) * b.r;
      b.g.position.set(x, waveH(x, z, t) + .1, z); b.g.rotation.set(Math.sin(t + b.a) * .05, -a, Math.sin(t * 1.3 + b.a) * .06); });
    bd.forEach(([x, z], i) => { o.position.set(x, waveH(x, z, t) + .1, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); buoys.setMatrixAt(i, o.matrix); }); buoys.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 36; i++) { const a = t * (.12 + (i % 5) * .02) + i, r = 10 + (i % 7) * 1.6; o.position.set(Math.cos(a) * r, 8 + (i % 6) * 1.4 + Math.sin(t + i) * .5, Math.sin(a) * r);
      o.rotation.set(0, -a, 0); o.scale.set(1, .4 + Math.abs(Math.sin(t * 7 + i)) * .9, 1); o.updateMatrix(); birds.setMatrixAt(i, o.matrix); } birds.instanceMatrix.needsUpdate = true;
    clouds.forEach((c, i) => { c.position.x += .004 * (1 + i % 3); if (c.position.x > 170) c.position.x = -170; });
    const ang = t * .04 + prog * 1.1 + mx * .3, rad = 26 - prog * 10;
    camera.position.set(Math.sin(ang) * rad, Math.max(2.2, 4 + prog * 10 - my * 1.5), Math.cos(ang) * rad); camera.lookAt(0, 1.5 - prog * .6, 0);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
