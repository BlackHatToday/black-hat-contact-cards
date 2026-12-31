/* The parent's private "Lost mode" page for a child backpack tag.
   Address:  /b/lost/#c=<code>&k=<private key>   (or /b/<code>/lost/#k=<private key>)
   It can only switch Lost mode on or off. */
(function () {
  const root = document.getElementById('lostpage');
  // Two address styles work: /b/<code>/lost/#k=<key>   and   /b/lost/#c=<code>&k=<key>
  const hp = new URLSearchParams(location.hash.replace(/^#/, ''));
  const m = location.pathname.match(/\/b\/([a-z0-9]{10})\/lost\/?$/i);
  const code = (m ? m[1] : (hp.get('c') || '')).trim().toLowerCase();
  const key = (hp.get('k') || '').trim();

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function show(html){ root.innerHTML = '<div class="sheet">' + html + '</div><footer>Black Hat Community Cards</footer>'; }
  function when(ms){ try { return new Date(ms).toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' }); } catch(e){ return ''; } }

  async function call(action) {
    const r = await fetch('/api/b-lost', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, key, action }) });
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const err = new Error(j.error || 'Something went wrong.'); err.status = r.status; throw err; }
    return j;
  }
  function invalid(msg) {
    show('<div class="mark" aria-hidden="true">🔒</div><h1>This link isn\u2019t working</h1><p class="lead">' + esc(msg || 'Please ask us for a new link.') + '</p>');
  }
  function render(s, note) {
    if (s.lost) {
      show('<div class="banner" style="display:block">Lost mode is ON</div>' +
        '<div class="mark" aria-hidden="true">🎒</div><h1>Lost mode is on</h1>' +
        '<p class="lead">Anyone who scans the tag sees that the backpack is lost. It switches itself off on <b>' + esc(when(s.until)) + '</b>.</p>' +
        '<div class="btns"><button class="btn call" id="off">We have it \u2014 turn Lost mode off</button>' +
        '<button class="btn text" id="on">Keep it on for 14 more days</button></div>' + (note ? '<p class="example">' + esc(note) + '</p>' : ''));
      document.getElementById('off').onclick = () => act('off', 'Lost mode is off. Glad you have it back!');
      document.getElementById('on').onclick = () => act('on', 'Lost mode now runs 14 more days.');
    } else {
      show('<div class="mark" aria-hidden="true">🎒</div><h1>Backpack tag</h1>' +
        '<p class="lead">Lost mode is <b>off</b>. If the backpack is lost, switch it on. Anyone who scans the tag will see that it is lost. It switches itself off after 14 days.</p>' +
        '<div class="btns"><button class="btn call" id="on">Mark this backpack lost</button></div>' + (note ? '<p class="example">' + esc(note) + '</p>' : ''));
      document.getElementById('on').onclick = () => act('on', 'Lost mode is on. It switches itself off in 14 days.');
    }
  }
  async function act(action, note) {
    const btns = root.querySelectorAll('button'); btns.forEach(b => b.disabled = true);
    try { render(await call(action), note); }
    catch (e) { btns.forEach(b => b.disabled = false); alert(e.message); }
  }

  if (!/^[a-z0-9]{10}$/.test(code) || key.length < 16) { invalid('This link is missing part of its address. Please use the full link from your welcome sheet.'); return; }
  show('<p class="lead">Checking\u2026</p>');
  call('status').then(s => render(s)).catch(e => invalid(e.status === 429 ? e.message : null));
})();
