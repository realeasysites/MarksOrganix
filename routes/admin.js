// Owner dashboard: password-only login, every request deletable.
const express = require('express');
const path = require('path');
const { db, getSetting, setSetting } = require('../db');
const auth = require('../lib/auth');
const { mask } = require('../lib/privacy');
const v = require('../lib/validate');

const router = express.Router();
const adminDir = path.join(__dirname, '..', 'public-admin');

// Styles/scripts for the login screen and dashboard (no shop data in these files).
router.use('/assets', express.static(path.join(adminDir, 'assets')));

router.get('/login', (req, res) => {
  if (auth.isAuthed(req)) return res.redirect('/admin');
  res.sendFile(path.join(adminDir, 'login.html'));
});

router.post('/login', express.urlencoded({ extended: false }), v.rateLimit(10, 15 * 60 * 1000), (req, res) => {
  if (!process.env.ADMIN_PASSWORD) return res.redirect('/admin/login?e=off');
  if (!auth.checkPassword(req.body && req.body.password)) return res.redirect('/admin/login?e=1');
  auth.setSession(res);
  res.redirect('/admin');
});

router.post('/logout', (req, res) => {
  auth.clearSession(res);
  res.redirect('/admin/login');
});

// Everything below needs the password.
router.use(auth.requireAuth);

router.get('/', (req, res) => res.sendFile(path.join(adminDir, 'index.html')));

const api = express.Router();
api.use(express.json({ limit: '20kb' }));

const PATIENT_STATUS = ['new', 'contacted', 'verified', 'first_visit', 'closed'];
const ORDER_STATUS = ['new', 'ready', 'picked_up', 'cancelled'];

api.get('/summary', (req, res) => {
  const count = (sql) => db.prepare(sql).get().n;
  res.json({
    newPatients: count(`SELECT COUNT(*) n FROM patients WHERE status = 'new'`),
    openOrders: count(`SELECT COUNT(*) n FROM orders WHERE status IN ('new','ready')`),
    club: count(`SELECT COUNT(*) n FROM club`),
    patientsThisMonth: count(`SELECT COUNT(*) n FROM patients WHERE created_at >= date('now','start of month')`),
  });
});

api.get('/patients', (req, res) => {
  const rows = db.prepare('SELECT * FROM patients ORDER BY id DESC LIMIT 500').all();
  res.json(rows.map((r) => ({ ...r, card_masked: mask(r.card_number), card_number: undefined, has_card: !!r.card_number })));
});

api.get('/orders', (req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 500').all();
  res.json(rows.map((r) => ({ ...r, card_masked: mask(r.card_number), card_number: undefined, has_card: !!r.card_number })));
});

// Reveal a card number on purpose (tap "Show").
api.get('/:kind(patients|orders)/:id/card', (req, res) => {
  const row = db.prepare(`SELECT card_number FROM ${req.params.kind} WHERE id = ?`).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json({ card_number: row.card_number || '' });
});

api.patch('/patients/:id', (req, res) => {
  const b = req.body || {};
  const row = db.prepare('SELECT id FROM patients WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  if (b.status && PATIENT_STATUS.includes(b.status)) {
    db.prepare(`UPDATE patients SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(b.status, row.id);
  }
  if (typeof b.owner_notes === 'string') {
    db.prepare(`UPDATE patients SET owner_notes = ?, updated_at = datetime('now') WHERE id = ?`).run(v.cleanMulti(b.owner_notes, 1000), row.id);
  }
  res.json({ ok: true });
});

api.patch('/orders/:id', (req, res) => {
  const b = req.body || {};
  const row = db.prepare('SELECT id FROM orders WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  if (b.status && ORDER_STATUS.includes(b.status)) {
    db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(b.status, row.id);
  }
  if (typeof b.owner_notes === 'string') {
    db.prepare(`UPDATE orders SET owner_notes = ?, updated_at = datetime('now') WHERE id = ?`).run(v.cleanMulti(b.owner_notes, 1000), row.id);
  }
  res.json({ ok: true });
});

api.delete('/:kind(patients|orders|club)/:id', (req, res) => {
  const info = db.prepare(`DELETE FROM ${req.params.kind} WHERE id = ?`).run(req.params.id);
  if (!info.changes) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

api.get('/club', (req, res) => {
  res.json(db.prepare('SELECT * FROM club ORDER BY id DESC LIMIT 2000').all());
});

api.get('/club.csv', (req, res) => {
  const rows = db.prepare('SELECT created_at, name, phone, email, source FROM club ORDER BY id DESC').all();
  const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const csv = ['joined,name,phone,email,source', ...rows.map((r) => [r.created_at, r.name, r.phone, r.email, r.source].map(esc).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="marks-organix-perks-club.csv"');
  res.send(csv);
});

api.get('/settings', (req, res) => {
  res.json({
    banner: getSetting('banner', ''),
    orders_paused: getSetting('orders_paused', '0') === '1',
    paused_message: getSetting('paused_message', ''),
  });
});

api.put('/settings', (req, res) => {
  const b = req.body || {};
  if (typeof b.banner === 'string') setSetting('banner', v.clean(b.banner, 160));
  if (typeof b.orders_paused === 'boolean') setSetting('orders_paused', b.orders_paused ? '1' : '0');
  if (typeof b.paused_message === 'string') setSetting('paused_message', v.clean(b.paused_message, 160));
  res.json({ ok: true });
});

router.use('/api', api);

module.exports = router;
