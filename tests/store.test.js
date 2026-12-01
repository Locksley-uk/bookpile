// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const mem = {};
global.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
global.Thumbs = require('../js/thumbs.js');
global.KidsBooks = require('../js/kids-books.js');
global.Seed = require('../js/seed.js');
const Store = require('../js/store.js');
const Epub = require('../js/epub.js');

function fresh(userId = 'u_maya') {
  Store.reset();
  Store.switchUser(userId);
}

test('children only see the children\'s section', () => {
  fresh('u_leo');
  const me = Store.me();
  assert.ok(Store.visibleBooks(me).every((b) => b.section === 'kids'));
  assert.strictEqual(Store.canSeeBook(me, Store.book('b_fog')), false);
  assert.throws(() => Store.setShelf('b_fog', 'pile'));
  assert.throws(() => Store.rate('book', 'b_fog', 5));
});

test('adults and children cannot be friends, except the parent link to view', () => {
  fresh('u_maya');
  assert.throws(() => Store.sendFriendRequest('u_zara'));
  assert.strictEqual(Store.canViewProfile(Store.me(), Store.user('u_leo')), true); // own child
  assert.strictEqual(Store.canViewProfile(Store.me(), Store.user('u_zara')), false); // someone else's child
  Store.switchUser('u_leo');
  assert.throws(() => Store.sendFriendRequest('u_tom'));
  assert.strictEqual(Store.canViewProfile(Store.me(), Store.user('u_tom')), false);
  assert.strictEqual(Store.discoverPeople(Store.me()).every((u) => u.type === 'child'), true);
});

test('a child purchase becomes a request the parent approves', () => {
  fresh('u_leo');
  assert.strictEqual(Store.purchase('book', 'k_gremlins'), 'requested');
  assert.strictEqual(Store.ownsBook('u_leo', 'k_gremlins'), false);
  assert.strictEqual(Store.purchase('book', 'k_gremlins'), 'already-requested');
  const req = Store.requestsBy('u_leo').find((r) => r.targetId === 'k_gremlins');
  assert.throws(() => Store.resolveRequest(req.id, true)); // child cannot approve
  Store.switchUser('u_daniel');
  assert.throws(() => Store.resolveRequest(req.id, true)); // not the parent
  Store.switchUser('u_maya');
  Store.resolveRequest(req.id, true);
  assert.strictEqual(Store.ownsBook('u_leo', 'k_gremlins'), true);
  assert.strictEqual(Store.ownsBook('u_maya', 'k_gremlins'), false);
  const sale = Store.state.sales.at(-1);
  assert.deepStrictEqual([sale.buyerId, sale.payerId, sale.amount], ['u_leo', 'u_maya', 3.99]);
});

test('buying a chapter grants only that chapter; buying the book grants all', () => {
  fresh('u_tom');
  assert.strictEqual(Store.ownsChapter('u_tom', 'b_nebula_c1'), true); // free chapter
  assert.strictEqual(Store.ownsChapter('u_tom', 'b_nebula_c3'), false);
  Store.purchase('chapter', 'b_nebula_c3');
  assert.strictEqual(Store.ownsChapter('u_tom', 'b_nebula_c3'), true);
  assert.strictEqual(Store.ownsChapter('u_tom', 'b_nebula_c2'), false);
  Store.purchase('book', 'b_nebula');
  assert.ok(Store.chaptersOf('b_nebula').every((c) => Store.ownsChapter('u_tom', c.id)));
  assert.strictEqual(Store.purchase('book', 'b_nebula'), 'owned');
});

test('ratings average across users and toggle off', () => {
  fresh('u_tom');
  const before = Store.avgRating('book', 'b_nebula');
  Store.rate('book', 'b_nebula', 1);
  const after = Store.avgRating('book', 'b_nebula');
  assert.strictEqual(after.count, before.count + 1);
  Store.rate('book', 'b_nebula', 1);
  assert.strictEqual(Store.avgRating('book', 'b_nebula').count, before.count);
  Store.rate('chapter', 'b_nebula_c1', 4);
  assert.strictEqual(Store.myRating('u_tom', 'chapter', 'b_nebula_c1'), 4);
});

test('recommendations only go to allowed people', () => {
  fresh('u_maya');
  assert.strictEqual(Store.recommend(['u_daniel', 'u_zara', 'u_ellen'], 'book', 'b_fog', 'hi'), 1);
  assert.strictEqual(Store.inbox('u_daniel')[0].targetId, 'b_fog');
  // adult can send a kids book to own child, not to other children
  assert.strictEqual(Store.recommend(['u_leo', 'u_zara'], 'book', 'k_gremlins', ''), 1);
  assert.throws(() => Store.recommend(['u_leo'], 'book', 'b_fog', ''));
  Store.switchUser('u_leo');
  assert.strictEqual(Store.recommend(['u_zara', 'u_maya'], 'chapter', 'k_orchestra_c1', 'badger'), 1);
});

test('friend requests, groups and shelves', () => {
  fresh('u_maya');
  Store.respondFriendRequest('u_ellen', true);
  assert.strictEqual(Store.friendStatus('u_maya', 'u_ellen'), 'friends');
  const gid = Store.createGroup('Test club', ['u_ellen', 'u_rui' /* not a friend */]);
  assert.deepStrictEqual(Store.group(gid).members, ['u_maya', 'u_ellen']);
  Store.switchUser('u_ellen');
  assert.throws(() => Store.addToGroup(gid, 'u_maya'));
  Store.removeFromGroup(gid, 'u_ellen');
  assert.deepStrictEqual(Store.group(gid).members, ['u_maya']);
  Store.setShelf('b_fog', 'pile');
  Store.setShelf('b_fog', 'reading');
  assert.strictEqual(Store.shelfOf('u_ellen', 'b_fog'), 'reading');
  assert.ok(!Store.lib('u_ellen').pile.includes('b_fog'));
});

