// POST /api/order — the Send button on my-contact-info-form.html.
//
//   { action: "photo", id, n, photo }     one shrunk photo (base64 JPEG), sent before the order
//   { action: "send",  id, name, paid, replyTo, text, photos: [{ n, caption }], website }
//        -> { ok: true, emailed: true|false, missing: [n, ...] }
//
// The order is saved first and emailed second, so a mail problem never loses it.
// "id" is a random number made by the customer's browser; pressing Send twice
// with the same id does not make a second order. Nothing here is ever readable
// without the review password (api/orders.js).

const crypto = require('crypto');
const store = require('./_lib/orders');
const mail = require('./_lib/mail');

const ALLOWED_ORIGIN = /^https:\/\/((www\.)?blackhatcards\.community|[a-z0-9-]+\.vercel\.app)$/i;
const MAX_PHOTO = 4 * 1024 * 1024;            // base64 characters; Vercel refuses requests over 4.5 MB
const MAX_TEXT = 20000;
const MAX_EMAIL_PHOTOS = 22 * 1024 * 1024;    // Gmail refuses messages over 25 MB
const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { return null; } }
  return b && typeof b === 'object' ? b : null;
}
const clean = (v, max) => String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001F]+/g, ' ').trim().slice(0, max);
const validN = n => Number.isInteger(n) && n >= 0 && n < store.MAX_PHOTOS;
const isJpeg = s => typeof s === 'string' && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(s);

// The visitor's address is only used, scrambled, to count tries for an hour.
function visitor(req) {
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  return crypto.createHash('sha256').update(ip + (process.env.KV_REST_API_TOKEN || '')).digest('hex').slice(0, 20);
}

async function emailOrder(order) {
  if (!mail.isConfigured()) return false;
  const attachments = [], notes = [];
  let size = 0;
  for (const p of order.photos) {
    const base64 = await store.getPhoto(order.id, p.n);
    if (!base64) { notes.push(`${p.file} could not be read.`); continue; }
    if (size + base64.length > MAX_EMAIL_PHOTOS) { notes.push(`${p.file} did not fit in this email. It is on the private orders page for 7 days.`); continue; }
    size += base64.length;
    attachments.push({ filename: p.file, base64 });
  }
  await mail.sendMail({
    subject: order.subject,
    replyTo: order.replyTo,
    text: order.text + (notes.length ? '\n\n' + notes.join('\n') : ''),
    attachments
  });
  return true;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGIN.test(origin)) return res.status(403).json({ error: 'Not allowed' });

  const b = readBody(req);
  if (!b || !store.ID_RE.test(String(b.id || ''))) return res.status(400).json({ error: 'Bad request' });
  const id = b.id;

  try {
    if (b.action === 'photo') {
      if (!validN(b.n) || !isJpeg(b.photo)) return res.status(400).json({ error: 'That photo could not be read.' });
      if (b.photo.length > MAX_PHOTO) return res.status(413).json({ error: 'That photo is too large.' });
      if (!await store.underLimit(`photo:${visitor(req)}`, 80, 3600)) return res.status(429).json({ error: 'Too many photos right now.' });
      if (await store.getOrder(id)) return res.status(409).json({ error: 'That order was already sent.' });
      if (!await store.savePhoto(id, b.n, b.photo)) return res.status(507).json({ error: 'No room for photos right now.' });
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'send') {
      if (b.website) return res.status(200).json({ ok: true, emailed: true, missing: [] });   // hidden box only robots fill in

      let order = await store.getOrder(id);
      if (!order) {
        const name = clean(b.name, 120);
        const text = typeof b.text === 'string' ? b.text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F]/g, '') : '';
        if (!name || !text.trim()) return res.status(400).json({ error: 'Please fill in your name.' });
        if (text.length > MAX_TEXT) return res.status(400).json({ error: 'That is too much text to send. Please shorten it a little.' });
        if (!await store.underLimit(`send:${visitor(req)}`, 6, 3600) || !await store.underLimit('send:all', 100, 86400)) {
          return res.status(429).json({ error: 'Too many orders right now.' });
        }

        const photos = [], missing = [];
        for (const p of (Array.isArray(b.photos) ? b.photos : []).slice(0, store.MAX_PHOTOS)) {
          if (!p || !validN(p.n) || photos.some(x => x.n === p.n)) continue;
          if (!await store.getPhoto(id, p.n)) { missing.push(p.n); continue; }
          photos.push({ n: p.n, file: p.n === 0 ? 'profile-photo.jpg' : `gallery-${p.n}.jpg`, caption: clean(p.caption, 200) });
        }
        const photoLines = photos.map(p => `  ${p.file}${p.caption ? ': ' + p.caption : ''}`);
        if (missing.length) photoLines.push(`  ${missing.length} more did not upload. The customer was told and can send them by email.`);

        const replyTo = String(b.replyTo || '').trim();
        order = {
          id, ts: Date.now(), name,
          subject: `${b.paid ? '[Paid Online] ' : ''}New Card Request — ${name} (BHCC)`,
          replyTo: replyTo.length <= 200 && EMAIL_RE.test(replyTo) ? replyTo : '',
          text: text.trim() + (photoLines.length ? `\n\nPhotos:\n${photoLines.join('\n')}` : ''),
          photos, missing, emailed: false
        };
        await store.saveOrder(order);
        await store.keepPhotos(id, store.KEEP_PHOTO_NOT_EMAILED);
      }

      if (!order.emailed) {
        try { order.emailed = await emailOrder(order); }
        catch (e) { console.error('order email failed:', e.message); }
        if (order.emailed) {
          // The email is out. Trouble noting that must not look like a failure to the customer.
          try {
            await store.saveOrder(order);
            await store.keepPhotos(id, store.KEEP_PHOTO_EMAILED);
          } catch (e) { console.error('order note failed:', e.message); }
        }
      }
      return res.status(200).json({ ok: true, emailed: order.emailed, missing: order.missing });
    }
    return res.status(400).json({ error: 'Bad request' });
  } catch (e) {
    console.error('order failed:', e.message);
    return res.status(503).json({ error: 'Something went wrong.' });
  }
};
