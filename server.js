// Marks Organix — Kittery, ME. Built by Real Easy Sites (getrealeasysites.com).
const express = require('express');
const path = require('path');
const { startSweeps } = require('./lib/privacy');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/healthz', (req, res) => res.send('ok'));

// Admin first, so /admin always asks for the password before anything else is served.
app.use('/admin', require('./routes/admin'));
app.use('/api', require('./routes/api'));
app.use('/', require('./routes/pages'));
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  index: 'index.html',
  setHeaders: (res, file) => {
    res.setHeader('Cache-Control', file.endsWith('.html') ? 'no-cache' : 'public, max-age=604800');
  },
}));

app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

const port = process.env.PORT || 3000;
app.listen(port, () => {
  startSweeps();
  console.log(`Marks Organix site running on :${port}${process.env.ADMIN_PASSWORD ? '' : ' (ADMIN_PASSWORD not set — dashboard login is off)'}`);
});
