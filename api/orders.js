// /api/orders — the private orders page (orders.html). Needs the same password as
// review.html on every call (header x-review-password = REVIEW_PASSWORD).
//
// GET                -> { orders: [...], emailOn }
// GET ?id=&n=        -> { photo: "<base64 JPEG>" }
// POST { action: "delete", id }  -> removes an order and its photos

const crypto = require('crypto');
const store = require('./_lib/orders');
const mail = require('./_lib/mail');

const sha256 = s => crypto.createHash('sha256').update(String(s)).digest();
function passOk(given) {
  const want = process.env.REVIEW_PASSWORD;
  return !!want && typeof given === 'string' && crypto.timingSafeEqual(sha256(given), sha256(want));
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).end(); }

  try {
    if (!passOk(req.headers['x-review-password'])) {
      // slow down password guessing: 30 wrong tries per hour per address
      const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
      const ok = await store.underLimit(`auth:${sha256(ip).toString('hex').slice(0, 20)}`, 30, 3600);
      await new Promise(r => setTimeout(r, 500));
      return ok ? res.status(401).json({ error: 'Wrong password' }) : res.status(429).json({ error: 'Too many attempts. Try again later.' });
    }

    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.id === undefined) return res.status(200).json({ orders: await store.listOrders(), emailOn: mail.isConfigured() });
      const n = Number(q.n);
      if (!store.ID_RE.test(String(q.id)) || !Number.isInteger(n)) return res.status(400).json({ error: 'Bad request' });
      const photo = await store.getPhoto(q.id, n);
      return photo ? res.status(200).json({ photo }) : res.status(404).json({ error: 'This photo has expired. Check the email.' });
    }

    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || b.action !== 'delete' || !store.ID_RE.test(String(b.id || ''))) return res.status(400).json({ error: 'Bad request' });
    await store.deleteOrder(b.id);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('orders failed:', e.message);
    return res.status(503).json({ error: 'Something went wrong. Please try again in a minute.' });
  }
};
