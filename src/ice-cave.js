// A small cave of ice in the far north, open to the lake. It is built of pieces, like every building.
import { putTogether } from './building-parts.js';
import { groundHeight } from './ground.js';

const ICE = ['#bfe6f5', '#a9d9ee', '#d6f1fa', '#93cbe6'];
const RINGS = 5;
const WIDE = 3.4; // metres from the middle to the wall
const HIGH = 3.6;
const DOOR = 0.42; // radians to each side of the front

function build(b) {
  for (let ring = 0; ring < RINGS; ring++) {
    const [low, up] = [ring, ring + 1].map((r) => (r / RINGS) * (Math.PI / 2) * 0.9);
    const lean = (low + up) / 2;
    const radius = WIDE * Math.cos(lean);
    const high = HIGH * (Math.sin(up) - Math.sin(low)) + 0.16;
    const count = Math.max(6, Math.round((radius * 2 * Math.PI) / 1.5));
    for (let i = 0; i < count; i++) {
      const angle = ((i + (ring % 2) * 0.5) / count) * Math.PI * 2;
      const beside = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
      if (ring < 3 && beside < DOOR + (0.75 / radius)) continue; // the way in
      b.add('box', [Math.sin(angle) * radius, (HIGH * (Math.sin(low) + Math.sin(up))) / 2, Math.cos(angle) * radius],
        [((radius * 2 * Math.PI) / count) * 1.12, high * 1.12, 0.62 + ((i * 7 + ring) % 3) * 0.09], ICE[(i * 3 + ring) % ICE.length], { turn: [-lean * 0.75, angle, 0], layer: ring });
    }
  }
  b.add('box', [0, HIGH * 0.99, 0], [1.7, 0.5, 1.7], ICE[2], { turn: [0, 0.4, 0], layer: RINGS });
  // Icicles over the door, and crystals around the walls
  for (let i = 0; i < 5; i++) b.add('box', [(i - 2) * 0.36, 2.62 - (i % 2) * 0.1, WIDE * 0.86], [0.12, 0.5 + (i % 3) * 0.16, 0.12], ICE[2], { turn: [0, i, 0], layer: 3 });
  for (let i = 0; i < 9; i++) {
    const angle = 0.75 + (i / 8) * (Math.PI * 2 - 1.5);
    b.add('box', [Math.sin(angle) * (WIDE + 0.7), 0.5, Math.cos(angle) * (WIDE + 0.7)], [0.34, 1.3 + (i % 3) * 0.55, 0.34], ICE[i % 4], { turn: [Math.cos(angle) * 0.4, i, -Math.sin(angle) * 0.4], layer: 0 });
  }
}

export function iceCaveSites() {
  const site = { kind: 'iceCave', x: -42, z: -356, turn: -1.1, seed: 5, isBuilding: false, reach: 4.8, height: 4, build };
  site.y = groundHeight(site.x, site.z);
  site.create = () => putTogether(site);
  return [site];
}
