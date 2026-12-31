/* Child backpack tag page. Reads data.json next to the page.
   Shows only: a thank-you, Call / Text buttons, an optional note from the parent.
   Never shows a name, school, photo, address or medical information. */
(async function () {
  const root = document.getElementById('tag');
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function digits(s){return String(s||'').replace(/[^0-9+]/g,'');}

  let d = null;
  try {
    const r = await fetch('data.json', { cache: 'no-store' });
    if (r.ok) d = await r.json();
  } catch (e) {}

  if (!d || !digits(d.phone)) {
    root.innerHTML = '<div class="sheet"><div class="mark" aria-hidden="true">🎒</div><h1>This tag isn\u2019t available</h1><p class="lead">If you found a backpack, thank you. Please hand it to a teacher, a school office, or a store counter.</p></div>';
    return;
  }

  const params = new URLSearchParams(location.search);
  let lost = d.lost === true;
  if (lost && d.lostUntil) {
    const end = Date.parse(d.lostUntil);
    if (!isNaN(end) && Date.now() > end) lost = false;       // Lost mode ends on its own
  }
  // Preview only works on the example tag, so a real tag can never be switched by a visitor.
  if (d.example === true && params.get('preview') === 'lost') lost = true;
  if (d.example === true && params.get('preview') === 'normal') lost = false;

  const tel = digits(d.phone);
  const lostPart = lost;
  document.title = lostPart ? 'Lost backpack' : 'Found a backpack?';
  root.className = lostPart ? 'lost' : '';
  root.innerHTML =
    '<div class="sheet">' +
      '<div class="banner" role="status">Lost backpack \u2014 please help</div>' +
      '<div class="mark" aria-hidden="true">🎒</div>' +
      '<h1>' + (lostPart ? 'This backpack is lost.' : 'Found this backpack?') + '</h1>' +
      '<p class="lead">' + (lostPart
          ? 'Thank you for helping. A quick call or text will get it back home.'
          : 'Thank you! A quick call or text will get it back home.') + '</p>' +
      '<div class="btns">' +
        '<a class="btn call" href="tel:' + esc(tel) + '">Call the owner</a>' +
        '<a class="btn text" href="sms:' + esc(tel) + '">Text the owner</a>' +
      '</div>' +
      (d.note ? '<div class="note"><b>Note from the owner</b>' + esc(d.note) + '</div>' : '') +
      (d.example === true ? '<p class="example">Example tag. The phone number is a placeholder, and the owner can change this note at any time.</p>' : '') +
    '</div>' +
    '<footer>Black Hat Community Cards</footer>';

  // Anonymous scan counter (a daily total, nothing about the visitor), same as the cards.
  try {
    const host = location.hostname;
    if (!host || host === 'localhost' || host === '127.0.0.1') return;
    if (d.example === true && params.has('preview')) return;
    if (localStorage.getItem('bh_owner') === '1') return;
    const card = location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (!card || sessionStorage.getItem('bh_tap_' + card)) return;
    sessionStorage.setItem('bh_tap_' + card, '1');
    const body = JSON.stringify({ card, src: params.has('t') ? 'tag' : 'link' });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/tap', new Blob([body], { type: 'text/plain' }));
  } catch (e) {}
})();
