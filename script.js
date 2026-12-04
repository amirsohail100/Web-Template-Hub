(() => {
  "use strict";
  // Each template lives in templates/<id>/index.html
  const TEMPLATES = [
    { id:"ascend", name:"Ascend", cat:"SaaS & Product", desc:"A dark, glowing landing page for a business-growth product, with a 3D hero.", tags:["3D","Landing","Dark"], c:["#04060f","#5df0a8","#eafff5"], t:"Scale smarter" },
    { id:"flowstate", name:"Flowstate", cat:"SaaS & Product", desc:"A calm product page built around deep work and fewer distractions.", tags:["App","Focus","3D"], c:["#0d0f1a","#8ea2ff","#f1f3ff"], t:"Deep work" },
    { id:"focusforge", name:"FocusForge", cat:"SaaS & Product", desc:"A bold 3D productivity studio page with a technical, tool-like feel.", tags:["3D","Studio","Bold"], c:["#0b0c10","#ff7a3d","#f5efe9"], t:"Forge focus" },
    { id:"orbit", name:"Orbit", cat:"SaaS & Product", desc:"A command-center style landing page for a productivity dashboard.", tags:["Dashboard","3D","Dark"], c:["#05060c","#7cf7d4","#e9fffa"], t:"Command center" },
    { id:"loopstack", name:"Loopstack", cat:"SaaS & Product", desc:"A clean, lightweight product page with no external libraries needed.", tags:["Light","Fast","Startup"], c:["#f6f7fb","#4f46e5","#14162b"], t:"Loop faster" },
    { id:"gravity", name:"Gravity", cat:"Studio & Portfolio", desc:"A digital studio site with strong type and a confident blue accent.", tags:["Agency","Type","3D"], c:["#f2f2ee","#0e2ac5","#0a0a0a"], t:"Digital studio" },
    { id:"lumora", name:"Lumora", cat:"Studio & Portfolio", desc:"An independent design and engineering studio with a project modal and mobile menu.", tags:["Agency","Modal","Portfolio"], c:["#0c0c10","#c9b8ff","#f4f1ff"], t:"Design & code" },
    { id:"marcus-vane", name:"Marcus Vane", cat:"Studio & Portfolio", desc:"A personal-brand site for a founder, investor and operator.", tags:["Personal","Portfolio","Bold"], c:["#08080a","#ff3b1d","#f5f2ee"], t:"Founder. Investor." },
    { id:"kimi-site", name:"Kimi Antonelli", cat:"Studio & Portfolio", desc:"A racing-driver site with a 3D hero, season timeline and paddock section. Split into modules.", tags:["Sports","3D","Multi-file"], c:["#07090f","#00d2be","#eef6f5"], t:"Racing systems" },
    { id:"kilnco", name:"Kiln & Co.", cat:"Brand & Shop", desc:"A warm brand page for small-batch handmade ceramics.", tags:["Shop","Craft","Light"], c:["#f4efe6","#b5532b","#1d1a16"], t:"Handmade ceramics" },
    { id:"soda", name:"Diet Soda", cat:"Brand & Shop", desc:"A product launch page for a drink, with a 3D can and GSAP motion.", tags:["Product","3D","Launch"], c:["#0a0a0a","#ffffff","#ffffff"], t:"Pure zero" },
    { id:"laocoon", name:"Laocoön", cat:"3D & Sci-fi", desc:"An interactive showcase of the Laocoön statue, rendered in 3D.", tags:["3D","Museum","Interactive"], c:["#121110","#d9c7a4","#f3ecdf"], t:"The statue" },
    { id:"orion-hologram", name:"Orion", cat:"3D & Sci-fi", desc:"A holographic assistant interface with glowing sci-fi typography.", tags:["Sci-fi","3D","Interface"], c:["#020a12","#27e1ff","#d9f9ff"], t:"Orion AI" },
    { id:"overload", name:"Overload", cat:"3D & Sci-fi", desc:"A reactor-core experience with heavy industrial type and 3D visuals.", tags:["Sci-fi","3D","Industrial"], c:["#0c0807","#ff4d2e","#fff0ea"], t:"Reactor core" },
    { id:"crumb-bakery", name:"Crumb & Co.", cat:"Brand & Shop", desc:"A warm bakery page with a menu filter, a three-step process and visiting hours.", tags:["Shop","Food","3D"], c:["#f6f0e4","#c2692a","#2a1d14"], t:"Slow-fermented bread" },
    { id:"northline", name:"Northline", cat:"Studio & Portfolio", desc:"An architecture studio site with a project list that updates a live detail panel.", tags:["Architecture","Portfolio","3D"], c:["#f2f2ee","#1b3dd9","#0a0a0a"], t:"Quiet buildings" },
    { id:"ledgerly", name:"Ledgerly", cat:"SaaS & Product", desc:"A dark personal-finance dashboard with tabs, a savings chart and goal trackers.", tags:["Dashboard","Finance","3D"], c:["#05060c","#7cf7d4","#e6ebf7"], t:"Know your money" },
    { id:"dev-malhotra", name:"Dev Malhotra", cat:"Studio & Portfolio", desc:"A bold music-producer site with a genre marquee, track list, count-up stats and a booking form.", tags:["Music","Personal","3D"], c:["#08080a","#ff3b1d","#f3f1ea"], t:"Dev Malhotra" },
    { id:"brewzero", name:"Brew Zero", cat:"Brand & Shop", desc:"A cold-brew product launch where choosing a flavour re-colours the can and the page.", tags:["Product","Launch","3D"], c:["#0a0a0a","#e8b27a","#ffffff"], t:"Cold brew. Zero sugar." },
    { id:"nebula-atlas", name:"Nebula Atlas", cat:"3D & Sci-fi", desc:"A scroll-driven fly-through of a 70,000-star spiral galaxy, with bloom and a live progress meter.", tags:["3D","Space","Scroll"], c:["#02030a","#8aa4ff","#e9edff"], t:"Fly through a galaxy" },
    { id:"tidal-retreat", name:"Tidal", cat:"Brand & Shop", desc:"An island resort page over a real-time GPU ocean, with boats, palms, birds and clouds.", tags:["3D","Travel","Ocean"], c:["#2f7fc4","#ffd9a0","#ffffff"], t:"Wake up on the water" },
    { id:"hexa-cloud", name:"Hexa", cat:"SaaS & Product", desc:"A cloud-compute page with 7,056 live hex towers that react to your mouse, clicks and three cluster scenarios.", tags:["3D","Interactive","Neon"], c:["#04060f","#4de8ff","#e8f3ff"], t:"Scales like a honeycomb" },
    { id:"prism-gallery", name:"Prism", cat:"Studio & Portfolio", desc:"A glass-art museum with real refractive, iridescent glass and chromatic aberration.", tags:["3D","Glass","Museum"], c:["#0b0a14","#ff7ad9","#f3f0ff"], t:"Light, bent" },
    { id:"ember-planet", name:"Pyra", cat:"3D & Sci-fi", desc:"A game launch page built around a procedural lava planet, with 9,000 asteroids, embers and bloom.", tags:["3D","Shader","Space"], c:["#030204","#ff5a1a","#fbeee4"], t:"Colonise a volcano" },
    { id:"mercurio-liquid", name:"Mercurio", cat:"Brand & Shop", desc:"A perfume house with a full-screen raymarched liquid-metal background that follows your cursor.", tags:["3D","Raymarch","Luxury"], c:["#06070d","#9fd0ff","#f2f3fa"], t:"Liquid, remembered" },
    { id:"verdant-field", name:"Verdant", cat:"Brand & Shop", desc:"An eco-lodge page over 180,000 wind-blown grass blades, dusk mountains and fireflies.", tags:["3D","Nature","Dusk"], c:["#f2a066","#ffc77a","#fff7ea"], t:"Sleep where the grass sings" },
    { id:"nightgrid", name:"Nightgrid", cat:"SaaS & Product", desc:"A smart-city platform over a rainy neon city: 5,000 towers, reflective street and flying traffic.", tags:["3D","Cyber","City"], c:["#0a0420","#33e0ff","#f1ecff"], t:"City after dark" },
    { id:"morphic-ai", name:"Morphic", cat:"SaaS & Product", desc:"An AI product page where 120,000 particles morph between four shapes as you pick a mode.", tags:["3D","Particles","AI"], c:["#05030f","#a78bff","#f0ecff"], t:"Changes shape" },
    { id:"veil-atelier", name:"Veil", cat:"Brand & Shop", desc:"A couture atelier with a live cloth simulation you can poke with your cursor.", tags:["3D","Physics","Fashion"], c:["#e9e1d3","#7a1626","#2a1b18"], t:"Fabric, in motion" },
    { id:"helios-solar", name:"Helios", cat:"SaaS & Product", desc:"A solar-farm page where scroll runs a full day, with sun-tracking panels and a live output readout.", tags:["3D","Sky","Energy"], c:["#0b1b2e","#ffc24d","#ffffff"], t:"Follows the sun" },
    { id:"shoal-ocean", name:"Shoal", cat:"Brand & Shop", desc:"A reef charity page with a 700-fish boids school that avoids your cursor, caustics and god rays.", tags:["3D","Boids","Ocean"], c:["#03324a","#ffb347","#eafcff"], t:"Swim with the reef" },
    { id:"velox-kinetic", name:"Velox", cat:"Brand & Shop", desc:"A running-shoe launch where scroll speed drives a warping tunnel with motion trails.", tags:["3D","Speed","Post-FX"], c:["#040404","#c8ff2e","#f6f6f0"], t:"Run faster" },
    { id:"summit-topo", name:"Summit", cat:"SaaS & Product", desc:"A trail-map app page with a contour-line terrain shader and a scroll-driven trail flythrough.", tags:["3D","Terrain","Maps"], c:["#efe7d6","#e8590c","#2b2118"], t:"Read the mountain" },
    { id:"fizzo-cola", name:"Fizzo", cat:"Brand & Shop", desc:"A cola launch told as one long scroll: can drop, pop, fizz eruption, tumbling ice and a filling glass.", tags:["3D","Story","Cola"], c:["#240409","#ff2a3d","#fff6ee"], t:"Taste the pop" },
    { id:"sunpress-juice", name:"Sunpress", cat:"Brand & Shop", desc:"Orange juice in five acts: the fruit rolls in, peels open, bursts into droplets and pours into a glass.", tags:["3D","Story","Juice"], c:["#ff9d1a","#3a1500","#fff4d6"], t:"Squeezed this morning" },
    { id:"halo-audio", name:"Halo", cat:"Brand & Shop", desc:"Headphones that come apart with live labels, and visuals driven by a built-in Web Audio beat.", tags:["3D","Audio","Exploded"], c:["#07070b","#ff6a2b","#f4f1ee"], t:"Hear everything" },
    { id:"aurelle-watch", name:"Aurelle", cat:"Brand & Shop", desc:"A mechanical watch that opens to eight meshing gears, a swinging balance wheel and rack-focus depth of field.", tags:["3D","Luxury","Gears"], c:["#07110d","#d9a441","#efe9dc"], t:"Time, by hand" },
    { id:"aquor-ripple", name:"Aquor", cat:"Brand & Shop", desc:"A mineral water brand over a live GPU wave simulation. Touch the water and scroll to bring the rain.", tags:["3D","GPGPU","Water"], c:["#dff3fb","#1b8fb0","#0d2b3a"], t:"Still water, stirred" },
    { id:"auralis-aurora", name:"Auralis", cat:"3D & Sci-fi", desc:"Northern-lights trips under 262,144 GPU particles flowing through a curl-noise field, mirrored in a lake.", tags:["3D","GPGPU","Aurora"], c:["#02050c","#4dffb0","#e9fff6"], t:"Chase the lights" },
    { id:"cirrus-air", name:"Cirrus Air", cat:"Brand & Shop", desc:"An airline page flying through real volumetric clouds from sunrise to sunset.", tags:["3D","Raymarch","Sky"], c:["#7fb4e6","#ff8a3d","#ffffff"], t:"Fly above it all" },
    { id:"infinita-fractal", name:"Infinita", cat:"3D & Sci-fi", desc:"A generative art museum with a live Mandelbulb that morphs as you scroll and dive in.", tags:["3D","Fractal","Art"], c:["#05020d","#c58bff","#f3ecff"], t:"Infinity, up close" },
    { id:"orbita-satellite", name:"Orbita", cat:"3D & Sci-fi", desc:"Satellite internet with a procedural Earth, a 600-satellite mesh and live ground links.", tags:["3D","Planet","Space"], c:["#02040a","#4dd0ff","#e8f3ff"], t:"Internet from orbit" },
    { id:"voltz-energy", name:"Voltz", cat:"Brand & Shop", desc:"An energy drink with 3D lettering, procedural lightning that follows your cursor, and a surge flash.", tags:["3D","Lightning","Energy"], c:["#050505","#ffe600","#f7f4e8"], t:"Charge on" },

    { id:"dunmore-whisky", name:"Dunmore Reserve", cat:"Brand & Shop", desc:"An eighteen-year whisky with a studio-lit glass bottle that tilts and pours into a tumbler with an ice sphere.", tags:["3D","Product","Glass"], c:["#0a0604","#d9a441","#f3e6d3"], t:"Eighteen years in oak" },
    { id:"nova-phone", name:"Nova 15", cat:"Brand & Shop", desc:"A smartphone modelled part by part, with a live screen, a three-lens camera island and exploded internals.", tags:["3D","Product","Phone"], c:["#07080c","#7aa2ff","#f2f4f8"], t:"Nova 15" },
    { id:"kestrel-lens", name:"Kestrel 50", cat:"Brand & Shop", desc:"A camera lens you can slice open: seven glass elements, nine iris blades and a live f-number.", tags:["3D","Product","Optics"], c:["#0b0c0e","#ffb020","#eeeeea"], t:"Sharp wide open" },
    { id:"pebble-buds", name:"Pebble Buds", cat:"Brand & Shop", desc:"Earbuds in a hinged case that fly out, pull apart and show noise cancelling as live waveforms.", tags:["3D","Product","Audio"], c:["#0c1f22","#ff7a59","#eef7f5"], t:"Quiet, in your pocket" },
    { id:"rouge-atelier", name:"Rouge Atelier", cat:"Brand & Shop", desc:"A lipstick with a real twist mechanism that swipes a live-painted swatch, then fans out five shades.", tags:["3D","Product","Beauty"], c:["#f3dcd6","#b0123a","#3a1620"], t:"Colour, with weight" },
    { id:"tideline-can", name:"Tideline", cat:"Brand & Shop", desc:"A scale-accurate aluminium can with a stay-on tab that opens, mist, running condensation and a flavour lineup.", tags:["3D","Product","Can"], c:["#0a3a4f","#7df0d4","#effcff"], t:"Cold, clear, fizzing" },

  ];
  const $ = (s, r = document) => r.querySelector(s);
  const url = t => `templates/${t.id}/index.html`;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cat = "All", q = "", cur = 0, timer;

  const mock = t => `<span class="mock" style="--m-bg:${t.c[0]};--m-ac:${t.c[1]};--m-fg:${t.c[2]}">
    <span class="m-nav"><span>${t.name}</span><i></i></span>
    <span class="m-hero"><b>${t.t}</b><i></i></span>
    <span class="m-row"><i></i><i></i><i></i></span></span>`;
  const paint = (el, t) => { el.style.cssText = `--m-bg:${t.c[0]};--m-ac:${t.c[1]};--m-fg:${t.c[2]}`;
    el.innerHTML = `<span class="m-nav"><span>${t.name}</span><i></i></span><span class="m-hero"><b>${t.t}</b><i></i></span><span class="m-row"><i></i><i></i><i></i></span>`; };

  /* Hero stage: rotates through templates, click opens the live preview */
  const stage = { mock:$("#stageMock"), name:$("#stageName"), cat:$("#stageCat"), url:$("#stageUrl"), dots:$("#stageDots") };
  let s = 0;
  stage.dots.innerHTML = TEMPLATES.map((t, i) => `<button type="button" role="tab" aria-label="${t.name}" data-i="${i}"></button>`).join("");
  function showStage(i) {
    s = (i + TEMPLATES.length) % TEMPLATES.length; const t = TEMPLATES[s];
    paint(stage.mock, t); stage.name.textContent = t.name; stage.cat.textContent = t.cat; stage.url.textContent = `templates/${t.id}`;
    stage.dots.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-selected", k === s));
  }
  const play = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => showStage(s + 1), 3800); };
  stage.dots.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { showStage(+b.dataset.i); play(); } });
  $("#stageFrame").addEventListener("click", () => openModal(s));
  showStage(0); play();

  /* Gallery */
  const cats = ["All", ...new Set(TEMPLATES.map(t => t.cat))];
  $("#chips").innerHTML = cats.map(c => `<button type="button" class="chip" aria-pressed="${c === "All"}">${c}</button>`).join("");
  $("#chips").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return;
    cat = b.textContent; document.querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", x === b)); render(); });
  $("#search").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); render(); });

  function visible() {
    return TEMPLATES.filter(t => (cat === "All" || t.cat === cat) &&
      (!q || [t.name, t.cat, t.desc, ...t.tags].join(" ").toLowerCase().includes(q)));
  }
  function render() {
    const list = visible();
    $("#grid").innerHTML = list.map(t => `<article class="card">${mock(t)}
      <div class="card-body"><span class="cat">${t.cat}</span><h3>${t.name}</h3><p>${t.desc}</p>
      <div class="tags">${t.tags.map(x => `<span>${x}</span>`).join("")}</div>
      <div class="card-actions"><button type="button" class="btn btn-sm" data-id="${t.id}">Preview</button>
      <a class="btn btn-sm btn-ghost" href="${url(t)}" target="_blank" rel="noopener">Open in new tab</a></div></div></article>`).join("");
    $("#empty").hidden = list.length > 0;
  }
  $("#grid").addEventListener("click", e => { const b = e.target.closest("button[data-id]");
    if (b) openModal(TEMPLATES.findIndex(t => t.id === b.dataset.id), b); });
  $("#count").textContent = TEMPLATES.length;
  $("#randomBtn").addEventListener("click", e => openModal(Math.floor(Math.random() * TEMPLATES.length), e.currentTarget));

  /* Live preview modal */
  const modal = $("#modal"), frame = $("#mFrame"); let opener;
  function openModal(i, from) {
    cur = (i + TEMPLATES.length) % TEMPLATES.length; const t = TEMPLATES[cur];
    opener = from || document.activeElement;
    $("#mTitle").textContent = t.name; $("#mCat").textContent = t.cat;
    $("#mOpen").href = url(t); frame.src = url(t);
    modal.hidden = false; document.body.style.overflow = "hidden"; $("#close").focus();
  }
  function closeModal() { modal.hidden = true; frame.src = "about:blank"; document.body.style.overflow = ""; opener && opener.focus && opener.focus(); }
  $("#close").addEventListener("click", closeModal);
  $("#prev").addEventListener("click", () => openModal(cur - 1, opener));
  $("#next").addEventListener("click", () => openModal(cur + 1, opener));
  document.querySelector(".seg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
    document.querySelectorAll(".seg button").forEach(x => x.classList.toggle("on", x === b)); frame.style.width = b.dataset.w; });
  document.addEventListener("keydown", e => { if (modal.hidden) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "ArrowRight") $("#next").click();
    if (e.key === "ArrowLeft") $("#prev").click(); });

  render();
})();
