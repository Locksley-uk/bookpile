/* Bookpile UI: hash router, views and event handling. */
(() => {
  const S = Store;
  const main = document.getElementById('main');
  const headerEl = document.getElementById('header');
  const modalRoot = document.getElementById('modal');
  const toastEl = document.getElementById('toast');

  // ---------- helpers ----------
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => (n === 0 ? 'Free' : `£${Number(n).toFixed(2)}`);
  const words = (t) => (String(t || '').trim().match(/\S+/g) || []).length;
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'book';
  const SHELF_LABEL = { reading: 'Reading now', pile: 'Book pile', finished: 'Finished', wishlist: 'Wishlist' };
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.round(h / 24);
    if (d < 30) return `${d}d ago`;
    return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const paras = (text) =>
    String(text || '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
      .join('');

  const dateStr = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const pounds = (n) => `£${Number(n).toFixed(2)}`;
  // What to call someone: the name they chose, else their first name, but not when the
  // first word is a title or an initial ("Ms Rivera", "L. Blake") or the name is one word.
  const TITLE_RE = /^(mr|mrs|ms|miss|mx|dr|prof|sir|dame|rev|lord|lady)\.?$/i;
  function callName(u) {
    if (!u) return '';
    if (u.callMe) return u.callMe;
    const name = String(u.name || '').trim();
    const parts = name.split(/\s+/);
    if (parts.length < 2 || TITLE_RE.test(parts[0]) || parts[0].includes('.') || u.role === 'admin') return name;
    return parts[0];
  }
  const first = (u) => esc(callName(u));
  function dueStr(t) {
    const d = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    if (d === 0) return 'today';
    if (d === 1) return 'tomorrow';
    if (d === -1) return 'yesterday';
    return d > 0 ? `in ${d} days` : `${-d} days ago`;
  }
  const localInput = (t, withTime) => {
    const d = new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString();
    return withTime ? d.slice(0, 16) : d.slice(0, 10);
  };

  // Reading settings are a per-reader convenience, kept in this browser only.
  const READER_KEY = 'bookpile.reader';
  const readerPrefs = { size: 1, spacing: 'normal', font: 'book', night: false, view: 'book', raRate: 1, raVoice: '', tint: 'paper' };
  const TINTS = [['paper', 'Paper'], ['cream', 'Cream'], ['blue', 'Soft blue'], ['green', 'Soft green'], ['grey', 'Soft grey'], ['peach', 'Peach']];
  try {
    Object.assign(readerPrefs, JSON.parse(localStorage.getItem(READER_KEY) || '{}'));
  } catch (e) {
    /* storage unavailable: use the defaults */
  }
  function saveReaderPrefs() {
    try {
      localStorage.setItem(READER_KEY, JSON.stringify(readerPrefs));
    } catch (e) {
      /* not saved: settings still apply for this visit */
    }
  }

  function toast(msg, kind = '') {
    toastEl.textContent = msg;
    toastEl.className = `toast show ${kind}`;
    toastEl.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    clearTimeout(toast.t);
    // long enough to read; errors stay longer. Tap a message to close it.
    toast.t = setTimeout(() => (toastEl.className = 'toast'), kind === 'error' ? 9000 : 5000);
  }
  toastEl.addEventListener('click', () => { clearTimeout(toast.t); toastEl.className = 'toast'; });
  /** Show a problem inside the form it belongs to, and mark the fields, until the person changes something. */
  function formError(form, msg) {
    if (!form || !form.isConnected) return toast(msg, 'error');
    let box = form.querySelector(':scope > .form-error');
    if (!box) {
      box = document.createElement('p');
      box.className = 'form-error';
      box.id = `err-${Math.random().toString(36).slice(2, 8)}`;
      box.setAttribute('role', 'alert');
      const h = form.querySelector(':scope > h2');
      if (h) h.after(box);
      else form.prepend(box);
    }
    box.textContent = msg;
    const fields = [...form.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select')];
    for (const f of fields) {
      f.setAttribute('aria-describedby', box.id);
      if (fields.length <= 3) f.setAttribute('aria-invalid', 'true');
    }
    box.scrollIntoView({ block: 'nearest' });
    form.addEventListener('input', () => {
      box.remove();
      for (const f of fields) { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); }
    }, { once: true });
  }
  function attempt(fn) {
    try {
      return fn();
    } catch (e) {
      toast(e.message || String(e), 'error');
      return undefined;
    }
  }

  // ---------- components ----------
  const initials = (name) => name.replace(/^Dr\.?\s+/i, '').split(/[\s.]+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  function avatar(u, size = '') {
    const pic = u.avatar && Thumbs.avatar(u.avatar);
    return `<span class="avatar ${size}${pic ? ' has-pic' : ''}" style="--c:${esc(u.color)}" aria-hidden="true">${esc(initials(u.name))}${pic ? `<img src="${pic.src}" alt="" loading="lazy">` : ''}</span>`;
  }
  function groupPic(g, size = '') {
    const pic = g.picture && Thumbs.groupPicture(g.picture);
    return `<span class="group-pic ${size}" aria-hidden="true">${pic ? `<img src="${pic.src}" alt="" loading="lazy">` : esc(initials(g.name))}</span>`;
  }
  /** A grid of round pictures to choose from, as radio buttons. */
  function picturePicker(name, items, current, allowNone = true) {
    return `<div class="pic-picker" role="radiogroup">${allowNone ? `<label class="pic-opt none" title="No picture"><input type="radio" name="${name}" value="" ${!current ? 'checked' : ''}><span>None</span></label>` : ''}${items
      .map((t) => `<label class="pic-opt" title="${esc(t.label)}"><input type="radio" name="${name}" value="${t.id}" ${current === t.id ? 'checked' : ''}><img src="${t.src}" alt="${esc(t.label)}" loading="lazy"></label>`)
      .join('')}</div>`;
  }
  function personLink(viewer, u, withAvatar = true) {
    const inner = `${withAvatar ? avatar(u, 'sm') : ''}<span>${esc(u.name)}</span>`;
    return S.canViewProfile(viewer, u) ? `<a class="person" href="#/profile/${u.id}">${inner}</a>` : `<span class="person">${inner}</span>`;
  }

  // Bump with each release (and in index.html) so browsers fetch new covers, styles and scripts.
  const ASSET_V = '20261201-3';
  const asset = (src) => (src && src.startsWith('img/') ? `${src}${src.includes('?') ? '&' : '?'}v=${ASSET_V}` : src);
  function cover(b, size = '') {
    const author = S.user(b.authorId);
    // The drawn cover sits underneath; a cover image, when there is one, covers it.
    // If the image fails to load it is removed (see the error listener below).
    return `<div class="cover ${size} ${b.section === 'kids' ? 'kids-cover' : ''}${b.image ? ' has-image' : ''}" style="--c:${esc(b.color)}">
      <span class="cover-title">${esc(b.title)}</span><span class="cover-author">${esc(author?.name || '')}</span>${b.image ? `<img src="${esc(asset(b.image))}" alt="" loading="lazy" decoding="async">` : ''}</div>`;
  }

  function stars(avg, count) {
    const full = Math.round(avg);
    const s = Array.from({ length: 5 }, (_, i) => `<span class="${i < full ? 'on' : ''}">★</span>`).join('');
    const said = count ? `Rated ${avg.toFixed(1)} out of 5 from ${plural(count, 'rating')}` : 'No ratings yet';
    return `<span class="stars" title="${said}"><span class="star-row" aria-hidden="true">${s}</span><small aria-hidden="true">${count ? `${avg.toFixed(1)} (${count})` : 'No ratings'}</small><span class="sr">${said}</span></span>`;
  }
  function rateInput(kind, id, label = 'Your rating') {
    const mine = S.myRating(S.me().id, kind, id);
    const btns = [1, 2, 3, 4, 5]
      .map((n) => `<button type="button" class="${n <= mine ? 'on' : ''}" data-action="rate" data-kind="${kind}" data-id="${id}" data-n="${n}" aria-label="Rate ${n} out of 5" aria-pressed="${n === mine}">★</button>`)
      .join('');
    return `<span class="rate-input"><span class="rate-label">${label}</span>${btns}</span>`;
  }

  function bookCard(b, extra = '') {
    const r = S.avgRating('book', b.id);
    return `<a class="book-card" href="#/book/${b.id}">
      ${cover(b)}
      <span class="bc-title">${esc(b.title)}</span>
      <span class="bc-author">${esc(S.user(b.authorId)?.name || '')}</span>
      ${r.count ? stars(r.avg, r.count) : ''}
      <span class="bc-price">${b.price > 0 && S.ownsBook(S.me().id, b.id) && b.authorId !== S.me().id ? 'Owned' : money(b.price)}${b.ongoing ? ' <span class="pill tiny">Ongoing</span>' : ''}</span>${extra}
    </a>`;
  }
  /** A row of books that scrolls sideways, with previous and next buttons. */
  const rail = (books, label) =>
    books.length
      ? `<div class="rail-wrap"><button class="rail-btn prev" data-action="rail" data-dir="-1" aria-label="Previous books">‹</button><div class="rail" tabindex="0" role="region" aria-label="${esc(label)}">${books.map((b) => bookCard(b)).join('')}</div><button class="rail-btn next" data-action="rail" data-dir="1" aria-label="More books">›</button></div>`
      : '';
  const grid = (books, empty = 'Nothing here yet.') =>
    books.length ? `<div class="grid">${books.map((b) => bookCard(b)).join('')}</div>` : `<p class="empty">${esc(empty)}</p>`;

  const empty = (msg) => `<p class="empty">${msg}</p>`;

  function friendsOnBook(viewer, b) {
    const out = [];
    for (const f of S.friendsOf(viewer.id)) {
      if (!S.canConnect(viewer, f)) continue;
      const sh = S.shelfOf(f.id, b.id);
      if (sh) out.push({ f, sh });
    }
    for (const c of S.childrenOf(viewer.id)) {
      const sh = S.shelfOf(c.id, b.id);
      if (sh) out.push({ f: c, sh });
    }
    return out;
  }

  const ICONS = {
    '': '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
    kids: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M17.5 4.5l.6 1.3 1.4.2-1 1 .2 1.4-1.2-.7-1.2.7.2-1.4-1-1 1.4-.2z"/>',
    library: '<path d="M5 4h3v16H5zM10 4h3v16h-3z"/><path d="M15.2 5.2l2.9-.8 3.7 14.4-2.9.8z"/>',
    friends: '<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.4"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><path d="M14.6 15.2c2.4-.5 4.8.7 5.6 3.8"/>',
    inbox: '<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/>',
    family: '<path d="M12 20s-7-4.4-7-9.5A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.5C19 15.6 12 20 12 20z"/>',
    review: '<path d="M6 4h9l3 3v13H6z"/><path d="M9 13l2 2 4-4"/>',
    author: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    'author/new': '<path d="M12 5v14M5 12h14"/>',
    feedback: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    companion: '<path d="M5 6.5h14v9H10l-4 3.5v-3.5H5z"/><path d="M15.5 3.2l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z"/>',
    profile: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.9-3.8 3.6-5.6 7-5.6s6.1 1.8 7 5.6"/>',
  };
  const icon = (key) => `<svg class="tab-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[key] || ICONS[key.split('/')[0]] || ICONS['']}</svg>`;
  const isPhone = () => window.matchMedia('(max-width: 760px)').matches;

  // ---------- router ----------
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, query] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    return { parts, query: new URLSearchParams(query || '') };
  }
  const ui = {
    q: { adults: '', kids: '' },
    genre: { adults: '', kids: '' },
    price: { adults: 'all', kids: 'all' },
    sort: { adults: '', kids: '' },
    age: undefined, // children's age band filter; undefined means "use the child's own band"
    peopleQ: '',
    libTab: 'reading',
  };

  function render() {
    if (!S.signedIn()) {
      bk = null;
      // nothing from a signed-in page stays on the sign-in page: no companion, no tour
      ui.drawer = { open: false, view: 'list' };
      document.getElementById('cp-drawer')?.remove();
      document.body.classList.remove('cp-on');
      if (tour) pauseTour(true);
      document.getElementById('tour-pill')?.remove();
      if (RA.on) raStop();
      if (!/sign|wrong|match|PIN|email|password/i.test(toastEl.textContent)) { clearTimeout(toast.t); toastEl.className = 'toast'; }
      document.body.classList.toggle('kids', ui.loginTab === 'kid');
      document.body.classList.remove('child-account');
      document.querySelector('body > .tabbar')?.remove();
      headerEl.innerHTML = `<div class="bar"><a class="brand" href="#/"><span class="logo" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mark"/></svg></span>Bookpile</a><div class="me"><button type="button" class="btn small ghost fb-head" data-action="feedback" aria-label="Send feedback">${icon('feedback')}<span>Feedback</span></button></div></div>`;
      main.innerHTML = loginPage();
      document.title = 'Sign in · Bookpile';
      main.querySelector('[autofocus]')?.focus();
      return;
    }
    S.deliverReleases();
    const u = S.me();
    const { parts, query } = parse();
    const [page, a] = parts;
    let view;
    let kids = S.isChild(u);
    const views = {
      '': () => (S.isChild(u) ? catalog('kids') : catalog('adults')),
      kids: () => {
        kids = true;
        return catalog('kids');
      },
      book: () => {
        const b = S.book(a);
        if (b?.section === 'kids') kids = true;
        return bookPage(b);
      },
      read: () => {
        const c = S.chapter(a);
        if (S.book(c?.bookId)?.section === 'kids') kids = true;
        return reader(c);
      },
      library: () => library(),
      profile: () => {
        const t = S.user(a);
        if (S.isChild(t)) kids = true;
        return profile(t);
      },
      friends: () => friends(),
      group: () => groupPage(S.group(a)),
      inbox: () => inboxPage(),
      feedback: () => feedbackPage(),
      companion: () => (kids = S.isChild(u), a === 'new' ? companionNew(parts[2]) : a ? companionChat(S.companion(a)) : companionsPage()),
      family: () => familyPage(),
      year: () => yearPage(),
      review: () => reviewPage(),
      author: () => author(a, parts[2], query),
    };
    try {
      view = (views[page || ''] || (() => notFound()))();
    } catch (e) {
      console.error(e);
      view = `<section class="panel"><h1>Something went wrong</h1><p>This page could not be shown. Going back to the home page usually fixes it.</p><p><a class="btn" href="#/">Go home</a></p><details><summary>Technical details</summary><p class="muted small">${esc(e.message)}</p></details></section>`;
    }
    document.body.classList.toggle('kids', kids);
    document.body.classList.toggle('child-account', S.isChild(u));
    document.body.classList.toggle('reading', page === 'read');
    headerEl.innerHTML = header(page || '', kids);
    document.querySelector('body > .tabbar')?.remove();
    const tb = headerEl.querySelector('.tabbar');
    if (tb) document.body.appendChild(tb);
    headerEl.querySelector('nav a.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    main.innerHTML = view;
    const bookEl = main.querySelector('#book');
    if (bookEl) mountBook(bookEl);
    else bk = null;
    raAfterRender(page, a);
    drawHelper();
    if (tour) requestAnimationFrame(placeTour);
    else drawTourPill();
    const title = main.querySelector('h1')?.textContent;
    document.title = title ? `${title} · Bookpile` : 'Bookpile';
  }

  function header(page, kids) {
    const u = S.me();
    const child = S.isChild(u);
    const unread = S.unreadCount(u.id);
    const writing = S.mode() === 'author';
    const path = parse().parts.join('/');
    const links = child
      ? [['', 'Home'], ['library', 'My books'], ['friends', 'Friends'], ['inbox', 'Inbox', unread]]
      : writing
        ? [['author', 'Dashboard'], ['author/new', 'New book'], ['inbox', 'Inbox', unread], [`profile/${u.id}`, 'Profile'], ['', 'Bookshop']]
        : [['', 'Discover'], ['kids', "Children's"], ['library', 'Library'], ['friends', 'Friends'], ['inbox', 'Inbox', unread], ...(S.childrenOf(u.id).length ? [['family', 'Family']] : []), ...(S.isAdmin(u) ? [['review', 'Review', S.reviewQueue().length]] : [])];
    const isActive = (p) => (writing ? path === p || (p === 'author' && path.startsWith('author/book')) || (p === '' && !path) : page === p || (p === 'kids' && kids && !child && ['book', 'read', 'kids'].includes(page)));
    const nav = links.map(([p, label, n]) => `<a href="#/${p}" class="${isActive(p) ? 'active' : ''}">${label}${n ? ` <b class="badge">${n}</b>` : ''}</a>`).join('');
    // phones: a tab bar at the bottom; anything that does not fit is in the account menu
    const tabs = links.filter(([p]) => !(p.startsWith('profile') && !writing)).slice(0, 5);
    const short = { "Children's": 'Kids', 'Bookshop': 'Shop', 'New book': 'New' };
    const tabbar = `<nav class="tabbar" aria-label="Main menu">${tabs.map(([p, label, n]) => `<a href="#/${p}" class="${isActive(p) ? 'active' : ''}" ${isActive(p) ? 'aria-current="page"' : ''}>${icon(p)}<span>${short[label] || label}</span>${n ? `<b class="badge">${n}</b>` : ''}</a>`).join('')}</nav>`;
    return `<div class="bar">
      <a class="brand" href="#/"><span class="logo" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mark"/></svg></span>Bookpile${child || kids ? '<em>Kids</em>' : ''}</a>
      <nav aria-label="Main">${nav}</nav>
      <div class="me">
        <button type="button" class="btn small ghost fb-head" data-action="feedback" aria-label="Send feedback">${icon('feedback')}<span>Feedback</span></button>
        ${child && u.allowance ? `<span class="pill pocket" title="Pocket money left this month">${pounds(S.allowanceLeft(u.id))} left</span>` : ''}
        <details class="account-menu">
          <summary class="me-link" aria-label="Your account">${avatar(u, 'sm')}<span class="me-name">${esc(u.name)}</span></summary>
          <div class="menu" role="menu">
            <p class="menu-who"><b>${esc(u.name)}</b><small>${child ? 'Young reader' : writing ? 'Signed in as an author' : 'Signed in as a reader'}</small></p>
            <a href="#/profile/${u.id}" role="menuitem">Your profile</a>
            ${!child && u.isAuthor ? `<button data-action="mode" data-mode="${writing ? 'reader' : 'author'}" role="menuitem">${writing ? 'Switch to reading' : 'Switch to writing'}</button>` : ''}
            ${!child && !u.isAuthor && !S.isAdmin(u) ? '<a href="#/author" role="menuitem">Publish your writing</a>' : ''}
            ${!child && S.childrenOf(u.id).length ? '<a href="#/family" role="menuitem">Family</a>' : ''}
            ${tourSaved(u.id) ? '<button type="button" role="menuitem" data-action="tour-resume">Resume the tour</button>' : ''}
            <button type="button" role="menuitem" data-action="tour">${tourSaved(u.id) ? 'Start the tour again' : 'Take the tour'}</button>
            <div class="menu-theme" role="group" aria-label="Appearance"><span class="muted small">Appearance</span>${[['dusk', 'Dusk'], ['day', 'Day'], ['auto', 'Match device']].map(([k, l]) => `<button type="button" class="chip ${themePref() === k ? 'on' : ''}" aria-pressed="${themePref() === k}" data-action="theme" data-t="${k}">${l}</button>`).join('')}</div>
            <button type="button" role="menuitem" data-action="feedback">Send feedback</button>
            ${fbCanReadAll(u) ? '<a href="#/feedback" role="menuitem">Feedback inbox</a>' : ''}
            ${!child && S.childrenOf(u.id).length ? '<button type="button" role="menuitem" data-action="tour" data-kind="parent">Tour of the family features</button>' : ''}
            ${links.filter(([p]) => !tabs.some(([t]) => t === p) && p !== 'family' && !p.startsWith('profile')).map(([p, label]) => `<a href="#/${p}" role="menuitem" class="phone-only">${label}</a>`).join('')}
            <button data-action="sign-out" role="menuitem">Sign out</button>
          </div>
        </details>
      </div>
    </div>
    ${tabbar}
    ${kids && !child ? `<div class="section-banner">You're in the children's section. Books here are written for young readers. <a href="#/">Back to the main section</a></div>` : ''}`;
  }

  const notFound = () => `<section class="panel"><h1>Page not found</h1><p><a href="#/">Go home</a></p></section>`;
  const blocked = (msg = "This part of Bookpile isn't available on a young reader's account.") =>
    `<section class="panel center"><h1>Not here</h1><p>${esc(msg)}</p><p><a class="btn" href="#/">Go home</a></p></section>`;

  // ---------- catalogue ----------
  const ageFilter = (u) => (ui.age !== undefined ? ui.age : S.isChild(u) ? u.ageBand || '' : '');
  function continueStrip(u, section) {
    const items = S.continueReading(u.id).filter((x) => x.index >= 0 && (!section || x.book.section === section)).slice(0, 4);
    if (!items.length) return '';
    return `<section><h2>Continue reading</h2><div class="continue-strip">${items
      .map((x) => {
        const nextOk = x.next && S.ownsChapter(u.id, x.next.id);
        const target = nextOk ? x.next : x.current;
        const pct = Math.round(((x.index + 1) / x.total) * 100);
        return `<a class="continue-card" href="#/read/${target.id}">${cover(x.book, 'xs')}<span class="cc-body"><b>${esc(x.book.title)}</b><small>Chapter ${x.index + 1} of ${x.total} · ${ago(x.at)}</small><span class="progress" role="img" aria-label="${pct}% read"><i style="width:${pct}%"></i></span><em>${nextOk ? `Start chapter ${x.index + 2}` : `Back to chapter ${x.index + 1}`}</em></span></a>`;
      })
      .join('')}</div></section>`;
  }
  function catalog(section) {
    const u = S.me();
    const child = S.isChild(u);
    const age = section === 'kids' ? ageFilter(u) : '';
    const all = S.visibleBooks(u, section).filter((b) => !age || b.ageBand === age);
    const genres = [...new Set(S.visibleBooks(u, section).map((b) => b.genre))].sort();

    const friendItems = [];
    const people = [...S.friendsOf(u.id).filter((f) => S.canConnect(u, f)), ...(section === 'kids' && !child ? S.childrenOf(u.id) : [])];
    for (const f of people) {
      for (const bid of S.lib(f.id).reading) {
        const b = S.book(bid);
        if (b && b.section === section && S.canSeeBook(u, b)) friendItems.push({ f, b });
      }
    }
    const recs = S.inbox(u.id)
      .filter((r) => !r.read)
      .map((r) => ({ r, b: S.bookOfTarget(r.kind, r.targetId) }))
      .filter((x) => x.b && x.b.section === section && S.canSeeBook(u, x.b));

    const top = [...all].sort((a, b) => S.avgRating('book', b.id).avg - S.avgRating('book', a.id).avg).slice(0, 6);
    const fresh = [...all].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
    const free = all.filter((b) => b.price === 0 || S.chaptersOf(b.id).some((c) => c.price === 0)).sort((a, b) => (a.price === 0 ? -1 : 0) - (b.price === 0 ? -1 : 0) || S.avgRating('book', b.id).count - S.avgRating('book', a.id).count).slice(0, 12);

    const hero =
      section === 'kids'
        ? `<section class="hero kids-hero">${heroMark}<h1>${child ? `Hi ${esc(u.name)}! What shall we read?` : "Children's section"}</h1>
           <p>${child ? 'Pick a book, read a chapter, and tell your friends what you liked.' : "Books for young readers, kept separate from the main section. Children's accounts can only see this section, and can only make friends with other young readers."}</p></section>`
        : `<section class="hero">${heroMark}<h1>One more chapter?</h1>
           <p>Buy a whole book or just the chapter you want, and the chapters you buy count towards the book. Everything you buy is yours to keep as an ebook.</p></section>`;

    const sel = (key, opts, label) =>
      `<label class="filter"><span>${label}</span><select data-change="filter" data-key="${key}" data-section="${section}">${opts.map(([v, l]) => `<option value="${v}" ${ui[key][section] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    return `${hero}
      ${continueStrip(u, section)}
      <section class="toolbar">
        <div class="search-row">
          <label class="search"><span class="sr">Search</span><input type="search" placeholder="Search titles and authors" value="${esc(ui.q[section])}" data-input="search" data-section="${section}"></label>
          ${sel('price', [['all', 'Any price'], ['free', 'Free to read'], ['4', 'Under £4'], ['6', 'Under £6']], 'Price')}
          ${sel('sort', [['', 'A to Z'], ['rating', 'Top rated'], ['new', 'Newest'], ['price', 'Lowest price'], ['short', 'Shortest']], 'Sort')}
        </div>
        ${section === 'kids' ? `<div class="chips ages" role="group" aria-label="Age">
          ${child ? '' : `<button class="chip ${!age ? 'on' : ''}" data-action="age" data-age="">All ages</button>`}
          ${Object.entries(S.AGE_BANDS)
            .filter(([k], i) => !child || !u.ageBand || i <= Object.keys(S.AGE_BANDS).indexOf(u.ageBand))
            .map(([k, l]) => `<button class="chip ${age === k ? 'on' : ''}" data-action="age" data-age="${k}">${esc(l)}</button>`)
            .join('')}
        </div>` : ''}
        <div class="chips" role="group" aria-label="Genre">
          <button class="chip ${!ui.genre[section] ? 'on' : ''}" data-action="genre" data-section="${section}" data-genre="">All</button>
          ${(ui.allGenres || genres.length <= 8 ? genres : genres.filter((g, i) => i < 7 || g === ui.genre[section])).map((g) => `<button class="chip ${ui.genre[section] === g ? 'on' : ''}" data-action="genre" data-section="${section}" data-genre="${esc(g)}">${esc(g)}</button>`).join('')}
          ${genres.length > 8 ? `<button class="chip more" data-action="all-genres">${ui.allGenres ? 'Fewer genres' : `${genres.length - 7} more genres`}</button>` : ''}
        </div>
      </section>
      <div id="results">${catalogResults(section)}</div>
      ${recs.length ? `<section><h2>Recommended to you</h2><div class="rec-strip">${recs.map(({ r, b }) => recCard(r, b)).join('')}</div></section>` : ''}
      <section><h2>${child ? 'Your friends are reading' : section === 'kids' ? 'Your family and friends are reading' : 'Friends are reading'}</h2>
        ${friendItems.length ? `<div class="friend-strip">${friendItems.map(({ f, b }) => `<a class="friend-read" href="#/book/${b.id}">${cover(b, 'xs')}<span>${avatar(f, 'sm')} <b>${first(f)}</b> is reading <i>${esc(b.title)}</i></span></a>`).join('')}</div>` : empty(`Nobody you know is reading a book here right now. <a href="#/friends">Find friends</a>.`)}
      </section>
      <section><h2>Top rated</h2>${rail(top, 'Top rated books')}</section>
      <section><h2>New</h2>${rail(fresh, 'New books')}</section>
      <section><h2>All books</h2><p class="muted">${plural(all.length, 'book')}. ${free.some((b) => b.price === 0) ? 'Every book has a free first chapter, and some are free to read in full.' : 'Every book has a free first chapter.'}</p>${grid([...all].sort((a, b) => a.title.replace(/^The /, '').localeCompare(b.title.replace(/^The /, ''))))}</section>`;
  }
  const heroMark = '<svg class="hero-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#mark"/></svg>';
  const bookWords = (b) => words(S.chaptersOf(b.id).map((c) => c.content).join(' '));
  function sortBooks(list, how) {
    const title = (b) => b.title.replace(/^The /, '');
    const by = {
      rating: (a, b) => S.avgRating('book', b.id).avg - S.avgRating('book', a.id).avg,
      new: (a, b) => b.createdAt - a.createdAt,
      price: (a, b) => a.price - b.price,
      short: (a, b) => bookWords(a) - bookWords(b),
    }[how];
    return [...list].sort((a, b) => (by ? by(a, b) : 0) || title(a).localeCompare(title(b)));
  }
  function catalogResults(section) {
    const u = S.me();
    const q = ui.q[section].trim().toLowerCase();
    const g = ui.genre[section];
    const price = ui.price[section];
    const sort = ui.sort[section];
    if (!q && !g && price === 'all' && !sort) return '';
    const age = section === 'kids' ? ageFilter(u) : '';
    const books = S.visibleBooks(u, section).filter(
      (b) =>
        (!age || b.ageBand === age) &&
        (!g || b.genre === g) &&
        (price === 'all' || (price === 'free' ? b.price === 0 : b.price < Number(price))) &&
        (!q || b.title.toLowerCase().includes(q) || (S.user(b.authorId)?.name || '').toLowerCase().includes(q) || b.genre.toLowerCase().includes(q))
    );
    return `<section><div class="section-head"><h2>${plural(books.length, 'result')}</h2><button class="btn ghost small" data-action="clear-filters" data-section="${section}">Clear filters</button></div>${grid(sortBooks(books, sort), 'No books match. Try another search or clear the filters.')}</section>`;
  }
  function recCard(r, b) {
    const from = S.user(r.from);
    const label = r.kind === 'chapter' ? `Chapter: ${S.chapter(r.targetId).title}` : b.title;
    const href = r.kind === 'chapter' ? `#/read/${r.targetId}` : `#/book/${b.id}`;
    return `<a class="rec-card" href="${href}" data-action="open-rec" data-rec="${r.id}">${cover(b, 'xs')}<span><b>${esc(from.name)}</b> recommends <i>${esc(label)}</i>${r.note ? `<q>${esc(r.note)}</q>` : ''}</span></a>`;
  }

  // ---------- book ----------
  function downloadButtons(kind, id) {
    const u = S.me();
    // Young readers do not see file formats; borrowed books can be read but not downloaded.
    if (S.isChild(u) || !S.canDownload(u.id, kind, id)) return '';
    return `<span class="dl"><button class="btn small${kind === 'chapter' ? ' ghost' : ''}" data-action="download" data-kind="${kind}" data-id="${id}" data-format="epub" title="An ebook file for any reading app or e-reader">Download EPUB</button><button class="btn small ghost" data-action="download" data-kind="${kind}" data-id="${id}" data-format="txt" title="Plain text">.txt</button></span>`;
  }
  /** "Read", downloads, recommend and rating for one chapter, tucked into a small menu. */
  function chapterMenu(c) {
    return `<details class="more-menu"><summary class="btn small ghost" aria-label="More for ${esc(c.title)}">More</summary><div class="menu">${downloadButtons('chapter', c.id)}<button class="btn small ghost" data-action="recommend" data-kind="chapter" data-id="${c.id}">Recommend</button>${rateInput('chapter', c.id, 'Rate')}</div></details>`;
  }
  function chapterPriceText(u, c) {
    if (c.price === 0) return 'Free';
    if (S.waitedFree(c)) return 'Free to read now';
    const t = S.freeAt(c);
    return t ? `${money(c.price)}, or free from ${dateStr(t)}` : money(c.price);
  }
  function buyButton(kind, id, label) {
    const u = S.me();
    const q = S.quote(kind, id);
    if (S.isChild(u)) {
      const pending = S.requestsBy(u.id).some((r) => r.kind === kind && r.targetId === id && r.status === 'pending');
      if (pending) return `<span class="pill wait">Asked a grown-up</span>`;
      const pocket = q.price > 0 && S.allowanceLeft(u.id) >= q.price;
      return `<button class="btn ${kind === 'book' ? '' : 'small'}" data-action="buy" data-kind="${kind}" data-id="${id}">${pocket ? 'Buy with pocket money' : 'Ask a grown-up'} · ${money(q.price)}</button>`;
    }
    const text = kind === 'book' && q.credit ? `Buy the rest · ${money(q.price)}` : `${label} · ${money(q.price)}`;
    return `<button class="btn ${kind === 'book' ? '' : 'small'}" data-action="buy" data-kind="${kind}" data-id="${id}">${text}</button>`;
  }

  function bookPage(b) {
    const u = S.me();
    if (!b) return notFound();
    if (!S.canSeeBook(u, b)) return S.isChild(u) ? blocked('This book is for grown-ups.') : notFound();
    const author = S.user(b.authorId);
    const isAuthor = b.authorId === u.id;
    const child = S.isChild(u);
    const loan = S.activeLoan(b.id, u.id);
    const lent = S.loanBy(b.id, u.id);
    const credit = S.chapterCredit(u.id, b.id);
    const chapters = S.chaptersFor(u, b.id);
    const upcoming = isAuthor ? [] : S.upcomingChapters(b.id);
    const r = S.avgRating('book', b.id);
    const ownsAll = S.ownsBook(u.id, b.id);
    const shelf = S.shelfOf(u.id, b.id);
    const sumChapters = chapters.reduce((n, c) => n + c.price, 0);
    const onIt = friendsOnBook(u, b);
    const progress = S.lib(u.id).progress[b.id];
    const pIndex = progress ? chapters.findIndex((c) => c.id === progress.chapterId) : -1;
    const wished = S.lib(u.id).wishlist.includes(b.id);
    const canGift = b.price > 0 && !isAuthor && S.giftTargets(u, b.id).some((t) => !S.ownsBook(t.id, b.id));
    const followingBook = S.follows(u.id, 'book', b.id);
    const followingAuthor = S.follows(u.id, 'author', b.authorId);
    const reviewNote =
      b.section === 'kids' && (isAuthor || S.isAdmin(u)) && b.review && b.review !== 'approved'
        ? `<p class="note">${b.review === 'pending' ? "Waiting for the Bookpile team. Children's books go live once they have been checked." : `The Bookpile team asked for changes: ${esc(b.reviewNote)}`}</p>`
        : '';

    return `<article class="book-page">
      <div class="book-head">
        ${cover(b, 'lg')}
        <div class="book-info">
          <p class="eyebrow">${esc(b.genre)}${b.section === 'kids' ? ` · Children's${b.ageBand ? ` · ${esc(S.AGE_BANDS[b.ageBand])}` : ''}` : ''}${b.ongoing ? ' · Ongoing series' : ''}${!b.published ? ' · <span class="pill">Draft</span>' : ''}</p>
          <h1>${esc(b.title)}</h1>
          <p class="by">by ${personLink(u, author, false)}${!isAuthor ? ` <button class="link-btn" data-action="follow" data-kind="author" data-id="${author.id}" aria-pressed="${followingAuthor}">${followingAuthor ? 'Following' : 'Follow'}</button>` : ''}</p>
          ${reviewNote}
          <p>${stars(r.avg, r.count)}</p>
          <p class="blurb">${esc(b.blurb)}</p>
          <p class="muted">${plural(chapters.length, 'chapter')}${upcoming.length ? ` out, ${upcoming.length} more coming` : ''} · ${words(chapters.map((c) => c.content).join(' ')).toLocaleString()} words</p>
          ${pIndex >= 0 && !isAuthor ? `<p class="progress-line"><span>You're on chapter ${pIndex + 1} of ${chapters.length}</span><span class="progress"><i style="width:${Math.round(((pIndex + 1) / chapters.length) * 100)}%"></i></span><a class="btn small" href="#/read/${progress.chapterId}">Continue reading</a></p>` : ''}
          <div class="actions">
            ${ownsAll
              ? `<span class="pill ok">${b.price === 0 ? 'Free' : isAuthor ? 'Your book' : 'In your library'}</span>${downloadButtons('book', b.id)}`
              : loan
                ? `<span class="pill ok">Borrowed from ${first(S.user(loan.from))} until ${dateStr(loan.until)}</span>${buyButton('book', b.id, 'Buy your own copy')}`
                : `${buyButton('book', b.id, 'Buy full book')}${credit ? `<span class="muted small">The ${pounds(credit)} you paid for chapters counts towards it.</span>` : sumChapters > b.price ? `<span class="muted small">Buying every chapter separately would cost ${money(sumChapters)}.</span>` : ''}`}
          </div>
          ${lent && lent.until > Date.now() ? `<p class="muted small">You lent this to ${first(S.user(lent.to))} until ${dateStr(lent.until)}.</p>` : ''}
          <div class="shelf-row" role="group" aria-label="Your shelves">
            ${S.SHELVES.map((k) => `<button class="chip ${shelf === k ? 'on' : ''}" data-action="shelf" data-book="${b.id}" data-shelf="${shelf === k ? '' : k}" aria-pressed="${shelf === k}">${SHELF_LABEL[k]}</button>`).join('')}
          </div>
          <div class="shelf-row">
            <button class="chip" data-action="recommend" data-kind="book" data-id="${b.id}">Recommend</button>
            ${!ownsAll && !isAuthor ? `<button class="chip ${wished ? 'on' : ''}" data-action="wish" data-id="${b.id}" aria-pressed="${wished}">${wished ? 'On your wishlist' : 'Add to wishlist'}</button>` : ''}
            ${canGift ? `<button class="chip" data-action="gift" data-id="${b.id}">Give as a gift</button>` : ''}
            ${S.lendTargets(u, b.id).length ? `<button class="chip" data-action="lend" data-id="${b.id}">Lend to a friend</button>` : ''}
            ${b.ongoing && !isAuthor ? `<button class="chip ${followingBook ? 'on' : ''}" data-action="follow" data-kind="book" data-id="${b.id}" aria-pressed="${followingBook}">${followingBook ? 'Following new chapters' : 'Follow new chapters'}</button>` : ''}
          </div>
          <p>${rateInput('book', b.id, 'Rate this book')}</p>
          ${onIt.length ? `<p class="friends-on">${onIt.map(({ f, sh }) => `${avatar(f, 'sm')} <b>${first(f)}</b> ${sh === 'reading' ? 'is reading it' : sh === 'pile' ? 'has it in their pile' : 'finished it'}`).join(' · ')}</p>` : ''}
          ${isAuthor ? `<p><a class="btn ghost small" href="#/author/book/${b.id}">Edit in author section</a></p>` : cpStrip(u, b)}
        </div>
      </div>
      <section>
        <h2>Chapters</h2>
        <ol class="chapters">
          ${chapters
            .map((c, i) => {
              const cr = S.avgRating('chapter', c.id);
              const has = S.ownsChapter(u.id, c.id);
              const here = progress?.chapterId === c.id;
              return `<li class="chapter${here ? ' here' : ''}">
                <div class="ch-main">
                  <span class="ch-num">${i + 1}</span>
                  <div><a href="#/read/${c.id}" class="ch-title">${esc(c.title)}</a>${here ? ' <span class="pill tiny ok">You are here</span>' : ''}${!S.released(c) ? ` <span class="pill tiny wait">Out ${dateStr(c.releaseAt)}</span>` : ''}
                  <div class="muted small">${words(c.content)} words · ${chapterPriceText(u, c)} ${cr.count ? stars(cr.avg, cr.count) : ''}</div></div>
                </div>
                <div class="ch-actions">
                  ${has ? `<a class="btn small${here ? '' : ' ghost'}" href="#/read/${c.id}">${here ? 'Continue' : 'Read'}</a>` : `<a class="btn small ghost" href="#/read/${c.id}">Preview</a>${buyButton('chapter', c.id, 'Buy chapter')}`}
                  ${child ? '' : chapterMenu(c)}
                </div>
              </li>`;
            })
            .join('')}
          ${upcoming
            .map(
              (c, j) => `<li class="chapter upcoming">
                <div class="ch-main"><span class="ch-num">${chapters.length + j + 1}</span><div><span class="ch-title">${esc(c.title)}</span><div class="muted small">Out ${new Date(c.releaseAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div></div></div>
                <div class="ch-actions">${followingBook ? '<span class="pill">We will tell you when it is out</span>' : `<button class="btn small ghost" data-action="follow" data-kind="book" data-id="${b.id}">Tell me when it is out</button>`}</div>
              </li>`
            )
            .join('')}
        </ol>
      </section>
      ${reviewsSection(u, b)}
      <section><h2>More by ${esc(author.name)}</h2>${grid(S.booksBy(author.id).filter((x) => x.id !== b.id && x.published && S.approved(x) && S.canSeeBook(u, x)).slice(0, 6), 'No other books yet.')}</section>
    </article>`;
  }

  function reviewsSection(u, b) {
    const list = S.reviewsFor(u, b.id);
    const mine = list.find((r) => r.userId === u.id);
    const others = list.filter((r) => r.userId !== u.id);
    const child = S.isChild(u);
    let form = '';
    if (b.authorId !== u.id) {
      form = child
        ? `<form class="review-form panel soft" data-form="review" data-book="${b.id}"><p><b>${mine ? 'Change how you felt' : 'How did this book make you feel?'}</b></p><div class="chips">${Object.entries(S.REACTIONS).map(([k, l]) => `<button class="chip ${mine?.reaction === k ? 'on' : ''}" name="reaction" value="${k}">${esc(l)}</button>`).join('')}</div></form>`
        : `<form class="form review-form" data-form="review" data-book="${b.id}"><label>${mine ? 'Your review' : 'Write a review'}<textarea name="text" rows="3" maxlength="1500" placeholder="What did you think? Please avoid spoilers.">${esc(mine?.text || '')}</textarea></label><div class="actions"><button class="btn small">${mine ? 'Update review' : 'Post review'}</button>${mine ? `<button type="button" class="btn small ghost" data-action="delete-review" data-id="${b.id}">Delete review</button>` : ''}</div></form>`;
    }
    const item = (r) => {
      const who = S.user(r.userId);
      const n = S.myRating(r.userId, 'book', b.id);
      return `<li class="review">${avatar(who, 'sm')}<div><p class="review-head">${personLink(u, who, false)}${r.userId === u.id ? ' <span class="pill tiny">You</span>' : r.close ? ' <span class="pill tiny ok">Friend</span>' : ''}${n ? ` <span class="stars">${'★'.repeat(n)}</span>` : ''} <span class="muted small">${ago(r.at)}</span></p>${r.reaction ? `<p class="reaction">${esc(S.REACTIONS[r.reaction])}</p>` : `<p>${esc(r.text)}</p>`}</div></li>`;
    };
    const shown = [...(mine ? [mine] : []), ...others];
    return `<section><h2>Reviews</h2>${form}${shown.length ? `<ul class="reviews">${shown.map(item).join('')}</ul>` : empty(child ? 'Nobody has said how they felt yet.' : 'No reviews yet. Be the first.')}</section>`;
  }

  // ---------- reader ----------
  function reader(c) {
    const u = S.me();
    if (!c) return notFound();
    const b = S.book(c.bookId);
    if (!S.canSeeBook(u, b)) return S.isChild(u) ? blocked('This book is for grown-ups.') : notFound();
    if (!S.released(c) && b.authorId !== u.id)
      return `<article class="reader"><p class="eyebrow"><a href="#/book/${b.id}">${esc(b.title)}</a></p><h1>${esc(c.title)}</h1>
        <p class="note">This chapter comes out on ${new Date(c.releaseAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.</p>
        <p class="actions">${S.follows(u.id, 'book', b.id) ? '<span class="pill">We will tell you when it is out</span>' : `<button class="btn" data-action="follow" data-kind="book" data-id="${b.id}">Tell me when it is out</button>`}<a class="btn ghost" href="#/book/${b.id}">Back to the book</a></p></article>`;
    const ids = S.chaptersFor(u, b.id).map((x) => x.id);
    const i = ids.indexOf(c.id);
    const prev = ids[i - 1];
    const next = ids[i + 1];
    const has = S.ownsChapter(u.id, c.id);
    if (has) S.recordRead(c.id);
    const preview = String(c.content).split(/\n\s*\n/)[0];
    const p = readerPrefs;
    const toolsOpen = `<div class="reader-tools" role="group" aria-label="Reading settings">
        <button class="btn small ghost" data-action="reader" data-set="smaller" aria-label="Smaller text" ${p.size <= 0.85 ? 'disabled' : ''}>A−</button>
        <button class="btn small ghost" data-action="reader" data-set="bigger" aria-label="Bigger text" ${p.size >= 1.6 ? 'disabled' : ''}>A+</button>
        <button class="btn small ghost" data-action="reader" data-set="spacing" aria-pressed="${p.spacing === 'wide'}">Wider spacing</button>
        <button class="btn small ghost" data-action="reader" data-set="font" aria-pressed="${p.font === 'easy'}">Easy-read font</button>
        <button class="btn small ghost" data-action="reader" data-set="night" aria-pressed="${p.night}">Night mode</button>
        <button class="btn small ghost" data-action="reader" data-set="view">${p.view === 'scroll' ? 'Book view' : 'Scroll view'}</button>
        <label class="tint-pick"><span>Page colour</span><select data-change="reader-tint" ${p.night ? 'disabled title="Turn off night mode to choose a page colour"' : ''}>${TINTS.map(([k, l]) => `<option value="${k}" ${(p.tint || 'paper') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>`;
    const tools = isPhone() ? `<details class="reader-settings" ${ui.settingsOpen ? 'open' : ''}><summary class="btn small ghost" aria-label="Reading settings">Aa<span class="sr"> reading settings</span></summary>${toolsOpen}</details>` : toolsOpen;
    const finished = S.shelfOf(u.id, b.id) === 'finished';
    if (p.view !== 'scroll') return bookReader(u, b, c, i, ids, tools);
    return `<article class="reader${RA.on ? ' ra-on' : ''}${!p.night && p.tint && p.tint !== 'paper' ? ` tint tint-${p.tint}` : ''}${p.night ? ' night' : ''}${p.font === 'easy' ? ' easy' : ''}${p.spacing === 'wide' ? ' wide' : ''}" style="--reader-size:${p.size}">
      <p class="eyebrow"><a href="#/book/${b.id}">${esc(b.title)}</a> · Chapter ${i + 1} of ${ids.length}${S.upcomingChapters(b.id).length ? ' so far' : ''}</p>
      <h1>${esc(c.title)}</h1>
      ${has ? `<div class="scroll-tools">${raStartButton(u)}${helperHere(u, 'read') && (b.section === 'kids') === S.isChild(u) ? helperButton(u, b.id, S.isChild(u) ? 'Book friends' : 'Characters') : ''}${tools}</div><div id="ra-slot" class="ra-float">${raBar()}</div>` : ''}
      ${
        has
          ? `${childListen(u, c)}<div class="prose">${paras(c.content)}</div>
             ${chapterEnd(u, b, c, i, ids.length, next, finished)}
             ${familyPanel(u, b, c)}`
          : `<div class="prose preview">${paras(preview)}</div>
             <div class="paywall"><p>${paywallText(u, c)}</p>
             <div class="actions">${buyButton('chapter', c.id, 'Buy chapter')}${!S.ownsBook(u.id, b.id) ? buyButton('book', b.id, 'Buy full book') : ''}</div></div>`
      }
      <nav class="pager">${prev ? `<a class="btn ghost" href="#/read/${prev}">← ${esc(S.chapter(prev).title)}</a>` : '<span></span>'}${next ? `<a class="btn ghost" href="#/read/${next}">${esc(S.chapter(next).title)} →</a>` : `<a class="btn ghost" href="#/book/${b.id}">Back to the book</a>`}</nav>
    </article>`;
  }

  function paywallText(u, c) {
    const wait = S.freeAt(c);
    const waitText = wait ? ` Or wait: it is free to read from ${dateStr(wait)}.` : '';
    if (S.isChild(u)) return S.allowanceLeft(u.id) >= c.price && c.price > 0 ? `You can get this chapter with your pocket money.${waitText}` : `Ask a grown-up to get this chapter.${waitText}`;
    return `Keep reading: buy this chapter, or the whole book.${waitText}`;
  }
  function chapterEnd(u, b, c, i, total, next, finished) {
    const child = S.isChild(u);
    const nextOk = next && S.ownsChapter(u.id, next);
    const streak = S.streakOf(u.id);
    return `<section class="chapter-end" aria-label="End of chapter">
      <p class="ce-title">${child ? `You finished “${esc(c.title)}”!` : `End of chapter ${i + 1}`}</p>
      <p class="muted small">Chapter ${i + 1} of ${total}${streak > 1 ? ` · ${streak}-day reading streak` : ''}</p>
      <div class="actions">${next ? `<a class="btn" href="#/read/${next}">${nextOk ? 'Next chapter' : 'Preview the next chapter'}: ${esc(S.chapter(next).title)}</a>` : !finished ? `<button class="btn" data-action="shelf" data-book="${b.id}" data-shelf="finished">I've finished this book</button>` : `<a class="btn" href="#/book/${b.id}">Back to the book</a>`}</div>
      ${child ? `<p class="small">Tell your friends how it felt on the <a href="#/book/${b.id}">book page</a>.</p>` : `<div class="ce-extras">${rateInput('chapter', c.id, 'Rate this chapter')}${downloadButtons('chapter', c.id)}<button class="btn small ghost" data-action="recommend" data-kind="chapter" data-id="${c.id}">Recommend</button></div>`}
      ${!next && b.ongoing ? '<p class="muted small">More chapters are on the way. Follow the series to hear when they come out.</p>' : ''}
    </section>`;
  }
  /** For a young reader: recordings their grown-up made, and chapters they read together. */
  function childListen(u, c) {
    if (!S.isChild(u)) return '';
    const parent = S.user(u.parentId);
    const voices = S.voicesFor(u.id, c.id);
    const together = S.togetherFor(u.id, c.id)[0];
    return `${voices.map((v) => `<div class="listen panel soft"><p><b>Listen to ${first(S.user(v.parentId) || parent)} read this chapter</b></p><audio controls preload="none" src="${v.audio}"></audio></div>`).join('')}${together ? `<p class="note">You read this chapter with ${first(S.user(together.parentId) || parent)} on ${dateStr(together.at)}.</p>` : ''}`;
  }
  /** For a parent reading a children's book: read together, and record a reading for their child. */
  function familyPanel(u, b, c) {
    if (S.isChild(u) || b.section !== 'kids') return '';
    const kids = S.childrenOf(u.id).filter((k) => S.canSeeBook(k, b));
    if (!kids.length) return '';
    return kids
      .map((k) => {
        const p = S.lib(k.id).progress[b.id];
        const list = S.chaptersFor(k, b.id);
        const at = p ? list.findIndex((x) => x.id === p.chapterId) + 1 : 0;
        const together = S.togetherFor(k.id, c.id)[0];
        const voice = S.voicesFor(k.id, c.id)[0];
        const recording = rec && rec.child === k.id && rec.chapter === c.id;
        return `<section class="panel soft family-read" aria-label="Reading with ${first(k)}">
          <h2>Reading with ${first(k)}</h2>
          <p class="muted small">${at ? `${first(k)} has got to chapter ${at} of ${list.length}.` : `${first(k)} has not started this book yet.`}</p>
          <div class="actions">${together ? `<span class="pill ok">You read this together on ${dateStr(together.at)}</span>` : `<button class="btn small" data-action="together" data-child="${k.id}" data-ch="${c.id}">We read this chapter together</button>`}</div>
          ${voice
            ? `<p><b>Your recording for ${first(k)}</b></p><audio controls preload="none" src="${voice.audio}"></audio><p class="actions"><button class="btn small ghost danger" data-action="delete-voice" data-id="${voice.id}">Delete recording</button></p>`
            : `<p class="small">Record yourself reading this chapter, and ${first(k)} can listen whenever they open it.</p>
               <div class="actions"><button class="btn small ${recording ? 'danger-fill' : 'ghost'}" data-action="record" data-child="${k.id}" data-ch="${c.id}">${recording ? 'Stop and save' : 'Record a reading'}</button>
               <label class="btn small ghost file-btn">Upload a recording<input type="file" accept="audio/*" data-change="voice-file" data-child="${k.id}" data-ch="${c.id}"></label></div>
               <p class="muted small">Up to about 2 minutes. Recordings stay in this browser in the demo.</p>`}
        </section>`;
      })
      .join('');
  }

  // ---------- the book: pages you turn ----------
  let bk = null; // the mounted book: { el, stage, pages, idx, spread, busy, bookId, ch }
  function bookReader(u, b, c, i, ids, tools) {
    const p = readerPrefs;
    return `<article class="reader book-mode${RA.on ? ' ra-on' : ''}${!p.night && p.tint && p.tint !== 'paper' ? ` tint-${p.tint}` : ''}${p.night ? ' night' : ''}${p.font === 'easy' ? ' easy' : ''}${p.spacing === 'wide' ? ' wide' : ''}" style="--reader-size:${p.size}">
      <h1 class="sr" id="book-h1">${esc(c.title)}: ${esc(b.title)}</h1>
      <div class="book-top">
        <p class="eyebrow"><a href="#/book/${b.id}" class="back-link">${isPhone() ? '‹ ' : ''}${esc(b.title)}</a> · <span id="book-where">Chapter ${i + 1} of ${ids.length}</span></p>
        <div class="book-top-tools">${raStartButton(u)}${helperHere(u, 'read') && (b.section === 'kids') === S.isChild(u) ? helperButton(u, b.id, S.isChild(u) ? 'Book friends' : 'Characters') : ''}${tools}</div>
      </div>
      ${childListen(u, c)}
      <div class="book" id="book" data-book="${b.id}" data-start="${c.id}" tabindex="0" role="region" aria-roledescription="book" aria-label="${esc(b.title)}. Use the left and right arrow keys to turn the pages.">
        <div class="book-stage"></div>
        <div class="page measure" aria-hidden="true"><div class="page-head"></div><div class="page-body"></div><div class="page-foot"></div></div>
      </div>
      <div class="book-controls">
        <button class="btn ghost" data-action="page" data-dir="-1" aria-label="Previous page">‹ Previous</button>
        <span id="book-count" class="muted small" aria-live="polite"></span>
        <button class="btn ghost" data-action="page" data-dir="1" aria-label="Next page">Next ›</button>
      </div>
      <p class="muted small book-hint">${isPhone() ? 'Swipe or tap either side to turn the page.' : 'Turn pages with the arrow keys, by clicking either side of the book, or by swiping.'}</p>
      <div id="ra-slot">${raBar()}</div>
      <div id="book-below">${familyPanel(u, b, c)}</div>
    </article>`;
  }

  /** Lay the readable chapters out on pages that fit the page size exactly. */
  function paginate(u, b, measure) {
    const list = S.chaptersFor(u, b.id);
    const body = measure.querySelector('.page-body');
    const pages = [{ title: true, chapterId: list[0]?.id, html: `<div class="title-page"><p class="tp-title">${esc(b.title)}</p><p class="tp-author">${esc(S.user(b.authorId)?.name || '')}</p><svg class="tp-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#mark"/></svg></div>` }];
    let cur = [];
    let curCh = null;
    let starts = false;
    const fits = (html) => {
      body.innerHTML = html;
      return body.scrollHeight <= body.clientHeight + 1;
    };
    const flush = () => {
      if (cur.length) pages.push({ html: cur.join(''), chapterId: curCh, starts });
      cur = [];
      starts = false;
    };
    const para = (tokens, cont, firstPara) => `<p class="${cont ? 'cont' : firstPara ? 'first' : ''}">${esc(tokens.join(' ')).replace(/\n/g, '<br>')}</p>`;
    const add = (html) => {
      if (fits(cur.join('') + html)) cur.push(html);
      else { flush(); cur.push(html); }
    };
    for (const [ci, c] of list.entries()) {
      const has = S.ownsChapter(u.id, c.id);
      flush();
      curCh = c.id;
      starts = true;
      cur.push(`<h2 class="pg-chapter"><span>Chapter ${ci + 1}</span>${esc(c.title)}</h2>`);
      const ps = String(c.content).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
      for (const [j, text] of (has ? ps : ps.slice(0, 1)).entries()) {
        let tokens = text.split(' ');
        let cont = false;
        while (tokens.length) {
          const whole = para(tokens, cont, j === 0);
          if (fits(cur.join('') + whole)) { cur.push(whole); break; }
          // split the paragraph: the most words that still fit on this page
          let lo = 0;
          let hi = tokens.length - 1;
          while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            if (fits(cur.join('') + para(tokens.slice(0, mid), cont, j === 0))) lo = mid;
            else hi = mid - 1;
          }
          if (lo === 0) {
            if (!cur.length) { cur.push(whole); break; } // a page cannot hold even one word: keep going
            flush();
            continue;
          }
          cur.push(para(tokens.slice(0, lo), cont, j === 0));
          tokens = tokens.slice(lo);
          cont = true;
          flush();
        }
      }
      if (!has) {
        add(`<div class="pg-paywall"><p>${paywallText(u, c)}</p><div class="actions">${buyButton('chapter', c.id, 'Buy chapter')}${!S.ownsBook(u.id, b.id) ? buyButton('book', b.id, 'Buy full book') : ''}</div></div>`);
        flush();
        return pages;
      }
    }
    flush();
    // the last page: the end of the book (or of what has come out so far)
    const finished = S.shelfOf(u.id, b.id) === 'finished';
    const more = S.upcomingChapters(b.id).length || b.ongoing;
    pages.push({
      end: true,
      chapterId: list[list.length - 1]?.id,
      html: `<div class="pg-end"><svg class="tp-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#mark"/></svg><p class="pg-end-title">${more ? 'To be continued' : 'The end'}</p>
        ${more ? `<p class="small">More chapters are on the way.${S.follows(u.id, 'book', b.id) ? " We'll tell you when they come out." : ''}</p>${S.follows(u.id, 'book', b.id) ? '' : `<p><button class="btn small" data-action="follow" data-kind="book" data-id="${b.id}">Tell me about new chapters</button></p>`}` : ''}
        ${!finished && !more ? `<p><button class="btn small" data-action="shelf" data-book="${b.id}" data-shelf="finished">I've finished this book</button></p>` : ''}
        ${S.isChild(u) ? `<p class="small">Tell your friends how it felt on the <a href="#/book/${b.id}">book page</a>.</p>` : `<p>${rateInput('book', b.id, 'Rate this book')}</p><p><button class="btn small ghost" data-action="recommend" data-kind="book" data-id="${b.id}">Recommend it</button></p>`}</div>`,
    });
    return pages;
  }

  function pageHtml(i) {
    const pg = bk.pages[i];
    if (!pg) return '<div class="page-body"></div>';
    const b = S.book(bk.bookId);
    const head = pg.title || pg.starts || pg.end ? '' : i % 2 ? esc(S.chapter(pg.chapterId)?.title || '') : esc(b.title);
    return `<div class="page-head">${head}</div><div class="page-body">${pg.html}</div><div class="page-foot">${pg.title ? '' : i}</div>`;
  }
  const sideClass = (i) => (bk.spread ? (i % 2 ? 'right' : 'left') : 'single');

  function drawBook() {
    const st = bk.stage;
    st.innerHTML = bk.spread
      ? `<div class="page left">${pageHtml(bk.idx)}</div><div class="page right">${pageHtml(bk.idx + 1)}</div>`
      : `<div class="page single">${pageHtml(bk.idx)}</div>`;
    afterTurn();
    raOnPage();
  }

  function mountBook(el) {
    const u = S.me();
    const bookId = el.dataset.book;
    const startCh = el.dataset.start;
    const keep = bk && bk.bookId === bookId ? bk : null;
    const W = el.clientWidth;
    const spread = W >= 860;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const ph = isPhone()
      ? Math.round(Math.max(380, window.innerHeight - Math.min(top, 170) - 86))
      : Math.round(Math.max(420, Math.min(window.innerHeight - 210, spread ? 700 : 640)));
    const pw = Math.round(Math.min(spread ? W / 2 : W, ph * (spread ? 0.72 : 0.7)));
    el.style.setProperty('--pw', `${pw}px`);
    el.style.setProperty('--ph', `${ph}px`);
    el.style.setProperty('--n', spread ? 2 : 1);
    const measure = el.querySelector('.measure');
    const build = () => {
      const pages = paginate(u, S.book(bookId), measure);
      let idx = pages.findIndex((pg) => pg.chapterId === startCh && (pg.starts || pg.title));
      if (startCh === pages[1]?.chapterId) idx = spread ? 0 : 1; // first chapter: open on the title page spread
      if (keep && keep.pages.length === pages.length && keep.spread === spread) idx = keep.idx; // same book after a refresh: stay on the page
      if (idx < 0) idx = 0;
      if (spread) idx -= idx % 2;
      bk = { el, stage: el.querySelector('.book-stage'), pages, idx, spread, busy: false, bookId, ch: startCh, pw };
      drawBook();
    };
    build();
    // fonts can arrive after the first layout: lay the pages out again when they do
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => bk && bk.el === el && build());
    // click either side of the book to turn; swipe on touch screens
    const stage = el.querySelector('.book-stage');
    let x0 = null;
    stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    stage.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (e.target.closest('a, button, input, label, summary, audio, select')) return;
      if (String(window.getSelection?.() || '').trim()) return; // selecting words, not turning
      if (Math.abs(dx) > 40) return turnPage(dx < 0 ? 1 : -1);
      const r = stage.getBoundingClientRect();
      turnPage(e.clientX < r.left + r.width / 2 ? -1 : 1);
    });
  }

  function turnPage(dir) {
    if (!bk || bk.busy) return;
    const step = bk.spread ? 2 : 1;
    const target = bk.idx + dir * step;
    if (target < 0 || target >= bk.pages.length) {
      bk.el.classList.remove('bump');
      void bk.el.offsetWidth;
      bk.el.classList.add('bump');
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bk.idx = target;
      return drawBook();
    }
    bk.busy = true;
    const st = bk.stage;
    const leaf = document.createElement('div');
    if (bk.spread) {
      if (dir > 0) {
        leaf.className = 'leaf from-right';
        leaf.innerHTML = `<div class="face front page right">${pageHtml(bk.idx + 1)}</div><div class="face back page left">${pageHtml(target)}</div>`;
        st.querySelector('.page.right').innerHTML = pageHtml(target + 1);
      } else {
        leaf.className = 'leaf from-left';
        leaf.innerHTML = `<div class="face front page left">${pageHtml(bk.idx)}</div><div class="face back page right">${pageHtml(target + 1)}</div>`;
        st.querySelector('.page.left').innerHTML = pageHtml(target);
      }
    } else if (dir > 0) {
      leaf.className = 'leaf single-next';
      leaf.innerHTML = `<div class="face front page single">${pageHtml(bk.idx)}</div><div class="face back page single blank"></div>`;
      st.querySelector('.page.single').innerHTML = pageHtml(target);
    } else {
      leaf.className = 'leaf single-prev';
      leaf.innerHTML = `<div class="face front page single">${pageHtml(target)}</div><div class="face back page single blank"></div>`;
    }
    st.appendChild(leaf);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      bk.idx = target;
      bk.busy = false;
      drawBook();
    };
    requestAnimationFrame(() => requestAnimationFrame(() => leaf.classList.add('turned')));
    leaf.addEventListener('transitionend', finish, { once: true });
    setTimeout(finish, 1000);
  }

  /** After a turn: page count, and keep reading progress on the chapter now open. */
  function afterTurn() {
    const last = Math.min(bk.pages.length - 1, bk.idx + (bk.spread ? 1 : 0));
    const count = document.getElementById('book-count');
    if (count) count.textContent = bk.spread && last > bk.idx ? `Pages ${bk.idx || 'title'}–${last} of ${bk.pages.length - 1}` : `Page ${bk.idx || 'title'} of ${bk.pages.length - 1}`;
    const pg = bk.pages[last].end ? bk.pages[last] : bk.pages[last].chapterId ? bk.pages[last] : bk.pages[bk.idx];
    const chId = pg?.chapterId;
    if (!chId || chId === bk.ch) return;
    bk.ch = chId;
    const u = S.me();
    const b = S.book(bk.bookId);
    const c = S.chapter(chId);
    if (S.ownsChapter(u.id, chId)) S.recordRead(chId);
    history.replaceState(null, '', `#/read/${chId}`);
    const ids = S.chaptersFor(u, b.id).map((x) => x.id);
    const where = document.getElementById('book-where');
    if (where) where.textContent = `Chapter ${ids.indexOf(chId) + 1} of ${ids.length}`;
    const h1 = document.getElementById('book-h1');
    if (h1) h1.textContent = `${c.title}: ${b.title}`;
    const below = document.getElementById('book-below');
    if (below) below.innerHTML = familyPanel(u, b, c);
  }
  // ---------- read aloud ----------
  // The device's own voices read the chapter, a sentence at a time, with the
  // sentence (and, where the voice reports it, the word) highlighted. In book
  // view the pages turn by themselves.
  const RA = { on: false, paused: false, view: null, bookId: null, page: -1, i: 0, segs: [], token: 0, ended: '' };
  const speech = () => window.speechSynthesis;
  const canSpeak = () => !!speech() && typeof window.SpeechSynthesisUtterance === 'function';
  const hl = (name, range) => {
    if (!window.CSS?.highlights || typeof window.Highlight !== 'function') return;
    if (range) CSS.highlights.set(name, new Highlight(range));
    else CSS.highlights.delete(name);
  };
  function raVoices() {
    if (!canSpeak()) return [];
    const all = speech().getVoices() || [];
    const en = all.filter((v) => /^en/i.test(v.lang));
    return (en.length ? en : all).slice().sort((a, b) => (b.lang === 'en-GB') - (a.lang === 'en-GB') || a.name.localeCompare(b.name));
  }
  if (canSpeak()) speech().addEventListener?.('voiceschanged', () => RA.on && raUpdateBar());

  function raStartButton(u) {
    if (!canSpeak() || RA.on) return '';
    const kid = S.isChild(u);
    return `<button class="btn small ra-start${kid ? ' kid' : ''}" data-action="ra-start"><svg class="ra-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>${kid ? 'Read to me' : 'Read aloud'}</button>`;
  }
  function raBar() {
    if (!RA.on) return '';
    const book = RA.view === 'book';
    const rates = [[0.75, 'Slower'], [0.9, 'Gentle'], [1, 'Normal'], [1.2, 'Faster'], [1.5, 'Fast']];
    const voices = raVoices();
    const status = RA.ended || (RA.paused ? 'Paused' : book && bk ? `Reading page ${bk.idx || 'title'}` : 'Reading');
    return `<div class="ra-bar" role="group" aria-label="Read aloud">
      ${book ? '<button class="btn small ghost ra-turn" data-action="page" data-dir="-1" aria-label="Previous page">‹</button>' : ''}
      <button class="btn small ra-play" data-action="ra-toggle" aria-label="${RA.paused || RA.ended ? 'Play' : 'Pause'}">${RA.paused || RA.ended ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" fill="currentColor"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z" fill="currentColor"/></svg>'}</button>
      <span class="ra-status small" aria-live="polite">${status}</span>
      <label class="ra-field"><span class="sr">Speed</span><select data-change="ra-rate">${rates.map(([v, l]) => `<option value="${v}" ${Number(readerPrefs.raRate) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${voices.length > 1 ? `<label class="ra-field ra-voice"><span class="sr">Voice</span><select data-change="ra-voice"><option value="">Default voice</option>${voices.map((v) => `<option value="${esc(v.name)}" ${readerPrefs.raVoice === v.name ? 'selected' : ''}>${esc(v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s+Online.*$/, ''))}</option>`).join('')}</select></label>` : ''}
      ${book ? '<button class="btn small ghost ra-turn" data-action="page" data-dir="1" aria-label="Next page">›</button>' : ''}
      <button class="btn small ghost ra-stop" data-action="ra-stop" aria-label="Stop reading aloud"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    </div>`;
  }
  function raUpdateBar() {
    const slot = document.getElementById('ra-slot');
    if (slot) slot.innerHTML = raBar();
    const art = main.querySelector('.reader');
    art?.classList.toggle('ra-on', RA.on);
    main.querySelectorAll('.ra-start').forEach((b) => { b.hidden = RA.on; });
    if (!RA.on && art && !art.querySelector('.ra-start')) {
      const host = art.querySelector('.book-top-tools, .scroll-tools');
      host?.insertAdjacentHTML('afterbegin', raStartButton(S.me()));
    }
  }

  /** Sentences in an element, each with a Range over the text on screen. */
  function sentencesIn(el, prefix = '') {
    const nodes = [];
    let full = '';
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      if (full && !/\s$/.test(full)) full += ' ';
      nodes.push({ n: w.currentNode, start: full.length });
      full += w.currentNode.data;
    }
    if (!nodes.length) return [];
    const at = (off) => {
      for (const x of nodes) {
        if (off < x.start) return [x.n, 0];
        if (off <= x.start + x.n.data.length) return [x.n, off - x.start];
      }
      const l = nodes[nodes.length - 1].n;
      return [l, l.data.length];
    };
    const mk = (a, b) => {
      try {
        const r = document.createRange();
        r.setStart(...at(a));
        r.setEnd(...at(b));
        return r;
      } catch (e) {
        return null;
      }
    };
    const out = [];
    const re = /[^.!?…]+(?:[.!?…]+["'”’)\]]*)?\s*/g;
    let m;
    while ((m = re.exec(full))) {
      const a = m.index + (m[0].length - m[0].trimStart().length);
      const b = m.index + m[0].trimEnd().length;
      if (b <= a) continue;
      const last = out[out.length - 1];
      // "L. Blake", "Mr. Fox": an initial or a title is not the end of a sentence
      if (last && /(^|\s)([A-Z]|Mr|Mrs|Ms|Dr|St)\.$/.test(last.text)) {
        last.text += full.slice(last.start + last.text.length - last.prefix, b);
        continue;
      }
      out.push({ text: prefix + full.slice(a, b), prefix: prefix.length, start: a, full, mk });
      prefix = '';
    }
    return out;
  }
  /** What to read now: the open pages of the book, or the chapter in scroll view. */
  function raCollect() {
    const roots = RA.view === 'book' && bk ? [...bk.stage.querySelectorAll(':scope > .page .page-body')] : [...main.querySelectorAll('.reader > h1, .reader .prose')];
    const segs = [];
    for (const root of roots) {
      const els = root.matches('h1') ? [root] : [...root.querySelectorAll('.tp-title, .tp-author, h2.pg-chapter span, p, .pg-end-title')];
      for (const el of els) {
        if (el.closest('.pg-paywall, .actions') || el.querySelector('button, input, select')) continue;
        if (el.matches('h2.pg-chapter span')) {
          segs.push(...sentencesIn(el).map((x) => ({ ...x, text: `${x.text}.` })));
          const title = el.nextSibling;
          if (title?.nodeType === 3 && title.data.trim()) {
            const r = document.createRange();
            r.selectNodeContents(title);
            segs.push({ text: title.data.trim(), prefix: 0, start: 0, full: title.data, mk: () => r, range: r });
          }
          continue;
        }
        segs.push(...sentencesIn(el, el.matches('.tp-author') ? 'by ' : ''));
      }
    }
    return segs.map((x) => ({ ...x, range: x.range || x.mk(x.start, x.start + x.text.length - x.prefix) }));
  }
  function raHighlight() {
    const seg = RA.segs[RA.i];
    hl('ra-sentence', RA.on && seg ? seg.range : null);
    hl('ra-word', null);
    if (!seg?.range || RA.view === 'book') return;
    const r = seg.range.getBoundingClientRect();
    if (r.top < 90 || r.bottom > window.innerHeight - 110) {
      const y = window.scrollY + r.top - window.innerHeight / 3;
      window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }
  function raSpeak() {
    const token = ++RA.token;
    speech().cancel();
    if (!RA.on || RA.paused) return;
    const seg = RA.segs[RA.i];
    if (!seg) return raNext();
    raHighlight();
    const ut = new SpeechSynthesisUtterance(seg.text);
    ut.lang = 'en-GB';
    ut.rate = Number(readerPrefs.raRate) || 1;
    const v = raVoices().find((x) => x.name === readerPrefs.raVoice);
    if (v) { ut.voice = v; ut.lang = v.lang; }
    ut.onboundary = (e) => {
      if (token !== RA.token || e.name && e.name !== 'word') return;
      const from = seg.start + e.charIndex - seg.prefix;
      if (from < seg.start) return;
      const len = e.charLength || (seg.full.slice(from).match(/^\S+/) || [''])[0].length;
      hl('ra-word', len ? seg.mk(from, from + len) : null);
    };
    ut.onend = () => {
      if (token !== RA.token) return;
      RA.i += 1;
      raSpeak();
    };
    ut.onerror = (e) => {
      if (token !== RA.token || e.error === 'interrupted' || e.error === 'canceled') return;
      RA.paused = true;
      raUpdateBar();
      toast('Reading aloud stopped. Press play to try again.', 'error');
    };
    speech().speak(ut);
  }
  /** Out of sentences: turn the page, or finish. */
  function raNext() {
    hl('ra-sentence', null);
    hl('ra-word', null);
    if (RA.view === 'book' && bk) {
      const step = bk.spread ? 2 : 1;
      const paywall = bk.stage.querySelector(':scope > .page .pg-paywall');
      if (!paywall && bk.idx + step < bk.pages.length) return turnPage(1); // raOnPage carries on
      RA.ended = paywall ? 'Buy the next chapter to keep listening' : 'The end';
    } else {
      RA.ended = 'End of the chapter';
    }
    RA.paused = true;
    raUpdateBar();
  }
  /** The book has drawn a page: follow it, whether the reader or the voice turned it. */
  function raOnPage() {
    if (!RA.on || RA.view !== 'book' || !bk) return;
    if (RA.bookId !== bk.bookId) return raStop();
    if (bk.idx === RA.page) {
      // the same page drawn again: find the sentence on the new page elements
      RA.segs = raCollect();
      raHighlight();
      return;
    }
    RA.page = bk.idx;
    RA.segs = raCollect();
    RA.i = 0;
    RA.ended = '';
    raUpdateBar();
    raSpeak();
  }
  function raAfterRender(page, id) {
    if (!RA.on) return;
    const c = page === 'read' && S.chapter(id);
    if (!c || c.bookId !== RA.bookId || readerPrefs.view !== RA.view) return raStop();
    if (RA.view === 'scroll') {
      if (c.id !== RA.ch) return raStop();
      RA.segs = raCollect();
      raHighlight();
    }
  }
  function raStart() {
    if (!canSpeak()) return toast('This browser cannot read aloud.', 'error');
    const c = S.chapter(parse().parts[1]);
    Object.assign(RA, { on: true, paused: false, ended: '', view: readerPrefs.view === 'scroll' ? 'scroll' : 'book', bookId: c?.bookId, ch: c?.id, page: bk ? bk.idx : -1, i: 0 });
    RA.segs = raCollect();
    raUpdateBar();
    document.querySelector('#ra-slot .ra-bar')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    raSpeak();
  }
  function raStop() {
    RA.token += 1;
    Object.assign(RA, { on: false, paused: false, ended: '', segs: [], page: -1 });
    if (canSpeak()) speech().cancel();
    hl('ra-sentence', null);
    hl('ra-word', null);
    raUpdateBar();
  }
  function raToggle() {
    if (!RA.on) return raStart();
    if (RA.ended) {
      // finished: start again from the top of the open page
      RA.ended = '';
      RA.paused = false;
      RA.segs = raCollect();
      RA.i = 0;
    } else {
      RA.paused = !RA.paused;
    }
    raUpdateBar();
    if (RA.paused) {
      RA.token += 1;
      speech().cancel(); // resume starts the sentence again, which works in every browser
      hl('ra-word', null);
    } else raSpeak();
  }

  let wasPhone = isPhone();
  window.addEventListener('resize', () => {
    if (isPhone() !== wasPhone) {
      wasPhone = isPhone();
      render();
    }
  });
  // a new window size means a new page size: lay the book out again
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!bk || !document.body.contains(bk.el)) return;
      const spread = bk.el.clientWidth >= 860;
      if (spread !== bk.spread || Math.abs(bk.el.clientWidth - bk.pw * (bk.spread ? 2 : 1)) > 40) {
        bk.el.dataset.start = bk.ch;
        bk = null;
        mountBook(document.getElementById('book'));
      }
    }, 200);
  });

  // ---------- library ----------
  function library() {
    const u = S.me();
    const l = S.lib(u.id);
    const books = Object.values(S.state.books).filter((b) => S.canSeeBook(u, b));
    const ownedBooks = books.filter((b) => b.authorId !== u.id && (l.books.includes(b.id) || (b.price === 0 && S.shelfOf(u.id, b.id))));
    const chapterGroups = {};
    for (const cid of l.chapters) {
      const c = S.chapter(cid);
      if (!c || S.ownsBook(u.id, c.bookId) || !S.canSeeBook(u, S.book(c.bookId))) continue;
      (chapterGroups[c.bookId] ||= []).push(c);
    }
    const tab = ui.libTab;
    const tabs = [...S.SHELVES, 'wishlist'];
    const shelfBooks = l[tab].map(S.book).filter((b) => b && S.canSeeBook(u, b));
    const myReqs = S.isChild(u) ? S.requestsBy(u.id).filter((r) => r.status === 'pending') : [];

    const borrowed = S.borrowedBy(u.id).filter((x) => S.book(x.bookId));
    return `<div class="section-head"><h1>${S.isChild(u) ? 'My books' : 'Your library'}</h1><a class="btn ghost small" href="#/year">Your year in chapters</a></div>
      ${S.isChild(u) ? '' : '<p class="muted">Everything you buy is yours to keep: download any book or chapter as an EPUB and read it in any app.</p>'}
      ${continueStrip(u)}
      ${borrowed.length ? `<section><h2>Borrowed</h2><ul class="owned">${borrowed.map((x) => { const b = S.book(x.bookId); return `<li>${cover(b, 'xs')}<div><a href="#/book/${b.id}"><b>${esc(b.title)}</b></a><div class="muted small">From ${first(S.user(x.from))} until ${dateStr(x.until)}. You can read it here; buy your own copy to download it.</div></div><a class="btn small ghost" href="#/book/${b.id}">Open</a></li>`; }).join('')}</ul></section>` : ''}
      ${myReqs.length ? `<section class="panel soft"><h2>Waiting for a grown-up</h2><ul class="plain">${myReqs.map((r) => `<li>${esc(r.kind === 'book' ? S.book(r.targetId).title : `${S.chapter(r.targetId).title} (chapter)`)} · asked ${ago(r.at)}</li>`).join('')}</ul></section>` : ''}
      <section>
        <div class="tabs" role="tablist">${tabs.map((k) => `<button role="tab" class="tab ${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-action="lib-tab" data-tab="${k}">${SHELF_LABEL[k]} <span class="count">${l[k].length}</span></button>`).join('')}</div>
        ${shelfBooks.length ? `<div class="grid">${shelfBooks.map((b) => bookCard(b)).join('')}</div>` : empty({ pile: 'Your book pile is empty. Add books you want to read next from any book page.', wishlist: 'Your wishlist is empty. Add books you would like as a gift. Your friends can see it.' }[tab] || 'Nothing on this shelf yet.')}
      </section>
      <section><h2>Books you own</h2>
        ${ownedBooks.length ? `<ul class="owned">${ownedBooks.map((b) => `<li>${cover(b, 'xs')}<div><a href="#/book/${b.id}"><b>${esc(b.title)}</b></a><div class="muted small">${esc(S.user(b.authorId).name)} · ${plural(b.chapterIds.length, 'chapter')}</div></div>${downloadButtons('book', b.id)}</li>`).join('')}</ul>` : empty('You have not bought any full books yet.')}
      </section>
      <section><h2>Individual chapters</h2>
        ${Object.keys(chapterGroups).length ? Object.entries(chapterGroups).map(([bid, cs]) => `<div class="chapter-group"><h3><a href="#/book/${bid}">${esc(S.book(bid).title)}</a></h3><ul class="owned">${cs.map((c) => `<li><div><a href="#/read/${c.id}">${esc(c.title)}</a><div class="muted small">Chapter ${S.book(bid).chapterIds.indexOf(c.id) + 1}</div></div>${downloadButtons('chapter', c.id)}</li>`).join('')}</ul></div>`).join('') : empty('Chapters you buy on their own appear here.')}
      </section>`;
  }

  // ---------- profile ----------
  function shelfStrip(viewer, ids, emptyMsg) {
    const bs = ids.map(S.book).filter((b) => b && S.canSeeBook(viewer, b));
    return bs.length ? `<div class="mini-shelf">${bs.map((b) => `<a href="#/book/${b.id}" title="${esc(b.title)}">${cover(b, 'sm')}</a>`).join('')}</div>` : empty(emptyMsg);
  }
  function profile(t) {
    const u = S.me();
    if (!t) return notFound();
    if (!S.canViewProfile(u, t)) return blocked(S.isChild(u) ? "You can only see other young readers' pages." : "Children's profiles are only visible to their own grown-ups and their friends.");
    const own = t.id === u.id;
    const l = S.lib(t.id);
    const st = S.friendStatus(u.id, t.id);
    const ratings = Object.entries(S.state.ratings[t.id] || {})
      .map(([k, n]) => {
        const [kind, id] = [k[0] === 'b' ? 'book' : 'chapter', k.slice(2)];
        const b = S.bookOfTarget(kind, id);
        return b && S.canSeeBook(u, b) ? { kind, id, n, b } : null;
      })
      .filter(Boolean);
    const friends = S.friendsOf(t.id).filter((f) => S.canViewProfile(u, f));
    const kids = own ? S.childrenOf(u.id) : [];
    const authored = S.booksBy(t.id).filter((b) => b.published && S.canSeeBook(u, b));
    const groups = S.groupsOf(t.id).filter((g) => g.members.includes(u.id));
    const parent = S.isChild(t) ? S.user(t.parentId) : null;

    let rel = '';
    if (!own && S.canConnect(u, t)) {
      rel = {
        friends: `<span class="pill ok">Friends</span> <button class="btn ghost small" data-action="unfriend" data-id="${t.id}">Remove friend</button>`,
        outgoing: `<span class="pill">Request sent</span> <button class="btn ghost small" data-action="cancel-request" data-id="${t.id}">Cancel</button>`,
        incoming: `<button class="btn small" data-action="accept" data-id="${t.id}">Accept friend request</button> <button class="btn ghost small" data-action="decline" data-id="${t.id}">Decline</button>`,
        none: `<button class="btn small" data-action="add-friend" data-id="${t.id}">Add friend</button>`,
      }[st];
    } else if (!own && parent?.id === u.id) rel = `<span class="pill">Your child's account</span>`;

    return `<section class="profile-head">
        ${avatar(t, 'xl')}
        <div>
          <h1>${esc(t.name)}</h1>
          <p class="muted">@${esc(t.handle)}${S.isChild(t) ? ' · Young reader' : ''}${t.isAuthor ? ' · Author' : ''} · joined ${new Date(t.joined).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
          <p>${esc(t.bio) || '<span class="muted">No bio yet.</span>'}</p>
          <p class="stats">${S.streakOf(t.id) ? `<span class="streak"><b>${S.streakOf(t.id)}</b>-day reading streak</span>` : ''}<span><b>${l.reading.length}</b> reading</span><span><b>${l.pile.length}</b> in pile</span><span><b>${l.finished.length}</b> finished</span><span><b>${friends.length}</b> friends</span><span><b>${ratings.length}</b> ratings</span></p>
          <div class="actions">${own ? `<button class="btn ghost small" data-action="edit-profile">Edit profile</button><a class="btn ghost small" href="#/year">Your year in chapters</a>` : rel}</div>
        </div>
      </section>
      <div class="cols">
        <div>
          <section><h2>Reading now</h2>${shelfStrip(u, l.reading, 'Not reading anything right now.')}</section>
          <section><h2>Book pile</h2>${shelfStrip(u, l.pile, 'The pile is empty.')}</section>
          <section><h2>Finished</h2>${shelfStrip(u, l.finished, 'Nothing finished yet.')}</section>
          ${(own || st === 'friends' || parent?.id === u.id) && l.wishlist.length ? wishlistSection(u, t, l.wishlist, own) : ''}
          ${authored.length ? `<section><h2>Books by ${first(t)}</h2>${grid(authored)}</section>` : ''}
          <section><h2>Ratings</h2>${ratings.length ? `<ul class="ratings">${ratings.map((x) => `<li><span class="stars">${'★'.repeat(x.n)}<span class="off">${'★'.repeat(5 - x.n)}</span></span> <a href="${x.kind === 'book' ? `#/book/${x.b.id}` : `#/read/${x.id}`}">${esc(x.kind === 'book' ? x.b.title : `${S.chapter(x.id).title}`)}</a>${x.kind === 'chapter' ? ` <span class="muted small">chapter of ${esc(x.b.title)}</span>` : ''}</li>`).join('')}</ul>` : empty('No ratings yet.')}</section>
        </div>
        <aside>
          ${badgePanel(t, own)}
          ${kids.length ? `<section class="panel soft"><h2>Your children</h2><ul class="people">${kids.map((c) => `<li>${personLink(u, c)}<span class="muted small">${S.lib(c.id).reading.length} reading</span></li>`).join('')}</ul><p class="actions"><a class="btn small" href="#/family">Family settings and reading summary</a></p></section>` : ''}
          <section class="panel"><h2>Friends</h2>${friends.length ? `<ul class="people">${friends.map((f) => `<li>${personLink(u, f)}</li>`).join('')}</ul>` : empty('No friends yet.')}</section>
          ${groups.length ? `<section class="panel"><h2>${own ? 'Groups' : 'Groups you share'}</h2><ul class="plain">${groups.map((g) => `<li><a href="#/group/${g.id}">${esc(g.name)}</a> <span class="muted small">${plural(g.members.length, 'member')}</span></li>`).join('')}</ul></section>` : ''}
          ${own ? `<section class="panel"><h2>Share your profile</h2><p class="muted small">Friends can find you as <b>@${esc(t.handle)}</b>.</p></section>` : ''}
        </aside>
      </div>`;
  }

  function wishlistSection(u, t, ids, own) {
    const books = ids.map(S.book).filter((b) => b && S.canSeeBook(u, b));
    if (!books.length) return '';
    return `<section><h2>Wishlist</h2>${own ? '<p class="muted small">Friends can see this and give you books from it.</p>' : ''}<div class="wish-list">${books
      .map((b) => `<div class="wish"><a href="#/book/${b.id}" title="${esc(b.title)}">${cover(b, 'sm')}</a>${!own && S.giftTargets(u, b.id).some((x) => x.id === t.id) && !S.ownsBook(t.id, b.id) ? `<button class="btn small ghost" data-action="gift" data-id="${b.id}" data-to="${t.id}">Give</button>` : ''}</div>`)
      .join('')}</div></section>`;
  }

  function badgePanel(t, own) {
    const all = S.badgesFor(t.id);
    const earned = all.filter((b) => b.earned);
    const next = own ? all.filter((b) => !b.earned && (b.id !== 'top-contributor' || t.isAuthor)) : [];
    return `<section class="panel"><h2>Badges</h2>
      ${earned.length ? `<ul class="badges">${earned.map((b) => `<li title="${esc(b.how)}"><img src="${b.src}" alt=""><span><b>${esc(b.label)}</b><small>${esc(b.how)}</small></span></li>`).join('')}</ul>` : empty(own ? 'Read, rate and recommend books to earn badges.' : 'No badges yet.')}
      ${next.length ? `<details class="badges-next"><summary>${plural(next.length, 'badge')} still to earn</summary><ul class="badges locked">${next.map((b) => `<li><img src="${b.src}" alt=""><span><b>${esc(b.label)}</b><small>${esc(b.how)}</small></span></li>`).join('')}</ul></details>` : ''}
    </section>`;
  }

  // ---------- friends ----------
  function friendCard(viewer, f) {
    const l = S.lib(f.id);
    return `<article class="friend-card">
      <header>${personLink(viewer, f)}</header>
      <h3 class="label">Reading</h3>${shelfStrip(viewer, l.reading, 'Nothing right now.')}
      <h3 class="label">Book pile</h3>${shelfStrip(viewer, l.pile, 'Empty pile.')}
    </article>`;
  }
  function activityLine(viewer, a) {
    const who = S.user(a.userId);
    if (!who) return '';
    let what = '';
    if (a.type === 'shelf') {
      const b = S.book(a.bookId);
      if (!b || !S.canSeeBook(viewer, b)) return '';
      what = `${{ reading: 'started reading', pile: 'added to their pile', finished: 'finished' }[a.shelf]} <a href="#/book/${b.id}">${esc(b.title)}</a>`;
    } else if (a.type === 'rated') {
      const b = S.bookOfTarget(a.kind, a.id);
      if (!b || !S.canSeeBook(viewer, b)) return '';
      what = `rated ${a.kind === 'chapter' ? `the chapter <a href="#/read/${a.id}">${esc(S.chapter(a.id).title)}</a> in` : ''} <a href="#/book/${b.id}">${esc(b.title)}</a> <span class="stars" aria-label="${a.n} out of 5">${'★'.repeat(a.n)}</span>`;
    } else if (a.type === 'reviewed') {
      const b = S.book(a.bookId);
      if (!b || !S.canSeeBook(viewer, b)) return '';
      what = `reviewed <a href="#/book/${b.id}">${esc(b.title)}</a>`;
    } else if (a.type === 'published') {
      const b = S.book(a.bookId);
      if (!b || !b.published || !S.canSeeBook(viewer, b)) return '';
      what = `published <a href="#/book/${b.id}">${esc(b.title)}</a>`;
    } else return '';
    return `<li>${personLink(viewer, who)} ${what} <span class="muted small">${ago(a.at)}</span></li>`;
  }
  function friends() {
    const u = S.me();
    const fr = S.friendsOf(u.id).filter((f) => S.canConnect(u, f));
    const incoming = S.incomingRequests(u.id).map((r) => S.user(r.from)).filter((x) => x && S.canConnect(u, x));
    const outgoing = S.outgoingRequests(u.id).map((r) => S.user(r.to)).filter(Boolean);
    const groups = S.groupsOf(u.id);
    const feed = S.activityOf(fr.map((f) => f.id), 25).map((a) => activityLine(u, a)).filter(Boolean);
    const people = S.discoverPeople(u, ui.peopleQ);

    return `<h1>Friends</h1>
      ${S.isChild(u) ? `<p class="note">You can make friends with other young readers. Grown-ups can't add you.</p>` : ''}
      ${S.isChild(u) && S.pendingFriendshipsOf(u.id).length ? `<section class="panel soft"><h2>Waiting for a grown-up</h2><ul class="people">${S.pendingFriendshipsOf(u.id).map((f) => { const o = S.user(f.a === u.id ? f.b : f.a); return `<li>${personLink(u, o)}<span class="pill wait">Waiting for a grown-up to say yes</span></li>`; }).join('')}</ul></section>` : ''}
      ${incoming.length ? `<section class="panel soft"><h2>Friend requests</h2><ul class="people">${incoming.map((p) => `<li>${personLink(u, p)}<span><button class="btn small" data-action="accept" data-id="${p.id}">Accept</button> <button class="btn ghost small" data-action="decline" data-id="${p.id}">Decline</button></span></li>`).join('')}</ul></section>` : ''}
      <section><h2>What your friends are reading</h2>
        ${fr.length ? `<div class="friend-grid">${fr.map((f) => friendCard(u, f)).join('')}</div>` : empty('Add some friends to see what they are reading and what is in their book pile.')}
      </section>
      <div class="cols">
        <div>
          <section><div class="section-head"><h2>Groups</h2><span class="actions"><button class="btn small" data-action="new-group">New group</button>${S.isChild(u) ? '' : '<button class="btn small ghost" data-action="new-class">Start a class</button>'}</span></div>
            ${groups.length ? `<ul class="groups">${groups.map((g) => `<li>${groupPic(g, 'sm')}<a href="#/group/${g.id}"><b>${esc(g.name)}</b></a><span class="avatars">${g.members.map(S.user).filter(Boolean).map((m) => avatar(m, 'sm')).join('')}</span><span class="muted small">${plural(g.members.length, 'member')}</span></li>`).join('')}</ul>` : empty('Start a group to share reading with a few friends, like a book club.')}
          </section>
          <section><h2>Recent activity</h2>${feed.length ? `<ul class="feed">${feed.join('')}</ul>` : empty('No activity yet.')}</section>
        </div>
        <aside>
          <section class="panel"><h2>Find people</h2>
            <label class="search"><span class="sr">Search people</span><input type="search" placeholder="Name or @handle" value="${esc(ui.peopleQ)}" data-input="people"></label>
            <div id="people-results">${peopleResults(u, people)}</div>
          </section>
          ${outgoing.length ? `<section class="panel"><h2>Sent requests</h2><ul class="people">${outgoing.map((p) => `<li>${personLink(u, p)}<button class="btn ghost small" data-action="cancel-request" data-id="${p.id}">Cancel</button></li>`).join('')}</ul></section>` : ''}
          <section class="panel"><h2>Your friends</h2>${fr.length ? `<ul class="people">${fr.map((f) => `<li>${personLink(u, f)}</li>`).join('')}</ul>` : empty('None yet.')}</section>
        </aside>
      </div>`;
  }
  function peopleResults(u, people) {
    if (!people.length) return empty('Nobody found.');
    return `<ul class="people">${people
      .map((p) => {
        const st = S.friendStatus(u.id, p.id);
        const btn = st === 'outgoing' ? '<span class="pill">Sent</span>' : st === 'incoming' ? `<button class="btn small" data-action="accept" data-id="${p.id}">Accept</button>` : `<button class="btn small" data-action="add-friend" data-id="${p.id}">Add</button>`;
        return `<li>${personLink(u, p)}${btn}</li>`;
      })
      .join('')}</ul>`;
  }

  function groupPage(g) {
    const u = S.me();
    if (!g || (!g.members.includes(u.id) && !S.visitingAuthor(g, u.id))) return notFound();
    const members = g.members.map(S.user).filter(Boolean);
    const owner = g.ownerId === u.id;
    const member = g.members.includes(u.id);
    const isClass = g.kind === 'class';
    const counts = {};
    for (const m of members) for (const bid of S.lib(m.id).pile) counts[bid] = (counts[bid] || 0) + 1;
    const piled = Object.entries(counts)
      .filter(([bid]) => S.canSeeBook(u, S.book(bid)))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const addable = S.friendsOf(u.id).filter((f) => S.canConnect(u, f) && !g.members.includes(f.id));
    const feed = S.activityOf(g.members, 20).map((a) => activityLine(u, a)).filter(Boolean);
    return `<p class="eyebrow"><a href="#/friends">Friends</a> · ${isClass ? 'Class' : 'Group'}</p>
      <div class="section-head"><span class="group-title">${groupPic(g, 'lg')}<h1>${esc(g.name)}</h1></span>
        <span class="actions">${owner ? `<button class="btn ghost small" data-action="group-picture" data-id="${g.id}">Change picture</button><button class="btn ghost small" data-action="rename-group" data-id="${g.id}">Rename</button><button class="btn ghost small danger" data-action="delete-group" data-id="${g.id}">${S.isChild(u) ? 'Close this group' : isClass ? 'Close class' : 'Delete group'}</button>` : member && !isClass ? `<button class="btn ghost small" data-action="leave-group" data-id="${g.id}">Leave group</button>` : ''}</span></div>
      <p class="muted">${isClass ? `${plural(members.length - 1, 'pupil')} · teacher ${esc(S.user(g.ownerId)?.name || '')}` : `${plural(members.length, 'member')} · started by ${esc(S.user(g.ownerId)?.name || '')}`}</p>
      ${!member ? `<p class="note">You're visiting as the author. Members can see your posts in the discussion below.</p>` : ''}
      ${isClass && owner ? `<p class="note">Class code <b class="code">${esc(g.code)}</b>. Parents add their child from their Family page with this code. Pupils post reactions; only you can write notes.</p>` : ''}
      ${planSection(g, u)}
      ${isClass || !member ? '' : `
${piled.length ? `<section><h2>Most piled in this group</h2><div class="grid">${piled.map(([bid, n]) => bookCard(S.book(bid), `<span class="pill">${n} in pile</span>`)).join('')}</div></section>` : ''}
      <section><h2>Members' reading and book piles</h2><div class="friend-grid">${members
        .map((m) => friendCard(u, m).replace('</header>', `${owner && m.id !== u.id ? `<button class="btn ghost small" data-action="remove-member" data-group="${g.id}" data-id="${m.id}">Remove</button>` : ''}</header>`))
        .join('')}</div></section>
      ${owner ? `<section class="panel"><h2>Add friends to the group</h2>${addable.length ? `<ul class="people">${addable.map((f) => `<li>${personLink(u, f)}<button class="btn small" data-action="add-member" data-group="${g.id}" data-id="${f.id}">Add</button></li>`).join('')}</ul>` : empty('All your friends are already in this group.')}</section>` : ''}
      <section><h2>Group activity</h2>${feed.length ? `<ul class="feed">${feed.join('')}</ul>` : empty('No activity yet.')}</section>`}
      ${isClass && owner ? `<section class="panel"><h2>Pupils</h2><ul class="people">${members.filter((m) => m.id !== u.id).map((m) => `<li>${personLink(u, m)}<button class="btn small ghost" data-action="remove-pupil" data-group="${g.id}" data-id="${m.id}">Remove</button></li>`).join('')}</ul></section>` : ''}`;
  }

  function planSection(g, u) {
    const owner = g.ownerId === u.id;
    if (!g.plan || !S.book(g.plan.bookId))
      return owner
        ? `<section class="panel soft"><h2>Reading plan</h2><p>Pick a book for the group and a date for each chapter. Everyone can see where the others are, and each chapter gets its own discussion.</p><button class="btn small" data-action="plan" data-id="${g.id}">Set a reading plan</button></section>`
        : '';
    const b = S.book(g.plan.bookId);
    const sched = g.plan.schedule.filter((x) => S.chapter(x.chapterId));
    const prog = S.planProgress(g.id);
    const visitor = !g.members.includes(u.id);
    const mine = visitor ? sched.length : prog.find((p) => p.user.id === u.id)?.upTo || 0;
    const child = S.isChild(u);
    const visit = (g.visits || []).find((v) => v.bookId === b.id && v.status !== 'declined');
    const visitBlock = visit
      ? `<p class="note">${visit.status === 'accepted' ? `<b>${esc(S.user(visit.authorId).name)}</b> is visiting this group. Q&amp;A on ${new Date(visit.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}; post your questions in the discussion.` : `You invited ${esc(S.user(visit.authorId).name)} for ${dateStr(visit.at)}. Waiting for a reply.`}</p>`
      : owner && !S.hasChildren(g) && b.authorId !== u.id
        ? `<p class="actions"><button class="btn small ghost" data-action="invite-author" data-id="${g.id}">Invite ${esc(S.user(b.authorId).name)} to a Q&amp;A</button></p>`
        : '';
    const t = Date.now();
    let current = sched.findIndex((x) => x.due >= t);
    if (current < 0) current = sched.length - 1;
    const expected = sched.filter((x) => x.due < t).length;
    const schedule = `<ol class="plan">${sched.map((x, i) => `<li class="${i === current ? 'now' : ''}${x.due < t ? ' past' : ''}"><span class="ch-num">${i + 1}</span><div><b>${esc(S.chapter(x.chapterId).title)}</b><small>Read by ${dateStr(x.due)}, ${dueStr(x.due)}</small></div></li>`).join('')}</ol>`;
    const people = `<ul class="plan-people">${prog
      .map((p) => {
        const state = p.upTo >= sched.length ? ['Finished', 'ok'] : p.upTo >= expected ? ['On track', 'ok'] : ['Catching up', 'wait'];
        return `<li>${avatar(p.user, 'sm')}<span class="pp-name">${first(p.user)}</span><span class="progress" role="img" aria-label="Read ${p.upTo} of ${sched.length} chapters"><i style="width:${Math.round((p.upTo / sched.length) * 100)}%"></i></span><span class="pill tiny ${state[1]}">${state[0]}</span></li>`;
      })
      .join('')}</ul>`;
    const postItem = (p) => {
      const who = S.user(p.userId);
      const tag = p.author ? ' <span class="pill tiny ok">Author</span>' : g.kind === 'class' && p.userId === g.ownerId ? ' <span class="pill tiny ok">Teacher</span>' : '';
      return `<li>${avatar(who, 'sm')}<div><p class="review-head"><b>${p.author || (g.kind === 'class' && p.userId === g.ownerId) ? esc(who.name) : first(who)}</b>${tag} <span class="muted small">${ago(p.at)}</span></p>${p.reaction ? `<p class="reaction">${esc(S.REACTIONS[p.reaction])}</p>` : `<p>${esc(p.text)}</p>`}</div></li>`;
    };
    const postForm = (x) =>
      child
        ? `<form class="post-form" data-form="post" data-group="${g.id}" data-chapter="${x.chapterId}"><p class="muted small">Tell the group how this chapter felt:</p><div class="chips">${Object.entries(S.REACTIONS).map(([k, l]) => `<button class="chip" name="reaction" value="${k}">${esc(l)}</button>`).join('')}</div></form>`
        : `<form class="form post-form" data-form="post" data-group="${g.id}" data-chapter="${x.chapterId}"><label><span class="sr">Your comment</span><textarea name="text" rows="2" maxlength="1000" placeholder="Share a thought about this chapter"></textarea></label><div class="actions"><button class="btn small">Post</button></div></form>`;
    const discussion = sched
      .map((x, i) => {
        const posts = (g.posts || []).filter((p) => p.chapterId === x.chapterId);
        const locked = i + 1 > mine;
        return `<details class="discussion" ${i === Math.max(0, Math.min(mine, sched.length) - 1) ? 'open' : ''}><summary><span>Chapter ${i + 1}: ${esc(S.chapter(x.chapterId).title)}</span><span class="muted small">${plural(posts.length, 'post')}${locked ? ' · hidden until you read it' : ''}</span></summary>
          ${locked ? `<p class="muted small">To avoid spoilers, posts about this chapter appear once you have read it. <a href="#/read/${x.chapterId}">Read chapter ${i + 1}</a></p>` : `${posts.length ? `<ul class="posts">${posts.map(postItem).join('')}</ul>` : `<p class="muted small">No posts yet.</p>`}${postForm(x)}`}
        </details>`;
      })
      .join('');
    return `<section class="panel plan-panel">
      <div class="section-head"><h2>Reading plan</h2>${owner ? `<span class="actions"><button class="btn ghost small" data-action="plan" data-id="${g.id}">Change plan</button><button class="btn ghost small" data-action="clear-plan" data-id="${g.id}">Remove plan</button></span>` : ''}</div>
      <div class="plan-book"><a href="#/book/${b.id}">${cover(b, 'sm')}</a><div><h3><a href="#/book/${b.id}">${esc(b.title)}</a></h3><p class="muted small">by ${esc(S.user(b.authorId).name)} · ${plural(sched.length, 'chapter')}</p>
        ${visitor ? '' : mine < sched.length ? `<a class="btn small" href="#/read/${sched[mine].chapterId}">${mine ? `Read chapter ${mine + 1}` : 'Start reading'}</a>` : '<span class="pill ok">You have finished</span>'}</div></div>
      ${visitBlock}
      <div class="plan-grid"><div><h3 class="label">Schedule</h3>${schedule}</div><div><h3 class="label">Where everyone is</h3>${people}</div></div>
      <h3 class="label">Discussion</h3>${discussion}
    </section>`;
  }

  // ---------- inbox ----------
  function inboxPage() {
    const u = S.me();
    const recs = S.inbox(u.id).filter((r) => S.canSeeBook(u, S.bookOfTarget(r.kind, r.targetId)));
    const sent = S.sent(u.id);
    const reqs = S.requestsFor(u.id);
    const pending = reqs.filter((r) => r.status === 'pending');
    const itemName = (kind, id) => (kind === 'book' ? S.book(id)?.title : `${S.chapter(id)?.title} (chapter of ${S.book(S.chapter(id)?.bookId)?.title})`);
    const recItem = (r, dir) => {
      const other = S.user(dir === 'in' ? r.from : r.to);
      const b = S.bookOfTarget(r.kind, r.targetId);
      const href = r.kind === 'chapter' ? `#/read/${r.targetId}` : `#/book/${b.id}`;
      return `<li class="${dir === 'in' && !r.read ? 'unread' : ''}">${cover(b, 'xs')}<div>
        <p>${dir === 'in' ? `${personLink(u, other)} recommended` : `You recommended`} <a href="${href}" data-action="open-rec" data-rec="${r.id}"><b>${esc(itemName(r.kind, r.targetId))}</b></a>${dir === 'out' ? ` to ${personLink(u, other)}` : ''}</p>
        ${r.note ? `<q>${esc(r.note)}</q>` : ''}<p class="muted small">${ago(r.at)}</p></div>
        ${dir === 'in' && !r.read ? `<button class="btn ghost small" data-action="mark-read" data-rec="${r.id}">Mark read</button>` : ''}</li>`;
    };
    const notes = S.notificationsFor(u.id).map((n) => notificationItem(u, n)).filter(Boolean);
    const unreadNotes = S.notificationsFor(u.id).some((n) => !n.read);
    const fas = S.friendApprovalsFor(u.id);
    return `<h1>Inbox</h1>
      ${notes.length ? `<section><div class="section-head"><h2>Updates</h2>${unreadNotes ? '<button class="btn ghost small" data-action="notifs-read">Mark all as read</button>' : ''}</div><ul class="recs">${notes.join('')}</ul></section>` : ''}
      ${fas.length ? `<section class="panel soft"><h2>Friendship requests for your children</h2><ul class="requests">${fas
        .map((f) => {
          const pair = [S.user(f.a), S.user(f.b)];
          const mineC = pair.find((c) => S.caresFor(u.id, c)) || pair[0];
          const other = pair.find((c) => c !== mineC) || pair[1];
          return `<li>${avatar(mineC, 'sm')}<div><b>${esc(mineC.name)}</b> and <b>${esc(other.name)}</b> would like to be friends.<div class="muted small">${esc(other.name)} is ${esc(S.user(other.parentId)?.name || 'another family')}'s child · ${ago(f.at)}</div></div><span class="actions"><button class="btn small" data-action="friend-ok" data-id="${f.id}">Allow</button><button class="btn ghost small" data-action="friend-no" data-id="${f.id}">Not now</button></span></li>`;
        })
        .join('')}</ul></section>` : ''}
      ${!S.isChild(u) && reqs.length ? `<section class="panel soft"><h2>Requests from your children</h2>
        ${pending.length ? `<ul class="requests">${pending.map((r) => `<li>${avatar(S.user(r.childId), 'sm')}<div><b>${esc(S.user(r.childId).name)}</b> would like <a href="${r.kind === 'book' ? `#/book/${r.targetId}` : `#/read/${r.targetId}`}">${esc(itemName(r.kind, r.targetId))}</a> · ${money(S.quote(r.kind, r.targetId, null, r.childId).price)}<div class="muted small">${S.bookOfTarget(r.kind, r.targetId)?.ageBand ? `${esc(S.AGE_BANDS[S.bookOfTarget(r.kind, r.targetId).ageBand])} · ` : ''}Checked by the Bookpile team · ${ago(r.at)}</div></div><span class="actions"><button class="btn small" data-action="approve" data-req="${r.id}">Buy it for them</button><button class="btn ghost small" data-action="deny" data-req="${r.id}">Not now</button></span></li>`).join('')}</ul>` : empty('No requests waiting.')}
        ${reqs.length > pending.length ? `<details><summary>Earlier requests</summary><ul class="plain">${reqs.filter((r) => r.status !== 'pending').map((r) => `<li>${esc(S.user(r.childId).name)}: ${esc(itemName(r.kind, r.targetId))} · ${r.status}</li>`).join('')}</ul></details>` : ''}
      </section>` : ''}
      <section><h2>Recommended to you</h2>${recs.length ? `<ul class="recs">${recs.map((r) => recItem(r, 'in')).join('')}</ul>` : empty('When friends recommend a book or chapter, it shows up here.')}</section>
      <section><h2>You recommended</h2>${sent.length ? `<ul class="recs">${sent.map((r) => recItem(r, 'out')).join('')}</ul>` : empty('Recommend a book or chapter from its page.')}</section>`;
  }

  function notificationItem(u, n) {
    const b = S.book(n.bookId);
    const g = n.groupId ? S.group(n.groupId) : null;
    if (!b && !g) return '';
    const bookLink = b ? `<a href="#/book/${b.id}"><b>${esc(b.title)}</b></a>` : '';
    let text;
    if (n.type === 'chapter') text = `New chapter of ${bookLink}: <a href="#/read/${n.chapterId}">${esc(S.chapter(n.chapterId)?.title || '')}</a>`;
    else if (n.type === 'gift') text = `${personLink(u, S.user(n.from), false)} gave you ${bookLink}${n.note ? `<q>${esc(n.note)}</q>` : ''}`;
    else if (n.type === 'loan') text = `${personLink(u, S.user(n.from), false)} lent you ${bookLink} until ${dateStr(n.until)}. You can read it in your library.`;
    else if (n.type === 'carer') text = `${first(S.user(n.from))} added you as one of ${esc(S.user(n.childId)?.name || 'a young reader')}'s grown-ups. You'll find them on your <a href="#/family">Family page</a>.`;
    else if (n.type === 'voice') text = `${first(S.user(n.from))} recorded themselves reading <a href="#/read/${n.chapterId}">${esc(S.chapter(n.chapterId)?.title || 'a chapter')}</a> for you.`;
    else if (n.type === 'review-approved') text = `${bookLink} was approved and is now in the children's section.`;
    else if (n.type === 'review-changes') text = `The Bookpile team asked for changes to <a href="#/author/book/${b.id}"><b>${esc(b.title)}</b></a>${n.note ? `<q>${esc(n.note)}</q>` : ''}`;
    else if (n.type === 'visit-invite') {
      const v = g?.visits?.find((x) => x.id === n.visitId);
      text = `${esc(S.user(n.from)?.name || '')} invited you to visit <b>${esc(g?.name || 'a book club')}</b> to talk about ${bookLink} on ${dateStr(n.at)}.${v?.status === 'invited' ? `<span class="actions"><button class="btn small" data-action="visit-yes" data-group="${g.id}" data-id="${v.id}">Accept</button><button class="btn small ghost" data-action="visit-no" data-group="${g.id}" data-id="${v.id}">Decline</button></span>` : v ? ` <span class="pill tiny">${v.status === 'accepted' ? 'Accepted' : 'Declined'}</span>${v.status === 'accepted' ? ` <a href="#/group/${g.id}">Open the group</a>` : ''}` : ''}`;
    } else if (n.type === 'visit-answer') text = `${esc(S.user(n.from)?.name || '')} ${n.yes ? 'accepted' : 'declined'} your invitation to visit <a href="#/group/${n.groupId}"><b>${esc(g?.name || '')}</b></a>${n.yes ? ` on ${dateStr(n.at)}` : ''}.`;
    else if (n.type === 'class-joined') text = `${esc(S.user(n.childId)?.name || 'A pupil')} joined <a href="#/group/${g.id}"><b>${esc(g.name)}</b></a>.`;
    else return '';
    return `<li class="${n.read ? '' : 'unread'}">${b ? cover(b, 'xs') : groupPic(g, 'sm')}<div><p>${text}</p><p class="muted small">${ago(n.at)}</p></div></li>`;
  }

  // ---------- family (for parents) ----------
  function familyPage() {
    const u = S.me();
    if (S.isChild(u)) return blocked();
    const kids = S.childrenOf(u.id);
    const addForm = `<section class="panel"><h2>Add a young reader</h2><p class="muted small">They sign in with your email, their picture and a PIN. They only see the children's section.</p>
      <form class="form" data-form="add-child"><div class="row"><label>Their name<input name="name" required maxlength="40" autocomplete="off"></label>
      <label>Age band<select name="ageBand"><option value="">Any age</option>${Object.entries(S.AGE_BANDS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
      <label>PIN<input name="pin" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="4 numbers"></label></div>
      <div class="actions"><button class="btn small">Add young reader</button></div></form></section>`;
    if (!kids.length) return `<h1>Family</h1>${addForm}`;
    return `<h1>Family</h1><p class="muted">Settings and a reading summary for each of your children.</p>
      <div class="family">${kids
        .map((c) => {
          const w = S.weekSummary(c.id);
          const left = S.allowanceLeft(c.id);
          const reqs = S.requestsFor(u.id).filter((r) => r.childId === c.id && r.status === 'pending').length;
          const fas = S.friendApprovalsFor(u.id).filter((f) => f.a === c.id || f.b === c.id).length;

          return `<article class="panel family-card">
            <header class="family-head">${avatar(c)}<div><h2><a href="#/profile/${c.id}">${esc(c.name)}</a></h2><p class="muted small">${c.ageBand ? esc(S.AGE_BANDS[c.ageBand]) : 'Any age'}</p></div></header>
            <h3>The last 7 days</h3>
            <div class="kpis small">
              <div><span>Chapters read</span><b>${w.chapters}</b></div>
              <div><span>Days reading</span><b>${w.days}</b><small>of 7</small></div>
              <div><span>Streak</span><b>${w.streak}</b><small>${w.streak === 1 ? 'day' : 'days'}</small></div>
              <div><span>Books finished</span><b>${w.finished.length}</b></div>
            </div>
            ${w.books.length ? `<div class="mini-shelf">${w.books.map((b) => `<a href="#/book/${b.id}" title="${esc(b.title)}">${cover(b, 'sm')}</a>`).join('')}</div>` : `<p class="muted small">${esc(c.name)} has not read anything this week.</p>`}
            ${reqs ? `<h3>Waiting for you</h3><ul class="requests">${S.requestsFor(u.id).filter((r) => r.childId === c.id && r.status === 'pending').map((r) => { const b = S.bookOfTarget(r.kind, r.targetId); return `<li>${cover(b, 'xs')}<div><b>${esc(r.kind === 'book' ? b.title : S.chapter(r.targetId).title)}</b><div class="muted small">${r.kind === 'chapter' ? `Chapter of ${esc(b.title)} · ` : ''}${b.ageBand ? `${esc(S.AGE_BANDS[b.ageBand])} · ` : ''}${money(S.quote(r.kind, r.targetId, null, c.id).price)}</div></div><span class="actions"><button class="btn small" data-action="approve" data-req="${r.id}">Buy it for ${first(c)}</button><button class="btn ghost small" data-action="deny" data-req="${r.id}">Not now</button></span></li>`; }).join('')}</ul>` : ''}
            ${fas ? `<p class="note">${plural(fas, 'friendship request')} waiting in your <a href="#/inbox">inbox</a>.</p>` : ''}
            <h3>Classes</h3>
            ${S.groupsOf(c.id).filter((g) => g.kind === 'class').map((g) => `<p>${groupPic(g, 'sm')} <a href="#/group/${g.id}"><b>${esc(g.name)}</b></a> <span class="muted small">with ${esc(S.user(g.ownerId).name)}</span> <button class="btn small ghost" data-action="leave-class" data-child="${c.id}" data-group="${g.id}">Take ${first(c)} out</button></p>`).join('') || `<p class="muted small">${first(c)} is not in a class yet.</p>`}
            <form class="form inline-form" data-form="join-class" data-child="${c.id}"><label>Class code from the teacher<input name="code" maxlength="8" autocapitalize="characters" placeholder="e.g. OAK123"></label><button class="btn small ghost">Join class</button></form>
            <h3>${first(c)}'s grown-ups</h3>
            <ul class="carers">${S.carersOf(c).map((id) => { const a = S.user(id); return a ? `<li>${avatar(a, 'sm')} <b>${esc(a.name)}</b>${id === u.id ? ' <span class="muted small">(you)</span>' : ''}${id === c.parentId ? ' <span class="muted small">set up the account</span>' : `<button class="btn small ghost" data-action="remove-carer" data-child="${c.id}" data-id="${id}">Remove</button>`}</li>` : ''; }).join('')}</ul>
            <p class="muted small">Grown-ups here can approve books and friends, change settings and read together with ${first(c)}. Add another parent, a grandparent or a carer who has a Bookpile account.</p>
            <form class="form inline-form" data-form="add-carer" data-child="${c.id}"><label>Their email<input name="email" type="email" required autocomplete="off" placeholder="name@example.com"></label><button class="btn small ghost">Add a grown-up</button></form>
            <h3>Settings</h3>
            <form class="form" data-form="child-settings" data-child="${c.id}">
              <div class="row">
                <label>Pocket money each month (£)<input type="number" name="allowance" min="0" max="50" step="0.5" value="${(c.allowance || 0).toFixed(2)}"><small>${c.allowance ? `£${left.toFixed(2)} left this month. Books within this are bought straight away; anything more comes to you to approve.` : 'At £0, every book comes to you to approve.'}</small></label>
                <label>Age band<select name="ageBand"><option value="">Any age</option>${Object.entries(S.AGE_BANDS).map(([k, l]) => `<option value="${k}" ${c.ageBand === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><small>Sets the shelves ${esc(c.name)} sees first.</small></label>
              </div>
              <label>New PIN <small>Optional. ${first(c)} signs in with your email, their picture and a 4-number PIN.</small><input name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="4 numbers"></label>
              <label class="radio"><input type="checkbox" name="approveFriends" ${c.approveFriends !== false ? 'checked' : ''}> Ask me before ${esc(c.name)} makes a new friend</label>
              <label class="radio"><input type="checkbox" name="helperOn" ${c.helperOn ? 'checked' : ''}> Let ${esc(c.name)} chat with an AI book friend <small>A character from one of ${first(c)}'s books, run by Claude. It is told to be gentle and age-appropriate, to know the story only as far as ${first(c)} has read, and to ask for no personal details. You can read every chat below.</small></label>
              ${S.companionsOf(c.id).length ? `<p class="small">Book friends: ${S.companionsOf(c.id).map((x) => `<a href="#/companion/${x.id}">${esc(x.character)}</a>`).join(', ')}</p>` : ''}
              <div class="actions"><button class="btn small">Save settings</button></div>
            </form>
          </article>`;
        })
        .join('')}</div>${addForm}`;
  }

  // ---------- book companions ----------
  // A character from a book, played by Claude through the viewer's own
  // Claude account (the artifact `sample` capability). Without it (a plain
  // copy of the site) the pages explain what is needed.
  let sampleFn;
  let sampleReady = false;
  (window.claude?.use ? window.claude.use('sample') : Promise.resolve(null))
    .catch(() => null)
    .then((f) => {
      sampleFn = f || null;
      sampleReady = true;
      if (S.signedIn()) render(); // the chat box and "Say hello" switch on, in the page and the side panel
    });
  const chat = { busy: false, ctl: null, id: null, text: '', error: '' };
  const helperName = (u) => (S.isChild(u) ? 'book friend' : 'companion');

  function companionBook(c) {
    if (c.bookId) {
      const b = S.book(c.bookId);
      return { b, title: b?.title || 'a book', author: S.user(b?.authorId)?.name || '' };
    }
    return { b: null, title: c.bookTitle, author: c.bookAuthor };
  }
  function companionFace(c, size = '') {
    const { b } = companionBook(c);
    return `<span class="cp-face ${size}" aria-hidden="true">${b?.image ? `<img src="${esc(b.image)}" alt="">` : `<b>${esc(c.character.slice(0, 1).toUpperCase())}</b>`}</span>`;
  }
  function sampleNote() {
    if (!sampleReady) return '<p class="note">Connecting to Claude…</p>';
    if (sampleFn) return '';
    return `<p class="note">Companions are played by Claude. Open Bookpile inside Claude (the published link) to chat. You can still set one up here.</p>`;
  }

  // A link inside the companion views: a page link, or (in the side panel) a button that changes the panel.
  function cpLink(inPanel, view, extra, label, cls = '') {
    if (!inPanel) {
      const href = view === 'list' ? '#/companion' : view === 'new' ? `#/companion/new${extra.book ? `/${extra.book}` : ''}` : `#/companion/${extra.id}`;
      return `<a class="${cls}" href="${href}">${label}</a>`;
    }
    return `<button type="button" class="${cls || 'linkish'}" data-action="cp-view" data-view="${view}" ${extra.id ? `data-id="${extra.id}"` : ''} ${extra.book ? `data-book="${extra.book}"` : ''}>${label}</button>`;
  }
  /** Companions, those from the book you are looking at first. */
  function companionsPage(inPanel = false, bookId = null) {
    const u = S.me();
    const kid = S.isChild(u);
    if (!S.canUseHelper(u)) return blocked('Ask your grown-up to switch on book friends for you.');
    const all = S.companionsOf(u.id);
    const here = bookId ? all.filter((c) => c.bookId === bookId) : [];
    const rest = all.filter((c) => !here.includes(c));
    const b = bookId && S.book(bookId);
    const bookOk = b && (b.section === 'kids') === kid;
    const welcome = inPanel && ui.drawer.welcome;
    const card = (c) => { const bk_ = companionBook(c); const last = [...c.messages].reverse().find((m) => !m.hidden); return `<li>${inPanel ? `<button type="button" class="cp-card" data-action="cp-view" data-view="chat" data-id="${c.id}">` : `<a class="cp-card" href="#/companion/${c.id}">`}${companionFace(c)}<span><b>${esc(c.character)}</b><span class="muted small">${esc(bk_.title)}</span>${last ? `<span class="cp-last small">${esc(last.content.slice(0, 90))}${last.content.length > 90 ? '…' : ''}</span>` : ''}</span>${inPanel ? '</button>' : '</a>'}</li>`; };
    return `<section class="companions${inPanel ? ' in-panel' : ''}">
      ${welcome ? `<div class="welcome-helper"><p class="eyebrow">Welcome to Bookpile</p><h2>${kid ? 'Meet a book friend' : 'Meet your reading companion'}</h2><p>${kid ? 'Pick a character from one of your books and chat with them about the story. They only know the story as far as you have read.' : 'Choose a character from a book you love and talk to them about what has happened so far, the other characters, or what to read next. They only know the story as far as you have read.'}</p><p>You'll find ${kid ? 'your book friends' : 'your companions'} on every book page, in the reader, and behind the moon button.</p></div>` : ''}
      ${inPanel ? '' : `<h1>${kid ? 'Book friends' : 'Book companions'}</h1><p class="lede">${kid ? 'Chat with a character from one of your books.' : 'Talk with a character from a novel you love. Played by Claude, and kept spoiler-free.'}</p>`}
      ${sampleNote()}
      ${bookOk ? `<h3 class="cp-sub">From ${esc(b.title)}</h3>${here.length ? `<ul class="cp-list">${here.map(card).join('')}</ul>` : ''}<p>${cpLink(inPanel, 'new', { book: b.id }, `${kid ? 'Chat with someone' : 'Talk to a character'} from this book`, 'btn small')}</p>` : ''}
      ${rest.length ? `${bookOk ? `<h3 class="cp-sub">${kid ? 'Your other book friends' : 'Your other companions'}</h3>` : ''}<ul class="cp-list">${rest.map(card).join('')}</ul>` : ''}
      <p>${cpLink(inPanel, 'new', {}, bookOk ? 'Someone from another book' : kid ? 'New book friend' : 'New companion', bookOk ? 'btn small ghost' : 'btn small')}</p>
    </section>`;
  }

  function companionNew(bookId, inPanel = false) {
    const u = S.me();
    const kid = S.isChild(u);
    if (!S.canUseHelper(u)) return blocked('Ask your grown-up to switch on book friends for you.');
    const books = Object.values(S.state.books).filter((b) => b.published && S.canSeeBook(u, b) && (b.section === 'kids') === kid)
      .map((b) => ({ b, upTo: S.readUpTo(u.id, b.id) }))
      .sort((x, y) => y.upTo - x.upTo || x.b.title.localeCompare(y.b.title));
    const chosen = ui.cpBook || bookId || books.find((x) => x.upTo >= 0)?.b.id || books[0]?.b.id;
    const other = !kid && ui.cpOther;
    const upTo = chosen ? S.readUpTo(u.id, chosen) : -1;
    const sugg = ui.cpSuggest?.bookId === chosen ? ui.cpSuggest : null;
    return `<section class="companions narrow${inPanel ? ' in-panel' : ''}">
      ${inPanel ? '' : `<p class="eyebrow"><a href="#/companion">${kid ? 'Book friends' : 'Companions'}</a></p><h1>${kid ? 'Choose a book friend' : 'New companion'}</h1>`}
      ${sampleNote()}
      <form class="form${inPanel ? '' : ' panel'}" data-form="companion">
        ${kid ? '' : `<div class="seg" role="group" aria-label="Where the character is from"><button type="button" class="chip ${other ? '' : 'on'}" data-action="cp-source" data-other="" aria-pressed="${!other}">A book on Bookpile</button><button type="button" class="chip ${other ? 'on' : ''}" data-action="cp-source" data-other="1" aria-pressed="${!!other}">Another novel</button></div>`}
        ${other ? `<label>Novel<input name="bookTitle" required maxlength="100" placeholder="e.g. Jane Eyre"></label><label>Author <small>optional</small><input name="bookAuthor" maxlength="80"></label>
          <label>How far have you read? <small>So they don't spoil what comes next</small><input name="progress" maxlength="100" placeholder="e.g. Halfway, chapter 20, or finished"></label>`
        : `<label>Book<select name="bookId" data-change="cp-book">${books.map(({ b, upTo: n }) => `<option value="${b.id}" ${b.id === chosen ? 'selected' : ''}>${esc(b.title)}${n >= 0 ? ` (read to chapter ${n + 1})` : ''}</option>`).join('')}</select>
          <small>${upTo >= 0 ? `They will know the story up to the end of chapter ${upTo + 1}, and nothing after.` : kid ? "You haven't started this one yet, so they will only know how it begins." : "You haven't started this one, so they will only know the opening."}</small></label>`}
        <label>Character<input name="character" required maxlength="60" value="${esc(ui.cpName || '')}" placeholder="${kid ? 'Who do you want to talk to?' : 'e.g. Inspector Nell Archer'}" autocomplete="off"></label>
        ${!other && sampleFn ? `<div class="cp-suggest">${sugg?.list ? sugg.list.map((x) => `<button type="button" class="chip" data-action="cp-pick" data-name="${esc(x.name)}" title="${esc(x.who)}">${esc(x.name)}</button>`).join('') || '<span class="muted small">No named characters yet.</span>' : `<button type="button" class="btn small ghost" data-action="cp-suggest" ${sugg?.busy ? 'disabled' : ''}>${sugg?.busy ? 'Finding characters…' : 'Suggest characters'}</button>`}</div>` : ''}
        ${kid ? '' : `<label>Anything they should know? <small>optional</small><textarea name="about" rows="2" maxlength="400" placeholder="e.g. Be blunt with me. I'm reading it for my book club."></textarea></label>`}
        <div class="actions"><button class="btn">${kid ? 'Say hello' : 'Start talking'}</button>${cpLink(inPanel, 'list', {}, 'Cancel', 'btn ghost')}</div>
      </form>
      <p class="muted small">${kid ? 'Your book friend is a computer playing a character. Your grown-up can read your chats.' : 'Companions are an AI playing a character. Conversations are kept in this browser; what you type is sent to Claude to write the replies.'}</p>
    </section>`;
  }

  /** The text of a Bookpile book, as far as this reader has got. */
  function knownText(u, b) {
    const list = S.chaptersFor(u, b.id);
    const upTo = Math.max(0, S.readUpTo(u.id, b.id));
    const parts = list.slice(0, upTo + 1).map((c, i) => S.ownsChapter(u.id, c.id) || i === 0 ? `Chapter ${i + 1}: ${c.title}\n${S.ownsChapter(u.id, c.id) ? c.content : String(c.content).split(/\n\s*\n/)[0]}` : '');
    const text = parts.filter(Boolean).join('\n\n');
    return { text: text.length > 60000 ? text.slice(-60000) : text, upTo, total: list.length };
  }
  function companionRules(c) {
    const owner = S.user(c.userId);
    const kid = S.isChild(owner);
    const name = callName(owner);
    const { b, title, author } = companionBook(c);
    const lines = [
      `You are ${c.character}, from the book "${title}"${author ? ` by ${author}` : ''}. You are talking with ${name}, a reader on Bookpile, a reading app. Stay in character: speak in ${c.character}'s voice, with their personality, knowledge and way of talking. Talk about the story, your life in it, the other characters, and books.`,
      'You are an AI playing this character. If asked whether you are real or a person, say kindly that you are an AI playing the character.',
    ];
    if (b) {
      const k = knownText(owner, b);
      lines.push(`The reader has read up to the end of chapter ${k.upTo + 1} of ${k.total}. You know the story ONLY as far as the text below. Never reveal, hint at or guess what happens after it, even if asked; say you can't tell yet. If you are a character who has not appeared by then, you may talk about yourself but not about later events.`);
      lines.push(`<book_text>\n${k.text}\n</book_text>`);
    } else {
      lines.push(`Use what you know of this novel. The reader says they have read: "${c.progress || 'not said'}". Do not spoil anything beyond that; if unsure, ask how far they are. Never quote more than a sentence of the book.`);
    }
    const shelf = Object.values(S.state.books).filter((x) => x.published && S.canSeeBook(owner, x) && (x.section === 'kids') === kid && x.id !== c.bookId);
    lines.push(`If ${name} asks what to read next, you may suggest up to 3 books from Bookpile's shelves below, in character, writing each as [[book id]], for example [[${shelf[0]?.id || 'b_fog'}]]. Only use ids from this list:\n${shelf.slice(0, 60).map((x) => `${x.id}: ${x.title} by ${S.user(x.authorId)?.name || ''} (${x.genre || ''})`).join('\n')}`);
    if (kid) {
      lines.push(`${name} is a child${owner.ageBand ? ` (${S.AGE_BANDS[owner.ageBand]})` : ''}. Be warm, gentle and encouraging, with short, simple sentences (2 to 4) and no frightening detail. Keep everything suitable for a young child. Never ask for or remember personal details (full name, school, address, where they are, photos, passwords); if they share any, gently say they don't need to tell you that. Never suggest meeting, never ask them to keep secrets, and never talk about anything a parent would not want. If they say they are hurt, scared, sad or in danger, step out of character and tell them kindly to tell a grown-up they trust right away. Encourage reading and imagination.`);
    } else {
      lines.push('Keep replies conversational: usually under 120 words, unless asked for more. Put actions or gestures in *asterisks* sparingly. If the reader seems in real distress, step out of character and gently suggest someone they could talk to.');
    }
    if (c.about) lines.push(`${name} asked: "${c.about}"`);
    return lines.join('\n\n');
  }
  function formatReply(text) {
    const u = S.me();
    return esc(text)
      .replace(/\[\[\s*([a-z0-9_]+)\s*\]\]/gi, (m, id) => {
        const b = S.book(id);
        return b && S.canSeeBook(u, b) ? `<a href="#/book/${b.id}" class="cp-book">${esc(b.title)}</a>` : '';
      })
      .replace(/\*([^*\n]{1,200})\*/g, '<em>$1</em>')
      .split(/\n{2,}/).map((x) => `<p>${x.replace(/\n/g, '<br>')}</p>`).join('');
  }
  function companionChat(c, inPanel = false) {
    const u = S.me();
    if (!c || !S.canReadCompanion(c.id)) return notFound();
    const own = c.userId === u.id;
    const owner = S.user(c.userId);
    const kid = S.isChild(owner);
    const { b, title } = companionBook(c);
    const msgs = c.messages.filter((m) => !m.hidden);
    const busy = chat.busy && chat.id === c.id;
    const bubble = (m) => `<li class="msg ${m.role === 'assistant' ? 'them' : 'me'}">${m.role === 'assistant' ? companionFace(c, 'xs') : ''}<div class="bubble">${m.role === 'assistant' ? formatReply(m.content) : `<p>${esc(m.content)}</p>`}</div></li>`;
    const upTo = b ? S.readUpTo(c.userId, b.id) : -1;
    return `<section class="cp-chat${kid ? ' kid' : ''}${inPanel ? ' in-panel' : ''}">
      <header class="cp-head">
        ${companionFace(c, inPanel ? '' : 'lg')}
        <div>${inPanel ? '' : `<p class="eyebrow"><a href="#/companion">${kid ? 'Book friends' : 'Companions'}</a></p>`}<${inPanel ? 'h3' : 'h1'} class="cp-name">${esc(c.character)}</${inPanel ? 'h3' : 'h1'}>
        <p class="muted small">${b ? `<a href="#/book/${b.id}">${esc(title)}</a> · knows the story to chapter ${Math.max(0, upTo) + 1}` : `${esc(title)}${c.progress ? ` · you've read: ${esc(c.progress)}` : ''}`}</p></div>
        ${own ? `<details class="account-menu cp-more"><summary class="btn small ghost" aria-label="More options">⋯</summary><div class="menu" role="menu"><button role="menuitem" data-action="cp-reset" data-id="${c.id}">Start the conversation again</button><button role="menuitem" data-action="cp-delete" data-id="${c.id}">Remove ${esc(c.character)}</button></div></details>` : ''}
      </header>
      ${own ? sampleNote() : `<p class="note">You are reading ${esc(owner.name)}'s chat with their book friend.</p>`}
      <ol class="cp-msgs" id="cp-msgs" aria-live="polite">
        ${msgs.map(bubble).join('')}
        ${busy ? `<li class="msg them">${companionFace(c, 'xs')}<div class="bubble" id="cp-live">${chat.text ? formatReply(chat.text) : `<p class="typing" aria-label="${esc(c.character)} is writing"><span></span><span></span><span></span></p>`}</div></li>` : ''}
        ${!busy && chat.error && chat.id === c.id ? `<li class="msg sys"><p class="note">${esc(chat.error)}</p></li>` : ''}
        ${!msgs.length && !busy && !(chat.error && chat.id === c.id) ? `<li class="msg sys"><p class="muted">${own && sampleFn ? `<button class="btn small" data-action="cp-hello" data-id="${c.id}">Say hello to ${esc(c.character)}</button>` : 'No messages yet.'}</p></li>` : ''}
      </ol>
      ${own && sampleFn && !busy ? cpPrompts(c, kid, msgs.length) : ''}
      ${own ? `<form class="cp-compose" data-form="cp-send" data-id="${c.id}">
        <label class="sr" for="cp-input">Message ${esc(c.character)}</label>
        <textarea id="cp-input" name="text" rows="1" maxlength="1500" placeholder="${sampleFn ? (kid ? `Say something to ${esc(c.character)}…` : `Write to ${esc(c.character)}…`) : sampleReady ? 'Chat needs Bookpile opened inside Claude' : 'Connecting to Claude…'}" ${sampleFn ? '' : 'disabled'} enterkeyhint="send">${esc(ui.cpDraft?.[c.id] || '')}</textarea>
        ${busy ? '<button type="button" class="btn ghost" data-action="cp-stop">Stop</button>' : `<button class="btn" ${sampleFn ? '' : 'disabled'}>Send</button>`}
      </form>` : ''}
    </section>`;
  }

  // ---------- the companion panel: beside every page ----------
  // ui.drawer = { open, view: 'list' | 'new' | 'chat', id, book, welcome }
  ui.drawer = { open: false, view: 'list' };
  /** The book the page is about, so the panel can start there. */
  function pageBook() {
    const { parts } = parse();
    if (parts[0] === 'book') return S.book(parts[1])?.id || null;
    if (parts[0] === 'read') return S.chapter(parts[1])?.bookId || null;
    return null;
  }
  function helperHere(u, page) {
    return !!u && S.canUseHelper(u) && S.mode() !== 'author' && page !== 'companion';
  }
  function openHelper(book) {
    const u = S.me();
    const mine = S.companionsOf(u.id).filter((c) => c.bookId === book);
    const fits = book && (S.book(book)?.section === 'kids') === S.isChild(u);
    ui.drawer = mine.length === 1 ? { open: true, view: 'chat', id: mine[0].id, book } : fits && !mine.length ? { open: true, view: 'new', book } : { open: true, view: 'list', book };
    ui.cpBook = null;
    drawHelper();
    setTimeout(() => document.querySelector('#cp-drawer .cp-panel')?.focus(), 30);
    if (ui.drawer.view === 'chat') scrollChat();
  }
  function helperButton(u, book, label) {
    const kid = S.isChild(u);
    return `<button class="btn small ghost cp-open" data-action="cp-open" ${book ? `data-book="${book}"` : ''}>${icon('companion')}<span>${label || (kid ? 'Book friends' : 'Talk to a character')}</span></button>`;
  }
  /** The strip on a book page: who you are talking to from this book. */
  function cpStrip(u, b) {
    if (!S.canUseHelper(u) || S.mode() === 'author' || (b.section === 'kids') !== S.isChild(u)) return '';
    const mine = S.companionsOf(u.id).filter((c) => c.bookId === b.id);
    return `<div class="cp-strip">${mine.map((c) => `<button class="cp-chip" data-action="cp-chat" data-id="${c.id}" data-book="${b.id}">${companionFace(c, 'xs')}<span>${esc(c.character)}</span></button>`).join('')}${helperButton(u, b.id, mine.length ? (S.isChild(u) ? 'Someone new' : 'Someone else') : S.isChild(u) ? 'Chat with a character' : 'Talk to a character')}</div>`;
  }
  function drawHelper() {
    let root = document.getElementById('cp-drawer');
    if (!root) {
      root = document.createElement('div');
      root.id = 'cp-drawer';
      document.body.appendChild(root);
    }
    const u = S.signedIn() ? S.me() : null;
    const page = parse().parts[0] || '';
    document.body.classList.toggle('cp-on', !!(ui.drawer.open && helperHere(u, page)));
    if (!helperHere(u, page)) {
      root.innerHTML = '';
      return;
    }
    const kid = S.isChild(u);
    const d = ui.drawer;
    const c = d.view === 'chat' && S.companion(d.id);
    if (d.view === 'chat' && !c) d.view = 'list';
    const book = d.book || pageBook();
    const title = d.view === 'new' ? (kid ? 'Choose a book friend' : 'New companion') : d.view === 'chat' ? '' : kid ? 'Book friends' : 'Companions';
    const back = d.view !== 'list' ? `<button type="button" class="btn small ghost cp-back" data-action="cp-view" data-view="list" aria-label="All ${kid ? 'book friends' : 'companions'}">‹</button>` : '';
    root.innerHTML = d.open
      ? `<div class="cp-panel" role="dialog" aria-label="${kid ? 'Book friends' : 'Book companions'}" tabindex="-1">
          <div class="cp-panel-top">${back}<p class="cp-panel-title">${title}</p><button type="button" class="btn small ghost" data-action="cp-close" aria-label="Close">✕</button></div>
          <div class="cp-panel-body">${d.view === 'chat' ? companionChat(c, true) : d.view === 'new' ? companionNew(d.book || book, true) : companionsPage(true, book)}</div>
        </div>`
      : page === 'read' || page === 'book' ? '' : `<button class="cp-fab" data-action="cp-open" aria-label="${kid ? 'Book friends' : 'Book companions'}">${icon('companion')}</button>`;
  }

  /** Starters for the chat, chosen for this character and book; ones already asked drop away. */
  function cpPrompts(c, kid, count) {
    const { b, title } = companionBook(c);
    const asked = new Set(c.messages.filter((m) => m.role === 'user').map((m) => m.content));
    const list = (kid
      ? [
          'What do you like doing best?',
          'Who is your best friend in the story?',
          'What was the most exciting part so far?',
          'What would you do if you were me?',
          'Tell me a joke!',
          'What should I read next?',
        ]
      : count < 2
        ? [
            'Tell me about yourself.',
            `What do you make of what's happened so far?`,
            'Who do you trust the most, and who the least?',
            `What do you wish readers understood about you?`,
          ]
        : [
            'What were you thinking in that last chapter?',
            "Is there something you haven't told anyone?",
            `If you could change one thing in ${b ? title : 'the story'}, what would it be?`,
            'What should I read next?',
            'Recap the story so far, without spoilers.',
          ]
    ).filter((q) => !asked.has(q)).slice(0, 4);
    if (!list.length) return '';
    return `<div class="cp-prompts" role="group" aria-label="Suggested questions">${list.map((q) => `<button type="button" class="chip" data-action="cp-prompt" data-id="${c.id}" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`;
  }
  function chatErrorText(code) {
    return ({
      not_granted: 'Claude was not allowed for this page, so the companion cannot reply. You can allow it from the page’s permissions.',
      sampling_disabled: 'Claude is not available on this account.',
      rate_limited: 'Too many messages just now. Wait a little and try again.',
      session_expired: 'Your Claude sign-in has expired. Sign in again, then try again.',
      refused: 'Claude would not answer that. Try saying it another way.',
      empty_completion: 'No reply came back. Try again.',
      prompt_too_large: 'This conversation has grown too long. Start it again from the ⋯ menu.',
    })[code] || 'The reply did not come through. Try again.';
  }
  /** Ask the character for a reply to the conversation so far. */
  async function companionReply(id, userText, hidden) {
    const c = S.companion(id);
    if (!c || !sampleFn || chat.busy) return;
    S.addCompanionMessages(id, [{ role: 'user', content: userText, hidden }]);
    const turns = [{ role: 'user', content: companionRules(c) }, ...S.companion(id).messages.slice(-30).map((m) => ({ role: m.role, content: m.content }))];
    Object.assign(chat, { busy: true, id, text: '', error: '', ctl: new AbortController() });
    render();
    scrollChat();
    try {
      const { text } = await sampleFn(turns, {
        cache: false,
        modelTier: 'quick',
        signal: chat.ctl.signal,
        onText: ({ text: t }) => {
          chat.text = t;
          const live = document.getElementById('cp-live');
          if (live) { live.innerHTML = formatReply(t); scrollChat(); }
        },
      });
      chat.busy = false;
      S.addCompanionMessages(id, [{ role: 'assistant', content: text }]);
    } catch (e) {
      chat.busy = false;
      if (e?.text && e.code !== 'refused') S.addCompanionMessages(id, [{ role: 'assistant', content: `${e.text} …` }]);
      if (e?.code === 'not_granted' || e?.code === 'sampling_disabled') sampleFn = null;
      chat.error = e?.code === 'cancelled' ? '' : chatErrorText(e?.code);
      render();
    }
    scrollChat();
    document.getElementById('cp-input')?.focus();
  }
  function scrollChat() {
    const list = document.getElementById('cp-msgs');
    const last = list?.lastElementChild;
    if (last) last.scrollIntoView({ block: 'end', behavior: 'auto' });
  }
  const HELLO = 'Introduce yourself to me in character, in two or three sentences, then ask me something about the book.';

  // ---------- appearance ----------
  const THEME_KEY = 'bookpile.theme';
  function themePref() {
    try {
      return localStorage.getItem(THEME_KEY) || 'dusk';
    } catch (e) {
      return 'dusk';
    }
  }
  const dayQuery = window.matchMedia('(prefers-color-scheme: light)');
  function applyTheme() {
    const pref = themePref();
    const day = pref === 'day' || (pref === 'auto' && dayQuery.matches);
    document.documentElement.dataset.theme = day ? 'day' : 'dusk';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', day ? '#f4f0e6' : '#262a45');
  }
  dayQuery.addEventListener?.('change', applyTheme);
  applyTheme();

  // ---------- feedback ----------
  // Anyone can send feedback from any page. On the published Claude page each
  // person's feedback goes to shared storage (one document per person) that
  // only the artifact's owner reads. Elsewhere (GitHub Pages, a local file, or
  // a visitor who may not write there) it is kept in this browser, and can be
  // sent on as a GitHub issue.
  const FB_KEY = 'bookpile.feedback';
  const FB_REPO = 'https://github.com/Locksley-uk/bookpile/issues/new';
  const FB_KINDS = [['idea', 'An idea'], ['problem', "Something's wrong"], ['praise', 'I like this'], ['other', 'Something else']];
  const FB_KID_KINDS = [['praise', 'I loved it'], ['problem', 'Something was hard'], ['idea', 'I have an idea'], ['other', 'I got stuck']];
  const FB_MOODS = [[1, '😞', 'Very unhappy'], [2, '🙁', 'Unhappy'], [3, '😐', 'Okay'], [4, '🙂', 'Happy'], [5, '😄', 'Very happy']];
  const fb = { db: null, uid: null, owner: false, ready: false, all: null, unsub: null, timer: null, slow: false, queue: Promise.resolve() };
  (window.claude?.use ? Promise.all([window.claude.use('db'), window.claude.use('user')]) : Promise.resolve([null, null]))
    .catch(() => [null, null])
    .then(async ([db, user]) => {
      fb.db = db || null;
      fb.uid = user ? await user.id() : null;
      fb.owner = user ? !!(await user.isOwner()) : false;
      fb.ready = true;
      if (fb.owner && S.signedIn()) render(); // shows the inbox link
    });
  function fbLocal() {
    try {
      return JSON.parse(localStorage.getItem(FB_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }
  function fbSaveLocal(list) {
    try {
      localStorage.setItem(FB_KEY, JSON.stringify(list.slice(-200)));
    } catch (e) {
      /* private window: nothing kept */
    }
  }
  const fbCanReadAll = (u) => fb.owner || (!!u && S.isAdmin(u));
  function fbContext() {
    const u = S.signedIn() ? S.me() : null;
    const role = !u ? 'signed out' : S.isChild(u) ? 'young reader' : S.mode() === 'author' ? 'author' : S.childrenOf(u.id).length ? 'reader (parent)' : 'reader';
    return { role, account: u ? u.name : '', device: isPhone() ? 'phone' : 'desktop' };
  }
  function feedbackModal() {
    const kid = S.signedIn() && S.isChild(S.me());
    const here = location.hash || '#/';
    const kinds = kid ? FB_KID_KINDS : FB_KINDS;
    openModal(`<form class="form fb-form" novalidate>
      <h2>${kid ? 'Tell us what you think' : 'Send feedback'}</h2>
      <p class="muted small">${kid ? 'Pick a face and what happened. Your grown-up can see this too.' : "What works, what doesn't, what you'd like next. We attach the page you're on and the kind of account you're using, nothing else."}</p>
      <fieldset class="fb-moods"><legend>${kid ? 'How do you feel about Bookpile?' : 'How is Bookpile so far?'}</legend>
        <div class="fb-row">${FB_MOODS.map(([v, face, l]) => `<label class="fb-mood" title="${l}"><input type="radio" name="mood" value="${v}" ${v === 4 ? 'checked' : ''}><span aria-hidden="true">${face}</span><span class="sr">${l}</span></label>`).join('')}</div>
      </fieldset>
      <fieldset class="fb-kinds"><legend>${kid ? 'What happened?' : 'What kind of feedback?'}</legend>
        <div class="fb-row">${kinds.map(([v, l], i) => `<label class="chip-radio"><input type="radio" name="kind" value="${v}" ${i === 0 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      </fieldset>
      ${kid ? '' : `<label>Your feedback<textarea name="text" rows="5" maxlength="2000" required placeholder="e.g. I couldn't find where my downloads go." autofocus></textarea></label>
      <label class="radio"><input type="checkbox" name="withPage" checked> Include the page I'm on <small>(${esc(here)})</small></label>`}
      <div class="actions"><button class="btn">${kid ? 'Send' : 'Send feedback'}</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div>
    </form>`, async (fd, form) => {
      const text = String(fd.get('text') || '').trim();
      if (!kid && text.length < 3) {
        form.querySelector('textarea').setCustomValidity('Write a few words first.');
        form.querySelector('textarea').reportValidity();
        form.querySelector('textarea').addEventListener('input', (e) => e.target.setCustomValidity(''), { once: true });
        return false;
      }
      const kindLabel = (kinds.find(([v]) => v === fd.get('kind')) || kinds[0])[1];
      const item = {
        id: `fb_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        at: Date.now(),
        kind: String(fd.get('kind') || 'other'),
        label: kindLabel,
        mood: Number(fd.get('mood')) || null,
        text: kid ? '' : text.slice(0, 2000),
        page: kid || fd.get('withPage') ? here : '',
        ...fbContext(),
        status: 'new',
      };
      const sent = await fbSend(item);
      fbSaveLocal([...fbLocal(), { ...item, sent }]);
      fbThanks(item, sent);
      return false;
    });
  }
  /** Add an item to this person's document in shared storage. True when it was stored there. */
  function fbSend(item) {
    if (!fb.db || !fb.uid) return Promise.resolve(false);
    const run = async () => {
      const ref = fb.db.doc(`feedback/${fb.uid}`);
      const snap = await ref.get();
      const items = snap.exists && Array.isArray(snap.data().items) ? snap.data().items : [];
      await ref.set({ items: [...items, item].slice(-200), updatedAt: Date.now() });
      return true;
    };
    const attemptRun = () => run().catch(async (e) => {
      if (e?.code === 'unavailable') { await new Promise((r) => setTimeout(r, 600 + Math.random() * 600)); return run().catch(() => false); }
      return false; // not allowed to write here (a visitor from outside), or storage full
    });
    fb.queue = fb.queue.then(attemptRun, attemptRun);
    return fb.queue;
  }
  function fbIssueUrl(item) {
    const title = `Feedback: ${item.label}${item.text ? ` - ${item.text.slice(0, 60)}` : ''}`;
    const body = `${item.text || '(no text)'}\n\n---\nHow it feels: ${item.mood ? FB_MOODS[item.mood - 1][2] : 'not given'}\nPage: ${item.page || 'not included'}\nAccount: ${item.role} on ${item.device}`;
    return `${FB_REPO}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  }
  function fbThanks(item, sent) {
    const kid = item.role === 'young reader';
    modalRoot.querySelector('.modal').innerHTML = `<div class="fb-thanks">
      <p class="fb-big" aria-hidden="true">${item.mood ? FB_MOODS[item.mood - 1][1] : '💛'}</p>
      <h2 id="modal-title">${kid ? 'Thank you!' : 'Thanks for the feedback'}</h2>
      <p>${sent ? 'It has been sent to the Bookpile team.' : kid ? 'We saved it. Thank you for telling us!' : "It's saved in this browser. To make sure the team sees it, you can also post it on GitHub (you'll need a GitHub account)."}</p>
      <div class="actions">${!sent && !kid ? `<a class="btn" href="${fbIssueUrl(item)}" target="_blank" rel="noopener">Post it on GitHub</a>` : ''}<button class="btn ${!sent && !kid ? 'ghost' : ''}" data-action="close-modal">Done</button></div>
    </div>`;
    modalRoot.querySelector('.modal .btn')?.focus();
  }

  /** The owner's inbox (and the Bookpile Team's, for what this browser holds). */
  function fbSubscribe() {
    if (fb.unsub || !fb.db || !fb.owner) return;
    fb.timer = setTimeout(() => { fb.slow = true; if (parse().parts[0] === 'feedback') render(); }, 10000);
    fb.unsub = fb.db.collection('feedback').onSnapshot(
      (snap) => {
        fb.all = snap.docs.flatMap((d) => (Array.isArray(d.data()?.items) ? d.data().items.map((it) => ({ ...it, who: d.id })) : []));
        if (!snap.metadata.fromCache) { clearTimeout(fb.timer); fb.slow = false; }
        if (parse().parts[0] === 'feedback') render();
      },
      () => { clearTimeout(fb.timer); fb.unsub = null; fb.all = fb.all || []; fb.error = true; if (parse().parts[0] === 'feedback') render(); },
    );
  }
  function feedbackPage() {
    const u = S.me();
    if (!fbCanReadAll(u)) {
      const mine = fbLocal().slice().reverse();
      return `<section class="narrow"><h1>Your feedback</h1><p><button class="btn" data-action="feedback">Send feedback</button></p>
        ${mine.length ? `<ul class="fb-list">${mine.map((it) => fbRow(it, false)).join('')}</ul>` : empty('You have not sent any feedback yet.')}</section>`;
    }
    fbSubscribe();
    const shared = fb.owner ? fb.all : null;
    const local = fbLocal().map((it) => ({ ...it, local: true }));
    const items = [...(shared || []), ...local.filter((l) => !(shared || []).some((x) => x.id === l.id))].sort((a, b) => b.at - a.at);
    const f = ui.fbFilter || 'all';
    const shown = items.filter((it) => f === 'all' || (f === 'open' ? it.status !== 'done' : it.kind === f));
    const count = (k) => items.filter((it) => (k === 'open' ? it.status !== 'done' : it.kind === k)).length;
    const moods = items.filter((it) => it.mood);
    const avg = moods.length ? moods.reduce((n, it) => n + it.mood, 0) / moods.length : 0;
    return `<section class="fb-inbox">
      <h1>Feedback inbox</h1>
      <p class="muted">${fb.owner ? 'Everything people have sent from the published page, plus anything kept in this browser.' : 'Feedback kept in this browser. On the published Claude page, its owner sees what everyone has sent.'}</p>
      ${fb.owner && !shared ? `<p class="note">${fb.slow ? "Can't reach the shared feedback yet. It will appear when it loads." : 'Loading feedback…'}</p>` : ''}
      ${fb.error ? '<p class="note">The shared feedback could not be loaded in this view.</p>' : ''}
      <div class="kpis small fb-kpis">
        <div><span>All feedback</span><b>${items.length}</b></div>
        <div><span>Still open</span><b>${count('open')}</b></div>
        <div><span>Problems</span><b>${count('problem')}</b></div>
        <div><span>How it feels</span><b>${avg ? FB_MOODS[Math.round(avg) - 1][1] : '–'}</b><small>${avg ? `${avg.toFixed(1)} of 5` : ''}</small></div>
      </div>
      <div class="genre-chips" role="group" aria-label="Show">${[['all', 'All'], ['open', 'Open'], ['problem', 'Problems'], ['idea', 'Ideas'], ['praise', 'Praise'], ['other', 'Other']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" aria-pressed="${f === k}" data-action="fb-filter" data-f="${k}">${l}${k !== 'all' ? ` <small>${count(k)}</small>` : ''}</button>`).join('')}</div>
      ${shown.length ? `<ul class="fb-list">${shown.map((it) => fbRow(it, true)).join('')}</ul>` : empty(items.length ? 'Nothing matches that filter.' : 'No feedback yet. It will appear here as people send it.')}
    </section>`;
  }
  function fbRow(it, manage) {
    const when = new Date(it.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const canMark = manage && (it.local || fb.owner);
    return `<li class="fb-item${it.status === 'done' ? ' done' : ''}">
      <span class="fb-face" aria-label="${it.mood ? FB_MOODS[it.mood - 1][2] : 'No rating'}">${it.mood ? FB_MOODS[it.mood - 1][1] : '·'}</span>
      <div class="fb-body">
        <p class="fb-meta"><span class="pill tiny ${it.kind === 'problem' ? 'wait' : it.kind === 'praise' ? 'ok' : ''}">${esc(it.label || it.kind)}</span> <span class="muted small">${esc(it.role || '')}${it.device ? ` · ${esc(it.device)}` : ''} · ${when}${it.local ? ' · this browser' : ''}${it.sent === false && !manage ? ' · not sent' : ''}</span></p>
        ${it.text ? `<p class="fb-text">${esc(it.text)}</p>` : ''}
        ${it.page ? `<p class="muted small">On <a href="${esc(it.page)}">${esc(it.page)}</a></p>` : ''}
        ${!manage && it.sent === false ? `<p class="small"><a href="${fbIssueUrl(it)}" target="_blank" rel="noopener">Post it on GitHub</a></p>` : ''}
      </div>
      ${canMark ? `<button class="btn small ghost" data-action="fb-done" data-id="${esc(it.id)}" data-who="${esc(it.who || '')}" data-local="${it.local ? 1 : ''}">${it.status === 'done' ? 'Reopen' : 'Mark done'}</button>` : ''}
    </li>`;
  }
  async function fbToggleDone(d) {
    if (d.local) {
      const list = fbLocal();
      const it = list.find((x) => x.id === d.id);
      if (it) { it.status = it.status === 'done' ? 'new' : 'done'; fbSaveLocal(list); }
    }
    if (d.who && fb.db && fb.owner) {
      try {
        const ref = fb.db.doc(`feedback/${d.who}`);
        const snap = await ref.get();
        const items = (snap.data()?.items || []).map((x) => (x.id === d.id ? { ...x, status: x.status === 'done' ? 'new' : 'done' } : x));
        await ref.update({ items });
      } catch (e) {
        toast('That change could not be saved. Try again.', 'error');
      }
    }
    render();
  }

  // ---------- the helper's tour ----------
  // At sign-in the helper shows people round: a spotlight on each part of the
  // page, with a note from the helper. The stops follow what a new person does
  // first: find a book, buy it, read it, find it again, then the extras.
  // The tour can be paused at any point and picked up later, even after
  // signing out and back in.
  let tour = null; // { steps, i, kind, uid }
  const TOUR_KEY = 'bookpile.tour';
  const navSel = (href) => () => (isPhone() ? document.querySelector(`body > .tabbar a[href="${href}"]`) : null) || document.querySelector(`header nav a[href="${href}"]`) || document.querySelector('.account-menu summary');
  const pick = (...sels) => () => { const el = sels.map((x) => document.querySelector(x)).find(Boolean); return el?.matches('input') ? el.closest('label') || el : el; };
  function tourSaved(uid) {
    try {
      return JSON.parse(localStorage.getItem(TOUR_KEY) || '{}')[uid] || null;
    } catch (e) {
      return null;
    }
  }
  function tourSave(uid, value) {
    try {
      const all = JSON.parse(localStorage.getItem(TOUR_KEY) || '{}');
      if (value) all[uid] = value;
      else delete all[uid];
      localStorage.setItem(TOUR_KEY, JSON.stringify(all));
    } catch (e) {
      /* nothing kept in a private window */
    }
  }
  function tourSteps(kind) {
    const u = S.me();
    const name = callName(u);
    const kid = S.isChild(u);
    const helper = S.canUseHelper(u);
    let steps;
    if (kind === 'parent') {
      const child = S.childrenOf(u.id)[0];
      const cn = child ? first(child) : 'your child';
      const kb = child && (S.continueReading(child.id)[0]?.book || Object.values(S.state.books).find((b) => b.published && S.canSeeBook(child, b)));
      const kch = kb && S.chaptersFor(child, kb.id)[0];
      steps = [
        { part: 'Welcome', go: '#/family', text: `Hello ${name}! I'm your Bookpile helper. Here's how Bookpile works for ${child ? cn : 'your family'}: what they see, what you decide, and how you can read together. You can pause whenever you like.` },
        { part: 'Your family', at: navSel('#/family'), title: 'Family', text: `Everything for your children is on this page, with a card for each child${child ? `, starting with ${cn}` : ''}.` },
        !child && { part: 'Getting started', at: pick('form[data-form=add-child]'), title: 'Add a young reader', text: "Start by giving your child their own account: their name, an age band and a 4-number PIN. They only ever see the children's section." },
        child && { part: 'Your family', at: pick('.family input[name=pin]'), title: 'How they sign in', text: `${cn} signs in on the Young reader tab with your email, their picture and a 4-number PIN that you set here.` },
        child && { part: 'Your family', at: pick('.family .kpis', '.family article h2'), title: 'What they are reading', text: `This week at a glance: chapters read, their reading streak, books finished and the covers of what they opened.` },
        child && { part: 'You decide', at: pick('.family input[name=allowance]'), title: 'Pocket money', text: 'A monthly allowance for books. Anything within it is bought straight away; anything more comes to you first.' },
        child && { part: 'You decide', at: pick('.family .requests', '.family article h3'), title: 'Asking for books', text: `When ${cn} asks for a book their pocket money doesn't cover, the request waits here for your yes or no.` },
        child && { part: 'You decide', at: pick('.family input[name=approveFriends]'), title: 'New friends', text: `Keep this on and you approve every new friend before they can see what ${cn} reads.` },
        child && { part: 'You decide', at: pick('.family input[name=helperOn]'), title: 'Book friends', text: `An AI book friend lets ${cn} chat with a character from their books. It's off until you switch it on. It is gentle, spoiler-free and asks for no personal details, and you can read every chat.` },
        child && { part: 'You decide', at: pick('.family form[data-form=join-class]'), title: 'School classes', text: "If a teacher gives you a class code, join here. Children can't join a class on their own." },
        { part: 'What they see', go: '#/family', title: "Over to the children's side", text: `Next, the side of Bookpile ${child ? cn : 'your children'} use${child ? 's' : ''}. It looks different on purpose: brighter colours and friendlier type, made for young readers. I'll take you there now, and bring you back afterwards.` },
        { part: 'What they see', at: navSel('#/kids'), go: '#/kids', title: "The children's section", text: "This is the side your children see. Every book here is checked by the Bookpile team first, and books for their age band come first." },
        kch && { part: 'Reading together', go: `#/read/${kch.id}`, at: pick('.family-read'), title: 'Reading together', text: `When you open one of ${cn}'s books, you can mark a chapter as read together, or record yourself reading it for ${cn} to listen to at bedtime.` },
        child && { part: 'Back to your family', go: '#/family', at: pick('form[data-form=add-child]'), title: 'Back on your Family page', text: "That's what your children see. Back here, you can add brothers and sisters; each gets their own account and settings." },
        { part: 'All done', text: 'That was the tour. You can take it again any time from your account menu.', end: true },
      ];
    } else if (S.mode() === 'author') {
      steps = [
        { part: 'Welcome', text: `Hello ${name}! I'm your Bookpile helper. Here's the author side: how to publish, price and keep track of your books. You can pause whenever you like.` },
        { part: 'Your books', at: navSel('#/author'), go: '#/author', title: 'Your dashboard', text: 'Your books at a glance: drafts, sales, and how many readers opened each chapter.' },
        { part: 'Publishing', at: navSel('#/author/new'), title: 'Start a new book', text: 'Add a title, cover and blurb, then upload chapters one at a time. You can schedule chapters to come out later.' },
        { part: 'Publishing', at: navSel('#/author/new'), title: 'Setting prices', text: "Set a price for the whole book and for each chapter. Readers can buy either, and chapters they've bought count towards the full book." },
        { part: 'Your readers', at: navSel('#/inbox'), title: 'Inbox', text: 'Messages from readers, book clubs inviting you to visit, and news from the Bookpile team.' },
        { part: 'Your account', at: () => document.querySelector('.account-menu summary'), title: 'Switch to reading', text: 'Open this menu to read as yourself, edit your profile, send feedback, or take this tour again.' },
        { part: 'All done', text: "That's it. Have fun writing!", end: true },
      ];
    } else {
      const book = S.continueReading(u.id)[0]?.book || Object.values(S.state.books).find((b) => b.published && S.canSeeBook(u, b) && (b.section === 'kids') === kid);
      const started = S.continueReading(u.id).length > 0;
      steps = kid
        ? [
            { part: 'Welcome', text: `Hi ${name}! I'm your Bookpile helper. Shall I show you how to find a book and read it? You can stop and carry on later.` },
            { part: 'Find a book', at: navSel('#/'), go: '#/', title: 'Home', text: 'All the books for you are here. Tap a cover to see what it is about.' },
            book && { part: 'Read it', go: `#/book/${book.id}`, at: pick('.book-info .actions', 'main h1'), title: 'A book page', text: 'Here you can read the first chapter, or ask for the book with your pocket money.' },
            book && { part: 'Read it', at: pick('.chapters li'), title: 'Reading', text: 'Tap a chapter to read it like a real book. Swipe to turn the pages, or press "Read to me" to listen.' },
            book && helper && { part: 'Read it', at: pick('.cp-strip'), title: 'Book friends', text: 'You can chat with a character from your book here! They only know the story as far as you have read.' },
            { part: 'Your books', at: navSel('#/library'), title: 'My books', text: 'Your books live here, with the one you are reading at the top.' },
            { part: 'Friends', at: navSel('#/friends'), title: 'Friends', text: 'See what your friends are reading. Your grown-up says yes to new friends first.' },
            { part: 'Friends', at: navSel('#/inbox'), title: 'Inbox', text: 'Messages from your grown-up and your friends.' },
            { part: 'All done', text: helper ? 'That was the tour. Do you want to meet a book friend now?' : 'That was the tour. Happy reading!', end: true, offer: helper },
          ]
        : [
            { part: 'Welcome', text: `Hello ${name}, I'm your Bookpile helper. Here's how it works: find a book, buy all of it or just the chapters you want, and read it here or in any app. It takes about two minutes, and you can pause whenever you like.` },
            { part: 'Find a book', at: navSel('#/'), go: '#/', title: 'Discover', text: 'Start here. Browse and search, filter by genre and price, and see what your friends are reading.' },
            started && { part: 'Find a book', at: pick('.continue-card'), title: 'Carry on reading', text: "Books you've started come first, so you can pick up where you left off in one tap." },
            book && { part: 'Buy and read', go: `#/book/${book.id}`, at: pick('.book-info .actions', 'main h1'), title: 'A book page', text: "Buy the whole book, or one chapter at a time. Chapters you've already paid for count towards the full book, so you never pay twice." },
            book && { part: 'Buy and read', at: pick('.chapters li'), title: 'Reading', text: 'Open a chapter to read it as a book with pages you turn. It can also read aloud to you.' },
            book && helper && { part: 'Buy and read', at: pick('.cp-strip'), title: 'Talk to a character', text: "This is me too: pick a character from the book and talk to them. They only know the story as far as you've read." },
            { part: 'Your books', at: navSel('#/library'), title: 'Library', text: 'Everything you buy is kept here: your shelves, what to read next, and downloads of a whole book or one chapter, as EPUB or text.' },
            { part: 'Read with friends', at: navSel('#/friends'), title: 'Friends and groups', text: "See what friends are reading and what's in their book piles, recommend books and run book clubs chapter by chapter." },
            { part: 'Read with friends', at: navSel('#/inbox'), title: 'Inbox', text: 'Gifts, recommendations, new chapters from series you follow, and messages from friends.' },
            { part: 'For families', at: navSel('#/kids'), title: "Children's section", text: 'A separate, checked side of Bookpile for young readers. Children who sign in only ever see this.' },
            S.childrenOf(u.id).length && { part: 'For families', at: navSel('#/family'), title: 'Family', text: 'Set up accounts for your children, pocket money and approvals. Sign in on the Parent or carer tab for a tour of the family features.' },
            { part: 'Your account', at: () => document.querySelector('.account-menu summary'), title: 'Your account', text: 'Your profile, the author side for publishing your own books, feedback, and this tour again.' },
            { part: 'All done', text: helper ? "That's the tour. Would you like to talk to a character now?" : "That's the tour. Happy reading!", end: true, offer: helper },
          ];
    }
    steps = steps.filter(Boolean);
    // every step knows its page, so a paused tour can carry on from any step
    let page = null;
    for (const st of steps) {
      if (st.go) page = st.go;
      else if (page) st.go = page;
    }
    return steps;
  }
  /** Start the tour (at sign-in, or from the menu). A paused tour is offered back first. */
  function startTour(kind = null, opts = {}) {
    if (!S.signedIn() || /[?&]notour\b/.test(location.search)) return; // ?notour: for automated tests
    closeModal?.();
    ui.drawer = { open: false, view: 'list' };
    drawHelper();
    const uid = S.me().id;
    const saved = tourSaved(uid);
    if (saved && !opts.fresh) {
      tour = { steps: tourSteps(saved.kind), i: 0, kind: saved.kind, uid, resumeAt: saved.i };
      return showResumePrompt();
    }
    tour = { steps: tourSteps(kind), i: 0, kind, uid };
    tourSave(uid, null);
    showStep();
  }
  function resumeTour() {
    const uid = S.me().id;
    const saved = tourSaved(uid);
    if (!saved) return startTour();
    tour = { steps: tourSteps(saved.kind), i: 0, kind: saved.kind, uid };
    tour.i = Math.min(saved.i, tour.steps.length - 1);
    showStep();
  }
  function tourRoot() {
    let root = document.getElementById('tour');
    if (!root) {
      root = document.createElement('div');
      root.id = 'tour';
      document.body.appendChild(root);
    }
    document.getElementById('tour-pill')?.remove();
    return root;
  }
  function showResumePrompt() {
    const n = tour.steps.length;
    const at = Math.min(tour.resumeAt, n - 1);
    const st = tour.steps[at];
    const root = tourRoot();
    root.innerHTML = `<div class="tour-shade"></div>
      <div class="tour-card center" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabindex="-1">
        <div class="tour-who"><span class="logo" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mark"/></svg></span><span>Your Bookpile helper</span></div>
        <p class="tour-title" id="tour-title">Welcome back</p>
        <p class="tour-text">You paused the tour at step ${at + 1} of ${n}${st.title ? `, "${esc(st.title)}"` : ''}. Shall we carry on from there?</p>
        <div class="tour-actions"><button class="btn ghost" data-action="tour-later">Not now</button><button class="btn ghost" data-action="tour-restart">Start again</button><button class="btn" data-action="tour-resume">Carry on</button></div>
      </div>`;
    root.querySelector('.tour-card .btn:last-child')?.focus();
  }
  /** Put the tour away for later, keeping the step. */
  function pauseTour(quiet = false) {
    if (!tour) return;
    const i = tour.resumeAt ?? tour.i;
    if (!tour.steps[i]?.end && i > 0) tourSave(tour.uid, { kind: tour.kind, i, at: Date.now() });
    else if (!tour.steps[i]?.end) tourSave(tour.uid, { kind: tour.kind, i: 0, at: Date.now() });
    tour = null;
    document.body.classList.remove('tour-active', 'tour-moving');
    document.getElementById('tour')?.remove();
    document.querySelectorAll('.tour-target').forEach((el) => el.classList.remove('tour-target'));
    drawTourPill();
    if (!quiet) toast('Tour paused. Carry on any time from the button at the bottom of the screen or your account menu.');
  }
  function endTour(offer) {
    document.body.classList.remove('tour-active', 'tour-moving');
    if (tour) tourSave(tour.uid, null);
    tour = null;
    document.getElementById('tour')?.remove();
    document.querySelectorAll('.tour-target').forEach((el) => el.classList.remove('tour-target'));
    drawTourPill();
    if (offer) openHelper(pageBook());
  }
  /** While a tour is paused, a small reminder to carry on. */
  function drawTourPill() {
    document.getElementById('tour-pill')?.remove();
    if (tour || !S.signedIn()) return;
    const saved = tourSaved(S.me().id);
    if (!saved) return;
    const n = tourSteps(saved.kind).length;
    const pill = document.createElement('div');
    pill.id = 'tour-pill';
    pill.innerHTML = `<button class="tour-pill-go" data-action="tour-resume"><span class="logo" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mark"/></svg></span><span>Resume the tour <small>step ${Math.min(saved.i, n - 1) + 1} of ${n}</small></span></button><button class="tour-pill-x" data-action="tour-forget" aria-label="Stop the tour for good">✕</button>`;
    document.body.appendChild(pill);
  }
  function showStep() {
    if (!tour) return;
    delete tour.resumeAt;
    const st = tour.steps[tour.i];
    if (st.go && location.hash !== st.go) {
      // fade out, change page (the colours ease across), fade back in
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.body.classList.add('tour-active', 'tour-moving', 'tour-easing');
      clearTimeout(showStep.ease);
      showStep.ease = setTimeout(() => document.body.classList.remove('tour-easing'), calm ? 0 : 1300);
      setTimeout(() => {
        location.hash = st.go; // the page renders
        setTimeout(() => {
          document.body.classList.remove('tour-moving');
          showStep();
        }, calm ? 60 : 320);
      }, calm ? 0 : 260);
      return;
    }
    document.body.classList.add('tour-active');
    const root = tourRoot();
    document.querySelectorAll('.tour-target').forEach((el) => el.classList.remove('tour-target'));
    const el = st.at?.();
    const n = tour.steps.length;
    const kid = S.isChild(S.me());
    root.innerHTML = `<div class="tour-shade${el ? ' clear' : ''}"></div><div class="tour-ring" hidden></div>
      <div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabindex="-1">
        <div class="tour-who"><span class="logo" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mark"/></svg></span><span>${st.part && tour.i ? esc(st.part) : 'Your Bookpile helper'}</span><span class="muted small">${tour.i + 1} of ${n}</span></div>
        <div class="tour-progress" aria-hidden="true"><span style="width:${Math.round(((tour.i + 1) / n) * 100)}%"></span></div>
        ${st.title ? `<p class="tour-title" id="tour-title">${esc(st.title)}</p>` : `<p class="sr" id="tour-title">Bookpile tour</p>`}
        <p class="tour-text">${esc(st.text)}</p>
        <div class="tour-actions">
          ${st.end
            ? (st.offer ? `<button class="btn ghost" data-action="tour-end">Not now</button><button class="btn" data-action="tour-end" data-offer="1">${kid ? 'Yes please' : 'Talk to a character'}</button>` : '<button class="btn" data-action="tour-end">Done</button>')
            : tour.i === 0
              ? `<button class="btn ghost small tour-skip" data-action="tour-end">Skip the tour</button><button class="btn ghost" data-action="tour-pause">Later</button><button class="btn" data-action="tour-step" data-dir="1">Show me</button>`
              : `<button class="btn ghost small tour-skip" data-action="tour-pause">Pause</button><button class="btn ghost" data-action="tour-step" data-dir="-1">Back</button><button class="btn" data-action="tour-step" data-dir="1">${tour.i === n - 2 ? 'Finish' : 'Next'}</button>`}
        </div>
      </div>`;
    if (el) {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      el.classList.add('tour-target');
    }
    placeTour();
    root.querySelector('.tour-card .btn:last-child')?.focus();
  }
  function placeTour() {
    const root = document.getElementById('tour');
    if (!root || !tour) return;
    if (tour.resumeAt !== undefined) return;
    const st = tour.steps[tour.i];
    const el = st.at?.();
    const card = root.querySelector('.tour-card');
    const ring = root.querySelector('.tour-ring');
    if (!card || !ring) return; // the welcome-back card is centred and has no spotlight
    if (!el) {
      ring.hidden = true;
      card.classList.add('center');
      card.style.cssText = '';
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    ring.hidden = false;
    Object.assign(ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    card.classList.remove('center');
    const cw = Math.min(360, window.innerWidth - 24);
    const ch = card.offsetHeight;
    const below = r.bottom + 14 + ch < window.innerHeight;
    const top = below ? r.bottom + 14 : Math.max(12, r.top - 14 - ch);
    const left = Math.min(window.innerWidth - cw - 12, Math.max(12, r.left + r.width / 2 - cw / 2));
    card.style.cssText = `width:${cw}px;left:${left}px;top:${top}px`;
  }
  window.addEventListener('resize', () => tour && placeTour());
  window.addEventListener('scroll', () => tour && placeTour(), { passive: true });

  // ---------- signing in ----------
  const DEMO = {
    parent: [['maya@bookpile.demo', 'Maya Okafor', 'Parent of Leo'], ['priya@bookpile.demo', 'Priya Shah', 'Parent of Zara'], ['dreyes@bookpile.demo', 'Daniel Reyes', 'Parent of Sam']],
    reader: [['maya@bookpile.demo', 'Maya Okafor', 'Reader and parent'], ['dreyes@bookpile.demo', 'Daniel Reyes', 'Reader'], ['msrivera@bookpile.demo', 'Ms Rivera', 'Teacher'], ['bookpileteam@bookpile.demo', 'Bookpile Team', "Checks children's books"]],
    author: [['lblake@bookpile.demo', 'L. Blake', 'Mysteries'], ['avance@bookpile.demo', 'A. Vance', 'Science fiction'], ['hanamori@bookpile.demo', 'Hana Mori', "Children's books"], ['ajcarson@bookpile.demo', 'A.J. Carson', "Children's books"]],
    kid: [['maya@bookpile.demo', "Maya's family", 'Leo, PIN 1234'], ['priya@bookpile.demo', "Priya's family", 'Zara, PIN 2468'], ['dreyes@bookpile.demo', "Daniel's family", 'Sam, PIN 1357']],
  };
  function loginPage() {
    const tab = ui.loginTab || 'reader';
    const tabs = [['reader', 'Reader'], ['parent', 'Parent or carer'], ['author', 'Author'], ['kid', 'Young reader']];
    let body;
    if (tab === 'kid') body = kidLogin();
    else if (ui.signup) {
      body = `<form class="form" data-form="signup">
        <h2>Create your account</h2>
        <label>Your name<input name="name" required maxlength="40" autocomplete="name" autofocus></label>
        <label>What should we call you? <small>Optional. For example a first name, a nickname, or "Dr Shah". We use it when we greet you.</small><input name="callMe" maxlength="40" autocomplete="nickname"></label>
        <label>Email<input name="email" type="email" required autocomplete="email"></label>
        <label>Password <small>At least 8 characters</small><input name="password" type="password" required minlength="8" autocomplete="new-password"></label>
        <fieldset><legend>I want to</legend>
          <label class="radio"><input type="radio" name="as" value="reader" ${tab === 'reader' ? 'checked' : ''}> Read, and share books with friends</label>
          <label class="radio"><input type="radio" name="as" value="author" ${tab === 'author' ? 'checked' : ''}> Publish my writing (I can read too)</label>
        </fieldset>
        <div class="actions"><button class="btn">Create account</button><button type="button" class="btn ghost" data-action="show-signup" data-on="">I already have an account</button></div>
        <p class="muted small">Young readers' accounts are set up by their grown-up, from the Family page.</p>
      </form>`;
    } else {
      body = `<form class="form" data-form="login">
        <h2>${tab === 'author' ? 'Sign in to write' : tab === 'parent' ? 'Sign in as a parent or carer' : 'Sign in to read'}</h2>
        ${tab === 'parent' ? '<p class="muted small">Set up your children\'s accounts, approve what they read and who they befriend, and choose whether they can chat with book friends.</p>' : ''}
        <input type="hidden" name="as" value="${tab}">
        <label>Email<input name="email" type="email" required autocomplete="username" autofocus></label>
        <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
        <div class="actions"><button class="btn">${tab === 'author' ? 'Sign in as an author' : tab === 'parent' ? 'Sign in as a parent or carer' : 'Sign in'}</button><button type="button" class="btn ghost" data-action="show-signup" data-on="1">Create an account</button></div>
      </form>
      <details class="demo-accounts" open><summary>Demo accounts</summary><p class="muted small">Every demo password is <b>bookpile</b>. Tap one to sign in.</p>
        <ul>${DEMO[tab].map(([email, name, what]) => `<li><button class="person-btn" data-action="demo-login" data-email="${email}"><span><b>${esc(name)}</b><small>${esc(what)} · ${esc(email)}</small></span></button></li>`).join('')}</ul></details>`;
    }
    return `<section class="login">
      <div class="login-intro">
        <svg class="login-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#mark"/></svg>
        <h1>${tab === 'kid' ? 'Hello! Ready to read?' : 'One more chapter?'}</h1>
        <p>${tab === 'kid' ? 'Sign in with your picture and your secret PIN.' : tab === 'parent' ? 'Bookpile for your family: a separate children\'s section, pocket money, approvals, and reading together.' : tab === 'author' ? 'Publish books and chapters, set your prices, schedule new chapters and meet your readers.' : 'Buy a book or just the chapter you want, read it as a book you can turn the pages of, and share it with friends.'}</p>
      </div>
      <div class="login-card panel">
        <div class="tabs" role="tablist" aria-label="Sign in as">${tabs.map(([k, l]) => `<button role="tab" class="tab ${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-action="login-tab" data-tab="${k}">${l}</button>`).join('')}</div>
        ${body}
        <p class="muted small login-note">This is a prototype: accounts are kept in this browser only. <button type="button" class="linkish" data-action="feedback">Send feedback</button></p>
      </div>
    </section>`;
  }
  function kidLogin() {
    if (!ui.kidFamily)
      return `<form class="form" data-form="kid-family">
        <h2>Who's reading?</h2>
        <label>Your grown-up's email<input name="email" type="email" required autocomplete="off" autofocus></label>
        <div class="actions"><button class="btn">Next</button></div>
      </form>
      <p><button class="btn kid-demo" data-action="kid-demo" data-id="u_leo" data-pin="1234">${avatar(S.user('u_leo'), 'sm')} Sign in as Leo <small>(demo, book friends on)</small></button></p>
      <details class="demo-accounts" open><summary>Demo families</summary><ul>${DEMO.kid.map(([email, name, what]) => `<li><button class="person-btn" data-action="kid-family" data-email="${email}"><span><b>${esc(name)}</b><small>${esc(what)}</small></span></button></li>`).join('')}</ul></details>`;
    const kids = S.familyFor(ui.kidFamily);
    if (!ui.kidPick)
      return `<h2>Tap your picture</h2><ul class="kid-pick">${kids.map((k) => `<li><button class="kid-btn" data-action="kid-pick" data-id="${k.id}">${avatar(k, 'xl')}<b>${esc(k.name)}</b></button></li>`).join('')}</ul>
        <p class="actions"><button class="btn ghost small" data-action="kid-back">Back</button></p>`;
    const k = S.user(ui.kidPick);
    const dots = Array.from({ length: 4 }, (_, i) => `<span class="pin-dot ${i < (ui.pin || '').length ? 'on' : ''}"></span>`).join('');
    return `<div class="pin-entry"><div class="pin-who">${avatar(k, 'xl')}<h2>Hi ${esc(k.name)}! What's your PIN?</h2></div>
      <div class="pin-dots" role="status" aria-label="${(ui.pin || '').length} of 4 numbers entered">${dots}</div>
      <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="pin-key" data-action="pin" data-key="${n}">${n}</button>`).join('')}<button class="pin-key ghost" data-action="kid-back" aria-label="Back">Back</button><button class="pin-key" data-action="pin" data-key="0">0</button><button class="pin-key ghost" data-action="pin" data-key="del" aria-label="Delete">⌫</button></div></div>`;
  }

  // ---------- your year in chapters ----------
  function yearText(u, y) {
    return [`My ${y.year} in chapters on Bookpile:`, `${y.chapters} chapters read on ${plural(y.days, 'day')}`, `Longest streak: ${plural(y.longestStreak, 'day')}`, `${plural(y.finished.length, 'book')} finished`, y.topAuthor ? `Most-read author: ${y.topAuthor.user.name}` : '', y.topGenre ? `Favourite kind of book: ${y.topGenre}` : ''].filter(Boolean).join('\n');
  }
  function yearPage() {
    const u = S.me();
    const y = S.yearInReview(u.id);
    if (!y.chapters) return `<h1>Your ${y.year} in chapters</h1>${empty('Read a chapter or two and your year will start to fill in.')}`;
    return `<section class="year-card">
        <p class="eyebrow">Bookpile · ${y.year} so far</p>
        <h1>${first(u)}'s year in chapters</h1>
        <div class="year-stats">
          <div><b>${y.chapters}</b><span>chapters read</span></div>
          <div><b>${y.words.toLocaleString()}</b><span>words</span></div>
          <div><b>${y.days}</b><span>${y.days === 1 ? 'day' : 'days'} reading</span></div>
          <div><b>${y.longestStreak}</b><span>day longest streak</span></div>
          <div><b>${y.finished.length}</b><span>${y.finished.length === 1 ? 'book' : 'books'} finished</span></div>
          <div><b>${y.reviews}</b><span>${y.reviews === 1 ? 'review' : 'reviews'}</span></div>
        </div>
        ${y.topAuthor ? `<p class="year-line">Most-read author <b>${esc(y.topAuthor.user.name)}</b> <span>${plural(y.topAuthor.chapters, 'chapter')}</span></p>` : ''}
        ${y.topGenre ? `<p class="year-line">Favourite kind of book <b>${esc(y.topGenre)}</b></p>` : ''}
        ${y.groupPick ? `<p class="year-line">Your groups' top pick <b>${esc(y.groupPick.title)}</b></p>` : ''}
        <div class="mini-shelf">${y.books.slice(0, 8).map((b) => `<a href="#/book/${b.id}" title="${esc(b.title)}">${cover(b, 'sm')}</a>`).join('')}</div>
      </section>
      <p class="actions"><button class="btn" data-action="copy-year">Copy my year to share</button><span class="muted small">Copies a short summary you can paste into a message.</span></p>`;
  }

  // ---------- children's book review (Bookpile team) ----------
  function reviewPage() {
    const u = S.me();
    if (!S.isAdmin(u)) return blocked('Only the Bookpile team can review books.');
    const queue = S.reviewQueue();
    const done = Object.values(S.state.books).filter((b) => b.section === 'kids' && b.reviewedAt).sort((a, b) => b.reviewedAt - a.reviewedAt).slice(0, 8);
    return `<h1>Children's book review</h1><p class="muted">Every children's book is checked before it goes live, and again after any change.</p>
      <section><h2>Waiting (${queue.length})</h2>${queue.length ? queue
        .map(
          (b) => `<article class="panel review-item">
          <div class="plan-book">${cover(b, 'sm')}<div><h3>${esc(b.title)}</h3><p class="muted small">by ${esc(S.user(b.authorId).name)} · ${esc(b.genre)}${b.ageBand ? ` · ${esc(S.AGE_BANDS[b.ageBand])}` : ''} · sent ${ago(b.submittedAt)}</p><p>${esc(b.blurb)}</p></div></div>
          ${S.chaptersOf(b.id).map((c, i) => `<details class="discussion"><summary><span>Chapter ${i + 1}: ${esc(c.title)}</span><span class="muted small">${words(c.content)} words · ${c.price ? money(c.price) : 'Free'}</span></summary><div class="prose small">${paras(c.content)}</div></details>`).join('')}
          <form class="form" data-form="review-decision" data-book="${b.id}">
            <fieldset class="checklist"><legend>Before approving, check that the book</legend>
              <label class="radio"><input type="checkbox" name="check" value="age"> suits its age band${b.ageBand ? ` (${esc(S.AGE_BANDS[b.ageBand])})` : ''}</label>
              <label class="radio"><input type="checkbox" name="check" value="contact"> has no links, contact details or requests for personal information</label>
              <label class="radio"><input type="checkbox" name="check" value="content"> has nothing frightening, violent or adult beyond its age band</label>
            </fieldset>
            <p class="muted small">Open every chapter above before approving.</p>
            <label>Note to the author <small>Needed if you ask for changes</small><textarea name="note" rows="2" maxlength="500"></textarea></label>
            <div class="actions"><button class="btn small" name="decision" value="approve">Approve</button><button class="btn small ghost" name="decision" value="changes">Ask for changes</button></div>
          </form>
        </article>`
        )
        .join('') : empty("Nothing waiting. Every children's book has been checked.")}</section>
      ${done.length ? `<section><h2>Recently checked</h2><ul class="feed">${done.map((b) => `<li><b>${esc(b.title)}</b> · ${b.review === 'approved' ? 'approved' : 'changes asked for'} <span class="muted small">${ago(b.reviewedAt)}</span></li>`).join('')}</ul></section>` : ''}`;
  }

  // ---------- author ----------
  const SECTION_LABEL = { adults: 'Main section', kids: "Children's section" };
  function author(sub, id) {
    const u = S.me();
    if (S.isChild(u)) return blocked('Publishing books is for grown-ups.');
    if (!u.isAuthor)
      return `<section class="hero">${heroMark}<h1>Publish on Bookpile</h1>
        <p>Upload a whole book or one chapter at a time. Set a price for the full book and a separate price for each chapter, or make any of them free. Readers can download what they buy as an EPUB.</p>
        <p><button class="btn" data-action="become-author">Set up my author account</button></p></section>`;
    if (sub === 'book') return bookEditor(S.book(id));
    if (sub === 'new') return newBookForm();
    const st = S.authorStats(u.id);
    const mine = S.booksBy(u.id).sort((a, b) => b.createdAt - a.createdAt);
    const recent = mine.flatMap((b) => S.salesOfBook(b.id).map((x) => ({ ...x, b }))).sort((a, b) => b.at - a.at).slice(0, 10);
    return `<div class="section-head"><h1>Author dashboard</h1><a class="btn" href="#/author/new">New book</a></div>
      <section class="kpis">
        <div><span>Books</span><b>${st.books}</b><small>${st.published} published</small></div>
        <div><span>Chapters</span><b>${st.chapters}</b></div>
        <div><span>Sales</span><b>${st.sales}</b></div>
        <div><span>Revenue</span><b>${money(st.revenue).replace('Free', '£0.00')}</b><small>demo figures</small></div>
        <div><span>Readers shelving your books</span><b>${st.readers}</b></div>
      </section>
      <section><h2>Your books</h2>
        ${mine.length ? `<div class="table-wrap"><table><thead><tr><th>Book</th><th>Section</th><th>Status</th><th class="num">Price</th><th class="num">Chapters</th><th class="num">Sales</th><th class="num">Revenue</th><th>Rating</th><th></th></tr></thead><tbody>
          ${mine.map((b) => {
            const sales = S.salesOfBook(b.id);
            const r = S.avgRating('book', b.id);
            return `<tr><td><a href="#/book/${b.id}"><b>${esc(b.title)}</b></a><div class="muted small">${esc(b.genre)}</div></td><td>${SECTION_LABEL[b.section]}</td><td>${statusPill(b)}</td><td class="num">${money(b.price)}</td><td class="num">${b.chapterIds.length}</td><td class="num">${sales.length}</td><td class="num">£${sales.reduce((n, x) => n + x.amount, 0).toFixed(2)}</td><td>${stars(r.avg, r.count)}</td><td><a class="btn small ghost" href="#/author/book/${b.id}">Edit</a></td></tr>`;
          }).join('')}</tbody></table></div>` : empty('You have not created a book yet. <a href="#/author/new">Start one</a>.')}
      </section>
      ${S.visitsTo(u.id).length ? `<section><h2>Book club visits</h2><ul class="feed">${S.visitsTo(u.id).map((v) => `<li><b>${esc(v.group.name)}</b> · ${esc(S.book(v.bookId)?.title || '')} · ${dateStr(v.at)} <span class="pill tiny ${v.status === 'accepted' ? 'ok' : ''}">${{ invited: 'Invited', accepted: 'Accepted', declined: 'Declined' }[v.status]}</span>${v.status === 'invited' ? ` <button class="btn small" data-action="visit-yes" data-group="${v.group.id}" data-id="${v.id}">Accept</button> <button class="btn small ghost" data-action="visit-no" data-group="${v.group.id}" data-id="${v.id}">Decline</button>` : v.status === 'accepted' ? ` <a href="#/group/${v.group.id}">Open the discussion</a>` : ''}</li>`).join('')}</ul></section>` : ''}
      <section><h2>Recent sales</h2>${recent.length ? `<ul class="feed">${recent.map((x) => `<li><b>${x.kind === 'book' ? esc(x.b.title) : `${esc(S.chapter(x.targetId)?.title)} <span class="muted small">chapter of ${esc(x.b.title)}</span>`}</b> · £${x.amount.toFixed(2)} <span class="muted small">${ago(x.at)}</span></li>`).join('')}</ul>` : empty('No sales yet.')}</section>`;
  }

  function statusPill(b) {
    if (!b.published) return '<span class="pill">Draft</span>';
    if (b.section === 'kids' && b.review === 'pending') return '<span class="pill wait">In review</span>';
    if (b.section === 'kids' && b.review === 'changes') return '<span class="pill wait">Changes asked for</span>';
    return '<span class="pill ok">Published</span>';
  }
  const COLORS = ['#24415c', '#1d5c63', '#5a7d2a', '#6b3e26', '#3a2f5c', '#a0392f', '#2b4c8c', '#b5452b', '#d18a1f', '#3f7f6a'];
  function bookFields(b = {}) {
    return `<label>Title<input name="title" required maxlength="120" value="${esc(b.title || '')}"></label>
      <label>Description<textarea name="blurb" rows="3" maxlength="600">${esc(b.blurb || '')}</textarea></label>
      <div class="row">
        <label>Genre<input name="genre" maxlength="40" value="${esc(b.genre || '')}" placeholder="e.g. Mystery"></label>
        <label>Full book price (£)<input name="price" type="number" min="0" max="999" step="0.01" value="${(b.price ?? 4.99).toFixed(2)}"><small>Use 0 to make the whole book free.</small></label>
      </div>
      <fieldset><legend>Section</legend>
        <label class="radio"><input type="radio" name="section" value="adults" ${b.section !== 'kids' ? 'checked' : ''}> Main section</label>
        <label class="radio"><input type="radio" name="section" value="kids" ${b.section === 'kids' ? 'checked' : ''}> Children's section <small>Only children's books are shown to children's accounts.</small></label>
      </fieldset>
      <div class="row">
        <label class="radio"><input type="checkbox" name="ongoing" ${b.ongoing ? 'checked' : ''}> Ongoing series <small>New chapters are added over time, and readers can follow it.</small></label>
        <label>Wait or pay <small>Chapters become free this long after they come out; readers can pay to read sooner.</small><select name="waitFree">${[[0, 'Off'], [3, '3 days'], [7, '1 week'], [14, '2 weeks'], [30, '30 days']].map(([v, l]) => `<option value="${v}" ${(b.waitFree || 0) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Age band <small>For children's books</small><select name="ageBand"><option value="">Any age</option>${Object.entries(S.AGE_BANDS).map(([k, l]) => `<option value="${k}" ${b.ageBand === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      </div>
      <label class="file">Cover image <small>JPEG, PNG or WebP. It is resized to fit. Without one, a coloured cover is drawn.</small><input type="file" name="cover" accept="image/jpeg,image/png,image/webp"></label>
      ${b.image && String(b.image).startsWith('data:') ? '<label class="radio"><input type="checkbox" name="removeCover"> Remove the uploaded cover</label>' : ''}
      <fieldset><legend>Cover colour <small>Used when there is no cover image</small></legend><div class="swatches">${COLORS.map((c, i) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}" ${(b.color || COLORS[0]) === c || (!b.color && i === 0) ? 'checked' : ''}><span class="sr">${c}</span></label>`).join('')}</div></fieldset>`;
  }
  function newBookForm() {
    return `<p class="eyebrow"><a href="#/author">Author dashboard</a></p><h1>New book</h1>
      <form class="panel form" data-form="new-book">${bookFields()}<div class="actions"><button class="btn">Create draft</button><a class="btn ghost" href="#/author">Cancel</a></div></form>`;
  }
  function bookEditor(b) {
    const u = S.me();
    if (!b || b.authorId !== u.id) return notFound();
    const chapters = S.chaptersOf(b.id);
    const sum = chapters.reduce((n, c) => n + c.price, 0);
    return `<p class="eyebrow"><a href="#/author">Author dashboard</a></p>
      <div class="section-head"><h1>${esc(b.title)}</h1>
        <span class="actions">${b.published ? `${statusPill(b)}<button class="btn ghost small" data-action="publish" data-id="${b.id}" data-on="">Unpublish</button>` : `<span class="pill">Draft</span><button class="btn small" data-action="publish" data-id="${b.id}" data-on="1">${b.section === 'kids' ? 'Publish and send for review' : 'Publish'}</button>`}<a class="btn ghost small" href="#/book/${b.id}">View page</a></span></div>
      ${b.section === 'kids' && b.published && b.review === 'pending' ? `<p class="note">The Bookpile team is checking this book. It goes live in the children's section once it's approved, and you'll get a message in your inbox.</p>` : ''}
      ${b.section === 'kids' && b.review === 'changes' ? `<p class="note">The Bookpile team asked for changes: ${esc(b.reviewNote)} Make the changes, then save, and it goes back for review.</p>` : ''}
      <div class="cols editor">
        <div>
          <section><h2>Chapters</h2>
            ${chapters.length ? `<ol class="chapters edit">${chapters.map((c, i) => `<li class="chapter">
              <div class="ch-main"><span class="ch-num">${i + 1}</span><div><b>${esc(c.title)}</b>${!S.released(c) ? ` <span class="pill tiny wait">Out ${dateStr(c.releaseAt)}</span>` : ''}<div class="muted small">${words(c.content)} words</div></div></div>
              <div class="ch-actions">
                <label class="inline-price">£<input type="number" min="0" max="999" step="0.01" value="${c.price.toFixed(2)}" data-change="chapter-price" data-id="${c.id}" aria-label="Price for ${esc(c.title)}"></label>
                <button class="btn small ghost" data-action="edit-chapter" data-id="${c.id}">Edit</button>
                <button class="btn small ghost" data-action="move-chapter" data-id="${c.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
                <button class="btn small ghost" data-action="move-chapter" data-id="${c.id}" data-dir="1" ${i === chapters.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
                <button class="btn small ghost danger" data-action="delete-chapter" data-id="${c.id}">Delete</button>
              </div></li>`).join('')}</ol>
              <p class="muted small">Chapters bought one by one cost ${money(sum)} in total; the full book is ${money(b.price)}. A chapter priced £0 is free to read and download.</p>` : empty('No chapters yet. Add one below, or upload a whole manuscript.')}
          </section>
          <section class="panel"><h2>Add a chapter</h2>
            <form class="form" data-form="add-chapter" data-book="${b.id}">
              <div class="row"><label>Chapter title<input name="title" maxlength="120" placeholder="Chapter ${chapters.length + 1}"></label>
              <label>Price (£)<input name="price" type="number" min="0" max="999" step="0.01" value="0.99"></label></div>
              <label>Release date and time <small>Optional. Leave empty to publish it straight away; followers are told when it comes out.</small><input type="datetime-local" name="releaseAt" min="${localInput(Date.now(), true)}"></label>
              <label>Text<textarea name="content" rows="8" placeholder="Paste the chapter here. Leave a blank line between paragraphs."></textarea></label>
              <label class="file">Or upload a file (.txt, .md or .html)<input type="file" name="file" accept=".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html"></label>
              <div class="actions"><button class="btn">Add chapter</button></div>
            </form>
          </section>
          <section class="panel"><h2>Upload a whole book</h2>
            <form class="form" data-form="manuscript" data-book="${b.id}">
              <p class="muted small">Upload a .txt, .md or .html manuscript. It is split into chapters at headings such as <code>Chapter 1: The Start</code> or <code># The Start</code>. You can review and set prices after.</p>
              <label class="file">Manuscript<input type="file" name="file" required accept=".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html"></label>
              <label>Price for each chapter (£)<input name="price" type="number" min="0" max="999" step="0.01" value="0.99"></label>
              <label class="radio"><input type="checkbox" name="firstFree" checked> Make the first chapter free</label>
              <div class="actions"><button class="btn">Upload and split</button></div>
            </form>
          </section>
        </div>
        <aside>
          <form class="panel form" data-form="edit-book" data-book="${b.id}"><h2>Book details</h2>${bookFields(b)}<div class="actions"><button class="btn">Save details</button></div></form>
          <section class="panel"><h2>Preview</h2>${cover(b, 'lg')}</section>
          ${statsPanel(b)}
          ${codesPanel(b)}
          <section class="panel"><h2>Sales</h2><p>${plural(S.salesOfBook(b.id).length, 'sale')} · £${S.salesOfBook(b.id).reduce((n, x) => n + x.amount, 0).toFixed(2)}</p>
            <button class="btn ghost small danger" data-action="delete-book" data-id="${b.id}">Delete book</button></section>
        </aside>
      </div>`;
  }

  function statsPanel(b) {
    const stats = S.chapterStats(b.id);
    const max = Math.max(1, ...stats.map((x) => x.readers));
    return `<section class="panel"><h2>Readers by chapter</h2>${stats.some((x) => x.readers) ? `<p class="muted small">How many people opened each chapter. A big drop shows where readers stop.</p><ul class="bars">${stats.map((x, i) => `<li><span class="bar-label">${i + 1}. ${esc(x.chapter.title)}</span><span class="bar-track"><i style="width:${Math.round((x.readers / max) * 100)}%"></i></span><b>${x.readers}</b></li>`).join('')}</ul>` : '<p class="muted small">No readers yet.</p>'}</section>`;
  }
  function codesPanel(b) {
    const list = S.codesFor(b.id);
    return `<section class="panel"><h2>Discount codes</h2>
      ${list.length ? `<ul class="codes">${list.map((c) => `<li><code>${esc(c.code)}</code><span>${c.percent}% off · used ${plural(c.uses, 'time')}</span><button class="btn small ghost" data-action="code-toggle" data-code="${esc(c.code)}" data-on="${c.active ? '' : '1'}">${c.active ? 'Turn off' : 'Turn on'}</button></li>`).join('')}</ul>` : '<p class="muted small">Share a code to give readers money off this book and its chapters.</p>'}
      <form class="form" data-form="code" data-book="${b.id}"><div class="row"><label>Code<input name="code" maxlength="16" placeholder="e.g. SPRING20" autocapitalize="characters"></label><label>Discount (%)<input name="percent" type="number" min="5" max="90" step="5" value="20"></label></div><div class="actions"><button class="btn small">Create code</button></div></form>
    </section>`;
  }
  /** Shrink an uploaded cover to at most 480 px wide, as a JPEG data URL. */
  function readCover(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Covers must be a JPEG, PNG or WebP image.'));
      if (file.size > 15 * 1024 * 1024) return reject(new Error('That image is over 15 MB.'));
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 480 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(img.src);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('That image could not be read.'));
      img.src = URL.createObjectURL(file);
    });
  }
  async function bookPatch(fd) {
    const patch = Object.fromEntries(fd);
    delete patch.cover;
    delete patch.removeCover;
    patch.ongoing = fd.get('ongoing') === 'on';
    const file = fd.get('cover');
    if (file && file.size) patch.image = await readCover(file);
    else if (fd.get('removeCover') === 'on') patch.image = null;
    return patch;
  }

  async function readTextFile(file) {
    if (!file) return '';
    if (file.size > 5 * 1024 * 1024) throw new Error('Files must be under 5 MB.');
    const text = await file.text();
    if (/\.html?$/i.test(file.name) || file.type === 'text/html') {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      doc.querySelectorAll('script,style,noscript').forEach((n) => n.remove());
      doc.querySelectorAll('h1,h2,h3').forEach((h) => h.replaceWith(`\n\n# ${h.textContent.trim()}\n\n`));
      doc.querySelectorAll('p,div,br,li').forEach((p) => p.after('\n\n'));
      return doc.body.textContent.replace(/[ \t]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    return text;
  }

  // ---------- modals ----------
  let modalReturn = null;
  function openModal(html, onSubmit) {
    if (modalRoot.hidden) modalReturn = document.activeElement;
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">${html}</div>`;
    const h = modalRoot.querySelector('.modal h2, .modal h1');
    if (h) h.id = 'modal-title';
    else modalRoot.querySelector('.modal').setAttribute('aria-label', 'Dialog');
    modalRoot.hidden = false;
    const form = modalRoot.querySelector('form');
    if (form && onSubmit)
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const ok = await onSubmit(new FormData(form), form);
          if (ok !== false) closeModal();
        } catch (err) {
          formError(form, err.message);
        }
      });
    (modalRoot.querySelector('[autofocus]') || modalRoot.querySelector('input,textarea,button'))?.focus();
  }
  function closeModal() {
    const wasOpen = !modalRoot.hidden;
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    if (wasOpen && modalReturn?.isConnected) modalReturn.focus();
    modalReturn = null;
  }
  /** Keep Tab and Shift+Tab inside an open dialog or the tour card. */
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  function keepFocusIn(box, e) {
    const items = [...box.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!items.length) { e.preventDefault(); box.focus(); return; }
    const firstEl = items[0];
    const lastEl = items[items.length - 1];
    const inside = box.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === firstEl || !inside)) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && (document.activeElement === lastEl || !inside)) { e.preventDefault(); firstEl.focus(); }
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const modal = !modalRoot.hidden && modalRoot.querySelector('.modal');
    const card = !modal && document.querySelector('#tour .tour-card');
    if (modal || card) keepFocusIn(modal || card, e);
  }, true);
  /** Bookpile's own confirmation dialog (the page cannot use the browser's confirm()). */
  function confirmModal(title, detail, okLabel, onOk, tone = 'danger') {
    openModal(
      `<h2>${esc(title)}</h2>${detail ? `<p>${esc(detail)}</p>` : ''}<form class="form"><div class="actions"><button class="btn ${tone === 'danger' ? 'danger-fill' : ''}" autofocus>${esc(okLabel)}</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      () => onOk()
    );
  }
  function giftModal(bookId, toId) {
    const u = S.me();
    const b = S.book(bookId);
    const targets = S.giftTargets(u, bookId).filter((t) => !S.ownsBook(t.id, bookId));
    if (!targets.length) return toast('Everyone you could give this to already has it.');
    openModal(
      `<h2>Give this book</h2><div class="buy-summary">${cover(b, 'sm')}<div><b>${esc(b.title)}</b><p class="price">${money(b.price)}</p></div></div>
      <form class="form"><fieldset><legend>Give it to</legend><ul class="check-list">${targets.map((t, i) => `<li><label class="radio"><input type="radio" name="to" value="${t.id}" ${(toId ? t.id === toId : i === 0) ? 'checked' : ''}> ${avatar(t, 'sm')} ${esc(t.name)}${S.isChild(t) ? ' <small>(your child)</small>' : ''}${S.lib(t.id).wishlist.includes(bookId) ? ' <span class="pill tiny ok">On their wishlist</span>' : ''}</label></li>`).join('')}</ul></fieldset>
      <label>Message <small>Optional</small><textarea name="note" rows="2" maxlength="300" placeholder="Happy reading!"></textarea></label>
      <p class="note">Demo checkout: no payment is taken.</p>
      <div class="actions"><button class="btn">Give for ${money(b.price)}</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        S.giftBook(bookId, fd.get('to'), fd.get('note'));
        toast(`Sent to ${S.user(fd.get('to')).name}`);
      }
    );
  }
  function lendModal(bookId) {
    const u = S.me();
    const b = S.book(bookId);
    const targets = S.lendTargets(u, bookId);
    if (!targets.length) return toast('There is nobody to lend this to.');
    openModal(
      `<h2>Lend this book</h2><div class="buy-summary">${cover(b, 'sm')}<div><b>${esc(b.title)}</b><p class="muted small">Your friend can read it for 14 days. You can lend each book you buy once.</p></div></div>
      <form class="form"><fieldset><legend>Lend it to</legend><ul class="check-list">${targets.map((t, i) => `<li><label class="radio"><input type="radio" name="to" value="${t.id}" ${i === 0 ? 'checked' : ''}> ${avatar(t, 'sm')} ${esc(t.name)}</label></li>`).join('')}</ul></fieldset>
      <div class="actions"><button class="btn">Lend for 14 days</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        S.lendBook(bookId, fd.get('to'));
        toast(`Lent to ${S.user(fd.get('to')).name} for 14 days`);
      }
    );
  }
  function inviteModal(gid) {
    const g = S.group(gid);
    const b = S.book(g.plan.bookId);
    const a = S.user(b.authorId);
    openModal(
      `<h2>Invite ${esc(a.name)}</h2><p>Ask the author of <b>${esc(b.title)}</b> to join your discussion and answer questions.</p>
      <form class="form"><label>Q&amp;A date<input type="date" name="at" required min="${localInput(Date.now() + 86400000)}" value="${localInput(Date.now() + 7 * 86400000)}"></label>
      <div class="actions"><button class="btn">Send invitation</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        S.inviteAuthor(gid, new Date(Date.parse(fd.get('at')) + 19 * 3600000).toISOString());
        toast(`Invitation sent to ${a.name}`);
      }
    );
  }
  function classModal() {
    openModal(
      `<h2>Start a class</h2><p>For teachers. You'll get a class code to give parents; they add their child from their Family page. Pupils post reactions only, and you can set a reading plan for the class.</p>
      <form class="form"><label>Class name<input name="name" required maxlength="60" placeholder="e.g. Oak Class" autofocus></label>
      <div class="actions"><button class="btn">Create class</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        const id = S.createClass(fd.get('name'));
        location.hash = `#/group/${id}`;
        toast(`Class created. The code is ${S.group(id).code}.`);
      }
    );
  }

  // ---------- recording a reading for a child ----------
  let rec = null;
  function readAudioFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^audio\//.test(file.type)) return reject(new Error('Choose an audio file.'));
      if (file.size > 1600000) return reject(new Error('That recording is over 1.5 MB. Try a shorter one.'));
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('That file could not be read.'));
      r.readAsDataURL(file);
    });
  }
  async function toggleRecording(childId, chId) {
    if (rec) {
      rec.recorder.stop();
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      toast("Bookpile can't use the microphone here. Upload a recording instead.", 'error');
      return;
    }
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    rec = { recorder, child: childId, chapter: chId, start: Date.now() };
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const seconds = (Date.now() - rec.start) / 1000;
      clearTimeout(rec.timer);
      rec = null;
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      try {
        const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
        S.addVoice(childId, chId, url, seconds);
        toast(`Saved. ${S.user(childId).name} can listen when they open this chapter.`);
      } catch (err) {
        toast(err.message || 'The recording could not be saved.', 'error');
        render();
      }
    };
    rec.timer = setTimeout(() => rec && rec.recorder.stop(), 120000);
    recorder.start();
    render();
    toast('Recording. Press "Stop and save" when you finish.');
  }

  function planModal(gid) {
    const g = S.group(gid);
    const members = g.members.map(S.user);
    const books = Object.values(S.state.books).filter((b) => b.published && S.approved(b) && members.every((m) => S.canSeeBook(m, b)));
    const piled = (b) => members.filter((m) => S.lib(m.id).pile.includes(b.id) || S.lib(m.id).reading.includes(b.id)).length;
    books.sort((a, b) => piled(b) - piled(a) || a.title.localeCompare(b.title));
    openModal(
      `<h2>Reading plan</h2><form class="form">
        <label>Book<select name="book">${books.map((b) => `<option value="${b.id}" ${g.plan?.bookId === b.id ? 'selected' : ''}>${esc(b.title)} (${plural(S.chaptersFor(S.me(), b.id).length, 'chapter')})${piled(b) ? `, in ${piled(b)} members' piles` : ''}</option>`).join('')}</select></label>
        <div class="row"><label>First chapter due<input type="date" name="start" value="${localInput(Date.now() + 7 * 86400000)}" required></label>
        <label>Then one chapter every<select name="gap"><option value="3">3 days</option><option value="7" selected>week</option><option value="14">2 weeks</option></select></label></div>
        <p class="muted small">Members can see the dates, where everyone is, and a discussion for each chapter.</p>
        <div class="actions"><button class="btn">Save plan</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        const start = Date.parse(fd.get('start')) + 20 * 3600000;
        const gap = Number(fd.get('gap')) * 86400000;
        const n = S.chaptersFor(S.me(), fd.get('book')).length;
        S.setPlan(gid, fd.get('book'), Array.from({ length: n }, (_, i) => new Date(start + i * gap).toISOString()));
        toast('Reading plan saved');
      }
    );
  }

  function switchUserModal() {
    const u = S.me();
    const row = (p) => `<li><button class="person-btn ${p.id === u.id ? 'on' : ''}" data-action="do-switch" data-id="${p.id}">${avatar(p, 'sm')}<span><b>${esc(p.name)}</b><small>${p.type === 'child' ? `Young reader · ${esc(S.user(p.parentId)?.name || '')}'s child` : p.isAuthor ? 'Author' : 'Reader'}</small></span></button></li>`;
    const adults = S.users().filter((p) => p.type === 'adult');
    const readers = adults.filter((p) => !p.isAuthor || S.booksBy(p.id).every((b) => b.section === 'kids'));
    const writers = adults.filter((p) => !readers.includes(p));
    const kids = S.users().filter((p) => p.type === 'child');
    openModal(
      `<h2>Switch account</h2><p class="muted small">This is a demo, so there are no passwords. Pick any account to see Bookpile as that person.</p>
      <h3>Grown-ups</h3><ul class="switch-list">${readers.map(row).join('')}</ul>
      <h3>Young readers</h3><ul class="switch-list">${kids.map(row).join('')}</ul>
      <details><summary>Authors (${writers.length})</summary><ul class="switch-list">${writers.map(row).join('')}</ul></details>
      <details><summary>Create a new account</summary>
        <form class="form">
          <label>Name<input name="name" required maxlength="40"></label>
          <fieldset><legend>Account type</legend>
            <label class="radio"><input type="radio" name="type" value="adult" checked> Grown-up</label>
            <label class="radio"><input type="radio" name="type" value="child"> Young reader (sees only the children's section)</label></fieldset>
          <label>Grown-up for a young reader's account<select name="parentId">${adults.map((p) => `<option value="${p.id}" ${p.id === u.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
          <label>Bio<input name="bio" maxlength="200"></label>
          <div class="actions"><button class="btn">Create and switch</button></div>
        </form></details>
      <p class="actions"><button class="btn ghost small danger" data-action="reset">Reset all demo data</button><button class="btn ghost small" data-action="close-modal">Close</button></p>`,
      (fd) => {
        S.createUser({ name: fd.get('name'), type: fd.get('type'), parentId: fd.get('parentId'), bio: fd.get('bio') });
        location.hash = '#/';
        toast('Account created');
      }
    );
  }

  function recommendModal(kind, id) {
    const u = S.me();
    const b = S.bookOfTarget(kind, id);
    const targets = S.recommendTargets(u, kind, id);
    const label = kind === 'book' ? b.title : `${S.chapter(id).title} (from ${b.title})`;
    if (!targets.length) {
      toast(S.isChild(u) ? 'Make some friends first, then you can recommend books to them.' : 'Add some friends first, then you can recommend books to them.');
      return;
    }
    openModal(
      `<h2>Recommend ${kind === 'book' ? 'this book' : 'this chapter'}</h2><p><b>${esc(label)}</b></p>
      <form class="form"><fieldset><legend>Send to</legend><ul class="check-list">${targets.map((t) => `<li><label class="radio"><input type="checkbox" name="to" value="${t.id}"> ${avatar(t, 'sm')} ${esc(t.name)}${S.isChild(t) && !S.isChild(u) ? ' <small>(your child)</small>' : ''}</label></li>`).join('')}</ul></fieldset>
      <label>Note (optional)<textarea name="note" rows="3" maxlength="500" placeholder="Why should they read it?"></textarea></label>
      <div class="actions"><button class="btn">Send recommendation</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        const n = S.recommend(fd.getAll('to'), kind, id, fd.get('note'));
        toast(`Recommended to ${plural(n, 'person', 'people')}`);
      }
    );
  }

  function buyModal(kind, id) {
    const u = S.me();
    const t = S.target(kind, id);
    const b = S.bookOfTarget(kind, id);
    if (S.isChild(u)) {
      const price = S.quote(kind, id).price;
      const left = S.allowanceLeft(u.id);
      if (price > 0 && left >= price) {
        openModal(
          `<h2>Use your pocket money?</h2><div class="buy-summary">${cover(b, 'sm')}<div><b>${esc(kind === 'book' ? b.title : t.title)}</b><p class="price">${money(price)}</p></div></div>
          <p>This uses ${pounds(price)} of your ${pounds(left)}. You will have ${pounds(left - price)} left this month.</p>
          <form class="form"><div class="actions"><button class="btn" autofocus>Yes, buy it</button><button type="button" class="btn ghost" data-action="close-modal">Not yet</button></div></form>`,
          () => {
            S.purchase(kind, id);
            toast(`It's yours! ${pounds(S.allowanceLeft(u.id))} pocket money left this month.`);
          }
        );
        return;
      }
      const res = attempt(() => S.purchase(kind, id));
      if (res === 'requested') toast(`We've asked ${S.carersOf(u).length > 1 ? 'your grown-ups' : first(S.user(u.parentId)) || 'your grown-up'}. You'll get it when they say yes.`);
      else if (res === 'already-requested') toast('You already asked for this one.');
      return;
    }
    const chapters = S.chaptersOf(b.id);
    const ownedChapters = chapters.filter((c) => S.ownsChapter(u.id, c.id) && c.price > 0).length;
    const q0 = S.quote(kind, id);
    openModal(
      `<h2>Buy ${kind === 'book' ? 'book' : 'chapter'}</h2>
      <div class="buy-summary">${cover(b, 'sm')}<div><b>${esc(kind === 'book' ? b.title : t.title)}</b>${kind === 'chapter' ? `<div class="muted small">Chapter ${b.chapterIds.indexOf(id) + 1} of ${esc(b.title)}</div>` : `<div class="muted small">${plural(chapters.length, 'chapter')}${ownedChapters ? `, you already own ${ownedChapters}` : ''}</div>`}<p class="price">${money(q0.price)}</p></div></div>
      ${q0.credit ? `<p class="note">You've already paid ${pounds(q0.credit)} for chapters of this book, so that comes off the price.</p>` : ''}
      <p class="note">Demo checkout: no payment is taken. After buying you can read it here and download it as an EPUB or plain text.</p>
      <form class="form"><label>Discount code <small>Optional</small><input name="code" data-input="code" data-kind="${kind}" data-id="${id}" maxlength="16" autocomplete="off" autocapitalize="characters"></label><p class="small" id="code-msg" aria-live="polite"></p>
      <div class="actions"><button class="btn" id="buy-btn" autofocus>Buy for ${money(q0.price)}</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        S.purchase(kind, id, String(fd.get('code') || '').trim() || undefined);
        toast(kind === 'book' ? `${b.title} is in your library` : `${t.title} is in your library`);
      }
    );
  }

  function groupModal() {
    const u = S.me();
    const fr = S.friendsOf(u.id).filter((f) => S.canConnect(u, f));
    openModal(
      `<h2>New group</h2><form class="form"><label>Group name<input name="name" required maxlength="60" placeholder="e.g. Thursday Book Club" autofocus></label>
      <fieldset><legend>Picture</legend>${picturePicker('picture', Thumbs.groupPictures, Thumbs.groupPictures[0].id)}</fieldset>
      <fieldset><legend>Add friends</legend>${fr.length ? `<ul class="check-list">${fr.map((f) => `<li><label class="radio"><input type="checkbox" name="m" value="${f.id}"> ${avatar(f, 'sm')} ${esc(f.name)}</label></li>`).join('')}</ul>` : '<p class="muted small">Add friends first, or start the group and add them later.</p>'}</fieldset>
      <div class="actions"><button class="btn">Create group</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => {
        const id = S.createGroup(fd.get('name'), fd.getAll('m'), fd.get('picture'));
        location.hash = `#/group/${id}`;
      }
    );
  }

  function profileModal() {
    const u = S.me();
    openModal(
      `<h2>Edit profile</h2><form class="form"><label>Name<input name="name" required maxlength="40" value="${esc(u.name)}"></label>
      <label>What should we call you? <small>Optional. Leave it empty and we use ${esc(callName({ ...u, callMe: '' }))}.</small><input name="callMe" maxlength="40" value="${esc(u.callMe || '')}" autocomplete="nickname"></label>
      <label>Bio<textarea name="bio" rows="3" maxlength="200">${esc(u.bio)}</textarea></label>
      <fieldset><legend>Profile picture</legend>${S.isChild(u) ? '<p class="muted small">Pick a picture for your page.</p>' : ''}${picturePicker('avatar', S.avatarChoices(u), u.avatar)}</fieldset>
      <div class="actions"><button class="btn">Save</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => S.updateProfile({ name: fd.get('name'), bio: fd.get('bio'), avatar: fd.get('avatar'), callMe: fd.get('callMe') })
    );
  }

  function chapterModal(id) {
    const c = S.chapter(id);
    openModal(
      `<h2>Edit chapter</h2><form class="form"><div class="row"><label>Title<input name="title" maxlength="120" value="${esc(c.title)}"></label>
      <label>Price (£)<input name="price" type="number" min="0" max="999" step="0.01" value="${c.price.toFixed(2)}"></label></div>
      ${!S.released(c) ? `<label>Release date and time <small>Leave empty to publish it now</small><input type="datetime-local" name="releaseAt" value="${c.releaseAt && !S.released(c) ? localInput(c.releaseAt, true) : ''}"></label>` : ''}
      <label>Text<textarea name="content" rows="14">${esc(c.content)}</textarea></label>
      <label class="file">Replace with a file (.txt, .md or .html)<input type="file" name="file" accept=".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html"></label>
      <div class="actions"><button class="btn">Save chapter</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      async (fd) => {
        const file = fd.get('file');
        const content = file && file.size ? await readTextFile(file) : fd.get('content');
        const patch = { title: fd.get('title'), price: fd.get('price'), content };
        if (fd.has('releaseAt')) patch.releaseAt = fd.get('releaseAt') || null;
        S.updateChapter(id, patch);
        toast('Chapter saved');
      }
    );
  }

  // ---------- downloads ----------
  function download(kind, id, format) {
    const u = S.me();
    if (!S.owns(u.id, kind, id)) return toast('Buy this first to download it.', 'error');
    const b = S.bookOfTarget(kind, id);
    const authorName = S.user(b.authorId)?.name || 'Unknown';
    const chapters = kind === 'book' ? S.chaptersOf(b.id) : [S.chapter(id)];
    const meta =
      kind === 'book'
        ? { id: b.id, title: b.title, author: authorName, description: b.blurb }
        : { id: `${b.id}-${id}`, title: `${S.chapter(id).title}`, subtitle: `Chapter ${b.chapterIds.indexOf(id) + 1} of ${b.title}`, author: authorName };
    const blob = format === 'txt' ? Epub.plainText(meta, chapters) : Epub.build(meta, chapters);
    const name = `${slug(b.title)}${kind === 'chapter' ? `-ch${b.chapterIds.indexOf(id) + 1}-${slug(S.chapter(id).title)}` : ''}.${format === 'txt' ? 'txt' : 'epub'}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(`Downloading ${name}`);
  }

  // ---------- events ----------
  const actions = {
    'switch-user': () => switchUserModal(),
    'do-switch': (d) => {
      S.switchUser(d.id);
      closeModal();
      location.hash = '#/';
      toast(`You are now ${S.me().name}`);
    },
    reset: () =>
      confirmModal('Reset all demo data?', 'Books you uploaded and everything you changed will be lost.', 'Reset demo data', () => {
        S.reset();
        location.hash = '#/';
        toast('Demo data reset');
      }),
    'close-modal': () => closeModal(),
    genre: (d) => {
      ui.genre[d.section] = d.genre;
      render();
    },
    rate: (d) => attempt(() => S.rate(d.kind, d.id, Number(d.n))),
    shelf: (d) => attempt(() => {
      S.setShelf(d.book, d.shelf || null);
      toast(d.shelf ? `Moved to ${SHELF_LABEL[d.shelf]}` : 'Removed from your shelves');
    }),
    buy: (d) => buyModal(d.kind, d.id),
    gift: (d) => giftModal(d.id, d.to),
    wish: (d) => attempt(() => {
      S.toggleWishlist(d.id);
      toast(S.lib(S.me().id).wishlist.includes(d.id) ? 'Added to your wishlist' : 'Removed from your wishlist');
    }),
    follow: (d) => attempt(() => {
      S.toggleFollow(d.kind, d.id);
      const on = S.follows(S.me().id, d.kind, d.id);
      toast(on ? (d.kind === 'author' ? `Following ${S.user(d.id).name}. New chapters will appear in your inbox.` : "We'll tell you when new chapters come out.") : 'Unfollowed');
    }),
    reader: (d) => {
      const p = readerPrefs;
      if (d.set === 'bigger') p.size = Math.min(1.6, Math.round((p.size + 0.15) * 100) / 100);
      if (d.set === 'smaller') p.size = Math.max(0.85, Math.round((p.size - 0.15) * 100) / 100);
      if (d.set === 'spacing') p.spacing = p.spacing === 'wide' ? 'normal' : 'wide';
      if (d.set === 'font') p.font = p.font === 'easy' ? 'book' : 'easy';
      if (d.set === 'night') p.night = !p.night;
      if (d.set === 'view') p.view = p.view === 'scroll' ? 'book' : 'scroll';
      saveReaderPrefs();
      ui.settingsOpen = isPhone();
      render();
    },
    age: (d) => {
      ui.age = d.age;
      render();
    },
    'clear-filters': (d) => {
      Object.assign(ui, { q: { ...ui.q, [d.section]: '' }, genre: { ...ui.genre, [d.section]: '' }, price: { ...ui.price, [d.section]: 'all' }, sort: { ...ui.sort, [d.section]: '' } });
      render();
    },
    plan: (d) => planModal(d.id),
    lend: (d) => lendModal(d.id),
    'invite-author': (d) => inviteModal(d.id),
    'visit-yes': (d) => attempt(() => {
      S.answerVisit(d.group, d.id, true);
      toast('Accepted. You can post in the group discussion now.');
    }),
    'visit-no': (d) => attempt(() => S.answerVisit(d.group, d.id, false)),
    'new-class': () => classModal(),
    'leave-class': (d) => confirmModal(`Take ${S.user(d.child).name} out of ${S.group(d.group).name}?`, '', 'Take out of class', () => S.leaveClass(d.child, d.group)),
    'remove-pupil': (d) => confirmModal(`Remove ${S.user(d.id).name} from the class?`, '', 'Remove pupil', () => S.leaveClass(d.id, d.group)),
    together: (d) => attempt(() => {
      S.readTogether(d.child, d.ch);
      toast(`Lovely. ${S.user(d.child).name} will see that you read it together.`);
    }),
    record: (d) => toggleRecording(d.child, d.ch),
    'delete-voice': (d) => confirmModal('Delete this recording?', '', 'Delete recording', () => S.deleteVoice(d.id)),
    page: (d) => turnPage(Number(d.dir)),
    'ra-start': () => raStart(),
    'cp-source': (d) => { ui.cpOther = !!d.other; render(); },
    'cp-open': (d) => openHelper(d.book || pageBook()),
    feedback: () => {
      document.querySelectorAll('.account-menu[open]').forEach((m) => m.removeAttribute('open'));
      feedbackModal();
    },
    'fb-filter': (d) => { ui.fbFilter = d.f; render(); },
    theme: (d) => {
      try { localStorage.setItem(THEME_KEY, d.t); } catch (e) { /* not kept */ }
      applyTheme();
      render();
      document.querySelector('.account-menu')?.setAttribute('open', '');
      document.querySelector(`.menu-theme [data-t="${d.t}"]`)?.focus();
    },
    'remove-carer': (d) => confirmModal(`Remove ${S.user(d.id).name}?`, `They will no longer be able to manage ${S.user(d.child).name}'s account.`, 'Remove', () => S.removeCarer(d.child, d.id)),
    'fb-done': (d) => fbToggleDone(d),
    tour: (d) => {
      document.querySelectorAll('.account-menu[open]').forEach((m) => m.removeAttribute('open'));
      startTour(d.kind || null, { fresh: true });
    },
    'tour-pause': () => pauseTour(),
    'tour-later': () => pauseTour(true) || drawTourPill(),
    'tour-restart': () => { tourSave(S.me().id, null); startTour(tour?.kind || null, { fresh: true }); },
    'tour-resume': () => {
      document.querySelectorAll('.account-menu[open]').forEach((m) => m.removeAttribute('open'));
      resumeTour();
    },
    'tour-forget': () => { tourSave(S.me().id, null); drawTourPill(); },
    'tour-step': (d) => {
      tour.i = Math.max(0, Math.min(tour.steps.length - 1, tour.i + Number(d.dir)));
      showStep();
    },
    'tour-end': (d) => endTour(!!d.offer),
    'kid-demo': (d) => {
      if (!attempt(() => S.signInChild(d.id, d.pin))) return;
      Object.assign(ui, { kidFamily: null, kidPick: null, pin: '' });
      location.hash = '#/';
      toast(`Hello, ${S.me().name}!`);
      S.firstSignIn();
      setTimeout(() => startTour(), 250);
    },
    'cp-close': () => {
      ui.drawer = { open: false, view: 'list' };
      drawHelper();
      main.querySelector('.cp-open')?.focus();
    },
    'cp-view': (d) => {
      Object.assign(ui.drawer, { open: true, view: d.view, id: d.id || ui.drawer.id, welcome: false, ...(d.book ? { book: d.book } : {}) });
      if (d.view === 'new') ui.cpBook = d.book || null;
      drawHelper();
      if (d.view === 'chat') scrollChat();
    },
    'cp-chat': (d) => {
      ui.drawer = { open: true, view: 'chat', id: d.id, book: d.book };
      drawHelper();
      scrollChat();
    },
    'cp-pick': (d) => {
      const f = document.querySelector('form[data-form=companion]');
      if (f) f.character.value = d.name;
      ui.cpName = d.name;
    },
    'cp-suggest': async () => {
      const f = document.querySelector('form[data-form=companion]');
      const b = S.book(f?.bookId?.value);
      if (!b || !sampleFn) return;
      ui.cpName = f.character.value;
      ui.cpSuggest = { bookId: b.id, busy: true };
      render();
      try {
        const list = await sampleFn.json(`List the named characters who appear in this excerpt of "${b.title}". Reply with only a JSON array of up to 6 objects like {"name": "Nell Archer", "who": "a short phrase saying who they are, with no spoilers"}.\n\n${knownText(S.me(), b).text.slice(0, 20000)}`, { modelTier: 'quick' });
        ui.cpSuggest = { bookId: b.id, list: (Array.isArray(list) ? list : []).filter((x) => x && x.name).slice(0, 6).map((x) => ({ name: String(x.name).slice(0, 60), who: String(x.who || '').slice(0, 120) })) };
      } catch (e) {
        ui.cpSuggest = null;
        toast(chatErrorText(e?.code), 'error');
      }
      render();
    },
    'cp-hello': (d) => companionReply(d.id, HELLO, true),
    'cp-prompt': (d) => companionReply(d.id, d.q),
    'cp-stop': () => chat.ctl?.abort(),
    'cp-reset': (d) => confirmModal('Start the conversation again?', 'The messages so far will be cleared.', 'Start again', () => { S.resetCompanion(d.id); chat.error = ''; }),
    'cp-delete': (d) => confirmModal(`Remove ${S.companion(d.id).character}?`, 'The conversation will be deleted.', 'Remove', () => {
      S.deleteCompanion(d.id);
      if (parse().parts[0] === 'companion') location.hash = '#/companion';
      else { ui.drawer.view = 'list'; drawHelper(); }
    }),
    'ra-toggle': () => raToggle(),
    'ra-stop': () => raStop(),
    'all-genres': () => {
      ui.allGenres = !ui.allGenres;
      render();
    },
    rail: (d, el) => {
      const r = el.parentElement.querySelector('.rail');
      r.scrollBy({ left: Number(d.dir) * r.clientWidth * 0.85, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    },
    'copy-year': () => {
      const text = yearText(S.me(), S.yearInReview(S.me().id));
      const fallback = () =>
        openModal(`<h2>Copy your year</h2><form class="form"><label>Select and copy<textarea rows="7" readonly id="year-text">${esc(text)}</textarea></label><div class="actions"><button type="button" class="btn ghost" data-action="close-modal">Done</button></div></form>`, () => {}) ||
        setTimeout(() => document.getElementById('year-text')?.select(), 0);
      try {
        navigator.clipboard.writeText(text).then(() => toast('Copied. Paste it into a message to share.'), fallback);
      } catch (e) {
        fallback();
      }
    },
    'clear-plan': (d) =>
      confirmModal('Remove the reading plan?', 'The schedule goes, but the discussion posts stay with the group.', 'Remove plan', () => attempt(() => S.clearPlan(d.id))),
    'delete-review': (d) => confirmModal('Delete your review?', '', 'Delete review', () => attempt(() => S.deleteReview(d.id))),
    'notifs-read': () => S.markNotificationsRead(),
    'friend-ok': (d) => attempt(() => {
      S.decideFriendship(d.id, true);
      toast('Thanks. They will be friends once every grown-up has said yes.');
    }),
    'friend-no': (d) => attempt(() => S.decideFriendship(d.id, false)),
    'code-toggle': (d) => attempt(() => S.setCodeActive(d.code, !!d.on)),
    download: (d) => download(d.kind, d.id, d.format),
    recommend: (d) => recommendModal(d.kind, d.id),
    'open-rec': (d, el, e) => {
      S.markRead(d.rec);
      location.hash = el.getAttribute('href');
    },
    'mark-read': (d) => S.markRead(d.rec),
    'lib-tab': (d) => {
      ui.libTab = d.tab;
      render();
    },
    'add-friend': (d) => attempt(() => {
      S.sendFriendRequest(d.id);
      toast('Friend request sent');
    }),
    accept: (d) => attempt(() => {
      const res = S.respondFriendRequest(d.id, true);
      toast(res === 'needs-approval' ? "We've asked your grown-up. You'll be friends when they say yes." : `You and ${S.user(d.id).name} are now friends`);
    }),
    decline: (d) => attempt(() => S.respondFriendRequest(d.id, false)),
    'cancel-request': (d) => S.cancelFriendRequest(d.id),
    unfriend: (d) => confirmModal(`Remove ${S.user(d.id).name} as a friend?`, '', 'Remove friend', () => S.unfriend(d.id)),
    'new-group': () => groupModal(),
    'add-member': (d) => attempt(() => S.addToGroup(d.group, d.id)),
    'remove-member': (d) => attempt(() => S.removeFromGroup(d.group, d.id)),
    'leave-group': (d) =>
      confirmModal('Leave this group?', '', 'Leave group', () => {
        S.removeFromGroup(d.id, S.me().id);
        location.hash = '#/friends';
      }),
    'group-picture': (d) => {
      const g = S.group(d.id);
      openModal(
        `<h2>Group picture</h2><form class="form">${picturePicker('picture', Thumbs.groupPictures, g.picture)}<div class="actions"><button class="btn">Save picture</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
        (fd) => S.setGroupPicture(d.id, fd.get('picture'))
      );
    },
    'rename-group': (d) =>
      openModal(
        `<h2>Rename group</h2><form class="form"><label>Group name<input name="name" required maxlength="60" value="${esc(S.group(d.id).name)}" autofocus></label><div class="actions"><button class="btn">Save name</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
        (fd) => S.renameGroup(d.id, fd.get('name'))
      ),
    'delete-group': (d) =>
      confirmModal('Delete this group for everyone?', 'Its reading plan and discussion are deleted too.', 'Delete group', () => {
        S.deleteGroup(d.id);
        location.hash = '#/friends';
      }),
    approve: (d) => attempt(() => {
      S.resolveRequest(d.req, true);
      toast('Bought. It is in their library now.');
    }),
    deny: (d) => attempt(() => S.resolveRequest(d.req, false)),
    'edit-profile': () => profileModal(),
    'become-author': () => attempt(() => {
      S.becomeAuthor();
      S.setMode('author');
      toast('Your author account is ready. Start with a new book.');
    }),
    mode: (d) => attempt(() => {
      S.setMode(d.mode);
      location.hash = d.mode === 'author' ? '#/author' : '#/';
    }),
    'sign-out': () => {
      S.signOut();
      ui.loginTab = 'reader';
      ui.kidFamily = null;
      ui.kidPick = null;
      history.replaceState(null, '', '#/');
      render();
    },
    'login-tab': (d) => {
      ui.loginTab = d.tab;
      ui.signup = false;
      render();
    },
    'show-signup': (d) => {
      ui.signup = !!d.on;
      render();
    },
    'demo-login': (d) => {
      const f = main.querySelector('form[data-form=login]');
      f.email.value = d.email;
      f.password.value = 'bookpile';
      submitForm(f);
    },
    'kid-family': (d) => {
      ui.kidFamily = d.email;
      ui.kidPick = null;
      ui.pin = '';
      render();
    },
    'kid-pick': (d) => {
      ui.kidPick = d.id;
      ui.pin = '';
      render();
    },
    'kid-back': () => {
      if (ui.kidPick) ui.kidPick = null;
      else ui.kidFamily = null;
      ui.pin = '';
      render();
    },
    pin: (d) => {
      if (d.key === 'del') ui.pin = (ui.pin || '').slice(0, -1);
      else if ((ui.pin || '').length < 4) ui.pin = (ui.pin || '') + d.key;
      if (ui.pin.length === 4) {
        const ok = attempt(() => S.signInChild(ui.kidPick, ui.pin));
        ui.pin = '';
        if (ok) {
          ui.kidFamily = null;
          ui.kidPick = null;
          location.hash = '#/';
          S.firstSignIn();
          setTimeout(() => startTour(), 250);
          toast(`Hello, ${S.me().name}!`);
          return;
        }
      }
      render();
    },
    publish: (d) => attempt(() => {
      S.updateBook(d.id, { published: !!d.on });
      const b = S.book(d.id);
      toast(!d.on ? 'Unpublished. Existing buyers keep access.' : b.section === 'kids' ? "Sent to the Bookpile team. It goes live once it's approved." : 'Published. Readers can find it now.');
    }),
    'edit-chapter': (d) => chapterModal(d.id),
    'move-chapter': (d) => attempt(() => S.moveChapter(d.id, Number(d.dir))),
    'delete-chapter': (d) => confirmModal(`Delete "${S.chapter(d.id).title}"?`, '', 'Delete chapter', () => S.deleteChapter(d.id)),
    'delete-book': (d) =>
      confirmModal('Delete this book?', 'All its chapters are deleted too.', 'Delete book', () => {
        S.deleteBook(d.id);
        location.hash = '#/author';
      }),
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    e.preventDefault();
    fn(el.dataset, el, e);
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'cp-input') {
      (ui.cpDraft ||= {})[el.form.dataset.id] = el.value;
      el.style.height = 'auto';
      el.style.height = `${Math.min(160, el.scrollHeight)}px`;
    }
    if (el.dataset.input === 'search') {
      ui.q[el.dataset.section] = el.value;
      document.getElementById('results').innerHTML = catalogResults(el.dataset.section);
    } else if (el.dataset.input === 'code') {
      const q = S.quote(el.dataset.kind, el.dataset.id, el.value.trim());
      const msg = document.getElementById('code-msg');
      const btn = document.getElementById('buy-btn');
      if (!el.value.trim()) msg.textContent = '';
      else msg.textContent = q.applied ? `${q.percent}% off applied.` : 'That code does not work for this book.';
      msg.className = `small ${el.value.trim() && !q.applied ? 'error-text' : 'ok-text'}`;
      btn.textContent = `Buy for ${money(q.price)}`;
    } else if (el.dataset.input === 'people') {
      ui.peopleQ = el.value;
      document.getElementById('people-results').innerHTML = peopleResults(S.me(), S.discoverPeople(S.me(), ui.peopleQ));
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.change === 'voice-file') {
      readAudioFile(el.files[0])
        .then((url) => {
          S.addVoice(el.dataset.child, el.dataset.ch, url, 0);
          toast(`Saved. ${S.user(el.dataset.child).name} can listen when they open this chapter.`);
        })
        .catch((err) => toast(err.message, 'error'));
      return;
    }
    if (el.dataset.change === 'reader-tint') {
      readerPrefs.tint = el.value;
      saveReaderPrefs();
      ui.settingsOpen = isPhone();
      render();
      return;
    }
    if (el.dataset.change === 'cp-book') {
      ui.cpBook = el.value;
      ui.cpName = document.querySelector('form[data-form=companion]')?.character.value || '';
      ui.cpSuggest = null;
      render();
      return;
    }
    if (el.dataset.change === 'ra-rate' || el.dataset.change === 'ra-voice') {
      if (el.dataset.change === 'ra-rate') readerPrefs.raRate = Number(el.value);
      else readerPrefs.raVoice = el.value;
      saveReaderPrefs();
      if (RA.on && !RA.paused) raSpeak(); // the new speed or voice, from this sentence
      return;
    }
    if (el.dataset.change === 'filter') {
      ui[el.dataset.key][el.dataset.section] = el.value;
      document.getElementById('results').innerHTML = catalogResults(el.dataset.section);
      return;
    }
    if (el.dataset.change === 'chapter-price') {
      attempt(() => {
        S.updateChapter(el.dataset.id, { price: el.value });
        toast('Price updated');
      });
    }
  });

  document.addEventListener(
    'error',
    (e) => {
      if (e.target instanceof HTMLImageElement && e.target.parentElement?.classList.contains('cover')) {
        e.target.parentElement.classList.remove('has-image');
        e.target.remove();
      }
    },
    true
  );

  // the Bookpile team must open every chapter of a book before approving it
  document.addEventListener(
    'toggle',
    (e) => {
      if (e.target instanceof HTMLDetailsElement && e.target.open && e.target.closest('.review-item')) e.target.dataset.seen = '1';
    },
    true
  );

  document.addEventListener('keydown', (e) => {
    if (tour) {
      if (e.key === 'Escape') { e.preventDefault(); pauseTour(); return; }
      if (tour.resumeAt !== undefined) return;
      if (e.key === 'ArrowRight' && !tour.steps[tour.i].end) { e.preventDefault(); actions['tour-step']({ dir: 1 }); }
      if (e.key === 'ArrowLeft' && tour.i) { e.preventDefault(); actions['tour-step']({ dir: -1 }); }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.id === 'cp-input') {
      e.preventDefault();
      submitForm(e.target.form);
      return;
    }
    if (e.key === 'Escape' && !modalRoot.hidden) closeModal();
    if (!S.signedIn() && ui.kidPick && /^[0-9]$|^Backspace$/.test(e.key)) {
      e.preventDefault();
      actions.pin({ key: e.key === 'Backspace' ? 'del' : e.key });
      return;
    }
    if (RA.on && e.key === 'Escape' && modalRoot.hidden) raStop();
    if (e.key === 'Escape' && ui.drawer.open && modalRoot.hidden && !e.defaultPrevented) actions['cp-close']();
    if (bk && modalRoot.hidden && !e.target.closest('input, textarea, select, [contenteditable]') && !e.altKey && !e.metaKey && !e.ctrlKey) {
      if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && e.target.closest('#book'))) { e.preventDefault(); turnPage(1); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); turnPage(-1); }
    }
  });

  // Forms without native submission. Claude shows the published page in a
  // sandboxed frame that blocks form submission, so a submit button or the
  // Enter key sends our own submit event instead (it never leaves the page).
  function submitForm(form, submitter = null) {
    if (!form || !form.reportValidity()) return;
    const btn = submitter || form.querySelector('button:not([type]), button[type=submit], input[type=submit]');
    let ev;
    try {
      ev = new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: btn || null });
    } catch (err) {
      ev = new Event('submit', { bubbles: true, cancelable: true });
    }
    form.dispatchEvent(ev);
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button, input[type=submit]');
    if (!btn || !btn.form || btn.disabled) return;
    if ((btn.getAttribute('type') || 'submit').toLowerCase() !== 'submit') return;
    e.preventDefault(); // no native submission
    submitForm(btn.form, btn);
  }, true);
  document.addEventListener('keydown', (e) => {
    const el = e.target;
    if (e.key !== 'Enter' || e.isComposing || !el.form || !el.matches('input:not([type=button]):not([type=submit]):not([type=file])')) return;
    e.preventDefault();
    submitForm(el.form);
  }, true);

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    const kind = form.dataset.form;
    if (!kind) return;
    e.preventDefault();
    const fd = new FormData(form, e.submitter);
    try {
      if (kind === 'new-book') {
        const patch = await bookPatch(fd);
        const id = S.createBook(patch);
        S.updateBook(id, { ongoing: patch.ongoing, ageBand: patch.ageBand, waitFree: patch.waitFree, ...(patch.image ? { image: patch.image } : {}) });
        location.hash = `#/author/book/${id}`;
        toast('Draft created. Now add chapters.');
      } else if (kind === 'edit-book') {
        S.updateBook(form.dataset.book, await bookPatch(fd));
        const b = S.book(form.dataset.book);
        toast(b.section === 'kids' && b.published && b.review === 'pending' ? 'Saved and sent to the Bookpile team for review' : 'Details saved');
      } else if (kind === 'login') {
        const as = fd.get('as');
        const m = S.signIn(fd.get('email'), fd.get('password'), as);
        S.firstSignIn();
        location.hash = m === 'author' ? '#/author' : as === 'parent' ? '#/family' : '#/';
        setTimeout(() => startTour(as === 'parent' ? 'parent' : null), 250);
        if (!location.hash || location.hash === '#/') render();
        toast(`Welcome back, ${callName(S.me())}`);
      } else if (kind === 'signup') {
        const m = S.signUp({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password'), as: fd.get('as'), callMe: fd.get('callMe') });
        location.hash = m === 'author' ? '#/author/new' : '#/';
        S.firstSignIn();
        setTimeout(() => startTour(), 250);
        toast(m === 'author' ? 'Welcome to Bookpile. Start your first book.' : 'Welcome to Bookpile');
      } else if (kind === 'companion') {
        const inPanel = !!form.closest('#cp-drawer');
        const id = S.createCompanion({ bookId: fd.get('bookId'), bookTitle: fd.get('bookTitle'), bookAuthor: fd.get('bookAuthor'), character: fd.get('character'), about: fd.get('about'), progress: fd.get('progress') });
        Object.assign(ui, { cpName: '', cpSuggest: null, cpBook: null });
        if (inPanel) {
          ui.drawer = { ...ui.drawer, open: true, view: 'chat', id, welcome: false };
          drawHelper();
        } else location.hash = `#/companion/${id}`;
        if (sampleFn) setTimeout(() => companionReply(id, HELLO, true), 0);
      } else if (kind === 'cp-send') {
        const text = String(fd.get('text') || '').trim();
        if (!text) return;
        (ui.cpDraft ||= {})[form.dataset.id] = '';
        companionReply(form.dataset.id, text);
      } else if (kind === 'add-carer') {
        const id = S.addCarer(form.dataset.child, fd.get('email'));
        toast(`${S.user(id).name} can now help look after ${S.user(form.dataset.child).name}'s account.`);
      } else if (kind === 'kid-family') {
        const kids = S.familyFor(fd.get('email'));
        if (!kids.length) throw new Error("We couldn't find young readers for that email. Check it with your grown-up.");
        ui.kidFamily = fd.get('email');
        render();
      } else if (kind === 'add-child') {
        const id = S.addChild({ name: fd.get('name'), pin: fd.get('pin'), ageBand: fd.get('ageBand') });
        toast(`${S.user(id).name} can now sign in as a young reader with your email and their PIN.`);
      } else if (kind === 'review') {
        S.writeReview(form.dataset.book, { text: fd.get('text'), reaction: fd.get('reaction') });
        toast(S.isChild(S.me()) ? 'Thanks for telling us!' : 'Review posted');
      } else if (kind === 'post') {
        S.postInGroup(form.dataset.group, form.dataset.chapter, { text: fd.get('text'), reaction: fd.get('reaction') });
      } else if (kind === 'child-settings') {
        S.setChildSettings(form.dataset.child, { allowance: fd.get('allowance'), ageBand: fd.get('ageBand'), approveFriends: fd.get('approveFriends') === 'on', helperOn: fd.get('helperOn') === 'on' });
        if (fd.get('pin')) S.setChildPin(form.dataset.child, fd.get('pin'));
        toast('Settings saved');
      } else if (kind === 'review-decision') {
        const yes = fd.get('decision') === 'approve';
        const bookId = form.dataset.book;
        if (!yes) {
          S.decideReview(bookId, false, fd.get('note'));
          toast('Sent back to the author with your note');
        } else {
          const item = form.closest('.review-item');
          if ([...item.querySelectorAll('details.discussion')].some((d) => !d.dataset.seen)) throw new Error('Open and read every chapter before approving.');
          if (fd.getAll('check').length < 3) throw new Error('Tick each check before approving.');
          const b = S.book(bookId);
          confirmModal(`Approve ${b.title}?`, `It goes live in the children's section${b.ageBand ? ` for ${S.AGE_BANDS[b.ageBand]}` : ''} straight away, and the author is told.`, 'Approve and publish', () => {
            S.decideReview(bookId, true, fd.get('note'));
            toast("Approved. It's live in the children's section.");
          }, 'ok');
        }
      } else if (kind === 'join-class') {
        const id = S.joinClass(form.dataset.child, fd.get('code'));
        toast(`${S.user(form.dataset.child).name} has joined ${S.group(id).name}`);
      } else if (kind === 'code') {
        S.createCode(form.dataset.book, fd.get('code'), fd.get('percent'));
        toast('Code created');
      } else if (kind === 'add-chapter') {
        const file = fd.get('file');
        let content = fd.get('content');
        let title = fd.get('title');
        if (file && file.size) {
          content = await readTextFile(file);
          if (!title) title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        }
        const releaseAt = fd.get('releaseAt') || null;
        S.addChapter(form.dataset.book, { title, price: fd.get('price'), content, releaseAt });
        toast(releaseAt ? `Chapter scheduled for ${dateStr(Date.parse(releaseAt))}` : 'Chapter added');
      } else if (kind === 'manuscript') {
        const text = await readTextFile(fd.get('file'));
        const parts = S.splitManuscript(text);
        const price = fd.get('price');
        const ids = S.addChapters(
          form.dataset.book,
          parts.map((p, i) => ({ ...p, price: i === 0 && fd.get('firstFree') && !S.book(form.dataset.book).chapterIds.length ? 0 : price }))
        );
        toast(`Added ${plural(ids.length, 'chapter')}`);
      }
    } catch (err) {
      formError(form, err.message);
    }
  });

  S.load();
  S.onChange(render);
  window.addEventListener('hashchange', () => {
    closeModal();
    render();
    window.scrollTo(0, 0);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'bookpile.state') {
      S.load();
      render();
    }
  });
  render();
})();
