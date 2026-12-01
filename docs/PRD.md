# Bookpile: Product Requirements Document

| | |
|---|---|
| **Product** | Bookpile, a reading platform for adults and children |
| **Status** | Working prototype (all data kept in the browser; no real payments) |
| **Version** | 1.0, 1 December 2026 |
| **Repository** | https://github.com/Locksley-uk/bookpile |
| **Prototype** | https://claude.ai/artifact/6geNPWmrFD51WPBqdm6oQH |

---

## 1. Summary

Bookpile lets people buy and read ebooks **a whole book or one chapter at a time**, read them in a book you can turn the pages of (or download them to any app), and share reading with friends and family. It has a **separate, checked children's section** that young readers use with their own picture-and-PIN accounts under the control of their grown-ups, and an **author section** where writers publish books chapter by chapter and set their own prices.

Around reading, Bookpile adds social features (friends, book piles, book clubs, recommendations), accessibility features (read aloud, reading settings, page colours, a light and dark theme), and an AI **book companion** that lets a reader talk to a character from the book they're reading, without spoilers.

## 2. Problem

- **Buying is all or nothing.** Ebook stores sell whole books. Readers who want to try a book, follow a serial, or can only afford a little at a time have no middle ground, and buying chapters later usually means paying twice.
- **Reading is solitary.** Stores show what strangers think, not what your friends are reading or have piled up next.
- **Children's reading needs grown-ups in the loop.** General stores either lock children out or give them the adult catalogue. Families need a separate space, pocket money, approvals and a way to read together.
- **Independent authors lack simple tools** to publish chapter by chapter, price per chapter, schedule releases and meet their readers.
- **Reading isn't equally easy for everyone.** People with dyslexia, low vision or motor difficulties, people who prefer to listen, and people who read better on a light (or a dark) page are poorly served.

## 3. Goals and non-goals

### Goals
1. Let readers buy exactly what they want to read (a chapter or the book) and never pay twice for the same chapter.
2. Make reading feel like reading a book, on phone and desktop, with the choice to download.
3. Make reading social: friends, book piles, clubs and recommendations.
4. Give children a safe, separate section that their grown-ups manage.
5. Give authors simple publishing, pricing and reader insight.
6. Meet WCAG 2.2 AA and design for inclusion from the start.
7. Use AI to deepen reading (talking to characters), never to spoil it or to replace the book.

### Non-goals (for this release)
- Real payments, real accounts or a server. The prototype stores everything in the browser.
- DRM. Purchases download as open EPUB or text.
- A print shop, audiobook narration by people, or translation.
- Open sign-up for children. Children's accounts are created by a grown-up.

## 4. Users

| Persona | Who | Needs |
|---|---|---|
| **Reader** (Maya, Daniel) | An adult who reads on a phone and a laptop | Find books, try a chapter before buying, read comfortably, see what friends read, join a club |
| **Parent or carer** (Maya, Priya, Daniel) | A grown-up with one or more children | Set up children's accounts, set pocket money, approve books and friends, read together, decide about AI features |
| **Young reader** (Leo, Zara, Sam; ages 3 to 12) | A child using their own account | Easy sign-in, books for their age, reading aloud, simple reactions, friends their grown-up approves |
| **Author** (L. Blake, A. Vance, Hana Mori) | An independent writer | Publish chapter by chapter, set prices, schedule chapters, see readers, meet book clubs |
| **Teacher** (Ms Rivera) | Runs a school class | A class reading group that parents join by code |
| **Bookpile team** (admin) | Runs the platform | Check children's books before they appear, read feedback |

Every persona above exists as a demo account in the prototype.

## 5. Design principles

