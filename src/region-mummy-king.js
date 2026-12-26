// The desert of Oshenne in the south-west, as the region kit reads it: the land, the sand, the dry circle. What stands
// there is in mummy-king-content.js. (Data only, so it imports nothing.)
const MIDDLE = { x: -360, z: 245 };
export const PYRAMID_GROUND = { x: -365, z: 265, r: 40, edge: 24 };
export const COURT = { x: -372, z: 208, r: 22 }; // before the door of the pyramid
export const CAMP = { x: -332, z: 208, r: 14 };
export const OASIS = { x: -312, z: 228, r: 11 };
export const DESERT = { ...MIDDLE, bare: 60, rim: 90 };
// The three sun lenses: by the sand eels' dune, before a great face, in the water
export const LENSES = [{ id: 'dune', x: -408, z: 262, isGuarded: true }, { id: 'face', x: -402, z: 224 }, { id: 'oasis', x: OASIS.x, z: OASIS.z }];
export const DOOR_PLACE = { x: -365, z: 235, r: 5 };

const TRAVELLER = { skin: '#b87a50', head: { jaw: 0.3 } };
const colors = (coat, shirt, trousers, leather, boots) => ({ coat, shirt, trousers, leather, boots });
const PEOPLE = {
  'mummy-orin': {
    name: 'Orin, who leads the caravan', at: { x: -333, z: 212 },
    chats: { any: ['Twelve years I have led camels past that pyramid. I never once saw its door stand open.', 'Drink before you are thirsty. That is the whole art of the sand.'], night: ['The sand is cold now. It remembers nothing of the day.'], thanks: ['It rained. My camels did not know what it was.'] },
    look: { ...TRAVELLER, body: 'manPeasant', tall: 1.08, hairColor: '#2a2028', hair: 'short', beard: 'full', hat: ['wool', '#d8503f', '#f0c860'], tool: 'staff', colors: colors('#3f6f8f', '#f0ddae', '#6a4a3a', '#7a5236', '#4f3a30'), cloak: ['#c9803a', 0.9, '#f0c860'], face: { eyes: '#8a5a24', brow: 1.5, mouth: 'smile' } },
  },
  'mummy-mabel': {
    name: 'Mabel, who keeps the shop', at: { x: -329, z: 206 },
    chats: { any: ['Jars, carpets, lanterns. No money here, dear: take what your road needs.', 'A good carpet keeps off the sand. Nothing keeps off all of it.'], night: ['I light every lantern. Somebody may be looking for us.'], thanks: ['Water in every jar! I never sold anything so good.'] },
    look: { body: 'womanPeasant', skin: '#e3a678', broad: 1.1, hairColor: '#4a2c28', hair: 'bun', hat: ['kerchief', '#2f9089'], colors: colors('#a83c6a', '#fbf0dc', '#5a4a48', '#8a4a3a', '#6a4434'), skirt: ['#8a3a70', 0.74, '#f0c860'], apron: ['#f7e6c4', 0.5, true], head: { jaw: 0.22, cheeks: 0.9 }, face: { eyes: '#5a3420', lashes: true, blush: 0.5, mouth: 'grin' } },
  },
  'mummy-fitch': {
    name: 'Fitch, who reads old strokes', at: { x: -362, z: 230 },
    chats: { any: ['These strokes say the same thing again and again: I will wait.', 'Light was their way of speaking. Turn a mirror and you have said a word.'], night: ['By moonlight the strokes look like people walking.'], thanks: ['I have read the last wall. He waited for rain, not for war.'] },
    look: { body: 'manPeasant', skin: '#ffd9bd', tall: 0.98, broad: 0.9, hairColor: '#a8502c', hair: 'messy', hat: ['floppy', '#c9b074', '#8a5a3a'], colors: colors('#7a8a4a', '#f0e6cc', '#6a5a44', '#7a5236', '#4f4030'), scarf: '#d8704a', head: { jaw: 0.4, nose: 1.2 }, face: { eyes: '#3f8f6a', freckles: true, eye: 1.1 } },
  },
};

