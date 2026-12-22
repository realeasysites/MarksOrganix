(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  // Storage can throw in some browsers / private modes.
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };

  const yr = $('#yr');
  if (yr) yr.textContent = new Date().getFullYear();

  // Age / patient gate, remembered for 30 days.
  const gate = $('#gate');
  if (gate) {
    const ok = Number(store.get('mo_gate') || 0);
    if (!ok || Date.now() - ok > 30 * 864e5) {
      gate.hidden = false;
      document.body.style.overflow = 'hidden';
      $('#gateYes').focus();
    }
    $('#gateYes').addEventListener('click', () => {
      store.set('mo_gate', String(Date.now()));
      gate.hidden = true;
      document.body.style.overflow = '';
    });
  }

  // Mobile menu
  const toggle = $('#menuToggle');
  const mnav = $('#mobileNav');
  if (toggle && mnav) {
    toggle.addEventListener('click', () => {
      const open = mnav.hidden;
      mnav.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    });
    $$('a', mnav).forEach((a) => a.addEventListener('click', () => { mnav.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }));
  }

  // Soil background follows the scroll: top of the page shows the straw and roots,
  // the bottom of the page shows the deep soil.
  const soil = $('.soil-bg img');
  if (soil) {
    let ticking = false;
    const place = () => {
      ticking = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      const range = Math.max(0, soil.offsetHeight - window.innerHeight);
      soil.style.transform = 'translate3d(0,' + (-range * p).toFixed(1) + 'px,0)';
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(place); } }, { passive: true });
    window.addEventListener('resize', place);
    soil.addEventListener('load', place);
    place();
  }

  // Reveal on scroll
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  // Site settings from the dashboard: banner, paused orders, Facebook feed.
  fetch('/api/config').then((r) => r.json()).then((cfg) => {
    const banner = $('#siteBanner');
    if (banner && cfg.banner) { banner.textContent = cfg.banner; banner.hidden = false; }
    const note = $('#pausedNote');
    if (note && cfg.ordersPaused) {
      note.textContent = cfg.pausedMessage || 'Order-ahead is paused right now. Give us a call or come on in.';
      note.hidden = false;
      const f = $('#orderForm');
      if (f) $$('input,textarea,button,select', f).forEach((el) => { el.disabled = true; });
    }
    if (cfg.facebookUrl) {
      const link = $('#fbLink');
      if (link) { link.href = cfg.facebookUrl; link.hidden = false; }
      const feed = $('#fbFeed');
      if (feed) {
        const src = 'https://www.facebook.com/plugins/page.php?href=' + encodeURIComponent(cfg.facebookUrl) +
          '&tabs=timeline&width=500&height=520&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false';
        feed.innerHTML = '<iframe title="Latest posts from Marks Organix on Facebook" src="' + src + '" height="520" loading="lazy" allow="encrypted-media"></iframe>';
        feed.hidden = false;
      }
    }
  }).catch(() => {});

  // Become-a-patient path picker
  const pathBtns = $$('.path');
  const cardPath = $('#cardPath');
  const cardFields = $('#cardFields');
  const pState = $('#pState');
  const setPath = (p) => {
    pathBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.path === p)));
    $$('.path-detail').forEach((d) => { d.hidden = d.dataset.detail !== p; });
    if (cardPath) cardPath.value = p;
    if (cardFields) cardFields.hidden = p === 'need';
    if (pState) {
      if (p === 'maine') pState.value = 'ME';
      else if (p === 'visiting' && pState.value === 'ME') pState.value = 'NH';
    }
  };
  pathBtns.forEach((b) => b.addEventListener('click', () => setPath(b.dataset.path)));

  // Order form toggles
  const oForm = $('#orderForm');
  if (oForm) {
    const sync = () => {
      const fd = new FormData(oForm);
      $('#oCardFields').hidden = fd.get('returning') !== 'no';
      $('#oCarField').hidden = fd.get('pickup') !== 'curbside';
      $('#oTimeField').hidden = fd.get('pickup_when') !== 'later';
    };
    oForm.addEventListener('change', sync);
    sync();
  }

  // Shared submit helper
  async function submit(form, url, build, msgEl, onDone) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      msgEl.textContent = '';
      msgEl.classList.remove('err');
      const body = build(new FormData(form), form);
      if (!body) return;
      btn.disabled = true;
      const label = btn.textContent;
      btn.textContent = 'Sending…';
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Something went wrong. Give us a call at 207-475-6247.');
        onDone();
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.classList.add('err');
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });
  }

  const fail = (el, text) => { el.textContent = text; el.classList.add('err'); return null; };

  const pForm = $('#patientForm');
  if (pForm) {
    const msg = $('#patientMsg');
    submit(pForm, '/api/patient', (fd, f) => {
      if (!fd.get('name') || !fd.get('phone')) return fail(msg, 'Add your name and phone so we can reach you.');
      if (!f.attest.checked) return fail(msg, 'Check the box confirming you are 18+ and a patient (or getting certified).');
      return {
        company: fd.get('company'),
        name: fd.get('name'), phone: fd.get('phone'), email: fd.get('email'),
        contact_pref: fd.get('contact_pref'), card_path: fd.get('card_path'),
        card_state: fd.get('card_state'), card_number: fd.get('card_number'), card_exp: fd.get('card_exp'),
        first_visit: fd.get('first_visit'), interests: fd.get('interests'), heard_from: fd.get('heard_from'),
        veteran: f.veteran.checked, club_optin: f.club_optin.checked, attest: true,
      };
    }, msg, () => { pForm.hidden = true; $('#patientDone').hidden = false; $('#patientDone').scrollIntoView({ block: 'center' }); });
  }

  if (oForm) {
    const msg = $('#orderMsg');
    submit(oForm, '/api/order', (fd, f) => {
      if (!fd.get('name') || !fd.get('phone')) return fail(msg, 'Add your name and phone so we can tell you when it is ready.');
      if (!String(fd.get('items') || '').trim()) return fail(msg, 'Tell us what you want us to pull for you.');
      if (!f.attest.checked) return fail(msg, 'Check the box confirming you are a medical patient.');
      const returning = fd.get('returning') !== 'no';
      return {
        company: fd.get('company'),
        name: fd.get('name'), phone: fd.get('phone'), contact_pref: fd.get('contact_pref'),
        returning, card_state: fd.get('card_state'), card_number: fd.get('card_number'), card_exp: fd.get('card_exp'),
        items: fd.get('items'), pickup: fd.get('pickup'), pickup_when: fd.get('pickup_when'),
        pickup_time: fd.get('pickup_time'), car: fd.get('car'), notes: fd.get('notes'), attest: true,
      };
    }, msg, () => { oForm.hidden = true; $('#orderDone').hidden = false; $('#orderDone').scrollIntoView({ block: 'center' }); });
  }

  const cForm = $('#clubForm');
  if (cForm) {
    const msg = $('#clubMsg');
    submit(cForm, '/api/club', (fd) => {
      if (!fd.get('phone') && !fd.get('email')) return fail(msg, 'Add a phone number or an email.');
      if (!$('#clubConsent').checked) return fail(msg, 'Check the box so we can send you perks.');
      return { company: fd.get('company'), phone: fd.get('phone'), email: fd.get('email'), consent: true };
    }, msg, () => { cForm.reset(); $('#clubConsent').checked = false; msg.textContent = "You're in. Watch for deals and new drops."; });
  }
})();
