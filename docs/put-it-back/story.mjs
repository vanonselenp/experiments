// Every word in the game, and where the words live. No DOM.
export const HOME = { x: 6.2, z: 27.2, y: 2.8, a: 0 };

// The three things. Each has two homes; `needs` lists clues that reveal the second.
export const ITEMS = {
  bell: { name: 'The bell clapper', nan: 'Bell tower, top floor. It was only a prank.', icon: 'bell',
    spots: { tower: { x: 19, z: 6.3, y: 11, label: 'Hang the clapper', where: 'the bell tower', done: 'You hook the clapper into the old bell. It knows its place at once.' },
      hut: { x: 33.1, z: 28.3, y: 0, label: 'Leave Bram the clapper', where: 'the fog post, by the river bell', done: "You leave the clapper beside Bram's saucepan. The saucepan looks relieved.", needs: ['fog', 'log'] } } },
  book: { name: 'The recipe book', nan: "Blackbird Bakery, on the shelf. It's Oswin's.", icon: 'book',
    spots: { bakery: { x: 3.5, z: 20.35, y: 2, label: 'Shelve the book', where: 'the bakery shelf', done: 'You slide the book in beside the flour. The gap was exactly the right size.' },
      ida: { x: 34.05, z: 19, y: 4.5, label: 'Leave Ida the book', where: "Ida's attic shelf", done: 'You put the book on her shelf. It falls open at the seed loaf by itself.', needs: ['sleep', 'attempts', 'unsent', 'cattalk'] } } },
  letters: { name: 'The ribboned letters', nan: "Mayor Pell's desk, upstairs. Don't read them.", icon: 'letters',
    spots: { pell: { x: 26.65, z: 6.4, y: 6.5, label: 'Return the letters', where: "Mayor Pell's desk", done: 'The drawer is unlocked. It slides open as if somebody waxes it.' },
      nan: { x: 4.9, z: 25.9, y: 2.8, label: 'Give Nan the letters', where: 'Nan, who wrote them', done: '"Ah," says Nan. She looks at the ribbon for a long time. "You always were a nosy child."', needs: ['mutter', 'diary'] } } },
};

export const CLUES = {
  order: { item: 'bell', title: 'A faded order', text: '"By order of Mayor Pell, the shift bell will ring at FOUR each morning, so that the net lofts may start on time." Somebody has thrown a great many tomatoes at it.' },
  fog: { item: 'bell', title: 'Mags and Joss, on the pier', text: 'The town slept properly the week the bell stopped. That winter the Marigold hit the sandbar in fog, because nothing rang to warn her.' },
  log: { item: 'bell', title: "Bram's log", text: '"Fog again. Stood on the pier and hit a saucepan. If I had a proper clapper for the river bell I would ring it when boats need it, and never at four in the morning."' },
  attempts: { item: 'book', title: 'Flour-covered note', text: '"Seed loaf, attempt 1,114. Still wrong. Ida would know why in one bite. Cannot ask Ida."' },
  sleep: { item: 'book', title: 'Oswin, asleep', text: "The book was his sister Ida's. Their mother left it to her. He has never said so while awake." },
  cattalk: { item: 'book', title: 'Ida, to the cat', text: 'Ida knows every recipe by heart. She does not miss the book. She misses being asked.' },
  unsent: { item: 'book', title: 'A letter, never sent', text: '"Oswin. We each asked the same burglar to steal it from the other, and she kept it, which serves us right. I live forty steps from your door. Ida."' },
  mutter: { item: 'letters', title: 'Mayor Pell, drafting', text: 'Pell has been writing to somebody called Odette for thirty-one years. Odette is what the postman calls Nan.' },
  diary: { item: 'letters', title: "Pell's diary", text: '"She took her letters back the night I signed the bell order. She was right about the bell. I leave the drawer unlocked in case she ever wants to be right about something else."' },
  rota: { item: null, title: 'Watch rota', text: '"Hobb has the tower key on his belt. Hobb is reminded that a belt has a BACK. Also: nobody is to report roofs. We do not have a ladder budget."' },
};
export const NOTES = [
  { id: 'order', x: 22, z: 22.9, y: 2, label: 'Read the notice' }, { id: 'log', x: 32.6, z: 28.3, y: 0, label: "Read Bram's log" }, { id: 'attempts', x: 6.4, z: 19.2, y: 2, label: 'Read the floury note' },
  { id: 'unsent', x: 33, z: 18.75, y: 4.5, label: 'Read the letter' }, { id: 'diary', x: 34.3, z: 2.8, y: 6.5, label: 'Read the diary' }, { id: 'rota', x: 5.5, z: 8.5, y: 4, label: 'Read the rota' },
];

