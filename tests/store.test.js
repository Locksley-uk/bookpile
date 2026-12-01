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
  fresh('u_maya');
  Store.setChildSettings('u_leo', { allowance: 0 }); // no pocket money, so everything is a request
  Store.switchUser('u_leo');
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
  Store.switchUser('u_team');
  Store.decideReview(id, true);
  Store.switchUser('u_tom');
  const ch = Store.book(id).chapterIds[1];
  Store.moveChapter(ch, -1);
  assert.strictEqual(Store.book(id).chapterIds[0], ch);
  Store.switchUser('u_leo'); // kids section book visible to child
  assert.ok(Store.canSeeBook(Store.me(), Store.book(id)));
  assert.strictEqual(Store.purchase('chapter', ch), 'bought'); // within Leo's pocket money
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
  const live = books.filter((b) => Store.approved(b));
  assert.strictEqual(live.filter((b) => b.section === 'kids').length, 25);
  assert.ok(live.every((b) => b.image && b.chapterIds.length >= 3));
  assert.strictEqual(Store.reviewQueue().length, 1);
});

test("children's books need the Bookpile team's approval", () => {
  fresh('u_hana');
  const id = Store.createBook({ title: 'Kite Night', section: 'kids' });
  Store.addChapter(id, { content: 'Up it went.' });
  Store.updateBook(id, { published: true });
  assert.strictEqual(Store.book(id).review, 'pending');
  Store.switchUser('u_leo');
  assert.strictEqual(Store.canSeeBook(Store.me(), Store.book(id)), false);
  assert.throws(() => Store.decideReview(id, true));
  Store.switchUser('u_team');
  assert.throws(() => Store.decideReview(id, false, '')); // a note is needed for changes
  Store.decideReview(id, true);
  Store.switchUser('u_leo');
  assert.strictEqual(Store.canSeeBook(Store.me(), Store.book(id)), true);
  assert.strictEqual(Store.notificationsFor('u_hana').at(0).type, 'review-approved');
  // a change sends it back
  Store.switchUser('u_hana');
  Store.updateBook(id, { title: 'Kite Night!' });
  assert.strictEqual(Store.book(id).review, 'pending');
  Store.updateBook(id, { title: 'Kite Night!' }); // no change: stays as it is
  assert.strictEqual(Store.reviewQueue().filter((b) => b.id === id).length, 1);
});

test('scheduled chapters stay hidden until release, then followers hear about it', () => {
  fresh('u_maya');
  assert.strictEqual(Store.chaptersFor(Store.me(), 'b_neon').length, 3);
  assert.strictEqual(Store.ownsChapter('u_maya', 'b_neon_c4'), false);
  assert.throws(() => Store.purchase('chapter', 'b_neon_c4'));
  // the seeded Nebula chapter came out yesterday: Daniel follows the book, Maya follows the author
  assert.ok(Store.notificationsFor('u_daniel').some((n) => n.chapterId === 'b_nebula_c4'));
  assert.ok(Store.notificationsFor('u_maya').some((n) => n.chapterId === 'b_nebula_c4'));
  Store.switchUser('u_fox');
  assert.strictEqual(Store.chaptersFor(Store.me(), 'b_neon').length, 4); // the author sees it
  assert.throws(() => Store.updateChapter('b_neon_c1', { releaseAt: Date.now() + 86400000 }));
});

test('reading progress, continue reading and streaks', () => {
  fresh('u_tom');
  Store.recordRead('b_fog_c1');
  const c = Store.continueReading('u_tom').find((x) => x.book.id === 'b_fog');
  assert.strictEqual(c.index, 0);
  assert.strictEqual(Store.shelfOf('u_tom', 'b_fog'), 'pile'); // already shelved, so unchanged
  Store.recordRead('b_compass_c2'); // not owned: ignored
  assert.ok(!Store.continueReading('u_tom').some((x) => x.book.id === 'b_compass'));
  assert.strictEqual(Store.streakOf('u_daniel'), 8);
  assert.ok(Store.badgesFor('u_daniel').find((b) => b.id === 'streak-7').earned);
});

