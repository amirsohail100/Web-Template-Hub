(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Loader: count to 100, then slide away */
  const loader = document.getElementById('loader');
  const count = document.getElementById('count');
  const hero = document.getElementById('home');
  const finish = () => {
    loader.classList.add('done');
    hero.classList.add('ready');
    document.querySelectorAll('.hero .rv').forEach(el => el.classList.add('in'));
  };
  if (reduce) { loader.style.display = 'none'; finish(); }
  else {
    const start = performance.now(), dur = 1600;
    const step = now => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      count.innerHTML = String(Math.round(eased * 100)).padStart(3, '0') + '<span>%</span>';
      if (p < 1) requestAnimationFrame(step);
      else { loader.classList.add('hide-text'); setTimeout(finish, 250); }
    };
    requestAnimationFrame(step);
  }

  /* Header shadow on scroll */
  const header = document.getElementById('top');
  const onScroll = () => header.classList.toggle('scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile menu */
  const btn = document.getElementById('menuBtn');
  const mobile = document.getElementById('mobile');
  const setMenu = open => {
    mobile.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  btn.addEventListener('click', () => setMenu(!mobile.classList.contains('open')));
  mobile.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* Reveal on scroll */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.15 });
  document.querySelectorAll('.rv').forEach(el => { if (!el.closest('.hero')) io.observe(el); });

  /* Voice tabs with keyboard support */
  const quotes = [
    ['I bought one mug three years ago and now I cannot drink from anything else. It fits my hand perfectly.', 'Amara, potter & teacher'],
    ['We serve every cappuccino in the Dune Bowl studio cups. Guests ask about them every single morning.', 'Luis, café owner'],
    ['Every Saturday I come for the bread and the bud vase. The glaze changes with the light, and I love that.', 'Hana, weekend regular'],
  ];
  const tabs = [...document.querySelectorAll('#tabs [role="tab"]')];
  const quote = document.getElementById('quote');
  const cite = document.getElementById('cite');
  const panel = document.getElementById('panel');
  const select = i => {
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tabs[i].id);
    quote.classList.add('out');
    cite.style.opacity = 0;
    setTimeout(() => {
      quote.textContent = quotes[i][0];
      cite.textContent = quotes[i][1];
      quote.classList.remove('out');
      cite.style.opacity = 1;
    }, reduce ? 0 : 300);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      let n = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      if (n !== null) { e.preventDefault(); tabs[n].focus(); select(n); }
    });
  });
  cite.style.transition = 'opacity .3s';

  /* Form validation */
  const form = document.getElementById('signup');
  const status = document.getElementById('status');
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const setErr = (id, msg, field) => {
    document.getElementById(id).textContent = msg;
    if (field) field.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const consent = form.consent.checked;
    setErr('e-name', name.length < 2 ? 'Please enter your name.' : '', form.name);
    setErr('e-email', emailOk(email) ? '' : 'Please enter a valid email address.', form.email);
    setErr('e-consent', consent ? '' : 'Please accept to continue.', null);
    const bad = form.querySelector('[aria-invalid="true"]') || (!consent ? form.consent : null);
    if (name.length < 2 || !emailOk(email) || !consent) {
      status.textContent = '';
      (bad || form.querySelector('[aria-invalid="true"]') || form.consent).focus();
      return;
    }
    status.textContent = 'Thank you, ' + name.split(' ')[0] + '. You are on the list.';
    form.reset();
  });
  form.querySelectorAll('input').forEach(i => i.addEventListener('input', () => i.setAttribute('aria-invalid', 'false')));

  document.getElementById('year').textContent = new Date().getFullYear();
})();