// People. `route` points are [x, z, y, seconds to wait, facing]. Facing 0 is south, PI/2 is east.
const P = Math.PI;
export const PEOPLE = [
  { id: 'dot', name: 'Dot', kind: 'guard', look: 'watch', route: [[18, 22.3, 2, 1.5, 0], [18.5, 29.2, 0, 1, 0], [10.8, 29.9, 0, 3.5, P], [18.5, 29.2, 0, 0], [18, 22.3, 2, 0], [14.6, 19, 2, 2.5, -P / 2], [17.6, 15.2, 2, 2.5, P], [22.6, 16, 2, 1, 0], [23.6, 19.2, 2, 1, 0]],
    talk: ['Seven nights in a row.', 'I will say, "Sergeant, I would like Tuesday."', 'No. "Sergeant. Tuesday. Is mine."', '...He will give me Wednesday.'] },
  { id: 'hobb', name: 'Sergeant Hobb', kind: 'guard', look: 'sergeant', keys: true, route: [[15.2, 10.2, 4, 2, 0], [22.8, 10.4, 4, 3, P], [29.5, 11.4, 4, 3, P], [22.8, 11, 4, 0], [12.8, 11, 4, 0], [12.7, 16.2, 2, 1, 0], [9, 13.2, 2, 3, P / 2], [2.4, 13.2, 2, 2.5, 0], [12.7, 16.2, 2, 0], [12.7, 11, 4, 0], [6, 9.4, 4, 3, 0]],
    talk: ['Tower key. Front of the belt. Good.', '...Back of the belt. Also good.', 'Never lost a prisoner. Never had a prisoner.'] },
  { id: 'tully', name: 'Tully', kind: 'guard', look: 'watch', route: [[36.6, 30, 0, 2, -P / 2], [25, 30.2, 0, 3, P / 2], [36.6, 30.2, 0, 0], [37.2, 22.6, 2, 2.5, 0], [37.4, 14, 2, 2.5, -P / 2], [37.2, 22.4, 2, 0], [27, 19.2, 2, 3, P / 2], [27, 22.8, 2, 1.5, -P / 2], [37.2, 22.6, 2, 0]],
    talk: ['What rhymes with "harbour"?', 'Barber. Arbour.', '"O barber in the arbour by the harbour."', 'They will put me in a book.'] },
  { id: 'lisle', name: 'Lisle', kind: 'guard', look: 'footman', route: [[29.6, 9.9, 4, 6, 0], [32.2, 9.4, 4, 3.5, P / 2], [36.4, 9.4, 4, 3, P], [36.5, 4, 4, 2, 0], [36.4, 9.4, 4, 0], [26.5, 9.2, 4, 4, P / 2]],
    talk: ['A footman, the advertisement said.', 'Eleven hedges. I counted. Eleven.'] },
  { id: 'pell', name: 'Mayor Pell', kind: 'resident', look: 'mayor', route: [[27, 6.6, 6.5, 8, -P / 2], [29.6, 8.6, 6.5, 9, 0], [28.6, 4.4, 6.5, 4, P]], clue: 'mutter',
    talk: ['"Dear Odette." No. Too forward.', '"Madam." No. Good grief, no.', '"Odette, about the bell. And the letters."', 'Thirty-one years, and I cannot get past the comma.'] },
  { id: 'ida', name: 'Ida', kind: 'resident', look: 'ida', route: [[31, 19.6, 4.5, 6, 0], [31.6, 17.2, 4.5, 5, P / 2], [29.8, 16.8, 4.5, 6, -P / 2]], clue: 'cattalk',
    talk: ['He has over-proved it again, Bubbles. I can smell it from here.', 'I could tell him in one sentence.', 'He would only have to come up and ask.', 'Forty steps. I counted them for him.'] },
  { id: 'oswin', name: 'Oswin', kind: 'sleeper', look: 'oswin', x: 9.1, z: 19.4, y: 5, a: -P / 2, clue: 'sleep', talk: ['Zzz... more caraway... no... less...', 'Zzz... it was never my book...', 'Zzz... Ida, you do it. Mother gave it to you...'] },
  { id: 'bram', name: 'Bram', kind: 'sleeper', look: 'bram', x: 30.3, z: 30, y: 0, a: P / 2, talk: ['Zzz... all ashore...', 'Zzz... mind my hip...'] },
  { id: 'mags', name: 'Mags', kind: 'fisher', look: 'fisher', x: 12.6, z: 37.7, y: 0, a: 0, clue: 'fog', partner: 'joss', talk: ['Thirty-one years since that bell stopped.', '@First night, my mother slept until six. She cried about it.', 'Then the fog came, and the Marigold hit the bar.', '@Nobody drowned.', "No. But Bram's hip was never the same.", '@Good thief, though.', 'Oh, the best.'] },
  { id: 'joss', name: 'Joss', kind: 'fisher', look: 'fisher2', x: 13.4, z: 37.7, y: 0, a: 0, talk: [] },
  { id: 'nan', name: 'Nan', kind: 'nan', look: 'nan', x: 4.9, z: 25.3, y: 2.8, a: .35, talk: [] },
];