test('reviews: adults write, children pick a reaction, and children only see children', () => {
  fresh('u_tom');
  Store.writeReview('b_fog', { text: 'Atmospheric.' });
  assert.throws(() => Store.writeReview('b_fog', { text: '' }));
  Store.switchUser('u_leo');
  assert.throws(() => Store.writeReview('k_pixie', { text: 'Free text from a child' }));
  Store.writeReview('k_pixie', { reaction: 'funny' });
  assert.ok(Store.reviewsFor(Store.me(), 'k_pixie').every((r) => Store.user(r.userId).type === 'child' || r.userId === 'u_maya'));
  Store.switchUser('u_tom'); // not Leo's parent: cannot see his reaction
  assert.ok(!Store.reviewsFor(Store.me(), 'k_pixie').some((r) => r.userId === 'u_leo'));
  Store.switchUser('u_maya'); // his parent can
  assert.ok(Store.reviewsFor(Store.me(), 'k_pixie').some((r) => r.userId === 'u_leo'));
});

test('pocket money, gifts, wishlists and discount codes', () => {
  fresh('u_leo');
  assert.strictEqual(Store.purchase('chapter', 'k_gremlins_c2'), 'bought'); // £0.79 from £5
  assert.strictEqual(Store.allowanceLeft('u_leo'), 4.21);
  assert.strictEqual(Store.purchase('book', 'k_starfall'), 'requested'); // £4.99 is more than is left
  Store.switchUser('u_maya');
  assert.throws(() => Store.giftBook('b_neon', 'u_ellen')); // not a friend
  Store.giftBook('b_neon', 'u_tom', 'Enjoy');
  assert.ok(Store.ownsBook('u_tom', 'b_neon'));
  assert.ok(!Store.lib('u_tom').wishlist.includes('b_neon'));
  assert.strictEqual(Store.notificationsFor('u_tom')[0].type, 'gift');
  assert.strictEqual(Store.quote('book', 'b_fog', 'fog20').price, 5.19);
  assert.throws(() => Store.purchase('book', 'b_nebula', 'FOG20'));
  Store.switchUser('u_priya');
  Store.purchase('chapter', 'b_fog_c2', 'FOG20');
  assert.strictEqual(Store.state.sales.at(-1).amount, 1.19);
});

test('friendships between children wait for their parents', () => {
  fresh('u_zara');
  assert.strictEqual(Store.respondFriendRequest('u_sam', true), 'needs-approval');
  assert.strictEqual(Store.friendStatus('u_zara', 'u_sam'), 'none');
  const fa = Store.friendApprovalsFor('u_priya')[0];
  Store.switchUser('u_priya');
  Store.decideFriendship(fa.id, true);
  assert.strictEqual(Store.friendStatus('u_zara', 'u_sam'), 'none'); // Sam's parent has not said yes yet
  Store.switchUser('u_daniel');
  Store.decideFriendship(fa.id, true);
  assert.strictEqual(Store.friendStatus('u_zara', 'u_sam'), 'friends');
  assert.throws(() => Store.setChildSettings('u_leo', { allowance: 3 })); // not his parent
});

test('book club plans and spoiler-safe discussion', () => {
  fresh('u_maya');
  const prog = Store.planProgress('g_thursday');
  assert.deepStrictEqual(prog.map((p) => [p.user.id, p.upTo]), [['u_maya', 1], ['u_daniel', 0], ['u_priya', 2]]);
  Store.postInGroup('g_thursday', 'b_compass_c1', { text: 'Great start' });
  Store.switchUser('u_leo');
  assert.throws(() => Store.postInGroup('g_dragons', 'k_dragonfriend_c1', { text: 'free text' }));
  Store.postInGroup('g_dragons', 'k_dragonfriend_c1', { reaction: 'loved' });
  Store.switchUser('u_daniel');
  assert.throws(() => Store.setPlan('g_thursday', 'b_fog', [])); // only the owner
});

