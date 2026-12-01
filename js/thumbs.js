/* Round thumbnails cut from the three sheets in img/sheets/ by
   tools/crop_thumbnails.py. Each entry is [id, label, sheet, row, column],
   and avatars also say whether they are offered to young readers. */
const Thumbs = (() => {
  // Sheets: P = portraits.webp, G = genre-icons.webp, S = photos.png
  const avatars = [
    // readers (portraits sheet, row 1)
    ['reader-glasses', 'Reader with glasses', 'P', 0, 0, false],
    ['reader-cap', 'Reader in a cap', 'P', 0, 1, false],
    ['reader-headphones', 'Reader with headphones', 'P', 0, 2, true],
    ['reader-grandma', 'Grandma reading', 'P', 0, 3, false],
    ['reader-child', 'Child reading', 'P', 0, 4, true],
    ['reader-scarf', 'Reader in a headscarf', 'P', 0, 5, false],
    ['reader-student', 'Student reading', 'P', 0, 6, false],
    ['reader-cafe', 'Reader in a cafe', 'P', 0, 7, false],
    ['reader-laughing', 'Laughing reader', 'P', 0, 8, false],
    ['reader-train', 'Reader on a train', 'P', 0, 9, false],
    // characters
    ['wizard', 'Wizard', 'P', 1, 0, true],
    ['astronaut', 'Astronaut', 'P', 1, 1, true],
    ['detective', 'Detective', 'P', 1, 2, false],
    ['regency', 'Regency heroine', 'P', 1, 3, false],
    ['adventurer', 'Adventurer', 'P', 1, 4, true],
    ['rebel', 'Rebel', 'P', 1, 5, false],
    ['dragon', 'Dragon', 'P', 1, 6, true],
    ['knight', 'Knight', 'P', 1, 7, true],
    ['cyborg', 'Cyborg', 'P', 1, 8, true],
    ['flapper', '1920s reader', 'P', 1, 9, false],
    ['mentor', 'Wise mentor', 'G', 1, 0, true],
    ['brave-adventurer', 'Brave adventurer', 'G', 1, 1, true],
    ['griffin', 'Griffin', 'G', 1, 3, true],
    ['robot-dog', 'Robot dog', 'G', 1, 4, true],
    ['explorer', 'Victorian explorer', 'G', 1, 5, false],
    ['space-pilot', 'Space pilot', 'G', 1, 6, true],
    ['jester', 'Jester', 'G', 1, 7, true],
    ['ghost', 'Friendly ghost', 'G', 1, 9, true],
    ['vampire', 'Vampire', 'G', 0, 0, false],
    ['hacker', 'Hacker', 'G', 0, 1, false],
    ['cozy-cat', 'Cat with tea', 'G', 0, 3, true],
    ['roman', 'Roman emperor', 'G', 0, 4, false],
    // symbols
    ['spaceship', 'Spaceship', 'P', 3, 1, true],
    ['gothic-castle', 'Gothic castle', 'P', 3, 0, false],
    ['rose', 'Rose', 'P', 3, 2, true],
    ['pirate-ship', 'Pirate ship', 'P', 3, 3, true],
    ['fairy-castle', 'Fairy-tale castle', 'P', 3, 4, true],
    ['manor', 'Old manor', 'P', 3, 5, false],
    ['city', 'City skyline', 'P', 3, 6, false],
    ['brain', 'Brain', 'P', 3, 7, false],
    ['chef-hat', 'Chef hat', 'P', 3, 8, true],
    ['boom', 'Comic boom', 'P', 3, 9, true],
    ['magic-book', 'Magic book', 'P', 2, 1, true],
    ['teacup', 'Tea and a book', 'P', 2, 4, false],
    ['map-magnifier', 'Map and magnifier', 'P', 2, 7, false],
    ['hard-scifi', 'Future city', 'G', 0, 2, false],
    ['viking-ship', 'Viking ship', 'G', 0, 5, true],
    ['enchanted-forest', 'Enchanted forest', 'G', 0, 6, true],
    ['pocket-watch', 'Pocket watch', 'G', 0, 8, false],
    ['treasure-map', 'Treasure map', 'G', 1, 2, true],
    ['quill', 'Quill and ink', 'G', 2, 0, false],
    ['bookshelf', 'Bookshelf', 'G', 2, 1, true],
    ['crystal-ball', 'Crystal ball', 'G', 2, 2, true],
    ['compass', 'Compass', 'G', 2, 3, true],
    ['clockwork', 'Clockwork', 'G', 2, 7, true],
    ['mini-library', 'Tiny library', 'G', 2, 8, true],
    ['palette', 'Paint palette', 'G', 3, 3, true],
    ['poetry-book', 'Poetry book', 'G', 3, 4, false],
    ['newspaper', 'Newspaper', 'G', 3, 6, false],
    ['microphone', 'Microphone', 'G', 3, 7, false],
    ['camera', 'Camera', 'G', 3, 9, false],
  ].map(([id, label, sheet, row, col, kids]) => ({ id, label, sheet, row, col, kids, src: `img/avatars/${id}.webp` }));

  // Badges earned from activity; `test` gets the person's stats from Store.
  const badges = [
    ['library-card', 'Library card', 'Owns a book', 'G', 4, 9, (x) => x.owned >= 1],
    ['lamplight', 'Lamplight', 'Reading something now', 'P', 4, 6, (x) => x.reading >= 1],
    ['bookworm', 'Bookworm', 'Finished 3 books', 'P', 4, 3, (x) => x.finished >= 3],
    ['big-pile', 'Big pile', '3 or more books in their pile', 'P', 4, 7, (x) => x.pile >= 3],
    ['reading-challenge', 'Reading challenge', 'A book on every shelf', 'G', 4, 8, (x) => x.reading && x.pile && x.finished],
    ['five-star', 'Five stars', 'Gave a 5-star rating', 'P', 4, 1, (x) => x.fives >= 1],
    ['top-reviewer', 'Top reviewer', 'Rated 5 books or chapters', 'G', 4, 2, (x) => x.ratings >= 5],
    ['recommender', 'Recommender', 'Recommended a book to a friend', 'P', 4, 0, (x) => x.recommended >= 1],
    ['friendly', 'Friendly reader', '3 or more friends', 'P', 4, 4, (x) => x.friends >= 3],
    ['book-club', 'Book club', 'In a group', 'G', 4, 0, (x) => x.groups >= 1],
    ['top-contributor', 'Published author', 'Published a book', 'P', 4, 2, (x) => x.published >= 1],
  ].map(([id, label, how, sheet, row, col, test]) => ({ id, label, how, sheet, row, col, test, src: `img/badges/${id}.webp` }));

  const groupPictures = [
    ['fireside', 'Fireside', 5, 0], ['galaxy', 'Galaxy', 7, 5], ['aurora', 'Northern lights', 6, 0],
    ['mountains', 'Mountains', 0, 0], ['coast', 'Coastal town', 0, 4], ['wave', 'Wave', 1, 2],
    ['forest-light', 'Forest light', 1, 3], ['milky-way', 'Milky Way', 2, 2], ['desert', 'Desert', 3, 0],
    ['hourglass', 'Hourglass', 4, 0], ['leaf', 'Leaf', 4, 1], ['stones', 'Balanced stones', 4, 2],
    ['beach', 'Beach', 4, 5], ['storm', 'Storm', 5, 2], ['snow-forest', 'Snowy forest', 5, 5],
    ['dome', 'Dome', 6, 2], ['pier', 'Sunset pier', 6, 3], ['world-map', 'World map', 7, 0],
    ['underwater', 'Underwater', 7, 1], ['candle', 'Candle', 7, 3], ['misty-forest', 'Misty forest', 7, 4],
  ].map(([id, label, row, col]) => ({ id, label, sheet: 'S', row, col, src: `img/groups/${id}.webp` }));

  const avatar = (id) => avatars.find((a) => a.id === id);
  const groupPicture = (id) => groupPictures.find((g) => g.id === id);
  return { avatars, badges, groupPictures, avatar, groupPicture };
})();

if (typeof module !== 'undefined') module.exports = Thumbs;
