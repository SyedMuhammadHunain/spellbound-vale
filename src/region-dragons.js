// The dragons' region: the big mountain, and the story "The sky is afraid". Data only; its content is in
// dragons-always.js (its good dragons are seen over the whole land, so they are kept always).
export const PLACES = {
  ysolde: { x: 116, z: 188 }, // where the path to the mountain begins
  scales: { lake: { x: -150, z: 255 }, hill: { x: 304, z: 237 }, falls: { x: 143.7, z: 230 } },
  path: { x: 126, z: 284, r: 10 },
  nim: { x: 129, z: 294 },
  garden: { x: 13, z: -15 }, // where Nim sleeps afterwards
  moss: { x: 186, z: 249 },
  nest: { x: 72, z: -402 },
};

export default {
  id: 'dragons', x: 130, z: 330, r: 60,
  always: () => import('./dragons-always.js'),
  clear: [
    { x: 130, z: 330, r: 24 }, // the wide top stays free for Vorrak
    { ...PLACES.moss, r: 11 }, { ...PLACES.nest, r: 7 }, { ...PLACES.ysolde, r: 4 }, { ...PLACES.nim, r: 4 },
  ],
  quest: {
    steps: [
      { talk: 'dragons-ysolde', feels: 'sad' },
      { event: 'dragons-scale', count: 3 },
      { near: PLACES.path },
      { event: 'dragons-nim' },
      { beat: 'dragons' },
      { talk: 'dragons-ysolde', feels: 'happy' },
    ],
    places: { 'dragons-scale': PLACES.scales.lake, 'dragons-nim': PLACES.nim },
    words: {
      name: 'The sky is afraid',
      about: 'The dragons will not come down. Ysolde, who watches them, waits where the mountain path begins.',
      waits: 'The dragons are uneasy. Come to me when you have a little time.',
      steps: [
        { goal: 'Speak to Ysolde at the foot of the mountain', say: [
          'Thirty years I have watched them. Never\nhave they been so afraid to land.',
          'Something up there tears at them. Three\nscales have fallen. Will you find them?',
          'By the lake, on the far hill, and behind\nthe falls. A golden one will circle there.',
        ] },
        { goal: 'Find the three torn scales' },
        { goal: 'Climb the mountain path' },
        { goal: 'Calm the little dragon with Heal' },
        { goal: 'Wake the Storm Wyrm on the top of the mountain' },
        { goal: 'Tell Ysolde', say: [
          'Look up. They are dancing again.\nI have not seen that since spring.',
          'They will not forget it. Take your broom\nand see who comes to fly with you.',
        ] },
      ],
    },
  },
  people: {
    'dragons-ysolde': {
      name: 'Ysolde, who watches the dragons',
      at: PLACES.ysolde,
      chats: {
        any: ['The gold one likes the hills. The snow\none only comes down when it is quiet.', 'Stroke a resting one on the nose.\nSlowly. They remember who was gentle.'],
        night: ['At night you hear them breathing.\nListen by the lake.'],
        thanks: ['The sky is wide again.\nThat was your doing.'],
      },
      look: {
        body: 'womanRanger', tall: 1.06, broad: 0.96, skin: '#e3a678', hairColor: '#8a8f9c', hair: 'plait', hat: ['floppy', '#4f5f86', '#e8c060'],
        colors: { coat: '#54708f', shirt: '#efe2c4', trousers: '#4a4452', leather: '#8a6038', boots: '#4a3830' }, skirt: ['#48627f', 0.86, '#c9a24a'],
        scarf: '#d8704a', head: { jaw: 0.3, nose: 1.15 }, face: { eyes: '#4a7aa0', brow: 1.3, eye: 1.05, lashes: true, mouth: 'smile' },
      },
    },
  },
  secrets: {
    'dragons-moss': {
      x: 178, z: 246, name: 'The old ridge', clue: 'Some rocks breathe. Be kind to one, and be kind again.',
      text: 'He was young when the mountain was.\nHe opens one eye for those who heal.', light: '#a8e070', after: 'dragons-moss-woke',
      drawing: '<path d="M8 70 C25 40 40 58 52 44 C64 30 76 46 92 66 M20 66 q8 -8 16 0 M58 52 q7 -6 13 1"/>',
    },
    'dragons-eggs': {
      x: 75, z: -398, name: 'Three golden eggs', clue: 'Where no path goes, something shines on a high rock.',
      text: 'Their mother let you look.\nShe does not let many.', light: '#ffc850',
      drawing: '<path d="M22 62 a10 14 0 1 0 20 0 a10 14 0 1 0 -20 0 M44 56 a10 15 0 1 0 20 0 a10 15 0 1 0 -20 0 M64 64 a9 13 0 1 0 18 0 a9 13 0 1 0 -18 0 M12 78 q38 12 78 0"/>',
    },
  },
  gifts: [{ id: 'dragon-friend', name: 'Dragon friend', about: 'When you take your broom, two dragons fly beside you.', always: () => import('./dragon-friend.js') }],
};
