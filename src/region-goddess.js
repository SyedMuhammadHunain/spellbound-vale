// The temple in the clouds over the lake: the data of its region, see region-list.js. What stands and happens there is
// in goddess-content.js. (Data only, so it imports nothing.)
export const TEMPLE = { x: -95, z: -335, floor: 107 };
export const SHORE_AT = { x: -95, z: -386 };
const { PI, sin, cos } = Math;
const at = (angle, out, r, y = TEMPLE.floor) => ({ x: TEMPLE.x + sin(angle) * out, z: TEMPLE.z + cos(angle) * out, r, y });
const gardens = [PI / 2, -PI / 2, (5 * PI) / 6];

// What one can stand on up there, as round floors: the terrace, the steps to the south, the bridges and the gardens
export const FLOOR_DISCS = [
  at(0, 0, 22),
  ...Array.from({ length: 8 }, (_, i) => [-2, 0, 2].map((x) => ({ x: TEMPLE.x + x, z: TEMPLE.z + 21.9 + i, r: 1.9, y: TEMPLE.floor - 0.35 * (i + 1) }))).flat(),
  ...gardens.flatMap((angle) => [...[22.5, 23.8, 25.1, 26.4, 27.7].map((out) => at(angle, out, 1.4)), at(angle, 34, 6)]),
];

export default {
  id: 'goddess', x: -95, z: -352, r: 62,
  content: () => import('./goddess-content.js'),
  always: () => import('./goddess-afar.js'), // the glint over the lake, and her small sun at night
  floor: FLOOR_DISCS,
  gifts: [{ id: 'wings-of-dawn', name: 'Wings of Dawn', about: 'Press Q again while you leap, and small wings of light carry you a second time.', always: () => import('./wings-of-dawn.js') }],
  quest: {
    steps: [{ talk: 'maelis' }, { look: { x: 0, y: 0.9, z: 0.44 } }, { event: 'goddess-up' }, { talk: 'cael' }, { event: 'goddess-bowl', count: 3 }, { beat: 'goddess' }, { talk: 'aurelle' }, { talk: 'maelis', feels: 'happy' }],
    words: {
      name: 'The light above the lake',
      about: 'Something shines over the north lake, behind the clouds.',
      waits: 'Somebody flies kites on the shore of the north lake.',
      steps: [
        { goal: 'Find Maelis, who flies kites by the north lake.', say: ['See my kites? They show where the wind goes up.', 'Look high over the lake, and keep looking.'] },
        { goal: 'Look up over the lake until the clouds part.' },
        { goal: 'Step into the wind under the kites, and go up.' },
        { goal: 'Talk to the old man at the temple.', say: ['I am Cael. I sweep her floor. She lets nobody pass in the dark.', 'Light the three sun bowls in the gardens. Each one wakes in its own way.', 'Fire for one. Lift the fallen mirror for another. Win a fight for the third.'] },
        { goal: 'Light the three sun bowls in the gardens.' },
        { goal: 'Ask for the trial on the great golden sun.' },
        { goal: 'Sit a while with Aurelle on her steps.', say: ['You bore my light. Nobody has made me laugh in a long while.', 'Take these small wings. And tell Maelis the temple is open.'] },
        { goal: 'Go down and tell Maelis.', say: ['The temple is open? Then I shall need a longer string!'] },
      ],
    },
    places: { 'goddess-up': SHORE_AT, 'goddess-bowl': { x: TEMPLE.x, z: TEMPLE.z } },
  },
  people: {
    maelis: {
      name: 'Maelis, who flies kites', at: { x: -91, z: -389 },
      chats: { any: ['The wind here never tires.', 'The red kite is the clever one.'], night: ['At night the kites listen to the lake.'] },
      look: { body: 'womanRanger', tall: 1.02, broad: 0.96, skin: '#e3a678', hairColor: '#7a3c24', hair: 'plait', hat: ['kerchief', '#3f8fb0'],
        colors: { coat: '#e8a23c', shirt: '#fbf0dc', trousers: '#4a5a86', leather: '#7a5236', boots: '#5a4030' }, scarf: '#d8504a', face: { eyes: '#4a7fb0', lashes: true, mouth: 'grin', blush: 0.4 } },
    },
    cael: {
      name: 'Cael, keeper of the temple', at: { x: -89, z: -322 },
      chats: { any: ['Ninety steps I sweep. Well, eight. It feels like ninety.', 'She is proud, child. Proud is not wicked.'] },
      look: { body: 'manPeasant', tall: 0.95, broad: 0.95, stoop: 0.18, skin: '#f9c7a4', hairColor: '#f1efe9', hair: 'long', beard: 'long', tool: 'broom',
        colors: { coat: '#e8dcc0', shirt: '#fbf6ea', trousers: '#8a7a9a', leather: '#a8843c', boots: '#6a5240' }, head: { jaw: 0.34, nose: 1.6 }, face: { eyes: '#4f9fc8', old: true, lids: 0.5, brow: 1.8, brows: '#ffffff' } },
    },
    // She is drawn by the content, seated on her steps; this is only whom one talks to.
    aurelle: { name: 'Aurelle', at: { x: -95, z: -311 }, chats: { any: ['Sit. The morning is long up here.', 'Come when you like. My mirrors like your face.'] } },
  },
  secrets: {
    'goddess-bell': { x: -61, y: 95, z: -335, after: 'goddess-bell-rung', name: 'The bell under the garden', clue: 'It hangs where nobody sweeps', text: 'A page about a bell that called her to breakfast. She never once came on time.' },
    'goddess-statue': { x: -129, y: 108.2, z: -339, after: 'goddess-statue-mended', light: '#ffe9a6', name: 'The broken keeper', clue: 'A kind spell in a floating garden', text: 'The statue holds its own head again, and a page: “She sings when she thinks she is alone.”' },
  },
};
