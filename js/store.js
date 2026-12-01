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
          return;
        }
      }
    } catch (e) {
      /* storage unavailable or corrupt: fall back to demo data */
    }
    s = Seed.create();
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
  const lib = (userId) => s.library[userId] || (s.library[userId] = { books: [], chapters: [], reading: [], pile: [], finished: [] });
  const isChild = (u) => !!u && u.type === 'child';
  const childrenOf = (id) => users().filter((u) => u.parentId === id);
  const friendsOf = (id) => (user(id)?.friends || []).map(user).filter(Boolean);
  const target = (kind, id) => (kind === 'book' ? book(id) : chapter(id));
  const bookOfTarget = (kind, id) => (kind === 'book' ? book(id) : book(chapter(id)?.bookId));

  function canSeeBook(viewer, b) {
    if (!b || !viewer) return false;
    if (isChild(viewer) && b.section !== 'kids') return false;
    if (b.authorId === viewer.id) return true;
    if (b.published) return true;
    return lib(viewer.id).books.includes(b.id) || b.chapterIds.some((c) => lib(viewer.id).chapters.includes(c));
  }
  const visibleBooks = (viewer, section) =>
    Object.values(s.books).filter((b) => b.published && (!section || b.section === section) && canSeeBook(viewer, b));

  function canViewProfile(viewer, t) {
    if (!viewer || !t) return false;
    if (viewer.id === t.id) return true;
    if (isChild(viewer)) return isChild(t) || t.id === viewer.parentId;
    if (isChild(t)) return t.parentId === viewer.id;
    return true;
  }
  const canConnect = (a, b) => !!a && !!b && a.id !== b.id && a.type === b.type;

  function ownsBook(userId, bookId) {
    const b = book(bookId);
    if (!b) return false;
    return b.authorId === userId || b.price === 0 || lib(userId).books.includes(bookId);
  }
  function ownsChapter(userId, chId) {
    const c = chapter(chId);
    if (!c) return false;
    return c.price === 0 || ownsBook(userId, c.bookId) || lib(userId).chapters.includes(chId);
  }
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
  function grant(toId, kind, id, payerId) {
    const l = lib(toId);
    const list = kind === 'book' ? l.books : l.chapters;
    if (!list.includes(id)) list.push(id);
    s.sales.push({ id: uid('s'), buyerId: toId, payerId, kind, targetId: id, amount: priceOf(kind, id), at: now() });
    log(toId, 'bought', { kind, id });
  }
  /** Returns 'bought' | 'requested' | 'already-requested' | 'owned'. */
  function purchase(kind, id) {
    const u = me();
    const b = bookOfTarget(kind, id);
    if (!canSeeBook(u, b) || !b.published) fail('This is not for sale.');
    if (owns(u.id, kind, id)) return 'owned';
    if (isChild(u)) {
      if (!u.parentId) fail('Ask a grown-up to link your account first.');
      const dupe = s.requests.some((r) => r.childId === u.id && r.kind === kind && r.targetId === id && r.status === 'pending');
      if (dupe) return 'already-requested';
      s.requests.push({ id: uid('req'), childId: u.id, parentId: u.parentId, kind, targetId: id, status: 'pending', at: now() });
      commit();
      return 'requested';
    }
    grant(u.id, kind, id, u.id);
    commit();
    return 'bought';
  }
  function resolveRequest(reqId, approve) {
    const r = s.requests.find((x) => x.id === reqId);
    if (!r || r.parentId !== me().id || r.status !== 'pending') fail('Request not found.');
    r.status = approve ? 'approved' : 'declined';
    r.resolvedAt = now();
    if (approve && !owns(r.childId, r.kind, r.targetId)) grant(r.childId, r.kind, r.targetId, me().id);
    commit();
  }
  /** An adult buys a children's book straight for their child. */
  function giftToChild(childId, kind, id) {
    const u = me();
    const c = user(childId);
    const b = bookOfTarget(kind, id);
    if (!c || c.parentId !== u.id || b.section !== 'kids') fail('You can only buy children\'s books for your own children.');
    if (!owns(childId, kind, id)) grant(childId, kind, id, u.id);
    commit();
  }
  const requestsFor = (parentId) => s.requests.filter((r) => r.parentId === parentId);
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
    inbox(userId).filter((r) => !r.read).length + requestsFor(userId).filter((r) => r.status === 'pending').length;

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
      u.friends.push(fromId);
      user(fromId).friends.push(u.id);
      log(u.id, 'friended', { otherId: fromId });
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
      published: Object.values(s.books).filter((b) => b.authorId === userId && b.published).length,
    };
  }
  /** Every badge, each marked earned or not for this person. */
  function badgesFor(userId) {
    const st = statsFor(userId);
    return Thumbs.badges.map((b) => ({ ...b, earned: !!b.test(st) }));
  }

  // ---------- accounts ----------
  function switchUser(id) {
    if (!user(id)) return;
    s.currentUserId = id;
    commit();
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
  function updateProfile({ name, bio, avatar }) {
    const u = me();
    if (avatar !== undefined) {
      if (avatar && !avatarChoices(u).some((a) => a.id === avatar)) fail('Choose one of the pictures shown.');
      u.avatar = avatar || null;
    }
    if (name !== undefined && String(name).trim()) u.name = String(name).trim().slice(0, 40);
    if (bio !== undefined) u.bio = String(bio).slice(0, 200);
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
    if (patch.published !== undefined) {
      if (patch.published && !b.chapterIds.length) fail('Add at least one chapter before publishing.');
      const was = b.published;
      b.published = !!patch.published;
      if (b.published && !was) log(b.authorId, 'published', { bookId: b.id });
    }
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
  function addChapter(bookId, { title, price, content }) {
    const b = myBook(bookId);
    content = String(content || '').trim();
    if (!content) fail('The chapter has no text.');
    const c = { id: uid('c'), bookId, title: String(title || '').trim().slice(0, 120) || `Chapter ${b.chapterIds.length + 1}`, price: cleanPrice(price || 0), content };
    s.chapters[c.id] = c;
    b.chapterIds.push(c.id);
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
      c.content = t;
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
    me, user, users, book, chapter, chaptersOf, lib, isChild, childrenOf, friendsOf, target, bookOfTarget,
    canSeeBook, visibleBooks, canViewProfile, canConnect, ownsBook, ownsChapter, owns, shelfOf, recommendTargets,
    myRating, avgRating, rate, activityOf, setShelf,
    priceOf, purchase, resolveRequest, giftToChild, requestsFor, requestsBy,
    recommend, inbox, sent, markRead, unreadCount,
    friendStatus, sendFriendRequest, respondFriendRequest, cancelFriendRequest, unfriend, incomingRequests, outgoingRequests, discoverPeople,
    group, groupsOf, createGroup, addToGroup, removeFromGroup, renameGroup, deleteGroup,
    switchUser, createUser, updateProfile, avatarChoices, setGroupPicture, badgesFor,
    becomeAuthor, createBook, updateBook, deleteBook, addChapter, addChapters, updateChapter, deleteChapter, moveChapter, booksBy, authorStats, salesOfBook,
    splitManuscript, SHELVES,
  };
})();

if (typeof module !== 'undefined') module.exports = Store;
