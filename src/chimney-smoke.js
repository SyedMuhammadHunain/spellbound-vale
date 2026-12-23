// Thin smoke from the chimneys of the villages, until the chimney is broken.
import * as THREE from 'three';

const SEEN = 170; // metres
const EVERY = 0.3; // seconds between two puffs
const velocity = new THREE.Vector3();
const place = new THREE.Vector3();

// smoke is one of the particle lists of effects.js. sites with smokes: true have a chimney.
export function createChimneySmoke(sites, smoke) {
  const chimneys = sites.filter((site) => site.smokes).map((site) => ({ site, wait: Math.random() * EVERY, top: null, index: 0 }));

  function look(chimney) {
    const { pieces } = chimney.site.create();
    chimney.index = pieces.findIndex((p) => p.isChimneyTop);
    chimney.top = pieces[chimney.index].home.position;
  }

  return {
    update(dt, { x, z }) {
      for (const chimney of chimneys) {
        const { site } = chimney;
        chimney.wait -= dt;
        if (chimney.wait > 0 || Math.hypot(site.x - x, site.z - z) > SEEN) continue;
        chimney.wait = EVERY;
        if (!chimney.top) look(chimney);
        if (site.isAwake && site.structure.pieces[chimney.index].state !== 'solid') continue;
        place.copy(chimney.top);
        place.y += 0.25;
        velocity.set(0.35 + Math.random() * 0.2, 0.9 + Math.random() * 0.3, 0.1 + Math.random() * 0.2);
        smoke.add(place, velocity, '#e4e1dc', 0.55 + Math.random() * 0.4, 5 + Math.random() * 2, -0.04);
      }
    },
  };
}