const QUEST = {
  steps: [
    { talk: 'mummy-orin', feels: 'sad' }, { event: 'mummy-lens', count: 3 }, { near: DOOR_PLACE },
    { event: 'mummy-mirrors', count: 2 }, { beat: 'mummy-king' }, { talk: 'mummy-orin', feels: 'happy' },
  ],
  words: {
    name: 'The king under the sand',
    about: 'The sand creeps towards the village, and the oasis sinks.',
    waits: 'The pool is a finger lower than yesterday.',
    steps: [
      { goal: 'Ask Orin in the caravan camp what is wrong.', say: ['Every night the sand walks further, and the pool sinks.', 'Under that pyramid a king sleeps. Three sun lenses wake him.', 'The sand eels of the far dune have one. Beat them.', 'By the stone face and in our water, let your magic search.'] },
      { goal: 'Find the three sun lenses. Strike where something glints.' },
      { goal: 'Set the lenses over the door of the pyramid.' },
      { goal: 'Turn the mirrors so that the light finds its way.' },
      { goal: 'Face the King under the Sand.' },
      { goal: 'Go back to Orin.', say: ['Do you hear that? On the cloth of the tents!', 'A thousand years without rain. He only wanted it back for them.'] },
    ],
  },
  // Where the golden light stands, while the content is not there to say it better
  places: { 'mummy-lens': { x: -408, z: 262 }, 'mummy-mirrors': { x: -374, z: 252 }, 'mummy-king': { x: -365, z: 273 } },
};
const SECRETS = {
  'mummy-garden': {
    x: -385, z: 251, name: 'The dry garden', clue: 'Behind a golden crack in the pyramid something once grew.',
    text: 'I planted it for her. I watered it from my own cup until the cup was dry.', drawing: '<path d="M20 70 Q30 40 50 45 T80 20 M50 45 L52 80"/>', light: '#ffe9a8',
  },
  'mummy-face': {
    x: -405.5, z: 223, name: 'The mouth of the stone face', clue: 'A great face half under the sand keeps something in its mouth.',
    text: 'We carved him smiling, so that whoever comes after will not be afraid.', drawing: '<path d="M25 40 Q35 32 45 40 M55 40 Q65 32 75 40 M50 45 V62 M35 72 Q50 82 65 72"/>', light: '#aef0e0',
  },
};

export default {
  id: 'mummy-king', ...MIDDLE, r: DESERT.rim,
  content: () => import('./mummy-king-content.js'),
  level: [PYRAMID_GROUND, { ...COURT, edge: 14 }, { ...CAMP, edge: 12 }],
  // Going in: the grass turns yellow, then pale, then there is only sand.
  ground: [
    { r: 82, soft: 16, color: '#bdb95c' },
    { r: 72, soft: 14, color: '#d9bd6c' },
    { r: 58, soft: 14, color: '#e9b87a' },
    { x: -385, z: 225, r: 14, soft: 24, color: '#f2cb90' }, { x: -335, z: 285, r: 10, soft: 26, color: '#f2cb90' },
    { x: -395, z: 285, r: 8, soft: 22, color: '#d99d63' }, { x: -340, z: 248, r: 6, soft: 20, color: '#d99d63' },
  ],
  // Flowers and bushes stop first, trees get rare, and single dry tufts stay longest.
  grows: [
    { r: 74, soft: 16, small: 0, trees: 0.3 },
    { r: 62, soft: 16, trees: 0.04, stones: 0.4, grass: 0.12 },
    { r: 52, soft: 10, trees: 0, stones: 0.2, grass: 0 },
    // Nothing at all grows or lies in the pyramid and on the court before it.
    { x: PYRAMID_GROUND.x, z: PYRAMID_GROUND.z, r: PYRAMID_GROUND.r, soft: 3, trees: 0, stones: 0, grass: 0, small: 0 },
    { ...COURT, soft: 3, trees: 0, stones: 0, grass: 0, small: 0 },
  ],
  dunes: { r: 70, soft: 20, high: 2.4, wide: 27 },
  pond: { ...OASIS },
  dry: { r: 82 },
  path: [{ x: -302, z: 92 }, { x: -298, z: 160 }, { x: -318, z: 200 }, { x: -340, z: 210 }, { x: -365, z: 220 }, { x: -365, z: 236 }],
  quest: QUEST,
  gifts: [{ id: 'gold-scarab', name: 'The golden scarab', about: 'It flies with you, and grows bright near a lost page.', always: () => import('./golden-scarab.js') }],
  people: PEOPLE,
  secrets: SECRETS,
  air: { r: DESERT.rim, soft: 50, tint: '#ffbe7a', amount: 0.3, haze: 1, power: 1.05 },
};
