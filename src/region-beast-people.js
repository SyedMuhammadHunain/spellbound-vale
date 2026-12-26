// The country of the beast people in the southern hills. Data only, see region-list.js. What stands on it is in
// beast-content.js. The camp of the wolves, the grove of the foxes and the court of the old king are level ground.
// (sizes and heights are chosen so that each floor is level and the hill between them can still be walked up, and the dragon's
// resting place beside them stays flat)
const floor = (x, z, height, edge = 18) => ({ x, z, r: 13, edge, height });
const level = [floor(370, 180, 13), floor(300, 200, 30), floor(338, 237, 31, 16)]; // camp, grove, court

// Who stands where: Tuva by the gate, and the drum keeper in the camp
const people = {
  'beast-people-tuva': {
    name: 'Tuva, the young fox', at: { x: 347, z: 156 },
    chats: {
      any: ['The wolves keep the drums, the foxes keep the lanterns, and the old lion keeps the peace.', 'Do not stare at my tail. It does what it likes.'],
      night: ['At night the grove lights its lanterns. Sorrel says they remember names.'],
      thanks: ['You stood. All three said it. I have never heard Hesk say anything twice.'],
    },
  },
  'beast-people-marok': {
    name: 'Old Marok, who keeps the drums', at: { x: 377, z: 184 },
    chats: { any: ['A drum must be answered, little witch. That is the only law up here.', 'Hesk fights fair. She fights hard, but fair.'] },
  },
};

const STORY = {
  people,
  quest: {
    steps: [
      { talk: 'beast-people-tuva', feels: 'sad' }, { beat: 'hesk' }, { beat: 'sorrel' }, { beat: 'beast-people' }, { talk: 'beast-people-tuva', feels: 'happy' },
    ],
    words: {
      name: 'Three who stand',
      about: 'The old king will speak only with one who has stood before all three peoples.',
      waits: 'Three must see you stand: Hesk at the drums, Sorrel in the grove, then the king.',
      steps: [
        { goal: 'Somebody waits at the gate of three posts', say: [
          'You are the witch! Good. Nobody sees our king since the drums went quiet.',
          'He says: let the one who asks stand first. Before the wolf, before the fox, then before him.',
          'Hesk waits in the wolves\' camp, east of here. Do not bow. She hates that.',
        ] },
        { goal: 'Stand before Hesk in the camp of the wolves' },
        { goal: 'Stand before Sorrel in the grove of the red maples' },
        { goal: 'Stand before Odran, the Lion King, in his court' },
        { goal: 'Tell Tuva that the hills have answered', say: [
          'I heard it! Every hill! The pots jumped off the shelf.',
          'Tonight there is a feast, and you sit by the king. Come hungry.',
          'And take this: when you are nearly beaten, call, and one of us comes.',
        ] },
      ],
    },
    places: { hesk: { x: 368, z: 177 }, sorrel: { x: 300, z: 200 }, 'beast-people': { x: 338, z: 232 } },
  },
  secrets: {
    'beast-people-fire': { x: 376, z: 189, up: 1, name: 'The cold fire', clue: 'Where the wolves sit and nothing burns.', text: 'Under the ash lies a wooden bead, as in a warrior\'s braid.', light: '#8fb4ff', drawing: '<path d="M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9v6"/>' },
    'beast-people-screen': { x: 291, z: 209, up: 1.4, name: 'Behind the screens', clue: 'A painted moon has a back side.', text: 'Somebody small has painted a fox with three tails, and then crossed out two.', light: '#d99bff', drawing: '<path d="M4 18c6 2 12-2 12-9l4-4l-2 8c-1 7-9 9-14 5"/>' },
    'beast-people-drum': { x: 350, z: 245, up: 1.2, name: 'The Sun Drum', clue: 'Look behind what only the king may strike.', text: 'Carved in the frame: a lion, a wolf and a fox asleep in one heap.', light: '#ffd27a', drawing: '<path d="M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 2v3M12 19v3M2 12h3M19 12h3"/>' },
  },
};

export default {
  id: 'beast-people', x: 340, z: 210, r: 75,
  content: () => import('./beast-content.js'),
  ...STORY,
  gifts: [{ id: 'prides-call', name: "The Pride's Call", about: 'In a great fight, when you are nearly beaten, a friend springs in.', always: () => import('./prides-call.js') }],
  level,
  // and around where she is set down before the king (ARENAS.court.standAt in beast-places.js)
  clear: [...level.map(({ x, z, r }) => ({ x, z, r })), { x: 338, z: 219, r: 9 }],
  // bare floors under the paving, earth in the camp
  grows: [...level.map(({ x, z, r }) => ({ x, z, r: r + 0.5, soft: 2, trees: 0, stones: 0, grass: 0, small: 0 })), { x: 338, z: 219, r: 9, soft: 2, trees: 0, stones: 0 }],
  ground: ['#c2a074', '#c9c0b0', '#e0c08c'].map((color, i) => ({ x: level[i].x, z: level[i].z, r: level[i].r, soft: 3, color })),
};
