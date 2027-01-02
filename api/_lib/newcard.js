// Turns what was typed on card-maker.html into a clean data.json for a NEW card,
// and cleans its photos. Reuses the client self-edit cleaning rules in cardedit.js.

const { FIELDS } = require('./cardedit');

const FOLDER_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TOKEN_RE = /^[a-z2-9]{8}$/;
const RESERVED = ['go']; // /go/<name> is a rewrite in vercel.json, not a folder
const MAX_GALLERY = 20;
const MAX_PHOTO_BYTES = 1500000;
const HANDLE_RE = /^[$@]?[\w.%-]+$/;
const FACEBOOK_RE = /^[\w.%\/?=&-]+$/; // also pages like profile.php?id=123 and share/abc
const NAMES = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', linkedin: 'LinkedIn', twitter: 'X / Twitter',
  youtube: 'YouTube', cashapp: 'Cash App', venmo: 'Venmo', paypal: 'PayPal' };

function short(v, max, label, errors) {
  const s = String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/[<>]/.test(s)) errors.push(`${label}: please remove the < and > characters`);
  if (s.length > max) errors.push(`${label}: too long (max ${max} characters)`);
  return s;
}

function folderError(folder) {
  if (typeof folder !== 'string' || folder.length > 60 || !FOLDER_RE.test(folder)) return 'Web address: use only lowercase letters, numbers and single dashes';
  if (RESERVED.includes(folder)) return 'That web address is reserved. Please change it.';
  return null;
}

// -> { data, errors }. Same keys and order as generator.html writes.
function buildCard(input, token, hasPhoto, captions) {
  const c = input && typeof input === 'object' ? input : {};
  const errors = [];
  const field = name => {
    try { return FIELDS[name].clean(c[name]); } catch (e) { errors.push(e.message); return FIELDS[name].clean(undefined); }
  };
  const firstName = short(c.firstName, 60, 'First name', errors);
  if (!firstName) errors.push('First name or business name is required');

  // These become links built from the handle, so a whole web address would give a dead link.
  const social = field('social'), payments = field('payments');
  [social, payments].forEach(group => Object.keys(group).forEach(k => {
    if (k !== 'zelle' && group[k] && !(k === 'facebook' ? FACEBOOK_RE : HANDLE_RE).test(group[k])) errors.push(`${NAMES[k]}: enter just the handle, with no spaces and not the whole link`);
  }));

  const trialExpires = String(c.trialExpires || '');
  if (trialExpires && !/^20\d\d-\d\d-\d\d$/.test(trialExpires)) errors.push('Trial end date looks wrong');
  const brand = String(c.brand || '');
  if (brand && !/^[\w-]{1,60}$/.test(brand)) errors.push('Brand colors: choose one from the list');
  if (!TOKEN_RE.test(token || '')) errors.push('The tag code is missing. Reload the page and try again.');

  const data = {
    prefix: short(c.prefix, 20, 'Prefix', errors),
    firstName,
    lastName: short(c.lastName, 60, 'Last name', errors),
    title: field('title'), org: field('org'), tagline: field('tagline'), about: field('about'),
    experience: field('experience'), skills: field('skills'), social, payments,
    paymentSectionLabel: short(c.paymentSectionLabel, 40, 'Payment section title', errors) || 'Payment',
    notes: field('notes'), phones: field('phones'), emails: field('emails'),
    websites: field('websites').map(w => ({ label: w.label || 'Website', url: w.url })),
    // straight quotes would break the caption's place in the page, so use curly ones
    gallery: (Array.isArray(captions) ? captions : []).slice(0, MAX_GALLERY).map((cap, i) => ({
      photo: `photo${i + 1}.jpg`, caption: short(cap, 120, `Photo ${i + 1} caption`, errors).replace(/"/g, '\u201D')
    })),
    listings: [],
    isRealtor: c.isRealtor === true,
    trialExpires,
    calendlyUrl: field('calendlyUrl'),
    bookingLabel: field('bookingLabel') || 'Book a Time',
    address: field('address'), mailingAddress: field('mailingAddress'),
    photoFile: hasPhoto ? 'photo.jpg' : '',
    accessToken: token,
    brand,
    showQR: c.showQR !== false
  };
  return { data, errors };
}

// Checks that base64 really is a JPEG and removes every hidden-information block
// (camera details, GPS location, comments), keeping only the picture and its color
// profile. Returns clean base64, or null when it isn't a usable JPEG.
function cleanJpeg(base64) {
  if (typeof base64 !== 'string' || base64.length > MAX_PHOTO_BYTES * 1.4) return null;
  const b = Buffer.from(base64, 'base64');
  if (b.length < 100 || b.length > MAX_PHOTO_BYTES || b[0] !== 0xFF || b[1] !== 0xD8) return null;
  const keep = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xFF) return null;
    const marker = b[i + 1];
    if (marker === 0xFF) { i++; continue; } // padding
    const end = i + 2 + b.readUInt16BE(i + 2);
    if (end > b.length || end < i + 4) return null;
    if (marker === 0xDA) { // start of the picture itself: keep up to the end-of-image mark
      const eoi = b.indexOf(Buffer.from([0xFF, 0xD9]), end);
      if (eoi < 0) return null;
      keep.push(b.subarray(i, eoi + 2));
      return Buffer.concat(keep).toString('base64');
    }
    const isApp = marker >= 0xE0 && marker <= 0xEF;
    const wanted = marker === 0xE0 || marker === 0xEE || (marker === 0xE2 && b.toString('latin1', i + 4, i + 15) === 'ICC_PROFILE');
    if (marker !== 0xFE && (!isApp || wanted)) keep.push(b.subarray(i, end));
    i = end;
  }
  return null;
}

module.exports = { buildCard, cleanJpeg, folderError, MAX_GALLERY };
