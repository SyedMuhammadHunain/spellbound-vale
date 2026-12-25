// A crowd on flat ground, for the tests of the goblins
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { createGoblins } from '../src/goblin-crowd.js';

const DT = 1 / 60;
export const her = (x = 0, z = 0) => ({ feet: new THREE.Vector3(x, 0, z), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) });
export function crowdAt({ walls = [], homes, fight = createFight(), random, count } = {}) {
  let n = 0;
  const dice = random ?? (() => (n = (n * 9301 + 49297) % 233280) / 233280);
  const crowd = createGoblins({ places: { middle: new THREE.Vector3(), radius: 60, walls, homes, water: { x: 20, z: 20 } }, fight, floorAt: () => 0, random: dice, count });
  const run = (seconds, at = her(), each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      fight.update(DT);
      crowd.update(DT, at);
      each(crowd);
    }
  };
  return { crowd, fight, run };
}