test('authors create, price, publish and cannot delete sold work', () => {
  fresh('u_tom');
  assert.throws(() => Store.createBook({ title: 'X' }));
  Store.becomeAuthor();
  const id = Store.createBook({ title: 'Night Shift', price: '3.5', section: 'kids' });
  assert.strictEqual(Store.book(id).price, 3.5);
  assert.throws(() => Store.updateBook(id, { published: true }));
  assert.throws(() => Store.updateBook(id, { price: -1 }));
  const parts = Store.splitManuscript('Intro line\n\nChapter 1: Start\nHello\n\nthere\n# Two\nSecond text\nCHAPTER III\nThird');
  assert.deepStrictEqual(parts.map((p) => p.title), ['', 'Chapter 1: Start', 'Two', 'CHAPTER III']);
  Store.addChapters(id, parts.map((p, i) => ({ ...p, price: i ? 0.5 : 0 })));
  assert.strictEqual(Store.chaptersOf(id).length, 4);
  Store.updateBook(id, { published: true });
  const ch = Store.book(id).chapterIds[1];
  Store.moveChapter(ch, -1);
  assert.strictEqual(Store.book(id).chapterIds[0], ch);
  Store.switchUser('u_leo'); // kids section book visible to child
  assert.ok(Store.canSeeBook(Store.me(), Store.book(id)));
  Store.purchase('chapter', ch);
  Store.switchUser('u_maya');
  Store.resolveRequest(Store.requestsFor('u_maya').find((r) => r.targetId === ch).id, true);
  Store.switchUser('u_tom');
  assert.throws(() => Store.deleteChapter(ch));
  assert.throws(() => Store.deleteBook(id));
  assert.strictEqual(Store.authorStats('u_tom').sales, 1);
  Store.switchUser('u_maya');
  assert.throws(() => Store.updateBook(id, { price: 0 })); // not her book
});

test('a child account cannot publish', () => {
  fresh('u_sam');
  assert.throws(() => Store.becomeAuthor());
});

test('EPUB output is a valid zip with mimetype first and stored', async () => {
  fresh();
  const b = Store.book('b_fog');
  const blob = Epub.build({ id: b.id, title: b.title, author: 'L. Blake & co <test>' }, Store.chaptersOf(b.id));
  const buf = Buffer.from(await blob.arrayBuffer());
  assert.strictEqual(buf.readUInt32LE(0), 0x04034b50);
  assert.strictEqual(buf.readUInt16LE(8), 0); // stored
  assert.strictEqual(buf.toString('latin1', 30, 38), 'mimetype');
  assert.strictEqual(buf.toString('latin1', 38, 58), 'application/epub+zip');
  const out = path.join(os.tmpdir(), 'bookpile-test.epub');
  fs.writeFileSync(out, buf);
  if (process.env.EPUB_OUT) fs.copyFileSync(out, process.env.EPUB_OUT);
});

test('profile pictures: young readers can only pick child-friendly ones', () => {
  fresh('u_leo');
  const choices = Store.avatarChoices(Store.me());
  assert.ok(choices.length > 10 && choices.every((a) => a.kids));
  assert.throws(() => Store.updateProfile({ avatar: 'vampire' }));
  Store.updateProfile({ avatar: 'dragon' });
  assert.strictEqual(Store.me().avatar, 'dragon');
  assert.ok(choices[0].childOnly, 'children see the children\'s portraits first');
  Store.switchUser('u_maya');
  assert.ok(Store.avatarChoices(Store.me()).every((a) => !a.childOnly));
  assert.throws(() => Store.updateProfile({ avatar: 'kid-mermaid' }));
  Store.updateProfile({ avatar: 'vampire' });
  assert.strictEqual(Store.me().avatar, 'vampire');
  assert.throws(() => Store.updateProfile({ avatar: 'not-a-picture' }));
});

test('badges follow activity', () => {
  fresh('u_tom');
  const earned = () => Store.badgesFor('u_tom').filter((b) => b.earned).map((b) => b.id);
  assert.ok(!earned().includes('recommender'));
  Store.recommend(['u_maya'], 'book', 'b_fog', '');
  assert.ok(earned().includes('recommender'));
  assert.ok(!earned().includes('top-contributor'));
  Store.becomeAuthor();
  const id = Store.createBook({ title: 'Night Shift' });
  Store.addChapter(id, { content: 'Text' });
  Store.updateBook(id, { published: true });
  assert.ok(earned().includes('top-contributor'));
});

test('group pictures', () => {
  fresh('u_maya');
  const gid = Store.createGroup('Pics', ['u_tom'], 'galaxy');
  assert.strictEqual(Store.group(gid).picture, 'galaxy');
  Store.setGroupPicture(gid, 'wave');
  assert.strictEqual(Store.group(gid).picture, 'wave');
  assert.throws(() => Store.setGroupPicture(gid, 'nope'));
  Store.switchUser('u_tom');
  assert.throws(() => Store.setGroupPicture(gid, 'galaxy'));
});

test('every book has a cover and the children\'s section has 25 books', () => {
  fresh();
  const books = Object.values(Store.state.books);
  assert.strictEqual(books.filter((b) => b.section === 'kids').length, 25);
  assert.ok(books.every((b) => b.image && b.chapterIds.length === 3));
});
