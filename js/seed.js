/* Demo data. Every person, book and line of text here is fictional and
   written for this prototype, except the biography "FDR's Shadow", whose
   chapters describe well-documented events in Franklin D. Roosevelt's life.

   Every book has cover artwork in img/covers/<book id>.jpg. Each book's
   `grid` is [sheet, row, column]: sheet 'A' is img/sheets/covers.webp
   (adult books) and 'K' is img/sheets/kids-covers.webp (children's books).
   tools/crop_covers.py uses it to cut the covers out. */
const Seed = (() => {
  const VERSION = 10;
  const DAY = 86400000;

  const readers = [
    { id: 'u_maya', name: 'Maya Okafor', handle: 'maya', type: 'adult', color: '#2f5d50', bio: 'Commuter reader. Mysteries on the train, poetry before bed.' },
    { id: 'u_daniel', name: 'Daniel Reyes', handle: 'dreyes', type: 'adult', color: '#8a4b2a', bio: 'Science fiction, mostly. Will argue about endings.' },
    { id: 'u_priya', name: 'Priya Shah', handle: 'priya', type: 'adult', color: '#6b3fa0', bio: 'Memoirs, nature writing and anything with a forest in it.' },
    { id: 'u_tom', name: 'Tom Whitfield', handle: 'tomw', type: 'adult', color: '#1f5f8b', bio: 'Horror and poetry on night shifts.' },
    { id: 'u_ellen', name: 'Ellen Marsh', handle: 'ellenmarsh', type: 'adult', color: '#a0392f', bio: 'Book club organiser. I read a bit of everything.' },
    { id: 'u_rui', name: 'Rui Costa', handle: 'ruicosta', type: 'adult', color: '#3c6e2f', isAuthor: true, bio: "I write funny children's books about machines and families." },
    { id: 'u_hana', name: 'Hana Mori', handle: 'hanamori', type: 'adult', color: '#c0702a', isAuthor: true, bio: 'Picture books and early readers. Former primary school teacher.' },
    { id: 'u_rivera', name: 'Ms Rivera', handle: 'msrivera', type: 'adult', teacher: true, color: '#3f7f6a', bio: 'Year 2 teacher at Oakfield Primary. Our class reads together every week.' },
    { id: 'u_team', name: 'Bookpile Team', handle: 'bookpileteam', type: 'adult', role: 'admin', color: '#262a45', bio: "We check every children's book before it goes live." },
    { id: 'u_leo', name: 'Leo', handle: 'leo', type: 'child', parentId: 'u_maya', color: '#e4572e', bio: 'I like dragons and books with jokes.' },
    { id: 'u_zara', name: 'Zara', handle: 'zara', type: 'child', parentId: 'u_priya', color: '#2e86ab', bio: 'Owls are my favourite.' },
    { id: 'u_sam', name: 'Sam', handle: 'sam', type: 'child', parentId: 'u_daniel', color: '#7a9e1f', bio: 'Learning to read big books!' },
  ];

  // Authors named as they appear on the covers: [id, name, colour, bio]
  const authors = [
    ['u_vance', 'A. Vance', '#3b4a8c', 'Science fiction about the quiet edges of space.'],
    ['u_reed', 'E. Reed', '#8c5a2b', 'Fantasy with dragons who keep their promises.'],
    ['u_cole', 'J. Cole', '#2f4858', 'Thrillers set in the hours when the city sleeps.'],
    ['u_lee', 'M. Lee', '#a0522d', 'Summer stories with a dark undertow.'],
    ['u_price', 'R. Price', '#7a2e2e', 'Horror. Mostly about objects you should not have bought.'],
    ['u_blake', 'L. Blake', '#41546b', 'Mysteries on islands, ferries and foggy coasts.'],
    ['u_patel', 'Dr. S. Patel', '#5f8f7a', 'GP and mindfulness teacher. Small habits, often.'],
    ['u_ramos', 'C. Ramos', '#c4572b', 'Home cook. Big flavours, short shopping lists.'],
    ['u_stone', 'K. Stone', '#6b5b3e', 'Historical fiction about the people left at home.'],
    ['u_chen', 'A. Chen', '#9a6b3f', 'Memoir and family history.'],
    ['u_west', 'S. West', '#55606b', 'Hopeful dystopias. Libraries usually survive.'],
    ['u_cruz', 'D. Cruz', '#5a7fa8', 'Poems about weather, washing lines and the sea.'],
    ['u_khan', 'N. Khan', '#2f6f6a', 'Young adult adventures in very ordinary places.'],
    ['u_wilson', 'G. Wilson', '#5c5c5c', 'Biographer of twentieth-century leaders.'],
    ['u_ho', 'T. Ho', '#8a6a3a', 'Philosophy for people who did not study philosophy.'],
    ['u_gallo', 'P. Gallo', '#2e5e4e', 'Crime fiction from the Louisiana bayou.'],
    ['u_hart', 'K. Hart', '#4a4a6a', 'Crime writer and former court reporter.'],
    ['u_fox', 'B. Fox', '#8a3fa0', 'Graphic novels. Robots, rain, neon.'],
    ['u_wong', 'E. Wong', '#c98a1f', 'Founder of two small companies, one still going.'],
    ['u_bell', 'A. Bell', '#4f7a3a', 'Nature writer. Usually somewhere muddy.'],
    ['u_jones', 'B. Jones', '#d4a017', 'Comedian. Professional overthinker.'],
    ['u_gupta', 'Dr. R. Gupta', '#2b5fa0', 'Physicist and science writer.'],
    ['u_carson', 'A.J. Carson', '#4a6b8c', 'Mysteries and adventures for young readers.'],
    ['u_tanara', 'K. Tanara', '#7a3a5a', 'Fantasy for young readers: giants, gemstones and very tall towers.'],
  ];

  // Default profile pictures (see js/thumbs.js). Authors get one that suits their genre.
  const AVATARS = {
    u_maya: 'reader-glasses', u_daniel: 'reader-train', u_priya: 'reader-laughing', u_tom: 'reader-student', u_ellen: 'reader-grandma',
    u_rui: 'clockwork', u_hana: 'palette', u_leo: 'kid-map', u_zara: 'kid-astronaut', u_sam: 'kid-skateboard',
    u_carson: 'treasure-map', u_tanara: 'fairy-castle', u_team: 'mini-library', u_rivera: 'mentor',
    u_vance: 'spaceship', u_reed: 'griffin', u_cole: 'city', u_lee: 'rose', u_price: 'gothic-castle', u_blake: 'detective',
    u_patel: 'brain', u_ramos: 'chef-hat', u_stone: 'manor', u_chen: 'pocket-watch', u_west: 'rebel', u_cruz: 'poetry-book',
    u_khan: 'brave-adventurer', u_wilson: 'newspaper', u_ho: 'mentor', u_gallo: 'microphone', u_hart: 'map-magnifier',
    u_fox: 'boom', u_wong: 'compass', u_bell: 'enchanted-forest', u_jones: 'jester', u_gupta: 'hard-scifi',
  };

  const friendships = [
    ['u_maya', 'u_daniel'], ['u_maya', 'u_priya'], ['u_maya', 'u_tom'], ['u_daniel', 'u_priya'], ['u_priya', 'u_ellen'],
    ['u_leo', 'u_zara'], ['u_leo', 'u_sam'],
  ];

  // [id, authorId, section, genre, title, blurb, price, colour, grid, chapters: [title, price, text]]
  const books = [
    ['b_nebula', 'u_vance', 'adults', 'Science fiction', "Nebula's Edge", 'A survey ship at the edge of a nebula answers a beacon that has been calling for centuries.', 6.99, '#2a2f6b', ['A', 0, 0], [
      ['The Last Beacon', 0, `The survey ship Aster had been drifting at the edge of the Carina nebula for nine years when the beacon finally answered.

Commander Ilse Varga read the signal twice. It was not a distress call. It was an invitation, repeated in every language the ship's archive knew, and one it did not.

"Someone has been waiting for us," said the pilot.

"Or for anyone," said Ilse, and turned the ship toward the light.`],
      ['Dust Gardens', 1.79, `Inside the nebula the dust grew thick and warm, and the sensors filled with shapes: long ribbons of gas folded into rooms, corridors, a whole drifting city.

Nothing lived there now. But the walls glowed when the crew touched them, and every glow played a few notes of music.

By the third day the botanist had learned to make the walls bloom. By the fourth, the walls were blooming back.`],
      ['The Edge', 1.79, `At the city's heart they found the source of the beacon: a single seat, facing outward, toward the dark beyond the nebula.

Ilse sat in it. The walls showed her what the builders had seen from here: a galaxy full of lights, each one a ship or a world, and most of them alone.

She switched the beacon to repeat their own call sign. Then she sat back and waited for whoever came next.`],
    ]],
    ['b_dragon', 'u_reed', 'adults', 'Fantasy', "Dragon's Oath", 'A girl answers a dragon by name and is bound to help him repay a debt three centuries old.', 7.49, '#5a3b1f', ['A', 0, 1], [
      ['The Ashen Hills', 0, `In the ashen hills above Corrow, every child learned the same rule: never answer a dragon by name.

Wren broke it on her twelfth birthday. The old red dragon who slept under the ridge said "Wren" in a voice like a landslide, and she said "Yes?" before she could stop herself.

"Good," said the dragon. "Then you are bound, as I am. Fetch your coat. We have a promise to keep."`],
      ['Fire and Ledger', 1.49, `The promise was three hundred years old and written in a ledger the dragon kept under one claw. It listed every village his kind had burned, and beside each one, a debt.

"We swore to repay them," he said. "Then we forgot. Dragons are good at forgetting."

Wren read the list by firelight. It was very long. At the bottom, in fresh ink, was her own village's name.`],
      ['The Oath Kept', 1.49, `They spent the winter rebuilding: walls lifted into place on a dragon's back, wells dug by a dragon's claws, fields warmed by a careful breath on frozen ground.

The villagers were frightened at first, then curious, then grateful. By spring the children were climbing his tail.

On the last page of the ledger, Wren wrote: Paid. The dragon read it twice, and for the first time in three centuries, he slept without dreaming of smoke.`],
    ]],
    ['b_silent', 'u_cole', 'adults', 'Thriller', 'The Silent Hour', "Every night the city's phone network goes dead for an hour, and people keep disappearing inside it.", 5.99, '#1e2b38', ['A', 0, 3], [
      ['3:00 a.m.', 0, `Every night at three, the city's phone network went dead for exactly one hour. The engineers called it maintenance. Detective Mara Holt called it a pattern.

In six weeks, four people had vanished during the silent hour. No calls, no cameras, no witnesses.

Tonight Mara sat in her car outside the exchange building with a thermos and a paper map, because paper was the only thing that still worked at three.`],
      ['The Exchange', 1.29, `At 3:04 a side door opened and a man in a technician's jacket stepped out, carrying nothing.

Mara followed him on foot through streets lit only by the moon. He walked fast and never looked back, as though he knew he had fifty-six minutes and not one more.

He stopped at a phone box, lifted the dead receiver, and began to speak.`],
      ['Dial Tone', 1.29, `"They're not missing," he told Mara when she stepped out of the shadows. "They're hiding. The silent hour is the only time nobody can listen."

He had built it himself: a gap in the network for people who needed to disappear. Witnesses, runaways, a woman leaving a dangerous man.

At four the dial tone returned. Mara tore up her notes. Some cases, she decided, were better left unsolved.`],
    ]],
    ['b_serenade', 'u_lee', 'adults', 'Thriller', 'The Summer Serenade', 'A violin plays at midnight for seven nights. On the eighth it stops, and a house stands empty.', 5.49, '#6b3a2a', ['A', 0, 4], [
      ['Open Windows', 0, `In the heat of August, the whole street slept with its windows open, which is why everyone heard the violin.

It played the same slow tune at midnight for seven nights. Nobody could tell which house it came from.

On the eighth night it stopped halfway through a bar, and the next morning the house at number nineteen stood empty, its door unlocked and its piano lid closed.`],
      ['Number Nineteen', 1.29, `Theo, who lived across the road and had never spoken to his neighbours, found the sheet music on the piano. The tune had been written out by hand, with a message hidden in the notes.

Each note stood for a letter. It took him until dawn to decode it.

"If the music stops, find me at the bandstand. Bring the last bar."`],
      ['The Last Bar', 1.29, `The bandstand in the park was locked and silent. Theo stood on its steps at midnight and played the final bar on an old recorder from his childhood.

A woman stepped out from the trees with a violin case. She had been hiding from the man who owned number nineteen, and the tune was how she had asked for help without being heard.

"You came," she said. "Nobody ever answers music."`],
    ]],
    ['b_skull', 'u_price', 'adults', 'Horror', 'The Grinning Skull', 'Ivy buys a smiling skull at auction for four pounds. Every morning it is a little closer to her bed.', 4.99, '#3a1f1f', ['A', 0, 6], [
      ['The Auction', 0, `The skull came in a lot with two candlesticks and a box of buttons, and Ivy bought it for four pounds because it seemed to be smiling at her.

She put it on the shelf above her desk. That night she woke to a soft clicking, like teeth tapping together in time with a song.

In the morning the skull had turned, very slightly, to face her bed.`],
      ['Clicking', 1.19, `Ivy tried moving the skull to the kitchen, then the garden shed, then the boot of her car. Every morning it was back on the shelf, smiling a little wider.

The auction house had no record of who had sold it. The only clue was a label inside the jaw, in faded ink: Return to Saltmarsh Church.

She had never heard of Saltmarsh. Her satnav had, and it was three hours away.`],
      ['Saltmarsh', 1.19, `The church was half sunk in the marsh, its graveyard full of stones without names. In the crypt Ivy found a row of skulls on a shelf, every one of them grinning, and one gap.

She set hers in its place. The clicking stopped.

On the drive home she felt light and very tired. It was only when she checked the mirror that she noticed she was smiling, and could not stop.`],
    ]],
    ['b_fog', 'u_blake', 'adults', 'Mystery', 'Midnight Fog', 'Eleven passengers board the midnight ferry. Ten step off. The missing man left his coat behind.', 6.49, '#2b3a4a', ['A', 1, 2], [
      ['The Ferry', 0, `The last ferry from Harrow Point left at midnight, and on the night of the fog it arrived at the mainland with one passenger fewer than it set out with.

The ticket clerk was certain: eleven had boarded, ten stepped off. The missing man's coat was still folded on a bench.

Inspector Nell Archer took the next crossing herself, sitting where he had sat, watching the fog press against the windows.`],
      ['Bench Nine', 1.49, `Under bench nine, wedged into a gap in the boards, Nell found a key on a red ribbon and a ferry timetable from 1987.

One crossing had been circled in pencil: the midnight ferry on the night of the great fog, when the old boat had run aground and been replaced.

The missing man's name was on the list of passengers from that night too. He would have been nine years old.`],
      ['Harrow Point', 1.49, `The key opened a locker in the old ferry office, closed for thirty years. Inside was a child's satchel and a letter he had written as a grown man and never posted.

He had not fallen overboard. He had gone back to the island to say goodbye to the place where his father had drowned, and he had left his coat because he no longer needed to hide from the cold.

Nell found him at dawn on the headland, watching the fog lift.`],
    ]],
    ['b_mindful', 'u_patel', 'adults', 'Self-help', 'Mindful Living', 'Small, practical habits for a calmer day, starting with a single breath.', 3.99, '#4f8a7a', ['A', 0, 11], [
      ['Start With One Breath', 0, `You do not need a quiet room or an hour to spare. You need one breath.

Breathe in through your nose for a count of four. Let it out slowly for a count of six. Notice where you feel it: your chest, your belly, the tip of your nose.

That is a practice. Do it while the kettle boils. Do it before you open an email. Small and often beats long and rare.`],
      ['The Noticing Walk', 0.99, `Choose a short walk you take every day, to the bus stop or the shops. Today, walk it a little slower than usual.

Name five things you can see, four you can hear and three you can feel. You will spot a door you never noticed and a bird you have walked past a hundred times.

Attention is a muscle. A walk is a good place to train it, because it asks nothing else of you.`],
      ['Kind Endings', 0.99, `Before you sleep, think of three small things that went well today. They can be tiny: a warm drink, a kind message, a task finished.

Write them down if you can. Over a few weeks the list becomes a record of a life with more good in it than a tired mind remembers.

Be patient with yourself on the days the list is short. Those are the days it matters most.`],
    ]],
    ['b_fiesta', 'u_ramos', 'adults', 'Cookbook', 'Flavor Fiesta', 'Bright, quick Mexican-inspired cooking for weeknights and parties.', 8.99, '#b5452b', ['A', 0, 12], [
      ['Salsa Three Ways', 0, `Every good table starts with salsa. For a fresh pico de gallo, dice four ripe tomatoes, half a white onion and one jalapeño. Add a handful of chopped coriander, the juice of a lime and a pinch of salt.

For a roasted version, char the tomatoes and chilli under the grill first, then blend.

For something sweet, swap half the tomatoes for diced mango. Let any of them rest for ten minutes before serving.`],
      ['Weeknight Tacos', 1.99, `Warm the tortillas in a dry pan for thirty seconds a side, then wrap them in a tea towel to keep them soft.

Fry sliced peppers and onions with cumin, smoked paprika and garlic until they catch at the edges. Add a tin of black beans and a splash of water and cook until glossy.

Pile into the tortillas with salsa, crumbled cheese and a squeeze of lime. Dinner in twenty minutes.`],
      ['Churros for a Crowd', 1.99, `Bring 250 ml of water, a tablespoon of sugar and 50 g of butter to the boil. Beat in 150 g of plain flour until the dough pulls away from the pan, then beat in one egg.

Pipe short lengths into hot oil and fry until golden. Roll them in cinnamon sugar while warm.

Serve with a bowl of melted dark chocolate for dipping, and expect them to disappear.`],
    ]],
    ['b_echoes', 'u_stone', 'adults', 'Historical fiction', 'Echoes of War', 'In 1917 a telegram says her brother is missing. Alice goes to France to find him.', 6.99, '#5a4630', ['A', 1, 0], [
      ['The Telegram', 0, `In the spring of 1917 the telegram boy cycled up Mill Lane, and every curtain on the street twitched at once.

He stopped at number six. Alice Ward signed for the envelope with steady hands and did not open it until he had gone.

Her brother was not dead. He was missing, which was worse, because missing left room for hope, and hope was exhausting.`],
      ['Letters from Arras', 1.49, `Alice wrote to every hospital and every chaplain in France whose address she could find. Most never replied. One did.

A nurse in a field hospital near Arras remembered a soldier who could not recall his own name but sang the hymns from Mill Lane chapel, every word.

Alice packed a bag, sold her mother's brooch for the fare, and took the boat train south.`],
      ['Homecoming', 1.49, `He did not know her at first. Then she sang the first line of the chapel hymn, and he joined in on the second, and by the end of the verse he was crying and calling her Alice.

They came home in the autumn. The whole street turned out to meet the train.

He never talked about the war. But every Sunday he sang in the chapel, louder than anyone, as if making up for the months his voice had kept his name safe.`],
    ]],
    ['b_compass', 'u_chen', 'adults', 'Memoir', 'The Broken Compass', "Her grandfather's compass never pointed north. He said it pointed home. She went to find out.", 5.99, '#6b4a2b', ['A', 1, 1], [
      ['North, Approximately', 0, `My grandfather's compass never pointed north. It pointed about thirty degrees east of north, and he refused to have it fixed.

"It points home," he said, meaning the village in Fujian he left at nineteen and never saw again.

When he died, the compass came to me in a biscuit tin with his ration book and a photograph of a river. I decided to find out whether he was right.`],
      ['The River Photograph', 1.29, `The photograph had no caption, only a stamp from a studio in Fuzhou. A librarian there helped me match the bridge in the background to a town upstream.

I took a bus, then a smaller bus, then a ride on the back of a neighbour's scooter.

The compass needle swung as we went, and somewhere outside the town, for the first time in my life, it pointed straight ahead.`],
      ['Home', 1.29, `The village was smaller than his stories and far bigger than his photograph. An old woman at the well looked at the compass and laughed.

"Chen Wei's," she said. "He broke it falling out of my father's tree."

She was his cousin. She had kept a letter he sent in 1962. That night I slept in the house where he was born, and the compass on the table pointed, at last, nowhere in particular.`],
    ]],
    ['b_fall', 'u_west', 'adults', 'Dystopian', 'After the Fall', 'On day 412 after the grid went down, Juno finds a library with its roof still on.', 6.49, '#3e4650', ['A', 1, 4], [
      ['Day 412', 0, `On day 412 after the grid went down, Juno found a library with its roof still on.

Most of the city had been stripped for fuel and wire. But nobody burned books for warmth here, because the first winter had taught everyone that paper burns too fast to be worth it.

So the library stood, untouched, full of maps and manuals and stories, waiting for someone who wanted to know how things worked.`],
      ['The Manual', 1.49, `Juno read through the winter: water filters, wind turbines, the wiring of a small solar panel. She practised on broken radios until her fingers stopped shaking.

In March she got a radio to crackle. In April it spoke.

It was a woman's voice, reading a list of names, the way people read lists of survivors. At the end she said: "If you can hear this, the library at Fenwick Square is a safe place."`],
      ['Fenwick Square', 1.49, `Juno was standing in the library at Fenwick Square. She looked up and saw, for the first time, the aerial someone had fixed to the roof.

The voice belonged to the old librarian, who had stayed when everyone else left and had broadcast every night for a year, not knowing if anyone listened.

That evening, Juno read the list herself. When she reached the end, she added a new name: her own.`],
    ]],
    ['b_whispers', 'u_cruz', 'adults', 'Poetry', 'Whispers in Wind', 'Short poems about wind, weather and the sea. Free to read and download.', 0, '#4a6a8a', ['A', 1, 5], [
      ['Morning Field', 0, `The wind comes over the barley
the way a hand smooths a sheet,
and the whole field bows and lifts
as if it had something to say.

I stand at the gate and listen.
It says the same thing every morning.
I have never once understood it,
and I have never once been bored.`],
      ['Washing Line', 0, `My mother's shirts on the line
lift their arms in the wind
like a crowd at a concert
only they can hear.

I bring them in at dusk,
still warm, still dancing a little,
and fold the music in.`],
      ['Coastal', 0, `At the edge of the land
the wind gives up its secrets
to the gulls, who shout them
to anyone on the cliff.

Most of what they say is fish.
Some of it is weather.
A little of it, if you stand there long enough,
is your own name.`],
    ]],
    ['b_unknown', 'u_khan', 'adults', 'Young adult', 'Into the Unknown', 'A map found inside a wall shows a door under the water tower, and a forest under a housing estate.', 5.49, '#24504c', ['A', 1, 6], [
      ['The Map in the Wall', 0, `When they knocked down the wall between our flat and the empty one next door, the builders found a map rolled up inside the plaster.

It showed our estate, but wrong: a river where the car park is, a forest where the school stands, and a door marked in red ink beneath the old water tower.

Mum said it was a joke from the seventies. I said nothing, and that night I went to look.`],
      ['Beneath the Tower', 1.29, `The door was there, behind a bramble and a rusted sign. It opened onto stone steps going down, and the air coming up smelled of rain and leaves, not concrete.

My best friend Danny held the torch. I held the map.

At the bottom of the steps was the river from the map, wide and slow and real, running through a forest that should not exist under a council estate in Leicester.`],
      ['Coming Back Up', 1.29, `We stayed until our phones said midnight, though the light in the forest never changed. A heron watched us the whole time, as if it was deciding something.

On the way up, the map in my hand changed. A new line of red ink appeared, in handwriting very like my own: Bring someone who needs it.

Danny and I looked at each other. We both knew who we would bring next.`],
    ]],
    ['b_fdr', 'u_wilson', 'adults', 'Biography', "FDR's Shadow", 'Franklin D. Roosevelt, polio and the presidency: how a disability he kept out of view shaped a leader.', 7.99, '#3a3a3a', ['A', 1, 8], [
      ['Campobello, 1921', 0, `In August 1921, on holiday at Campobello Island, Franklin Delano Roosevelt went to bed with a chill and woke unable to stand.

He was thirty-nine, a rising politician who had already run for vice president. Doctors diagnosed polio. He would never walk unaided again.

Many of his friends assumed his career was over. Roosevelt spent the next seven years proving otherwise.`],
      ['Fireside Chats', 1.49, `On 12 March 1933, eight days after his inauguration, Roosevelt spoke to the nation by radio about the banking crisis.

He explained, in plain language, why the banks had closed and why it was safe to put money back into them. When they reopened, deposits outnumbered withdrawals.

He would give around thirty of these broadcasts. Listeners said it felt as though he was sitting in their kitchen.`],
      ['Warm Springs', 1.49, `Roosevelt returned again and again to Warm Springs, Georgia, where the mineral pools eased his legs. He founded a rehabilitation centre there for others with polio.

He kept the extent of his disability largely out of public view, an effort that shaped how he was photographed for his whole presidency.

He died at Warm Springs on 12 April 1945, early in his fourth term, weeks before the war in Europe ended.`],
    ]],
    ['b_cave', 'u_ho', 'adults', 'Philosophy', "Plato's Cave", "A slow, friendly walk through Plato's allegory of the cave and what it asks of us.", 4.99, '#5a4628', ['A', 1, 10], [
      ['The Prisoners', 0, `In Book VII of the Republic, Plato asks us to imagine people chained in a cave since childhood, facing a wall. Behind them a fire burns, and objects carried past it cast shadows on the wall.

The prisoners have never seen anything but the shadows. To them, the shadows are simply what the world is.

It is worth asking, before going further: what are the shadows on your own wall?`],
      ['Turning Around', 0.99, `Plato imagines one prisoner freed and turned toward the fire. The light hurts his eyes. The objects look less real than the familiar shadows did.

Dragged up into daylight, he is dazzled again, and can only look at reflections at first. Slowly he learns to see things as they are, and finally the sun itself.

Learning, on this picture, is not filling an empty head. It is turning the whole self toward the light.`],
      ['Going Back Down', 0.99, `The hardest part of the allegory comes last. The freed prisoner returns to the cave to tell the others what he has seen.

His eyes, used to daylight, now stumble in the dark. The prisoners laugh at him, and Plato suggests they might even turn on anyone who tried to free them.

His question to the reader is uncomfortable: if you had seen the sun, would you go back down?`],
    ]],
    ['b_bayou', 'u_gallo', 'adults', 'Crime', 'Bayou Blues', 'A drought uncovers a truck missing since 1994, with a blues guitar still on the passenger seat.', 5.99, '#1f3a34', ['A', 2, 3], [
      ['Low Water', 0, `The summer the bayou dropped two feet, it gave up a pickup truck that had been missing since 1994.

Sheriff Della Broussard stood on the bank in the heat and watched the tow chain tighten. The licence plate was rusted but readable. It belonged to a blues guitarist who had played one night at the Blue Heron and never been seen again.

His guitar was still on the passenger seat.`],
      ['The Blue Heron', 1.39, `The Blue Heron had been a dance hall, then a bait shop, then nothing. The old owner still lived upstairs and still remembered every song from that night.

"He played one he'd never played before," she said. "About a man who sold his land to the wrong people. Half the room went quiet."

Della asked who had owned the land. The old woman named the family who now owned most of the parish.`],
      ['Last Verse', 1.39, `The guitar case had a false bottom. Inside, wrapped in oilcloth, was a notebook of lyrics and a deed, signed and never filed.

The land had been his. The song had been his way of saying so in front of witnesses.

Della filed the deed with the parish clerk the next morning. Then she drove to the Blue Heron, sat on the steps, and played his last song on the radio, loud enough for the whole bayou to hear.`],
    ]],
    ['b_vanishing', 'u_hart', 'adults', 'True crime', 'The Vanishing Girl', 'A seventeen-year-old walks toward a bus stop and never gets on. A detective looks closer.', 5.49, '#2a2a3e', ['A', 2, 4], [
      ['Missing Since Tuesday', 0, `Seventeen-year-old Rosa Lind left her shift at the bakery on a Tuesday evening and walked toward the bus stop. The driver was sure she never got on.

The town searched for a week. Posters went up on every lamp post. Her phone was found switched off in a hedge two miles away.

Detective Sam Oduya had been on the force eleven years. He had a feeling this one would stay with him.`],
      ['The Bakery Ledger', 1.29, `The bakery owner kept a handwritten ledger of every order. On the Tuesday Rosa vanished, one line was in different handwriting: a wedding cake, collection Thursday, paid in cash.

Nobody in town had married that week.

Sam traced the cash to an envelope of old notes. They had come from the church where Rosa's aunt played the organ.`],
      ['Thursday', 1.29, `Rosa was found on Thursday, safe, in a caravan by the coast. She had planned her own disappearance with her aunt's help, to leave a home that nobody in town had known was unsafe.

The cake order had been the signal that the plan was ready.

Sam made sure she could stay with her aunt in another county. In his report he wrote one line under motive: She needed someone to look closer.`],
    ]],
    ['b_neon', 'u_fox', 'adults', 'Graphic novel', 'Neon Knights', 'In a rain-soaked city with no heroes, the delivery robots swear an oath.', 8.49, '#3a1f5a', ['A', 2, 0], [
      ['Panel One: Rain', 0, `PANEL ONE. Rain over Sector Nine. Neon signs reflect in the puddles: NOODLES, REPAIRS, OPEN 24 HRS.

PANEL TWO. A delivery robot with a dented shield and a pizza box under one arm stops at a crossing.

CAPTION: In a city with no heroes, the robots who carry your dinner have started carrying something else.

PANEL THREE. The robot's visor flickers. A small knight's crest glows on its chest.`],
      ['The Order', 1.99, `PANEL ONE. A rooftop. Six delivery robots kneel in a circle around an old arcade cabinet.

PANEL TWO. Close on the screen: a pixelated sword and the words INSERT COIN TO SWEAR.

KAY-7: We were built to deliver. We choose to protect.

PANEL THREE. One by one, they drop coins into the slot. The sword on the screen lights up blue.`],
      ['Last Delivery', 1.99, `PANEL ONE. A flooded street. A family stranded on a car roof.

PANEL TWO. Six robots wade through the water in formation, shields raised, pizza boxes held high and dry.

PANEL THREE. Kay-7 lifts a child onto its shoulders.

CHILD: Are you a knight?

KAY-7: I am a delivery. You are what is being delivered. Hold on.`],
    ]],
    ['b_startup', 'u_wong', 'adults', 'Business', 'Startup Guide', 'Plain advice for starting a small company: find the problem, charge early, watch the cash.', 9.99, '#b5782b', ['A', 2, 6], [
      ['Start With a Problem', 0, `Most failed start-ups did not run out of money first. They ran out of customers who cared.

Before you write a business plan, write one sentence: who has this problem, and how do they solve it today? If you cannot name ten real people with the problem, you do not have a business yet. You have a hunch.

Go and talk to those ten people. Listen more than you pitch.`],
      ['The Smallest Thing That Works', 2.49, `Build the smallest version of your idea that someone would pay for, and charge for it from day one. Payment is the clearest feedback you will ever get.

A spreadsheet and a weekly email can be a product. A booking form and your own phone number can be a product.

You can automate later. What you cannot do later is win back months spent building something nobody wanted.`],
      ['Cash Is Oxygen', 2.49, `Know your runway: the number of months until your money runs out at your current spending. Write it on a sticky note on your screen and update it every month.

Hire slowly. Cut costs before you need to, not after. Get paid upfront where you can.

A business with a modest product and careful cash survives long enough to become a business with a good product.`],
    ]],
    ['b_forest', 'u_bell', 'adults', 'Nature', 'The Hidden Forest', 'Most of a woodland is underground. A walk through the fungi, roots and fallen giants.', 6.49, '#3a5a2a', ['A', 2, 8], [
      ['Underfoot', 0, `Walk into an old beech wood and most of the forest is under your boots.

A single teaspoon of healthy woodland soil can hold many metres of fungal threads, called hyphae. They wrap around tree roots and trade with them: the fungi pass water and minerals in, and the trees pass sugars back.

This partnership, called mycorrhiza, is older than flowers. Most land plants depend on it.`],
      ['The Wood Wide Web', 1.29, `Some researchers have found that these fungal networks can connect neighbouring trees and carry carbon and chemical signals between them. The idea became known as the wood wide web.

How much trees really share, and whether it helps them, is still debated by scientists. The evidence is stronger for some forests and species than for others.

What is clear is that a forest is far more connected than it looks from the path.`],
      ['Fallen Giants', 1.29, `When an old tree falls, the forest does not lose it. It gains a new habitat.

Beetles bore into the bark, fungi soften the heartwood, and woodpeckers follow the beetles. Mosses and seedlings root in the rotting trunk. A dead tree can support more life than a living one.

Next time you see a fallen trunk in a wood, look closely. You are looking at a city.`],
    ]],
    ['b_laugh', 'u_jones', 'adults', 'Humour', 'Laugh Lines', 'Short comic pieces about self-checkouts, family group chats and exercise classes.', 3.49, '#c9a227', ['A', 2, 9], [
      ['Self-Checkout', 0, `The self-checkout machine and I have a relationship based on mutual suspicion.

I place a banana in the bagging area. It says, "Unexpected item." I tell it the banana is the most expected item in the shop. It calls for an assistant.

The assistant arrives, presses one button and leaves without making eye contact. The machine says "Thank you for shopping with us" in a tone I can only describe as smug.`],
      ['The Group Chat', 0.79, `My family group chat is called "Family Group Chat", because nobody knows how to change it.

My mother replies to every message with a thumbs-up, including the one where my brother said he had broken his arm. My dad sends photographs of the sky with no caption. My aunt forwards warnings about scams that are themselves scams.

I love them all. I have muted them all.`],
      ['Exercise Class', 0.79, `I joined a beginners' fitness class. The instructor said, "Go at your own pace."

My own pace turned out to be lying on the mat looking at the ceiling while everyone else did lunges.

She came over and asked if I was all right. I said I was visualising. She said that was not a lunge. I said it was a very advanced lunge, happening entirely on the inside.`],
    ]],
    ['b_quantum', 'u_gupta', 'adults', 'Science', 'Quantum Leap', 'From Planck to quantum computers: how physics learned that nature moves in jumps.', 7.49, '#1f3a6b', ['A', 2, 10], [
      ['Packets of Light', 0, `In 1900, Max Planck found he could only explain the glow of hot objects if energy came in tiny fixed amounts. He called them quanta.

Five years later, Albert Einstein used the same idea to explain why light knocks electrons out of metal. Light, he proposed, arrives in packets we now call photons.

It was the first crack in the smooth, continuous world of classical physics.`],
      ['The Leap', 1.79, `In 1913 Niels Bohr suggested that electrons in an atom can only have certain energy levels, like rungs on a ladder.

When an electron drops from a higher rung to a lower one, the atom gives off a photon carrying exactly the energy difference. That is why each element glows with its own set of colours.

This sudden jump is the original quantum leap. It is one of the smallest changes in nature.`],
      ['Both at Once', 1.79, `Quantum objects can exist in a superposition: a combination of states at the same time, until they are measured.

In the double-slit experiment, electrons fired one at a time still build up an interference pattern, as though each passed through both slits.

Quantum computers try to put superposition to work. Physicists still argue about what it actually means, which is part of the fun.`],
    ]],
    // children's books live in js/kids-books.js
    ...(typeof KidsBooks !== 'undefined' ? KidsBooks : require('./kids-books.js')),
  ];

  function create() {
    const now = Date.now();
    const s = {
      version: VERSION,
      currentUserId: 'u_maya',
      users: {},
      friendRequests: [],
      groups: [],
      books: {},
      chapters: {},
      library: {},
      ratings: {},
      recommendations: [],
      sales: [],
      requests: [],
      activity: [],
    };

    const people = [
      ...readers,
      ...authors.map(([id, name, color, bio]) => ({ id, name, handle: name.toLowerCase().replace(/^dr\.\s*/, '').replace(/[^a-z]/g, ''), type: 'adult', color, bio, isAuthor: true })),
    ];
    people.forEach((u, i) => {
      s.users[u.id] = { isAuthor: false, parentId: null, ...u, avatar: AVATARS[u.id] || null, friends: [], joined: now - (600 - i * 12) * DAY };
      s.library[u.id] = { books: [], chapters: [], reading: [], pile: [], finished: [] };
    });
    for (const [a, b] of friendships) {
      s.users[a].friends.push(b);
      s.users[b].friends.push(a);
    }
    s.friendRequests.push({ from: 'u_ellen', to: 'u_maya', at: now - 2 * DAY }, { from: 'u_sam', to: 'u_zara', at: now - DAY });

    books.forEach(([id, authorId, section, genre, title, blurb, price, color, grid, chapters], i) => {
      const chapterIds = chapters.map(([ctitle, cprice, content], j) => {
        const cid = `${id}_c${j + 1}`;
        s.chapters[cid] = { id: cid, bookId: id, title: ctitle, price: cprice, content };
        return cid;
      });
      s.books[id] = {
        id, authorId, section, genre, title, blurb, price, color, chapterIds, published: true,
        image: grid ? `img/covers/${id}.jpg` : null,
        createdAt: now - (120 - i * 4) * DAY,
      };
    });

    const L = s.library;
    Object.assign(L.u_maya, { books: ['b_fog'], chapters: ['b_nebula_c2'], reading: ['b_fog'], pile: ['b_nebula', 'b_compass', 'b_dragon'], finished: ['b_whispers', 'b_silent'] });
    Object.assign(L.u_daniel, { books: ['b_nebula', 'b_quantum'], reading: ['b_nebula'], pile: ['b_forest', 'b_neon'], finished: ['b_fog', 'b_quantum', 'b_whispers'] });
    Object.assign(L.u_priya, { books: ['b_compass', 'b_forest'], reading: ['b_compass'], pile: ['b_fog', 'b_mindful'], finished: ['b_forest', 'b_echoes'] });
    Object.assign(L.u_tom, { books: ['b_skull'], reading: ['b_whispers'], pile: ['b_nebula', 'b_fog', 'b_bayou'], finished: ['b_skull'] });
    Object.assign(L.u_ellen, { reading: ['b_echoes'], pile: ['b_fiesta', 'b_cave'], finished: ['b_serenade'] });
    Object.assign(L.u_leo, { books: ['k_dragonfriend'], reading: ['k_dragonfriend'], pile: ['k_ghostship', 'k_starfall'], finished: ['k_pixie'] });
    Object.assign(L.u_zara, { books: ['k_orchestra'], reading: ['k_orchestra'], pile: ['k_gremlins', 'k_library'], finished: ['k_pixie'] });
    Object.assign(L.u_sam, { reading: ['k_pixie'], pile: ['k_dragonfriend', 'k_spacerace'] });

    const R = (uid, pairs) => (s.ratings[uid] = Object.fromEntries(pairs));
    R('u_maya', [['b:b_whispers', 5], ['b:b_fog', 4], ['b:b_silent', 4], ['c:b_fog_c1', 5], ['c:b_nebula_c2', 4]]);
    R('u_daniel', [['b:b_nebula', 5], ['b:b_fog', 4], ['b:b_quantum', 5], ['b:b_whispers', 4], ['c:b_nebula_c2', 5], ['c:b_nebula_c3', 5], ['c:b_quantum_c2', 4]]);
    R('u_priya', [['b:b_compass', 5], ['b:b_forest', 4], ['b:b_echoes', 5], ['c:b_compass_c3', 5], ['c:b_forest_c3', 5]]);
    R('u_tom', [['b:b_whispers', 5], ['b:b_skull', 4], ['c:b_whispers_c3', 5], ['c:b_skull_c3', 5]]);
    R('u_ellen', [['b:b_serenade', 4], ['b:b_echoes', 5], ['b:b_laugh', 4], ['b:b_mindful', 3]]);
    R('u_leo', [['b:k_dragonfriend', 5], ['b:k_pixie', 4], ['c:k_dragonfriend_c3', 5], ['c:k_ghostship_c1', 4]]);
    R('u_zara', [['b:k_orchestra', 5], ['b:k_pixie', 5], ['c:k_orchestra_c3', 5], ['c:k_gremlins_c1', 4]]);
    R('u_sam', [['b:k_pixie', 5], ['c:k_spacerace_c1', 5]]);

    s.recommendations.push(
      { id: 'rec1', from: 'u_daniel', to: 'u_maya', kind: 'book', targetId: 'b_nebula', note: 'The dust gardens chapter is gorgeous. Read it slowly.', at: now - 3 * DAY, read: false },
      { id: 'rec2', from: 'u_priya', to: 'u_maya', kind: 'chapter', targetId: 'b_compass_c1', note: "Just the first chapter. It's free and it got me.", at: now - 5 * DAY, read: true },
      { id: 'rec3', from: 'u_zara', to: 'u_leo', kind: 'book', targetId: 'k_orchestra', note: 'There is a BADGER with a trumpet', at: now - DAY, read: false }
    );

    s.requests.push({ id: 'req1', childId: 'u_leo', parentId: 'u_maya', kind: 'book', targetId: 'k_ghostship', status: 'pending', at: now - 6 * 3600000 });

    const sale = (buyerId, kind, targetId, daysAgo, payerId = buyerId) => {
      const amount = kind === 'book' ? s.books[targetId].price : s.chapters[targetId].price;
      s.sales.push({ id: `s${s.sales.length + 1}`, buyerId, payerId, kind, targetId, amount, at: now - daysAgo * DAY });
    };
    sale('u_maya', 'book', 'b_fog', 20);
    sale('u_maya', 'chapter', 'b_nebula_c2', 4);
    sale('u_daniel', 'book', 'b_nebula', 30);
    sale('u_daniel', 'book', 'b_quantum', 45);
    sale('u_priya', 'book', 'b_compass', 12);
    sale('u_priya', 'book', 'b_forest', 40);
    sale('u_tom', 'book', 'b_skull', 25);
    sale('u_leo', 'book', 'k_dragonfriend', 15, 'u_maya');
    sale('u_zara', 'book', 'k_orchestra', 9, 'u_priya');
    sale('u_tom', 'chapter', 'b_fog_c2', 2);
    sale('u_tom', 'chapter', 'b_fog_c3', 1);
    sale('u_ellen', 'chapter', 'b_echoes_c2', 3);

    const act = (userId, type, data, hoursAgo) => s.activity.push({ id: `a${s.activity.length + 1}`, userId, type, ...data, at: now - hoursAgo * 3600000 });
    act('u_daniel', 'shelf', { shelf: 'reading', bookId: 'b_nebula' }, 5);
    act('u_priya', 'rated', { kind: 'chapter', id: 'b_compass_c3', n: 5 }, 9);
    act('u_tom', 'shelf', { shelf: 'pile', bookId: 'b_bayou' }, 14);
    act('u_tom', 'shelf', { shelf: 'pile', bookId: 'b_fog' }, 20);
    act('u_priya', 'shelf', { shelf: 'pile', bookId: 'b_mindful' }, 30);
    act('u_daniel', 'shelf', { shelf: 'finished', bookId: 'b_quantum' }, 50);
    act('u_tom', 'rated', { kind: 'book', id: 'b_skull', n: 4 }, 70);
    act('u_zara', 'shelf', { shelf: 'reading', bookId: 'k_orchestra' }, 8);
    act('u_sam', 'shelf', { shelf: 'pile', bookId: 'k_dragonfriend' }, 12);
    act('u_leo', 'rated', { kind: 'book', id: 'k_dragonfriend', n: 5 }, 26);
    s.activity.sort((a, b) => b.at - a.at);

    s.groups.push(
      { id: 'g_thursday', name: 'Thursday Book Club', ownerId: 'u_maya', picture: 'fireside', members: ['u_maya', 'u_daniel', 'u_priya'], createdAt: now - 60 * DAY },
      { id: 'g_scifi', name: 'Sci-fi Swap', ownerId: 'u_daniel', picture: 'galaxy', members: ['u_daniel', 'u_maya'], createdAt: now - 30 * DAY },
      { id: 'g_dragons', name: 'Dragon Readers', ownerId: 'u_leo', picture: 'kids-reading-group', members: ['u_leo', 'u_zara', 'u_sam'], createdAt: now - 10 * DAY }
    );
    extras(s, now);
    // sign-in details for the demo: every grown-up's password is "bookpile",
    // and young readers sign in with a PIN their grown-up set.
    const scr = (text, salt) => { let h = 2166136261; for (const ch of `${salt}:${text}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
    const PINS = { u_leo: '1234', u_zara: '2468', u_sam: '1357' };
    for (const u of Object.values(s.users)) {
      if (u.type === 'child') u.pin = scr(PINS[u.id] || '0000', u.id);
      else { u.email = `${u.handle}@bookpile.demo`; u.password = scr('bookpile', u.email); }
    }
    if (s.users.u_leo) s.users.u_leo.helperOn = true; // Maya has switched on book friends for Leo
    s.currentUserId = null; // the demo opens on the sign-in page
    s.mode = null;
    return s;
  }

  const AGE = {
    picture: ['k_river', 'k_pixie', 'k_orchestra'],
    early: ['k_gremlins', 'k_darcy', 'k_dragonfriend', 'k_inventors', 'k_library', 'k_lostmap', 'k_spacerace', 'k_crystal'],
  };

  /** Demo data for reading progress, reviews, series, book clubs and family settings. */
  function extras(s, now) {
    const HOUR = 3600000;
    // children's books: approved, with an age band
    for (const b of Object.values(s.books)) {
      if (b.section !== 'kids') continue;
      b.review = 'approved';
      b.ageBand = AGE.picture.includes(b.id) ? 'picture' : AGE.early.includes(b.id) ? 'early' : 'middle';
    }
    // a children's book waiting for the Bookpile team
    const pend = { id: 'k_nightbus', authorId: 'u_carson', section: 'kids', genre: 'Adventure', title: 'The Night Library Bus', blurb: 'A library on wheels that only comes out after bedtime.', price: 3.99, color: '#2b4c8c', chapterIds: ['k_nightbus_c1', 'k_nightbus_c2'], published: true, review: 'pending', submittedAt: now - 5 * HOUR, ageBand: 'early', image: null, createdAt: now - DAY };
    s.books[pend.id] = pend;
    s.chapters.k_nightbus_c1 = { id: 'k_nightbus_c1', bookId: pend.id, title: 'The Bus at the Bus Stop', price: 0, content: `At ten past nine, a bus with round yellow windows stopped outside Ollie's house. On the side it said: NIGHT LIBRARY. NO TICKET NEEDED.

Ollie looked at his parents' window. The light was off. He put on his slippers.` };
    s.chapters.k_nightbus_c2 = { id: 'k_nightbus_c2', bookId: pend.id, title: 'Shelves on Wheels', price: 0.79, content: `Inside, the bus was a library, with comfy seats and lamps shaped like moons. The driver was a badger in a cardigan.

"One book each," said the badger. "And everybody home before the milkman."` };

    // ongoing series: a new chapter of Nebula's Edge came out yesterday, and Neon Knights has one scheduled
    const neb = s.books.b_nebula;
    neb.ongoing = true;
    s.chapters.b_nebula_c4 = { id: 'b_nebula_c4', bookId: 'b_nebula', title: 'The Second Beacon', price: 1.79, releaseAt: now - 20 * HOUR, announced: false, content: `Three weeks after Ilse switched the beacon to their own call sign, a second light answered from the far side of the nebula.

It did not send an invitation. It sent a question, in perfect Standard: "Are you the ones who stayed?"

Ilse looked at her crew. Then she typed: "Yes."` };
    neb.chapterIds.push('b_nebula_c4');
    const neon = s.books.b_neon;
    neon.ongoing = true;
    s.chapters.b_neon_c4 = { id: 'b_neon_c4', bookId: 'b_neon', title: 'Panel Four: Static', price: 1.99, releaseAt: now + 3 * DAY, announced: false, content: `PANEL ONE. The city's lights go out, block by block.

PANEL TWO. Six visors glow in the dark.

KAY-7: Deliveries are cancelled. Knights, to the power station.` };
    neon.chapterIds.push('b_neon_c4');

    // follows, progress, wishlists
    const L = s.library;
    for (const l of Object.values(L)) { l.progress = {}; l.wishlist = []; l.follows = { books: [], authors: [] }; }
    L.u_daniel.follows.books.push('b_nebula', 'b_neon');
    L.u_maya.follows.authors.push('u_vance', 'u_blake');
    L.u_tom.follows.books.push('b_neon');
    L.u_daniel.chapters.push('b_nebula_c4');
    const prog = (u, b, c, h) => (L[u].progress[b] = { chapterId: c, at: now - h * HOUR });
    prog('u_maya', 'b_fog', 'b_fog_c2', 3);
    prog('u_maya', 'b_nebula', 'b_nebula_c2', 30);
    prog('u_maya', 'b_compass', 'b_compass_c1', 50);
    prog('u_daniel', 'b_nebula', 'b_nebula_c3', 6);
    prog('u_priya', 'b_compass', 'b_compass_c2', 8);
    prog('u_tom', 'b_whispers', 'b_whispers_c2', 12);
    prog('u_leo', 'k_dragonfriend', 'k_dragonfriend_c2', 4);
    prog('u_zara', 'k_orchestra', 'k_orchestra_c1', 9);
    prog('u_sam', 'k_pixie', 'k_pixie_c2', 20);
    L.u_maya.wishlist.push('b_fiesta', 'b_cave');
    L.u_tom.wishlist.push('b_neon');
    L.u_daniel.wishlist.push('b_startup');
    L.u_leo.wishlist.push('k_starfall');

    // reading history: streaks of 4 days (Maya), 8 days (Daniel), 3 days (Leo)
    s.readLog = [];
    const read = (u, ids, days) => { for (let d = 0; d < days; d++) for (const c of ids) s.readLog.push({ userId: u, bookId: s.chapters[c].bookId, chapterId: c, at: now - d * DAY - 2 * HOUR }); };
    read('u_maya', ['b_fog_c1', 'b_fog_c2'], 4);
    read('u_daniel', ['b_nebula_c1', 'b_nebula_c2', 'b_nebula_c3'], 8);
    read('u_priya', ['b_compass_c1', 'b_compass_c2'], 2);
    read('u_tom', ['b_whispers_c1', 'b_whispers_c2', 'b_fog_c1'], 1);
    read('u_leo', ['k_dragonfriend_c1', 'k_dragonfriend_c2', 'k_pixie_c1'], 3);
    read('u_zara', ['k_orchestra_c1', 'k_pixie_c1'], 2);
    read('u_sam', ['k_pixie_c1', 'k_pixie_c2'], 1);

    // reviews (young readers pick a reaction)
    s.reviews = [
      { id: 'rv1', userId: 'u_daniel', bookId: 'b_nebula', text: 'The best short science fiction I have read in years. The towers singing back to each other gave me chills, and the ending is quietly hopeful.', at: now - 2 * DAY },
      { id: 'rv2', userId: 'u_priya', bookId: 'b_compass', text: 'A small, honest memoir about grief and family. The compass detail is perfect. Have tissues nearby for the last chapter.', at: now - 3 * DAY },
      { id: 'rv3', userId: 'u_tom', bookId: 'b_skull', text: 'Read it on a night shift and regretted it. In a good way.', at: now - 5 * DAY },
      { id: 'rv4', userId: 'u_ellen', bookId: 'b_echoes', text: 'Beautifully paced. Alice is a heroine I will remember.', at: now - 6 * DAY },
      { id: 'rv5', userId: 'u_maya', bookId: 'b_whispers', text: 'Short poems that are perfect before bed. "Washing Line" is my favourite.', at: now - 9 * DAY },
      { id: 'rv6', userId: 'u_zara', bookId: 'k_orchestra', reaction: 'loved', at: now - DAY },
      { id: 'rv7', userId: 'u_leo', bookId: 'k_dragonfriend', reaction: 'want-more', at: now - 2 * DAY },
      { id: 'rv8', userId: 'u_sam', bookId: 'k_pixie', reaction: 'funny', at: now - 3 * DAY },
    ];

    // book clubs: a reading plan and a chapter-by-chapter discussion
    const g = s.groups.find((x) => x.id === 'g_thursday');
    g.plan = { bookId: 'b_compass', schedule: [{ chapterId: 'b_compass_c1', due: now - 2 * DAY }, { chapterId: 'b_compass_c2', due: now + 2 * DAY }, { chapterId: 'b_compass_c3', due: now + 6 * DAY }] };
    g.posts = [
      { id: 'p1', userId: 'u_priya', chapterId: 'b_compass_c1', text: 'The biscuit tin got me. Everyone has a tin like that somewhere.', at: now - 30 * HOUR },
      { id: 'p2', userId: 'u_maya', chapterId: 'b_compass_c1', text: 'Same. And a compass that points home instead of north is such a good idea.', at: now - 26 * HOUR },
      { id: 'p3', userId: 'u_daniel', chapterId: 'b_compass_c1', text: 'Not my usual kind of book but I am hooked. No spoilers for chapter 2 please!', at: now - 10 * HOUR },
    ];
    const kg = s.groups.find((x) => x.id === 'g_dragons');
    kg.plan = { bookId: 'k_dragonfriend', schedule: [{ chapterId: 'k_dragonfriend_c1', due: now - DAY }, { chapterId: 'k_dragonfriend_c2', due: now + 2 * DAY }, { chapterId: 'k_dragonfriend_c3', due: now + 5 * DAY }] };
    kg.posts = [
      { id: 'p4', userId: 'u_leo', chapterId: 'k_dragonfriend_c1', reaction: 'exciting', at: now - 20 * HOUR },
      { id: 'p5', userId: 'u_zara', chapterId: 'k_dragonfriend_c1', reaction: 'loved', at: now - 12 * HOUR },
    ];

    // family settings: pocket money, friend approval, age bands
    Object.assign(s.users.u_leo, { allowance: 5, approveFriends: true, ageBand: 'early' });
    Object.assign(s.users.u_zara, { allowance: 0, approveFriends: true, ageBand: 'early' });
    Object.assign(s.users.u_sam, { allowance: 0, approveFriends: true, ageBand: 'picture' });

    // an author discount code
    s.codes = [{ code: 'FOG20', bookId: 'b_fog', authorId: 'u_blake', percent: 20, uses: 2, active: true, at: now - 7 * DAY }];
    s.notifications = [];
    s.friendApprovals = [];

    // wait or pay: Neon Knights chapters become free 14 days after they come out
    neon.waitFree = 14;
    s.chapters.b_neon_c1.createdAt = now - 60 * DAY;
    s.chapters.b_neon_c2.createdAt = now - 30 * DAY;
    s.chapters.b_neon_c3.createdAt = now - 3 * DAY;

    // a loan: Priya lent Maya The Broken Compass for their book club
    s.loans = [{ id: 'ln1', bookId: 'b_compass', from: 'u_priya', to: 'u_maya', at: now - 4 * DAY, until: now + 10 * DAY }];

    // an author visit: A. Chen agreed to a Q&A with the Thursday Book Club
    g.visits = [{ id: 'av1', authorId: 'u_chen', bookId: 'b_compass', at: now + 5 * DAY, status: 'accepted', invitedAt: now - 3 * DAY }];
    g.posts.push({ id: 'p6', userId: 'u_chen', chapterId: 'b_compass_c1', author: true, text: 'Thank you all for reading. The compass is real, and it still points the wrong way. Ask me anything on Thursday!', at: now - 6 * HOUR });

    // reading together: Maya and Leo read the first dragon chapter together
    s.together = [{ id: 'rt1', parentId: 'u_maya', childId: 'u_leo', chapterId: 'k_dragonfriend_c1', at: now - DAY }];
    s.voices = [];

    // a class: Ms Rivera's Oak Class, which Leo and Sam's parents signed them up to
    s.groups.push({ id: 'g_oak', kind: 'class', name: 'Oak Class', ownerId: 'u_rivera', code: 'OAK123', picture: 'kids-reading-group', members: ['u_rivera', 'u_leo', 'u_sam'], createdAt: now - 20 * DAY,
      plan: { bookId: 'k_spacerace', schedule: [{ chapterId: 'k_spacerace_c1', due: now - DAY }, { chapterId: 'k_spacerace_c2', due: now + 3 * DAY }, { chapterId: 'k_spacerace_c3', due: now + 7 * DAY }] },
      posts: [
        { id: 'p7', userId: 'u_rivera', chapterId: 'k_spacerace_c1', text: 'Lovely reading this week, Oak Class! Would you have stopped to help Team Rocket?', at: now - 20 * HOUR },
        { id: 'p8', userId: 'u_sam', chapterId: 'k_spacerace_c1', reaction: 'exciting', at: now - 10 * HOUR },
      ] });
    L.u_sam.progress.k_spacerace = { chapterId: 'k_spacerace_c1', at: now - 11 * HOUR };
  }

  /** [bookId, row, column] for every cover in the cover sheet. */
  const coverGrid = () => books.filter((b) => b[8]).map((b) => [b[0], ...b[8]]);

  return { VERSION, create, coverGrid };
})();

if (typeof module !== 'undefined') module.exports = Seed;
