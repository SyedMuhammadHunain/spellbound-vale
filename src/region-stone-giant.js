// The stone field north of the town where a hill breathes, as the region kit reads it. What stands there is in
// stone-giant-content.js. (Data only, so it imports nothing.)
const MIDDLE = { x: -30, z: 395 };
export const MARN_AT = { x: -8, z: 345 };
export const CHIPS = [{ x: -68, z: 368 }, { x: 16, z: 372 }, { x: -52, z: 433 }];
export const FACES = [{ x: -62, z: 338 }, { x: 24, z: 415 }, { x: -20, z: 452 }];

const LOOK = { body: 'womanRanger', tall: 1.02, broad: 1.05, skin: '#d9a07c', hairColor: '#cfc8bd', hair: 'plait', colors: { coat: '#8a6a3f', shirt: '#efe4cd', trousers: '#5c5348', leather: '#6b4630', boots: '#4a3526' }, face: { eyes: '#5d7f5a' } };

export default {
  id: 'stone-giant', ...MIDDLE, r: 80,
  content: () => import('./stone-giant-content.js'),
  level: [{ r: 46, edge: 12 }, { ...MARN_AT, r: 5, edge: 6 }],
  clear: [{ r: 34 }],
  ground: [{ r: 55, soft: 25, color: '#a9ad78' }],
  grows: [{ r: 55, soft: 15, trees: 0.1, stones: 1, grass: 0.6 }, { r: 30, soft: 8, trees: 0, stones: 0.4 }],
  // Beating him wins her his strength for good, see rewards.js
  gifts: [{ id: 'wardensGrip', name: 'Warden\'s Grip', about: 'With 3 she lifts great stones and boulders whole.', always: () => import('./wardens-grip.js') }],
  quest: {
    steps: [{ talk: 'stone-giant-marn', feels: 'sad' }, { event: 'stone-giant-chip', count: 3 }, { event: 'stone-giant-face', count: 3 }, { beat: 'stone-giant' }, { talk: 'stone-giant-marn', feels: 'happy' }],
    words: {
      name: 'The hill that breathes',
      about: 'Marn the shepherd\'s hut stands on a hill that was not there once. At night her cups shake.',
      waits: 'Marn waits by the stone field, far north of the town.',
      steps: [
        { goal: 'Talk to Marn', say: ['Do you feel that? In and out. The hill breathes, child.', 'At night my cups walk off the shelf, and red chips lie in the field.', 'Bring me three chips. Mind the stones that rattle.'] },
        { goal: 'Find three red chips' },
        { goal: 'Look into three stone faces' },
        { goal: 'Climb the goat path to the hut' },
        { goal: 'Tell Marn', say: ['So he was a warden, and tired. Let him sleep.', 'I will plant flowers on him. His strength is yours now.'] },
      ],
      places: Object.fromEntries([['stone-giant-chip', CHIPS[0]], ['stone-giant-face', FACES[0]]]),
    },
  },
  people: { 'stone-giant-marn': { name: 'Marn, the shepherd', at: MARN_AT, chats: { any: ['My goats will not go up there any more.', 'Hills do not snore. This one does.'], night: ['Listen. There it goes again.'] }, look: LOOK } },
  secrets: {
    'stone-giant-page': { x: MIDDLE.x + 24, z: MIDDLE.z - 34, name: 'A page from under Marn\'s floor', clue: 'Below the goat path, among the stones.', text: 'The first warden stood here so long that grass took him for land.' },
    'stone-giant-mouth': { x: FACES[2].x + 3, z: FACES[2].z, name: 'What the stone mouth kept', clue: 'The farthest stone face.', text: 'He asked for one thing only: that somebody wake him gently. Nobody remembered how.' },
  },
};
