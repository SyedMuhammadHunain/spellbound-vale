// The Pride's Call, the gift of the lion king: in any boss fight, when she is nearly beaten, a wolf of his springs in.
// Once in each fight; see bosses.addHelper in boss-world.js.
import * as THREE from 'three';
import { createBeastShape, loadBeast } from './beast-shape.js';

const CALL = { below: 0.3, hits: 45 }; // at this share of her life, so hard
const LEAPS = 1.6; // seconds the friend is seen

export default function gift(kit, load = loadBeast) {
  let file = null;
  Promise.resolve(load()).then((made) => (file = made)).catch((error) => console.warn('The friend could not be loaded:', error));
  let friend = null; // { from, to, age }
  let shape = null;
  kit.bosses.addHelper({
    ...CALL,
    come(feet, b) {
      kit.say('Hesk springs in beside you!', 2.5);
      friend = { from: feet.clone().add(new THREE.Vector3(1.6, 0, 0)), to: b.at.clone(), age: 0 };
    },
  });
  return {
    update(dt) {
      if (!friend || !file) return;
      friend.age += dt;
      shape ??= createBeastShape(kit.scene, file, 'hesk');
      const t = Math.min(1, friend.age / (LEAPS * 0.7));
      const at = friend.from.clone().lerp(friend.to, t * 0.8);
      at.y += Math.sin(t * Math.PI) * 2.2;
      shape.update(dt, { at, facing: Math.atan2(friend.from.x - friend.to.x, friend.from.z - friend.to.z), clip: t < 1 ? 'jump' : 'attack', time: friend.age });
      if (friend.age <= LEAPS) return;
      kit.effects.burst(at.setY(at.y + 1), '#ffd27a', 24, 4, 0.2, 0.6, 1);
      shape.dispose();
      shape = friend = null;
    },
  };
}
