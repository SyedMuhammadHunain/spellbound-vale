import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, loosen } from '../src/debris.js';
import { flowAt, groundHeight, waterAt, waterHeight } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';

const box = (x, z) => createPiece({ shape: 'box', position: new THREE.Vector3(x, groundHeight(x, z) + 0.4, z), scale: new THREE.Vector3(0.6, 0.4, 0.5), color: '#888888' });

// A place in the river from which the water takes things a long way
function inRiver() {
  const goesOn = (x, z) => {
    for (let step = 0; step < 24; step++) {
      const flow = flowAt(x, z);
      if (!flow) return false;
      const speed = Math.hypot(flow.x, flow.z);
      [x, z] = [x + flow.x / speed, z + flow.z / speed];
    }
    return true;
  };
  for (let x = -200; x <= 200; x += 2) {
    for (let z = -200; z <= 200; z += 2) {
      const water = waterAt(x, z);
      if (water && goesOn(x, z) && waterHeight(water) - groundHeight(x, z) > 0.5) return new THREE.Vector3(x, waterHeight(water), z);
    }
  }
  throw new Error('no river found');
}

test('a piece that drifts down the river does not keep the rubble on land awake', () => {
  const trembling = box(0, 0);
  const drifting = createPiece({ shape: 'box', position: inRiver(), scale: new THREE.Vector3(0.6, 0.4, 0.5), color: '#888888', burns: true });
  const physics = createPhysics([{ kind: 'house', center: new THREE.Vector3(), pieces: [trembling, drifting] }]);
  for (const piece of [trembling, drifting]) {
    loosen(piece, new THREE.Vector3());
    piece.spin.set(0, 0, 0); // no chance in it
  }
  for (let i = 0; i < 60 * 8; i++) {
    // It only shivers on its place, so the engine would never let it sleep by itself.
    if (trembling.state === 'loose') trembling.velocity.set(i % 2 ? -0.03 : 0.03, 0, 0);
    physics.update(1 / 60);
  }
  assert.equal(trembling.state, 'resting');
  assert.equal(drifting.state, 'loose', 'the river still has it');
});
