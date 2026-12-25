// The good dragons, over the whole land and at all times: their life (dragon-sky.js) and their looks (dragon-view.js).
// See region-loader.js for what a region's content is given and gives back.
import * as THREE from 'three';
import { createDragonSky } from './dragon-sky.js';
import { createLair } from './dragon-lair.js';
import { createDragonView } from './dragon-view.js';

export const STROKE_WORDS = 'Stroke the dragon';

export function build(kit) {
  // the kit takes what it was given back out of the world by itself
  const view = createDragonView({ add: (...meshes) => meshes.forEach((mesh) => kit.add(mesh)), remove() {} });
  const sky = createDragonSky({ nosePlace: (dragon) => view.placeOf(dragon, 'nose', new THREE.Vector3()) });
  const lair = createLair((...meshes) => meshes.forEach((mesh) => kit.add(mesh)));
  let time = 0;
  return {
    update(dt, { feet, camera }) {
      lair.update((time += dt));
      const { player } = kit;
      sky.update(dt, { place: feet, yaw: player.yaw, isFlying: player.flightMode !== 'walk' });
      view.draw(sky.dragons, camera.position);
    },
    // the kit does not say which spell it was; a blast startles them, anything gentle makes them dance
    hear(point, radius, isBlast) { sky.magic(point, isBlast ? 'fireball' : 'heal'); },
    things: [{ isNear: (feet) => Boolean(sky.strokable(feet)), use: () => sky.stroke(kit.player.feet), words: STROKE_WORDS }],
    dispose: () => view.dispose(),
  };
}
