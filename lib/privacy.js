// Housekeeping: card numbers are wiped once a request is closed out and old requests are removed.
const { db } = require('../db');

const CARD_DAYS = Number(process.env.CARD_RETENTION_DAYS) || 30;
const KEEP_DAYS = Number(process.env.REQUEST_RETENTION_DAYS) || 180;

function sweep() {
  try {
    db.prepare(`UPDATE orders SET card_number = NULL
      WHERE card_number IS NOT NULL AND status IN ('picked_up','cancelled')
      AND updated_at < datetime('now', ?)`).run(`-${CARD_DAYS} days`);
    db.prepare(`UPDATE patients SET card_number = NULL
      WHERE card_number IS NOT NULL AND status IN ('first_visit','closed')
      AND updated_at < datetime('now', ?)`).run(`-${CARD_DAYS} days`);
    db.prepare(`DELETE FROM orders WHERE created_at < datetime('now', ?)`).run(`-${KEEP_DAYS} days`);
  } catch (err) {
    console.error('Privacy sweep failed:', err.message);
  }
}

function startSweeps() {
  sweep();
  setInterval(sweep, 6 * 60 * 60 * 1000).unref();
}

const mask = (n) => (n ? '•••• ' + String(n).slice(-4) : '');

module.exports = { startSweeps, mask };
