const SCENTS = [
  { name: "Argent", tint: [.62, .8, 1], css: "#9fd0ff", notes: "Cold metal, bergamot and white cedar.", price: "₹14,500" },
  { name: "Rose Mercure", tint: [1, .45, .62], css: "#ff7396", notes: "Damask rose, pink pepper and warm amber.", price: "₹16,000" },
  { name: "Solaire", tint: [1, .78, .3], css: "#ffc74d", notes: "Neroli, saffron and sun-dried vetiver.", price: "₹15,200" }
];
const tabs = document.getElementById("tabs");
tabs.innerHTML = SCENTS.map((s, i) => `<button type="button" role="tab" data-i="${i}" aria-selected="${i === 0}" class="${i === 0 ? "on" : ""}">${s.name}</button>`).join("");
function pick(i) {
  const s = SCENTS[i];
  tabs.querySelectorAll("button").forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", k === i); });
  document.documentElement.style.setProperty("--a", s.css);
  document.getElementById("sName").textContent = s.name; document.getElementById("sNotes").textContent = s.notes; document.getElementById("sPrice").textContent = s.price;
  dispatchEvent(new CustomEvent("scent", { detail: s.tint }));
}
tabs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) pick(+b.dataset.i); });
pick(0);
let target = 0, prog = 0;
addEventListener("scroll", () => { const m = document.documentElement.scrollHeight - innerHeight; target = m > 0 ? scrollY / m : 0; }, { passive: true });

Promise.all([import("three"), import("three/addons/postprocessing/EffectComposer.js"), import("three/addons/postprocessing/RenderPass.js"),
  import("three/addons/postprocessing/UnrealBloomPass.js"), import("three/addons/postprocessing/OutputPass.js")
]).then(([THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  // The whole page background is one fragment shader: 72-step raymarching through 7 smooth-blended liquid spheres,
  // with a procedural studio (softboxes) reflected in the chrome.
  const U = { uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uM: { value: new THREE.Vector2() }, uS: { value: 0 }, uTint: { value: new THREE.Vector3(...SCENTS[0].tint) } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: `void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform float uT,uS;uniform vec2 uRes,uM;uniform vec3 uTint;
      float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
      float map(vec3 p){
        float d=length(p-vec3(uM*vec2(2.6,1.6),0.))-.55;
        for(int i=0;i<6;i++){float f=float(i);
          vec3 c=vec3(sin(uT*.5+f*1.7)*1.8,cos(uT*.4+f*2.3)*1.2,sin(uT*.35+f*.9)*.8);
          d=smin(d,length(p-c)-(.5+.15*sin(f+uT)),.9);}
        return smin(d,p.y+2.2,.6);}
      vec3 nrm(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
      vec3 env(vec3 r){float y=r.y*.5+.5;vec3 c=mix(vec3(.02,.02,.04),vec3(.55,.6,.75),pow(y,1.5));
        c+=vec3(4.)*smoothstep(.93,.98,dot(r,normalize(vec3(.5,.7,.5))));
        c+=uTint*2.*smoothstep(.9,.97,dot(r,normalize(vec3(-.8,.2,.4))));
        c+=vec3(.6,1.,2.)*smoothstep(.92,.99,dot(r,normalize(vec3(.2,-.1,-.9))));return c;}
      void main(){vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
        vec3 ro=vec3(0.,uS*.6,6.-uS*1.8),rd=normalize(vec3(uv,-1.6));float t=0.;bool hit=false;vec3 p=ro;
        for(int i=0;i<72;i++){p=ro+rd*t;float d=map(p);if(d<.002){hit=true;break;}t+=d;if(t>14.)break;}
        vec3 col=env(rd)*.3;
        if(hit){vec3 n=nrm(p),r=reflect(rd,n);float fr=pow(1.+dot(rd,n),3.);
          col=env(r)*(.55+.45*fr)*mix(vec3(1.),uTint,.35)+fr*fr*uTint*.4;}
        col*=1.-dot(uv,uv)*.5;col+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5)*.03;
        gl_FragColor=vec4(pow(max(col,0.),vec3(2.2)),1.);}` }));
  quad.frustumCulled = false; scene.add(quad);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .5, .6, .8)); composer.addPass(new OutputPass());
  const goal = new THREE.Vector3(...SCENTS[0].tint), m = new THREE.Vector2();
  addEventListener("scent", e => goal.set(...e.detail));
  addEventListener("pointermove", e => m.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)));
  const fit = () => { const pr = renderer.getPixelRatio(); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); U.uRes.value.set(innerWidth * pr, innerHeight * pr); };
  addEventListener("resize", fit); fit();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    U.uT.value = calm ? 0 : clock.getElapsedTime(); prog += (target - prog) * .05; U.uS.value = prog;
    U.uM.value.lerp(m, .06); U.uTint.value.lerp(goal, .05);
    composer.render();
  });
}).catch(e => console.warn("3D disabled:", e));
