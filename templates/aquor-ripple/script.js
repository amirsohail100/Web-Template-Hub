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

Promise.all([import("three"), import("three/addons/misc/GPUComputationRenderer.js")]).then(([THREE, { GPUComputationRenderer }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: true, powerPreference: "high-performance" });
  const PR = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(PR);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .1, 200);
  const SIM = 256, B = 16;

  // NEW TECHNIQUE: GPGPU simulation. The 2D wave equation runs entirely on the GPU, ping-ponging between two textures.
  // Each pixel of the texture is one cell of water, storing its current and previous height.
  const gpu = new GPUComputationRenderer(SIM, SIM, renderer); gpu.setDataType(THREE.HalfFloatType);
  const hv = gpu.addVariable("heightmap", `uniform vec2 uMouse;uniform float uAct,uSize,uVisc;
    void main(){vec2 cell=1./resolution.xy,uv=gl_FragCoord.xy*cell;vec4 h=texture2D(heightmap,uv);
      float n=texture2D(heightmap,uv+vec2(0.,cell.y)).x,s=texture2D(heightmap,uv-vec2(0.,cell.y)).x,e=texture2D(heightmap,uv+vec2(cell.x,0.)).x,w=texture2D(heightmap,uv-vec2(cell.x,0.)).x;
      float nh=((n+s+e+w)*.5-h.y)*uVisc;
      float mp=clamp(length((uv-vec2(.5))*${B.toFixed(1)}-uMouse)*3.14159/uSize,0.,3.14159);
      nh+=(cos(mp)+1.)*.12*uAct;h.y=h.x;h.x=nh;gl_FragColor=h;}`, gpu.createTexture());
  gpu.setVariableDependencies(hv, [hv]);
  Object.assign(hv.material.uniforms, { uMouse: { value: new THREE.Vector2(1e4, 1e4) }, uAct: { value: 0 }, uSize: { value: .9 }, uVisc: { value: .986 } });
  const err = gpu.init(); if (err !== null) throw new Error(err);

  const WU = { uH: { value: null }, uT: { value: 0 }, uSun: { value: new THREE.Vector3(.4, .8, -.4).normalize() }, uSim: { value: SIM } };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(B, B, SIM - 1, SIM - 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: WU,
    vertexShader: `uniform sampler2D uH;uniform float uSim;varying vec3 vW,vN;varying float vH;
      void main(){vec2 e=vec2(1./uSim,0.);float h=texture2D(uH,uv).x;float hx=texture2D(uH,uv+e.xy).x-texture2D(uH,uv-e.xy).x,hy=texture2D(uH,uv+e.yx).x-texture2D(uH,uv-e.yx).x;
        vN=normalize(vec3(-hx*5.,1.,hy*5.));vH=h;vec3 p=position;p.y+=h*.9;vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `uniform float uT;uniform vec3 uSun;varying vec3 vW,vN;varying float vH;
      vec2 hash2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float caustic(vec2 uv,float time){vec2 p=mod(uv*6.28318,6.28318)-250.;vec2 i=p;float c=1.,inten=.005;
        for(int n=0;n<5;n++){float t=time*(1.-(3.5/float(n+1)));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/inten),p.y/(cos(i.y+t)/inten)));}
        c/=5.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec2 p=vW.xz*.7+N.xz*1.2;
        vec2 g=floor(p*1.3),f=fract(p*1.3);float md=8.;vec2 id=g;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j));vec2 r=o+hash2(g+o)*.8+.1-f;float d=dot(r,r);if(d<md){md=d;id=g+o;}}
        vec3 peb=mix(vec3(.5,.46,.4),vec3(.78,.72,.62),hash2(id).x)*(.55+.45*smoothstep(0.,.18,md));
        vec3 bottom=peb*(.55+caustic(p*.12,uT*.6)*1.4);
        vec3 w=mix(bottom*vec3(.75,.95,1.),vec3(.1,.45,.55),.35);
        w=mix(w,vec3(.7,.88,1.),pow(1.-max(dot(N,V),0.),3.)*.7);
        w+=vec3(1.,.97,.9)*pow(max(dot(N,normalize(normalize(uSun)+V)),0.),220.)*2.+vec3(.9,1.,1.)*smoothstep(.02,.15,abs(vH))*.15;
        float edge=smoothstep(6.4,7.8,max(abs(vW.x),abs(vW.z)));w=mix(w,vec3(.875,.953,.984),edge);gl_FragColor=vec4(w,1.);}` }));
  scene.add(water);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(); let moved = -9;
  addEventListener("pointermove", e => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); moved = performance.now(); });
  const fit = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", fit); fit();
  const gov = governor(pr => { renderer.setPixelRatio(pr); fit(); }, PR), U = hv.material.uniforms, clock = new THREE.Clock(), look = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; const e = ease(prog); if (bar) bar.style.transform = `scaleX(${prog})`;
    camera.position.set(0, lerp(17, 5, e), lerp(.1, 15, e)); camera.lookAt(0, 0, lerp(0, -2, e));
    ray.setFromCamera(ndc, camera); if (ray.ray.intersectPlane(plane, hit)) U.uMouse.value.set(hit.x, -hit.z);
    U.uAct.value = performance.now() - moved < 160 ? 1 : 0; U.uSize.value = .9; gpu.compute();                     // pass 1: cursor
    if (!calm && Math.random() < .06 + prog * .7) { U.uMouse.value.set((Math.random() - .5) * 11, (Math.random() - .5) * 11); U.uSize.value = .5; U.uAct.value = 1; } else U.uAct.value = 0;
    gpu.compute();                                                                                                   // pass 2: rain
    WU.uH.value = gpu.getCurrentRenderTarget(hv).texture; WU.uT.value = t;
    gov(); renderer.render(scene, camera); ready();
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
