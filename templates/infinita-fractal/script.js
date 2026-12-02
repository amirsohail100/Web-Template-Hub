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

import("three").then(THREE => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  const PR = Math.min(devicePixelRatio, .8); renderer.setPixelRatio(PR);
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  const U = { uT: { value: 0 }, uS: { value: 0 }, uP: { value: 2 }, uRes: { value: new THREE.Vector2(1, 1) }, uM: { value: new THREE.Vector2() } };
  // NEW TECHNIQUE: 3D fractal raymarching with a distance estimator. The "power" of the Mandelbulb formula is animated, so the whole shape morphs
  // from a smooth blob (power 2) into the full spiky form (power 8) as you scroll. Colours come from an orbit trap (how close each point gets to the origin).
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: `void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform float uT,uS,uP;uniform vec2 uRes,uM;
      vec2 de(vec3 pos){vec3 z=pos;float dr=1.,r=0.,trap=1e9;
        for(int i=0;i<7;i++){r=length(z);if(r>2.)break;float th=acos(clamp(z.z/r,-1.,1.)),ph=atan(z.y,z.x);dr=pow(r,uP-1.)*uP*dr+1.;float zr=pow(r,uP);th*=uP;ph*=uP;
          z=zr*vec3(sin(th)*cos(ph),sin(ph)*sin(th),cos(th))+pos;trap=min(trap,dot(z,z));}
        return vec2(.5*log(r)*r/dr,trap);}
      void main(){vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;float e=smoothstep(0.,1.,uS);
        float ang=uT*.08+uS*5.+uM.x*1.2,rad=mix(3.4,1.35,e);
        vec3 ro=vec3(sin(ang)*rad,.6+uM.y*.8+sin(uS*3.)*.3,cos(ang)*rad);
        vec3 ww=normalize(-ro),uu=normalize(cross(ww,vec3(0.,1.,0.))),vv=cross(uu,ww),rd=normalize(uv.x*uu+uv.y*vv+1.6*ww);
        float g=1.-clamp(length(uv),0.,1.);vec3 col=vec3(.02,.01,.05)+vec3(.12,.05,.2)*g*g;
        float b=dot(ro,rd),c=dot(ro,ro)-1.7*1.7,h=b*b-c;
        if(h>0.){float t=max(-b-sqrt(h),0.),tmax=-b+sqrt(h),trap=0.,steps=0.;bool hit=false;vec3 p=ro;
          for(int i=0;i<110;i++){p=ro+rd*t;vec2 d=de(p);trap=d.y;steps=float(i);if(d.x<.0006*t){hit=true;break;}t+=d.x*.85;if(t>tmax)break;}
          if(hit){vec2 k=vec2(.0012*t,0.);vec3 n=normalize(vec3(de(p+k.xyy).x-de(p-k.xyy).x,de(p+k.yxy).x-de(p-k.yxy).x,de(p+k.yyx).x-de(p-k.yyx).x));
            vec3 L=normalize(vec3(.6,.8,.4));float dif=max(dot(n,L),0.),ao=1.-steps/110.;
            vec3 pal=.5+.5*cos(6.2832*(sqrt(trap)*.9+vec3(0.,.33,.67))+uT*.15+uS*3.);
            col=pal*(dif*.9+.18)*ao*ao*1.5+pow(max(dot(reflect(rd,n),L),0.),24.)*.4+vec3(.5,.3,.9)*pow(1.-max(dot(n,-rd),0.),3.)*.35;}
          else col+=vec3(.5,.25,.9)*exp(-steps*.04)*.15;}
        gl_FragColor=vec4(pow(col,vec3(.4545)),1.);}` }));
  quad.frustumCulled = false; scene.add(quad);
  const m = new THREE.Vector2(), fit = () => { renderer.setSize(innerWidth, innerHeight, false); const pr = renderer.getPixelRatio(); U.uRes.value.set(innerWidth * pr, innerHeight * pr); };
  addEventListener("pointermove", e => m.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1))); addEventListener("resize", fit); fit();
  const gov = governor(pr => { renderer.setPixelRatio(pr); fit(); }, PR), clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = calm ? 0 : clock.getElapsedTime(); U.uT.value = t; prog += (target - prog) * .05; U.uS.value = prog; U.uM.value.lerp(m, .05);
    U.uP.value = lerp(2, 8, ease(seg(prog, 0, .55))) + .3 * Math.sin(t * .2); if (bar) bar.style.transform = `scaleX(${prog})`;
    gov(); renderer.render(scene, camera); ready();
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
