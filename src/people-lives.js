// Who lives where, and what they do all day. Only data; how they behave is in people.js.
import { VILLAGES } from './ground.js';
import { TOWN } from './town.js';

export const AREAS = { ...VILLAGES, town: TOWN };

// home: the middle of the house, anywhere within it. spots: where they work, one after the other:
// [x, z, what they look at, what they do, seconds]. In the villages places are metres from its middle, as in villages.js.
// first: where somebody waits who has a quest to give. isAwake: stays out at night too. For what they do see DOES in people.js.
export const LIVES = {
  pim: { area: 'town', home: [146.4, -44], first: [164.6, -18.6, [158, -11.5], 'despair'], spots: [[156.2, -46.6, [160, -43], 'sell', 26], [160.6, -45.4, [162, -41.5], 'stand', 10], [164.6, -18.6, [158, -11.5], 'think', 12]] },
  berta: { area: 'town', home: [150.6, -34], spots: [[154.4, -37.6, [157, -39.5], 'knead', 24], [156.6, -38.4, [162, -41.5], 'stand', 10], [165.4, -45, [167, -46.4], 'talk', 12]] },
  tomlin: { area: 'town', home: [164, -54.6], spots: [[160.2, -51.6, [157, -48], 'stand', 14], [158.6, -57.4, [159.6, -60], 'carry', 16], [160, -48.6, [160.6, -56.2], 'think', 9]] },
  hilda: { area: 'town', home: [174.8, -34], spots: [[170.6, -36.6, [172.4, -35], 'hammer', 30], [169.6, -32, [165, -36], 'stand', 9], [170.9, -27.4, [173.6, -28.4], 'fix', 14]] },
  edwin: { area: 'town', home: [171.6, -13.4], first: [174.4, -18.4, [174.4, -30], 'sit'], spots: [[174.4, -18.4, [174.4, -30], 'sit', 60], [167.4, -19.8, [160, -30], 'stand', 14]] },
  bram: { area: 'town', home: [148.5, -10.4], isAwake: true, spots: [[143.4, -18.2, [130, -12], 'guard', 34], [151.4, -20.2, [160, -21], 'guard', 14], [159.6, -22.4, [160, -30], 'guard', 14]] },
  osk: { area: 'town', home: [173, -43.7], spots: [[182.6, -24.2, [188, -28], 'hammer', 26], [180.4, -26.8, [186, -29], 'fix', 20], [178.8, -23.4, [188, -28], 'think', 9]] },
  nella: { area: 'town', home: [171.6, -13.4], spots: [[169.4, -18.8, [168, -21], 'sweep', 26], [172.8, -21, [174.4, -18.4], 'sweep', 14], [161.2, -38.4, [162, -41.5], 'stand', 9]] },
  lise: { area: 'town', home: [150.4, -58], spots: [[154.8, -57.6, [152, -59], 'work', 24], [157.6, -49.6, [156.6, -49.2], 'talk', 12], [159.2, -43, [162, -41.5], 'stand', 12]] },
  ivo: { area: 'town', home: [153, 5.6], spots: [[155.2, 1.4, [153, 3], 'work', 24], [161.4, -4.6, [163, -1.5], 'stand', 10], [161.4, -9.7, [158, -11.5], 'think', 9]] },

  greta: { area: 'farm', home: [-9, -12], spots: [[3.6, 14.6, [-2, 18], 'rake', 26], [-8.4, 15.6, [-3, 18], 'rake', 18], [-1, 5, [3, 3], 'stand', 10]] },
  hob: { area: 'farm', home: [11, -11], spots: [[-6.4, 8, [-4.5, 9.5], 'carry', 18], [-9.8, 11, [-7, 12.2], 'carry', 18], [4.6, -4, [6, -6], 'fix', 16], [4.6, -10, [2, -8], 'stand', 9]] },
  milla: { area: 'farm', home: [15, 7], spots: [[-3.6, 1.2, [0, 5], 'sell', 34], [2, 0.4, [4.5, 3], 'talk', 12]] },

  sanna: { area: 'lake', home: [-4, 12], first: [-8.8, 3.6, [-30, 4], 'think'], spots: [[-8.8, 3.6, [-30, 4], 'think', 24], [-7.6, 1.8, [-9.4, 1], 'work', 16], [2.6, 3.4, [5, 1], 'stand', 9]] },
  jorrit: { area: 'lake', home: [-2, -11], spots: [[-11.4, 7.8, [-24, 9], 'fish', 46], [-4.2, -1.6, [-6, -3.5], 'work', 14]] },
  tove: { area: 'lake', home: [-2, -11], spots: [[-4.6, -6, [-2.5, -4.2], 'work', 22], [2.4, -8.6, [-2, -11], 'fix', 16], [1.6, 4.8, [5, 1], 'stand', 9]] },

  rurik: { area: 'forest', home: [-14, -7], spots: [[-10.6, 2.6, [-13, 1.8], 'chop', 26], [6.6, -7, [4.5, -9], 'chop', 18], [3.6, 3.4, [1.5, 1], 'stand', 9]] },
  fenna: { area: 'forest', home: [10, -13], spots: [[-7.6, 5.4, [-9, 6], 'gather', 18], [11, 0.6, [12.4, 1], 'gather', 18], [0, -3.4, [1.5, 1], 'think', 10]] },

  anselm: { area: 'hill', home: [-9, -10.5], spots: [[-4.2, -6.4, [0, 0], 'stand', 20], [3.4, 3, [0, 0], 'talk', 12], [-2.6, 5.8, [-20, -10], 'think', 14]] },
  dorte: { area: 'hill', home: [12, 12], spots: [[6.6, 10.6, [7, 13.6], 'carry', 20], [3.2, -3.6, [1, -1], 'talk', 12], [9.6, 3, [12, 12], 'stand', 12]] },
};
for (const life of Object.values(LIVES)) {
  if (life.area === 'town') continue;
  const { x, z } = AREAS[life.area];
  const move = ([dx, dz, see, ...more]) => [x + dx, z + dz, [x + see[0], z + see[1]], ...more];
  life.home = [x + life.home[0], z + life.home[1]];
  life.spots = life.spots.map(move);
  if (life.first) life.first = move(life.first);
}
