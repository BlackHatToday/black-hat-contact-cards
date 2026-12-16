/* ============================================================
   SHARED ENGINE — do not duplicate this file per person.
   Every person's index.html loads this same script from /assets/.
   To add a new section or field: add it here once, and it
   becomes available to everyone via their data.json.
   ============================================================ */

(async function () {
  const ICONS = {
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 6 12 13 2 6"/><path d="M2 6h20v12H2z"/></svg>',
    website: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z"/></svg>',
    payment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5c0 3-5 2-5 5 0 1.4 1.1 2.5 2.5 2.5s2.5-1.1 2.5-2.5"/></svg>',
    location: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    mailbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6z"/><path d="M15 19V9"/><path d="M9 6V3h3"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>'
  };

  // Pre-configured platforms: just label + how to build the URL from a
  // handle. Add a new platform by adding one entry here — no icon
  // artwork needed, it uses an auto-generated badge from the abbreviation.
  const SOCIAL_PLATFORMS = {
    instagram: { label: 'Instagram', abbr: 'IG', urlFor: h => `https://instagram.com/${h.replace(/^@/, '')}` },
    tiktok:    { label: 'TikTok',    abbr: 'TT', urlFor: h => `https://tiktok.com/@${h.replace(/^@/, '')}` },
    facebook:  { label: 'Facebook',  abbr: 'FB', urlFor: h => `https://facebook.com/${h.replace(/^@/, '')}` },
    linkedin:  { label: 'LinkedIn',  abbr: 'IN', urlFor: h => `https://linkedin.com/in/${h.replace(/^@/, '')}` },
    twitter:   { label: 'X',         abbr: 'X',  urlFor: h => `https://x.com/${h.replace(/^@/, '')}` },
    youtube:   { label: 'YouTube',   abbr: 'YT', urlFor: h => {
      const v = h.replace(/^@/, '').trim();
      // A real channel ID is always exactly "UC" + 22 characters — build the
      // /channel/ URL for that. Otherwise, only build an @handle URL if it's
      // a plausible handle (YouTube's own allowed character set, sane length).
      // Anything else is probably a copy-paste mistake, not a real identifier —
      // skip it rather than publish a dead link.
      if (/^UC[a-zA-Z0-9_-]{22}$/.test(v)) return `https://youtube.com/channel/${v}`;
      if (/^[a-zA-Z0-9_.-]{3,30}$/.test(v)) return `https://youtube.com/@${v}`;
      return null;
    } }
  };

  // Payment handles. Most apps support a direct pay-link; Zelle doesn't
  // have a universal public link (it works by matching phone/email inside
  // your own bank's app), so it's shown as plain info instead of a link.
  const PAYMENT_PLATFORMS = {
    cashapp: { label: 'Cash App', urlFor: h => `https://cash.app/$${h.replace(/^\$/, '')}` },
    venmo:   { label: 'Venmo',    urlFor: h => `https://venmo.com/u/${h.replace(/^@/, '')}` },
    paypal:  { label: 'PayPal',   urlFor: h => `https://paypal.me/${h.replace(/^@/, '')}` },
    zelle:   { label: 'Zelle',    urlFor: null }
  };

  // Resolve paths relative to this page's actual folder, regardless of
  // whether the visited URL has a trailing slash.
  function basePath() {
    return window.location.pathname.endsWith('/')
      ? window.location.pathname
      : window.location.pathname + '/';
  }

  function resolveAsset(file) {
    if (!file) return '';
    return /^https?:\/\//i.test(file) ? file : basePath() + file;
  }

  async function loadData() {
    const res = await fetch(basePath() + 'data.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('data.json not found');
    return res.json();
  }

  function renderPhoto(d) {
    const initials = ((d.firstName || '')[0] || '') + ((d.lastName || '')[0] || '');
    const img = document.getElementById('avatarImg');
    const fallback = document.getElementById('avatarFallback');
    if (d.photoFile) {
      img.src = resolveAsset(d.photoFile);
      img.alt = `${d.firstName} ${d.lastName}`;
      img.style.display = 'block';
      fallback.style.display = 'none';
      img.onerror = () => { img.style.display = 'none'; fallback.style.display = 'flex'; fallback.textContent = initials.toUpperCase(); };
    } else {
      fallback.textContent = initials.toUpperCase();
    }
  }

  // Keeps a heading on one line by shrinking its font a pixel at a time (down
  // to minPx) until it fits its box, and re-checking when the screen is
  // resized or the page's fonts finish loading. If it still doesn't fit at
  // minPx it is allowed to wrap rather than shrink further. Fully guarded:
  // on any problem the heading simply keeps its normal size.
  function fitSingleLine(el, minPx) {
    try {
      if (!el) return;
      const run = () => {
        try {
          el.style.fontSize = '';
          el.style.whiteSpace = 'nowrap';
          let size = parseFloat(getComputedStyle(el).fontSize);
          while (el.scrollWidth > el.clientWidth + 0.5 && size > minPx) {
            size -= 1;
            el.style.fontSize = size + 'px';
          }
          if (el.scrollWidth > el.clientWidth + 0.5) el.style.whiteSpace = 'normal';
        } catch (e) { /* leave the heading as it is */ }
      };
      run();
      window.addEventListener('resize', run);
      window.addEventListener('load', run);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
    } catch (e) { /* best-effort only */ }
  }

  function renderIdentity(d) {
    const fullName = [d.prefix, d.firstName, d.lastName].filter(Boolean).join(' ');
    document.title = `${d.firstName} ${d.lastName}`.trim();
    document.getElementById('nameEl').textContent = fullName;
    fitSingleLine(document.getElementById('nameEl'), 18);

    // Names the owner-tools column after the card owner (initials), so a
    // visitor reads it as "not mine to use" at a glance rather than a
    // generic "Your Tools" that doesn't say whose.
    const ownerToolsLabel = document.getElementById('ownerToolsLabel');
    if (ownerToolsLabel) {
      const initials = `${(d.firstName || '')[0] || ''}${(d.lastName || '')[0] || ''}`.toUpperCase();
      ownerToolsLabel.textContent = initials ? `${initials}'s Tools` : 'Your Tools';
    }

    if (d.tagline) {
      const t = document.getElementById('taglineEl');
      t.textContent = d.tagline;
      t.style.display = 'block';
    }

    const roleEl = document.getElementById('roleEl');
    if (d.title && d.org) roleEl.innerHTML = `${d.title} · <span class="org">${d.org}</span>`;
    else if (d.org) roleEl.innerHTML = `<span class="org">${d.org}</span>`;
    else roleEl.textContent = d.title || '';
  }

  function renderAbout(d) {
    if (!d.about) return;
    document.getElementById('aboutText').textContent = d.about;
    document.getElementById('aboutSection').style.display = 'block';
  }

  function renderExperience(d) {
    if (!d.experience || !d.experience.length) return;
    document.getElementById('timelineEl').innerHTML = d.experience.map(e => `
      <div class="exp-item">
        <div class="exp-role">${e.role || ''}</div>
        <div class="exp-meta"><span class="company">${e.company || ''}</span>${e.period ? ' · ' + e.period : ''}</div>
        ${e.description ? `<div class="exp-desc">${e.description}</div>` : ''}
      </div>
    `).join('');
    document.getElementById('experienceSection').style.display = 'block';
  }

  function renderSkills(d) {
    if (!d.skills || !d.skills.length) return;
    document.getElementById('skillsEl').innerHTML = d.skills.map(s => `<span class="skill-pill">${s}</span>`).join('');
    document.getElementById('skillsSection').style.display = 'block';
  }

  let galleryItems = []; // shared with the lightbox below, so next/prev has something to navigate

  function renderGallery(d) {
    const items = (d.gallery || []).filter(g => g.photo).slice(0, 10); // hard cap at 10, even if more sneak into the data
    if (!items.length) return;
    galleryItems = items;
    document.getElementById('galleryGrid').innerHTML = items.map((g, i) => `
      <a href="#" class="gallery-item" data-index="${i}">
        <img src="${resolveAsset(g.photo)}" alt="${g.caption || 'Photo'}" loading="lazy">
        ${g.caption ? `<div class="gallery-caption">${g.caption}</div>` : ''}
      </a>
    `).join('');
    document.getElementById('gallerySection').style.display = 'block';
  }

  // Tapping a Gallery thumbnail opens it full-screen in an in-page
  // overlay rather than a new tab — see the matching CSS comment for why.
  // Once open, swiping (touch) or the arrow buttons (any input) move
  // between photos without closing back out to the grid each time.
  function wireGalleryLightbox() {
    const overlay = document.getElementById('galleryLightbox');
    const grid = document.getElementById('galleryGrid');
    if (!overlay || !grid) return;
    let currentIndex = 0;

    function showLightboxItem(index) {
      // Wraps at both ends — past the last photo goes back to the first,
      // and back past the first goes to the last, so there's no dead end
      // in either swipe direction.
      currentIndex = (index + galleryItems.length) % galleryItems.length;
      const item = galleryItems[currentIndex];
      document.getElementById('galleryLightboxImg').src = resolveAsset(item.photo);
      document.getElementById('galleryLightboxCaption').textContent = item.caption || '';
    }

    grid.addEventListener('click', (e) => {
      const item = e.target.closest('.gallery-item');
      if (!item) return;
      e.preventDefault();
      showLightboxItem(parseInt(item.dataset.index, 10));
      overlay.classList.add('open');
    });
    document.getElementById('galleryLightboxClose').addEventListener('click', () => overlay.classList.remove('open'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('open'); });

    document.getElementById('galleryLightboxPrev').addEventListener('click', (e) => {
      e.stopPropagation();
      showLightboxItem(currentIndex - 1);
    });
    document.getElementById('galleryLightboxNext').addEventListener('click', (e) => {
      e.stopPropagation();
      showLightboxItem(currentIndex + 1);
    });

    // Swipe support — a left swipe advances (next), a right swipe goes
    // back (prev), matching the direction you'd expect from flipping
    // through photos. Small, accidental movements (under 40px) don't
    // trigger navigation, so a light tap-and-drift doesn't skip a photo.
    let touchStartX = null;
    overlay.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
    overlay.addEventListener('touchend', (e) => {
      if (touchStartX === null) return;
      const deltaX = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(deltaX) > 40) {
        showLightboxItem(deltaX < 0 ? currentIndex + 1 : currentIndex - 1);
      }
      touchStartX = null;
    }, { passive: true });
  }

  function renderSocial(d) {
    const entries = Object.entries(d.social || {}).filter(([, handle]) => handle && String(handle).trim());
    if (!entries.length) return;
    const html = entries.map(([platform, handle]) => {
      const cfg = SOCIAL_PLATFORMS[platform] || { label: platform, abbr: platform.slice(0, 2).toUpperCase(), urlFor: h => h };
      const url = cfg.urlFor(String(handle));
      if (!url) return null; // malformed input for this platform — skip rather than publish a dead link
      return `<a class="social-pill" href="${url}" target="_blank" rel="noopener"><span class="social-badge">${cfg.abbr}</span>${cfg.label}</a>`;
    }).filter(Boolean);
    if (!html.length) return;
    document.getElementById('socialEl').innerHTML = html.join('');
    document.getElementById('socialSection').style.display = 'block';
  }

  function renderPayments(d) {
    const entries = Object.entries(d.payments || {}).filter(([, handle]) => handle && String(handle).trim());
    if (!entries.length) return;

    const rows = entries.map(([platform, handle]) => {
      const cfg = PAYMENT_PLATFORMS[platform] || { label: platform, urlFor: null };
      const value = String(handle);

      if (cfg.urlFor) {
        const url = cfg.urlFor(value);
        return `
          <div class="field">
            <a class="field-link" href="${url}" target="_blank" rel="noopener">
              <span class="icon">${ICONS.payment}</span>
              <span class="meta"><div class="label">${cfg.label}</div><div class="value">${value}</div></span>
            </a>
            <button type="button" class="field-qr-btn" data-qr-url="${url}" data-qr-label="Scan with ${cfg.label}" aria-label="Show QR code for ${cfg.label}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20v.01"/></svg>
            </button>
          </div>`;
      }
      // No universal link for this platform (e.g. Zelle) — plain info, no QR possible.
      // Called out explicitly since the linkable rows above it (Cash App etc.)
      // set an expectation that every payment row taps through to something.
      return `
        <div class="field" style="cursor:default;">
          <span class="icon">${ICONS.payment}</span>
          <span class="meta">
            <div class="label">${cfg.label}</div>
            <div class="value">${value}</div>
            <div style="font-family:'IBM Plex Mono', monospace; font-size:9.5px; color:var(--muted); margin-top:2px;">Not clickable — send manually via your bank's Zelle</div>
          </span>
        </div>`;
    }).join('');

    document.getElementById('paymentsEl').innerHTML = rows;
    document.getElementById('paymentsLabelText').textContent = d.paymentSectionLabel || 'Payment';
    document.getElementById('paymentsSection').style.display = 'block';

    document.querySelectorAll('#paymentsEl .field-qr-btn').forEach(btn => {
      btn.addEventListener('click', () => openQrModal(btn.dataset.qrUrl, btn.dataset.qrLabel));
    });
  }

  function renderListings(d) {
    const maxListings = d.isRealtor ? 10 : 5; // realtor tier links up to 10, everyone else up to 5
    const listings = (d.listings || []).filter(l => l.url).slice(0, maxListings); // hard cap, even if more sneak into the data
    if (!listings.length) return;

    // Render immediately with a generic icon in every card — the real
    // photo (if any) swaps in per-card as its own fetch resolves below,
    // so one slow or missing photo never blocks the others from showing.
    document.getElementById('listingsEl').innerHTML = listings.map((l, i) => `
      <a class="listing-card" href="${l.url}" target="_blank" rel="noopener">
        <div class="listing-card-media" id="listingMedia${i}">
          <span class="icon">${ICONS.home}</span>
        </div>
        <div class="listing-card-caption">${l.label || 'Listing'}</div>
      </a>
    `).join('');
    document.getElementById('listingsSection').style.display = 'block';

    listings.forEach(async (l, i) => {
      try {
        // Normalize to a trailing slash regardless of how the URL was
        // entered — without this, a URL saved without one silently
        // breaks this specific fetch (wrong path, 404) while the listing
        // card's own link still works fine, since browsers handle a
        // missing trailing slash on navigation but a raw fetch() won't.
        const base = l.url.endsWith('/') ? l.url : `${l.url}/`;
        const res = await fetch(`${base}data.json`, { cache: 'no-store' });
        if (!res.ok) return;
        const propertyData = await res.json();
        if (!propertyData.heroPhoto) return;
        const imgUrl = /^https?:\/\//i.test(propertyData.heroPhoto) ? propertyData.heroPhoto : `${base}${propertyData.heroPhoto}`;
        const media = document.getElementById(`listingMedia${i}`);
        if (!media) return; // page could have re-rendered by the time this resolves
        const img = new Image();
        img.onload = () => { media.innerHTML = `<img src="${imgUrl}" alt="${l.label || 'Listing'}">`; };
        img.src = imgUrl; // only swap in once the image itself is confirmed loadable, not just the data.json fetch
      } catch (err) {
        // Missing/typo'd listing data, or the property card doesn't exist
        // (yet) — leave the icon in place rather than showing a broken
        // card. Not logged as an error since a not-yet-built listing is
        // an expected, normal state, not a bug.
      }
    });
  }

  function openQrModal(url, label) {
    const overlay = document.getElementById('qrModalOverlay');
    const codeEl = document.getElementById('qrModalCode');
    document.getElementById('qrModalLabel').textContent = label;
    codeEl.innerHTML = '';
    new QRCode(codeEl, {
      text: url, width: 160, height: 160,
      colorDark: '#14171c', colorLight: '#ede6d6',
      correctLevel: QRCode.CorrectLevel.M
    });
    overlay.classList.add('open');
  }

  function wireQrModal() {
    const overlay = document.getElementById('qrModalOverlay');
    document.getElementById('qrModalClose').addEventListener('click', () => overlay.classList.remove('open'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('open'); });
  }

  // Mobile/Cell/Work phone rows are rendered with href="#" and a
  // data-phone-choice attribute (see renderFields) rather than a direct
  // tel: link — event delegation on the whole fields list catches clicks
  // on them since they're rendered dynamically, after this function runs.
  function wirePhoneChoiceModal() {
    const overlay = document.getElementById('phoneChoiceModalOverlay');
    const fieldsEl = document.getElementById('fieldsEl');
    if (!overlay || !fieldsEl) return;
    let activeNumber = '';
    let activeExt = '';
    fieldsEl.addEventListener('click', (e) => {
      const row = e.target.closest('[data-phone-choice]');
      if (!row) return;
      e.preventDefault();
      activeNumber = row.dataset.phoneChoice;
      activeExt = row.dataset.phoneExt || '';
      overlay.classList.add('open');
    });
    document.getElementById('phoneChoiceCallBtn').addEventListener('click', () => {
      window.location.href = `tel:${activeNumber}${activeExt ? ',' + activeExt : ''}`;
      overlay.classList.remove('open');
    });
    document.getElementById('phoneChoiceTextBtn').addEventListener('click', () => {
      window.location.href = `sms:${activeNumber}`;
      overlay.classList.remove('open');
    });
    document.getElementById('phoneChoiceModalClose').addEventListener('click', () => overlay.classList.remove('open'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('open'); });
  }

  function wireDownloadPdf() {
    const btn = document.getElementById('pdfSaveBtn');
    if (!btn) return;
    btn.addEventListener('click', () => window.print());
  }

  // Prints just the name + QR code, separate from the full-card
  // Save-as-PDF above. Adds a body class the print stylesheet uses to
  // hide everything else, then removes it once printing is done so it
  // doesn't affect a later full-card print.
  function wirePrintQrOnly() {
    const link = document.getElementById('printQrLink');
    if (!link) return;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      // Added to <html> too, not just <body> — the CSS override for this
      // mode's white print background lives on the <body> selector, and
      // custom properties don't cascade upward to a parent element, so
      // without this, <html>'s own background stays dark and shows
      // through whenever the page content is shorter than the viewport.
      document.documentElement.classList.add('print-qr-only');
      document.body.classList.add('print-qr-only');
      window.print();
    });
    window.addEventListener('afterprint', () => {
      document.documentElement.classList.remove('print-qr-only');
      document.body.classList.remove('print-qr-only');
    });
  }

  // Lets anyone viewing this card — not just the card holder — pass along
  // a link for someone ELSE to get their own card made. Always points at
  // the general intake form, regardless of what page this button lives on.
  //
  // Set this to your real domain — deliberately NOT derived from
  // window.location.origin, since a visitor could be viewing this card
  // via an old .vercel.app tag, and the referral should always point at
  // the correct domain regardless of which URL they arrived through.
  const PROJECT_BASE_URL = 'https://blackhatcards.community';

  // Explicit Text/Email/Copy choices instead of the OS-controlled Web
  // Share sheet — that sheet's available targets vary by device/browser
  // (desktop browsers often only offer Mail, no SMS capability at all),
  // so this guarantees all three options work everywhere, every time.
  function wireReferButton(d) {
    const btn = document.getElementById('referBtn');
    const overlay = document.getElementById('referModalOverlay');
    if (!btn || !overlay) return;

    // Realtor cards send the realtor pricing schedule instead of the
    // general intake form — someone hearing about this secondhand at a
    // realtor gathering is in an information-gathering moment, not a
    // ready-to-sign-up moment, and the general form has no way to show
    // realtor-specific pricing anyway. The schedule itself links onward
    // into the intake form for anyone ready to move forward.
    const isRealtor = d && d.isRealtor === true;
    const referUrl = isRealtor
      ? `${PROJECT_BASE_URL}/pricing-schedule-realtors.html`
      : `${PROJECT_BASE_URL}/my-contact-info-form.html`;
    const message = isRealtor
      ? 'My listings and contact info, shared with one tap — no app needed. Take a look:'
      : 'I have a digital contact card that saves to your phone with a tap. Want your own? Request a Black Hat Card here:';

    btn.addEventListener('click', () => overlay.classList.add('open'));
    document.getElementById('referModalClose').addEventListener('click', () => overlay.classList.remove('open'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('open'); });

    document.getElementById('referTextBtn').addEventListener('click', () => {
      // iOS and Android expect different separators before the body param
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const separator = isIOS ? '&' : '?';
      window.location.href = `sms:${separator}body=${encodeURIComponent(`${message}\n${referUrl}`)}`;
      overlay.classList.remove('open');
    });

    document.getElementById('referEmailBtn').addEventListener('click', () => {
      const subject = encodeURIComponent('Request a Black Hat Card');
      const body = encodeURIComponent(`${message}\n\n${referUrl}`);
      window.location.href = `mailto:?subject=${subject}&body=${body}`;
      overlay.classList.remove('open');
    });

    document.getElementById('referCopyBtn').addEventListener('click', async () => {
      const text = `${message}\n${referUrl}`;
      try {
        await navigator.clipboard.writeText(text);
        document.getElementById('statusEl').textContent = 'Referral link copied — paste it wherever you\'d like to send it.';
      } catch (err) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try { document.execCommand('copy'); document.getElementById('statusEl').textContent = 'Referral link copied.'; }
        catch (e2) { document.getElementById('statusEl').textContent = `Share this link: ${referUrl}`; }
        document.body.removeChild(ta);
      }
      overlay.classList.remove('open');
    });
  }

  function renderNotes(d) {
    if (!d.notes) return;
    document.getElementById('notesEl').textContent = d.notes;
    document.getElementById('notesSection').style.display = 'block';
  }

  function renderFields(d) {
    const rows = [];
    // Mobile, Cell, and Work numbers open a Call-or-Text choice instead of
    // dialing directly — for these specifically, either action is a
    // reasonable default, so let the visitor pick in the moment rather
    // than guessing. Other labels (Home, Other) still dial directly.
    (d.phones || []).forEach(p => {
      const cleanNumber = String(p.number).replace(/[^+\d]/g, '');
      // Optional extension ("ext" in data.json): shown after the number and
      // dialed after a short pause (a comma in a tel: link). Digits only, so
      // it is safe to place in the page.
      const ext = String(p.ext || '').replace(/\D/g, '').slice(0, 8);
      // A number with an extension is a desk/office line, so there is no
      // Call-or-Text choice: it just dials (a text can't reach an extension).
      const showChoice = !ext && /^(mobile|cell|work)$/i.test((p.type || '').trim());
      // A fax number is shown as plain information (dialing a fax line is no use to a visitor).
      const isFax = /fax/i.test(p.type || '');
      rows.push({
        plain: isFax,
        icon: 'phone', label: p.type || 'Phone', value: ext ? `${p.number} ext. ${ext}` : p.number,
        href: showChoice ? '#' : `tel:${cleanNumber}${ext ? ',' + ext : ''}`,
        phoneChoice: showChoice ? cleanNumber : '',
        phoneExt: showChoice ? ext : ''
      });
    });
    (d.emails || []).forEach(e => rows.push({ icon: 'email', label: e.type || 'Email', value: e.address, href: `mailto:${e.address}` }));
    if (d.address) rows.push({ icon: 'location', label: 'Physical Address', value: d.address, href: `https://maps.google.com/?q=${encodeURIComponent(d.address)}` });
    // P.O. Box / mailing address: shown as plain information (a P.O. Box has no
    // street location, so there is no maps link). Optional — hidden when blank.
    if (d.mailingAddress && String(d.mailingAddress).trim()) rows.push({ icon: 'mailbox', label: 'Mailing Address', value: String(d.mailingAddress).trim(), plain: true });
    if (d.website) rows.push({ icon: 'website', label: 'Website', value: 'View Site', href: d.website }); // legacy single-website support
    // siteIndex marks which row came from which "websites" entry, so a link
    // (see renderLinkQrs) — its plain row is removed only after its QR block has actually been drawn.
    (d.websites || []).forEach((w, i) => rows.push({ icon: 'website', label: w.label || 'Website', value: w.label ? '' : 'View Site', href: w.url, siteIndex: i }));
    document.getElementById('fieldsEl').innerHTML = rows.map(r => r.plain ? `
      <div class="field" style="cursor:default;">
        <span class="icon">${ICONS[r.icon]}</span>
        <span class="meta"><div class="label">${r.label}</div><div class="value">${r.value}</div></span>
      </div>
    ` : `
      <a class="field" href="${r.href}" target="_blank" rel="noopener" ${r.phoneChoice ? `data-phone-choice="${r.phoneChoice}"` : ''} ${r.phoneExt ? `data-phone-ext="${r.phoneExt}"` : ''} ${r.siteIndex !== undefined ? `data-site-index="${r.siteIndex}"` : ''}>
        <span class="icon">${ICONS[r.icon]}</span>
        <span class="meta"><div class="${r.value ? 'label' : 'value'}">${r.label}</div>${r.value ? `<div class="value">${r.value}</div>` : ''}</span>
      </a>
    `).join('');
  }

  // ---- QR codes for website links, shown right on the page ----
  //
  // A website entry with "qr": true in data.json gets its own block, styled
  // like the "Scan" section: the code itself (tap it to open the link — also
  // clickable in a saved PDF), a short caption, the address, and a Print
  // link. "qrCaption" (optional) replaces the default caption, e.g.
  // "Scan the QR code or tap it to register!".
  //
  // The blocks are built here in JavaScript and placed just before the Scan
  // section, rather than being added to each card's index.html, because a
  // change to index.html never reaches cards that already exist — a change
  // to this shared file does.
  const MAX_LINK_QRS = 3; // keeps one card from turning into a wall of codes
  const DEFAULT_QR_CAPTION = "Scan with your phone's camera, or tap the code to open the link.";

  function renderLinkQrs(d) {
    // Guarded on its own: a problem drawing these codes (for example the QR
    // library failing to load) must never stop the rest of the card from showing.
    try {
      const links = (d.websites || [])
        .map((w, index) => ({ w, index }))
        .filter(({ w }) => w && w.qr === true && String(w.url || '').trim())
        .slice(0, MAX_LINK_QRS);
      if (!links.length) return;

      const scanSection = document.getElementById('qrSection');
      const parent = scanSection ? scanSection.parentNode : document.querySelector('.page');

      links.forEach(({ w, index }) => {
       try { // one link failing must not stop the next one from drawing
        const raw = String(w.url).trim();
        // "acme.com" typed without https:// would be unscannable (a phone reads
        // it as plain text, not a link) and would break the tap link, so add it.
        const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        const label = w.label || 'Website';
        const caption = String(w.qrCaption || '').trim() || DEFAULT_QR_CAPTION;

        const section = document.createElement('section');
        section.className = 'link-qr-section';

        const heading = document.createElement('div');
        heading.className = 'section-label';
        const headingText = document.createElement('span');
        headingText.textContent = label;
        heading.appendChild(headingText);

        const block = document.createElement('div');
        block.className = 'qr-block';

        const codeLink = document.createElement('a');
        codeLink.className = 'link-qr-code';
        codeLink.href = url;
        codeLink.target = '_blank';
        codeLink.rel = 'noopener';
        codeLink.setAttribute('aria-label', `Open ${label}`);

        const text = document.createElement('div');
        text.className = 'text';
        const capEl = document.createElement('div');
        capEl.className = 'caption';
        capEl.textContent = caption;
        const urlEl = document.createElement('div');
        urlEl.className = 'link-qr-url';
        urlEl.textContent = url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
        const printLink = document.createElement('a');
        printLink.href = '#';
        printLink.className = 'update-request-link link-qr-print';
        printLink.textContent = 'Print this QR code';
        printLink.addEventListener('click', (e) => {
          e.preventDefault();
          printLinkQr(url, d.org || [d.prefix, d.firstName, d.lastName].filter(Boolean).join(' '), label, caption, w.qrShowUrl !== true);
        });
        // The web address text under the code is hidden unless "qrShowUrl": true.
        if (w.qrShowUrl === true) text.append(capEl, urlEl, printLink); else text.append(capEl, printLink);

        // Draw the code BEFORE putting the block on the page: if drawing fails,
        // nothing is added, so there is never an empty block with no code in it.
        new QRCode(codeLink, {
          text: url, width: 220, height: 220,
          colorDark: '#14171c', colorLight: '#ede6d6',
          correctLevel: QRCode.CorrectLevel.M
        });

        block.append(codeLink, text);
        section.append(heading, block);
        parent.insertBefore(section, scanSection || null);

        // The link now lives in its QR block (label as heading, code opens
        // it), so its plain Contact-box row is removed to avoid showing it
        // twice. Done only now, after the block is on the page, so a link can
        // never disappear without its code appearing. (Save to Contacts reads
        // the data, not these rows, so the saved contact still has the URL.)
        const row = document.querySelector(`#fieldsEl [data-site-index="${index}"]`);
        if (row) row.remove();
        // A Contact box left completely empty would show as a hollow outline.
        const fieldsEl = document.getElementById('fieldsEl');
        const bookBtn = document.getElementById('bookBtn');
        if (fieldsEl && !fieldsEl.children.length && (!bookBtn || bookBtn.style.display === 'none')) {
          const contactSection = fieldsEl.closest('section');
          if (contactSection) contactSection.style.display = 'none';
        }
       } catch (err) {
        console.error('Could not draw a website QR code:', err);
       }
      });
    } catch (err) {
      console.error('Could not draw website QR codes:', err);
    }
  }

  // Prints one clean white page: who it's from, which link, a large QR code
  // (pure black on white, the most reliably scannable on paper), the caption,
  // and the web address in text. Works by adding a body class that the print
  // stylesheet uses to hide everything except #qrPrintSheet — the same
  // approach as "Print QR Code Only" for the card's own QR.
  function cleanupLinkPrint() {
    document.documentElement.classList.remove('print-link-qr');
    document.body.classList.remove('print-link-qr');
    const old = document.getElementById('qrPrintSheet');
    if (old) old.remove();
  }

  function printLinkQr(url, title, linkLabel, caption, hideUrl) {
    cleanupLinkPrint(); // clear anything left over from an earlier print that never reported finishing
    const sheet = document.createElement('div');
    sheet.id = 'qrPrintSheet';
    const add = (cls, text) => {
      const el = document.createElement('div');
      el.className = cls;
      el.textContent = text;
      sheet.appendChild(el);
      return el;
    };
    if (title) add('qr-print-title', title);
    if (linkLabel) add('qr-print-label', linkLabel);
    const codeBox = document.createElement('div');
    codeBox.className = 'qr-print-code';
    sheet.appendChild(codeBox);
    new QRCode(codeBox, {
      text: url, width: 400, height: 400,
      colorDark: '#000000', colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });
    add('qr-print-hint', caption || "Scan with your phone's camera");
    if (!hideUrl) add('qr-print-url', url.replace(/^https?:\/\//i, '').replace(/\/$/, ''));

    document.body.appendChild(sheet);
    document.documentElement.classList.add('print-link-qr');
    document.body.classList.add('print-link-qr');
    // afterprint cleans up on desktop browsers; a phone browser that never
    // fires it is covered by the clean-up at the top of this function and
    // by the page-level 'pageshow' listener below.
    window.addEventListener('afterprint', cleanupLinkPrint, { once: true });
    setTimeout(() => window.print(), 150); // a beat for the code image to finish drawing
  }
  window.addEventListener('pageshow', cleanupLinkPrint);

  function renderCalendly(d) {
    if (!d.calendlyUrl) return;
    const btn = document.getElementById('bookBtn');
    btn.href = d.calendlyUrl;
    document.getElementById('bookBtnLabel').textContent = d.bookingLabel || 'Book a Time';
    btn.style.display = 'flex';
  }

  // Lets a visitor send THEIR info back to the card owner. There's no
  // web technology that can read "the visitor's own contact card" from
  // their phone (that's locked down for privacy reasons), so this opens
  // a pre-addressed, pre-written email or text the visitor fills in
  // themselves — same low-friction pattern used elsewhere in this project.
  //
  // Adds a timestamp automatically (email only — texts already carry
  // their own timestamp in the Messages app), and a location link IF the
  // visitor's browser grants permission — a genuine permission prompt on
  // their end, never automatic, and the message still sends fine either way.
  function getLocationLinkBestEffort() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) { resolve(''); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(`https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`),
        () => resolve(''), // denied, timed out, or unavailable — just omit it, not an error
        { timeout: 4000, maximumAge: 60000 }
      );
    });
  }

  async function sendShareBackEmail(ownerEmail, ownerFirstName, visitorInput = {}) {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
    const locationLink = await getLocationLinkBestEffort();

    const subject = encodeURIComponent(`[New Contact] Nice to meet you, ${ownerFirstName}!`);
    const bodyLines = [
      `Hi ${ownerFirstName},`, '',
      `Great meeting you! Here's my info:`, '',
      `Name: ${visitorInput.name || ''}`,
      'Title: ', 'Company: ',
      `Phone: ${visitorInput.phone || ''}`,
      `Email: ${visitorInput.email || ''}`,
      `Where we met: ${visitorInput.whereMet || ''}`
    ];
    if (visitorInput.visitorType) bodyLines.push(`I'm: ${visitorInput.visitorType}`);
    bodyLines.push('', '---', `Met: ${timestamp}`);
    if (locationLink) bodyLines.push(`Location: ${locationLink}`);
    const body = encodeURIComponent(bodyLines.join('\n'));

    window.location.href = `mailto:${ownerEmail}?subject=${subject}&body=${body}`;
  }

  async function sendShareBackText(ownerPhone, ownerFirstName, visitorInput = {}) {
    const locationLink = await getLocationLinkBestEffort();

    const bodyLines = [
      `Hi ${ownerFirstName}! Great meeting you — here's my info:`, '',
      `Name: ${visitorInput.name || ''}`,
      'Title: ', 'Company: ',
      `Phone: ${visitorInput.phone || ''}`,
      `Email: ${visitorInput.email || ''}`,
      `Where we met: ${visitorInput.whereMet || ''}`
    ];
    if (visitorInput.visitorType) bodyLines.push(`I'm: ${visitorInput.visitorType}`);
    if (locationLink) { bodyLines.push(''); bodyLines.push(`Location: ${locationLink}`); }
    const body = bodyLines.join('\n');

    const cleanPhone = ownerPhone.replace(/[^+\d]/g, '');
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const separator = isIOS ? '&' : '?';
    window.location.href = `sms:${cleanPhone}${separator}body=${encodeURIComponent(body)}`;
  }

  function renderShareBack(d) {
    const ownerEmail = (d.emails && d.emails[0] && d.emails[0].address) || '';
    // First real phone number — never a fax line, which can't receive a text or call.
    const ownerPhone = ((d.phones || []).find(p => p && p.number && !/fax/i.test(p.type || '')) || {}).number || '';
    if (!ownerEmail && !ownerPhone) return; // nothing to send this to at all

    const btn = document.getElementById('shareBackBtn');
    const ownerFirstName = d.firstName || 'there';
    document.getElementById('shareBackLabel').textContent = `Share Your Info With ${ownerFirstName}`;
    btn.style.display = 'flex';

    const overlay = document.getElementById('shareBackModalOverlay');
    const textBtn = document.getElementById('shareBackTextBtn');
    const emailBtn = document.getElementById('shareBackEmailBtn');
    if (ownerPhone) textBtn.style.display = 'flex';
    if (ownerEmail) emailBtn.style.display = 'flex';

    // The buyer/neighbor/curious pills only make sense in a real estate
    // context — everyone else just gets Name/Phone/Email/Where We Met.
    const pillsContainer = document.getElementById('shareBackPills');
    let selectedVisitorType = '';
    if (d.isRealtor) {
      pillsContainer.style.display = 'flex';
      pillsContainer.querySelectorAll('.share-back-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          pillsContainer.querySelectorAll('.share-back-pill').forEach(p => p.classList.remove('selected'));
          pill.classList.add('selected');
          selectedVisitorType = pill.dataset.value;
        });
      });
    }

    btn.addEventListener('click', () => overlay.classList.add('open'));
    document.getElementById('shareBackModalClose').addEventListener('click', () => overlay.classList.remove('open'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('open'); });

    function collectVisitorInput() {
      return {
        name: document.getElementById('shareBackName').value.trim(),
        phone: document.getElementById('shareBackPhone').value.trim(),
        email: document.getElementById('shareBackEmail').value.trim(),
        whereMet: document.getElementById('shareBackWhereMet').value.trim(),
        visitorType: selectedVisitorType
      };
    }

    textBtn.addEventListener('click', () => {
      sendShareBackText(ownerPhone, ownerFirstName, collectVisitorInput());
      overlay.classList.remove('open');
    });
    emailBtn.addEventListener('click', () => {
      sendShareBackEmail(ownerEmail, ownerFirstName, collectVisitorInput());
      overlay.classList.remove('open');
    });

    // "Collect Contact Info" — lets the card OWNER show a QR that jumps
    // straight to a minimal "share your info" screen, skipping the full
    // card. See quick-share-mode below for what that screen looks like.
    const collectBtn = document.getElementById('collectContactBtn');
    if (collectBtn) {
      collectBtn.style.display = 'flex';
      collectBtn.addEventListener('click', () => {
        const selfUrl = `${PROJECT_BASE_URL}${basePath()}`;
        openQrModal(`${selfUrl}?action=share`, 'Have them scan this to share their info with you');
      });
    }
  }

  // "Scan a Visitor's Card" — the card OWNER's own tool for the opposite
  // direction: out in the field, scan a physical card someone hands them,
  // review/correct it (OCR can't reliably find a name, only phone/email),
  // then send it to THEIR OWN email or phone as a quick personal record.
  // Deliberately requires a review step before sending — unlike Share
  // Your Info, which goes straight to a draft — since an unreviewed OCR
  // mistake here would be silently wrong with no one to catch it.
  function wireScanVisitorCard(d) {
    const btn = document.getElementById('scanVisitorCardBtn');
    const overlay = document.getElementById('scanVisitorModalOverlay');
    if (!btn || !overlay) return;

    // First real phone number — never a fax line, which can't receive a text or call.
    const ownerPhone = ((d.phones || []).find(p => p && p.number && !/fax/i.test(p.type || '')) || {}).number || '';
    const ownerEmail = (d.emails && d.emails[0] && d.emails[0].address) || '';
    if (!ownerPhone && !ownerEmail) return; // nothing to send TO — stay hidden

    btn.style.display = 'flex';
    const textBtn = document.getElementById('visitorSendTextBtn');
    const emailBtn = document.getElementById('visitorSendEmailBtn');
    if (ownerPhone) textBtn.style.display = 'flex';
    if (ownerEmail) emailBtn.style.display = 'flex';

    function resetVisitorScan() {
      document.getElementById('visitorCardScanInput').value = '';
      document.getElementById('visitorScanStatus').textContent = '';
      document.getElementById('visitorScanReview').style.display = 'none';
      document.getElementById('visitorName').value = '';
      document.getElementById('visitorPhone').value = '';
      document.getElementById('visitorEmail').value = '';
      document.getElementById('visitorRawText').value = '';
    }

    btn.addEventListener('click', () => overlay.classList.add('open'));
    document.getElementById('scanVisitorModalClose').addEventListener('click', () => {
      overlay.classList.remove('open');
      resetVisitorScan();
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) { overlay.classList.remove('open'); resetVisitorScan(); }
    });

    document.getElementById('visitorCardScanInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const statusEl = document.getElementById('visitorScanStatus');
      statusEl.textContent = 'Reading the card... this can take a few seconds.';
      try {
        const { data: { text } } = await Tesseract.recognize(file, 'eng');
        const trimmed = text.trim();
        document.getElementById('visitorRawText').value = trimmed;
        document.getElementById('visitorScanReview').style.display = 'block';

        const phoneMatch = trimmed.match(/(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
        const emailMatch = trimmed.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        if (phoneMatch) document.getElementById('visitorPhone').value = phoneMatch[0];
        if (emailMatch) document.getElementById('visitorEmail').value = emailMatch[0];

        statusEl.textContent = (phoneMatch || emailMatch)
          ? 'Done — review below, especially the name, then send.'
          : 'Done — no phone/email pattern found. Fill in below manually.';
      } catch (err) {
        statusEl.textContent = 'Could not read that image — try a clearer, well-lit photo.';
      }
    });

    function buildVisitorMessage() {
      const name = document.getElementById('visitorName').value || 'Unknown';
      const phone = document.getElementById('visitorPhone').value;
      const email = document.getElementById('visitorEmail').value;
      const rawText = document.getElementById('visitorRawText').value;
      const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
      const lines = [`New contact: ${name}`, ''];
      if (phone) lines.push(`Phone: ${phone}`);
      if (email) lines.push(`Email: ${email}`);
      lines.push('', `Met: ${timestamp}`);
      if (rawText) lines.push('', '---', 'Scanned text:', rawText);
      return lines.join('\n');
    }

    emailBtn.addEventListener('click', () => {
      const name = document.getElementById('visitorName').value || 'New Contact';
      const subject = encodeURIComponent(`New Contact: ${name}`);
      const body = encodeURIComponent(buildVisitorMessage());
      window.location.href = `mailto:${ownerEmail}?subject=${subject}&body=${body}`;
      overlay.classList.remove('open');
      resetVisitorScan();
    });

    textBtn.addEventListener('click', () => {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const separator = isIOS ? '&' : '?';
      const cleanPhone = ownerPhone.replace(/[^+\d]/g, '');
      window.location.href = `sms:${cleanPhone}${separator}body=${encodeURIComponent(buildVisitorMessage())}`;
      overlay.classList.remove('open');
      resetVisitorScan();
    });
  }

  // Sends the visitor to my-contact-info-form.html with their current info
  // already filled in, via a URL parameter — so they can see everything
  // laid out and edit it visually before sending, rather than typing a
  // blank note. Only includes fields that form actually supports.
  //
  // Also checks for a security token in the URL (?t=...), meant to be
  // baked into the physical NFC tag itself, not guessable from just the
  // person's name. If it matches what's stored in data.json, the outgoing
  // request is flagged as verified — if it's missing or wrong, flagged as
  // unverified — so you don't have to manually compare anything yourself.
  // Cards without a token at all (not yet migrated) get no flag either way.
  function renderEditMyInfoLink(d) {
    const link = document.getElementById('editMyInfoLink');
    if (!link) return;

    let tokenStatus = 'none'; // this card has no token system in use yet
    if (d.accessToken) {
      const urlToken = new URLSearchParams(window.location.search).get('t');
      tokenStatus = (urlToken && urlToken === d.accessToken) ? 'verified' : 'unverified';
    }

    const trimmed = {
      prefix: d.prefix, firstName: d.firstName, lastName: d.lastName,
      title: d.title, org: d.org, tagline: d.tagline, about: d.about,
      experience: d.experience, skills: d.skills, social: d.social,
      payments: d.payments, notes: d.notes, phones: d.phones, emails: d.emails,
      websites: d.websites, address: d.address, mailingAddress: d.mailingAddress, calendlyUrl: d.calendlyUrl,
      _tokenStatus: tokenStatus
    };
    const encoded = encodeURIComponent(JSON.stringify(trimmed));
    link.href = `/my-contact-info-form.html?data=${encoded}`;
  }


  // "Share this card" button — opens the phone's own share sheet (Quick Share,
  // AirDrop/NameDrop, Messages...) with the link. Falls back to copying the link.
  // Added by script so every existing card gets it; set "showShare": false in
  // data.json to hide it. Fully self-guarded: can never break the page.
  function addShareButton(d, title) {
    try {
      if (d.showShare === false) return;
      const box = document.querySelector('#qrSection .qr-block .text');
      if (!box || box.querySelector('.share-card-btn')) return;
      const url = `${PROJECT_BASE_URL}${basePath()}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'share-card-btn';
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg><span>Share this card</span>';
      const status = document.createElement('div');
      status.className = 'share-card-status';
      status.setAttribute('aria-live', 'polite');
      btn.addEventListener('click', async () => {
        status.textContent = '';
        if (navigator.share) {
          try { await navigator.share({ title: title, text: title, url: url }); return; }
          catch (e) { if (e && e.name === 'AbortError') return; }
        }
        let ok = false;
        try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {}
        if (!ok) {
          try {
            const t = document.createElement('textarea');
            t.value = url; t.style.position = 'fixed'; t.style.opacity = '0';
            document.body.appendChild(t); t.select();
            ok = document.execCommand('copy'); document.body.removeChild(t);
          } catch (e) {}
        }
        status.textContent = ok ? 'Link copied — paste it into a message.' : url;
      });
      box.append(btn, status);
    } catch (e) {}
  }

  // ---- "What your card can do" ----------------------------------------------
  // ONE list for every card. To announce a new feature, add a line here and push
  // app.js — every card shows it. "added" (YYYY-MM-DD) puts a "New" tag on the
  // line for 60 days. data.json: "showFeatures": false hides the button;
  // "featuresVideo": false hides just the video. Fully self-guarded.
  const FEATURES_VIDEO = '/assets/card-tour.mp4';
  // Realtor cards (isRealtor:true) play the realtor tour instead; listings and per-home QR codes are shown there.
  const REALTOR_VIDEO = '/assets/realtor-card-tour.mp4';
  const FEATURES = [
    // realtorOnly lines show only on cards with isRealtor:true, listed first.
    { title: 'Your listings on your card', text: 'Link your active listings. Each one has its own page with photos, price and details.', realtorOnly: true },
    { title: 'A QR code for every listing', text: 'Each listing page has its own QR code and link, for signs, flyers and open houses.', realtorOnly: true },
    { title: 'Showing or tour button (optional)', text: 'Add a scheduling or virtual-tour button to any listing.', realtorOnly: true },
    { title: 'Share with a tap', text: 'Tap your card to any phone and your page opens — no app needed. Your QR code works the same way for anyone nearby.' },
    { title: 'Save to Contacts', text: 'One tap adds you to someone\'s phone with every number, email and address already filled in.' },
    { title: 'Call or Text choice', text: 'Tapping a mobile number lets the visitor choose to call or text.' },
    { title: 'Share Your Info', text: 'Visitors can send you their name and number in seconds — nothing to type back and forth.', },
    { title: 'Collect Info and Scan a Card', text: 'Collect Info shows a code others scan to send you their details. Scan a Card saves someone else\'s Black Hat Card.' },
    { title: 'Share this card', text: 'Sends your card link by text, email or the phone\'s own share menu.' },
    { title: 'Refer a Friend', text: 'Text, email or copy a link so a friend can request their own Black Hat Card.' },
    { title: 'P.O. Box and fax', text: 'A mailing address or fax number can be shown on your card and saved to contacts.' },
    { title: 'Save as PDF', text: 'Keep or print a copy of your card.' },
    { title: 'Change your info anytime', text: 'Use "Contact / Support / Updates" at the bottom of your card — your page and tag stay the same.' }
  ];

  function addFeaturesButton(d) {
    try {
      if (d.showFeatures === false || d.isPet) return;
      const anchor = document.getElementById('statusEl');
      if (!anchor || document.getElementById('featuresBtn')) return;
      const isNew = f => {
        if (!f.added) return false;
        const days = (Date.now() - new Date(f.added + 'T00:00:00').getTime()) / 86400000;
        return days >= 0 && days <= 60;
      };
      const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'featuresBtn'; btn.className = 'features-btn';
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg><span>What your card can do</span>' + (FEATURES.some(isNew) ? '<em class="features-new">New</em>' : '');
      const videoSrc = d.isRealtor ? REALTOR_VIDEO : FEATURES_VIDEO;
      const showVideo = d.featuresVideo !== false && videoSrc;
      const overlay = document.createElement('div');
      overlay.className = 'qr-modal-overlay features-overlay';
      overlay.innerHTML = '<div class="features-modal" role="dialog" aria-modal="true" aria-label="What your card can do">' +
        '<div class="features-title">What your card can do</div>' +
        (showVideo ? '<video class="features-video" controls playsinline preload="none"></video>' : '') +
        '<ul class="features-list">' + FEATURES.filter(f => !f.realtorOnly || d.isRealtor).map(f => '<li><strong>' + esc(f.title) + (isNew(f) ? ' <em class="features-new">New</em>' : '') + '</strong><span>' + esc(f.text) + '</span></li>').join('') + '</ul>' +
        '<button type="button" class="qr-modal-close features-close">Close</button></div>';
      document.body.appendChild(overlay);
      const video = overlay.querySelector('.features-video');
      if (video) {
        video.addEventListener('error', () => { video.style.display = 'none'; }, true);
        video.setAttribute('src', videoSrc);
      }
      const close = () => { overlay.classList.remove('open'); if (video) { try { video.pause(); } catch (e) {} } };
      btn.addEventListener('click', () => overlay.classList.add('open'));
      overlay.querySelector('.features-close').addEventListener('click', close);
      overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
      anchor.parentNode.insertBefore(btn, anchor);
    } catch (e) {}
  }

  // "Edit my info" button: shown only on a device where the client has opened
  // their private edit link, while that link is still valid. The key itself is
  // never on the public page — it lives only in this browser's local storage.
  async function addEditButton(d) {
    try {
      if (d.selfEdit !== true || !d.editKeyHash) return;
      if (d.editKeyExpires && Date.now() > Number(d.editKeyExpires)) return;
      const slug = window.location.pathname.split('/').filter(Boolean).join('/').toLowerCase().replace(/\/index\.html$/, '');
      if (!/^[a-z0-9][a-z0-9_-]{0,60}(\/[a-z0-9][a-z0-9_-]{0,60}){0,2}$/.test(slug)) return;
      let key = '';
      try { key = (JSON.parse(localStorage.getItem('bhc_edit_' + slug) || '{}').k) || ''; } catch (e) {}
      if (!key || !(window.crypto && crypto.subtle)) return;
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
      const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      if (hex !== d.editKeyHash) return;
      const anchor = document.getElementById('statusEl');
      if (!anchor || document.getElementById('editInfoBtn')) return;
      const a = document.createElement('a');
      a.id = 'editInfoBtn'; a.className = 'features-btn';
      a.href = '/edit.html?c=' + encodeURIComponent(slug) + '&k=' + encodeURIComponent(key);
      a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg><span>Edit my info</span>';
      anchor.parentNode.insertBefore(a, anchor);
    } catch (e) {}
  }

  function renderQR(d) {
    if (d.showQR === false) return;
    // Uses the canonical domain, not window.location — a visitor could be
    // viewing this card via an old .vercel.app tag, and the QR it shares
    // should always point at the correct domain regardless.
    const selfUrl = `${PROJECT_BASE_URL}${basePath()}`;
    document.getElementById('qrSection').style.display = 'block';
    // Heading is set here (not in the template) so every existing card gets it.
    try { const h = document.querySelector('#qrSection .section-label span'); if (h) h.textContent = 'Scan to open profile'; } catch (e) {}
    /* global QRCode */
    new QRCode(document.getElementById('qrcode'), {
      text: selfUrl, width: 180, height: 180,
      colorDark: '#14171c', colorLight: '#ede6d6',
      correctLevel: QRCode.CorrectLevel.M
    });
    addShareButton(d, ([d.prefix, d.firstName, d.lastName].filter(Boolean).join(' ') || document.title));
  }

  function buildVCard(d) {
    const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${d.lastName};${d.firstName};;${d.prefix || ''};`, `FN:${[d.prefix, d.firstName, d.lastName].filter(Boolean).join(' ')}`];
    if (d.org) lines.push(`ORG:${d.org}`);
    if (d.title) lines.push(`TITLE:${d.title}`);
    (d.phones || []).forEach(p => { const ext = String(p.ext || '').replace(/\D/g, ''); // "Work Landline" is our own label; phones only understand standard types, so it is saved as a plain Work number.
      const vType = /landline/i.test(p.type || '') ? 'WORK' : (p.type || 'CELL').toUpperCase();
      lines.push(`TEL;TYPE=${vType}:${p.number}${ext ? ',' + ext : ''}`); });
    (d.emails || []).forEach(e => lines.push(`EMAIL:${e.address}`));
    if (d.address) lines.push(`ADR;TYPE=HOME:;;${d.address.replace(/,/g, '\\,')};;;;`);
    if (d.mailingAddress && String(d.mailingAddress).trim()) lines.push(`ADR;TYPE=POSTAL:;;${String(d.mailingAddress).trim().replace(/,/g, '\\,')};;;;`);
    if (d.website) lines.push(`URL:${d.website}`); // legacy single-website support
    (d.websites || []).forEach(w => lines.push(`URL:${w.url}`));
    if (d.notes) lines.push(`NOTE:${d.notes.replace(/\n/g, '\\n')}`);
    lines.push('END:VCARD');
    return lines.join('\r\n');
  }

  // Pet cards ("isPet": true in data.json): no Save to Contacts (a pet is not a
  // contact), no business tool buttons or features list, and a small "want one for yourself?" line at the very bottom.
  // Fully self-guarded: can never break the page.
  function applyPetCard(d) {
    try {
      if (!d.isPet) return;
      const save = document.getElementById('saveBtn');
      if (save) save.style.display = 'none';
      // A pet card has no use for the business tools or the features list.
      const tools = document.getElementById('referBtn');
      const col = tools && tools.closest('.btn-column');
      if (col) col.style.display = 'none';
      const back = document.getElementById('shareBackBtn');
      if (back) back.style.display = 'none';
      // Rules in CSS so nothing that runs later can bring these buttons back.
      const st = document.createElement('style');
      st.textContent = '#saveBtn,#shareBackBtn,#collectContactBtn,#scanVisitorCardBtn,#referBtn,#ownerToolsLabel,#featuresBtn{display:none!important}';
      document.head.appendChild(st);
      if (document.getElementById('petPromo')) return;
      const line = document.querySelector('.brand-line');
      if (!line) return;
      const p = document.createElement('div');
      p.id = 'petPromo';
      p.style.cssText = 'text-align:center;margin-top:14px;font-size:10px;line-height:1.4;color:#6b7280;padding:0 28px;';
      p.innerHTML = 'Want a page like this for yourself? <a href="/go/demo" style="color:inherit;text-decoration:underline;">See what a Black Card can do</a>';
      line.insertAdjacentElement('afterend', p);
    } catch (e) {}
  }

  function wireSaveButton(d) {
    document.getElementById('saveBtn').addEventListener('click', () => {
      const blob = new Blob([buildVCard(d)], { type: 'text/vcard' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${d.firstName}_${d.lastName}.vcf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      document.getElementById('statusEl').textContent = 'Contact file downloaded — open it to save.';
    });
  }

  // Small, self-contained color helpers — used only to derive a readable
  // text color and matching panel shades from a business's chosen
  // background. Same math lives in brand-generator.html's preview and in
  // property.js, so what gets previewed always matches what goes live.
  function hexToRgb(hex) {
    const c = hex.replace('#', '');
    return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16));
  }
  function rgbToHex(rgb) {
    return '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  function relativeLuminance(hex) {
    const rgb = hexToRgb(hex).map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function adjustBrightness(hex, amount) {
    return rgbToHex(hexToRgb(hex).map(v => v + amount));
  }
  function computeThemeFromBackground(bgHex) {
    const isLight = relativeLuminance(bgHex) > 0.4;
    const text = isLight ? '#1a1a1a' : '#ede6d6';
    // The fixed gray for secondary text can be unreadable on a mid-tone or
    // colored background (e.g. a cool gray on red). Keep it when it already
    // reads (4.5:1), otherwise use the main text color softened toward the
    // background just far enough to stay readable — same hue family as the page.
    let muted = isLight ? '#5a5a55' : '#8b93a1';
    if (contrastRatio(muted, bgHex) < 4.5) {
      const tr = hexToRgb(text), br = hexToRgb(bgHex);
      muted = text;
      for (let t = 0.4; t >= 0; t -= 0.05) {
        const cand = rgbToHex(tr.map((v, i) => v * (1 - t) + br[i] * t));
        if (contrastRatio(cand, bgHex) >= 4.5) { muted = cand; break; }
      }
    }
    return {
      text,
      muted,
      surface: adjustBrightness(bgHex, isLight ? -18 : 14),
      surface2: adjustBrightness(bgHex, isLight ? -30 : 24),
      line: adjustBrightness(bgHex, isLight ? -45 : 32),
    };
  }

  // Contrast ratio per the standard WCAG formula — used only to check
  // whether the accent color (used as text/border/icon color, not as a
  // button fill) actually reads against whatever background it's sitting
  // on. Independent of computeThemeFromBackground, which only handles
  // the background's own derived text/panel colors.
  function contrastRatio(hex1, hex2) {
    const l1 = relativeLuminance(hex1), l2 = relativeLuminance(hex2);
    const lighter = Math.max(l1, l2), darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h, s; const l = (mx + mn) / 2;
    if (mx === mn) { h = s = 0; }
    else {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    if (s === 0) { const v = l * 255; return [v, v, v]; }
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [hue2rgb(p, q, h + 1 / 3) * 255, hue2rgb(p, q, h) * 255, hue2rgb(p, q, h - 1 / 3) * 255];
  }
  // If the given color doesn't have enough contrast against the
  // background to read as text/border/icon color, nudge its lightness
  // (same hue, same saturation — still recognizably the chosen brand
  // color) until it does. Leaves already-good colors untouched, so this
  // never changes anything for the vast majority of brands that already
  // picked a reasonably contrasting accent.
  function ensureContrast(fgHex, bgHex, minRatio = 3.5) {
    if (contrastRatio(fgHex, bgHex) >= minRatio) return fgHex;
    const [h, s, l0] = rgbToHsl(...hexToRgb(fgHex));
    const bgIsLight = relativeLuminance(bgHex) > 0.4;
    const step = bgIsLight ? -0.02 : 0.02;
    let l = l0, result = fgHex;
    for (let i = 0; i < 50; i++) {
      l = Math.max(0, Math.min(1, l + step));
      result = rgbToHex(hslToRgb(h, s, l));
      if (contrastRatio(result, bgHex) >= minRatio) return result;
      if (l <= 0 || l >= 1) break;
    }
    return result; // best effort even if the target ratio was never quite reached
  }

  // A small, deliberately limited set of pre-vetted font pairings — not
  // an open "pick any Google Font" choice. Each pairing was chosen and
  // tested as a matched pair (display + body), since a font that looks
  // great in isolation can still read poorly next to the wrong partner.
  // Google Fonts are loaded on demand, only when a non-default pairing
  // is actually chosen — never preloaded for pairings nobody's using.
  const FONT_PAIRINGS = {
    editorial:   { fontsUrl: 'https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=Source+Sans+3:wght@400&display=swap', display: "'Fraunces', serif", body: "'Source Sans 3', sans-serif" },
    luxury:      { fontsUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Cormorant+Garamond:wght@500&display=swap', display: "'Playfair Display', serif", body: "'Cormorant Garamond', serif" },
    traditional: { fontsUrl: 'https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@700&family=Lora:wght@600&display=swap', display: "'Libre Baskerville', serif", body: "'Lora', serif" },
    playful:     { fontsUrl: 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@700&family=Nunito:wght@500&display=swap', display: "'Baloo 2', sans-serif", body: "'Nunito', sans-serif" },
  };
  function applyFontPairing(key) {
    const pairing = FONT_PAIRINGS[key];
    if (!pairing) return; // unknown/missing key (including "default") — leave the built-in fonts as-is
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = pairing.fontsUrl;
    document.head.appendChild(link);
    document.documentElement.style.setProperty('--font-display', pairing.display);
    document.documentElement.style.setProperty('--font-body', pairing.body);
  }

  // If this person's data.json references a business ("brand": "acme-corp"),
  // fetch that business's small color file and override this page's colors.
  // Absolute path from site root (not relative to this person's folder) —
  // brands/ lives at the project root, not inside any person folder. Fails
  // silently if the brand file is missing/typo'd, falling back to the
  // default palette rather than breaking the page. Background is optional —
  // a brand with just an accent color behaves exactly as before.
  async function applyBrandTheme(d) {
    if (!d.brand) return;
    try {
      const res = await fetch(`/brands/${d.brand}.json`, { cache: 'no-store' });
      if (!res.ok) return;
      const brand = await res.json();
      const root = document.documentElement.style;
      const effectiveBg = brand.background || '#14171c'; // the default --ink, if no custom background is set
      if (brand.accent) root.setProperty('--copper', ensureContrast(brand.accent, effectiveBg));
      if (brand.accentSoft) root.setProperty('--copper-soft', ensureContrast(brand.accentSoft, effectiveBg));
      if (brand.background) {
        const theme = computeThemeFromBackground(brand.background);
        root.setProperty('--ink', brand.background);
        root.setProperty('--parchment', theme.text);
        root.setProperty('--muted', theme.muted);
        root.setProperty('--surface', theme.surface);
        root.setProperty('--surface-2', theme.surface2);
        root.setProperty('--line', theme.line);
      }
      if (brand.font) applyFontPairing(brand.font);
    } catch (err) {
      console.error('Could not load brand theme:', err);
    }
  }

  // Anonymous open counter. Sends the card's folder name and whether it was
  // opened via the physical tag (?t= token present) or a plain link/QR to
  // /api/tap, which adds 1 to a daily total. Nothing about the visitor is
  // sent or stored. Wrapped in its own try/catch and deferred, so a counter
  // problem can never affect how the card itself loads or renders.
  function trackOpen() {
    try {
      const host = window.location.hostname;
      if (!host || host === 'localhost' || host === '127.0.0.1') return; // testing
      if (localStorage.getItem('bh_owner') === '1') return;             // Boris opted this browser out (stats.html)
      const params = new URLSearchParams(window.location.search);
      if (params.get('action')) return;                                  // Collect-Info / share variants aren't card opens
      const card = basePath().replace(/^\/+|\/+$/g, '').toLowerCase();
      if (!card) return;
      const sessionKey = 'bh_tap_' + card;                               // once per browser session, so reloads don't inflate it
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, '1');
      const body = JSON.stringify({ card, src: params.has('t') ? 'tag' : 'link' });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/tap', new Blob([body], { type: 'text/plain' }));
      } else {
        fetch('/api/tap', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
      }
    } catch (e) { /* counting is best-effort; never surface an error */ }
  }

  try {
    const data = await loadData();

    // Trial cards carry a trialExpires date (YYYY-MM-DD). Checked first,
    // before any rendering — comparing today's date against it, done
    // entirely in the visitor's own browser. If it's passed, the page
    // shows this instead of the card and stops there; nothing below this
    // block ever runs. Compares by date only (not time), so the trial
    // stays valid through the entire final day rather than cutting off
    // at some arbitrary hour.
    if (data.trialExpires) {
      const today = new Date().toISOString().slice(0, 10);
      if (today > data.trialExpires) {
        document.querySelector('.page').innerHTML = `
          <div class="load-error">
            <div class="trial-ended-heading">Your Trial Has Ended</div>
            This 7-day trial of ${data.firstName || 'this'}'s Black Hat Card has ended.<br>
            Want your own?
            <a href="${PROJECT_BASE_URL}/my-contact-info-form.html" class="trial-ended-btn">Get Your Own Card</a>
          </div>`;
        return;
      }
    }

    await applyBrandTheme(data); // before any rendering, to avoid a flash of the default color

    // "Collect Contact Info" QR jumps here with ?action=share — strips
    // the page down to just a photo/name and the Share Your Info button,
    // so someone can send their info without wading through the full card.
    if (new URLSearchParams(window.location.search).get('action') === 'share') {
      document.body.classList.add('quick-share-mode');
      document.getElementById('quickShareIntro').textContent = `${data.firstName || 'They'} would like your contact info.`;
    }

    wireQrModal();
    wirePhoneChoiceModal();
    wireGalleryLightbox();
    wireDownloadPdf();
    wirePrintQrOnly();
    wireReferButton(data);
    renderPhoto(data);
    renderIdentity(data);
    renderAbout(data);
    renderExperience(data);
    renderSkills(data);
    renderGallery(data);
    renderSocial(data);
    renderPayments(data);
    renderListings(data);
    renderNotes(data);
    renderFields(data);
    renderCalendly(data);
    renderQR(data);
    renderLinkQrs(data);
    wireSaveButton(data);
    applyPetCard(data);
    renderShareBack(data);
    wireScanVisitorCard(data);
    renderEditMyInfoLink(data);
    addEditButton(data);
    addFeaturesButton(data);
    setTimeout(trackOpen, 0); // last, and deferred — only counts cards that actually rendered
  } catch (err) {
    document.querySelector('.page').innerHTML = `
      <div class="load-error">
        Couldn't load this contact's data.<br>
        Make sure data.json is in the same folder as this page.
      </div>`;
    console.error(err);
  }
})();
