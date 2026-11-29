// Small input helpers + a simple in-memory rate limit for the public forms.
const clean = (v, max = 200) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

const cleanMulti = (v, max = 2000) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

const digits = (v) => clean(v, 40).replace(/\D/g, '');
const validPhone = (v) => {
  const d = digits(v);
  return d.length === 10 || (d.length === 11 && d[0] === '1');
};
const validEmail = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);

const hits = new Map();
function rateLimit(max = 8, windowMs = 10 * 60 * 1000) {
  return (req, res, next) => {
    const key = (req.ip || 'x') + ':' + req.path;
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: 'Too many tries. Give us a call instead.' });
    arr.push(now);
    hits.set(key, arr);
    next();
  };
}

module.exports = { clean, cleanMulti, digits, validPhone, validEmail, oneOf, rateLimit };
