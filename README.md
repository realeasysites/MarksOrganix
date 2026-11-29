# Marks Organix — marksorganix.com

Patient website for Marks Organix, an organic medical cannabis caregiver storefront at 134 State Road, Kittery, ME. Built by [Real Easy Sites](https://getrealeasysites.com).

## What the site does

- **New patient signup**: Maine card, out-of-state (visiting) card, or "I need a card". The shop calls or texts them back and tracks them New → Contacted → Verified → First visit done.
- **Order ahead**: patients send what they want for curbside or in-store pickup. No online payment (they pay at pickup with cash or debit). Dashboard: New → Ready → Picked up, plus a one-tap "your order is ready" text.
- **Today's menu** (`/menu`): Weedmaps WM Store embed. Stock stays managed in Weedmaps only.
- **Perks club**: text/email list with CSV export.
- **Site settings** from the dashboard: top banner, pause order-ahead with a message.
- 18+ medical patient gate, visiting-patient info, FAQ, map, cannabinoid/terpene guide (`/learn`), privacy page.
- Old Squarespace URLs (`/welcome`, `/products`, `/about-us-1`, `/contactus`, `/glossary/benefits`) 301 to the new pages.

## Run locally

```bash
npm install
ADMIN_PASSWORD=changeme npm start   # http://localhost:3000, dashboard at /admin
```

Node 20 (better-sqlite3).

## Environment variables (Render)

| Var | What it's for |
| --- | --- |
| `ADMIN_PASSWORD` | Dashboard password. Login is off until it's set. |
| `SESSION_SECRET` | Signs the dashboard cookie (Render generates one). |
| `SITE_URL` | e.g. `https://www.marksorganix.com` (sitemap, email links). |
| `CANONICAL_HOST` | e.g. `www.marksorganix.com`; once DNS points here, other hosts redirect to it. |
| `WM_STORE_SNIPPET` | HTML snippet from Weedmaps → Manage my business → WM Store → Install. Shows the live menu on `/menu`. |
| `FACEBOOK_URL` | Their Facebook page URL. Turns on the Facebook icon and the live feed. |
| `NOTIFY_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Email alert on each new request (no card or order details in the email). |
| `DATA_DIR` | Path to a persistent disk. **Needed before real use**: the free plan's disk is wiped on redeploy/sleep. |
| `CARD_RETENTION_DAYS` / `REQUEST_RETENTION_DAYS` | Defaults 30 / 180. |

## Layout

```
server.js          thin entry point
db/index.js        SQLite schema + settings
lib/               auth (password-only), mailer, validation, privacy sweeps
routes/            api.js (public forms), admin.js (dashboard), pages.js (menu, redirects, sitemap)
public/            the site
public-admin/      dashboard + login
```
