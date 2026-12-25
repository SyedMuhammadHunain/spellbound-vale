// Where everything in the great dark forest is. Each place stands here only, for the trees, the castle, the creatures and the story.
import { CASTLE } from './ground.js';

export { CASTLE };
export const DARK = { x: 235, z: -320, r: 115 }; // the forest itself, as in REGIONS of ground.js
// The way from its edge to the gate. Between two points it is straight, and w metres wide.
export const WAY = [[196, -246], [203, -272], [226, -292], [246, -306], [255, -322]].map(([x, z]) => ({ x, z, w: 3.4 }));
export const HOLLOW = { x: 196, z: -276, r: 3 }; // the hollow tree in which Rolf sits
// The three purple flames, and what puts each of them out
export const FLAMES = {
  ice: { x: 178, z: -306, r: 9 },
  wind: { x: 292, z: -290, r: 9 },
  fight: { x: 208, z: -330, r: 14 },
};
export const GLADE = { x: 168, z: -350, r: 12 }; // the hidden one, to which the white deer leads
// Where creatures sleep beside the way: they wake when she comes nearer than wakes
export const GROUPS = [
  { x: 214, z: -291, r: 13, wakes: 11, kinds: ['wolf', 'wolf'] },
  { x: 280, z: -304, r: 13, wakes: 11, kinds: ['ghost', 'ghost', 'wolf'] },
  { x: 236, z: -312, r: 13, wakes: 9, kinds: ['knight'] },
];
// One sees the creatures: whether something whose crown begins crownFrom metres over the ground may stand at x, z.
const OPEN = { within: 7, lowest: 5 }; // metres round the middle of a group
export const keepsClear = (x, z, crownFrom) => crownFrom >= OPEN.lowest || GROUPS.every((g) => Math.hypot(g.x - x, g.z - z) >= OPEN.within);
// Where she stands up again after a lost fight: the last of these that she has reached
export const QUIET = [{ x: 196, z: -246 }, { x: 203, z: -272 }, { x: 255, z: -322 }];
// The castle, from the gate to the throne. The hall is 22 m wide (x) and 26 m long (z); its doors look to the yard.
export const GATE = { x: 255, z: -334 };
export const HALL = { x: 255, z: -382, wide: 22, long: 26, doors: { x: 255, z: -369 }, throne: { x: 255, z: -392 } };
