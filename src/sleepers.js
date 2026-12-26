// Thousands of trees and stones, and all buildings of the villages. Most of them sleep: each is
// one cheap copy of a shape, and nothing else knows them. When magic, a falling thing or the
// player comes near, a sleeper wakes up and turns into the pieces that spells and physics work with.
import * as THREE from 'three';
import { isDamaged } from './debris.js';

const GRID = 16; // metres; sleepers are found by the square they stand in
const WIDEST = 8; // metres from the middle of a sleeper to its edge
const WAKE_REACH = 6; // metres around the player; the camera behind her is in it too
const SLEEP_REACH = 12;
const CALM_TIME = 3; // seconds; then an unhurt sleeper sleeps again
const LOOK_EVERY = 0.25;
const FAST = 14; // metres per second; now she needs less room beside her, but more ahead
const FAST_REACH = 3.2;
const FAST_CALM = 1;
const LOOK_AHEAD = 0.35; // seconds
const MOST_READY = 80; // sleepers that are kept as pieces, because somebody aimed near them

const STILL = new THREE.Vector3();

// Each site has a place x, y, z, a reach to the sides, a height, and create(), which makes its pieces.
// structures is the list of everything awake, which spells and physics share.
// onSleep(structure) is called when they should forget it.
export function createSleepers(structures, sites, { onSleep = () => {} } = {}) {
  const squares = new Map();
  const ready = new Set(); // sleepers that exist as pieces already
  const awake = new Set();
  const spot = new THREE.Vector3();
  let untilLook = 0;
  let time = 0;

  const all = new Set();
  sites.forEach(take);

  function take(site) {
    site.structure = null;
    site.isAwake = false;
    const key = numberOf(site.x, site.z);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(site);
    all.add(site);
  }

  function drop(site) {
    if (!all.delete(site)) return;
    if (site.isAwake) sleep(site);
    ready.delete(site);
    site.structure = null;
    const square = squares.get(numberOf(site.x, site.z));
    square.splice(square.indexOf(site), 1);
  }

  function numberOf(x, z) { return Math.floor(x / GRID) * 4096 + Math.floor(z / GRID); }

  function sleepersNear({ x, y, z }, reach) {
    const found = [];
    const far = reach + WIDEST;
    for (let i = Math.floor((x - far) / GRID); i <= Math.floor((x + far) / GRID); i++) {
      for (let j = Math.floor((z - far) / GRID); j <= Math.floor((z + far) / GRID); j++) {
        for (const site of squares.get(i * 4096 + j) ?? []) {
          if (site.isAwake || y > site.y + site.height + reach || y < site.y - reach - 2) continue;
          if (Math.hypot(site.x - x, site.z - z) < site.reach + reach) found.push(site);
        }
      }
    }
    return found;
  }

  function structureOf(site) {
    site.structure ??= site.create();
    ready.add(site);
    if (ready.size > MOST_READY) {
      const [oldest] = ready;
      ready.delete(oldest);
      oldest.structure = null;
    }
    return site.structure;
  }

  let isFrozen = false; // while she is away from the land, see realm.js

  function wake(site) {
    if (isFrozen) return;
    if (site.isAwake) return;
    structureOf(site);
    ready.delete(site);
    site.isAwake = true;
    site.calmSince = time;
    awake.add(site);
    structures.push(site.structure);
  }

  function sleep(site) {
    const at = structures.indexOf(site.structure);
    if (at >= 0) structures.splice(at, 1);
    onSleep(site.structure);
    site.structure = null;
    site.isAwake = false;
    awake.delete(site);
  }

  // She came near these. Buildings have many pieces, so only the nearest one wakes in this
  // picture, and the others in the next ones. Returns whether some are still waiting.
  function wakeCalmly(found, place) {
    const buildings = found.filter((site) => site.isBuilding && !site.isAwake);
    for (const site of found) if (!site.isBuilding) wake(site);
    if (buildings.length === 0) return false;
    const far = (site) => Math.hypot(site.x - place.x, site.z - place.z);
    wake(buildings.reduce((best, site) => (far(site) < far(best) ? site : best)));
    return buildings.length > 1;
  }

  return {
    sites, // those of the start
    // Sites that come and go, see region-loader.js. Those that are removed are forgotten, whether awake or not.
    add: (more) => more.forEach(take),
    remove: (some) => some.forEach(drop),
    get size() { return all.size; }, // sites, awake or not
    get awake() { return awake.size; },
    set isFrozen(value) { isFrozen = value; },

    // The pieces of the sleepers here, to look at. They stay asleep.
    asleepNear: (point, reach) => (isFrozen ? [] : sleepersNear(point, reach).map(structureOf)),
    wakeNear(point, reach) { sleepersNear(point, reach).forEach(wake); },
    // A tree that heal has grown has a site too, but was never asleep.
    wake({ site }) { if (site?.create) wake(site); },
    // isHit(middle, radius) says whether something reaches into this ball.
    wakeWhere(isHit) {
      const middle = new THREE.Vector3();
      for (const site of all) {
        if (!site.isAwake && isHit(middle.set(site.x, site.y + site.height / 2, site.z), Math.max(site.height / 2, site.reach))) wake(site);
      }
    },

    update(dt, place, velocity = STILL) {
      const speed = velocity.length();
      const isFast = speed > FAST;
      time += dt;
      untilLook -= isFast ? LOOK_EVERY : dt; // at 40 m/s she is 2 m further in every picture
      if (untilLook > 0) return;
      untilLook = LOOK_EVERY;
      const found = isFast ? [] : sleepersNear(place, WAKE_REACH);
      if (isFast) {
        for (let ahead = 0; ahead <= speed * LOOK_AHEAD; ahead += FAST_REACH) {
          found.push(...sleepersNear(spot.copy(velocity).setLength(ahead).add(place), FAST_REACH));
        }
      }
      if (wakeCalmly(found, place)) untilLook = 0;
      for (const site of awake) {
        const isNear = Math.hypot(site.x - place.x, site.z - place.z) < SLEEP_REACH + site.reach;
        if (isNear || site.structure.pieces.some((p) => p.state !== 'solid') || isDamaged(site.structure)) site.calmSince = time;
        else if (time - site.calmSince > (isFast ? FAST_CALM : CALM_TIME)) sleep(site);
      }
    },
  };
}
