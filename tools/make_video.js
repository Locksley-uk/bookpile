// Record a short, styled showcase video of Bookpile.
//
//   node tools/make_video.js            -> video/bookpile-showcase.mp4
//
// Playwright drives the real app through its main features while recording.
// Title cards, captions and a cursor are drawn over the page in the Lamplight
// style. The AI companion and read-aloud voice are stood in for (the video has
// no sound, and Claude is not available outside claude.ai), so their replies
// and highlights are scripted. Needs Playwright with Chromium, and ffmpeg.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const APP = 'file://' + path.join(ROOT, 'index.html');
const PHONE = 'file://' + path.join(ROOT, 'preview', 'phone.html');
const OUT_DIR = path.join(ROOT, 'video');
const W = 1280;
const H = 720;

// Stand-ins: a voice that "reads" each sentence, and a companion that replies.
const standIns = () => {
  const synth = {
    getVoices: () => [{ name: 'Narrator', lang: 'en-GB' }],
    speak(u) { this.cur = u; setTimeout(() => { if (this.cur !== u) return; u.onboundary?.({ name: 'word', charIndex: 0, charLength: 0 }); setTimeout(() => this.cur === u && (this.cur = null, u.onend?.()), 1100); }, 20); },
    cancel() { this.cur = null; }, pause() {}, resume() {}, addEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  const replies = [
    "*turns up her collar against the fog* Inspector Nell Archer. You've reached the ferry, then. Eleven boarded, ten stepped off, and a coat was left folded on a bench. What do you make of it?",
    "Trust? I trust the tide tables and very little else. The ticket clerk is honest, I think. Frightened, but honest. Read on, and you'll see why I keep watching him.",
  ];
  let n = 0;
  const sample = async (input, opts = {}) => {
    const text = replies[Math.min(n++, replies.length - 1)];
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 8; i <= text.length; i += 8) { opts.onText?.({ text: text.slice(0, i), delta: '' }); await new Promise((r) => setTimeout(r, 30)); }
    opts.onText?.({ text, delta: '' });
    return { text, truncated: false };
  };
  sample.json = async () => [{ name: 'Nell Archer', who: 'the inspector' }, { name: 'The ticket clerk', who: 'works the ferry' }];
  window.claude = { use: async (name) => (name === 'sample' ? sample : null) };
};

