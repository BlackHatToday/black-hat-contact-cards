// GET /go/<name> — the "start here" addresses printed on QR codes.
//
// vercel.json rewrites /go/demo, /go/realtor, /go/order (any /go/<name>) to
// this function. It adds 1 to that address's daily total, then sends the
// visitor on with a temporary redirect (302), so where each address points
// can be changed here without reprinting anything.
//
// What is stored: a count per address per day, nothing else — the same
// anonymous counter the card pages use, so it shows up on stats.html as
// go/demo, go/realtor and go/order. If counting ever fails, the visitor is
// still sent on. Phone link previews and security scanners can add a few
// extra counts, and nothing here can tell Kirk's own test scans apart.

const { redis, dayKey } = require('./_lib/redis');

// Change a destination here, then push.
const DESTINATIONS = {
  demo:    '/animated-demo.html',
  realtor: '/realtor-tour.html',
  order:   '/my-contact-info-form.html',
  pet:     '/pet-tour.html'
};

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const url = new URL(req.url, 'https://blackhatcards.community');
  const name = String(url.searchParams.get('name') || '').toLowerCase();
  const dest = DESTINATIONS[name];
  if (!dest) return res.status(404).send('Not found');

  // Keep any extra query string (e.g. ?utm_source=flyer) on the way through.
  url.searchParams.delete('name');
  const extra = url.searchParams.toString();
  const location = dest + (extra ? '?' + extra : '');

  // Count real visits only (not HEAD requests), but never hold the visitor up.
  if (req.method === 'GET') {
    try {
      const card = 'go/' + name;
      await Promise.race([
        redis([
          ['HINCRBY', `tap:${card}`, `${dayKey()}:link`, 1],
          ['SADD', 'tap:cards', card]
        ]),
        new Promise(resolve => setTimeout(resolve, 1500))
      ]);
    } catch (err) {
      console.error('go count failed:', err.message);
    }
  }

  res.setHeader('Location', location);
  return res.status(302).end();
};
