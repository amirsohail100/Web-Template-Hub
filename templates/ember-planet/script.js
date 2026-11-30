let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030204);
  const camera = new THREE.PerspectiveCamera(45, 1, .05, 300);
  const NOISE = `float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise(p);p=p*2.03+vec3(7.1);a*=.5;}return s;}`;

  // The planet: a 130k-vertex sphere pushed around by fractal noise, with lava cracks and pools painted per pixel
  const U = { uT: { value: 0 }, uSun: { value: new THREE.Vector3(6, 3, 5) } };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(2, 256, 256), new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `${NOISE}varying vec3 vP,vW;
      void main(){vP=position;float d=(fbm(position*1.6)-.5)*.4;vec3 p=position+normal*d;vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `${NOISE}uniform float uT;uniform vec3 uSun;varying vec3 vP,vW;
      void main(){vec3 N=normalize(cross(dFdx(vW),dFdy(vW))),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;
        float n=fbm(vP*1.6),r=1.-abs(fbm(vP*3.4+vec3(0.,uT*.03,0.))*2.-1.);
        float lava=clamp(smoothstep(.72,.95,r)+smoothstep(.42,.28,n),0.,1.)*(.7+.3*sin(uT*1.5+n*12.));
        vec3 rock=mix(vec3(.03,.025,.025),vec3(.2,.14,.1),fbm(vP*8.));
        vec3 glow=mix(vec3(1.,.22,.02),vec3(1.,.75,.2),lava*lava)*2.6;
        float dif=max(dot(N,normalize(uSun)),0.)*.9+.1;
        vec3 c=rock*dif*1.2+glow*lava+vec3(1.,.3,.08)*pow(1.-max(dot(N,V),0.),3.)*.7;gl_FragColor=vec4(c,1.);}` }));
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(2.45, 96, 96), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vN;void main(){float i=pow(1.-abs(dot(normalize(vN),vec3(0.,0.,1.))),3.);gl_FragColor=vec4(vec3(1.,.35,.08)*i*2.2,i);}` }));

  // 7,000 embers drifting off the surface (animated entirely in the vertex shader)
  const E = 7000, ed = new Float32Array(E * 3), ep = new Float32Array(E), v = new THREE.Vector3();
  for (let i = 0; i < E; i++) { v.randomDirection(); ed.set([v.x, v.y, v.z], i * 3); ep[i] = Math.random(); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.BufferAttribute(ed, 3)); eg.setAttribute("aPh", new THREE.BufferAttribute(ep, 1));
  const EU = { uT: U.uT, uPx: { value: 70 * renderer.getPixelRatio() } };
  const embers = new THREE.Points(eg, new THREE.ShaderMaterial({ uniforms: EU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aPh;uniform float uT,uPx;varying float vA;
      void main(){float k=fract(uT*.07+aPh);vec3 p=position*(2.05+k*1.6);vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=min((1.-k*.6)*uPx/-mv.z,20.);vA=1.-k;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(1.,.45,.1)*3.,(1.-d*2.)*vA);}` }));
  const world = new THREE.Group(); world.add(planet, embers); scene.add(world, atmo);

  // Asteroid ring: 9,000 rocks in one instanced draw, lit from the planet's own heat
  const AN = 9000, rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), AN);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < AN; i++) { const a = Math.random() * 6.283, r = 3.8 + Math.random() * 2.4, s = .012 + Math.pow(Math.random(), 4) * .09;
    o.position.set(Math.cos(a) * r, (Math.random() - .5) * .35 * (1 + (r - 3.8) * .3), Math.sin(a) * r); o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    o.scale.set(s * (.7 + Math.random() * .6), s * (.7 + Math.random() * .6), s); o.updateMatrix(); rocks.setMatrixAt(i, o.matrix); rocks.setColorAt(i, c.setHSL(.07, .25, .16 + Math.random() * .25)); }
  const ring = new THREE.Group(); ring.rotation.z = .25; ring.add(rocks); scene.add(ring);
  const moonMat = new THREE.MeshStandardMaterial({ color: 0x7a6e66, roughness: 1 });
  const moonA = new THREE.Mesh(new THREE.SphereGeometry(.32, 48, 32), moonMat), moonB = new THREE.Mesh(new THREE.SphereGeometry(.18, 32, 24), moonMat); scene.add(moonA, moonB);
  scene.add(new THREE.AmbientLight(0x331a10, 1.2)); const sun = new THREE.DirectionalLight(0xffd0a0, 2.4); sun.position.set(6, 3, 5); scene.add(sun);
  const heat = new THREE.PointLight(0xff5a1a, 60, 14); scene.add(heat);
  const S = 8000, sp = new Float32Array(S * 3);
  for (let i = 0; i < S; i++) { v.randomDirection().multiplyScalar(80 + Math.random() * 120); sp.set([v.x, v.y, v.z], i * 3); }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xffe4d0, size: 1.2, sizeAttenuation: false, transparent: true, opacity: .8 })));

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 1.3, .7, .2)); composer.addPass(new OutputPass());
  let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); EU.uPx.value = 70 * renderer.getPixelRatio(); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; U.uT.value = t;
    world.rotation.y = t * .04; ring.rotation.y = t * .03; atmo.rotation.y = 0;
    moonA.position.set(Math.cos(t * .2) * 7, Math.sin(t * .2) * 1.2, Math.sin(t * .2) * 7); moonB.position.set(Math.cos(t * .33 + 2) * 8.5, -1, Math.sin(t * .33 + 2) * 8.5);
    const a = t * .05 + prog * 2.2 - .4 + mx * .5, r = 11 - prog * 6.2;
    camera.position.set(Math.sin(a) * r, 1.5 + prog * 2.2 - my * 1.2, Math.cos(a) * r); camera.lookAt(0, 0, 0);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
