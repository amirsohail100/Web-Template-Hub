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
  const PR = Math.min(devicePixelRatio, .8); renderer.setPixelRatio(PR);       // full-screen raymarching: render below native resolution and let the governor adapt
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  const U = { uT: { value: 0 }, uS: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uM: { value: new THREE.Vector2() } };
  // NEW TECHNIQUE: volumetric clouds. Each pixel marches a ray through a 3D noise density field (44 steps),
  // and at every cloudy sample marches a second short ray toward the sun to estimate how much light reaches it.
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: `void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform float uT,uS;uniform vec2 uRes,uM;
      float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.02+vec3(3.1,1.7,2.3);a*=.5;}return s;}
      float density(vec3 p){float layer=smoothstep(-1.2,.2,p.y)*smoothstep(4.5,2.,p.y);return clamp((fbm(p*.32+vec3(uT*.03,0.,0.))-.44)*3.2,0.,1.)*layer;}
      void main(){vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
        float e=.1+.62*sin(uS*3.14159);vec3 sun=normalize(vec3(.35,e,-.75));float warm=1.-smoothstep(.08,.5,e);
        vec3 ro=vec3(uM.x*2.,1.6+sin(uS*7.)*.7+uM.y*.4,-uS*70.-uT*1.5),rd=normalize(vec3(uv.x,uv.y-.1,-1.4));
        float sd=max(dot(rd,sun),0.);
        vec3 skyTop=mix(vec3(.15,.35,.8),vec3(.12,.12,.35),warm),skyHor=mix(vec3(.62,.8,.95),vec3(1.,.55,.3),warm);
        vec3 sky=mix(skyHor,skyTop,pow(clamp(rd.y*1.4+.15,0.,1.),.5));sky+=mix(vec3(1.,.9,.7),vec3(1.,.5,.2),warm)*(pow(sd,6.)*.4+pow(sd,300.)*3.);
        float a=0.,t=.2+hash(vec3(gl_FragCoord.xy,uT))*.4;vec3 acc=vec3(0.);
        for(int i=0;i<44;i++){vec3 p=ro+rd*t;float d=density(p);
          if(d>.01){float dl=density(p+sun*.9),li=exp(-dl*2.2);vec3 lc=mix(vec3(.38,.44,.58),mix(vec3(1.,.97,.9),vec3(1.,.7,.45),warm),li);
            float al=d*.22;acc+=(1.-a)*al*lc;a+=(1.-a)*al;if(a>.98)break;}
          t+=.55+t*.03;if(t>60.)break;}
        vec3 col=sky*(1.-a)+acc;col=mix(col,skyHor,clamp(t/70.,0.,1.)*.35*(1.-a));
        col*=1.-dot(uv,uv)*.25;col+=(hash(vec3(gl_FragCoord.xy,uT*3.))-.5)*.02;gl_FragColor=vec4(col,1.);}` }));
  quad.frustumCulled = false; scene.add(quad);
  const m = new THREE.Vector2(), fit = () => { renderer.setSize(innerWidth, innerHeight, false); const pr = renderer.getPixelRatio(); U.uRes.value.set(innerWidth * pr, innerHeight * pr); };
  addEventListener("pointermove", e => m.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1))); addEventListener("resize", fit); fit();
  const gov = governor(pr => { renderer.setPixelRatio(pr); fit(); }, PR), clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    U.uT.value = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; U.uS.value = prog; U.uM.value.lerp(m, .05); if (bar) bar.style.transform = `scaleX(${prog})`;
    gov(); renderer.render(scene, camera); ready();
  });
}).catch(e => { console.warn("3D disabled:", e); ready(); });
