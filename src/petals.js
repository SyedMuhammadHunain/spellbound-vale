// Petals that drift down under blossom trees near the player.
import * as THREE from 'three';
import { isDamaged } from './debris.js';

const SEEN = 40; // metres
const EVERY = 0.3; // seconds between two petals
const velocity = new THREE.Vector3();
const place = new THREE.Vector3();

// petals is a list of strokes, see effects.js.
export function createPetals(sites, petals) {
  const trees = sites.filter((site) => site.look === 'blossom');
  let wait = 0;
  return {
    update(dt, { x, z }) {
      wait -= dt;
      if (wait > 0) return;
      wait = EVERY;
      const near = trees.filter((tree) => Math.hypot(tree.x - x, tree.z - z) < SEEN);
      const tree = near[Math.floor(Math.random() * near.length)];
      if (!tree || (tree.isAwake && isDamaged(tree.structure))) return;
      const angle = Math.random() * Math.PI * 2;
      const out = Math.sqrt(Math.random()) * 2.4 * tree.size;
      place.set(tree.x + Math.cos(angle) * out, tree.y + (3 + Math.random()) * tree.size, tree.z + Math.sin(angle) * out);
      velocity.set((Math.random() - 0.5) * 0.4, -0.6 - Math.random() * 0.2, (Math.random() - 0.5) * 0.4);
      petals.add(place, velocity, 0.05 + Math.random() * 0.025, 5);
    },
  };
}
