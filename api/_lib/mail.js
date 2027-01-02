// Sends one email through Gmail (SMTP over TLS, port 465) with no npm dependency.
// Environment variables (set in Vercel):
//   ORDER_MAIL_USER  the Gmail address that sends
//   ORDER_MAIL_PASS  a Google "app password" for that address (not the normal password)
//   ORDER_MAIL_TO    optional; where orders go (default: ORDER_MAIL_USER)

const tls = require('tls');
const crypto = require('crypto');

const isConfigured = () => !!(process.env.ORDER_MAIL_USER && process.env.ORDER_MAIL_PASS);

const oneLine = s => String(s).replace(/[\r\n\t\u0000-\u001F]+/g, ' ').trim();
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const wrap = s => s.replace(/.{76}(?=.)/g, '$&\r\n');

// A header value that may hold accents or emoji, in the encoded form email requires.
function encodeHeader(value) {
  const s = oneLine(value);
  if (/^[\x20-\x7E]*$/.test(s)) return s;
  const words = [];
  let part = '';
  for (const ch of s) {
    if (Buffer.byteLength(part + ch) > 42) { words.push(part); part = ''; }
    part += ch;
  }
  if (part) words.push(part);
  return words.map(w => `=?UTF-8?B?${b64(w)}?=`).join('\r\n ');
}

// attachments: [{ filename, base64 }] (JPEG photos)
function buildMessage({ from, to, replyTo, subject, text, attachments = [] }) {
  const boundary = 'bhc_' + crypto.randomBytes(12).toString('hex');
  const out = [
    `From: Black Hat Cards orders <${from}>`,
    `To: <${to}>`,
    ...(replyTo ? [`Reply-To: <${replyTo}>`] : []),
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomBytes(16).toString('hex')}@blackhatcards.community>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(b64(text))
  ];
  attachments.forEach(a => {
    const name = a.filename.replace(/[^A-Za-z0-9._-]/g, '_');
    out.push(`--${boundary}`, `Content-Type: image/jpeg; name="${name}"`,
      'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${name}"`, '', wrap(a.base64));
  });
  out.push(`--${boundary}--`, '');
  return out.join('\r\n');   // every body line is base64 or a header, so no line can start with "."
}

// Resolves once the mail server has accepted the message; throws otherwise.
// `connect` is replaceable so the exchange can be tested without Gmail.
function sendMail(mail, connect) {
  const user = process.env.ORDER_MAIL_USER;
  const pass = String(process.env.ORDER_MAIL_PASS || '').replace(/\s+/g, '');
  const to = process.env.ORDER_MAIL_TO || user;
  const message = buildMessage(Object.assign({}, mail, { from: user, to }));
  const steps = [                                   // [what we send, the reply code we need]
    [null, 220],
    ['EHLO blackhatcards.community', 250],
    ['AUTH PLAIN ' + b64(`\u0000${user}\u0000${pass}`), 235],
    [`MAIL FROM:<${user}>`, 250],
    [`RCPT TO:<${to}>`, 250],
    ['DATA', 354],
    [message + '.', 250]
  ];
  return new Promise((resolve, reject) => {
    const socket = connect ? connect() : tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });
    let i = 0, buf = '', done = false;
    const finish = err => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (err) { socket.destroy(); reject(err); } else { socket.end('QUIT\r\n'); resolve(); }
    };
    const timer = setTimeout(() => finish(new Error(`mail server timed out at step ${i}`)), 60000);
    socket.setEncoding('utf8');
    socket.on('error', finish);
    socket.on('close', () => finish(new Error(`mail server closed the connection at step ${i}`)));
    socket.on('data', chunk => {
      buf += chunk;
      let nl;
      while (!done && (nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        if (!/^\d{3}( |\r|$)/.test(line)) continue;   // "250-..." means more lines follow
        if (Number(line.slice(0, 3)) !== steps[i][1]) return finish(new Error(`mail server refused step ${i} (${line.slice(0, 3)})`));
        i++;
        if (i === steps.length) return finish();
        socket.write(steps[i][0] + '\r\n');
      }
    });
  });
}

module.exports = { isConfigured, sendMail, buildMessage };
