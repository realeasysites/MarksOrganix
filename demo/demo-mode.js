// demo-mode.js — Real Easy Sites free static demo.
//
// This site is a static snapshot of the full site, made for pitching. There is
// no server behind it, so this script stands in for one in the browser:
//   - Forms (quotes, bookings, orders, messages) show their normal success
//     message. Nothing is saved or sent anywhere.
//   - /admin shows the owner's dashboard with sample leads. Buttons that
//     would change something show a "demo" note instead.
// When the client signs up, the real site goes live on its full backend and
// this file is not part of it.
(function () {
  window.SITE_MODE = 'demo';
  var inAdmin = /^\/admin(\/|$|\.)/.test(location.pathname);

  function toast(text) {
    var t = document.createElement('div');
    t.textContent = text;
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;' +
      'background:#111;color:#fff;padding:12px 18px;border-radius:10px;font:600 14px/1.3 -apple-system,Segoe UI,Roboto,sans-serif;' +
      'box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:90vw;text-align:center';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }

  var orderNo = 1040 + Math.floor(Math.random() * 50);
  function fakeOk() {
    return Promise.resolve(new Response(JSON.stringify({ ok: true, success: true, id: orderNo++ }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
  }

  // Answer the site's own requests without a server.
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    var url;
    try { url = new URL(raw, location.href); } catch (e) { return realFetch(input, init); }
    if (url.origin !== location.origin) return realFetch(input, init);
    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      if (inAdmin && !/\/(login|logout)/.test(url.pathname)) {
        setTimeout(function () { toast('Demo dashboard \u2014 on the live site this change is saved.'); }, 0);
      }
      return fakeOk();
    }
    // The snapshot saved each data feed without its filters.
    if (url.search) return realFetch(url.pathname, init);
    return realFetch(input, init);
  };

  // Plain HTML forms that post to the server (logins, admin edits).
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (e.defaultPrevented || !f || (f.method || '').toLowerCase() !== 'post') return;
    e.preventDefault();
    var action = f.getAttribute('action') || '';
    if (/logout/.test(action)) { location.href = '/'; return; }
    if (/login/.test(action)) { location.href = '/admin/'; return; }
    toast(inAdmin ? 'Demo dashboard \u2014 on the live site this change is saved.' : 'Thanks! (Demo site \u2014 nothing was sent.)');
  });

  if (inAdmin) {
    document.addEventListener('DOMContentLoaded', function () {
      var bar = document.createElement('div');
      bar.textContent = 'Demo dashboard \u2014 sample data. On your live site, every request from your website lands here and in your inbox.';
      bar.style.cssText = 'background:#1f6f4a;color:#fff;text-align:center;padding:8px 12px;font:600 13px/1.35 -apple-system,Segoe UI,Roboto,sans-serif;position:relative;z-index:2147483646';
      document.body.prepend(bar);
    });
  }
})();
