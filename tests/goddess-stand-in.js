// Aurelle run by the shared rules of bosses (boss.js), without a world: for the tests.
import * as THREE from 'three';
import { createBoss } from '../src/boss.js';
import { AURELLE } from '../src/goddess.js';

export function createStandIn({ fight, floorAt = null, random = Math.random, tell = () => {}, minions = () => 0 }) {
  const arena = { ...AURELLE.arena, middle: new THREE.Vector3(AURELLE.arena.middle.x, AURELLE.arena.middle.y, AURELLE.arena.middle.z) };
  const b = createBoss(AURELLE, { fight, arena, floorAt, random, minions, tell: (what, more) => tell(what, more, b) });
  b.at.z -= 8;
  b.facing = Math.PI;
  return b;
}