// The overlay: title cards, captions and a cursor, in the Lamplight style.
const overlay = () => {
  if (document.getElementById('sv')) return;
  if (!document.querySelector('link[href*="Cormorant"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,600&family=Karla:wght@400;600;700&display=swap';
    document.head.appendChild(l);
  }
  const s = document.createElement('style');
  s.textContent = `
    #sv, #sv * { box-sizing: border-box; }
    #sv { position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; font-family: Karla, system-ui, sans-serif; }
    #sv .card { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; color: #f4f0e6;
      background: radial-gradient(1200px 600px at 50% 110%, #3a4070 0%, #1d2037 55%, #14162a 100%); opacity: 0; transition: opacity .7s ease; }
    #sv .card.on { opacity: 1; }
    #sv .card .stars { position: absolute; inset: 0; background-image:
      radial-gradient(1.5px 1.5px at 12% 22%, #c6c3e2 50%, transparent 51%), radial-gradient(1px 1px at 28% 68%, #c6c3e2 50%, transparent 51%),
      radial-gradient(1.5px 1.5px at 71% 18%, #efcf86 50%, transparent 51%), radial-gradient(1px 1px at 86% 54%, #c6c3e2 50%, transparent 51%),
      radial-gradient(1px 1px at 52% 12%, #c6c3e2 50%, transparent 51%), radial-gradient(1.5px 1.5px at 40% 84%, #c6c3e2 50%, transparent 51%),
      radial-gradient(1px 1px at 92% 82%, #efcf86 50%, transparent 51%), radial-gradient(1px 1px at 6% 76%, #c6c3e2 50%, transparent 51%); opacity: .8; }
    #sv .card .inner { position: relative; transform: translateY(14px); transition: transform 1.2s ease; }
    #sv .card.on .inner { transform: none; }
    #sv .card svg { width: 120px; height: 120px; }
    #sv .card h1 { font: italic 600 92px/1 'Cormorant Garamond', Georgia, serif; margin: 10px 0 8px; letter-spacing: .5px; }
    #sv .card p { font-size: 26px; color: #c6c3e2; margin: 0; }
    #sv .card .small { font-size: 18px; margin-top: 26px; color: #efcf86; letter-spacing: .12em; text-transform: uppercase; }
    #sv .cap { position: absolute; left: 50%; bottom: 34px; transform: translate(-50%, 24px); opacity: 0; transition: opacity .5s ease, transform .5s ease;
      background: rgba(20, 22, 42, .88); color: #f4f0e6; border: 1px solid rgba(239, 207, 134, .55); border-radius: 18px; padding: 14px 26px 16px;
      box-shadow: 0 18px 50px rgba(0,0,0,.45); backdrop-filter: blur(6px); text-align: center; max-width: 900px; }
    #sv .cap.on { opacity: 1; transform: translate(-50%, 0); }
    #sv .cap .eye { font-size: 13px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: #efcf86; margin-bottom: 4px; }
    #sv .cap .t { font: italic 600 34px/1.15 'Cormorant Garamond', Georgia, serif; }
    #sv .dot { position: absolute; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: rgba(239, 207, 134, .55);
      border: 2px solid #f4f0e6; box-shadow: 0 2px 10px rgba(0,0,0,.4); transition: transform .12s ease; left: -40px; top: -40px; }
    #sv .dot.down { transform: scale(.7); background: rgba(239, 207, 134, .95); }
  `;
  document.head.appendChild(s);
  const root = document.createElement('div');
  root.id = 'sv';
  const mark = '<svg viewBox="0 0 64 64" aria-hidden="true"><mask id="svm"><rect width="64" height="64" fill="#fff"/><circle cx="38" cy="22" r="15" fill="#000"/></mask><circle cx="30" cy="27" r="19" fill="#efcf86" mask="url(#svm)"/><path d="M12 46c7-3.5 14-3.5 20 0 6-3.5 13-3.5 20 0v8c-7-3.5-14-3.5-20 0-6-3.5-13-3.5-20 0z" fill="#f4f0e6" stroke="#262a45" stroke-width="2"/><path d="M32 46v8" stroke="#262a45" stroke-width="2"/><path d="M49 10l1.6 3.6 3.6 1.6-3.6 1.6L49 20.4l-1.6-3.6-3.6-1.6 3.6-1.6z" fill="#c6c3e2"/></svg>';
  root.innerHTML = `<div class="card"><div class="stars"></div><div class="inner">${mark}<h1></h1><p></p><div class="small"></div></div></div><div class="cap"><div class="eye"></div><div class="t"></div></div><div class="dot"></div>`;
  document.body.appendChild(root);
  const dot = root.querySelector('.dot');
  document.addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
  document.addEventListener('mousedown', () => dot.classList.add('down'), true);
  document.addEventListener('mouseup', () => dot.classList.remove('down'), true);
};

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'bpv-'));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } }, reducedMotion: 'no-preference' });
  await ctx.addInitScript(standIns);
  const p = await ctx.newPage();
  const wait = (ms) => p.waitForTimeout(ms);
  const ensure = async () => { await p.evaluate(overlay); for (const f of p.frames()) if (f !== p.mainFrame()) await f.evaluate(() => {}).catch(() => {}); };
  const card = async (title, sub, small = '', ms = 3200) => {
    await ensure();
    await p.evaluate(([t, s, m]) => { const c = document.querySelector('#sv .card'); c.querySelector('h1').textContent = t; c.querySelector('p').textContent = s; c.querySelector('.small').textContent = m; c.classList.add('on'); }, [title, sub, small]);
    await wait(ms);
  };
  const uncard = async () => { await p.evaluate(() => document.querySelector('#sv .card').classList.remove('on')); await wait(700); };
  let n = 0;
  const cap = async (title) => {
    await ensure();
    n += 1;
    await p.evaluate(([t, i]) => { const c = document.querySelector('#sv .cap'); c.classList.remove('on'); setTimeout(() => { c.querySelector('.eye').textContent = String(i).padStart(2, '0'); c.querySelector('.t').textContent = t; c.classList.add('on'); }, 250); }, [title, n]);
    await wait(500);
  };
  const uncap = () => p.evaluate(() => document.querySelector('#sv .cap')?.classList.remove('on'));
  const at = async (sel, frame = p) => {
    const el = frame.locator(sel).first();
    await el.scrollIntoViewIfNeeded({ timeout: 8000 }).catch(() => {});
    await wait(200);
    const box = await el.boundingBox();
    return box ? [box.x + box.width / 2, box.y + box.height / 2] : null;
  };
  const glide = async (sel, frame) => { const pt = await at(sel, frame); if (pt) await p.mouse.move(pt[0], pt[1], { steps: 22 }); await wait(250); return pt; };
  const tap = async (sel, frame = p) => {
    const pt = await glide(sel, frame);
    if (!pt) return;
    await p.evaluate(() => document.querySelector('#sv .dot')?.classList.add('down'));
    await frame.locator(sel).first().click({ timeout: 8000 });
    await wait(110);
    await p.evaluate(() => document.querySelector('#sv .dot')?.classList.remove('down'));
    await wait(120);
  };
  const go = async (hash, settle = 600) => { await p.evaluate((h) => { location.hash = h; }, hash); await wait(settle); await ensure(); };
  const signOutTo = async (url) => { await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('bookpile.state')); s.currentUserId = null; localStorage.setItem('bookpile.state', JSON.stringify(s)); }); await p.goto(url); await wait(500); await ensure(); };

  // ---- 0. title ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 0. title");
  await p.goto(APP + '?notour'); await p.evaluate(() => { localStorage.clear(); try { localStorage.setItem('bookpile.reader', JSON.stringify({ view: 'book', size: 1, tint: 'paper' })); } catch (e) {} });
  await p.goto(APP + '?notour'); await ensure();
  await card('Bookpile', 'Buy a whole book, or just the chapter you want.', 'One more chapter?', 3600);
  await uncard();

  // ---- 1. sign in ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 1. sign in");
  await cap('Sign in as a reader, parent or carer, author or young reader');
  for (const t of ['parent', 'author', 'kid', 'reader']) { await tap(`[data-action=login-tab][data-tab=${t}]`); await wait(450); }
  await tap('[data-action=demo-login][data-email="maya@bookpile.demo"]'); await wait(900); await ensure();

  // ---- 2. discover ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 2. discover");
  await cap('Discover books, and see what friends are reading');
  await p.mouse.move(640, 420, { steps: 10 });
  for (let i = 0; i < 7; i++) { await p.mouse.wheel(0, 95); await wait(140); }
  await wait(500);
  await glide('.rail .book-card >> nth=2'); await wait(800);

  // ---- 3. buy by the chapter ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 3. buy by the chapter");
  await go('#/book/b_fog', 700);
  await cap('Buy the whole book, or one chapter at a time');
  await glide('.book-info .actions .btn >> nth=0'); await wait(900);
  await glide('.chapters li >> nth=2'); await wait(1300);

  // ---- 4. read it like a book ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 4. read it like a book");
  await go('#/read/b_fog_c1', 1400);
  await cap('Read it like a book, turning the pages');
  await p.mouse.move(900, 380, { steps: 14 });
  for (let i = 0; i < 2; i++) { await p.keyboard.press('ArrowRight'); await wait(1400); }

  // ---- 5. read aloud ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 5. read aloud");
  await cap('Read aloud, with every sentence highlighted');
  await tap('.ra-start'); await wait(4600);
  await tap('.ra-stop'); await wait(300);

  // ---- 6. reading your way ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 6. reading your way");
  await cap('Your page: bigger text, easy-read font, page colours');
  await tap('[data-action=reader][data-set=bigger]'); await wait(900);
  await glide('select[data-change=reader-tint]'); await p.selectOption('select[data-change=reader-tint]', 'cream'); await wait(1100);
  await p.selectOption('select[data-change=reader-tint]', 'blue'); await wait(1300);
  await p.selectOption('select[data-change=reader-tint]', 'paper'); await tap('[data-action=reader][data-set=smaller]'); await wait(400);

  // ---- 7. talk to a character ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 7. talk to a character");
  await go('#/book/b_fog', 700);
  await cap('Talk to a character, without spoilers');
  await tap('.cp-strip [data-action=cp-open]'); await wait(700);
  await tap('.cp-panel [data-action=cp-suggest]'); await wait(900);
  await tap('.cp-panel [data-action=cp-pick] >> nth=0'); await wait(500);
  await tap('.cp-panel form[data-form=companion] button.btn:not(.ghost)'); await wait(3800);
  await tap('.cp-prompts .chip >> nth=2'); await wait(3800);
  await tap('[data-action=cp-close]'); await wait(300);

  // ---- 8. the children's section ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 8. the children's section");
  await go('#/kids', 900);
  await cap("A separate, checked children's section");
  await p.mouse.move(640, 420, { steps: 8 });
  for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, 100); await wait(150); }
  await wait(900);

  // ---- 9. grown-ups stay in charge ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 9. grown-ups stay in charge");
  await go('#/family', 800);
  await cap('Grown-ups stay in charge: pocket money, approvals, book friends');
  await p.mouse.move(640, 420, { steps: 8 });
  for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, 110); await wait(130); }
  await glide('.family input[name=helperOn]'); await wait(1100);

  // ---- 10. young readers sign in ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 10. young readers sign in");
  await signOutTo(APP + '?notour');
  await cap('Young readers sign in with a picture and a PIN');
  await tap('[data-action=login-tab][data-tab=kid]'); await wait(500);
  await tap('[data-action=kid-family][data-email="maya@bookpile.demo"]'); await wait(600);
  await tap('[data-action=kid-pick]'); await wait(600);
  for (const k of '1234') { await tap(`.pin-pad [data-key="${k}"], [data-action=pin][data-key="${k}"]`); await wait(260); }
  await wait(1300); await ensure();
  await glide('.rail .book-card >> nth=1'); await wait(1200);

  // ---- 11. authors ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 11. authors");
  await signOutTo(APP + '?notour');
  await tap('[data-action=login-tab][data-tab=author]'); await wait(400);
  await tap('[data-action=demo-login][data-email="lblake@bookpile.demo"]'); await wait(900); await ensure();
  await cap('Authors publish chapter by chapter, and set their own prices');
  await p.mouse.move(640, 420, { steps: 8 });
  for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 110); await wait(150); }
  await wait(1100);

  // ---- 12. dusk or day ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 12. dusk or day");
  await signOutTo(APP + '?notour');
  await tap('[data-action=demo-login][data-email="maya@bookpile.demo"]'); await wait(900); await ensure();
  await cap('Dusk or Day: read the way that suits your eyes');
  await tap('.account-menu summary'); await wait(600);
  await tap('.menu-theme [data-t=day]'); await wait(1600);
  await p.keyboard.press('Escape'); await tap('.account-menu summary').catch(() => {}); await wait(300);
  await p.evaluate(() => document.querySelector('.account-menu')?.removeAttribute('open'));
  await tap('header .fb-head'); await wait(800);
  await cap('Tell us what you think, from any page');
  await tap('.fb-moods .fb-mood >> nth=4'); await wait(400);
  await p.locator('.fb-form textarea').click(); await p.keyboard.type('Love buying just one chapter to try a book!', { delay: 28 }); await wait(900);
  await p.keyboard.press('Escape'); await wait(300);
  await p.evaluate(() => { try { localStorage.setItem('bookpile.theme', 'dusk'); } catch (e) {} });

  // ---- 13. on your phone ----
  if (process.env.VIDEO_DEBUG) console.log("scene: 13. on your phone");
  await uncap();
  // the phone preview shares this browser's saved data: start it signed out
  await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('bookpile.state')); st.currentUserId = null; localStorage.setItem('bookpile.state', JSON.stringify(st)); });
  await p.goto(PHONE); await wait(1600); await ensure();
  await cap('And on your phone, too');
  const phone = p.frames().find((f) => f !== p.mainFrame());
  if (phone) {
    await tap('[data-action=demo-login][data-email="maya@bookpile.demo"]', phone); await wait(1000);
    await tap('[data-action=tour-end]', phone).catch(() => {}); await wait(600);
    await tap('body > .tabbar a[href="#/library"]', phone); await wait(1100);
    await tap('body > .tabbar a[href="#/kids"]', phone); await wait(1300);
  }

  // ---- end ----
  if (process.env.VIDEO_DEBUG) console.log("scene: end");
  await uncap();
  await card('Bookpile', 'Read it, share it, publish it.', 'locksley-uk.github.io/bookpile', 4200);

  const vid = p.video();
  await ctx.close();
  await browser.close();
  const raw = await vid.path();
  const out = path.join(OUT_DIR, 'bookpile-showcase.mp4');
  // trim the blank first moment, and make an MP4 that plays everywhere
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.6', '-i', raw, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', out]);
  // a poster frame from the title card
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '2.5', '-i', out, '-frames:v', '1', path.join(OUT_DIR, 'bookpile-showcase-poster.jpg')]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('written', out);
})();
