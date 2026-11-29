// SQLite storage. On Render, set DATA_DIR to a persistent disk path,
// otherwise requests are lost when the service sleeps or redeploys.
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'marksorganix.db'));
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'new',          -- new | contacted | verified | first_visit | closed
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  contact_pref TEXT,                           -- text | call | email
  card_path TEXT NOT NULL,                     -- maine | visiting | need
  card_state TEXT,
  card_number TEXT,                            -- wiped after CARD_RETENTION_DAYS once closed
  card_exp TEXT,
  veteran INTEGER NOT NULL DEFAULT 0,
  first_visit TEXT,                            -- curbside | in_store | not_sure
  heard_from TEXT,
  interests TEXT,
  notes TEXT,
  club_optin INTEGER NOT NULL DEFAULT 0,
  owner_notes TEXT
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'new',          -- new | ready | picked_up | cancelled
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  contact_pref TEXT,
  is_returning INTEGER NOT NULL DEFAULT 1,
  card_state TEXT,
  card_number TEXT,
  card_exp TEXT,
  pickup TEXT NOT NULL,                        -- curbside | in_store
  pickup_when TEXT,                            -- asap | later
  pickup_time TEXT,
  car TEXT,
  items TEXT NOT NULL,
  notes TEXT,
  owner_notes TEXT
);

CREATE TABLE IF NOT EXISTS club (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT,
  phone TEXT,
  email TEXT,
  source TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

const getSetting = (key, fallback = '') => {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
};
const setSetting = (key, value) => {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value));
};

module.exports = { db, getSetting, setSetting, dataDir };
