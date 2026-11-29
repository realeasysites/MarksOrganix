// Page routes: Weedmaps menu embed, old Squarespace URLs, sitemap/robots, canonical host.
const express = require('express');
const fs = require('fs');
const path = require('path');

const router = express.Router();
const pub = path.join(__dirname, '..', 'public');
const WEEDMAPS_URL = 'https://weedmaps.com/dispensaries/marks-organix-inc';

const siteUrl = () => (process.env.SITE_URL || '').replace(/\/$/, '');

// Send visitors on the Render URL (or www) to the real domain once it's pointed here.
router.use((req, res, next) => {
  const host = process.env.CANONICAL_HOST;
  if (host && req.hostname && req.hostname !== host && !req.path.startsWith('/admin') && req.hostname !== 'localhost') {
    return res.redirect(301, `https://${host}${req.originalUrl}`);
  }
  next();
});

// Old Squarespace paths → new pages, so Google links and bookmarks keep working.
const redirects = {
  '/welcome': '/',
  '/home': '/',
  '/products': '/#menu',
  '/about-us-1': '/#story',
  '/about-us': '/#story',
  '/contactus': '/#find-us',
  '/contact': '/#find-us',
  '/glossary/benefits': '/learn',
  '/glossary': '/learn',
  '/patient': '/#become-a-patient',
  '/signup': '/#become-a-patient',
  '/order': '/#order-ahead',
};
for (const [from, to] of Object.entries(redirects)) router.get(from, (req, res) => res.redirect(301, to));

// Live menu. Paste the Weedmaps "WM Store" HTML snippet into WM_STORE_SNIPPET on Render
// and the full shoppable menu shows here; until then visitors get a button to the Weedmaps menu.
let menuTpl = null;
router.get('/menu', (req, res) => {
  if (!menuTpl || process.env.NODE_ENV !== 'production') menuTpl = fs.readFileSync(path.join(pub, 'menu.html'), 'utf8');
  const snippet = (process.env.WM_STORE_SNIPPET || '').trim();
  const block = snippet
    ? `<div class="wm-embed">${snippet}</div>`
    : `<div class="menu-fallback">
        <img src="/img/flower-trio.webp" alt="Three Marks Organix flower buds on a white table" width="640" height="541">
        <div>
          <p class="kicker">Today's menu lives on Weedmaps</p>
          <h2>Strains, prices and what's on the shelf right now.</h2>
          <p>We update stock on Weedmaps first, so that's the most accurate place to look. Find what you want, then come back and <a href="/#order-ahead">send us an order-ahead request</a> so it's bagged when you pull in.</p>
          <div class="btn-row">
            <a class="btn btn-gold" href="${WEEDMAPS_URL}" target="_blank" rel="noopener">Open today's menu</a>
            <a class="btn btn-line" href="/#order-ahead">Order ahead</a>
          </div>
        </div>
      </div>`;
  res.type('html').send(menuTpl.replace('<!--MENU-->', block));
});

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\n${siteUrl() ? `Sitemap: ${siteUrl()}/sitemap.xml\n` : ''}`);
});

router.get('/sitemap.xml', (req, res) => {
  const base = siteUrl() || `https://${req.get('host')}`;
  const urls = ['/', '/menu', '/learn', '/privacy'];
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n') + '\n</urlset>\n');
});

router.get('/learn', (req, res) => res.sendFile(path.join(pub, 'learn.html')));
router.get('/privacy', (req, res) => res.sendFile(path.join(pub, 'privacy.html')));

module.exports = router;
