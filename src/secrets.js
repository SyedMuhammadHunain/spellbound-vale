// Twelve lost pages of her book, hidden in the world. Each gives a drawing, some a new colour for the light of her wand.
import { GLADE } from './dark-places.js';
import { groundHeight, waterAt, waterHeight } from './ground.js';
import { FALL } from './mountains.js';
import { REGIONS } from './region-list.js';

const TAKES = 2.7; // metres
const above = (x, z, up = 1.1) => ({ x, y: groundHeight(x, z) + up, z });

// Where the page of the broken tower of the black castle lies: [x, z]
const TOWER = [231, -387];

// light: the colour that comes with it. after: it is not there before this has happened
export const SECRETS = {
  pond: above(3, -11, 0.7),
  waterfall: { ...above(FALL.x(97.6), FALL.z(97.6), 1.4), light: '#59d8ff' },
  mountain: { ...above(120.4, 322), light: '#ffd75e' },
  lake: { ...above(-150, 215, 0.6), light: '#ff8fc0' },
  ice: { ...above(-42, -356), light: '#c8f4ff' },
  bridge: { x: 188.7, y: 0, z: -28.3 }, // its height is set below
  bell: above(158, -11.5, 18.4),
  scarecrow: above(262.9, -10.4),
  ruin: above(340, -73),
  chapel: { ...above(-271, -278.6), light: '#8dff9e' },
  glade: { ...above(GLADE.x, GLADE.z), after: 'glade', light: '#eef2ff' }, // the white deer has led to it, see white-deer.js
  tower: above(...TOWER),
};
SECRETS.bridge.y = waterHeight(waterAt(SECRETS.bridge.x, SECRETS.bridge.z)) + 0.75;
// The pages of the regions, see region-list.js
for (const { secrets = {} } of REGIONS) {
  for (const [id, { x, y, z, up, light, after, drawing }] of Object.entries(secrets)) SECRETS[id] = { ...(y === undefined ? above(x, z, up) : { x, y, z }), light, after, drawing };
}

// quests: keeps what is found. onFind(id)
export function createSecrets(quests, onFind) {
  const isFound = (id) => quests.story.secrets.includes(id);
  const isHidden = (id) => Boolean(SECRETS[id].after) && quests.haveOf(SECRETS[id].after).length === 0;
  return {
    isFound, isHidden,
    update(feet) {
      for (const [id, { x, y, z }] of Object.entries(SECRETS)) {
        if (Math.hypot(x - feet.x, z - feet.z) > TAKES || y < feet.y - 0.9 || y > feet.y + 3 || isFound(id) || isHidden(id)) continue;
        quests.find(id);
        onFind(id);
      }
    },
  };
}
