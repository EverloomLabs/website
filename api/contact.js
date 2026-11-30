const nodemailer = require('nodemailer');

// The lead email is HTML, so every interpolated value has to be escaped or a
// submitted "<img onerror=...>" becomes live markup in the inbox. Ampersand
// must be replaced first, otherwise it would re-escape the entities below.
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = async function handler(req, res) {
  console.log('contact handler fired', req.method, JSON.stringify(req.body));

  if (req.method !== 'POST') {
    return res.status(405).end();
  }

  const { email, message } = req.body || {};

  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email required' });
  }

  // A JSON body can carry any type here; anything but a string is dropped.
  const messageText = typeof message === 'string' ? message.slice(0, 5000) : '';

  // Subject is a header, so CR/LF are stripped rather than escaped.
  const safeSubjectEmail = email.replace(/[\r\n]+/g, ' ').slice(0, 200);
  const emailHtml = escapeHtml(email);
  const messageHtml = escapeHtml(messageText);

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });

  try {
    await transporter.sendMail({
      from: `"Everloom Labs" <${process.env.GMAIL_USER}>`,
      to: process.env.GMAIL_USER,
      subject: `New lead: ${safeSubjectEmail}`,
      text: `New lead from the Everloom Labs website\n\nEmail: ${email}\n\n${messageText || 'No message provided.'}`,
      html: `
        <p><strong>New lead from the Everloom Labs website</strong></p>
        <p><strong>Email:</strong> ${emailHtml}</p>
        ${messageHtml ? `<p><strong>Message:</strong></p><p style="white-space:pre-wrap">${messageHtml}</p>` : '<p><em>No message provided.</em></p>'}
      `,
    });
  } catch (err) {
    console.error('sendMail error:', err);
    return res.status(500).json({ error: 'Failed to send email', detail: err.message });
  }

  return res.status(200).json({ ok: true });
};
