# Bookpile

A prototype reading platform for adults and children. Readers can buy and download whole ebooks or single chapters, rate and recommend them, and see what their friends are reading and have in their book pile. Authors can upload books and chapters and set their own prices. Children have their own separate section.

It is a static site with no build step and no dependencies: plain HTML, CSS and JavaScript.

## Brand

Bookpile uses the **Lamplight** brand: a crescent moon cradling an open book, dusk blue and honey colours, Cormorant Garamond italic for headings and Karla for text. The children's section uses Lamplight's bedtime palette of moon-haze lavender and apricot, with upright Karla headings. The whole site uses Lamplight's dusk-blue world (dusk #262A45 grounds, lamp-lit #30355A panels, honey #EFCF86 for buttons and links, pillow #F4F0E6 text), whatever the device's light or dark setting. `brand.html` shows all three brand directions that were considered.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000. The site opens on the sign-in page, with three ways in:

- **Reader**: email and password. Lands on Discover.
- **Author**: email and password. Lands on the author dashboard, with a menu for writing (Dashboard, New book, Inbox). Authors can switch between writing and reading from the menu under their picture.
- **Young reader**: their grown-up's email, then they tap their picture and enter a 4-number PIN. They only ever see the children's section.

Every demo grown-up's password is `bookpile`, and the sign-in page lists the demo accounts. Children's PINs: Leo `1234` (Maya's family), Zara `2468` (Priya's), Sam `1357` (Daniel's). Anyone can create a reader or author account; parents add young readers, with their PIN, from the **Family** page. This is a prototype, so accounts live in the browser and passwords are only scrambled, not securely stored.

| Sign in as | To see |
|---|---|
| Maya Okafor | A reader with friends, groups, a recommendation inbox and a request from her child |
| An author such as L. Blake, A. Vance or Hana Mori (under **Authors** in the switcher) | The author dashboard, with sales and books |
| Leo, Zara or Sam | A child's account, which shows only the children's section |

## Features

- **Books and chapters.** Each book has a full-book price, and each chapter has its own price. Either can be free (£0). Buying the book unlocks every chapter.
- **Downloads.** Anything you own downloads as an EPUB 3 ebook (built in the browser by `js/epub.js`) or as plain text. You can download a whole book or one chapter.
- **Reading online.** Free and owned chapters can be read on the site. Other chapters show a preview and a buy button.
- **Ratings.** Rate books and individual chapters from 1 to 5 stars. Click your rating again to remove it.
- **Recommendations.** Recommend a book or a single chapter to friends, with a note. They arrive in the recipient's inbox.
- **Profiles.** Bio, Reading now, Book pile, Finished, ratings, friends, groups, and any books the person has written.
- **Friends and groups.** Friend requests, a "What your friends are reading" view showing each friend's current books and book pile, an activity feed, and groups (for example a book club) showing every member's reading and pile, plus the books most piled in the group.
- **Author section.** Create a book, add chapters by pasting text or uploading a `.txt`, `.md` or `.html` file, or upload a whole manuscript and have it split into chapters at headings like `Chapter 1: Title` or `# Title`. Set the book price and each chapter's price, reorder chapters, choose the main or children's section, and publish or unpublish. The dashboard shows sales, revenue and ratings.

## Reading, series and book clubs

- **Continue reading.** Bookpile remembers the last chapter you opened in each book and shows a "Continue reading" row on the home page and in your library. Opening a chapter also counts towards your reading streak.
- **Reading settings.** In the reader: bigger or smaller text, wider spacing, an easy-read font (Atkinson Hyperlegible) and a night mode. They are remembered in your browser.
- **Read aloud.** "Read aloud" (for young readers, "Read to me") reads the chapter in the device's own voice, a sentence at a time, highlighting the sentence and, where the voice supports it, the word. In book view the pages turn by themselves. Choose the speed and the voice; they are remembered. Pause, or press Escape to stop. It uses the browser's built-in speech (Web Speech API), so nothing is sent anywhere, and the voices on offer depend on the device.
- **Book companions.** Talk to a character from a book: one on Bookpile, or (for grown-ups) any novel you name. Claude plays the character, through the viewer's own Claude account. The companion lives beside the pages rather than in a menu: a "Talk to a character" strip on each book page, a "Characters" button in the reader, and the moon button on other pages, all opening a side panel (a bottom sheet on phones) that starts with the book you are looking at. For Bookpile books the character is given the text only up to the furthest chapter you have read, so it cannot spoil what comes next; for other novels you say how far you are. Characters can recommend Bookpile books, which appear as links. Suggested questions under the chat get a conversation going (a gentler set for young readers). Young readers get "Book friends" only once a parent switches it on for them on the Family page; it uses children's books only, is told to be gentle and ask for no personal details, and the parent can read every chat. Chats are kept in this browser. The companion only replies when the site is opened inside Claude; a plain copy (GitHub Pages, a local file) shows a note instead.
- **The helper's tour.** Every sign-in starts a short guided tour from the Bookpile helper, with a spotlight on each part of the page and a progress bar. The stops follow what a new reader does first: find a book, buy it (whole or by the chapter), read it, find it again in the library, then talking to characters, friends, the inbox, the children's section and family, and the account menu. Authors and young readers get their own stops. Signing in on the **Parent** tab gives a tour of the family features: how children sign in, what they are reading, pocket money, book requests, friend approvals, book friends, classes, the children's section and reading together. Pause at any step (or press Escape) and carry on later from the "Resume the tour" chip or the account menu; after signing out and in again the helper offers to pick up where you stopped. Add `?notour` to the address to switch it off (used by the automated tests).
- **Feedback.** "Feedback" is in the header of every page, the sign-in page included (and in the footer and account menu). People pick how Bookpile feels (five faces), the kind of feedback and write a note; the page they are on, the kind of account and phone or desktop are attached. Young readers pick a face and a choice, with no free text. On the published Claude page each person's feedback is saved to the page's shared storage, where only the page's owner can read it all, in the **Feedback inbox** (account menu), with filters and "Mark done". Where shared storage isn't available (GitHub Pages, a local copy, or a visitor from outside the owner's organisation), feedback is kept in that browser and can be posted as a GitHub issue in one click; the Bookpile Team demo account sees what that browser holds.
- **Phone preview.** `preview/phone.html` is the whole prototype in one file, shown in a phone-sized frame (styles, scripts and pictures inlined). Rebuild it after changes with `python3 tools/build_phone_preview.py`.
- **Young reader demo.** The Young reader tab has a one-tap "Sign in as Leo" (book friends switched on), as well as the family, picture and PIN sign-in.
- **On phones** there is a tab bar at the bottom, reading fills the screen, and the site can be added to the home screen as an app.
- **Ongoing series.** Authors can mark a book as ongoing and schedule chapters for a future date. Scheduled chapters show as "coming soon" and can't be read or bought until they are out. Readers can follow a series or an author, and get a message in their inbox when a new chapter comes out.
- **Reviews.** Adults write reviews; friends' reviews are shown first. Young readers pick a reaction ("Loved it!", "So funny") instead of writing, and only see other young readers' reactions.
- **Wishlists and gifts.** Add books you'd like to your wishlist; friends can see it and give you a book from it. Adults can give a book to an adult friend, or a children's book to their own child, with a message.
- **Book club plans.** A group's owner picks a book and a date for each chapter. Members see the schedule and where everyone is. Each chapter has its own discussion, hidden until you've read that chapter so there are no spoilers. Young readers post reactions instead of text.
- **Badges** include 3-day and 7-day reading streaks and a Reviewer badge.
- **For authors:** upload a cover image, schedule chapters, create discount codes (for example `FOG20` on *Midnight Fog*), and see how many readers opened each chapter.
- **Search filters:** price (any, free, under £4, under £6) and sort (A to Z, top rated, newest, lowest price, shortest).

## What makes Bookpile different

- **Never pay twice.** Chapters you have bought count towards the full book, so "Buy the rest" only charges the difference.
- **Yours to keep.** Anything you buy downloads as an EPUB that works in any reading app.
- **Wait or pay.** Authors can let chapters of a series become free a set time after they come out (3 days to 30 days), with readers paying to read sooner. *Neon Knights* uses two weeks.
- **Lend a book once.** Lend a book you bought to a friend for 14 days. They can read it but not download it.
- **Family read-along.** Parents can read the children's books their child owns, mark a chapter as read together, and record themselves reading a chapter (or upload a recording) for their child to listen to.
- **Author visits.** A book club's owner can invite the author of the club's book to a Q&A. Once they accept, the author can post in the discussion, labelled as the author. This is for grown-ups' groups only.
- **Classes.** A teacher starts a class and gets a code (try Ms Rivera's Oak Class, code `OAK123`). Parents add their child from the Family page; teachers can't add children themselves. Pupils post reactions and the teacher can post notes.
- **Your year in chapters.** A summary of chapters, words, days, longest streak and favourite author, with a button to copy it to share.

## The children's section

The children's section has its own look and its own rules. The rules are enforced in `js/store.js`, not only hidden in the interface:

- A child's account can see only children's books.
- Children can be friends, form groups and swap recommendations only with other children.
- Adults cannot add children as friends or see their profiles. The one exception is a parent, who can see their own child's profile, recommend children's books to them and buy books for them.
- A child cannot buy anything. **Ask a grown-up** sends a request to their parent's inbox, and the parent approves or declines it.
- A child cannot publish.
- **Every children's book is checked first.** When an author publishes a children's book, or changes one, it goes to the Bookpile team (switch to the *Bookpile Team* account and open **Review**). It only appears in the children's section once approved. If the team asks for changes, the author gets their note in the inbox.
- **Pocket money.** A parent can set a monthly allowance in **Family** (from their profile). A child can buy books within it straight away; anything more goes to the parent to approve.
- **Friend approval.** When two children agree to be friends, each child's parent is asked first (this can be switched off per child).
- **Weekly summary.** The Family page shows each child's chapters read, days reading, streak and books finished over the last 7 days.
- **Age bands.** Children's books are tagged Picture books (3 to 6), Early readers (5 to 8) or Middle grade (8 to 12). A child's account opens on their own band, set by their parent.
- **No free text between children.** In reviews and book club discussions, children choose from a set of friendly reactions.

Adults can browse the children's section from the **Children's** tab.

## Showcase video

`video/bookpile-showcase.mp4` is a two-minute styled tour of the main features, with its script in `video/SCRIPT.md`. Re-record it with `node tools/make_video.js` (needs Playwright with Chromium, and ffmpeg). The companion's replies and the read-aloud voice are scripted for the recording.

## Releasing

Browsers keep files for a while (GitHub Pages says 10 minutes), so each release carries a version number on the stylesheet, the scripts and the cover pictures. When you release changes, bump it in two places, `index.html` (the `?v=` on each file) and `ASSET_V` in `js/app.js`, then rebuild the phone preview with `python3 tools/build_phone_preview.py`.

## Accessibility and inclusion

- Checked with axe-core (WCAG 2.2 AA) on 31 screens, desktop and phone, in Dusk and Day: no violations.
- Dialogs and the tour keep keyboard focus inside them and give it back where it was; dialogs have names.
- Problems appear inside the form they belong to (and mark the fields) until fixed; messages stay on screen longer and can be tapped away.
- Pages reflow at 320px and with text at 200%; tap targets are at least 24px; book-view text can be selected; the reader has a main heading; ratings are spoken as words.
- **Appearance:** Dusk (default), **Day** (a light theme) or Match device, in the account menu.
- **Page colour** in the reader: paper, cream, soft blue, soft green, soft grey or peach.
- Read-aloud highlights are underlined as well as coloured; the tour's spotlight shows in Windows high-contrast mode.
- **What to call you:** an optional field at sign-up and in your profile. Without it Bookpile uses the first name, but keeps the whole name when it starts with a title or an initial ("Ms Rivera", "L. Blake").
- **More than one grown-up per child:** on the Family page any of a child's grown-ups can add another (a second parent, a grandparent, a carer) by their Bookpile email. All of them can approve, change settings and read together, and the child can sign in from any of their emails. The sign-in tab is "Parent or carer".
- Adult covers are cut without the genre band printed on the artwork, at 3:4.

## Code

| File | What it does |
|---|---|
| `index.html` | Page shell |
| `css/styles.css` | Styles: the Lamplight palette and the children's bedtime palette |
| `js/seed.js` | Demo people, books and activity |
| `js/thumbs.js` | Catalogue of profile pictures, badges and group pictures |
| `js/kids-books.js` | The children's books |
| `js/store.js` | State, saving to `localStorage`, rules and actions |
| `js/epub.js` | EPUB and plain-text file builder, with a small zip writer |
| `js/app.js` | Routing, pages, modals and event handling |
| `tests/store.test.js` | Tests for the rules and the EPUB output |
| `tools/crop_covers.py` | Cuts the book covers out of the cover sheet into `img/covers/` |
| `img/covers/` | One cover image per adult book, named after the book's ID |

## Book covers

Each adult book shows the cover image at `img/covers/<book id>.jpg`, for example `img/covers/b_fog.jpg`. Until that file exists, the site draws a plain coloured cover with the title instead. The covers come from one sheet of 65 covers, `img/sheets/covers.webp` (5 rows by 13 columns). Each book's position on the sheet is its `grid` value in `js/seed.js`. To cut them out (needs Python with Pillow):

```bash
python3 tools/crop_covers.py
```

The four children's books keep their drawn covers.

## Profile pictures, badges and group pictures

The round thumbnails come from three sheets in `img/sheets/`: `portraits.webp` (readers, characters and badges), `genre-icons.webp` (genre symbols and badges) and `photos.png` (scenic photos). `js/thumbs.js` lists every thumbnail and where it sits on its sheet. To cut them out (needs Python with Pillow):

```bash
python3 tools/crop_thumbnails.py
```

- **Profile pictures** (`img/avatars/`): 61 to choose from in **Edit profile**. Young readers are offered only the 32 marked as child-friendly, and the store refuses any other.
- **Badges** (`img/badges/`): 11 badges earned from activity, such as Bookworm (finished 3 books), Top reviewer (rated 5 books or chapters) and Reading challenge (a book on every shelf). They show on each profile.
- **Group pictures** (`img/groups/`): 21 photos that a group's owner can choose when creating the group or later.

Run the tests with Node 18 or later:

```bash
node --test tests/*.test.js
```

## Limitations

This is a prototype. Everything is saved in the browser's `localStorage`, so data is per browser and there is no real sign-in. Checkout is simulated and takes no payment. All people, books and text are fictional demo data, except the biography *FDR's Shadow*, which describes real events in Franklin D. Roosevelt's life. A real launch would need a backend with accounts, payments, file storage, parental consent and moderation.
