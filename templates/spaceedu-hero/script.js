(function(){
  "use strict";

  /* ───────── Planet switcher ───────── */
  var ORDER = ['earth','venus','mars'];
  var DATA = {
    earth: {
      name: 'EARTH',
      still: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260827_202133_508c64b8-a31e-4290-bdfc-1187df70e0a6.png',
      lede: 'Learn more about the fascinating details that we call our home, Planet Earth. Course enrollment <br>starts today. Early Bird tickets typically last a week, don&rsquo;t miss out!'
    },
    venus: {
      name: 'VENUS',
      still: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260827_202133_cf55d1d8-7b59-4a64-80da-d72052ae974e.png',
      lede: 'The hottest world in our solar system, wrapped in clouds of sulfuric acid. Course enrollment <br>starts today. Early Bird tickets typically last a week, don&rsquo;t miss out!'
    },
    mars: {
      name: 'MARS',
      still: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260827_202133_0ba6de7c-285d-43dc-b7ab-8c54c73707cb.png',
      lede: 'The rust-red desert world, home to the tallest volcano we know of. Course enrollment <br>starts today. Early Bird tickets typically last a week, don&rsquo;t miss out!'
    }
  };

  var sky = document.querySelector('.sky');
  var videos = Array.prototype.slice.call(document.querySelectorAll('.sky video'));
  var titleLine = document.querySelector('h1.title .ent-line');
  var lede = document.querySelector('p.lede');
  var slotL = document.querySelector('.planet-l');
  var slotR = document.querySelector('.planet-r');
  var labelL = document.querySelector('.label-l');
  var labelR = document.querySelector('.label-r');
  var slots = [slotL, slotR];

  var current = null;

  function videoFor(planet){
    return videos.filter(function(v){ return v.dataset.planet === planet; })[0];
  }

  function ensureSrc(video){
    if(!video.getAttribute('src') && video.dataset.src){
      video.setAttribute('src', video.dataset.src);
    }
  }

  function show(next){
    if(ORDER.indexOf(next) === -1 || next === current) return;
    current = next;

    videos.forEach(function(v){
      var isMatch = v.dataset.planet === next;
      if(isMatch){
        ensureSrc(v);
        v.classList.add('is-active');
        var p = v.play();
        if(p && p.catch) p.catch(function(){});
      } else {
        v.classList.remove('is-active');
        v.pause();
      }
    });

    sky.style.backgroundImage = "url('" + DATA[next].still + "')";

    titleLine.textContent = DATA[next].name;
    lede.innerHTML = DATA[next].lede;

    var rest = ORDER.filter(function(p){ return p !== next; });
    var slotPlanets = [rest[0], rest[1]];

    slots.forEach(function(slot, i){
      var planet = slotPlanets[i];
      var imgs = slot.querySelectorAll('img');
      imgs.forEach(function(img){
        img.classList.toggle('is-shown', img.dataset.planet === planet);
      });
      slot.dataset.planet = planet;
      slot.setAttribute('aria-label', 'Show ' + DATA[planet].name);
    });

    labelL.textContent = DATA[slotPlanets[0]].name;
    labelR.textContent = DATA[slotPlanets[1]].name;
  }

  function warm(planet){
    var v = videoFor(planet);
    if(v && !v.getAttribute('src') && v.dataset.src){
      v.preload = 'auto';
      v.setAttribute('src', v.dataset.src);
      v.load();
    }
  }

  slots.forEach(function(slot){
    slot.addEventListener('click', function(){ show(this.dataset.planet); });
    ['pointerenter','focus'].forEach(function(evt){
      slot.addEventListener(evt, function(){ warm(this.dataset.planet); });
    });
  });

  show('earth');

  var warmAllTimer = function(){
    ORDER.forEach(warm);
  };
  if('requestIdleCallback' in window){
    requestIdleCallback(warmAllTimer, { timeout: 4000 });
  } else {
    setTimeout(warmAllTimer, 2500);
  }

  /* ───────── Burger menu ───────── */
  var navrow = document.getElementById('navrow');
  var burger = document.getElementById('burger');
  var nav = document.getElementById('site-nav');

  function setOpen(open){
    navrow.dataset.open = open ? 'true' : 'false';
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  setOpen(false);

  burger.addEventListener('click', function(e){
    e.stopPropagation();
    setOpen(navrow.dataset.open !== 'true');
  });

  document.addEventListener('click', function(e){
    if(navrow.dataset.open === 'true' && !nav.contains(e.target) && !burger.contains(e.target)){
      setOpen(false);
    }
  });

  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && navrow.dataset.open === 'true'){
      setOpen(false);
      burger.focus();
    }
  });

  nav.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click', function(){ setOpen(false); });
  });

  /* ───────── Entrance animation ───────── */
  var html = document.documentElement;
  if(html.classList.contains('anim')){
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    var guard = new Promise(function(resolve){ setTimeout(resolve, 500); });

    Promise.race([fontsReady, guard]).then(function(){
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){
          html.classList.add('play');
          setTimeout(function(){
            html.classList.remove('anim');
            html.classList.remove('play');
          }, 2150);
        });
      });
    });
  }
})();