test('never pay twice: chapters bought count towards the book', () => {
  fresh('u_tom'); // Tom bought chapters 2 and 3 of Midnight Fog (£2.98)
  assert.strictEqual(Store.quote('book', 'b_fog').price, 3.51);
  Store.purchase('book', 'b_fog');
  assert.strictEqual(Store.state.sales.at(-1).amount, 3.51);
  fresh('u_priya');
  Store.purchase('chapter', 'b_fog_c2');
  const q = Store.quote('book', 'b_fog', 'FOG20'); // 20% off £6.49 = £5.19, less £1.49
  assert.strictEqual(q.price, 3.7);
  assert.strictEqual(q.credit, 1.49);
});

test('wait or pay: chapters become free after the waiting period', () => {
  fresh('u_tom');
  assert.strictEqual(Store.ownsChapter('u_tom', 'b_neon_c2'), true); // out 30 days, wait is 14
  assert.strictEqual(Store.ownsChapter('u_tom', 'b_neon_c3'), false); // out 3 days
  assert.ok(Store.freeAt(Store.chapter('b_neon_c3')) > Date.now());
  Store.switchUser('u_fox');
  assert.throws(() => Store.updateBook('b_neon', { waitFree: 5 }));
  Store.updateBook('b_neon', { waitFree: 0 });
  assert.strictEqual(Store.ownsChapter('u_tom', 'b_neon_c2'), false);
});

test('lending a book once to a friend', () => {
  fresh('u_maya');
  assert.ok(Store.ownsChapter('u_maya', 'b_compass_c3')); // borrowed from Priya
  assert.strictEqual(Store.canDownload('u_maya', 'chapter', 'b_compass_c3'), false);
  assert.throws(() => Store.lendBook('b_fog', 'u_ellen')); // not a friend
  Store.lendBook('b_fog', 'u_daniel');
  assert.ok(Store.activeLoan('b_fog', 'u_daniel'));
  assert.ok(Store.ownsChapter('u_daniel', 'b_fog_c3') && !Store.canDownload('u_daniel', 'chapter', 'b_fog_c3'));
  assert.strictEqual(Store.lendTargets(Store.me(), 'b_fog').length, 0); // only once
});

test('reading together and family voices', () => {
  fresh('u_maya');
  assert.ok(Store.ownsChapter('u_maya', 'k_dragonfriend_c3')); // Leo owns it, so Maya can read along
  assert.strictEqual(Store.canDownload('u_maya', 'chapter', 'k_dragonfriend_c3'), false);
  assert.strictEqual(Store.ownsChapter('u_tom', 'k_dragonfriend_c3'), false);
  Store.readTogether('u_leo', 'k_dragonfriend_c2');
  assert.strictEqual(Store.togetherFor('u_leo', 'k_dragonfriend_c2').length, 1);
  assert.throws(() => Store.readTogether('u_zara', 'k_dragonfriend_c2')); // not her child
  assert.throws(() => Store.addVoice('u_leo', 'k_dragonfriend_c2', 'data:text/plain,hi'));
  Store.addVoice('u_leo', 'k_dragonfriend_c2', 'data:audio/webm;base64,AAAA', 3);
  assert.strictEqual(Store.voicesFor('u_leo', 'k_dragonfriend_c2').length, 1);
  assert.strictEqual(Store.notificationsFor('u_leo')[0].type, 'voice');
  Store.switchUser('u_tom');
  assert.throws(() => Store.addVoice('u_leo', 'k_dragonfriend_c2', 'data:audio/webm;base64,AAAA'));
});

