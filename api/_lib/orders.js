// Where orders and their photos wait in Redis. They never go in the GitHub repo, which is public.
//
//   <P>rec:<id>          the order, as JSON (30 days)
//   <P>queue             sorted set of order ids by time
//   <P>photo:<id>:<n>    one photo, base64 JPEG
//   <P>space             sorted set "<id>:<n>:<size>" by expiry time, to cap the space photos use
//
// The same Redis also runs tap counts and the backpack tags' Lost mode, so photos
// are capped well below the plan's 250 MB.

const { redis } = require('./redis');

// Preview sites share the live Redis, so their test orders are kept apart.
const P = process.env.VERCEL_ENV === 'production' ? 'order:' : 'ordertest:';

const ID_RE = /^[a-f0-9]{32}$/;
const MAX_PHOTOS = 21;                       // 1 profile photo + 20 for the gallery
const MAX_SPACE = 120 * 1024 * 1024;
const KEEP_ORDER = 30 * 86400;
const KEEP_PHOTO_UNSENT = 2 * 3600;          // uploaded, but Send never finished
const KEEP_PHOTO_EMAILED = 7 * 86400;        // the email has them too
const KEEP_PHOTO_NOT_EMAILED = KEEP_ORDER;   // this is the only copy

const recKey = id => `${P}rec:${id}`;
const photoKey = (id, n) => `${P}photo:${id}:${n}`;
const QUEUE = `${P}queue`;
const SPACE = `${P}space`;
const now = () => Math.floor(Date.now() / 1000);

async function spaceUsed() {
  const [, members] = await redis([['ZREMRANGEBYSCORE', SPACE, '-inf', now()], ['ZRANGE', SPACE, 0, -1]]);
  return members.reduce((sum, m) => sum + Number(m.split(':')[2] || 0), 0);
}

async function spaceEntries(id) {
  const [members] = await redis([['ZRANGE', SPACE, 0, -1]]);
  return members.filter(m => m.startsWith(`${id}:`));
}

// Returns false when the space for photos is full.
async function savePhoto(id, n, base64) {
  if (await spaceUsed() + base64.length > MAX_SPACE) return false;
  const old = (await spaceEntries(id)).filter(m => m.split(':')[1] === String(n));
  await redis([
    ['SET', photoKey(id, n), base64, 'EX', KEEP_PHOTO_UNSENT],
    ...(old.length ? [['ZREM', SPACE, ...old]] : []),
    ['ZADD', SPACE, now() + KEEP_PHOTO_UNSENT, `${id}:${n}:${base64.length}`]
  ]);
  return true;
}

async function getPhoto(id, n) {
  const [v] = await redis([['GET', photoKey(id, n)]]);
  return v || null;
}

async function keepPhotos(id, seconds) {
  const mine = await spaceEntries(id);
  if (!mine.length) return;
  await redis(mine.flatMap(m => [
    ['EXPIRE', photoKey(id, m.split(':')[1]), seconds],
    ['ZADD', SPACE, now() + seconds, m]
  ]));
}

async function getOrder(id) {
  const [raw] = await redis([['GET', recKey(id)]]);
  return raw ? JSON.parse(raw) : null;
}

async function saveOrder(order) {
  await redis([
    ['SET', recKey(order.id), JSON.stringify(order), 'EX', KEEP_ORDER],
    ['ZADD', QUEUE, order.ts, order.id]
  ]);
}

async function listOrders() {
  const [, ids] = await redis([
    ['ZREMRANGEBYSCORE', QUEUE, '-inf', Date.now() - KEEP_ORDER * 1000],
    ['ZREVRANGE', QUEUE, 0, 199]
  ]);
  if (!ids.length) return [];
  const [vals] = await redis([['MGET', ...ids.map(recKey)]]);
  return vals.filter(Boolean).map(v => JSON.parse(v));
}

async function deleteOrder(id) {
  const mine = await spaceEntries(id);
  await redis([
    ['DEL', recKey(id), ...Array.from({ length: MAX_PHOTOS }, (_, n) => photoKey(id, n))],
    ['ZREM', QUEUE, id],
    ...(mine.length ? [['ZREM', SPACE, ...mine]] : [])
  ]);
}

// Counts one try against an hourly limit; true while still within it.
async function underLimit(name, max, seconds) {
  const k = `${P}limit:${name}:${Math.floor(now() / seconds)}`;
  const [n] = await redis([['INCR', k], ['EXPIRE', k, seconds]]);
  return Number(n) <= max;
}

module.exports = {
  ID_RE, MAX_PHOTOS, KEEP_PHOTO_EMAILED, KEEP_PHOTO_NOT_EMAILED,
  savePhoto, getPhoto, keepPhotos, getOrder, saveOrder, listOrders, deleteOrder, underLimit
};
