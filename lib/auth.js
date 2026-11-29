// Password-only owner login. No username. Until ADMIN_PASSWORD is set the login is disabled.
const crypto = require('crypto');

const COOKIE = 'mo_admin';
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

const secret = () =>
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update('mo-session:' + (process.env.ADMIN_PASSWORD || '')).digest('hex');

const sign = (payload) => crypto.createHmac('sha256', secret()).update(payload).digest('base64url');

function makeToken() {
  const payload = Buffer.from(JSON.stringify({ t: Date.now() })).toString('base64url');
  return payload + '.' + sign(payload);
}

function verifyToken(token) {
  if (!token || !process.env.ADMIN_PASSWORD) return false;
  const [payload, sig] = String(token).split('.');
  if (!payload || !sig) return false;
  const expected = sign(payload);
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const { t } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return Date.now() - t < MAX_AGE_MS;
  } catch {
    return false;
  }
}

function checkPassword(input) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) return false;
  const a = crypto.createHash('sha256').update(String(input || '')).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function setSession(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${COOKIE}=${encodeURIComponent(makeToken())}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_MS / 1000}${secure}`);
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

const isAuthed = (req) => verifyToken(readCookie(req, COOKIE));

function requireAuth(req, res, next) {
  if (isAuthed(req)) return next();
  if (req.path.startsWith('/api') || req.originalUrl.startsWith('/admin/api')) {
    return res.status(401).json({ error: 'Not signed in' });
  }
  return res.redirect('/admin/login');
}

module.exports = { checkPassword, setSession, clearSession, isAuthed, requireAuth };