test('author visits to book clubs, never to children\'s groups', () => {
  fresh('u_daniel');
  Store.setPlan('g_scifi', 'b_nebula', []);
  Store.inviteAuthor('g_scifi', new Date(Date.now() + 3 * 86400000).toISOString());
  const v = Store.group('g_scifi').visits[0];
  Store.switchUser('u_maya');
  assert.throws(() => Store.answerVisit('g_scifi', v.id, true)); // not the author
  Store.switchUser('u_vance');
  assert.throws(() => Store.postInGroup('g_scifi', 'b_nebula_c1', { text: 'hi' }));
  Store.answerVisit('g_scifi', v.id, true);
  Store.postInGroup('g_scifi', 'b_nebula_c1', { text: 'Thanks for reading!' });
  assert.ok(Store.group('g_scifi').posts.at(-1).author);
  Store.switchUser('u_leo');
  assert.throws(() => Store.inviteAuthor('g_dragons', new Date(Date.now() + 86400000).toISOString()));
});

test('classes: teachers create them, parents add their children with the code', () => {
  fresh('u_tom');
  const id = Store.createClass('Willow Class');
  const code = Store.group(id).code;
  assert.throws(() => Store.joinClass('u_leo', code)); // Tom is not Leo's parent
  Store.switchUser('u_maya');
  assert.throws(() => Store.joinClass('u_leo', 'NOPE00'));
  Store.joinClass('u_leo', code.toLowerCase());
  assert.ok(Store.group(id).members.includes('u_leo'));
  assert.strictEqual(Store.friendStatus('u_tom', 'u_leo'), 'none'); // still not friends
  assert.ok(Store.planProgress('g_oak').every((p) => p.user.id !== 'u_rivera'));
});

test('your year in chapters', () => {
  fresh();
  const y = Store.yearInReview('u_daniel');
  assert.strictEqual(y.longestStreak, 8);
  assert.strictEqual(y.topAuthor.user.id, 'u_vance');
  assert.ok(y.words > 0 && y.chapters === 24);
});

test('signing in: readers, authors and young readers', () => {
  Store.reset();
  assert.strictEqual(Store.signedIn(), false); // the demo opens signed out
  assert.throws(() => Store.signIn('maya@bookpile.demo', 'nope'));
  assert.strictEqual(Store.signIn('Maya@Bookpile.demo ', 'bookpile'), 'reader');
  assert.strictEqual(Store.mode(), 'reader');
  assert.throws(() => Store.setMode('author')); // Maya is not an author
  Store.signOut();
  assert.strictEqual(Store.signIn('lblake@bookpile.demo', 'bookpile', 'author'), 'author');
  Store.setMode('reader');
  assert.strictEqual(Store.mode(), 'reader');
  Store.signOut();
  // young readers: grown-up's email, then picture and PIN
  assert.deepStrictEqual(Store.familyFor('maya@bookpile.demo').map((k) => k.id), ['u_leo']);
  assert.deepStrictEqual(Store.familyFor('nobody@example.com'), []);
  assert.throws(() => Store.signInChild('u_leo', '0000'));
  assert.strictEqual(Store.signInChild('u_leo', '1234'), 'kid');
  assert.throws(() => Store.signIn('leo@bookpile.demo', 'bookpile')); // children have no password sign-in
  Store.signOut();
  // signing up, and a parent adding a child
  assert.throws(() => Store.signUp({ name: 'Ann', email: 'maya@bookpile.demo', password: 'longenough' }));
  assert.throws(() => Store.signUp({ name: 'Ann', email: 'ann@example.com', password: 'short' }));
  assert.strictEqual(Store.signUp({ name: 'Ann', email: 'ann@example.com', password: 'longenough', as: 'author' }), 'author');
  assert.ok(Store.me().isAuthor);
  assert.throws(() => Store.addChild({ name: 'Bo', pin: '12' }));
  const bo = Store.addChild({ name: 'Bo', pin: '4321', ageBand: 'picture' });
  Store.signOut();
  assert.strictEqual(Store.signInChild(bo, '4321'), 'kid');
  assert.strictEqual(Store.me().parentId, Store.familyFor('ann@example.com')[0].parentId);
});
