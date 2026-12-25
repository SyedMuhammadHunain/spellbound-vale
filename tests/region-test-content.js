// What stands in the test land, see region-test.js: a ring of huts, a few posts, a light, and somebody who talks.
import * as THREE from 'three';
import { createPiece } from '../src/debris.js';
import { floorAt, groundHeight } from '../src/ground.js';

const HUTS = 12;
const COLORS = ['#d9743a', '#3f9f98', '#c98a2c', '#8a5bc4'];

// A small tower of blocks with a pointed roof
function hut(x, z, color) {
  const y = groundHeight(x, z);
  const create = () => {
    const piece = (shape, dx, dy, dz, scale, paint) => createPiece({ shape, position: new THREE.Vector3(x + dx, y + dy, z + dz), scale: new THREE.Vector3(...scale), color: paint });
    const pieces = [];
    for (let level = 0; level < 3; level++) {
      for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) pieces.push(piece('box', dx, 0.6 + level * 1.2, dz, [1.2, 1.2, 1.2], level % 2 ? '#f6ead0' : '#e8d8bc'));
    }
    pieces.push(piece('box', 0, 3.9, 0, [3, 0.6, 3], color));
    return { kind: 'house', center: new THREE.Vector3(x, y + 2, z), pieces, site: { x, z, r: 2 } };
  };
  return { x, y, z, reach: 2, height: 5, isBuilding: true, create };
}

export function* build(kit) {
  const { x, z } = kit.region;
  kit.sites(Array.from({ length: HUTS }, (_, i) => hut(x + Math.sin(i / HUTS * 6.28) * 30, z + Math.cos(i / HUTS * 6.28) * 30, COLORS[i % 4])));
  yield;
  const light = kit.add(new THREE.Mesh(new THREE.OctahedronGeometry(1.5), new THREE.MeshBasicMaterial({ color: '#ffe27a' })));
  light.position.set(x, groundHeight(x, z) + 7, z);
  const wen = kit.person({ id: 'testwen', x: x - 8, y: groundHeight(x - 8, z), z });
  const heard = [];
  return {
    update(dt) { light.rotation.y += dt; wen.y = floorAt(wen.x, wen.z, wen.y); },
    hear: (point) => heard.push(point),
    placeOf: (event) => (event === 'test-stone' ? { x: x + 5, z } : null),
    things: [{ isNear: (feet) => Math.hypot(feet.x - x, feet.z - z) < 3, use: () => kit.quests.happened('test-stone', 'light'), words: 'E: touch the light' }],
    heard,
  };
}
