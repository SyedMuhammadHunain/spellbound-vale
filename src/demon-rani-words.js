// "The last sky": the quest that leads to the Demon Rani, its words, its places and its two secrets, and what the
// people say when she is gone. Data only, so it imports nothing: region-demon-rani.js puts it into its region:
//   { id: 'demon-rani', ..., quest: QUEST, secrets: SECRETS, gifts: [GIFT] }

// Where her island is: its middle, far above the land. The same for the arena, its secrets and the way up.
export const ISLAND = { x: 0, y: 400, z: 0 };

// The carved sign in the garden. She steps on it when all three thirds shine, and presses E.
export const GARDEN_SIGN = { x: -9, z: 9, r: 2.4 };

// The three sparks of the red diamond, each with what guards it
export const SPARKS = {
  lake: { x: 159, z: -120, guards: ['wolf', 'wolf', 'wolf'] },
  fort: { x: 321, z: -68, guards: ['knight', 'knight'] },
  ring: { x: 328, z: -208, guards: ['ghost', 'ghost', 'ghost'] },
};

// What tells the witch, in the third form, where she can still be hurt, and how it ends
export const HINT = {
  diamonds: 'Nothing else hurts her now: strike the red diamonds, on her breast and on her brow!',
  cut: 'One cut will end it: the golden blade (key 6). Hold, and draw across a red diamond!',
};

export const QUEST = {
  steps: [{ talk: 'edwin' }, { event: 'demon-rani-spark', count: 3 }, { event: 'demon-rani-sign' }, { beat: 'demon-rani' }, { talk: 'edwin' }],
  words: {
    name: 'The last sky',
    about: 'The diamond behind the mountains burns red. Old Edwin knows what it means.',
    waits: 'She is looking this way. Go, child. Do not make her wait for ever.',
    steps: [
      {
        goal: 'The diamond burns red. Ask Edwin what it means',
        say: [
          'Sit down. No — stand. This is not a sitting story.',
          'All six are gone, and the one behind the mountains has no one left to send.',
          'So she looks for herself.',
          'When her diamond burns, three sparks fall from it.',
          'One by the lake village, one at the old fort, and one in the ring of stones.',
          'Something will be waiting beside each. Bring their light to the carved sign in your garden.',
          'Then she will take you up.',
          'You may go when you choose. She has waited longer than this.',
        ],
      },
      { goal: 'Find the three sparks: the lake village, the fort and the stone ring' },
      { goal: 'Step on the whole sign in the garden and press E' },
      { goal: 'Meet the Demon Rani above the clouds' },
      {
        goal: 'Tell Edwin what you saw',
        say: [
          'I looked up this morning, and there was only sky. Ordinary, foolish, blue sky.',
          'Nine hundred stories I have, and now I need one more. Sit. Tell it from the beginning.',
          'And that is the end. No — that is “The End”. An end is only where the telling stops.',
        ],
      },
    ],
  },
  places: { 'demon-rani-spark': { x: SPARKS.lake.x, z: SPARKS.lake.z }, 'demon-rani-sign': { x: GARDEN_SIGN.x, z: GARDEN_SIGN.z }, 'demon-rani': { x: GARDEN_SIGN.x, z: GARDEN_SIGN.z } },
};

// Both lie on her island, so they cannot be found from the land (after: the sign has carried her up).
export const SECRETS = {
  'demon-rani-child': {
    // behind the broken statue in the north-east, see isle.js
    x: ISLAND.x + 29.9, y: ISLAND.y + 1.1, z: ISLAND.z - 21.8, after: 'demon-rani-sign', light: '#ff5a6a',
    name: 'A drawing behind the statue', clue: 'On her island, behind what is broken',
    text: 'A child’s drawing: a girl with small horns, holding up a red stone to see the sun through it.',
  },
  'demon-rani-high': {
    // on a floating stone of isle.js: only when the world is upside down does one come there
    x: ISLAND.x - 26.1, y: ISLAND.y + 13, z: ISLAND.z - 23, after: 'demon-rani-sign', light: '#b98cff',
    name: 'On the stone that floats', clue: 'Only when up is down',
    text: 'Scratched very small: “From up here the mountains are not big. I can hide behind them.”',
  },
};

export const GIFT = { id: 'star-hat', name: 'The star hat and the star light', about: 'Stars go round your hat and your wand. The sky behind the mountains is empty.', always: () => import('./star-hat.js') };

// What they say when she is gone
export const AFTER_CHATS = {
  edwin: ['The sky is empty now. I still wave. Habit.', 'Nine hundred and one stories. In the new one you are very tall.'],
  berta: ['I baked star bread. It is bread. I drew a star on it.', 'The dough rose all by itself this morning. It was not afraid of anything.'],
  bram: ['I watched the mountains all night. Nothing! Best night of my life.'],
  pim: ['Your hat has stars! Mine has a hole. Nearly the same.'],
  sanna: ['So many lanterns! I did not light half of them.'],
};
