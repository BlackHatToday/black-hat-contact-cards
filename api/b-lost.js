// Child backpack tag — Lost mode.
//
//   GET  /api/b-lost?code=<tag>          public: { lost: true|false }   (the tag page asks this on every scan)
//   POST /api/b-lost  { code, key, action: "status" | "on" | "off" }     the parent's private link
//
// A tag's data.json (b/<code>/data.json) holds "lostKeyHash" = sha256 of the parent's secret.
// The secret itself is never stored. Lost mode is one Redis key with a 14-day timer, so it
// switches itself off. Nothing about the visitor is stored. The key can ONLY switch Lost mode.

const crypto = require('crypto');
const { redis, dayKey } = require('./_lib/redis');

const CODE_RE = /^[a-z0-9]{10}$/;
const ALLOWED_ORIGIN = /^https:\/\/((www\.)?blackhatcards\.community|[a-z0-9-]+\.vercel\.app)$/i;
const SITE = process.env.BH_SITE || 'https://blackhatcards.community';
const LOST_SECONDS = 14 * 86400;
const MAX_CHANGES_PER_DAY = 20;
const MAX_BAD_KEYS_PER_DAY = 10;

const sha256 = s => crypto.createHash('sha256').update(String(s)).digest();
function keyOk(key, hash) {
  if (typeof key !== 'string' || typeof hash !== 'string' || key.length < 16 || key.length > 100) return false;
  const a = sha256(key), b = Buffer.from(hash, 'hex');
  return b.length === a.length && crypto.timingSafeEqual(a, b);
}
function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { return null; } }
  return b && typeof b === 'object' ? b : null;
}
async function tagData(code) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const r = await fetch(`${SITE}/b/${code}/data.json`, { signal: ctrl.signal, headers: { 'Cache-Control': 'no-cache' } });
    clearTimeout(timer);
    if (!r.ok) return null;
    const d = await r.json();
    return d && typeof d === 'object' ? d : null;
  } catch (e) { return null; }
}
async function state(code) {
  const [val, ttl] = await redis([['GET', `blost:${code}`], ['TTL', `blost:${code}`]]);
  const lost = val !== null && val !== undefined && Number(ttl) > 0;
  return { lost, until: lost ? Date.now() + Number(ttl) * 1000 : null };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');

  if (req.method === 'GET') {
    const code = String((req.query && req.query.code) || '').toLowerCase();
    if (!CODE_RE.test(code)) return res.status(400).json({ lost: false });
    try {
      const s = await state(code);
      return res.status(200).json({ lost: s.lost });          // only "lost" or "not lost" is public
    } catch (e) {
      console.error('b-lost status failed:', e.message);
      return res.status(503).json({ lost: false });
    }
  }

  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).end(); }
  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGIN.test(origin)) return res.status(403).end();

  const b = readBody(req);
  if (!b) return res.status(400).json({ error: 'Bad request' });
  const code = String(b.code || '').toLowerCase();
  const action = String(b.action || '');
  const denied = async () => {
    await new Promise(r => setTimeout(r, 500));
    return res.status(403).json({ error: 'This link is not valid. Please ask us for a new one.' });
  };
  if (!CODE_RE.test(code) || !['status', 'on', 'off'].includes(action)) return denied();

  try {
    const day = dayKey();
    const [bad] = await redis([['GET', `blostbad:${code}:${day}`]]);
    if (Number(bad || 0) >= MAX_BAD_KEYS_PER_DAY) return res.status(429).json({ error: 'Too many tries today. Please try again tomorrow or contact us.' });

    const data = await tagData(code);
    if (!data || !keyOk(b.key, data.lostKeyHash)) {
      await redis([['INCR', `blostbad:${code}:${day}`], ['EXPIRE', `blostbad:${code}:${day}`, 86400]]);
      return denied();
    }

    if (action !== 'status') {
      const [n] = await redis([['INCR', `blostrl:${code}:${day}`], ['EXPIRE', `blostrl:${code}:${day}`, 86400]]);
      if (Number(n) > MAX_CHANGES_PER_DAY) return res.status(429).json({ error: 'Too many changes today. Please try again tomorrow.' });
      if (action === 'on') await redis([['SET', `blost:${code}`, String(Date.now()), 'EX', LOST_SECONDS]]);
      else await redis([['DEL', `blost:${code}`]]);
    }
    const s = await state(code);
    return res.status(200).json({ lost: s.lost, until: s.until });
  } catch (e) {
    console.error('b-lost failed:', e.message);
    return res.status(503).json({ error: 'Something went wrong. Please try again in a minute.' });
  }
};
