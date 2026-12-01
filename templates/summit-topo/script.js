let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

// Terrain height function shared by the mesh and the trail, so the trail always sits on the ground
const hs = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const ns = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hs(ix, iy), b = hs(ix + 1, iy), c = hs(ix, iy + 1), d = hs(ix + 1, iy + 1); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; };
const H = (x, z) => { let s = 0, a = .5, f = .012; for (let i = 0; i < 5; i++) { s += a * ns(x * f + 3, z * f + 7); f *= 2.03; a *= .5; } return Math.pow(s, 1.7) * 70 + 34 * Math.exp(-(x * x + z * z) / 1100); };

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xefe7d6);
  const camera = new THREE.PerspectiveCamera(50, 1, .5, 700);

  const geo = new THREE.PlaneGeometry(240, 240, 300, 300).rotateX(-Math.PI / 2), gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, H(gp.getX(i), gp.getZ(i))); geo.computeVertexNormals();
  const U = { uT: { value: 0 }, uLight: { value: new THREE.Vector3(.5, 1, .4).normalize() }, uMark: { value: new THREE.Vector3() } };
  // NEW TECHNIQUE: cartographic shading. Contour lines come from fract(height), kept one pixel wide with fwidth(),
  // plus a hillshade from the surface normal and a pulsing ring around the hiker.
  scene.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `varying vec3 vW,vN;void main(){vN=normal;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `uniform float uT;uniform vec3 uLight,uMark;varying vec3 vW,vN;
      vec3 ramp(float h){vec3 a=vec3(.23,.43,.37),b=vec3(.61,.75,.54),c=vec3(.89,.85,.65),d=vec3(.71,.61,.49),e=vec3(1.);
        return h<.25?mix(a,b,h/.25):h<.5?mix(b,c,(h-.25)/.25):h<.75?mix(c,d,(h-.5)/.25):mix(d,e,(h-.75)/.25);}
      void main(){float h=vW.y;vec3 col=ramp(clamp(h/55.,0.,1.));
        float f=h*.5,w=fwidth(f)*1.2,minor=1.-smoothstep(0.,w,abs(fract(f-.5)-.5));
        float f5=h*.1,w5=fwidth(f5)*1.6,major=1.-smoothstep(0.,w5,abs(fract(f5-.5)-.5));
        float shade=dot(normalize(vN),normalize(uLight))*.5+.5;col*=.55+.7*shade;
        col=mix(col,vec3(.17,.11,.07),minor*.5+major*.45);
        float d=distance(vW.xz,uMark.xz),ring=smoothstep(.9,0.,abs(d-mod(uT*7.,16.)))*(1.-d/16.);col+=vec3(1.,.45,.1)*ring*1.5*step(d,16.);
        col=mix(col,vec3(.937,.906,.839),1.-exp(-length(vW-cameraPosition)*length(vW-cameraPosition)*.000022));gl_FragColor=vec4(pow(col,vec3(2.2)),1.);}` })));

  // Trail: a spiral of control points re-projected onto the terrain, then extruded into a glowing tube
  const ctrl = []; for (let k = 0; k <= 9; k++) { const a = k * .9 + .4, r = 78 * (1 - k / 10) + 6; ctrl.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const smooth = new THREE.CatmullRomCurve3(ctrl).getPoints(300).map(p => new THREE.Vector3(p.x, H(p.x, p.z) + .9, p.z));
  const path = new THREE.CatmullRomCurve3(smooth);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(path, 500, .35, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .9, .2) })));
  const marker = new THREE.Group();
  marker.add(new THREE.Mesh(new THREE.SphereGeometry(.9, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, .4) })));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 40, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1, .3), transparent: true, opacity: .5 })); beam.position.y = 20; marker.add(beam); scene.add(marker);
  const cn = document.createElement("canvas"); cn.width = cn.height = 128; const cx = cn.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  const cm = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cn), transparent: true, opacity: .6, depthWrite: false });
  const clouds = Array.from({ length: 30 }, () => { const s = new THREE.Sprite(cm); s.position.set((Math.random() - .5) * 300, 55 + Math.random() * 30, (Math.random() - .5) * 300); s.scale.set(50 + Math.random() * 50, 18 + Math.random() * 12, 1); scene.add(s); return s; });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .5, .5, .95)); composer.addPass(new OutputPass());
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; U.uLight.value.set(mx * 2, 1.1, my * 2 + .3).normalize(); });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock(), pm = new THREE.Vector3(), pc = new THREE.Vector3(), pl = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; U.uT.value = t;
    path.getPoint(Math.min(1, prog), pm); marker.position.copy(pm); U.uMark.value.copy(pm);
    path.getPoint(Math.max(0, Math.min(1, prog) - .07), pc); path.getPoint(Math.min(1, Math.min(1, prog) + .03), pl);
    camera.position.set(pc.x + mx * 6, pc.y + 14 + my * 4 + (1 - Math.min(1, prog * 4)) * 40, pc.z); camera.lookAt(pl.x, pl.y + 1, pl.z);
    clouds.forEach((c, i) => { c.position.x += .01 * (1 + i % 3); if (c.position.x > 160) c.position.x = -160; });
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
