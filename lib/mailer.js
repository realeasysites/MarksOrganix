// Optional email alerts. Alerts never include card numbers, card details or order contents:
// they only say a new request came in and link to the dashboard.
const nodemailer = require('nodemailer');

let transport = null;
function getTransport() {
  if (transport) return transport;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transport;
}

async function notify(subject, firstName) {
  const to = process.env.NOTIFY_EMAIL;
  const t = getTransport();
  if (!to || !t) return;
  const site = process.env.SITE_URL || '';
  try {
    await t.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text: `${subject}${firstName ? ' from ' + firstName : ''}.\n\nOpen the dashboard to see it: ${site}/admin\n\n(Details stay in the dashboard on purpose — no card info goes out by email.)`,
    });
  } catch (err) {
    console.error('Email alert failed:', err.message);
  }
}

module.exports = { notify };