1. **Never pay twice.** Chapters already bought count towards the full book.
2. **Grown-ups decide for children.** Anything social, paid or AI-driven in the children's section is off or approved by a grown-up first.
3. **Spoiler-free by design.** Nothing (friends' discussion, the AI companion) shows readers what comes after where they are.
4. **Accessible by default.** WCAG 2.2 AA, keyboard and screen-reader support, reduced motion, inclusive language.
5. **One gentle visual world.** The Lamplight brand: dusk blue, honey and pillow white, with a bedtime palette for children and a Day theme for those who read better on light pages.

## 6. Requirements

Priority: **P0** must have, **P1** should have, **P2** nice to have. Status: **Built** (in the prototype) or **Planned**.

### 6.1 Discovery and buying

| ID | Requirement | Priority | Status |
|---|---|---|---|
| B-1 | Browse and search the catalogue by title and author; filter by genre and price; sort by title, rating, newest, price, length | P0 | Built |
| B-2 | Each book page shows cover, blurb, chapters, rating, reviews and what friends are doing with it | P0 | Built |
| B-3 | Buy a whole book, or any single chapter; the first paragraph of every chapter is a free preview | P0 | Built |
| B-4 | Chapters already bought are credited against the full-book price | P0 | Built |
| B-5 | Authors can make chapters free after a waiting period ("wait for free") | P1 | Built |
| B-6 | Discount codes set by authors | P1 | Built |
| B-7 | Wishlists; buy a book as a gift with a message (adults to adults; adults to their own children) | P1 | Built |
| B-8 | Lend a bought book once to a friend for 14 days | P2 | Built |
| B-9 | Real payments, refunds and receipts | P0 for launch | Planned |

### 6.2 Reading

| ID | Requirement | Priority | Status |
|---|---|---|---|
| R-1 | Book view: pages laid out to fit the screen, turned by swipe, tap, click or arrow keys, with a page-turn animation that respects reduced motion | P0 | Built |
| R-2 | Scroll view as an alternative to page turning | P0 | Built |
| R-3 | Reading settings: text size, wider spacing, easy-read font (Atkinson Hyperlegible), night mode, page colour (paper, cream, soft blue, soft green, soft grey, peach) | P0 | Built |
| R-4 | Read aloud with the device's voices: sentence and word highlighting, choice of voice and speed, pages turn by themselves; "Read to me" for children | P1 | Built |
| R-5 | Continue reading from where you left off; reading streaks and a weekly summary | P1 | Built |
| R-6 | Download a whole book or a single chapter as EPUB or text | P0 | Built |
| R-7 | Text in book view can be selected (copy, look up, translate) | P1 | Built |

### 6.3 Social

| ID | Requirement | Priority | Status |
|---|---|---|---|
| S-1 | Profiles with a picture, bio and badges; shelves for reading, book pile and finished | P0 | Built |
| S-2 | Friends; see friends' current reading and book piles | P0 | Built |
| S-3 | Rate and review books and chapters; recommend a book or chapter to a friend | P0 | Built |
| S-4 | Groups and book clubs, with a chapter-by-chapter reading plan and spoiler-locked discussion per chapter | P1 | Built |
| S-5 | Inbox for gifts, recommendations, new chapters, approvals and messages | P0 | Built |
| S-6 | Author visits: a club owner invites the planned book's author to a Q&A; the author accepts or declines | P1 | Built |
| S-7 | Adults request an author visit from a book or author page; authors get a Visits page to accept, decline, propose another date and see upcoming visits | P1 | **Planned** (next) |

### 6.4 Children's section and families

| ID | Requirement | Priority | Status |
|---|---|---|---|
| K-1 | A separate children's section; children's books are checked by the Bookpile team before they appear | P0 | Built |
| K-2 | Young readers sign in with their grown-up's email, their picture and a 4-digit PIN | P0 | Built |
| K-3 | Age bands (picture books 3–6, early readers 5–8, middle grade 8–12) shape what children see first | P1 | Built |
| K-4 | Pocket money: books within it are bought straight away; anything more goes to a grown-up to approve | P0 | Built |
| K-5 | New friends for a child are approved by a grown-up first (on by default) | P0 | Built |
| K-6 | Children react with set phrases ("Loved it!") instead of writing reviews, and only see other children's reactions | P0 | Built |
| K-7 | Read together: grown-ups mark chapters read together and record themselves reading for the child | P1 | Built |
| K-8 | A child can have up to 4 grown-ups (parents, grandparents, carers); any of them can manage the account, and the child can sign in from any of their emails | P0 | Built |
| K-9 | School classes that a grown-up joins with a teacher's code; children can't join on their own | P2 | Built |
| K-10 | Family page with a weekly reading summary and all settings per child | P0 | Built |

### 6.5 Authors

| ID | Requirement | Priority | Status |
|---|---|---|---|
| A-1 | Create a book with title, cover image, blurb, genre, section and age band; add chapters | P0 | Built |
| A-2 | Set a price for the book and for each chapter | P0 | Built |
| A-3 | Schedule chapters for later release; mark a book as ongoing; readers can follow and are told of new chapters | P1 | Built |
| A-4 | Dashboard with sales and how many readers opened each chapter | P1 | Built |
| A-5 | Children's books go to the Bookpile team for review before publishing, and again after real content changes | P0 | Built |
| A-6 | Visits page to manage author visit requests and invitations (see S-7) | P1 | **Planned** |

### 6.6 AI book companion

| ID | Requirement | Priority | Status |
|---|---|---|---|
| C-1 | A reader picks a character from a Bookpile book (or, for adults, any novel) and chats with them; Claude plays the character | P1 | Built |
| C-2 | For Bookpile books the character is given the text only up to the furthest chapter the reader has opened, and is told never to reveal later events; for other novels the reader says how far they are | P0 | Built |
| C-3 | The companion lives beside the pages: a strip on book pages, a button in the reader, and a floating button, opening a side panel (a bottom sheet on phones) | P1 | Built |
| C-4 | Suggested questions to start the conversation (a gentler set for children) | P2 | Built |
| C-5 | Characters may recommend Bookpile books, shown as links | P2 | Built |
| C-6 | Children: off until a grown-up switches it on; children's books only; told to be gentle, ask for no personal details, never suggest meeting or secrets, and to tell the child to speak to a trusted grown-up if they seem hurt or scared; grown-ups can read every chat | P0 | Built |
| C-7 | The companion always says it is an AI if asked | P0 | Built |
| C-8 | Uses the viewer's own Claude account; works only when Bookpile is opened inside Claude, and explains this elsewhere | P0 | Built |

### 6.7 Onboarding, help and feedback

| ID | Requirement | Priority | Status |
|---|---|---|---|
| O-1 | Sign-in tabs for Reader, Parent or carer, Author and Young reader, each landing on the right pages | P0 | Built |
| O-2 | A guided tour at every sign-in, with a spotlight on each stop, in the order a new person needs it (find, buy, read, keep, then extras); separate tours for authors, young readers and parents or carers | P1 | Built |
| O-3 | The tour can be paused at any step and resumed later, including after signing in again | P1 | Built |
| O-4 | Feedback from every page (header button): a mood, a kind and a note, with the page, account kind and device attached; children choose faces and options with no free text | P1 | Built |
| O-5 | Feedback is stored where only the owner can read it, in a Feedback inbox with filters and "Mark done"; where that isn't possible it's kept in the browser and can be posted as a GitHub issue | P1 | Built |

### 6.8 Platform

| ID | Requirement | Priority | Status |
|---|---|---|---|
| P-1 | Works on phones: bottom tab bar, full-screen reading, bottom-sheet dialogs, 16px form fields | P0 | Built |
| P-2 | Installable as a home-screen app (manifest and icons) | P2 | Built |
| P-3 | Dusk (default), Day (light) and Match-device themes | P1 | Built |
| P-4 | Real accounts, secure passwords and server storage | P0 for launch | Planned |

## 7. Accessibility and inclusion requirements

- **Standard:** WCAG 2.2 AA. Current result: no axe-core violations on 31 screens, desktop and phone, in Dusk and Day.
- **Keyboard:** every action works by keyboard; dialogs and the tour keep focus inside and return it to where it was; visible 3px focus outline; skip link.
- **Screen readers:** named dialogs; a main heading on every page; ratings spoken as words; live announcements for page counts and status messages.
- **Errors:** shown inside the form they belong to, with fields marked, until fixed. Messages stay long enough to read and can be dismissed.
- **Layout:** reflows at 320px and with text at 200%; tap targets at least 24px; reduced motion respected.
- **Colour:** text contrast at least 4.5:1; information never shown by colour alone (read-aloud highlights are also underlined); visible in Windows high-contrast mode.
- **Reading support:** easy-read font, spacing, text size, page colours, read aloud, scroll view.
- **Names:** an optional "What should we call you?"; otherwise the first name, except when a name starts with a title or an initial.
- **Families:** any family shape: up to 4 grown-ups per child; "Parent or carer" rather than "Parent".
- **Language:** gender-neutral interface copy; diverse demo names and pictures.
- **Known limits:** UK pounds, British dates and English voices only (see §11).

## 8. Safety, privacy and trust

- Children only see the children's section; every children's book is reviewed by the Bookpile team.
- Children can't write free text to anyone outside reactions; friends are grown-up approved; author visits are for adult groups only; classes are joined by a grown-up.
- The AI companion for children is opt-in per child, uses child-safe instructions, never asks for personal details, and every chat is visible to the child's grown-ups.
- Feedback is readable only by the page owner; each person's feedback is kept separate.
- The prototype keeps accounts in the browser and only scrambles passwords. A launch needs a server with secure password hashing, real consent records and a privacy review (including children's data rules such as the UK Age Appropriate Design Code).

## 9. Success metrics

| Area | Metric | Proposed target (first 6 months after launch) |
|---|---|---|
| Buying | Readers who buy a single chapter and later buy the book | 25% |
| Buying | Chapters bought per paying reader per month | 6 |
| Reading | Weekly active readers who read on 3+ days | 40% |
| Social | Readers with at least one friend | 50% |
| Families | Families with 2+ grown-ups linked to a child | 20% of families |
| Children | Grown-up approvals answered within 24 hours | 80% |
| Authors | Authors who publish a second chapter within 2 weeks | 60% |
| Companion | Readers who return to a companion chat | 30% of those who start one |
| Tour | Tours finished (including after a pause) | 50% |
| Quality | Accessibility violations in automated checks | 0 |
| Feedback | Feedback items marked done within 2 weeks | 70% |

## 10. Prototype architecture

- Static HTML, CSS and vanilla JavaScript with no build step: `index.html`, `css/styles.css`, `js/store.js` (rules and state), `js/app.js` (views and actions), `js/seed.js` (demo data), `js/epub.js` (EPUB writer).
- State in `localStorage`; demo data is reset when the seed version changes.
- Hosted as a Claude artifact (with `sample` for the companion, `db` and `user` for feedback) and optionally on GitHub Pages.
- `preview/phone.html` is a single-file, phone-sized build (`tools/build_phone_preview.py`).
- Covers and pictures are cut from sheets by `tools/crop_covers.py` and `tools/crop_thumbnails.py`.
- Tests: unit tests (`node --test tests/*.test.js`) and browser walkthroughs with Playwright; `?notour` switches the tour off for automated tests.

## 11. Risks and open questions

| Risk or question | Notes |
|---|---|
| Spoilers from the AI companion for novels outside Bookpile | Relies on the reader saying how far they are and on the model's knowledge; consider limiting to Bookpile books |
| Children and AI | Opt-in and visible to grown-ups, but needs a formal safety review and logging before launch |
| Per-chapter pricing could feel nickel-and-dime | Credit towards the full book and "wait for free" soften it; test with readers |
| Payments and authors' payouts | Not designed yet |
| Localisation | Pounds, British dates and English voices only; currency, language and right-to-left support needed for other markets |
| Account model | Up to 4 grown-ups per child: how disagreements between grown-ups are handled is not defined |
| Author visit requests (planned) | Should requests come only from group owners, or from any adult? Should authors set availability windows? |

## 12. Roadmap

1. **Next:** author visit requests from adults, and a Visits page for authors (S-7, A-6).
2. Real accounts, server storage and secure sign-in (P-4).
3. Payments, receipts and author payouts (B-9).
4. Safety review of the children's companion; privacy and consent records.
5. Localisation: currencies, languages, voices.

## Appendix: demo accounts

| Account | Sign in |
|---|---|
| Readers | Maya Okafor `maya@bookpile.demo`, Daniel Reyes `dreyes@bookpile.demo`, Ms Rivera `msrivera@bookpile.demo` (teacher), Bookpile Team `bookpileteam@bookpile.demo` (admin) |
| Parents or carers | Maya (Leo), Priya Shah `priya@bookpile.demo` (Zara), Daniel (Sam) |
| Authors | L. Blake `lblake@bookpile.demo`, A. Vance `avance@bookpile.demo`, Hana Mori `hanamori@bookpile.demo`, A.J. Carson `ajcarson@bookpile.demo` |
| Young readers | Leo (PIN 1234; book friends on), Zara (2468), Sam (1357), or "Sign in as Leo" |

All grown-up passwords are `bookpile`.