export const BARKS = {
  curious: ['Hm?', 'Was that a gull?', 'Hello? Please be a cat.', 'I heard that. Probably.'],
  chase: ['Oi! You!', 'Stop! In the name of... stop!', 'I can see your hood!'],
  up: ['Come down from there! Please?', 'That is not a pavement!', 'I am not paid for roofs.'],
  lost: ['Must have been a cat.', 'I will put "gull" in the report.', 'Never mind. Nice night.'],
  home: ['Oh. Evening, Nan.', 'Ah. You live here. As you were.'],
  lamp: ['Out again. Cheap wicks.', 'Wind, I expect.'],
  yelp: ['Burglar! Or a very small guest!', 'Watch! WATCH!', 'There is somebody in my house!'],
  wake: ['Wha? Who? WATCH!'], keys: ['...Has my belt got lighter?'], goose: ['HONK!', 'HONK HONK!'],
};
export const NAN = {
  intro: [
    ['Nan', "Thirty-one years ago I was the best burglar in Quillby. Tonight I'm a woman with a bad ankle and a guilty conscience."],
    ['Nan', "Three things in that satchel aren't mine. A bell clapper, a recipe book, and some letters. Put them back."],
    ['Nan', "Nobody gets hurt and nobody gets seen. Keep out of the lamplight, listen at windows, and remember that nobody in this town ever looks up."],
    ['Nan', "Try the ladder, or hop over the rooftops. If the watch bring you home by the ear, I'll put the kettle on and you can try again."],
  ],
  idle: ['The mayor\'s balcony had lovely ivy, in my day.', 'Hobb keeps his keys at the back. Always has.', 'There is no lock on an attic window. People think stairs are a law.', "Goose at the bakery? Give it an acorn. Everyone has a price.", 'If you are going to run, run somewhere soft.', 'Listen first, love. Then decide whose it is.'],
  caught: ['"Evening, Nan. This one yours?" It is. There is tea.', '"Found them again, Nan." "Did they put up a struggle?" "They apologised to a hedge."', '"Nan, this has to stop." "I quite agree. Biscuit?"'],
};
export const ENDINGS = {
  bell: { tower: ['The bell tower', 'At seven the bell rings, once, very badly. By noon the whole square is arguing about when it ought to ring. It is the first time anybody has been asked.'],
    hut: ['The fog post', 'Fog comes in before six. Bram rings the river bell by hand, three slow strokes, and two boats come home by ear. Up the hill, everyone sleeps through it.'] },
  book: { bakery: ['Blackbird Bakery', 'Oswin finds the book beside the flour and has to sit down. By eight the seed loaf is right. He leaves one on the laundry steps, still warm, with no note. Ida notices there is no note.'],
    ida: ["Ida's attic", 'At eight there are boots on the attic stairs. All forty steps. It is Oswin, holding a terrible loaf. "What am I doing wrong?" he says. "Sit down," says Ida.'] },
  letters: { pell: ['Pell House', 'Pell opens the drawer and does not read a single one. He puts on his good coat, walks down the hill to a house with a ladder, and stands at the bottom of it, practising.'],
    nan: ["Nan's roof", 'Nan reads them all, twice. "I was a very good writer," she says. At noon she asks for her stick, and whether the hill still goes the same way.'] },
};
export const rank = r => r.caught === 0 && r.spotted === 0 ? 'A rumour' : r.caught === 0 ? 'Mostly a gull' : r.caught < 3 ? 'Known to the watch' : 'On first-name terms with the watch';
