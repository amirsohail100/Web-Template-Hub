let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/ShaderPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x03324a);
  const camera = new THREE.PerspectiveCamera(55, 1, .1, 300);
  const FOG = "vec3(.012,.196,.29)", FLOOR = -9;

  // Sea floor with animated caustics (a tileable light-ripple function evaluated per pixel)
  const FU = { uT: { value: 0 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: FU,
    vertexShader: `varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `uniform float uT;varying vec3 vW;
      float caustic(vec2 uv,float time){vec2 p=mod(uv*6.28318,6.28318)-250.;vec2 i=p;float c=1.,inten=.005;
        for(int n=0;n<5;n++){float t=time*(1.-(3.5/float(n+1)));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
          c+=1./length(vec2(p.x/(sin(i.x+t)/inten),p.y/(cos(i.y+t)/inten)));}
        c/=5.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}
      void main(){vec3 sand=vec3(.55,.5,.38);float cs=caustic(vW.xz*.06,uT*.5);vec3 c=sand*(.35+cs*1.6);
        c=mix(c,${FOG},1.-exp(-length(vW-cameraPosition)*.03));gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}` }));
  floor.position.y = FLOOR; scene.add(floor);

  // 2,600 swaying seaweed blades: instanced strips bent in the vertex shader (same idea as the grass field)
  const vt = [], ix = [], SEG = 6;
  for (let s = 0; s < SEG; s++) { const y = s / SEG, w = .5 * (1 - y * .7); vt.push(-w, y, 0, w, y, 0); } vt.push(0, 1, 0);
  for (let s = 0; s < SEG - 1; s++) { const a = s * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ix.push((SEG - 1) * 2, (SEG - 1) * 2 + 1, SEG * 2);
  const WN = 2600, wo = new Float32Array(WN * 3), wpar = new Float32Array(WN * 3);
  for (let i = 0; i < WN; i++) { wo.set([(Math.random() - .5) * 90, FLOOR, 30 - Math.random() * 140], i * 3); wpar.set([Math.random() * 6.28, 2 + Math.random() * 3.5, Math.random()], i * 3); }
  const wg = new THREE.InstancedBufferGeometry(); wg.setIndex(ix); wg.setAttribute("position", new THREE.Float32BufferAttribute(vt, 3)); wg.instanceCount = WN;
  wg.setAttribute("aOff", new THREE.InstancedBufferAttribute(wo, 3)); wg.setAttribute("aP", new THREE.InstancedBufferAttribute(wpar, 3));
  const weed = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: FU, side: THREE.DoubleSide,
    vertexShader: `uniform float uT;attribute vec3 aOff,aP;varying float vY,vD;varying float vH;
      void main(){float y=position.y;vec3 p=position;p.y*=aP.y;p.x*=.22;float c=cos(aP.x),s=sin(aP.x);p.xz=mat2(c,-s,s,c)*p.xz;
        float b=y*y*sin(uT*1.2+aOff.x*.4+aOff.z*.3+aP.x)*.9;p.x+=b;p.z+=b*.4;vec4 mv=modelViewMatrix*vec4(aOff+p,1.);vY=y;vH=aP.z;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vY,vD,vH;void main(){vec3 c=mix(vec3(.05,.3,.18),vec3(.2,.6,.3),vH)*(.4+.9*vY);c=mix(c,${FOG},1.-exp(-vD*.03));gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}` }));
  weed.frustumCulled = false; scene.add(weed);

  // NEW TECHNIQUE: boids. 700 fish follow separation, alignment and cohesion rules on the CPU, and flee from the cursor.
  const NB = 700, bp = new Float32Array(NB * 3), bv = new Float32Array(NB * 3), center = new THREE.Vector3(0, 0, -25);
  for (let i = 0; i < NB; i++) { bp.set([(Math.random() - .5) * 24, Math.random() * 10 - 4, -25 + (Math.random() - .5) * 24], i * 3); bv.set([(Math.random() - .5) * 3, (Math.random() - .5) * 1, (Math.random() - .5) * 3], i * 3); }
  const fishGeo = new THREE.SphereGeometry(.5, 18, 12).scale(.35, .55, 1.8), ph = new Float32Array(NB), hue = new Float32Array(NB);
  for (let i = 0; i < NB; i++) { ph[i] = Math.random(); hue[i] = Math.random(); }
  fishGeo.setAttribute("aPh", new THREE.InstancedBufferAttribute(ph, 1)); fishGeo.setAttribute("aH", new THREE.InstancedBufferAttribute(hue, 1));
  const fish = new THREE.InstancedMesh(fishGeo, new THREE.ShaderMaterial({ uniforms: FU,
    vertexShader: `uniform float uT;attribute float aPh,aH;varying vec3 vN;varying float vH,vY,vD;
      void main(){vec3 p=position;float tail=smoothstep(.15,-.9,p.z);p.x+=sin(uT*9.+aPh*6.28+p.z*4.)*.18*tail;p.x*=mix(1.,.25,tail);p.y*=1.+tail*1.4;
        mat4 m=modelMatrix*instanceMatrix;vec4 wp=m*vec4(p,1.);vN=normalize(mat3(m)*normal);vH=aH;vY=position.y;vD=length(wp.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `varying vec3 vN;varying float vH,vY,vD;
      void main(){float d=max(dot(normalize(vN),normalize(vec3(.3,1.,.2))),0.)*.7+.3;vec3 top=mix(vec3(.1,.3,.6),vec3(.95,.45,.1),step(.82,vH));
        vec3 c=mix(vec3(.85,.92,.95),top,smoothstep(-.1,.2,vY))*d;c=mix(c,${FOG},1.-exp(-vD*.03));gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}` }), NB);
  fish.frustumCulled = false; scene.add(fish);

  // Rising bubbles wrapped around the camera
  const BN = 3000, bb = new Float32Array(BN * 3), bs = new Float32Array(BN);
  for (let i = 0; i < BN; i++) { bb.set([(Math.random() - .5) * 60, Math.random() * 20 - 9, (Math.random() - .5) * 60], i * 3); bs[i] = .6 + Math.random() * 1.2; }
  const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.BufferAttribute(bb, 3)); bg.setAttribute("aS", new THREE.BufferAttribute(bs, 1));
  const BU = { uT: FU.uT, uCam: { value: new THREE.Vector3() }, uPx: { value: 26 * renderer.getPixelRatio() } };
  scene.add(Object.assign(new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: BU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT,uPx;uniform vec3 uCam;attribute float aS;void main(){vec3 p=position;p.xz=mod(p.xz-uCam.xz+30.,60.)-30.+uCam.xz;p.y=mod(p.y+uT*aS+9.,20.)-9.;
      vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=min(aS*uPx/-mv.z,10.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(.7,.9,1.)*.8,smoothstep(.5,.35,d)*.45);}` })), { frustumCulled: false }));

  // Bright sun disc near the surface, the source for the god-ray pass
  const sunM = new THREE.Mesh(new THREE.CircleGeometry(14, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 7, 8), fog: false })); scene.add(sunM);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .4, .5, .9));
  // NEW TECHNIQUE: god rays = radial blur of the bright pixels, smeared toward the sun's screen position
  const rays = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uC: { value: new THREE.Vector2(.5, .8) }, uI: { value: 1 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 uC;uniform float uI;varying vec2 vUv;
      void main(){vec2 d=vUv-uC;vec3 acc=vec3(0.);float w=1.;
        for(int i=0;i<40;i++){vec2 uv=vUv-d*(float(i)/40.)*.7;vec3 s=texture2D(tDiffuse,uv).rgb;float l=max(max(s.r,s.g),s.b);acc+=s*smoothstep(.7,1.,l)*w;w*=.955;}
        gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb+acc/40.*uI*vec3(.5,.9,1.),1.);}` });
  composer.addPass(rays); composer.addPass(new OutputPass());

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(0, 2), pt = new THREE.Vector3(0, 0, -999), sunP = new THREE.Vector3(), o = new THREE.Object3D();
  addEventListener("pointermove", e => ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); BU.uPx.value = 26 * renderer.getPixelRatio(); };
  addEventListener("resize", fit); fit();
  function boids(dt) {
    for (let i = 0; i < NB; i++) { const a = i * 3; let cx = 0, cy = 0, cz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, n = 0;
      for (let j = 0; j < NB; j++) { if (j === i) continue; const b = j * 3, dx = bp[a] - bp[b], dy = bp[a + 1] - bp[b + 1], dz = bp[a + 2] - bp[b + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 36) continue; n++; cx += bp[b]; cy += bp[b + 1]; cz += bp[b + 2]; ax += bv[b]; ay += bv[b + 1]; az += bv[b + 2];
        if (d2 < 1.44) { const k = 1 / (d2 + .1); sx += dx * k; sy += dy * k; sz += dz * k; } }
      let fx = sx * 1.6, fy = sy * 1.6, fz = sz * 1.6;
      if (n) { fx += (cx / n - bp[a]) * .5 + (ax / n - bv[a]) * 1; fy += (cy / n - bp[a + 1]) * .5 + (ay / n - bv[a + 1]) * 1; fz += (cz / n - bp[a + 2]) * .5 + (az / n - bv[a + 2]) * 1; }
      const ex = center.x - bp[a], ey = center.y - bp[a + 1], ez = center.z - bp[a + 2], ed = Math.hypot(ex, ey, ez); if (ed > 14) { fx += ex / ed * 3; fy += ey / ed * 3; fz += ez / ed * 3; }
      if (bp[a + 1] < FLOOR + 2) fy += 4; if (bp[a + 1] > 8) fy -= 4;
      const px = bp[a] - pt.x, py = bp[a + 1] - pt.y, pz = bp[a + 2] - pt.z, pd = Math.hypot(px, py, pz); if (pd < 6) { const k = (6 - pd) / pd * 6; fx += px * k; fy += py * k; fz += pz * k; }
      bv[a] += fx * dt; bv[a + 1] += fy * dt; bv[a + 2] += fz * dt;
      const sp = Math.hypot(bv[a], bv[a + 1], bv[a + 2]) || 1, cl = Math.min(5, Math.max(2.5, sp)) / sp; bv[a] *= cl; bv[a + 1] *= cl; bv[a + 2] *= cl; }
    for (let i = 0; i < NB * 3; i++) bp[i] += bv[i] * dt;
  }
  const clock = new THREE.Clock(); let last = 0;
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(), dt = Math.min(.05, t - last) || .016; last = t; prog += (target - prog) * .05; FU.uT.value = t;
    camera.position.set(Math.sin(t * .1) * 1.5, 0, 8 - prog * 50); camera.lookAt(0, .5, camera.position.z - 20); BU.uCam.value.copy(camera.position);
    center.set(0, 0, camera.position.z - 22); ray.setFromCamera(ndc, camera); ray.ray.at(18, pt);
    boids(dt);
    for (let i = 0; i < NB; i++) { const a = i * 3; o.position.set(bp[a], bp[a + 1], bp[a + 2]); o.lookAt(bp[a] + bv[a], bp[a + 1] + bv[a + 1], bp[a + 2] + bv[a + 2]); o.scale.setScalar(.8 + hue[i] * .5); o.updateMatrix(); fish.setMatrixAt(i, o.matrix); }
    fish.instanceMatrix.needsUpdate = true;
    sunM.position.set(10, 18, camera.position.z - 60); sunP.copy(sunM.position).project(camera);
    rays.uniforms.uC.value.set(sunP.x * .5 + .5, sunP.y * .5 + .5); rays.uniforms.uI.value = sunP.z < 1 ? .9 : 0;
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
