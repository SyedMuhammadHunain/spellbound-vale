// The wells between the fields. When she comes near, the bucket goes down and comes up full.
// A blast lets water shoot out. How the parts move is in motion.js; draw is 0 above and 1 below.
import * as THREE from 'three';
import { isDamaged } from './debris.js';
import { smooth } from './noise.js';

const NEAR = 4.5; // metres from her
const [DOWN, WAITS, UP] = [2.2, 0.7, 2.8]; // seconds
const WATER = 0.6; // metres above the ground

export function createWells(sites, { onDrop = () => {}, onShoot = () => {} } = {}) {
  const wells = sites.filter(({ motion }) => motion === 'drawing' || motion === 'tilting');
  for (const site of wells) Object.assign(site, { draw: 0, isFull: false, since: null, isVisited: false }); // since: seconds since the bucket set off
  const waterOf = ({ x, y, z }) => new THREE.Vector3(x, y + WATER, z);

  return {
    update(dt, feet) {
      for (const site of wells) {
        const isNear = Math.hypot(site.x - feet.x, site.z - feet.z) < NEAR && Math.abs(site.y - feet.y) < 3;
        if (site.isAwake && isDamaged(site.structure)) {
          Object.assign(site, { draw: 0, isFull: false, since: null, isVisited: isNear });
          continue;
        }
        if (isNear && !site.isVisited && site.since === null) Object.assign(site, { since: 0, isFull: false });
        site.isVisited = isNear;
        if (site.since === null) continue;
        site.since += dt;
        if (!site.isFull && site.since > DOWN * 0.85) {
          site.isFull = true;
          onDrop(waterOf(site));
        }
        site.draw = smooth(site.since / DOWN) * (1 - smooth((site.since - DOWN - WAITS) / UP));
        if (site.since > DOWN + WAITS + UP) site.since = null;
      }
    },

    hit(point, radius) {
      for (const site of wells) if (waterOf(site).distanceTo(point) < radius + 1) onShoot(waterOf(site));
    },
  };
}
