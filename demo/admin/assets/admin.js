(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const digits = (p) => String(p || '').replace(/\D/g, '');
  const when = (s) => {
    const d = new Date(String(s).replace(' ', 'T') + 'Z');
    return isNaN(d) ? s : d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  async function api(path, opts = {}) {
    const res = await fetch('/admin/api' + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    });
    if (res.status === 401) { location.href = '/admin/login'; throw new Error('signed out'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  // Tabs
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('.tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    $$('.panel').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
    load(b.dataset.tab);
  }));

  const filters = { orders: 'open', patients: 'new' };
  const bindFilters = (id, key) => $$('#' + id + ' button').forEach((b) => b.addEventListener('click', () => {
    $$('#' + id + ' button').forEach((x) => x.classList.toggle('on', x === b));
    filters[key] = b.dataset.f;
    load(key);
  }));
  bindFilters('orderFilters', 'orders');
  bindFilters('patientFilters', 'patients');

  async function summary() {
    try {
      const s = await api('/summary');
      $('#sOrders').textContent = s.openOrders;
      $('#sPatients').textContent = s.newPatients;
      $('#sMonth').textContent = s.patientsThisMonth;
      $('#sClub').textContent = s.club;
    } catch {}
  }

  const contactBtns = (r, readyText) => {
    const d = digits(r.phone);
    const sms = readyText ? `sms:+1${d.slice(-10)}?&body=${encodeURIComponent(readyText)}` : `sms:+1${d.slice(-10)}`;
    return `<a href="${sms}">Text</a><a href="tel:+1${d.slice(-10)}">Call</a>${r.email ? `<a href="mailto:${esc(r.email)}">Email</a>` : ''}`;
  };

  const cardLine = (r, kind) => r.has_card
    ? `<dt>Card #</dt><dd><span data-card="${kind}:${r.id}">${esc(r.card_masked)}</span> <button class="link show-card" data-kind="${kind}" data-id="${r.id}">Show</button></dd>`
    : '';

  const ORDER_LABEL = { new: 'New', ready: 'Ready for pickup', picked_up: 'Picked up', cancelled: 'Cancelled' };
  const PATIENT_LABEL = { new: 'New', contacted: 'Contacted', verified: 'Verified', first_visit: 'First visit done', closed: 'Closed' };
  const PATH_LABEL = { maine: 'Maine card', visiting: 'Out-of-state card', need: 'Needs a card' };

  function renderOrders(rows) {
    const f = filters.orders;
    rows = rows.filter((r) => f === 'all' || (f === 'open' ? ['new', 'ready'].includes(r.status) : r.status === f));
    if (!rows.length) return '<p class="empty">Nothing here right now.</p>';
    return rows.map((r) => {
      const first = esc(String(r.name).split(' ')[0]);
      const ready = `Hi ${first}, your Marks Organix order is ready${r.pickup === 'curbside' ? '. Text us when you pull in and we will bring it out' : ' at the counter'}. 134 State Rd, Kittery.`;
      return `<article class="item ${r.status === 'new' ? 'new' : ''}" data-id="${r.id}">
        <div class="item-head"><h3>${esc(r.name)}</h3><span class="when">#${r.id} · ${when(r.created_at)}</span></div>
        <div class="badges">
          <span class="badge">${ORDER_LABEL[r.status] || r.status}</span>
          <span class="badge">${r.pickup === 'curbside' ? 'Curbside' : 'In-store'}</span>
          <span class="badge">${r.pickup_when === 'later' ? 'Later: ' + esc(r.pickup_time || 'time not given') : 'ASAP'}</span>
          ${r.is_returning ? '<span class="badge green">Returning patient</span>' : '<span class="badge red">First time — check card</span>'}
          <span class="badge">Prefers ${esc(r.contact_pref || 'text')}</span>
        </div>
        <div class="items">${esc(r.items)}</div>
        <dl class="kv">
          <dt>Phone</dt><dd>${esc(r.phone)}</dd>
          ${r.car ? `<dt>Car</dt><dd>${esc(r.car)}</dd>` : ''}
          ${r.card_state ? `<dt>Card state</dt><dd>${esc(r.card_state)}${r.card_exp ? ' · exp ' + esc(r.card_exp) : ''}</dd>` : ''}
          ${cardLine(r, 'orders')}
          ${r.notes ? `<dt>Notes</dt><dd>${esc(r.notes)}</dd>` : ''}
        </dl>
        <div class="actions">
          ${r.status === 'new' ? `<button class="primary" data-status="ready">Mark ready</button>` : ''}
          ${r.status === 'ready' ? `<button class="primary" data-status="picked_up">Picked up</button>` : ''}
          ${contactBtns(r, r.status !== 'picked_up' && r.status !== 'cancelled' ? ready : '')}
          <select data-set-status aria-label="Change status">${Object.entries(ORDER_LABEL).map(([k, v]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <button class="del" data-del="orders">Delete</button>
        </div>
        <textarea class="notes-box" data-notes placeholder="Shop notes (only you see these)">${esc(r.owner_notes || '')}</textarea>
      </article>`;
    }).join('');
  }

  function renderPatients(rows) {
    const f = filters.patients;
    rows = rows.filter((r) => f === 'all' || r.status === f);
    if (!rows.length) return '<p class="empty">Nothing here right now.</p>';
    return rows.map((r) => `<article class="item ${r.status === 'new' ? 'new' : ''}" data-id="${r.id}">
        <div class="item-head"><h3>${esc(r.name)}</h3><span class="when">#${r.id} · ${when(r.created_at)}</span></div>
        <div class="badges">
          <span class="badge">${PATIENT_LABEL[r.status] || r.status}</span>
          <span class="badge ${r.card_path === 'need' ? 'red' : 'green'}">${PATH_LABEL[r.card_path] || r.card_path}${r.card_state && r.card_path !== 'need' ? ' · ' + esc(r.card_state) : ''}</span>
          ${r.veteran ? '<span class="badge green">Veteran</span>' : ''}
          ${r.club_optin ? '<span class="badge">Perks club</span>' : ''}
          <span class="badge">Prefers ${esc(r.contact_pref || 'text')}</span>
        </div>
        <dl class="kv">
          <dt>Phone</dt><dd>${esc(r.phone)}</dd>
          ${r.email ? `<dt>Email</dt><dd>${esc(r.email)}</dd>` : ''}
          ${r.card_exp ? `<dt>Card expires</dt><dd>${esc(r.card_exp)}</dd>` : ''}
          ${cardLine(r, 'patients')}
          <dt>First visit</dt><dd>${{ in_store: 'In the shop', curbside: 'Curbside', not_sure: 'Not sure yet' }[r.first_visit] || '—'}</dd>
          ${r.interests ? `<dt>Looking for</dt><dd>${esc(r.interests)}</dd>` : ''}
          ${r.heard_from ? `<dt>Heard from</dt><dd>${esc(r.heard_from)}</dd>` : ''}
        </dl>
        <div class="actions">
          ${r.status === 'new' ? `<button class="primary" data-status="contacted">Mark contacted</button>` : ''}
          ${r.status === 'contacted' ? `<button class="primary" data-status="verified">Card verified</button>` : ''}
          ${r.status === 'verified' ? `<button class="primary" data-status="first_visit">First visit done</button>` : ''}
          ${contactBtns(r, '')}
          <select data-set-status aria-label="Change status">${Object.entries(PATIENT_LABEL).map(([k, v]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <button class="del" data-del="patients">Delete</button>
        </div>
        <textarea class="notes-box" data-notes placeholder="Shop notes (only you see these)">${esc(r.owner_notes || '')}</textarea>
      </article>`).join('');
  }

  function renderClub(rows) {
    if (!rows.length) return '<p class="empty">No one yet. The signup is in the Perks section of the site.</p>';
    return rows.map((r) => `<article class="item" data-id="${r.id}">
      <div class="item-head"><h3>${esc(r.name || r.phone || r.email)}</h3><span class="when">${when(r.created_at)} · ${esc(r.source || '')}</span></div>
      <dl class="kv">${r.phone ? `<dt>Phone</dt><dd>${esc(r.phone)}</dd>` : ''}${r.email ? `<dt>Email</dt><dd>${esc(r.email)}</dd>` : ''}</dl>
      <div class="actions"><button class="del" data-del="club">Delete</button></div>
    </article>`).join('');
  }

  async function load(tab) {
    summary();
    try {
      if (tab === 'orders') $('#orderList').innerHTML = renderOrders(await api('/orders'));
      if (tab === 'patients') $('#patientList').innerHTML = renderPatients(await api('/patients'));
      if (tab === 'club') $('#clubList').innerHTML = renderClub(await api('/club'));
      if (tab === 'settings') {
        const s = await api('/settings');
        $('#banner').value = s.banner; $('#paused').checked = s.orders_paused; $('#pausedMsg').value = s.paused_message;
      }
    } catch (e) { console.error(e); }
  }

  const kindOf = (el) => (el.closest('[data-panel]') || {}).dataset?.panel;

  document.addEventListener('click', async (e) => {
    const t = e.target;
    const item = t.closest('.item');
    if (t.matches('[data-status]') && item) {
      const kind = kindOf(t);
      await api(`/${kind}/${item.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ status: t.dataset.status }) });
      load(kind);
    }
    if (t.matches('[data-del]') && item) {
      if (!confirm('Delete this for good? Use this for spam, tests and anything that isn\'t a real request.')) return;
      await api(`/${t.dataset.del}/${item.dataset.id}`, { method: 'DELETE' });
      load(t.dataset.del);
    }
    if (t.matches('.show-card')) {
      const { card_number } = await api(`/${t.dataset.kind}/${t.dataset.id}/card`);
      const span = $(`[data-card="${t.dataset.kind}:${t.dataset.id}"]`);
      if (span) span.textContent = card_number || '(removed)';
      t.remove();
    }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    const item = t.closest('.item');
    if (t.matches('[data-set-status]') && item) {
      const kind = kindOf(t);
      await api(`/${kind}/${item.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ status: t.value }) });
      load(kind);
    }
    if (t.matches('[data-notes]') && item) {
      await api(`/${kindOf(t)}/${item.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ owner_notes: t.value }) });
    }
  });

  $('#settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api('/settings', { method: 'PUT', body: JSON.stringify({
      banner: $('#banner').value, orders_paused: $('#paused').checked, paused_message: $('#pausedMsg').value,
    }) });
    $('#settingsMsg').textContent = 'Saved. The site updates right away.';
  });

  load('orders');
  setInterval(() => { if (document.activeElement && document.activeElement.matches('textarea, select')) return; const tab = $('.tabs [aria-selected="true"]').dataset.tab; if (tab === 'orders' || tab === 'patients') load(tab); }, 60000);
})();
