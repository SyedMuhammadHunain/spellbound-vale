const LOOK = { body: 'womanRanger', tall: 1, broad: 1, skin: '#f9c7a4', hairColor: '#7a4a2c', hair: 'plait', colors: { coat: '#3f7f78', shirt: '#fbf0dc', trousers: '#5a4a48', leather: '#8a4a3a', boots: '#6a4434' }, face: { eyes: '#4f9fc8' } };
// A region only for tests and browser scripts. It is never in the game.
export default {
  id: 'test-land', x: 120, z: 150, r: 60,
  content: () => import('./region-test-content.js'),
  level: [{ r: 22, edge: 12 }, { x: 160, z: 150, r: 6 }],
  clear: [{ x: 120, z: 190, r: 10 }],
  ground: [{ r: 55, soft: 15, color: '#e2cf95' }],
  grows: [{ r: 55, soft: 15, trees: 0, stones: 0.3, grass: 0, small: 0 }, { x: 160, z: 150, r: 8, soft: 4, grass: 1 }],
  dunes: { r: 50, soft: 20, high: 2.5, wide: 24 },
  pond: { x: 160, z: 150, r: 3 },
  dry: { r: 45 },
  floor: [{ x: 120, z: 150, r: 12, y: 60 }],
  air: { soft: 40, tint: '#ff9060', amount: 0.4, haze: 1.3 },
  quest: {
    steps: [{ talk: 'testwen', feels: 'sad' }, { event: 'test-stone', count: 2 }, { beat: 'test-land' }, { talk: 'testwen', feels: 'happy' }],
    words: { name: 'The test land', about: 'Only a test.', waits: 'Go on.', steps: [{ goal: 'Talk', say: ['Two stones, please.'] }, { goal: 'Stones' }, { goal: 'Beat it' }, { goal: 'Tell', say: ['Good.'] }] },
    places: { 'test-stone': { x: 130, z: 150 } },
  },
  people: { testwen: { name: 'Wen, who tests', at: { x: 112, z: 150 }, chats: { any: ['Hm.', 'Ha.'] }, look: LOOK } },
  secrets: { 'test-page': { x: 120, z: 190, name: 'A page', clue: 'Here', text: 'Text.' } },
};
