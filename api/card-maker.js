// /api/card-maker — backend of card-maker.html (make and publish a NEW card).
// Password required on every call: header x-maker-password = CARD_MAKER_PASSWORD
// (set in Vercel, at least 12 characters, or nothing here will open).
//
// GET                                  -> { ok, brands } (also proves GitHub can be reached)
// POST {action:"check",   folder, token, card, hasPhoto, captions} -> cleans everything, checks the address is free
// POST {action:"photo",   data}        -> stores one JPEG (base64), returns { sha }; not on any page yet
// POST {action:"publish", folder, token, card, photo, gallery:[{sha,caption}]} -> puts the card live in one commit
//
// It can only ADD a new folder. An existing card or page is never changed.
// Anywhere other than the real site (a Vercel preview, a test machine) it is a
// practice copy: no password, nothing is stored and Publish is refused.

const crypto = require('crypto');
const { redis, dayKey } = require('./_lib/redis');
const gh = require('./_lib/github');
const nc = require('./_lib/newcard');

const SITE = 'https://blackhatcards.community';
const LIVE_HOSTS = ['blackhatcards.community', 'www.blackhatcards.community'];
const MIN_PASSWORD = 12;
const MAX_WRONG = 10; // wrong passwords per hour per address
const SHA_RE = /^[a-f0-9]{40}$/;
const sha256 = s => crypto.createHash('sha256').update(String(s)).digest();

function body(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { return null; } }
  return b && typeof b === 'object' ? b : null;
}

// Returns true when allowed; otherwise answers the request itself.
async function allowed(req, res) {
  const want = process.env.CARD_MAKER_PASSWORD || '';
  if (want.length < MIN_PASSWORD) {
    res.status(503).json({ error: `Not set up yet: add CARD_MAKER_PASSWORD (at least ${MIN_PASSWORD} characters) in Vercel, then redeploy.` });
    return false;
  }
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  const k = `maker:wrong:${ip}:${dayKey()}:${new Date().getUTCHours()}`;
  try {
    const [n] = await redis([['GET', k]]);
    if (Number(n) >= MAX_WRONG) { res.status(429).json({ error: 'Too many wrong passwords. Try again in an hour.' }); return false; }
    let given = null; // sent percent-encoded, so any character works in a header
    try { given = decodeURIComponent(req.headers['x-maker-password']); } catch (e) {}
    if (given && crypto.timingSafeEqual(sha256(given), sha256(want))) return true;
    await redis([['INCR', k], ['EXPIRE', k, 3700]]);
  } catch (e) { res.status(500).json({ error: 'Storage unavailable. Try again in a minute.' }); return false; }
  res.status(401).json({ error: 'Wrong password' });
  return false;
}

// Is this web address free? "same" means it is this very card, already published.
async function addressState(top, folder, token) {
  const names = top.entries.map(e => e.path.toLowerCase());
  if (names.includes(folder)) {
    const f = await gh.getFile(`${folder}/data.json`);
    return f && f.data && f.data.accessToken === token ? 'same' : 'taken';
  }
  return names.includes(`${folder}.html`) ? 'taken' : 'free';
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).end(); }

  const practice = !LIVE_HOSTS.includes(String(req.headers.host || '').toLowerCase());
  if (!practice && !(await allowed(req, res))) return;

  try {
    if (req.method === 'GET') {
      if (practice) return res.status(200).json({ ok: true, practice: true, brands: [] });
      const top = await gh.readTop();
      const dir = top.entries.find(e => e.path === 'brands' && e.type === 'tree');
      const brands = dir ? (await gh.listTree(dir.sha)).map(e => e.path)
        .filter(p => p.endsWith('.json') && p !== 'aaa-start-here.json').map(p => p.slice(0, -5)) : [];
      return res.status(200).json({ ok: true, brands });
    }

    const b = body(req);
    if (!b) return res.status(400).json({ error: 'Bad request' });

    if (b.action === 'photo') {
      if (practice) return res.status(403).json({ error: 'This is a practice copy. Nothing is published from here.' });
      const clean = nc.cleanJpeg(b.data);
      if (!clean) return res.status(400).json({ error: 'That photo could not be used. Try another one.' });
      return res.status(200).json({ sha: await gh.storeBlob(clean) });
    }

    if (b.action !== 'check' && b.action !== 'publish') return res.status(400).json({ error: 'Unknown action' });
    const publishing = b.action === 'publish';
    const gallery = publishing ? (Array.isArray(b.gallery) ? b.gallery : []) : [];
    const captions = publishing ? gallery.map(g => g && g.caption) : b.captions;
    if (Array.isArray(captions) && captions.length > nc.MAX_GALLERY) return res.status(400).json({ error: `Up to ${nc.MAX_GALLERY} gallery photos` });
    if (publishing && [b.photo, ...gallery.map(g => g && g.sha)].some((s, i) => !(i === 0 && !s) && !SHA_RE.test(s || ''))) {
      return res.status(400).json({ error: 'A photo did not upload. Try Publish again.' });
    }

    const { data, errors } = nc.buildCard(b.card, b.token, publishing ? !!b.photo : b.hasPhoto === true, captions);
    const folder = b.folder, bad = nc.folderError(folder);
    if (bad && (folder || !errors.length)) errors.unshift(bad); // no name yet means no address yet
    if (errors.length) return res.status(400).json({ error: errors.join('\n') });
    const done = { ok: true, pageUrl: `${SITE}/${folder}/`, tagUrl: `${SITE}/${folder}/?t=${data.accessToken}` };

    if (practice) {
      if (publishing) return res.status(403).json({ error: 'This is a practice copy. Nothing is published from here.' });
      return res.status(200).json(Object.assign({ data }, done));
    }

    for (let attempt = 0; ; attempt++) {
      const top = await gh.readTop();
      const state = await addressState(top, folder, data.accessToken);
      // Pressed twice, or the phone lost signal after the first press worked
      if (state === 'same') return res.status(200).json(Object.assign({ data, already: true }, done));
      if (state === 'taken') return res.status(409).json({ error: `blackhatcards.community/${folder} is already in use. Change the web address and try again.` });
      if (!publishing) return res.status(200).json(Object.assign({ data }, done));

      const template = top.entries.find(e => e.path === 'a-template' && e.type === 'tree');
      const page = template && (await gh.listTree(template.sha)).find(e => e.path === 'index.html');
      if (!page) throw new Error('a-template/index.html is missing');
      const files = [
        { path: `${folder}/index.html`, sha: page.sha }, // the template itself, byte for byte
        { path: `${folder}/data.json`, content: JSON.stringify(data, null, 2) + '\n' }
      ];
      if (b.photo) files.push({ path: `${folder}/photo.jpg`, sha: b.photo });
      gallery.forEach((g, i) => files.push({ path: `${folder}/photo${i + 1}.jpg`, sha: g.sha }));
      try {
        await gh.commitFiles(top, files, `Add card: ${folder} (card maker)`);
        return res.status(200).json(done);
      } catch (e) {
        // Something else was published at the same moment: look again, then retry
        if (attempt < 2 && (e.status === 409 || e.status === 422)) continue;
        throw e;
      }
    }
  } catch (e) {
    console.error('card-maker failed:', e.message);
    const key = e.status === 401 || e.status === 403;
    return res.status(500).json({ error: key
      ? 'GitHub refused the key stored in Vercel (GITHUB_TOKEN). It may have expired. Nothing was published.'
      : 'Something went wrong, so this may not be published: ' + (e.message || 'unknown') + '. It is safe to try again.' });
  }
};
