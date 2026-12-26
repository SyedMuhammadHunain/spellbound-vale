// The land of the Goblin King: Clatterburg in the west. Data only, see region-list.js of the kit; all heavy
// things are in goblin-content.js. The quest "Give it back" and the secrets are not here yet.
import * as THREE from 'three';

const X = -390;
const Z = -110;

// What is seen from far away: the great wheel of the gate, banners on long poles and smoke from bent pipes
function far({ createPaint }) {
  const group = new THREE.Group();
  const paint = (color) => createPaint({ color });
  const add = (geometry, color, x, y, z, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, paint(color));
    mesh.position.set(X + x, y, Z + z);
    mesh.rotation.y = turn;
    group.add(mesh);
  };
  add(new THREE.TorusGeometry(2.3, 0.3, 5, 14), '#b9513f', 37.8, 4.7, 0, Math.PI / 2);
  const poles = [[36, 8], [21, 31], [-22, 31], [-37, -6], [-10, -36], [25, -28]];
  poles.forEach(([x, z], i) => {
    add(new THREE.CylinderGeometry(0.14, 0.2, 13, 5), '#6b4128', x, 2.5, z);
    add(new THREE.BoxGeometry(0.1, 2, 2.6), ['#d2543c', '#e8b13a', '#7a4f9c', '#2f8f8f'][i % 4], x, 7.8, z + 1.4);
  });
  const smoke = new THREE.IcosahedronGeometry(1, 1);
  for (const [x, z] of [[18, -22], [-13, 24], [30, 15]]) {
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(smoke, paint('#d9d4e0'));
      puff.position.set(X + x + i * 0.7, 3 + i * 1.5, Z + z);
      puff.scale.setScalar(0.5 + i * 0.28);
      group.add(puff);
    }
  }
  return group;
}

export default {
  id: 'goblin-king', x: X, z: Z, r: 70,
  content: () => import('./goblin-content.js'),
  level: [{ r: 56, edge: 22, height: -4 }],
  ground: [{ r: 40, soft: 16, color: '#b98f62' }],
  grows: [{ r: 40, soft: 18, trees: 0, stones: 0.2, grass: 0.25, small: 0.25 }],
  air: { r: 45, soft: 60, tint: '#ffc98a', amount: 0.14 },
  far,
  quest: {
    steps: [
      { talk: 'goblin-king-nell', feels: 'sad' },
      { event: 'goblin-king-thing', count: 3 },
      { talk: 'goblin-king-snib', feels: 'sad' },
      { event: 'goblin-king-drum', count: 3 },
      { near: { x: -407, z: -110, r: 9 } },
      { beat: 'goblin-king' },
      { talk: 'goblin-king-nell', feels: 'happy' },
    ],
    words: {
      name: 'Give it back',
      about: 'The goblins of Clatterburg have carried off a tinker\'s cart, and much more.',
      waits: 'Somebody camps east of the goblin town and shakes her fist at it.',
      steps: [
        { goal: 'Talk to Nell, east of the goblin town', say: ['My cart! My kettle, my tools, my good wheel. Over that wall they went, singing.', 'Three of my things lie near: up a tower, under the great gate, and in a catapult.', 'Would you fetch them?'] },
        { goal: 'Find Nell\'s things: a tower, the gate, a catapult' },
        { goal: 'Talk to Snib, the old cook inside the gate', say: ['I cooked for that King nineteen years. Nineteen years of porridge. Not one thank you.', 'His war drums make them brave. Strike all three great drums with your magic.', 'Then half of them will remember they have something else to do.'] },
        { goal: 'Quiet the three war drums' },
        { goal: 'Go through the town, to the yard behind the market' },
        { goal: 'Beat King Gobbo the Magnificent' },
        { goal: 'Take the cart wheel back to Nell', say: ['My wheel! And the whole town waving behind you. What did you do to them?', 'Queen? If they ask, say you are busy. And see their market; Snib runs it now.'] },
      ],
    },
  },
  people: {
    'goblin-king-nell': {
      name: 'Nell, a travelling tinker', at: { x: -344, z: -103 },
      chats: { any: ['Count your spoons before you go in there.', 'A goblin will take anything that is not nailed down. Then he takes the nails.'], night: ['They drum all night. I have not slept since Tuesday.'] },
      look: { body: 'womanPeasant', tall: 1.0, broad: 1.02, skin: '#d59a6c', hairColor: '#8a4a2a', hair: 'plait', hat: ['kerchief', '#2f8a8a'], colors: ['#c0663a', '#f0dcb0', '#4d5c7a', '#7a4a34', '#5a4434'], skirt: ['#3f7f78', 0.7, '#e8c878'], face: { eyes: '#6a5030', lashes: true, mouth: 'smile', freckles: true } },
    },
    'goblin-king-snib': {
      name: 'Snib, the old cook', at: { x: -363, z: -113.4 },
      chats: { any: ['Porridge. Always porridge. He likes it in the catapult too.', 'Mind the mud. Some of it is supper.'] },
      look: { body: 'manPeasant', tall: 0.68, broad: 1.1, belly: 0.8, stoop: 0.2, skin: '#8fbf4d', hairColor: '#e8e4d8', hair: 'messy', hat: ['toque', '#fffaf0'], colors: ['#8a4e8c', '#f0dcb0', '#5a4668', '#6a4a38', '#4f3a30'], apron: ['#fff8ea', 0.5, true], head: { nose: 2, wide: 1.1, jaw: 0.3 }, face: { eyes: '#4a6a2a', brow: 1.8, mouth: 'flat', old: true } },
    },
  },
  gifts: [{ id: 'goblin-market', name: 'The Goblin Market', about: 'New colours for your hat and broom, and a goblin drum. Ask at the market in Clatterburg.', always: () => import('./goblin-gift.js') }],
  secrets: {
    'goblin-king-lost': { x: -403, z: -101, up: 1.1, light: '#ffd27a', name: 'The room of lost things', clue: 'What goes missing in the whole land ends up behind a goblin\'s market.', text: 'Left boots, odd spoons, one key. On a label: "From the lady behind the mountains. Do not polish."', drawing: '<path d="M20 70h60M28 70V40l22-16 22 16v30M42 70V52h16v18"/>' },
    'goblin-king-drum': { x: -351.3, z: -102.3, up: 1.1, light: '#ff9a5a', name: 'The old drum', clue: 'By a tower at the gate stands a drum that nobody beats any more. Beat it three times.', text: 'Whoever strikes it thrice makes every goblin dance, even the cross ones. Especially the cross ones.', drawing: '<path d="M30 35h40v32H30zM30 35l40 32M70 35L30 67M22 22l20 18M78 22L58 40"/>' },
  },
};
