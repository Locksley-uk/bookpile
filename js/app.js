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
  const SHELF_LABEL = { reading: 'Reading now', pile: 'Book pile', finished: 'Finished' };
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

  function toast(msg, kind = '') {
    toastEl.textContent = msg;
    toastEl.className = `toast show ${kind}`;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => (toastEl.className = 'toast'), 2800);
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

  function cover(b, size = '') {
    const author = S.user(b.authorId);
    // The drawn cover sits underneath; a cover image, when there is one, covers it.
    // If the image fails to load it is removed (see the error listener below).
    return `<div class="cover ${size} ${b.section === 'kids' ? 'kids-cover' : ''}${b.image ? ' has-image' : ''}" style="--c:${esc(b.color)}">
      <span class="cover-title">${esc(b.title)}</span><span class="cover-author">${esc(author?.name || '')}</span>${b.image ? `<img src="${esc(b.image)}" alt="" loading="lazy" decoding="async">` : ''}</div>`;
  }

  function stars(avg, count) {
    const full = Math.round(avg);
    const s = Array.from({ length: 5 }, (_, i) => `<span class="${i < full ? 'on' : ''}">★</span>`).join('');
    return `<span class="stars" title="${count ? `${avg.toFixed(1)} from ${plural(count, 'rating')}` : 'No ratings yet'}">${s}<small>${count ? `${avg.toFixed(1)} (${count})` : 'No ratings'}</small></span>`;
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
      <span class="bc-price">${money(b.price)}</span>${extra}
    </a>`;
  }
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

  // ---------- router ----------
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, query] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    return { parts, query: new URLSearchParams(query || '') };
  }
  const ui = { q: { adults: '', kids: '' }, genre: { adults: '', kids: '' }, peopleQ: '', libTab: 'reading' };

  function render() {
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
      author: () => author(a, parts[2], query),
    };
    try {
      view = (views[page || ''] || (() => notFound()))();
    } catch (e) {
      console.error(e);
      view = `<section class="panel"><h1>Something went wrong</h1><p>${esc(e.message)}</p><p><a href="#/">Go home</a></p></section>`;
    }
    document.body.classList.toggle('kids', kids);
    document.body.classList.toggle('child-account', S.isChild(u));
    headerEl.innerHTML = header(page || '', kids);
    main.innerHTML = view;
    const title = main.querySelector('h1')?.textContent;
    document.title = title ? `${title} · Bookpile` : 'Bookpile';
  }

  function header(page, kids) {
    const u = S.me();
    const child = S.isChild(u);
    const unread = S.unreadCount(u.id);
    const links = child
      ? [['', 'Home'], ['library', 'My books'], ['friends', 'Friends'], ['inbox', 'Inbox', unread]]
      : [['', 'Discover'], ['kids', "Children's"], ['library', 'Library'], ['friends', 'Friends'], ['inbox', 'Inbox', unread], ['author', 'Authors']];
    const nav = links
      .map(([p, label, n]) => `<a href="#/${p}" class="${page === p || (p === 'kids' && kids && !child && ['book', 'read', 'kids'].includes(page)) ? 'active' : ''}">${label}${n ? ` <b class="badge">${n}</b>` : ''}</a>`)
      .join('');
    return `<div class="bar">
      <a class="brand" href="#/"><span class="logo" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="#mark"/></svg></span>Bookpile${child || kids ? '<em>Kids</em>' : ''}</a>
      <nav aria-label="Main">${nav}</nav>
      <div class="me">
        <a href="#/profile/${u.id}" class="me-link" title="Your profile">${avatar(u, 'sm')}<span class="me-name">${esc(u.name)}</span></a>
        <button class="btn ghost small" data-action="switch-user">Switch</button>
      </div>
    </div>
    ${kids && !child ? `<div class="section-banner">You're in the children's section. Books here are written for young readers. <a href="#/">Back to the main section</a></div>` : ''}`;
  }

  const notFound = () => `<section class="panel"><h1>Page not found</h1><p><a href="#/">Go home</a></p></section>`;
  const blocked = (msg = "This part of Bookpile isn't available on a young reader's account.") =>
    `<section class="panel center"><h1>Not here</h1><p>${esc(msg)}</p><p><a class="btn" href="#/">Go home</a></p></section>`;

  // ---------- catalogue ----------
  function catalog(section) {
    const u = S.me();
    const child = S.isChild(u);
    const all = S.visibleBooks(u, section);
    const genres = [...new Set(all.map((b) => b.genre))].sort();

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
           <p>Buy a whole book or just the chapter you want. Download it as an ebook, rate it, and see what your friends have in their pile.</p></section>`;

    return `${hero}
      <section class="toolbar">
        <label class="search"><span class="sr">Search</span><input type="search" placeholder="Search titles and authors" value="${esc(ui.q[section])}" data-input="search" data-section="${section}"></label>
        <div class="chips" role="group" aria-label="Genre">
          <button class="chip ${!ui.genre[section] ? 'on' : ''}" data-action="genre" data-section="${section}" data-genre="">All</button>
          ${genres.map((g) => `<button class="chip ${ui.genre[section] === g ? 'on' : ''}" data-action="genre" data-section="${section}" data-genre="${esc(g)}">${esc(g)}</button>`).join('')}
        </div>
      </section>
      <div id="results">${catalogResults(section)}</div>
      ${recs.length ? `<section><h2>Recommended to you</h2><div class="rec-strip">${recs.map(({ r, b }) => recCard(r, b)).join('')}</div></section>` : ''}
      <section><h2>${child ? 'Your friends are reading' : section === 'kids' ? 'Your family and friends are reading' : 'Friends are reading'}</h2>
        ${friendItems.length ? `<div class="friend-strip">${friendItems.map(({ f, b }) => `<a class="friend-read" href="#/book/${b.id}">${cover(b, 'xs')}<span>${avatar(f, 'sm')} <b>${esc(f.name.split(' ')[0])}</b> is reading <i>${esc(b.title)}</i></span></a>`).join('')}</div>` : empty(`Nobody you know is reading a book here right now. <a href="#/friends">Find friends</a>.`)}
      </section>
      <section><h2>Top rated</h2>${grid(top)}</section>
      <section><h2>New</h2>${grid(fresh)}</section>
      <section><h2>All books</h2><p class="muted">${plural(all.length, 'book')}. ${free.some((b) => b.price === 0) ? 'Every book has a free first chapter, and some are free to read in full.' : 'Every book has a free first chapter.'}</p>${grid([...all].sort((a, b) => a.title.replace(/^The /, '').localeCompare(b.title.replace(/^The /, ''))))}</section>`;
  }
  const heroMark = '<svg class="hero-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#mark"/></svg>';
  function catalogResults(section) {
    const q = ui.q[section].trim().toLowerCase();
    const g = ui.genre[section];
    if (!q && !g) return '';
    const books = S.visibleBooks(S.me(), section).filter(
      (b) => (!g || b.genre === g) && (!q || b.title.toLowerCase().includes(q) || (S.user(b.authorId)?.name || '').toLowerCase().includes(q) || b.genre.toLowerCase().includes(q))
    );
    return `<section><h2>${plural(books.length, 'result')}</h2>${grid(books, 'No books match. Try another search.')}</section>`;
  }
  function recCard(r, b) {
    const from = S.user(r.from);
    const label = r.kind === 'chapter' ? `Chapter: ${S.chapter(r.targetId).title}` : b.title;
    const href = r.kind === 'chapter' ? `#/read/${r.targetId}` : `#/book/${b.id}`;
    return `<a class="rec-card" href="${href}" data-action="open-rec" data-rec="${r.id}">${cover(b, 'xs')}<span><b>${esc(from.name)}</b> recommends <i>${esc(label)}</i>${r.note ? `<q>${esc(r.note)}</q>` : ''}</span></a>`;
  }

  // ---------- book ----------
  function downloadButtons(kind, id) {
    return `<span class="dl"><button class="btn small${kind === 'chapter' ? ' ghost' : ''}" data-action="download" data-kind="${kind}" data-id="${id}" data-format="epub">Download EPUB</button><button class="btn small ghost" data-action="download" data-kind="${kind}" data-id="${id}" data-format="txt">.txt</button></span>`;
  }
  function buyButton(kind, id, label) {
    const u = S.me();
    const price = S.priceOf(kind, id);
    if (S.isChild(u)) {
      const pending = S.requestsBy(u.id).some((r) => r.kind === kind && r.targetId === id && r.status === 'pending');
      return pending ? `<span class="pill wait">Asked a grown-up</span>` : `<button class="btn ${kind === 'book' ? '' : 'small'}" data-action="buy" data-kind="${kind}" data-id="${id}">Ask a grown-up · ${money(price)}</button>`;
    }
    return `<button class="btn ${kind === 'book' ? '' : 'small'}" data-action="buy" data-kind="${kind}" data-id="${id}">${label} · ${money(price)}</button>`;
  }

  function bookPage(b) {
    const u = S.me();
    if (!b) return notFound();
    if (!S.canSeeBook(u, b)) return S.isChild(u) ? blocked('This book is for grown-ups.') : notFound();
    const author = S.user(b.authorId);
    const chapters = S.chaptersOf(b.id);
    const r = S.avgRating('book', b.id);
    const ownsAll = S.ownsBook(u.id, b.id);
    const shelf = S.shelfOf(u.id, b.id);
    const sumChapters = chapters.reduce((n, c) => n + c.price, 0);
    const onIt = friendsOnBook(u, b);
    const isAuthor = b.authorId === u.id;
    const kidsForGift = !S.isChild(u) && b.section === 'kids' ? S.childrenOf(u.id) : [];

    return `<article class="book-page">
      <div class="book-head">
        ${cover(b, 'lg')}
        <div class="book-info">
          <p class="eyebrow">${esc(b.genre)}${b.section === 'kids' ? " · Children's" : ''}${!b.published ? ' · <span class="pill">Draft</span>' : ''}</p>
          <h1>${esc(b.title)}</h1>
          <p class="by">by ${personLink(u, author, false)}</p>
          <p>${stars(r.avg, r.count)}</p>
          <p class="blurb">${esc(b.blurb)}</p>
          <p class="muted">${plural(chapters.length, 'chapter')} · ${words(chapters.map((c) => c.content).join(' ')).toLocaleString()} words</p>
          <div class="actions">
            ${ownsAll ? `<span class="pill ok">${b.price === 0 ? 'Free' : isAuthor ? 'Your book' : 'In your library'}</span>${downloadButtons('book', b.id)}` : `${buyButton('book', b.id, 'Buy full book')}${sumChapters > b.price ? `<span class="muted small">Chapters separately: ${money(sumChapters)}</span>` : ''}`}
          </div>
          ${kidsForGift.length ? `<div class="actions">${kidsForGift.map((c) => (S.ownsBook(c.id, b.id) ? `<span class="pill ok">${esc(c.name)} has this</span>` : `<button class="btn ghost small" data-action="gift" data-child="${c.id}" data-kind="book" data-id="${b.id}">Buy for ${esc(c.name)} · ${money(b.price)}</button>`)).join('')}</div>` : ''}
          <div class="shelf-row" role="group" aria-label="Your shelves">
            ${S.SHELVES.map((k) => `<button class="chip ${shelf === k ? 'on' : ''}" data-action="shelf" data-book="${b.id}" data-shelf="${shelf === k ? '' : k}" aria-pressed="${shelf === k}">${SHELF_LABEL[k]}</button>`).join('')}
            <button class="chip" data-action="recommend" data-kind="book" data-id="${b.id}">Recommend</button>
          </div>
          <p>${rateInput('book', b.id, 'Rate this book')}</p>
          ${onIt.length ? `<p class="friends-on">${onIt.map(({ f, sh }) => `${avatar(f, 'sm')} <b>${esc(f.name.split(' ')[0])}</b> ${sh === 'reading' ? 'is reading it' : sh === 'pile' ? 'has it in their pile' : 'finished it'}`).join(' · ')}</p>` : ''}
          ${isAuthor ? `<p><a class="btn ghost small" href="#/author/book/${b.id}">Edit in author section</a></p>` : ''}
        </div>
      </div>
      <section>
        <h2>Chapters</h2>
        <ol class="chapters">
          ${chapters
            .map((c, i) => {
              const cr = S.avgRating('chapter', c.id);
              const has = S.ownsChapter(u.id, c.id);
              return `<li class="chapter">
                <div class="ch-main">
                  <span class="ch-num">${i + 1}</span>
                  <div><a href="#/read/${c.id}" class="ch-title">${esc(c.title)}</a>
                  <div class="muted small">${words(c.content)} words · ${c.price === 0 ? 'Free' : money(c.price)} ${stars(cr.avg, cr.count)}</div></div>
                </div>
                <div class="ch-actions">
                  ${has ? `<a class="btn small ghost" href="#/read/${c.id}">Read</a>${downloadButtons('chapter', c.id)}` : `<a class="btn small ghost" href="#/read/${c.id}">Preview</a>${buyButton('chapter', c.id, 'Buy chapter')}`}
                  <button class="btn small ghost" data-action="recommend" data-kind="chapter" data-id="${c.id}">Recommend</button>
                  ${rateInput('chapter', c.id, '')}
                </div>
              </li>`;
            })
            .join('')}
        </ol>
      </section>
      <section><h2>More by ${esc(author.name)}</h2>${grid(S.booksBy(author.id).filter((x) => x.id !== b.id && x.published && S.canSeeBook(u, x)).slice(0, 6), 'No other books yet.')}</section>
    </article>`;
  }

  // ---------- reader ----------
  function reader(c) {
    const u = S.me();
    if (!c) return notFound();
    const b = S.book(c.bookId);
    if (!S.canSeeBook(u, b)) return S.isChild(u) ? blocked('This book is for grown-ups.') : notFound();
    const ids = b.chapterIds;
    const i = ids.indexOf(c.id);
    const prev = ids[i - 1];
    const next = ids[i + 1];
    const has = S.ownsChapter(u.id, c.id);
    const preview = String(c.content).split(/\n\s*\n/)[0];
    return `<article class="reader">
      <p class="eyebrow"><a href="#/book/${b.id}">${esc(b.title)}</a> · Chapter ${i + 1} of ${ids.length}</p>
      <h1>${esc(c.title)}</h1>
      ${
        has
          ? `<div class="prose">${paras(c.content)}</div>
             <div class="reader-foot">${rateInput('chapter', c.id, 'Rate this chapter')}${downloadButtons('chapter', c.id)}<button class="btn small ghost" data-action="recommend" data-kind="chapter" data-id="${c.id}">Recommend</button></div>`
          : `<div class="prose preview">${paras(preview)}</div>
             <div class="paywall"><p>${S.isChild(u) ? 'Ask a grown-up to get this chapter.' : 'Keep reading: buy this chapter, or the whole book.'}</p>
             <div class="actions">${buyButton('chapter', c.id, 'Buy chapter')}${!S.ownsBook(u.id, b.id) ? buyButton('book', b.id, 'Buy full book') : ''}</div></div>`
      }
      <nav class="pager">${prev ? `<a class="btn ghost" href="#/read/${prev}">← ${esc(S.chapter(prev).title)}</a>` : '<span></span>'}${next ? `<a class="btn ghost" href="#/read/${next}">${esc(S.chapter(next).title)} →</a>` : `<a class="btn ghost" href="#/book/${b.id}">Back to the book</a>`}</nav>
    </article>`;
  }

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
    const shelfBooks = l[tab].map(S.book).filter((b) => b && S.canSeeBook(u, b));
    const myReqs = S.isChild(u) ? S.requestsBy(u.id).filter((r) => r.status === 'pending') : [];

    return `<h1>${S.isChild(u) ? 'My books' : 'Your library'}</h1>
      ${myReqs.length ? `<section class="panel soft"><h2>Waiting for a grown-up</h2><ul class="plain">${myReqs.map((r) => `<li>${esc(r.kind === 'book' ? S.book(r.targetId).title : `${S.chapter(r.targetId).title} (chapter)`)} · asked ${ago(r.at)}</li>`).join('')}</ul></section>` : ''}
      <section>
        <div class="tabs" role="tablist">${S.SHELVES.map((k) => `<button role="tab" class="tab ${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-action="lib-tab" data-tab="${k}">${SHELF_LABEL[k]} <span class="count">${l[k].length}</span></button>`).join('')}</div>
        ${shelfBooks.length ? `<div class="grid">${shelfBooks.map((b) => bookCard(b)).join('')}</div>` : empty(tab === 'pile' ? 'Your book pile is empty. Add books you want to read next from any book page.' : 'Nothing on this shelf yet.')}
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
          <p class="stats"><span><b>${l.reading.length}</b> reading</span><span><b>${l.pile.length}</b> in pile</span><span><b>${l.finished.length}</b> finished</span><span><b>${friends.length}</b> friends</span><span><b>${ratings.length}</b> ratings</span></p>
          <div class="actions">${own ? `<button class="btn ghost small" data-action="edit-profile">Edit profile</button>` : rel}</div>
        </div>
      </section>
      <div class="cols">
        <div>
          <section><h2>Reading now</h2>${shelfStrip(u, l.reading, 'Not reading anything right now.')}</section>
          <section><h2>Book pile</h2>${shelfStrip(u, l.pile, 'The pile is empty.')}</section>
          <section><h2>Finished</h2>${shelfStrip(u, l.finished, 'Nothing finished yet.')}</section>
          ${authored.length ? `<section><h2>Books by ${esc(t.name.split(' ')[0])}</h2>${grid(authored)}</section>` : ''}
          <section><h2>Ratings</h2>${ratings.length ? `<ul class="ratings">${ratings.map((x) => `<li><span class="stars">${'★'.repeat(x.n)}<span class="off">${'★'.repeat(5 - x.n)}</span></span> <a href="${x.kind === 'book' ? `#/book/${x.b.id}` : `#/read/${x.id}`}">${esc(x.kind === 'book' ? x.b.title : `${S.chapter(x.id).title}`)}</a>${x.kind === 'chapter' ? ` <span class="muted small">chapter of ${esc(x.b.title)}</span>` : ''}</li>`).join('')}</ul>` : empty('No ratings yet.')}</section>
        </div>
        <aside>
          ${badgePanel(t, own)}
          ${kids.length ? `<section class="panel soft"><h2>Your children</h2><ul class="people">${kids.map((c) => `<li>${personLink(u, c)}<span class="muted small">${S.lib(c.id).reading.length} reading</span></li>`).join('')}</ul><p class="muted small">Approve their book requests in your <a href="#/inbox">inbox</a>.</p></section>` : ''}
          <section class="panel"><h2>Friends</h2>${friends.length ? `<ul class="people">${friends.map((f) => `<li>${personLink(u, f)}</li>`).join('')}</ul>` : empty('No friends yet.')}</section>
          ${groups.length ? `<section class="panel"><h2>${own ? 'Groups' : 'Groups you share'}</h2><ul class="plain">${groups.map((g) => `<li><a href="#/group/${g.id}">${esc(g.name)}</a> <span class="muted small">${plural(g.members.length, 'member')}</span></li>`).join('')}</ul></section>` : ''}
          ${own ? `<section class="panel"><h2>Share your profile</h2><p class="muted small">Friends can find you as <b>@${esc(t.handle)}</b>.</p></section>` : ''}
        </aside>
      </div>`;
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
      <h4>Reading</h4>${shelfStrip(viewer, l.reading, 'Nothing right now.')}
      <h4>Book pile</h4>${shelfStrip(viewer, l.pile, 'Empty pile.')}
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
      what = `rated ${a.kind === 'chapter' ? `the chapter <a href="#/read/${a.id}">${esc(S.chapter(a.id).title)}</a> in` : ''} <a href="#/book/${b.id}">${esc(b.title)}</a> ${'★'.repeat(a.n)}`;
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
      ${incoming.length ? `<section class="panel soft"><h2>Friend requests</h2><ul class="people">${incoming.map((p) => `<li>${personLink(u, p)}<span><button class="btn small" data-action="accept" data-id="${p.id}">Accept</button> <button class="btn ghost small" data-action="decline" data-id="${p.id}">Decline</button></span></li>`).join('')}</ul></section>` : ''}
      <section><h2>What your friends are reading</h2>
        ${fr.length ? `<div class="friend-grid">${fr.map((f) => friendCard(u, f)).join('')}</div>` : empty('Add some friends to see what they are reading and what is in their book pile.')}
      </section>
      <div class="cols">
        <div>
          <section><div class="section-head"><h2>Groups</h2><button class="btn small" data-action="new-group">New group</button></div>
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
    if (!g || !g.members.includes(u.id)) return notFound();
    const members = g.members.map(S.user).filter(Boolean);
    const owner = g.ownerId === u.id;
    const counts = {};
    for (const m of members) for (const bid of S.lib(m.id).pile) counts[bid] = (counts[bid] || 0) + 1;
    const piled = Object.entries(counts)
      .filter(([bid]) => S.canSeeBook(u, S.book(bid)))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const addable = S.friendsOf(u.id).filter((f) => S.canConnect(u, f) && !g.members.includes(f.id));
    const feed = S.activityOf(g.members, 20).map((a) => activityLine(u, a)).filter(Boolean);
    return `<p class="eyebrow"><a href="#/friends">Friends</a> · Group</p>
      <div class="section-head"><span class="group-title">${groupPic(g, 'lg')}<h1>${esc(g.name)}</h1></span>
        <span class="actions">${owner ? `<button class="btn ghost small" data-action="group-picture" data-id="${g.id}">Change picture</button><button class="btn ghost small" data-action="rename-group" data-id="${g.id}">Rename</button><button class="btn ghost small danger" data-action="delete-group" data-id="${g.id}">Delete group</button>` : `<button class="btn ghost small" data-action="leave-group" data-id="${g.id}">Leave group</button>`}</span></div>
      <p class="muted">${plural(members.length, 'member')} · started by ${esc(S.user(g.ownerId)?.name || '')}</p>
      ${piled.length ? `<section><h2>Most piled in this group</h2><div class="grid">${piled.map(([bid, n]) => bookCard(S.book(bid), `<span class="pill">${n} in pile</span>`)).join('')}</div></section>` : ''}
      <section><h2>Members' reading and book piles</h2><div class="friend-grid">${members
        .map((m) => friendCard(u, m).replace('</header>', `${owner && m.id !== u.id ? `<button class="btn ghost small" data-action="remove-member" data-group="${g.id}" data-id="${m.id}">Remove</button>` : ''}</header>`))
        .join('')}</div></section>
      ${owner ? `<section class="panel"><h2>Add friends to the group</h2>${addable.length ? `<ul class="people">${addable.map((f) => `<li>${personLink(u, f)}<button class="btn small" data-action="add-member" data-group="${g.id}" data-id="${f.id}">Add</button></li>`).join('')}</ul>` : empty('All your friends are already in this group.')}</section>` : ''}
      <section><h2>Group activity</h2>${feed.length ? `<ul class="feed">${feed.join('')}</ul>` : empty('No activity yet.')}</section>`;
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
    return `<h1>Inbox</h1>
      ${!S.isChild(u) && reqs.length ? `<section class="panel soft"><h2>Requests from your children</h2>
        ${pending.length ? `<ul class="requests">${pending.map((r) => `<li>${avatar(S.user(r.childId), 'sm')}<div><b>${esc(S.user(r.childId).name)}</b> would like <a href="${r.kind === 'book' ? `#/book/${r.targetId}` : `#/read/${r.targetId}`}">${esc(itemName(r.kind, r.targetId))}</a> · ${money(S.priceOf(r.kind, r.targetId))}<div class="muted small">${ago(r.at)}</div></div><span class="actions"><button class="btn small" data-action="approve" data-req="${r.id}">Buy it for them</button><button class="btn ghost small" data-action="deny" data-req="${r.id}">Not now</button></span></li>`).join('')}</ul>` : empty('No requests waiting.')}
        ${reqs.length > pending.length ? `<details><summary>Earlier requests</summary><ul class="plain">${reqs.filter((r) => r.status !== 'pending').map((r) => `<li>${esc(S.user(r.childId).name)}: ${esc(itemName(r.kind, r.targetId))} · ${r.status}</li>`).join('')}</ul></details>` : ''}
      </section>` : ''}
      <section><h2>Recommended to you</h2>${recs.length ? `<ul class="recs">${recs.map((r) => recItem(r, 'in')).join('')}</ul>` : empty('When friends recommend a book or chapter, it shows up here.')}</section>
      <section><h2>You recommended</h2>${sent.length ? `<ul class="recs">${sent.map((r) => recItem(r, 'out')).join('')}</ul>` : empty('Recommend a book or chapter from its page.')}</section>`;
  }

  // ---------- author ----------
  const SECTION_LABEL = { adults: 'Main section', kids: "Children's section" };
  function author(sub, id) {
    const u = S.me();
    if (S.isChild(u)) return blocked('Publishing books is for grown-ups.');
    if (!u.isAuthor)
      return `<section class="hero"><h1>Publish on Bookpile</h1>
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
            return `<tr><td><a href="#/book/${b.id}"><b>${esc(b.title)}</b></a><div class="muted small">${esc(b.genre)}</div></td><td>${SECTION_LABEL[b.section]}</td><td>${b.published ? '<span class="pill ok">Published</span>' : '<span class="pill">Draft</span>'}</td><td class="num">${money(b.price)}</td><td class="num">${b.chapterIds.length}</td><td class="num">${sales.length}</td><td class="num">£${sales.reduce((n, x) => n + x.amount, 0).toFixed(2)}</td><td>${stars(r.avg, r.count)}</td><td><a class="btn small ghost" href="#/author/book/${b.id}">Edit</a></td></tr>`;
          }).join('')}</tbody></table></div>` : empty('You have not created a book yet. <a href="#/author/new">Start one</a>.')}
      </section>
      <section><h2>Recent sales</h2>${recent.length ? `<ul class="feed">${recent.map((x) => `<li><b>${x.kind === 'book' ? esc(x.b.title) : `${esc(S.chapter(x.targetId)?.title)} <span class="muted small">chapter of ${esc(x.b.title)}</span>`}</b> · £${x.amount.toFixed(2)} <span class="muted small">${ago(x.at)}</span></li>`).join('')}</ul>` : empty('No sales yet.')}</section>`;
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
      <fieldset><legend>Cover colour</legend><div class="swatches">${COLORS.map((c, i) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}" ${(b.color || COLORS[0]) === c || (!b.color && i === 0) ? 'checked' : ''}><span class="sr">${c}</span></label>`).join('')}</div></fieldset>`;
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
        <span class="actions">${b.published ? `<span class="pill ok">Published</span><button class="btn ghost small" data-action="publish" data-id="${b.id}" data-on="">Unpublish</button>` : `<span class="pill">Draft</span><button class="btn small" data-action="publish" data-id="${b.id}" data-on="1">Publish</button>`}<a class="btn ghost small" href="#/book/${b.id}">View page</a></span></div>
      <div class="cols editor">
        <div>
          <section><h2>Chapters</h2>
            ${chapters.length ? `<ol class="chapters edit">${chapters.map((c, i) => `<li class="chapter">
              <div class="ch-main"><span class="ch-num">${i + 1}</span><div><b>${esc(c.title)}</b><div class="muted small">${words(c.content)} words</div></div></div>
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
          <section class="panel"><h2>Sales</h2><p>${plural(S.salesOfBook(b.id).length, 'sale')} · £${S.salesOfBook(b.id).reduce((n, x) => n + x.amount, 0).toFixed(2)}</p>
            <button class="btn ghost small danger" data-action="delete-book" data-id="${b.id}">Delete book</button></section>
        </aside>
      </div>`;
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
  function openModal(html, onSubmit) {
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div><div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    modalRoot.hidden = false;
    const form = modalRoot.querySelector('form');
    if (form && onSubmit)
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const ok = await onSubmit(new FormData(form), form);
          if (ok !== false) closeModal();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    (modalRoot.querySelector('[autofocus]') || modalRoot.querySelector('input,textarea,button'))?.focus();
  }
  function closeModal() {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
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
      const res = attempt(() => S.purchase(kind, id));
      if (res === 'requested') toast(`We've asked ${S.user(u.parentId)?.name.split(' ')[0] || 'your grown-up'}. You'll get it when they say yes.`);
      else if (res === 'already-requested') toast('You already asked for this one.');
      return;
    }
    const chapters = S.chaptersOf(b.id);
    const ownedChapters = chapters.filter((c) => S.ownsChapter(u.id, c.id) && c.price > 0).length;
    openModal(
      `<h2>Buy ${kind === 'book' ? 'book' : 'chapter'}</h2>
      <div class="buy-summary">${cover(b, 'sm')}<div><b>${esc(kind === 'book' ? b.title : t.title)}</b>${kind === 'chapter' ? `<div class="muted small">Chapter ${b.chapterIds.indexOf(id) + 1} of ${esc(b.title)}</div>` : `<div class="muted small">${plural(chapters.length, 'chapter')}${ownedChapters ? `, you already own ${ownedChapters}` : ''}</div>`}<p class="price">${money(t.price)}</p></div></div>
      <p class="note">Demo checkout: no payment is taken. After buying you can read it here and download it as an EPUB or plain text.</p>
      <form class="form"><div class="actions"><button class="btn" autofocus>Buy for ${money(t.price)}</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      () => {
        S.purchase(kind, id);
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
      <label>Bio<textarea name="bio" rows="3" maxlength="200">${esc(u.bio)}</textarea></label>
      <fieldset><legend>Profile picture</legend>${S.isChild(u) ? '<p class="muted small">Pick a picture for your page.</p>' : ''}${picturePicker('avatar', S.avatarChoices(u), u.avatar)}</fieldset>
      <div class="actions"><button class="btn">Save</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      (fd) => S.updateProfile({ name: fd.get('name'), bio: fd.get('bio'), avatar: fd.get('avatar') })
    );
  }

  function chapterModal(id) {
    const c = S.chapter(id);
    openModal(
      `<h2>Edit chapter</h2><form class="form"><div class="row"><label>Title<input name="title" maxlength="120" value="${esc(c.title)}"></label>
      <label>Price (£)<input name="price" type="number" min="0" max="999" step="0.01" value="${c.price.toFixed(2)}"></label></div>
      <label>Text<textarea name="content" rows="14">${esc(c.content)}</textarea></label>
      <label class="file">Replace with a file (.txt, .md or .html)<input type="file" name="file" accept=".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html"></label>
      <div class="actions"><button class="btn">Save chapter</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
      async (fd) => {
        const file = fd.get('file');
        const content = file && file.size ? await readTextFile(file) : fd.get('content');
        S.updateChapter(id, { title: fd.get('title'), price: fd.get('price'), content });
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
    reset: () => {
      if (confirm('Reset all demo data? Books you uploaded and everything you changed will be lost.')) {
        S.reset();
        closeModal();
        location.hash = '#/';
        toast('Demo data reset');
      }
    },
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
    gift: (d) => attempt(() => {
      S.giftToChild(d.child, d.kind, d.id);
      toast(`Bought for ${S.user(d.child).name}`);
    }),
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
      S.respondFriendRequest(d.id, true);
      toast(`You and ${S.user(d.id).name} are now friends`);
    }),
    decline: (d) => attempt(() => S.respondFriendRequest(d.id, false)),
    'cancel-request': (d) => S.cancelFriendRequest(d.id),
    unfriend: (d) => {
      if (confirm(`Remove ${S.user(d.id).name} as a friend?`)) S.unfriend(d.id);
    },
    'new-group': () => groupModal(),
    'add-member': (d) => attempt(() => S.addToGroup(d.group, d.id)),
    'remove-member': (d) => attempt(() => S.removeFromGroup(d.group, d.id)),
    'leave-group': (d) => {
      if (confirm('Leave this group?')) {
        S.removeFromGroup(d.id, S.me().id);
        location.hash = '#/friends';
      }
    },
    'group-picture': (d) => {
      const g = S.group(d.id);
      openModal(
        `<h2>Group picture</h2><form class="form">${picturePicker('picture', Thumbs.groupPictures, g.picture)}<div class="actions"><button class="btn">Save picture</button><button type="button" class="btn ghost" data-action="close-modal">Cancel</button></div></form>`,
        (fd) => S.setGroupPicture(d.id, fd.get('picture'))
      );
    },
    'rename-group': (d) => {
      const name = prompt('New name for the group', S.group(d.id).name);
      if (name) attempt(() => S.renameGroup(d.id, name));
    },
    'delete-group': (d) => {
      if (confirm('Delete this group for everyone?')) {
        attempt(() => S.deleteGroup(d.id));
        location.hash = '#/friends';
      }
    },
    approve: (d) => attempt(() => {
      S.resolveRequest(d.req, true);
      toast('Bought. It is in their library now.');
    }),
    deny: (d) => attempt(() => S.resolveRequest(d.req, false)),
    'edit-profile': () => profileModal(),
    'become-author': () => attempt(() => S.becomeAuthor()),
    publish: (d) => attempt(() => {
      S.updateBook(d.id, { published: !!d.on });
      toast(d.on ? 'Published. Readers can find it now.' : 'Unpublished. Existing buyers keep access.');
    }),
    'edit-chapter': (d) => chapterModal(d.id),
    'move-chapter': (d) => attempt(() => S.moveChapter(d.id, Number(d.dir))),
    'delete-chapter': (d) => {
      if (confirm(`Delete "${S.chapter(d.id).title}"?`)) attempt(() => S.deleteChapter(d.id));
    },
    'delete-book': (d) => {
      if (!confirm('Delete this book and all its chapters?')) return;
      const ok = attempt(() => {
        S.deleteBook(d.id);
        return true;
      });
      if (ok) location.hash = '#/author';
    },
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
    if (el.dataset.input === 'search') {
      ui.q[el.dataset.section] = el.value;
      document.getElementById('results').innerHTML = catalogResults(el.dataset.section);
    } else if (el.dataset.input === 'people') {
      ui.peopleQ = el.value;
      document.getElementById('people-results').innerHTML = peopleResults(S.me(), S.discoverPeople(S.me(), ui.peopleQ));
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalRoot.hidden) closeModal();
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    const kind = form.dataset.form;
    if (!kind) return;
    e.preventDefault();
    const fd = new FormData(form);
    try {
      if (kind === 'new-book') {
        const id = S.createBook(Object.fromEntries(fd));
        location.hash = `#/author/book/${id}`;
        toast('Draft created. Now add chapters.');
      } else if (kind === 'edit-book') {
        S.updateBook(form.dataset.book, Object.fromEntries(fd));
        toast('Details saved');
      } else if (kind === 'add-chapter') {
        const file = fd.get('file');
        let content = fd.get('content');
        let title = fd.get('title');
        if (file && file.size) {
          content = await readTextFile(file);
          if (!title) title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        }
        S.addChapter(form.dataset.book, { title, price: fd.get('price'), content });
        toast('Chapter added');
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
      toast(err.message, 'error');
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
