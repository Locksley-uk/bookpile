/* State, persistence, rules and actions. Everything lives in localStorage.

   Children's-section rules enforced here (not just hidden in the UI):
   - Child accounts can only see books in the children's section.
   - Children and adults cannot friend, group with or message each other.
     The one link is parent -> own child: a parent can see their child's
     profile, recommend children's books to them and approve purchases.
   - Child accounts cannot buy. "Buy" sends a request to their parent.
   - Child accounts cannot publish. */
const Store = (() => {
  const KEY = 'bookpile.state';
  const SHELVES = ['reading', 'pile', 'finished'];
  let s;
  const listeners = [];

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === Seed.VERSION) {
          s = parsed;
          deliverReleases();
          return;
        }
      }
    } catch (e) {
      /* storage unavailable or corrupt: fall back to demo data */
    }
    s = Seed.create();
    deliverReleases();
    persist();
  }
  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {
      console.warn('Bookpile could not save to localStorage', e);
    }
  }
  function commit() {
    persist();
    listeners.forEach((f) => f());
  }
  const onChange = (f) => listeners.push(f);
  function reset() {
    s = Seed.create();
    deliverReleases();
    commit();
  }

  const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
  const now = () => Date.now();
  const fail = (msg) => {
    throw new Error(msg);
  };

  // ---------- selectors ----------
  const me = () => s.users[s.currentUserId];
  const user = (id) => s.users[id];
  const users = () => Object.values(s.users);
  const book = (id) => s.books[id];
  const chapter = (id) => s.chapters[id];
  const chaptersOf = (bookId) => (s.books[bookId]?.chapterIds || []).map((id) => s.chapters[id]).filter(Boolean);
  function lib(userId) {
    const l = s.library[userId] || (s.library[userId] = { books: [], chapters: [], reading: [], pile: [], finished: [] });
    l.progress ||= {};
    l.wishlist ||= [];
    l.follows ||= { books: [], authors: [] };
    return l;
  }
  const isChild = (u) => !!u && u.type === 'child';
  const isAdmin = (u) => !!u && u.role === 'admin';
  /** A chapter is out once its release time (if it has one) has passed. */
  const released = (c) => !!c && (!c.releaseAt || c.releaseAt <= now());
  /** Children's books are only shown once the Bookpile team has approved them. */
  const approved = (b) => b.section !== 'kids' || !b.review || b.review === 'approved';
  /** A child's grown-ups: the one who set up the account, plus any others they added. */
  const carersOf = (c) => (c ? [c.parentId, ...(c.carers || [])].filter(Boolean) : []);
  const caresFor = (adultId, c) => !!c && !!adultId && carersOf(c).includes(adultId);
  const childrenOf = (id) => users().filter((u) => caresFor(id, u));
  const friendsOf = (id) => (user(id)?.friends || []).map(user).filter(Boolean);
  const target = (kind, id) => (kind === 'book' ? book(id) : chapter(id));
  const bookOfTarget = (kind, id) => (kind === 'book' ? book(id) : book(chapter(id)?.bookId));

  function canSeeBook(viewer, b) {
    if (!b || !viewer) return false;
    if (isChild(viewer) && b.section !== 'kids') return false;
    if (b.authorId === viewer.id || isAdmin(viewer)) return true;
    if (b.published && approved(b)) return true;
    return lib(viewer.id).books.includes(b.id) || b.chapterIds.some((c) => lib(viewer.id).chapters.includes(c));
  }
  const visibleBooks = (viewer, section) =>
    Object.values(s.books).filter((b) => b.published && approved(b) && (!section || b.section === section) && canSeeBook(viewer, b));
  /** The chapters this viewer can see: unreleased ones only for the author. */
  function chaptersFor(viewer, bookId) {
    const b = book(bookId);
    return chaptersOf(bookId).filter((c) => released(c) || b?.authorId === viewer?.id);
  }
  /** Scheduled chapters not yet out, for showing "coming soon". */
  const upcomingChapters = (bookId) => chaptersOf(bookId).filter((c) => !released(c));

  function canViewProfile(viewer, t) {
    if (!viewer || !t) return false;
    if (viewer.id === t.id) return true;
    if (isChild(viewer)) return isChild(t) || carersOf(viewer).includes(t.id);
    if (isChild(t)) return caresFor(viewer.id, t);
    return true;
  }
  const canConnect = (a, b) => !!a && !!b && a.id !== b.id && a.type === b.type && !isAdmin(a) && !isAdmin(b);

  function ownsBook(userId, bookId) {
    const b = book(bookId);
    if (!b) return false;
    return b.authorId === userId || b.price === 0 || lib(userId).books.includes(bookId);
  }
  function ownsChapter(userId, chId) {
    const c = chapter(chId);
    if (!c) return false;
    if (!released(c) && book(c.bookId)?.authorId !== userId) return false;
    return c.price === 0 || waitedFree(c) || ownsBook(userId, c.bookId) || lib(userId).chapters.includes(chId) || !!activeLoan(c.bookId, userId) || familyShared(userId, c);
  }
  /** A parent can read (not download) the children's books their child owns, to read along. */
  const familyShared = (userId, c) =>
    book(c.bookId)?.section === 'kids' && childrenOf(userId).some((k) => ownsBook(k.id, c.bookId) || lib(k.id).chapters.includes(c.id));
  /** Ownership that allows a download: borrowed books can be read but not downloaded. */
  function canDownload(userId, kind, id) {
    if (kind === 'book') return ownsBook(userId, id);
    const c = chapter(id);
    if (!c || (!released(c) && book(c.bookId)?.authorId !== userId)) return false;
    return c.price === 0 || waitedFree(c) || ownsBook(userId, c.bookId) || lib(userId).chapters.includes(id);
  }
  /** "Wait or pay": when a book has a waiting period, each chapter becomes free that many days after it comes out. */
  function freeAt(c) {
    const b = book(c?.bookId);
    if (!b?.waitFree || !c || c.price === 0) return null;
    return (c.releaseAt || c.createdAt || b.createdAt) + b.waitFree * 86400000;
  }
  const waitedFree = (c) => { const t = freeAt(c); return t !== null && t <= now(); };
  const owns = (userId, kind, id) => (kind === 'book' ? ownsBook(userId, id) : ownsChapter(userId, id));
  const shelfOf = (userId, bookId) => SHELVES.find((k) => lib(userId)[k].includes(bookId)) || null;

  /** Who `from` may recommend an item to: friends of the same kind, plus
      (for an adult and a children's book) their own children. */
  function recommendTargets(from, kind, id) {
    const b = bookOfTarget(kind, id);
    const list = friendsOf(from.id).filter((f) => canConnect(from, f) && canSeeBook(f, b));
    if (!isChild(from) && b && b.section === 'kids') list.push(...childrenOf(from.id));
    return list;
  }

  // ---------- ratings ----------
  const rKey = (kind, id) => `${kind[0]}:${id}`;
  const myRating = (userId, kind, id) => (s.ratings[userId] || {})[rKey(kind, id)] || 0;
  function avgRating(kind, id) {
    const k = rKey(kind, id);
    let sum = 0;
    let count = 0;
    for (const r of Object.values(s.ratings)) {
      if (r[k]) {
        sum += r[k];
        count++;
      }
    }
    return { avg: count ? sum / count : 0, count };
  }
  function rate(kind, id, n) {
    const u = me();
    if (!canSeeBook(u, bookOfTarget(kind, id))) fail('You cannot rate this.');
    const r = s.ratings[u.id] || (s.ratings[u.id] = {});
    const k = rKey(kind, id);
    if (r[k] === n) delete r[k];
    else {
      r[k] = n;
      log(u.id, 'rated', { kind, id, n });
    }
    commit();
  }

  // ---------- activity ----------
  function log(userId, type, data) {
    s.activity.unshift({ id: uid('a'), userId, type, ...data, at: now() });
    if (s.activity.length > 400) s.activity.length = 400;
  }
  const activityOf = (ids, limit = 30) => s.activity.filter((a) => ids.includes(a.userId)).slice(0, limit);

  // ---------- shelves ----------
  function setShelf(bookId, shelf) {
    const u = me();
    if (!canSeeBook(u, book(bookId))) fail('You cannot shelve this book.');
    const l = lib(u.id);
    for (const k of SHELVES) l[k] = l[k].filter((x) => x !== bookId);
    if (shelf) {
      l[shelf].unshift(bookId);
      log(u.id, 'shelf', { shelf, bookId });
    }
    commit();
  }

  // ---------- buying ----------
  const priceOf = (kind, id) => target(kind, id)?.price ?? 0;
  function grant(toId, kind, id, payerId, amount = priceOf(kind, id), extra = {}) {
    const l = lib(toId);
    const list = kind === 'book' ? l.books : l.chapters;
    if (!list.includes(id)) list.push(id);
    s.sales.push({ id: uid('s'), buyerId: toId, payerId, kind, targetId: id, amount: Math.round(amount * 100) / 100, at: now(), ...extra });
    log(toId, 'bought', { kind, id });
  }

  // ---------- never pay twice ----------
  /** What someone has already paid for chapters of a book. */
  function chapterCredit(userId, bookId) {
    const paid = s.sales.filter((x) => x.buyerId === userId && x.kind === 'chapter' && !x.gift && chapter(x.targetId)?.bookId === bookId).reduce((n, x) => n + x.amount, 0);
    return Math.round(paid * 100) / 100;
  }
  /** The full-book price for this person, after the chapters they have bought. */
  const bookPriceFor = (userId, bookId) => Math.max(0, Math.round((priceOf('book', bookId) - chapterCredit(userId, bookId)) * 100) / 100);

  // ---------- discount codes ----------
  const codes = () => (s.codes ||= []);
  const findCode = (code) => codes().find((c) => c.code === String(code || '').trim().toUpperCase());
  /** The price after a discount code, and whether the code applied. */
  function quote(kind, id, code, userId = me()?.id) {
    const base = priceOf(kind, id);
    const c = code ? findCode(code) : null;
    const b = bookOfTarget(kind, id);
    const applied = !!(c && b && c.bookId === b.id && c.active);
    let price = applied ? Math.round(base * (100 - c.percent)) / 100 : base;
    // chapters already bought count towards the full book
    const credit = kind === 'book' && userId ? Math.min(price, chapterCredit(userId, id)) : 0;
    price = Math.max(0, Math.round((price - credit) * 100) / 100);
    return { price, base, credit, applied, code: c ? c.code : null, percent: applied ? c.percent : 0, valid: !code || applied };
  }
  function createCode(bookId, code, percent) {
    const b = myBook(bookId);
    code = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{3,16}$/.test(code)) fail('Codes are 3 to 16 letters or numbers.');
    if (findCode(code)) fail('That code is already in use.');
    percent = Math.round(Number(percent));
    if (!(percent >= 5 && percent <= 90)) fail('Discounts must be between 5% and 90%.');
    codes().push({ code, bookId: b.id, authorId: b.authorId, percent, uses: 0, active: true, at: now() });
    commit();
  }
  function setCodeActive(code, active) {
    const c = findCode(code);
    if (!c) return;
    myBook(c.bookId);
    c.active = !!active;
    commit();
  }
  const codesFor = (bookId) => codes().filter((c) => c.bookId === bookId);

  // ---------- pocket money ----------
  const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
  function allowanceLeft(childId) {
    const c = user(childId);
    if (!c || !c.allowance) return 0;
    const spent = s.sales.filter((x) => x.buyerId === childId && x.payerId === childId && x.at >= monthStart()).reduce((n, x) => n + x.amount, 0);
    return Math.max(0, Math.round((c.allowance - spent) * 100) / 100);
  }
  /** Returns 'bought' | 'requested' | 'already-requested' | 'owned'. */
  function purchase(kind, id, code) {
    const u = me();
    const b = bookOfTarget(kind, id);
    if (!canSeeBook(u, b) || !b.published || !approved(b)) fail('This is not for sale.');
    if (kind === 'chapter' && !released(chapter(id))) fail('This chapter is not out yet.');
    if (owns(u.id, kind, id)) return 'owned';
    if (isChild(u)) {
      if (!u.parentId) fail('Ask a grown-up to link your account first.');
      const price = quote(kind, id).price;
      if (price > 0 && allowanceLeft(u.id) >= price) {
        grant(u.id, kind, id, u.id, price);
        commit();
        return 'bought';
      }
      const dupe = s.requests.some((r) => r.childId === u.id && r.kind === kind && r.targetId === id && r.status === 'pending');
      if (dupe) return 'already-requested';
      s.requests.push({ id: uid('req'), childId: u.id, parentId: u.parentId, kind, targetId: id, status: 'pending', at: now() });
      commit();
      return 'requested';
    }
    const q = quote(kind, id, code);
    if (code && !q.applied) fail('That code does not work for this book.');
    if (q.applied) findCode(q.code).uses++;
    grant(u.id, kind, id, u.id, q.price, q.applied ? { code: q.code } : {});
    commit();
    return 'bought';
  }
  /** Who `from` can give a book to: adult friends, or their own children for children's books. */
  function giftTargets(from, bookId) {
    const b = book(bookId);
    if (!from || isChild(from) || !b) return [];
    const list = friendsOf(from.id).filter((f) => canConnect(from, f) && canSeeBook(f, b));
    if (b.section === 'kids') list.push(...childrenOf(from.id));
    return list;
  }
  function giftBook(bookId, toId, note) {
    const u = me();
    if (!giftTargets(u, bookId).some((t) => t.id === toId)) fail('You can give books to your friends, or children\'s books to your own children.');
    if (ownsBook(toId, bookId)) fail(`${user(toId).name} already has this book.`);
    grant(toId, 'book', bookId, u.id, priceOf('book', bookId), { gift: true });
    const l = lib(toId);
    l.wishlist = l.wishlist.filter((x) => x !== bookId);
    notify(toId, { type: 'gift', from: u.id, bookId, note: String(note || '').trim().slice(0, 300) });
    commit();
  }
  function toggleWishlist(bookId) {
    const u = me();
    if (!canSeeBook(u, book(bookId))) fail('You cannot add this book.');
    const l = lib(u.id);
    l.wishlist = l.wishlist.includes(bookId) ? l.wishlist.filter((x) => x !== bookId) : [bookId, ...l.wishlist];
    commit();
  }
  function resolveRequest(reqId, approve) {
    const r = s.requests.find((x) => x.id === reqId);
    if (!r || !caresFor(me().id, user(r.childId)) || r.status !== 'pending') fail('Request not found.');
    r.status = approve ? 'approved' : 'declined';
    r.resolvedAt = now();
    if (approve && !owns(r.childId, r.kind, r.targetId)) grant(r.childId, r.kind, r.targetId, me().id, quote(r.kind, r.targetId, null, r.childId).price);
    commit();
  }
  /** An adult buys a children's book straight for their child. */
  function giftToChild(childId, kind, id) {
    const u = me();
    const c = user(childId);
    const b = bookOfTarget(kind, id);
    if (!c || !caresFor(u.id, c) || b.section !== 'kids') fail('You can only buy children\'s books for your own children.');
    if (!owns(childId, kind, id)) grant(childId, kind, id, u.id, quote(kind, id, null, childId).price);
    commit();
  }
  const requestsFor = (adultId) => s.requests.filter((r) => caresFor(adultId, user(r.childId)));
  const requestsBy = (childId) => s.requests.filter((r) => r.childId === childId);

  // ---------- recommendations ----------
  function recommend(toIds, kind, id, note) {
    const u = me();
    const allowed = recommendTargets(u, kind, id).map((x) => x.id);
    const to = toIds.filter((t) => allowed.includes(t));
    if (!to.length) fail('Choose at least one person.');
    for (const t of to) s.recommendations.unshift({ id: uid('rec'), from: u.id, to: t, kind, targetId: id, note: String(note || '').trim().slice(0, 500), at: now(), read: false });
    log(u.id, 'recommended', { kind, id, count: to.length });
    commit();
    return to.length;
  }
  const inbox = (userId) => s.recommendations.filter((r) => r.to === userId);
  const sent = (userId) => s.recommendations.filter((r) => r.from === userId);
  function markRead(recId) {
    const r = s.recommendations.find((x) => x.id === recId && x.to === me().id);
    if (r && !r.read) {
      r.read = true;
      commit();
    }
  }
  const unreadCount = (userId) =>
    inbox(userId).filter((r) => !r.read).length +
    requestsFor(userId).filter((r) => r.status === 'pending').length +
    notificationsFor(userId).filter((n) => !n.read).length +
    friendApprovalsFor(userId).length;

  // ---------- friends ----------
  function friendStatus(a, b) {
    if (a === b) return 'self';
    if (user(a)?.friends.includes(b)) return 'friends';
    if (s.friendRequests.some((r) => r.from === a && r.to === b)) return 'outgoing';
    if (s.friendRequests.some((r) => r.from === b && r.to === a)) return 'incoming';
    return 'none';
  }
  function sendFriendRequest(toId) {
    const u = me();
    const t = user(toId);
    if (!canConnect(u, t)) fail(isChild(u) ? 'You can only add other young readers.' : 'Adults cannot add children as friends.');
    const st = friendStatus(u.id, toId);
    if (st === 'incoming') return respondFriendRequest(toId, true);
    if (st !== 'none') return;
    s.friendRequests.push({ from: u.id, to: toId, at: now() });
    commit();
  }
  function respondFriendRequest(fromId, accept) {
    const u = me();
    const idx = s.friendRequests.findIndex((r) => r.from === fromId && r.to === u.id);
    if (idx < 0) return;
    s.friendRequests.splice(idx, 1);
    if (accept && canConnect(u, user(fromId))) {
      const need = [u, user(fromId)].filter((c) => isChild(c) && c.parentId && c.approveFriends !== false).map((c) => c.id);
      if (need.length) {
        (s.friendApprovals ||= []).push({ id: uid('fa'), a: fromId, b: u.id, need: [...new Set(need)], ok: [], at: now() });
        commit();
        return 'needs-approval';
      }
      makeFriends(u.id, fromId);
    }
    commit();
  }
  function makeFriends(a, b) {
    if (!user(a).friends.includes(b)) user(a).friends.push(b);
    if (!user(b).friends.includes(a)) user(b).friends.push(a);
    log(a, 'friended', { otherId: b });
  }
  // `need` lists the children whose grown-ups must agree (older saved data lists the grown-ups themselves)
  const covers = (adultId, n) => n === adultId || caresFor(adultId, user(n));
  const friendApprovalsFor = (adultId) => (s.friendApprovals || []).filter((f) => f.need.some((n) => covers(adultId, n) && !f.ok.includes(n)));
  const pendingFriendshipsOf = (childId) => (s.friendApprovals || []).filter((f) => f.a === childId || f.b === childId);
  function decideFriendship(approvalId, yes) {
    const u = me();
    const f = (s.friendApprovals || []).find((x) => x.id === approvalId);
    if (!f || !f.need.some((n) => covers(u.id, n))) fail('Request not found.');
    if (!yes) {
      s.friendApprovals = s.friendApprovals.filter((x) => x !== f);
    } else {
      for (const n of f.need) if (covers(u.id, n) && !f.ok.includes(n)) f.ok.push(n);
      if (f.need.every((p) => f.ok.includes(p))) {
        makeFriends(f.a, f.b);
        s.friendApprovals = s.friendApprovals.filter((x) => x !== f);
      }
    }
    commit();
  }
  function cancelFriendRequest(toId) {
    s.friendRequests = s.friendRequests.filter((r) => !(r.from === me().id && r.to === toId));
    commit();
  }
  function unfriend(id) {
    const u = me();
    u.friends = u.friends.filter((x) => x !== id);
    if (user(id)) user(id).friends = user(id).friends.filter((x) => x !== u.id);
    for (const g of s.groups) if (g.ownerId === u.id) g.members = g.members.filter((m) => m !== id || m === g.ownerId);
    commit();
  }
  const incomingRequests = (userId) => s.friendRequests.filter((r) => r.to === userId);
  const outgoingRequests = (userId) => s.friendRequests.filter((r) => r.from === userId);
  /** People `viewer` could add: same kind, not already connected. */
  function discoverPeople(viewer, q) {
    const needle = String(q || '').trim().toLowerCase();
    return users().filter(
      (u) => canConnect(viewer, u) && friendStatus(viewer.id, u.id) !== 'friends' && (!needle || u.name.toLowerCase().includes(needle) || u.handle.includes(needle))
    );
  }

  // ---------- groups ----------
  const group = (id) => s.groups.find((g) => g.id === id);
  const groupsOf = (userId) => s.groups.filter((g) => g.members.includes(userId));
  function createGroup(name, memberIds, picture) {
    const u = me();
    name = String(name || '').trim();
    if (!name) fail('Give the group a name.');
    const members = [u.id, ...memberIds.filter((m) => u.friends.includes(m) && canConnect(u, user(m)))];
    const g = { id: uid('g'), name: name.slice(0, 60), ownerId: u.id, picture: Thumbs.groupPicture(picture) ? picture : null, members: [...new Set(members)], createdAt: now() };
    s.groups.unshift(g);
    log(u.id, 'group', { groupId: g.id });
    commit();
    return g.id;
  }
  function addToGroup(gid, memberId) {
    const g = group(gid);
    const u = me();
    if (!g || g.ownerId !== u.id) fail('Only the group owner can add people.');
    if (!u.friends.includes(memberId) || !canConnect(u, user(memberId))) fail('You can only add your friends.');
    if (!g.members.includes(memberId)) g.members.push(memberId);
    commit();
  }
  function removeFromGroup(gid, memberId) {
    const g = group(gid);
    const u = me();
    if (!g) return;
    if (memberId !== u.id && g.ownerId !== u.id) fail('Only the group owner can remove people.');
    g.members = g.members.filter((m) => m !== memberId);
    if (memberId === g.ownerId) {
      if (g.members.length) g.ownerId = g.members[0];
      else s.groups = s.groups.filter((x) => x !== g);
    }
    commit();
  }
  function renameGroup(gid, name) {
    const g = group(gid);
    if (!g || g.ownerId !== me().id) fail('Only the group owner can rename it.');
    name = String(name || '').trim();
    if (name) g.name = name.slice(0, 60);
    commit();
  }
  function setGroupPicture(gid, picture) {
    const g = group(gid);
    if (!g || g.ownerId !== me().id) fail('Only the group owner can change the picture.');
    if (picture && !Thumbs.groupPicture(picture)) fail('Choose one of the pictures shown.');
    g.picture = picture || null;
    commit();
  }
  function deleteGroup(gid) {
    const g = group(gid);
    if (!g || g.ownerId !== me().id) fail('Only the group owner can delete it.');
    s.groups = s.groups.filter((x) => x !== g);
    commit();
  }

  // ---------- review of children's books ----------
  function submitForReview(b) {
    b.review = 'pending';
    b.reviewNote = '';
    b.submittedAt = now();
  }
  const reviewQueue = () => Object.values(s.books).filter((b) => b.section === 'kids' && b.published && b.review === 'pending').sort((a, b) => a.submittedAt - b.submittedAt);
  function decideReview(bookId, approve, note) {
    const u = me();
    if (!isAdmin(u)) fail('Only the Bookpile team can review books.');
    const b = book(bookId);
    if (!b || b.review !== 'pending') fail('This book is not waiting for review.');
    note = String(note || '').trim().slice(0, 500);
    if (!approve && !note) fail('Tell the author what to change.');
    b.review = approve ? 'approved' : 'changes';
    b.reviewNote = note;
    b.reviewedAt = now();
    notify(b.authorId, { type: approve ? 'review-approved' : 'review-changes', bookId, note: b.reviewNote });
    if (approve) log(b.authorId, 'published', { bookId });
    commit();
  }

  // ---------- notifications ----------
  function notify(userId, data) {
    (s.notifications ||= []).unshift({ id: uid('n'), userId, at: now(), read: false, ...data });
    if (s.notifications.length > 500) s.notifications.length = 500;
  }
  const notificationsFor = (userId) => (s.notifications || []).filter((n) => n.userId === userId);
  function markNotificationsRead() {
    const u = me();
    let changed = false;
    for (const n of s.notifications || []) if (n.userId === u.id && !n.read) { n.read = true; changed = true; }
    if (changed) commit();
  }
  /** Tell followers about chapters whose release time has passed. Runs on load and on each render. */
  function deliverReleases() {
    let changed = false;
    for (const c of Object.values(s.chapters)) {
      if (!c.releaseAt || c.announced || !released(c)) continue;
      c.announced = true;
      changed = true;
      const b = book(c.bookId);
      if (!b || !b.published || !approved(b)) continue;
      const fans = new Set();
      for (const [id, l] of Object.entries(s.library)) {
        if (l.follows?.books?.includes(b.id) || l.follows?.authors?.includes(b.authorId)) fans.add(id);
      }
      fans.delete(b.authorId);
      for (const id of fans) if (canSeeBook(user(id), b)) notify(id, { type: 'chapter', bookId: b.id, chapterId: c.id });
    }
    if (changed) persist();
    return changed;
  }

  // ---------- following ----------
  function toggleFollow(kind, id) {
    const u = me();
    const f = lib(u.id).follows;
    const list = kind === 'author' ? f.authors : f.books;
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
    else list.push(id);
    commit();
  }
  const follows = (userId, kind, id) => (kind === 'author' ? lib(userId).follows.authors : lib(userId).follows.books).includes(id);

  // ---------- reading progress and streaks ----------
  const DAY = 86400000;
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
  /** Called when someone opens a chapter they can read. */
  function recordRead(chId) {
    const u = me();
    const c = chapter(chId);
    if (!c || !ownsChapter(u.id, chId)) return;
    const l = lib(u.id);
    l.progress[c.bookId] = { chapterId: chId, at: now() };
    if (!shelfOf(u.id, c.bookId)) l.reading.unshift(c.bookId);
    const log_ = (s.readLog ||= []);
    if (!log_.some((r) => r.userId === u.id && r.chapterId === chId && dayKey(r.at) === dayKey(now()))) {
      log_.push({ userId: u.id, bookId: c.bookId, chapterId: chId, at: now() });
      if (log_.length > 5000) log_.splice(0, log_.length - 5000);
    }
    persist();
  }
  /** Books someone has started and not finished, most recent first, with the chapter to open next. */
  function continueReading(userId) {
    const l = lib(userId);
    return Object.entries(l.progress)
      .map(([bookId, p]) => {
        const b = book(bookId);
        if (!b || l.finished.includes(bookId) || !canSeeBook(user(userId), b)) return null;
        const list = chaptersFor(user(userId), bookId);
        const i = list.findIndex((c) => c.id === p.chapterId);
        const next = list[i + 1];
        return { book: b, current: chapter(p.chapterId), index: i, total: list.length, next, at: p.at };
      })
      .filter(Boolean)
      .sort((a, b) => b.at - a.at);
  }
  function streakOf(userId) {
    const days = new Set((s.readLog || []).filter((r) => r.userId === userId).map((r) => dayKey(r.at)));
    let n = 0;
    let t = now();
    if (!days.has(dayKey(t))) t -= DAY; // a streak survives until the end of today
    while (days.has(dayKey(t))) { n++; t -= DAY; }
    return n;
  }
  function weekSummary(userId) {
    const since = now() - 7 * DAY;
    const reads = (s.readLog || []).filter((r) => r.userId === userId && r.at >= since);
    const finished = s.activity.filter((a) => a.userId === userId && a.type === 'shelf' && a.shelf === 'finished' && a.at >= since).map((a) => book(a.bookId)).filter(Boolean);
    const days = new Set(reads.map((r) => dayKey(r.at)));
    return { chapters: reads.length, books: [...new Set(reads.map((r) => r.bookId))].map(book).filter(Boolean), finished, days: days.size, streak: streakOf(userId) };
  }
  /** How many different readers opened each chapter of a book. */
  function chapterStats(bookId) {
    const reads = (s.readLog || []).filter((r) => r.bookId === bookId);
    return chaptersOf(bookId).map((c) => ({ chapter: c, readers: new Set(reads.filter((r) => r.chapterId === c.id).map((r) => r.userId)).size }));
  }

  // ---------- reviews ----------
  const REACTIONS = { loved: 'Loved it!', funny: 'So funny', exciting: 'Really exciting', scary: 'A bit scary', 'want-more': 'Want more!', 'not-for-me': 'Not for me' };
  const reviewsOf = (bookId) => (s.reviews ||= []).filter((r) => r.bookId === bookId);
  /** Reviews this viewer may see, friends and family first. */
  function reviewsFor(viewer, bookId) {
    const close = new Set([...(viewer.friends || []), ...childrenOf(viewer.id).map((c) => c.id), ...carersOf(viewer), viewer.id].filter(Boolean));
    return reviewsOf(bookId)
      .filter((r) => user(r.userId) && (isChild(viewer) ? isChild(user(r.userId)) || carersOf(viewer).includes(r.userId) : !isChild(user(r.userId)) || close.has(r.userId)))
      .sort((a, b) => (close.has(b.userId) - close.has(a.userId)) || b.at - a.at)
      .map((r) => ({ ...r, close: close.has(r.userId) && r.userId !== viewer.id }));
  }
  function writeReview(bookId, { text, reaction }) {
    const u = me();
    const b = book(bookId);
    if (!canSeeBook(u, b)) fail('You cannot review this book.');
    if (b.authorId === u.id) fail('You cannot review your own book.');
    const all = (s.reviews ||= []);
    const existing = all.find((r) => r.userId === u.id && r.bookId === bookId);
    const entry = { id: existing?.id || uid('rv'), userId: u.id, bookId, at: now() };
    if (isChild(u)) {
      // Young readers choose a reaction instead of writing free text.
      if (!REACTIONS[reaction]) fail('Pick how the book made you feel.');
      entry.reaction = reaction;
    } else {
      text = String(text || '').trim();
      if (text.length < 3) fail('Write a few words about the book.');
      entry.text = text.slice(0, 1500);
    }
    if (existing) all.splice(all.indexOf(existing), 1, entry);
    else all.unshift(entry);
    log(u.id, 'reviewed', { bookId });
    commit();
  }
  function deleteReview(bookId) {
    const u = me();
    s.reviews = (s.reviews || []).filter((r) => !(r.userId === u.id && r.bookId === bookId));
    commit();
  }

  // ---------- book club plans and discussion ----------
  function setPlan(gid, bookId, dues) {
    const g = group(gid);
    const u = me();
    if (!g || g.ownerId !== u.id) fail('Only the group owner can set the reading plan.');
    const b = book(bookId);
    if (!b || !g.members.every((m) => canSeeBook(user(m), b))) fail('Pick a book every member can read.');
    const list = chaptersFor(u, bookId);
    g.plan = { bookId, schedule: list.map((c, i) => ({ chapterId: c.id, due: Date.parse(dues[i]) || now() + (i + 1) * 7 * DAY })) };
    log(u.id, 'plan', { groupId: gid, bookId });
    commit();
  }
  function clearPlan(gid) {
    const g = group(gid);
    if (!g || g.ownerId !== me().id) fail('Only the group owner can change the reading plan.');
    g.plan = null;
    commit();
  }
  function postInGroup(gid, chapterId, { text, reaction }) {
    const g = group(gid);
    const u = me();
    if (!g || (!g.members.includes(u.id) && !visitingAuthor(g, u.id))) fail('Only members can post here.');
    const entry = { id: uid('p'), userId: u.id, chapterId, at: now() };
    if (!g.members.includes(u.id)) entry.author = true;
    if (isChild(u)) {
      if (!REACTIONS[reaction]) fail('Pick a reaction.');
      entry.reaction = reaction;
    } else {
      text = String(text || '').trim();
      if (!text) fail('Write something first.');
      entry.text = text.slice(0, 1000);
    }
    (g.posts ||= []).push(entry);
    commit();
  }
  /** Where each member is in the group's plan book: the number of the chapter they last opened. */
  function planProgress(gid) {
    const g = group(gid);
    if (!g?.plan) return [];
    const ids = g.plan.schedule.map((x) => x.chapterId);
    return g.members.filter((m) => !(g.kind === 'class' && m === g.ownerId)).map((m) => {
      const p = lib(m).progress[g.plan.bookId];
      const finished = lib(m).finished.includes(g.plan.bookId);
      return { user: user(m), upTo: finished ? ids.length : p ? ids.indexOf(p.chapterId) + 1 : 0 };
    });
  }

  // ---------- lending ----------
  const loans = () => (s.loans ||= []);
  const activeLoan = (bookId, userId) => loans().find((l) => l.bookId === bookId && l.to === userId && l.until > now());
  const loanBy = (bookId, fromId) => loans().find((l) => l.bookId === bookId && l.from === fromId);
  /** Friends this person could lend a book to. Each bought copy can be lent once. */
  function lendTargets(u, bookId) {
    const b = book(bookId);
    if (!u || !b || !lib(u.id).books.includes(bookId) || b.authorId === u.id || b.price === 0 || loanBy(bookId, u.id)) return [];
    return friendsOf(u.id).filter((f) => canConnect(u, f) && canSeeBook(f, b) && !ownsBook(f.id, bookId) && !activeLoan(bookId, f.id));
  }
  function lendBook(bookId, toId) {
    const u = me();
    if (!lendTargets(u, bookId).some((t) => t.id === toId)) fail('You can lend a book you bought, once, to a friend who does not have it.');
    const until = now() + 14 * 86400000;
    loans().push({ id: uid('ln'), bookId, from: u.id, to: toId, at: now(), until });
    notify(toId, { type: 'loan', from: u.id, bookId, until });
    log(u.id, 'lent', { bookId, otherId: toId });
    commit();
  }
  const borrowedBy = (userId) => loans().filter((l) => l.to === userId && l.until > now());

  // ---------- reading together and family voices ----------
  function readTogether(childId, chId) {
    const u = me();
    const c = user(childId);
    if (!c || !caresFor(u.id, c)) fail('You can only do this with your own children.');
    if (!canSeeBook(c, book(chapter(chId)?.bookId))) fail('This is not a children\'s book.');
    const list = (s.together ||= []);
    if (!list.some((t) => t.childId === childId && t.chapterId === chId)) list.push({ id: uid('rt'), parentId: u.id, childId, chapterId: chId, at: now() });
    commit();
  }
  const togetherFor = (childId, chId) => (s.together || []).filter((t) => t.childId === childId && (!chId || t.chapterId === chId));
  // ---------- book companions (an AI playing a character) ----------
  // Grown-ups only. A companion knows a Bookpile book only as far as the
  // reader has got; the conversation is kept in this browser.
  /** The furthest chapter of a book this reader has opened (-1: none yet). */
  function readUpTo(userId, bookId) {
    const list = chaptersFor(user(userId), bookId).map((c) => c.id);
    const opened = (s.readLog || []).filter((r) => r.userId === userId && r.bookId === bookId).map((r) => list.indexOf(r.chapterId));
    const p = lib(userId).progress[bookId];
    if (p) opened.push(list.indexOf(p.chapterId));
    if (lib(userId).finished.includes(bookId)) opened.push(list.length - 1);
    return Math.max(-1, ...opened);
  }
  const companionsOf = (userId) => Object.values(s.companions || {}).filter((c) => c.userId === userId).sort((a, b) => b.at - a.at);
  const companion = (id) => (s.companions || {})[id];
  /** Who may read a conversation: its owner, and a child's own grown-up. */
  function canReadCompanion(id) {
    const c = companion(id);
    const u = me();
    return !!c && !!u && (c.userId === u.id || caresFor(u.id, user(c.userId)));
  }
  const canUseHelper = (u) => !!u && (!isChild(u) || !!u.helperOn);
  function mineCompanion(id) {
    const c = companion(id);
    if (!c || c.userId !== me()?.id) fail('That companion is not yours.');
    return c;
  }
  function createCompanion({ bookId, bookTitle, bookAuthor, character, about, progress }) {
    const u = me();
    if (!u) fail('Sign in first.');
    if (isChild(u) && !u.helperOn) fail('Ask your grown-up to switch on book friends for you.');
    character = String(character || '').trim().slice(0, 60);
    if (!character) fail('Enter the name of a character.');
    const c = { id: uid('cp'), userId: u.id, character, about: String(about || '').trim().slice(0, 400), messages: [], at: now() };
    if (bookId) {
      const b = book(bookId);
      if (!b || !canSeeBook(u, b) || (b.section === 'kids') !== isChild(u)) fail('Choose one of the books on Bookpile.');
      c.bookId = b.id;
    } else {
      if (isChild(u)) fail('Pick one of your books.');
      c.bookTitle = String(bookTitle || '').trim().slice(0, 100);
      c.bookAuthor = String(bookAuthor || '').trim().slice(0, 80);
      c.progress = String(progress || '').trim().slice(0, 100);
      if (!c.bookTitle) fail('Enter the title of the novel.');
    }
    if (companionsOf(u.id).length >= 12) fail('There is room for 12 companions. Remove one first.');
    (s.companions ||= {})[c.id] = c;
    commit();
    return c.id;
  }
  /** Add turns to a conversation; only the latest 40 are kept. */
  function addCompanionMessages(id, msgs) {
    const c = mineCompanion(id);
    for (const m of msgs) c.messages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 4000), ...(m.hidden ? { hidden: true } : {}), at: now() });
    if (c.messages.length > 40) c.messages.splice(0, c.messages.length - 40);
    c.at = now();
    commit();
  }
  function resetCompanion(id) {
    mineCompanion(id).messages = [];
    commit();
  }
  function deleteCompanion(id) {
    mineCompanion(id);
    delete s.companions[id];
    commit();
  }
  /** The helper's tour runs once, on anyone's first sign-in. */
  function firstSignIn() {
    const u = me();
    if (!u || u.toured) return false;
    u.toured = true;
    persist();
    return true;
  }
  /** The helper opens by itself once, on a grown-up's first sign-in. */
  function firstHelperVisit() {
    const u = me();
    if (!canUseHelper(u) || u.helperSeen) return false;
    u.helperSeen = true;
    persist();
    return true;
  }

  function addVoice(childId, chId, audio, seconds) {
    const u = me();
    const c = user(childId);
    if (!c || !caresFor(u.id, c)) fail('You can only record for your own children.');
    if (!canSeeBook(c, book(chapter(chId)?.bookId))) fail('This is not a children\'s book.');
    if (!/^data:audio\//.test(audio || '')) fail('That is not an audio recording.');
    if (audio.length > 2200000) fail('That recording is too long. Keep it under about 2 minutes.');
    const list = (s.voices ||= []).filter((v) => !(v.childId === childId && v.chapterId === chId));
    if (list.filter((v) => v.childId === childId).length >= 3) fail('There is room for 3 recordings per child in this demo. Delete one first.');
    list.push({ id: uid('vo'), parentId: u.id, childId, chapterId: chId, audio, seconds: Math.round(seconds || 0), at: now() });
    s.voices = list;
    notify(childId, { type: 'voice', from: u.id, bookId: chapter(chId).bookId, chapterId: chId });
    commit();
  }
  function deleteVoice(id) {
    const v = (s.voices || []).find((x) => x.id === id);
    if (!v || v.parentId !== me().id) fail('Recording not found.');
    s.voices = s.voices.filter((x) => x !== v);
    commit();
  }
  const voicesFor = (childId, chId) => (s.voices || []).filter((v) => v.childId === childId && (!chId || v.chapterId === chId));

  // ---------- author visits to book clubs ----------
  const hasChildren = (g) => g.members.some((m) => isChild(user(m)));
  function inviteAuthor(gid, at) {
    const g = group(gid);
    const u = me();
    if (!g || g.ownerId !== u.id) fail('Only the group owner can invite an author.');
    if (hasChildren(g)) fail('Author visits are for grown-ups\' groups.');
    if (!g.plan) fail('Set a reading plan first, so the author knows which book.');
    const b = book(g.plan.bookId);
    const when = Date.parse(at);
    if (!Number.isFinite(when) || when < now()) fail('Pick a date in the future.');
    if ((g.visits || []).some((v) => v.bookId === b.id && v.status !== 'declined')) fail('This author has already been invited.');
    const v = { id: uid('av'), authorId: b.authorId, bookId: b.id, at: when, status: 'invited', invitedAt: now() };
    (g.visits ||= []).push(v);
    notify(b.authorId, { type: 'visit-invite', groupId: g.id, visitId: v.id, bookId: b.id, from: u.id, at: when });
    commit();
  }
  function answerVisit(gid, visitId, yes) {
    const g = group(gid);
    const v = g?.visits?.find((x) => x.id === visitId);
    if (!v || v.authorId !== me().id || v.status !== 'invited') fail('Invitation not found.');
    v.status = yes ? 'accepted' : 'declined';
    notify(g.ownerId, { type: 'visit-answer', groupId: g.id, bookId: v.bookId, from: v.authorId, yes, at: v.at });
    commit();
  }
  const visitingAuthor = (g, userId) => !!g?.visits?.some((v) => v.authorId === userId && v.status === 'accepted');
  const visitsTo = (userId) => s.groups.flatMap((g) => (g.visits || []).filter((v) => v.authorId === userId).map((v) => ({ ...v, group: g })));

  // ---------- classes (teachers) ----------
  function createClass(name) {
    const u = me();
    if (isChild(u) || isAdmin(u)) fail('Classes are set up by teachers.');
    name = String(name || '').trim();
    if (!name) fail('Give the class a name.');
    let code;
    do code = Math.random().toString(36).slice(2, 8).toUpperCase(); while (s.groups.some((g) => g.code === code));
    const g = { id: uid('g'), kind: 'class', name: name.slice(0, 60), ownerId: u.id, members: [u.id], code, picture: 'kids-reading-group', createdAt: now() };
    s.groups.unshift(g);
    u.teacher = true;
    commit();
    return g.id;
  }
  function joinClass(childId, code) {
    const u = me();
    const c = user(childId);
    if (!c || !caresFor(u.id, c)) fail('You can only add your own children to a class.');
    const g = s.groups.find((x) => x.kind === 'class' && x.code === String(code || '').trim().toUpperCase());
    if (!g) fail('No class has that code. Check it with the teacher.');
    if (!g.members.includes(childId)) g.members.push(childId);
    notify(g.ownerId, { type: 'class-joined', groupId: g.id, childId });
    commit();
    return g.id;
  }
  function leaveClass(childId, gid) {
    const g = group(gid);
    const c = user(childId);
    if (!g || !c || (!caresFor(me().id, c) && g.ownerId !== me().id)) fail('Only one of their grown-ups or the teacher can do this.');
    g.members = g.members.filter((m) => m !== childId);
    commit();
  }

  // ---------- your year in chapters ----------
  function yearInReview(userId, year = new Date().getFullYear()) {
    const start = new Date(year, 0, 1).getTime();
    const end = new Date(year + 1, 0, 1).getTime();
    const reads = (s.readLog || []).filter((r) => r.userId === userId && r.at >= start && r.at < end);
    const days = [...new Set(reads.map((r) => dayKey(r.at)))];
    const dayTimes = [...new Set(reads.map((r) => new Date(r.at).setHours(0, 0, 0, 0)))].sort((a, b) => a - b);
    let longest = 0;
    let run = 0;
    dayTimes.forEach((t, i) => { run = i && Math.round((t - dayTimes[i - 1]) / 86400000) === 1 ? run + 1 : 1; longest = Math.max(longest, run); });
    const tally = (keyOf) => {
      const m = {};
      for (const r of reads) { const k = keyOf(r); if (k) m[k] = (m[k] || 0) + 1; }
      return Object.entries(m).sort((a, b) => b[1] - a[1]);
    };
    const authors = tally((r) => book(r.bookId)?.authorId);
    const genres = tally((r) => book(r.bookId)?.genre);
    const finished = s.activity.filter((a) => a.userId === userId && a.type === 'shelf' && a.shelf === 'finished' && a.at >= start && a.at < end).map((a) => book(a.bookId)).filter(Boolean);
    const wordsRead = reads.reduce((n, r) => n + (String(chapter(r.chapterId)?.content || '').match(/\S+/g) || []).length, 0);
    const pile = {};
    for (const g of groupsOf(userId)) for (const m of g.members) for (const bid of lib(m).pile) pile[bid] = (pile[bid] || 0) + 1;
    const groupPick = Object.entries(pile).sort((a, b) => b[1] - a[1])[0];
    return {
      year,
      chapters: reads.length,
      books: [...new Set(reads.map((r) => r.bookId))].map(book).filter(Boolean),
      finished,
      days: days.length,
      longestStreak: longest,
      words: wordsRead,
      topAuthor: authors[0] ? { user: user(authors[0][0]), chapters: authors[0][1] } : null,
      topGenre: genres[0] ? genres[0][0] : null,
      groupPick: groupPick ? book(groupPick[0]) : null,
      reviews: (s.reviews || []).filter((r) => r.userId === userId && r.at >= start).length,
    };
  }

  // ---------- badges ----------
  function statsFor(userId) {
    const l = lib(userId);
    const r = Object.values(s.ratings[userId] || {});
    return {
      owned: l.books.length + l.chapters.length,
      reading: l.reading.length,
      pile: l.pile.length,
      finished: l.finished.length,
      ratings: r.length,
      fives: r.filter((n) => n === 5).length,
      recommended: s.recommendations.filter((x) => x.from === userId).length,
      friends: (user(userId)?.friends || []).length,
      groups: groupsOf(userId).length,
      published: Object.values(s.books).filter((b) => b.authorId === userId && b.published && approved(b)).length,
      streak: streakOf(userId),
      together: (s.together || []).filter((t) => t.childId === userId || t.parentId === userId).length,
      lent: loans().filter((l) => l.from === userId).length,
      reviews: (s.reviews || []).filter((r) => r.userId === userId).length,
    };
  }
  /** Every badge, each marked earned or not for this person. */
  function badgesFor(userId) {
    const st = statsFor(userId);
    return Thumbs.badges.map((b) => ({ ...b, earned: !!b.test(st) }));
  }

  // ---------- signing in ----------
  // A prototype: accounts live in this browser, and passwords are only
  // scrambled, not securely hashed. A real launch needs a server for this.
  function scramble(text, salt) {
    let h = 2166136261;
    for (const ch of `${salt}:${text}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h.toString(36);
  }
  const normEmail = (e) => String(e || '').trim().toLowerCase();
  const signedIn = () => !!s.currentUserId && !!user(s.currentUserId);
  const mode = () => (signedIn() ? s.mode || (isChild(me()) ? 'kid' : 'reader') : null);
  function startSession(u, m) {
    s.currentUserId = u.id;
    s.mode = m;
    deliverReleases();
    commit();
    return m;
  }
  /** Sign in a reader or author by email and password. Returns the mode. */
  function signIn(email, password, as = 'reader') {
    const u = users().find((x) => !isChild(x) && x.email === normEmail(email));
    if (!u || u.password !== scramble(password, u.email)) fail('That email and password do not match.');
    return startSession(u, as === 'author' ? 'author' : 'reader');
  }
  /** Young readers: their grown-up's email shows the family, then a picture and PIN. */
  function familyFor(email) {
    const parent = users().find((x) => !isChild(x) && x.email === normEmail(email));
    return parent ? childrenOf(parent.id) : [];
  }
  function signInChild(childId, pin) {
    const c = user(childId);
    if (!c || !isChild(c)) fail('Pick your picture first.');
    if (!c.pin || c.pin !== scramble(String(pin || '').trim(), c.id)) fail("That PIN isn't right. Try again, or ask your grown-up.");
    return startSession(c, 'kid');
  }
  function signOut() {
    s.currentUserId = null;
    s.mode = null;
    commit();
  }
  function setMode(m) {
    const u = me();
    if (!u || isChild(u)) return;
    if (m === 'author' && !u.isAuthor) fail('Set up your author account first.');
    s.mode = m === 'author' ? 'author' : 'reader';
    commit();
  }
  function signUp({ name, email, password, as, callMe }) {
    name = String(name || '').trim();
    email = normEmail(email);
    if (!name) fail('Enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter an email address like name@example.com.');
    if (users().some((x) => x.email === email)) fail('There is already an account with that email. Sign in instead.');
    if (String(password || '').length < 8) fail('Choose a password of at least 8 characters.');
    const id = createUser({ name, type: 'adult' });
    const u = user(id);
    u.email = email;
    u.password = scramble(password, email);
    if (callMe && String(callMe).trim()) u.callMe = String(callMe).trim().slice(0, 40);
    if (as === 'author') u.isAuthor = true;
    return startSession(u, as === 'author' ? 'author' : 'reader');
  }
  /** A parent adds a young reader with a 4-digit PIN. */
  function addChild({ name, pin, ageBand }) {
    const u = me();
    if (!u || isChild(u)) fail('Only grown-ups can add a young reader.');
    if (!/^\d{4}$/.test(String(pin || ''))) fail('Choose a PIN of 4 numbers.');
    name = String(name || '').trim();
    if (!name) fail('Enter their name.');
    const palette = ['#e4572e', '#2e86ab', '#7a9e1f', '#c0702a', '#6b3fa0'];
    const c = { id: uid('u'), name: name.slice(0, 40), handle: name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12) + Math.floor(Math.random() * 90 + 10), type: 'child', parentId: u.id, color: palette[childrenOf(u.id).length % palette.length], bio: '', isAuthor: false, friends: [], joined: now(), allowance: 0, approveFriends: true, ageBand: AGE_BANDS[ageBand] ? ageBand : null, avatar: 'reader-child' };
    c.pin = scramble(pin, c.id);
    s.users[c.id] = c;
    lib(c.id);
    commit();
    return c.id;
  }
  /** Share a child with another grown-up who has a Bookpile account (another parent, a grandparent, a carer). */
  function addCarer(childId, email) {
    const u = me();
    const c = user(childId);
    if (!c || !caresFor(u.id, c)) fail('You can only do this for your own children.');
    const a = users().find((x) => !isChild(x) && x.email === normEmail(email));
    if (!a) fail("We couldn't find a grown-up's account with that email. They need to sign up first.");
    if (caresFor(a.id, c)) fail(`${a.name} can already manage ${c.name}'s account.`);
    if (carersOf(c).length >= 4) fail('A young reader can have up to 4 grown-ups.');
    (c.carers ||= []).push(a.id);
    notify(a.id, { type: 'carer', from: u.id, childId: c.id });
    commit();
    return a.id;
  }
  /** Stop sharing a child with a grown-up. The person who set the account up stays. */
  function removeCarer(childId, adultId) {
    const u = me();
    const c = user(childId);
    if (!c || !caresFor(u.id, c)) fail('You can only do this for your own children.');
    if (adultId === c.parentId) fail("The grown-up who set up the account can't be removed.");
    c.carers = (c.carers || []).filter((x) => x !== adultId);
    commit();
  }
  function setChildPin(childId, pin) {
    const c = user(childId);
    if (!c || !caresFor(me()?.id, c)) fail('You can only change your own children\'s PINs.');
    if (!/^\d{4}$/.test(String(pin || ''))) fail('Choose a PIN of 4 numbers.');
    c.pin = scramble(pin, c.id);
    commit();
  }

  // ---------- accounts ----------
  /** Demo shortcut (tests and the demo account list): sign straight in as someone. */
  function switchUser(id) {
    const u = user(id);
    if (!u) return;
    return startSession(u, isChild(u) ? 'kid' : 'reader');
  }
  function createUser({ name, type, parentId, bio }) {
    name = String(name || '').trim();
    if (!name) fail('Enter a name.');
    type = type === 'child' ? 'child' : 'adult';
    if (type === 'child' && (!user(parentId) || isChild(user(parentId)))) fail('A child account needs a grown-up linked to it.');
    let handle = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'reader';
    while (users().some((u) => u.handle === handle)) handle += Math.floor(Math.random() * 10);
    const palette = ['#2f5d50', '#8a4b2a', '#6b3fa0', '#1f5f8b', '#a0392f', '#c0702a', '#e4572e', '#2e86ab'];
    const u = { id: uid('u'), name: name.slice(0, 40), handle, type, parentId: type === 'child' ? parentId : null, color: palette[users().length % palette.length], bio: String(bio || '').slice(0, 200), isAuthor: false, friends: [], joined: now() };
    s.users[u.id] = u;
    lib(u.id);
    s.currentUserId = u.id;
    commit();
    return u.id;
  }
  /** Profile pictures this person may choose; young readers get a child-friendly set. */
  const avatarChoices = (u) => {
    const list = Thumbs.avatars.filter((a) => (isChild(u) ? a.kids : !a.childOnly));
    // young readers see the children's portraits first
    return isChild(u) ? [...list.filter((a) => a.childOnly), ...list.filter((a) => !a.childOnly)] : list;
  };
  const AGE_BANDS = { picture: 'Picture books (3 to 6)', early: 'Early readers (5 to 8)', middle: 'Middle grade (8 to 12)' };
  function setChildSettings(childId, { allowance, approveFriends, ageBand, helperOn }) {
    const c = user(childId);
    if (!c || !caresFor(me().id, c)) fail('You can only change settings for your own children.');
    if (allowance !== undefined) {
      const n = Math.round(Number(allowance) * 100) / 100;
      if (!(n >= 0 && n <= 50)) fail('Pocket money must be between £0 and £50 a month.');
      c.allowance = n;
    }
    if (approveFriends !== undefined) c.approveFriends = !!approveFriends;
    if (helperOn !== undefined) c.helperOn = !!helperOn;
    if (ageBand !== undefined) c.ageBand = AGE_BANDS[ageBand] ? ageBand : null;
    commit();
  }
  function updateProfile({ name, bio, avatar, callMe }) {
    const u = me();
    if (avatar !== undefined) {
      if (avatar && !avatarChoices(u).some((a) => a.id === avatar)) fail('Choose one of the pictures shown.');
      u.avatar = avatar || null;
    }
    if (name !== undefined && String(name).trim()) u.name = String(name).trim().slice(0, 40);
    if (bio !== undefined) u.bio = String(bio).slice(0, 200);
    if (callMe !== undefined) u.callMe = String(callMe).trim().slice(0, 40);
    commit();
  }

  // ---------- authors ----------
  function requireAuthor() {
    const u = me();
    if (isChild(u)) fail('Publishing is for grown-ups.');
    if (!u.isAuthor) fail('Set up your author account first.');
    return u;
  }
  function myBook(id) {
    const u = requireAuthor();
    const b = book(id);
    if (!b || b.authorId !== u.id) fail('That is not your book.');
    return b;
  }
  const cleanPrice = (p) => {
    const n = Math.round(Number(p) * 100) / 100;
    if (!Number.isFinite(n) || n < 0) fail('Prices must be £0 or more.');
    if (n > 999) fail('Prices must be under £1,000.');
    return n;
  };
  function becomeAuthor() {
    const u = me();
    if (isChild(u)) fail('Publishing is for grown-ups.');
    u.isAuthor = true;
    commit();
  }
  function createBook({ title, blurb, genre, section, price, color }) {
    const u = requireAuthor();
    title = String(title || '').trim();
    if (!title) fail('Give the book a title.');
    const b = {
      id: uid('b'),
      authorId: u.id,
      title: title.slice(0, 120),
      blurb: String(blurb || '').slice(0, 600),
      genre: String(genre || 'General').slice(0, 40),
      section: section === 'kids' ? 'kids' : 'adults',
      price: cleanPrice(price || 0),
      color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#2f5d50',
      chapterIds: [],
      published: false,
      createdAt: now(),
    };
    s.books[b.id] = b;
    commit();
    return b.id;
  }
  function updateBook(id, patch) {
    const b = myBook(id);
    const before = { title: b.title, blurb: b.blurb, section: b.section, image: b.image, ageBand: b.ageBand, published: b.published };
    if (patch.title !== undefined) {
      const t = String(patch.title).trim();
      if (!t) fail('The title cannot be empty.');
      b.title = t.slice(0, 120);
    }
    if (patch.blurb !== undefined) b.blurb = String(patch.blurb).slice(0, 600);
    if (patch.genre !== undefined) b.genre = String(patch.genre).trim().slice(0, 40) || 'General';
    if (patch.section !== undefined) b.section = patch.section === 'kids' ? 'kids' : 'adults';
    if (patch.price !== undefined) b.price = cleanPrice(patch.price);
    if (patch.color !== undefined && /^#[0-9a-f]{6}$/i.test(patch.color)) b.color = patch.color;
    if (patch.ongoing !== undefined) b.ongoing = !!patch.ongoing;
    if (patch.waitFree !== undefined) {
      const d = Math.round(Number(patch.waitFree) || 0);
      if (![0, 3, 7, 14, 30].includes(d)) fail('Choose a waiting time from the list.');
      b.waitFree = d || null;
    }
    if (patch.ageBand !== undefined) b.ageBand = AGE_BANDS[patch.ageBand] ? patch.ageBand : null;
    if (patch.image !== undefined) {
      if (patch.image && !/^data:image\/(jpeg|png|webp);base64,/.test(patch.image)) fail('Covers must be a JPEG, PNG or WebP image.');
      if (patch.image && patch.image.length > 600000) fail('That cover is too large. Try a smaller image.');
      b.image = patch.image || null;
    }
    if (patch.published !== undefined) {
      if (patch.published && !b.chapterIds.length) fail('Add at least one chapter before publishing.');
      b.published = !!patch.published;
    }
    // A children's book goes to the Bookpile team when it is first published,
    // and again whenever what readers see of it changes.
    const changed = ['title', 'blurb', 'section', 'image', 'ageBand'].some((k) => before[k] !== b[k]);
    if (b.section === 'kids' && b.published && (!before.published || changed)) submitForReview(b);
    else if (b.section !== 'kids' && b.published && !before.published) log(b.authorId, 'published', { bookId: b.id });
    commit();
  }
  const salesOfBook = (bookId) => s.sales.filter((x) => (x.kind === 'book' ? x.targetId === bookId : chapter(x.targetId)?.bookId === bookId));
  function deleteBook(id) {
    const b = myBook(id);
    if (salesOfBook(id).length) fail('This book has sales, so readers keep access. Unpublish it instead.');
    for (const c of b.chapterIds) delete s.chapters[c];
    delete s.books[id];
    for (const l of Object.values(s.library)) for (const k of SHELVES) l[k] = l[k].filter((x) => x !== id);
    commit();
  }
  function cleanRelease(at) {
    if (!at) return null;
    const t = typeof at === 'number' ? at : Date.parse(at);
    if (!Number.isFinite(t)) fail('That release date is not valid.');
    return t <= now() ? null : t;
  }
  function addChapter(bookId, { title, price, content, releaseAt }) {
    const b = myBook(bookId);
    content = String(content || '').trim();
    if (!content) fail('The chapter has no text.');
    const c = { id: uid('c'), bookId, title: String(title || '').trim().slice(0, 120) || `Chapter ${b.chapterIds.length + 1}`, price: cleanPrice(price || 0), content, releaseAt: cleanRelease(releaseAt), createdAt: now() };
    s.chapters[c.id] = c;
    b.chapterIds.push(c.id);
    if (b.section === 'kids' && b.published) submitForReview(b);
    commit();
    return c.id;
  }
  function addChapters(bookId, list) {
    myBook(bookId);
    const ids = [];
    for (const item of list) {
      const content = String(item.content || '').trim();
      if (!content) continue;
      const b = book(bookId);
      const c = { id: uid('c'), bookId, title: String(item.title || '').trim().slice(0, 120) || `Chapter ${b.chapterIds.length + 1}`, price: cleanPrice(item.price || 0), content };
      s.chapters[c.id] = c;
      b.chapterIds.push(c.id);
      ids.push(c.id);
    }
    if (!ids.length) fail('No chapter text was found.');
    commit();
    return ids;
  }
  function updateChapter(chId, patch) {
    const c = chapter(chId);
    if (!c) fail('Chapter not found.');
    myBook(c.bookId);
    if (patch.title !== undefined) c.title = String(patch.title).trim().slice(0, 120) || c.title;
    if (patch.price !== undefined) c.price = cleanPrice(patch.price);
    if (patch.content !== undefined) {
      const t = String(patch.content).trim();
      if (!t) fail('The chapter has no text.');
      if (t !== c.content && book(c.bookId).section === 'kids' && book(c.bookId).published) submitForReview(book(c.bookId));
      c.content = t;
    }
    if (patch.releaseAt !== undefined) {
      if (released(c) && patch.releaseAt) fail('This chapter is already out, so it cannot be scheduled.');
      c.releaseAt = cleanRelease(patch.releaseAt);
      c.announced = false;
    }
    commit();
  }
  function deleteChapter(chId) {
    const c = chapter(chId);
    if (!c) return;
    const b = myBook(c.bookId);
    if (s.sales.some((x) => x.kind === 'chapter' && x.targetId === chId)) fail('This chapter has been bought, so it cannot be deleted.');
    if (b.published && b.chapterIds.length === 1) fail('A published book needs at least one chapter.');
    b.chapterIds = b.chapterIds.filter((x) => x !== chId);
    delete s.chapters[chId];
    commit();
  }
  function moveChapter(chId, dir) {
    const c = chapter(chId);
    const b = myBook(c.bookId);
    const i = b.chapterIds.indexOf(chId);
    const j = i + dir;
    if (j < 0 || j >= b.chapterIds.length) return;
    [b.chapterIds[i], b.chapterIds[j]] = [b.chapterIds[j], b.chapterIds[i]];
    commit();
  }
  const booksBy = (authorId) => Object.values(s.books).filter((b) => b.authorId === authorId);
  function authorStats(authorId) {
    const mine = booksBy(authorId);
    const sales = mine.flatMap((b) => salesOfBook(b.id));
    return {
      books: mine.length,
      published: mine.filter((b) => b.published).length,
      chapters: mine.reduce((n, b) => n + b.chapterIds.length, 0),
      sales: sales.length,
      revenue: sales.reduce((n, x) => n + x.amount, 0),
      readers: new Set(Object.entries(s.library).filter(([, l]) => mine.some((b) => SHELVES.some((k) => l[k].includes(b.id)))).map(([id]) => id)).size,
    };
  }

  /** Split a manuscript into chapters on lines like "Chapter 3: Title" or "# Title". */
  function splitManuscript(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const heading = /^\s*(?:#{1,3}\s+(.+)|((?:chapter|part)\s+[\w.-]+(?:\s*[:.—-]\s*.*)?))\s*$/i;
    const out = [];
    let cur = null;
    for (const line of lines) {
      const m = line.match(heading);
      if (m) {
        if (cur) out.push(cur);
        cur = { title: (m[1] || m[2]).trim(), lines: [] };
      } else {
        if (!cur) cur = { title: '', lines: [] };
        cur.lines.push(line);
      }
    }
    if (cur) out.push(cur);
    return out.map((c) => ({ title: c.title, content: c.lines.join('\n').trim() })).filter((c) => c.content);
  }

  return {
    load, reset, onChange, get state() { return s; },
    canDownload, freeAt, waitedFree, chapterCredit, bookPriceFor,
    lendTargets, lendBook, activeLoan, loanBy, borrowedBy,
    readTogether, togetherFor, addVoice, deleteVoice, voicesFor,
    readUpTo, canReadCompanion, canUseHelper, companionsOf, companion, createCompanion, addCompanionMessages, resetCompanion, deleteCompanion, firstHelperVisit, firstSignIn,
    inviteAuthor, answerVisit, visitingAuthor, visitsTo, hasChildren,
    createClass, joinClass, leaveClass, yearInReview,
    isAdmin, released, approved, chaptersFor, upcomingChapters, AGE_BANDS, REACTIONS,
    quote, createCode, setCodeActive, codesFor, allowanceLeft, giftTargets, giftBook, toggleWishlist,
    friendApprovalsFor, pendingFriendshipsOf, decideFriendship, setChildSettings,
    reviewQueue, decideReview, notificationsFor, markNotificationsRead, deliverReleases, toggleFollow, follows,
    recordRead, continueReading, streakOf, weekSummary, chapterStats,
    reviewsFor, writeReview, deleteReview, setPlan, clearPlan, postInGroup, planProgress,
    me, user, users, book, chapter, chaptersOf, lib, isChild, childrenOf, friendsOf, target, bookOfTarget,
    canSeeBook, visibleBooks, canViewProfile, canConnect, ownsBook, ownsChapter, owns, shelfOf, recommendTargets,
    myRating, avgRating, rate, activityOf, setShelf,
    priceOf, purchase, resolveRequest, giftToChild, requestsFor, requestsBy,
    recommend, inbox, sent, markRead, unreadCount,
    friendStatus, sendFriendRequest, respondFriendRequest, cancelFriendRequest, unfriend, incomingRequests, outgoingRequests, discoverPeople,
    group, groupsOf, createGroup, addToGroup, removeFromGroup, renameGroup, deleteGroup,
    switchUser, createUser, updateProfile, avatarChoices, setGroupPicture, badgesFor,
    carersOf, caresFor, addCarer, removeCarer,
    signedIn, mode, signIn, familyFor, signInChild, signOut, setMode, signUp, addChild, setChildPin, scramble,
    becomeAuthor, createBook, updateBook, deleteBook, addChapter, addChapters, updateChapter, deleteChapter, moveChapter, booksBy, authorStats, salesOfBook,
    splitManuscript, SHELVES,
  };
})();

if (typeof module !== 'undefined') module.exports = Store;
