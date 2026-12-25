// The dragons' region: the big mountain. Its good dragons are seen over the whole land, so they are kept always.
export default {
  id: 'dragons', x: 130, z: 330, r: 60,
  always: () => import('./dragons-always.js'),
  clear: [{ x: 130, z: 330, r: 24 }], // the wide top stays free for Vorrak
};
