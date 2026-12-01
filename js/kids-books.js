/* Children's section books. Every story here is original, written for this
   prototype. Titles and covers come from img/sheets/kids-covers.webp.
   Format: [id, authorId, section, genre, title, blurb, price, colour,
   grid [sheet, row, column], chapters [[title, price, text], ...]] */
const KidsBooks = [
  ['k_whisperwood', 'u_carson', 'kids', 'Mystery', 'The Secret of Whisperwood', 'The trees in Whisperwood are whispering for help. Mia and her friends go in after dark to find out why.', 4.49, '#2f5a3a', ['K', 0, 0], [
    ['The Talking Trees', 0, `Nobody went into Whisperwood after dark, because the trees whispered. Mia and her friends went in anyway, with three torches and a packet of biscuits.

"Listen," said Mia. The leaves rustled: "Help us. Help us."

Ollie dropped a biscuit. "Trees can't talk," he said.

"Then who," said Mia, "is asking for help?"`],
    ['Lanterns in the Roots', 0.99, `Deep in the wood, tiny lanterns glowed between the roots. Beside each one sat a beetle with a very worried face.

"The stream has stopped," said the biggest beetle. "Without water, the trees will go to sleep forever."

Mia looked at her friends. They had come to solve a mystery. Now they had a job to do.`],
    ['The Stream Runs Again', 0.99, `They followed the dry stream uphill and found the problem. A fallen branch had blocked it, and a pile of leaves had made a dam.

Everyone pulled together. With one big heave, the branch rolled away and the water rushed down, sparkling in the torchlight.

All around them, the trees began to whisper again. This time, they were saying thank you.`],
  ]],
  ['k_gremlins', 'u_rui', 'kids', 'Science fiction', 'Galactic Gremlins', 'Halfway to Mars, the ship starts to hiccup. Something small, green and giggling is in the engine.', 3.99, '#5a3a8c', ['K', 0, 1], [
    ['Something in the Engine', 0, `Space cadets Zed and Ruby were halfway to Mars when the ship began to hiccup.

Hic! The lights flickered. Hic! The gravity switched off and Ruby's sandwich floated away.

"There's something in the engine," said Zed.

Something small. Something green. Something giggling.`],
    ['Gremlin Trouble', 0.79, `There were six gremlins, and every one of them loved pressing buttons.

One turned the music up. One turned the toilet into a fountain. One painted spots on the captain's helmet.

"We have to catch them," said Ruby, "before they press the big red button."

Zed gulped. Nobody knew what the big red button did.`],
    ['The Big Red Button', 0.79, `The smallest gremlin reached the big red button first. Press!

The whole ship filled with bubbles. Pink bubbles, blue bubbles, bubbles that smelled of strawberries. The gremlins were so busy popping them that they forgot about every other button.

"New rule," said Ruby, laughing. "Bubble time, every day at four o'clock." The gremlins never caused trouble again.`],
  ]],
  ['k_darcy', 'u_carson', 'kids', 'Mystery', "Detective Darcy's Dog Caper", 'The gold medal vanishes on the morning of the Grand Dog Show. Detective Darcy and her dog Biscuit are on the case.', 3.99, '#3a4a6b', ['K', 0, 2], [
    ['The Missing Medal', 0, `On the morning of the Grand Dog Show, the gold medal vanished from its velvet cushion.

Detective Darcy, aged ten and a half, put on her trench coat. Her dog, Biscuit, put on his serious face.

"Somebody in this town is a thief," said Darcy. "And Biscuit and I are going to sniff them out."`],
    ['Muddy Paw Prints', 0.79, `Biscuit found the first clue: muddy paw prints leading out of the hall and down Baker Street.

They passed the bakery, the bus stop and the park. The prints were small and close together.

"A little dog," said Darcy, writing in her notebook. "A little dog in a big hurry."`],
    ['The Shiniest Nest', 0.79, `The prints stopped under a tall oak tree. And at the very top, something glittered.

The thief was not a dog at all. A magpie had taken the medal for her nest, and a tiny terrier had chased her all the way there, trying to get it back.

Darcy climbed up and returned the medal, and the judges gave the terrier a special prize for bravery.`],
  ]],
  ['k_lostmagic', 'u_hana', 'kids', 'Fantasy', 'The Island of Lost Magic', "Every hundred years an island floats above the town for one night. This time, it needs Amara's help.", 4.49, '#3a6b8c', ['K', 0, 4], [
    ['The Floating Island', 0, `Every hundred years, an island floats above the town of Merrow for one single night.

Amara watched it rise from her bedroom window. It was covered in trees and waterfalls that fell upwards into the clouds.

Then a rope ladder dropped right in front of her window, and a small voice called down: "Hurry! We need you!"`],
    ['Where the Magic Went', 0.99, `At the top of the ladder was a fox wearing spectacles. "The island's magic is fading," he said. "Someone has forgotten how to believe in it."

He led Amara to a garden of glass flowers. They should have been glowing. Instead they were grey.

"Who forgot?" asked Amara. The fox looked down at the town below.`],
    ['One Small Spark', 0.99, `Amara realised the whole town had forgotten. Everyone had stopped looking up.

She leaned over the edge and shouted as loud as she could: "Look up!" Window by window, lights came on, and faces appeared.

As each person looked up and gasped, a glass flower began to glow. By morning the whole garden shone, and the island floated a little higher.`],
  ]],
  ['k_timecapsule', 'u_tanara', 'kids', 'Adventure', 'Operation Time Capsule', 'Builders dig up a box marked "Do not open until 2026". Inside are letters from children fifty years ago.', 3.99, '#6b4a2a', ['K', 0, 5], [
    ['Buried Under the Playground', 0, `When the builders dug up the old playground, they found a metal box with a note on top: Do not open until 2026.

It was 2026. Jas and her best friend Leo looked at each other.

"It would be rude not to," said Jas. They lifted the lid together, and golden light spilled out.`],
    ['Messages from 1976', 0.79, `Inside were letters from children who had gone to their school fifty years before. One wanted a robot dog. One hoped people would live on the moon.

The last letter said: "Whoever finds this, please find us and tell us what happened."

Jas grabbed her bike. "Operation Time Capsule," she said. "We have letters to deliver."`],
    ['Fifty Years Later', 0.79, `It took the whole summer. They found a baker, a pilot, and a grandad who still had his old school jumper.

Each one read their letter and laughed, or cried, or both. The pilot had never reached the moon, but she had flown over the Himalayas.

At the end of the summer, Jas and Leo buried a new time capsule, with letters of their own.`],
  ]],
  ['k_dragonfriend', 'u_hana', 'kids', 'Fantasy', 'The Boy Who Befriended a Dragon', 'Tom follows a trail of shiny green scales into the forest, and finds a dragon with a thorn in its paw.', 4.99, '#3a6b3a', ['K', 1, 0], [
    ['A Scale in the Stream', 0, `Tom found a green scale in the stream, as big as his hand and as shiny as a coin.

He followed a trail of them into the forest, where the trees grew so tall they hid the sky. There, curled around a mossy rock, was a dragon. It had a thorn in its paw, and it was crying.`],
    ['The Thorn', 0.99, `Tom was scared, but he was more sorry than scared. He crept closer and said, very softly, "I can help."

The dragon watched him with one enormous golden eye. Tom took hold of the thorn and pulled.

The dragon roared, then sighed, then licked Tom from his shoes to his hair. It was the warmest, slimiest hug of his life.`],
    ['Friends Forever', 0.99, `Every afternoon after school, Tom visited the dragon, whose name turned out to be Fern.

Fern showed him the best blackberry bushes. Tom taught Fern to play hide and seek, which was hard, because Fern was the size of a bus.

When winter came, Fern curled around Tom's house to keep it warm, and nobody in the village was cold again.`],
  ]],
  ['k_codebreakers', 'u_rui', 'kids', 'Mystery', 'Code Breakers: The Enigma Code', 'A secret message hidden in a library book leads three friends to a codebreaking mystery.', 4.49, '#3a3f5c', ['K', 1, 1], [
    ['A Strange Message', 0, `In the school library, Kofi found a note tucked inside an old book about the Second World War. It said: KHOOR IULHQGV.

"It's gibberish," said Lily.

"It's a code," said Sam, pushing up his glasses. "Every letter has moved along the alphabet. Move each one back three."`],
    ['Cracking It', 0.79, `They worked it out letter by letter. K became H. H became E. O became L.

"HELLO FRIENDS," read Lily. "Someone left this for us!"

Under the message was a second code, longer and harder, and a drawing of a machine full of little wheels. Kofi grinned. "This one is going to take all week."`],
    ["The Librarian's Secret", 0.79, `The last message led them to the librarian's desk. Mrs Okoro smiled and opened a drawer.

Inside was a photograph of her own grandmother, who had helped to crack secret codes during the war.

"She left codes for me when I was your age," said Mrs Okoro. "I thought it was time someone else had a turn."`],
  ]],
  ['k_inventors', 'u_rui', 'kids', 'Funny', "The Inventors' Guild", 'Three young inventors and a robot build a machine to tidy bedrooms. It works a little too well.', 3.99, '#7a5a2a', ['K', 1, 4], [
    ['Welcome to the Guild', 0, `The Inventors' Guild met every Saturday in Priya's garage. There were three members, one robot and a great many explosions.

"Today," said Priya, adjusting her goggles, "we are going to invent a machine that tidies bedrooms."

Everybody cheered. Even the robot, whose name was Bolt, beeped twice.`],
    ['The Tidy-Matic', 0.79, `The Tidy-Matic had arms like an octopus and a very loud hoover in its tummy.

They switched it on in Max's room. In ten seconds it had folded his clothes, made his bed and sucked up his homework.

"Not the homework!" yelled Max. The Tidy-Matic burped, and a paper aeroplane flew out.`],
    ["Bolt's Idea", 0.79, `The Tidy-Matic was too tidy. It tidied the cat into a drawer. It tidied Dad's sandwich into the bin.

Bolt the robot had an idea. He added one small switch to the side: MESSY MODE.

Now the Tidy-Matic tidied on weekdays and made a mess on Sundays, and everybody agreed that was perfect.`],
  ]],
  ['k_starfall', 'u_tanara', 'kids', 'Fantasy', 'The Spire of Starfall', 'A falling star lands on top of the old stone spire. Elin is not a hero, but she is very good at climbing.', 4.99, '#2f3f7a', ['K', 1, 5], [
    ['The Falling Star', 0, `One night a star fell from the sky and landed at the top of the old stone spire outside Elin's village.

By morning the star had turned into a sword, glowing blue and humming softly. The village elders said only a true hero could climb the spire and fetch it.

Elin was not a hero. She was a shepherd. But she was very good at climbing.`],
    ['The Climb', 0.99, `The spire had three hundred steps, and some of the steps asked questions.

"What is the bravest thing?" asked step one hundred. Elin thought. "Saying sorry," she said, and the step let her pass.

"What is the strongest thing?" asked step two hundred. "Being kind when you're tired," said Elin. The stairs glowed beneath her feet.`],
    ['The Sword and the Shield', 0.99, `At the top, Elin found the star sword. A shield appeared beside it, shaped like a star.

"A sword is for fighting," said a voice from the sky. "A shield is for protecting. Choose one."

Elin chose the shield. She carried it home, and for the rest of her life, nothing in the village came to harm while she was there.`],
  ]],
  ['k_ghostship', 'u_carson', 'kids', 'Mystery', 'The Mystery of the Ghost Ship', 'A ship with tattered sails appears in the harbour every midnight and vanishes at dawn.', 4.49, '#2a4a5a', ['K', 2, 0], [
    ['Lights on the Water', 0, `Every night for a week, a ship with tattered sails appeared in the harbour at midnight and vanished at dawn.

"It's a ghost ship," whispered Finn.

"There's no such thing," said his sister Nell. But she packed a torch, a notebook and a flask of hot chocolate, just in case.`],
    ['Aboard', 0.99, `They rowed out in Grandad's little boat. The ghost ship was real wood, real rope and real barnacles.

On deck they found footprints in the salt, a warm teapot and a map with an X on the lighthouse.

"Ghosts don't make tea," said Nell, and she wrote that down.`],
    ['The Lighthouse Keeper', 0.99, `At the lighthouse they met the ship's crew: an old sailor and a band of retired fishermen.

They were mending the ship to sail it one last time, and only worked at night so it would be a surprise for the town.

On Saturday the whole harbour cheered as the "ghost ship" sailed out in the sunshine, with Finn and Nell waving from the deck.`],
  ]],
  ['k_chronos', 'u_carson', 'kids', 'Adventure', 'The Chronos Key', "Grandpa's pocket watch comes with one rule: never wind it more than once. Ravi winds it twice.", 4.99, '#4a3a6b', ['K', 2, 2], [
    ["Grandpa's Watch", 0, `When Grandpa gave Ravi his old pocket watch, he said, "Never wind it more than once."

Ravi wound it twice. The hands spun backwards, the room swirled with golden light, and suddenly the kitchen was full of dinosaurs. Small ones, luckily. Still, one of them was eating the toaster.`],
    ['Wind Once, Go Back', 0.99, `Ravi learned the rules fast. One wind moved you back an hour. Two winds sent you back millions of years.

He wound it carefully and went back to breakfast time, before the dinosaurs. Then he wound it again, by mistake, and found himself in Ancient Egypt, holding a cat.

The cat did not look impressed.`],
    ['The Right Time', 0.99, `Ravi finally made it home by winding the watch forward, one careful click at a time.

Grandpa was waiting at the kitchen table with two cups of tea. "Twice?" he asked.

"Twice," said Ravi. Grandpa laughed. "I did that too, when I was your age. Did the cat bite you?"`],
  ]],
  ['k_orchestra', 'u_hana', 'kids', 'Fantasy', 'The Enchanted Orchestra', 'Lila finds a tiny violin in the roots of a tree. When she plays it, the whole forest dances.', 3.99, '#6b4a7a', ['K', 2, 4], [
    ['The Forest Violin', 0, `Lila found a tiny violin in the roots of an old tree. When she played it, the forest began to dance.

Mushrooms bobbed. Snails swayed. A family of rabbits did a very wobbly waltz.

"Keep playing!" squeaked a mouse. "Nobody has played for the forest in a hundred years!"`],
    ['Finding the Players', 0.79, `Every instrument in the enchanted orchestra had been lost: a flute in a stream, a drum in a hollow log, a trumpet in a badger's den.

Lila and the animals searched all day. The badger did not want to give back the trumpet, because he used it as a pillow.

Lila promised him a better pillow, made of moss. He agreed.`],
    ['The First Concert', 0.79, `At sunset the whole orchestra played together: frogs on drums, birds on flutes, and the badger, a little sleepily, on trumpet.

The music made the flowers open and the stars come out early.

Lila conducted with a twig. When the last note faded, the forest was so quiet you could hear the moon rise.`],
  ]],
  ['k_spacerace', 'u_rui', 'kids', 'Science fiction', 'The Great Space Race', "Five schools race home-made rockets to the Moon. Team Comet's is made of a water tank and a lot of tape.", 4.49, '#2a3a6b', ['K', 2, 5], [
    ['Ready, Set, Launch', 0, `Every year, five schools built rockets for the Great Space Race. The first team to reach the Moon's flag and come back was the winner.

Team Comet had a rocket made from a water tank, two old bicycles and a lot of tape.

"It will never fly," said the other teams. Team Comet just smiled and counted down.`],
    ['Halfway to the Moon', 0.79, `Team Comet's rocket flew. It wobbled, it rattled and it played music when it turned left, but it flew.

Halfway to the Moon they passed Team Rocket, whose engine had broken. Their crew waved sadly from the window.

Team Comet had a choice: win the race, or stop and help.`],
    ['The Real Winners', 0.79, `They stopped. They tied the two rockets together with tape, and both teams flew on side by side.

They reached the flag at exactly the same moment. The judges had never seen anything like it.

That year the trophy was cut in two. Team Comet's half sits on a shelf at their school, right next to the roll of tape.`],
  ]],
  ['k_birds', 'u_tanara', 'kids', 'Adventure', 'The Island of Mechanical Birds', "A clockwork gull lands on Ana's windowsill with a note: Come to the island. Bring a spanner.", 4.49, '#5a6b3a', ['K', 2, 6], [
    ['The Clockwork Gull', 0, `A clockwork gull landed on Ana's windowsill, ticking softly. Tied to its leg was a tiny note: Come to the island. Bring a spanner.

Ana's family had mended clocks for five generations. She packed her best spanner and rowed out across the bay.`],
    ['Rusty Wings', 0.79, `The island was full of mechanical birds: brass owls, copper parrots and a silver eagle as big as a car.

But they were all rusting. Their wings creaked and their songs came out wrong.

"Our maker grew old," said the eagle. "Can you help us fly again?" Ana rolled up her sleeves.`],
    ['Flight', 0.79, `Ana oiled every joint and tightened every bolt. She worked for a week, sleeping in the eagle's nest.

On the seventh morning the eagle stretched its wings and lifted into the sky, and a hundred birds followed it, singing perfectly.

From then on, a clockwork gull brought Ana a thank-you note every Sunday.`],
  ]],
  ['k_library', 'u_hana', 'kids', 'Fantasy', 'The Library of Forgotten Books', 'Behind the encyclopedias is a tiny door, and behind the door is a library of books nobody reads any more.', 3.99, '#5a3a2a', ['K', 3, 0], [
    ['The Hidden Door', 0, `Behind the dusty encyclopedias in the town library, Maya found a little door no taller than her knee.

She squeezed through and found a whole new library: shelves up to the clouds, ladders that moved by themselves, and books that sighed when you walked past.

"These are the forgotten books," said a librarian made of paper. "Nobody reads them any more."`],
    ['Lonely Stories', 0.79, `Maya opened a book at random. A sad little story about a lost sock flew out and sat on her shoulder.

"Read me," it said. "Please."

So she did. And as she read, the story grew brighter and happier, until the sock found its way home.`],
    ['A Library Card for Everyone', 0.79, `Maya came back every day. She read forgotten books to the other children in her class, and they started coming too.

Soon the forgotten library was the busiest room in town. The paper librarian had to make more ladders.

And every story that had been forgotten was remembered again, by someone, somewhere.`],
  ]],
  ['k_compass', 'u_carson', 'kids', 'Adventure', 'The Cursed Compass', 'A one-pound compass from a junk shop points every way except north, and leads Kai into the desert hills.', 4.49, '#8c6a3a', ['K', 3, 2], [
    ['North Is Wrong', 0, `The compass in the junk shop cost one pound and pointed every direction except north.

"It's broken," said the shopkeeper.

"It's cursed," said Kai, who knew about these things. He bought it anyway, and that afternoon it led him and his friends straight out of town and into the desert hills.`],
    ['Following the Needle', 0.99, `The needle spun and settled, spun and settled. They followed it past a dry riverbed, round a rock shaped like a sleeping cat, and up to the mouth of a cave.

"Cursed compasses lead to treasure," said Kai.

"Or to trouble," said his sister. They went in together, holding hands.`],
    ['The Real Curse', 0.99, `Inside the cave was a lost goat, very hungry and very grumpy.

The compass, it turned out, always pointed to whoever needed help most. That was the curse: it never let you ignore anyone.

They led the goat home to a grateful farmer, who paid them in fresh cheese. Kai decided it was the best kind of treasure.`],
  ]],
  ['k_pixie', 'u_hana', 'kids', 'Funny', 'The Pixie Problem', "The jam jars in Arlo's kitchen keep opening by themselves. Free for everyone.", 0, '#3a7a4a', ['K', 3, 3], [
    ['Pixies in the Pantry', 0, `There were pixies in Arlo's kitchen. He could tell, because the jam jars kept opening by themselves.

Mum blamed Arlo. Arlo blamed the cat. The cat blamed nobody, because it was asleep.`],
    ['Tiny Footprints', 0, `Arlo sprinkled flour on the kitchen floor before bed. In the morning there were hundreds of tiny footprints, leading to a crack under the sink.

He knelt down and peeked inside. Twenty pixies looked back at him, covered in jam.`],
    ['A Pixie Deal', 0, `Arlo made a deal with the pixies. They could have one spoonful of jam every night, if they put the lids back on.

The pixies agreed. They even started doing the washing up.

Mum never found out. But she did wonder why the kitchen was always so clean.`],
  ]],
  ['k_harpsichord', 'u_carson', 'kids', 'Mystery', 'The Haunted Harpsichord', "At midnight, the old harpsichord in Grandma's hall starts playing by itself.", 3.99, '#3a2f4a', ['K', 3, 4], [
    ['Music at Midnight', 0, `At midnight, the old harpsichord in Grandma's hall started to play by itself.

Plink, plonk, plink. The same few notes, over and over.

Sophie crept downstairs in her pyjamas. The keys were moving. Nobody was there.`],
    ['Seven Notes', 0.79, `Sophie wrote the notes down: C, A, B, B, A, G, E.

She played them herself, slowly. They spelled a word: CABBAGE.

"Why would a ghost want a cabbage?" she asked. Behind her, the harpsichord played the notes again, a little crossly.`],
    ['The Mouse Inside', 0.79, `Sophie lifted the harpsichord's lid. Inside, running across the strings, was a very small mouse.

He had been trapped in there for days and he was hungry. He had worked out that running on certain strings made people come downstairs.

Sophie gave him a cabbage leaf and let him out in the garden. The harpsichord never played by itself again.`],
  ]],
  ['k_clockwork', 'u_rui', 'kids', 'Science fiction', 'The Clockwork City', 'In a city that runs on gears, the Great Clock fails to strike nine, and everything starts to slow down.', 4.49, '#6b4a2a', ['K', 3, 5], [
    ['Tick Tock Town', 0, `In the Clockwork City, everything ran on gears: the trams, the lifts, even the toasters.

Every night at exactly nine o'clock, the Great Clock in the tower wound the whole city up again.

One night, the Great Clock didn't strike nine. The city began to slow down.`],
    ['Winding Down', 0.99, `Trams crawled. Lifts stopped between floors. Toast came out half done.

Ada and her robot cat, Sprocket, climbed the tower. Inside, the biggest gear of all had a missing tooth.

"We need a spare part," said Ada. Sprocket's tail twitched. "We need a very big spare part."`],
    ['The Missing Tooth', 0.99, `Every family in the city gave something: a spoon, a key, a bicycle bell. Ada's grandad melted them all together and cast a brand new tooth.

They fitted it just before midnight. BONG! The Great Clock struck at last, and the whole city clicked and whirred back to life.

From then on the Clockwork City ran on everyone's bits and pieces, and everyone agreed it ran better.`],
  ]],
  ['k_river', 'u_hana', 'kids', 'Bedtime', 'River of Stars', "On the clearest night of the year, the river behind Nia's house fills with stars.", 3.49, '#2a3a6b', ['K', 3, 6], [
    ['The Night River', 0, `On the clearest night of the year, Nia saw that the river behind her house was full of stars.

Not reflections. Real stars, floating and twinkling on the water, drifting slowly downstream.`],
    ['The Little Boat', 0.69, `A little boat made of moonlight bumped against the bank. Nia climbed in, and it carried her gently along the river of stars.

Fish made of light swam beside her. An owl flew overhead and hooted hello.`],
    ['Home to Bed', 0.69, `At the end of the river was the sea, and at the edge of the sea the stars rose back into the sky, one by one, to shine until morning.

The boat carried Nia home. She climbed into bed with starlight on her fingers, and fell asleep before she could count to ten.`],
  ]],
  ['k_lostmap', 'u_carson', 'kids', 'Adventure', 'The Lost Map', 'A map falls out from behind the wallpaper, with a dotted line to a red X under the oak tree in the park.', 3.99, '#7a5a3a', ['K', 4, 0], [
    ['Behind the Wallpaper', 0, `When Dad stripped the wallpaper in the spare room, a map fell out. It showed their street, with a dotted line leading to a big red X under the old oak tree in the park.

"Probably a joke," said Dad.

"Probably treasure," said Rosie, already looking for a spade.`],
    ['Clues Along the Way', 0.79, `The dotted line had little drawings along it: a bench, a fountain, and a statue of a man with a pigeon on his head.

At each place, Rosie found a clue hidden in a tin. The last one said: Dig where the shadow points at noon.`],
    ['Under the Oak', 0.79, `At noon, the oak's shadow pointed at a patch of grass. Rosie dug. Her spade hit metal.

Inside the tin was a note from a girl who had lived in their house in 1952: "If you're reading this, you're as curious as me. Make a map for the next person."

So Rosie did.`],
  ]],
  ['k_gemstone', 'u_tanara', 'kids', 'Fantasy', 'The Gemstone Chronicles', "Theo's gran leaves him a blue gemstone that glows whenever someone tells a lie.", 4.99, '#3a3a6b', ['K', 4, 1], [
    ['The Blue Stone', 0, `Theo's gran left him a blue gemstone that glowed whenever someone told a lie.

At breakfast his brother said he hadn't eaten the last biscuit. The stone shone like a lamp.

"This," said Theo, "is going to be very useful."`],
    ['Six Stones', 0.99, `Gran's letter explained that there were six stones, each with a gift. Blue for truth, green for growing, red for courage, and three more, lost long ago.

The blue stone grew warm whenever another one was near.

That afternoon, on the bus, it got very warm indeed.`],
    ['The Green Stone', 0.99, `The green stone belonged to a girl called June, who used it to grow tomatoes the size of footballs.

"My gran knew your gran," said June. "They wanted the stones back together."

So they set off to find the other four. Theo's stone glowed only once on the way, when June said her tomatoes weren't the best in town.`],
  ]],
  ['k_apprentice', 'u_hana', 'kids', 'Fantasy', 'The Apprentice Magician', 'The sign says: Magician needs apprentice. Must be good at sweeping. Jamal is very good at sweeping.', 4.49, '#4a3a7a', ['K', 4, 2], [
    ['Help Wanted', 0, `The sign in the shop window said: Magician needs apprentice. Must be good at sweeping.

Jamal was very good at sweeping. He got the job.

On his first day the broom swept by itself, the kettle sang and a stuffed owl winked at him.`],
    ['The First Spell', 0.99, `"Your first spell," said the magician, "is to make a feather float."

Jamal waved his hands and said the words. The feather didn't move. Nothing happened all week.

"Magic is like sweeping," said the magician. "You do it every day, and one day it does itself."`],
    ['One Day', 0.99, `On the eighth day, Jamal was sweeping and humming and not thinking about magic at all.

Every feather in the shop rose into the air and danced in a circle around him.

The magician clapped. "Now," she said, "the real lessons begin."`],
  ]],
  ['k_crystal', 'u_hana', 'kids', 'Adventure', 'The Crystal Cave', 'After the rain, a crack opens in the hill. Inside, crystals as tall as trees glow and sing.', 3.99, '#4a3a6b', ['K', 4, 5], [
    ['The Glow Under the Hill', 0, `When the rain washed away part of the hill, it uncovered a crack. A soft purple light shone from inside.

Esme and her dog squeezed through. The cave beyond was full of crystals as tall as trees, glowing like nightlights.`],
    ['Singing Stones', 0.79, `When Esme tapped a crystal, it sang a note. Every crystal sang a different one.

She tapped out a tune she knew, and the cave echoed it back, louder and softer, as if it was learning.

Her dog howled along. The crystals seemed to like that best of all.`],
    ['Keeping the Secret', 0.79, `Esme knew that if people found the cave, they would take the crystals away.

So she covered the crack with stones and ferns, and told only her best friend.

Every Saturday they visit, and the cave sings them a new song, one it has made up all by itself.`],
  ]],
  ['k_aethel', 'u_tanara', 'kids', 'Fantasy', 'Legends of Aethel', 'In a kingdom hidden in the mist, the mountains are giants, and they have started to snore.', 4.99, '#5a3a3a', ['K', 4, 6], [
    ['The Kingdom in the Mist', 0, `Aethel was a kingdom hidden in the mist, where every child learned one legend by heart.

Wren's legend was about a girl who would one day wake the sleeping mountains. Everyone said it was just a story. Then the mountains began to snore.`],
    ['The Sleeping Giants', 0.99, `The mountains were giants, asleep for a thousand years. Their snoring shook the castle and knocked the apples off every tree.

"They need waking gently," said Wren's grandmother. "Or they'll be very grumpy."

Wren packed a lute, a lantern and a large picnic.`],
    ['Breakfast for Giants', 0.99, `Wren climbed the tallest giant's nose and sang the softest song she knew. The giant opened one eye, then the other.

"Is that a picnic?" it rumbled.

It was. Wren shared her sandwiches, the giants shared their stories, and Aethel had a new legend to teach.`],
  ]],
];

if (typeof module !== 'undefined') module.exports = KidsBooks;
