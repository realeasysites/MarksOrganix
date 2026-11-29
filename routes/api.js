// Public form endpoints: new patient signup, order-ahead pickup request, perks club.
const express = require('express');
const { db, getSetting } = require('../db');
const { notify } = require('../lib/mailer');
const v = require('../lib/validate');

const router = express.Router();
router.use(express.json({ limit: '20kb' }));

const STATES = ['ME', 'NH', 'MA', 'VT', 'NY', 'CT', 'RI', 'Other'];

// Honeypot: real people never fill the hidden "company" field.
const isBot = (b) => b && typeof b.company === 'string' && b.company.trim() !== '';

router.get('/config', (req, res) => {
  res.json({
    banner: getSetting('banner', ''),
    ordersPaused: getSetting('orders_paused', '0') === '1',
    pausedMessage: getSetting('paused_message', ''),
    facebookUrl: process.env.FACEBOOK_URL || '',
  });
});

router.post('/patient', v.rateLimit(6), (req, res) => {
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true });
  const name = v.clean(b.name, 80);
  const phone = v.clean(b.phone, 30);
  const email = v.clean(b.email, 120);
  const cardPath = v.oneOf(b.card_path, ['maine', 'visiting', 'need'], '');
  if (!name || !v.validPhone(phone)) return res.status(400).json({ error: 'Add your name and a good phone number.' });
  if (!v.validEmail(email)) return res.status(400).json({ error: 'That email looks off.' });
  if (!cardPath) return res.status(400).json({ error: 'Tell us where you are with your medical card.' });
  if (b.attest !== true) return res.status(400).json({ error: 'Please confirm you are 18+ and a medical patient (or getting certified).' });

  const info = db.prepare(`INSERT INTO patients
    (name, phone, email, contact_pref, card_path, card_state, card_number, card_exp, veteran, first_visit, heard_from, interests, notes, club_optin)
    VALUES (@name, @phone, @email, @contact_pref, @card_path, @card_state, @card_number, @card_exp, @veteran, @first_visit, @heard_from, @interests, @notes, @club_optin)`)
    .run({
      name, phone, email: email || null,
      contact_pref: v.oneOf(b.contact_pref, ['text', 'call', 'email'], 'text'),
      card_path: cardPath,
      card_state: cardPath === 'need' ? null : v.oneOf(b.card_state, STATES, cardPath === 'maine' ? 'ME' : null),
      card_number: cardPath === 'need' ? null : (v.clean(b.card_number, 40) || null),
      card_exp: cardPath === 'need' ? null : (v.clean(b.card_exp, 20) || null),
      veteran: b.veteran === true ? 1 : 0,
      first_visit: v.oneOf(b.first_visit, ['curbside', 'in_store', 'not_sure'], 'not_sure'),
      heard_from: v.clean(b.heard_from, 80) || null,
      interests: v.clean(b.interests, 300) || null,
      notes: v.cleanMulti(b.notes, 1000) || null,
      club_optin: b.club_optin === true ? 1 : 0,
    });

  if (b.club_optin === true) {
    db.prepare('INSERT INTO club (name, phone, email, source) VALUES (?, ?, ?, ?)').run(name, phone, email || null, 'patient signup');
  }
  notify('New patient signup on marksorganix.com', name.split(' ')[0]);
  res.json({ ok: true, id: info.lastInsertRowid });
});

router.post('/order', v.rateLimit(8), (req, res) => {
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true });
  if (getSetting('orders_paused', '0') === '1') {
    return res.status(409).json({ error: getSetting('paused_message', '') || 'Order-ahead is paused right now. Give us a call.' });
  }
  const name = v.clean(b.name, 80);
  const phone = v.clean(b.phone, 30);
  const items = v.cleanMulti(b.items, 1500);
  if (!name || !v.validPhone(phone)) return res.status(400).json({ error: 'Add your name and a good phone number.' });
  if (!items) return res.status(400).json({ error: 'Tell us what you want us to pull for you.' });
  if (b.attest !== true) return res.status(400).json({ error: 'Please confirm you are a medical patient with a valid card.' });
  const returning = b.returning !== false;

  const info = db.prepare(`INSERT INTO orders
    (name, phone, contact_pref, is_returning, card_state, card_number, card_exp, pickup, pickup_when, pickup_time, car, items, notes)
    VALUES (@name, @phone, @contact_pref, @is_returning, @card_state, @card_number, @card_exp, @pickup, @pickup_when, @pickup_time, @car, @items, @notes)`)
    .run({
      name, phone,
      contact_pref: v.oneOf(b.contact_pref, ['text', 'call'], 'text'),
      is_returning: returning ? 1 : 0,
      card_state: returning ? null : v.oneOf(b.card_state, STATES, null),
      card_number: returning ? null : (v.clean(b.card_number, 40) || null),
      card_exp: returning ? null : (v.clean(b.card_exp, 20) || null),
      pickup: v.oneOf(b.pickup, ['curbside', 'in_store'], 'in_store'),
      pickup_when: v.oneOf(b.pickup_when, ['asap', 'later'], 'asap'),
      pickup_time: v.clean(b.pickup_time, 60) || null,
      car: v.clean(b.car, 80) || null,
      items,
      notes: v.cleanMulti(b.notes, 600) || null,
    });

  notify('New order-ahead request on marksorganix.com', name.split(' ')[0]);
  res.json({ ok: true, id: info.lastInsertRowid });
});

router.post('/club', v.rateLimit(6), (req, res) => {
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true });
  const phone = v.clean(b.phone, 30);
  const email = v.clean(b.email, 120);
  if (!phone && !email) return res.status(400).json({ error: 'Add a phone number or an email.' });
  if (phone && !v.validPhone(phone)) return res.status(400).json({ error: 'That phone number looks off.' });
  if (!v.validEmail(email)) return res.status(400).json({ error: 'That email looks off.' });
  if (b.consent !== true) return res.status(400).json({ error: 'Check the box so we can send you perks.' });
  db.prepare('INSERT INTO club (name, phone, email, source) VALUES (?, ?, ?, ?)')
    .run(v.clean(b.name, 80) || null, phone || null, email || null, 'perks club');
  res.json({ ok: true });
});

module.exports = router;
