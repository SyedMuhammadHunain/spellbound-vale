// Where the lightning of a storm strikes, and what it does there. It never harms her, and no village.
import * as THREE from 'three';
import { explode, isDamaged, rebuild } from './debris.js';
import { dryAt, groundHeight, waterAt, waterHeight } from './ground.js';
import { addRound } from './waves.js';

export const boltHigh = (far) => Math.max(70, 30 + far * 0.6); // metres; a far one must begin in the clouds too
export const BRANCHES = 0.6; // no branch goes further aside than this share of its height
const SAFE = 12; // metres that stay free around her
const REACH = [50, 300]; // metres from her
const TALL = 7.5; // trees from this height on attract it
const TREE_SHARE = 0.55;
const FROM_BUILDINGS = 20; // metres
const AHEAD = 0.75; // so often it strikes where she looks,
const VIEW = 0.6; // radians to each side
const TRIES = 40;

const RADIUS = 3.2; // as the spell
const FORCE = 8;
const LAMP = [110, 60]; // by day and at night
const MOST_HURT = 8;
const FAR = 60; // metres; further away a struck tree grows back,
const SEEN_FOR = 90; // but not before so many seconds

// trees: places with a height. buildings: places with a reach.
// Returns findPlace(eyes, facing): { point, sky, site: the struck tree or null }, or null.
export function createStrikePlaces(trees, buildings, random = Math.random) {
  const tall = trees.filter(({ height }) => height > TALL);
  const line = new THREE.Line3();
  const nearest = new THREE.Vector3();
  const isFree = (x, z) => buildings.every((b) => Math.hypot(b.x - x, b.z - z) > FROM_BUILDINGS + 1 + b.reach);

  return (eyes, facing) => {
    const isAhead = random() < AHEAD;
    const isTree = random() < TREE_SHARE;
    for (let i = 0; i < TRIES; i++) {
      const away = facing + (random() * 2 - 1) * (isAhead ? VIEW : Math.PI);
      const far = REACH[0] + (REACH[1] - REACH[0]) * random() ** 1.5;
      let [x, z] = [eyes.x - Math.sin(away) * far, eyes.z - Math.cos(away) * far];
      let site = null;
      if (isTree && i < TRIES * 0.7) { // the tallest one near there
        for (const tree of tall) {
          if (!tree.isAwake && Math.abs(tree.x - x) < 14 && Math.abs(tree.z - z) < 14 && tree.height > (site?.height ?? 0)) site = tree;
        }
        if (!site) continue;
        ({ x, z } = site);
      }
      const distance = Math.hypot(x - eyes.x, z - eyes.z);
      if (distance < REACH[0] || distance > REACH[1] || !isFree(x, z) || dryAt(x, z) > 0) continue;
      const water = waterAt(x, z);
      const point = new THREE.Vector3(x, site ? site.y + site.height * 0.65 : Math.max(groundHeight(x, z), water ? waterHeight(water) : -Infinity), z);
      const high = boltHigh(distance);
      const sky = new THREE.Vector3(x + (random() - 0.5) * 16, point.y + high, z + (random() - 0.5) * 16);
      if (line.set(sky, point).closestPointToPoint(eyes, true, nearest).distanceTo(eyes) < SAFE + BRANCHES * high) continue;
      return { point, sky, site };
    }
    return null;
  };
}

// onStrike(point, radius) is told about each one, for birds and fruit.
export function createStrikes(world, effects, { onStrike = () => {} } = {}) {
  const { structures, sleepers } = world;
  let hurt = []; // { structure, age, whole: pieces that were left when the fire was out }, oldest first
  const isWhole = (piece) => piece.state === 'solid' && !piece.charred;

  function runOverWater(point, water) {
    const places = [];
    for (let i = 0; i < 6; i++) {
      const [angle, far] = [i * 1.05 + Math.random() * 0.5, 4 + Math.random() * 4];
      const place = new THREE.Vector3(point.x + Math.cos(angle) * far, point.y + 0.12, point.z + Math.sin(angle) * far);
      if (waterAt(place.x, place.z) === water) places.push(place);
    }
    return places;
  }

  return {
    // night: from 0 to 1
    strike({ point, sky, site }, night) {
      const water = site ? null : waterAt(point.x, point.z);
      effects.lightning(sky, point, [], water ? runOverWater(point, water) : [], LAMP[0] + (LAMP[1] - LAMP[0]) * night);
      effects.explosion(point, 'lightning', Boolean(water));
      if (water) {
        world.addRings(point, 8);
        addRound(point, 0.35);
      } else {
        sleepers.wakeNear(point, RADIUS);
        const before = new Set(structures.filter(isDamaged));
        explode(structures, point, RADIUS, FORCE, true);
        for (const structure of structures) if (isDamaged(structure) && !before.has(structure)) hurt.push({ structure, age: 0, whole: null });
        if (!site) for (const place of effects.mark(point)) world.burnPlants(place, 0.6);
      }
      onStrike(point, RADIUS);
    },

    // Her own magic was here: what it hits stays broken.
    touched(point, radius) {
      hurt = hurt.filter(({ structure }) => structure.pieces.every((p) => p.position.distanceTo(point) > radius + 2));
    },

    update(dt, feet) {
      for (const tree of hurt) {
        const { structure } = tree;
        tree.age += dt;
        const isBurning = structure.pieces.some((p) => p.burning > 0);
        const left = structure.pieces.filter(isWhole).length;
        if (tree.whole === null && !isBurning && tree.age > 15) tree.whole = left;
        const isHers = tree.whole !== null && (left < tree.whole || isBurning); // she has cut or burnt it since then
        const isFar = Math.hypot(structure.center.x - feet.x, structure.center.z - feet.z) > FAR;
        if (isHers || !isDamaged(structure)) tree.isDone = true;
        else if (isFar && (tree.age > SEEN_FOR || hurt.filter((other) => !other.isDone).length > MOST_HURT)) {
          rebuild(structure);
          world.regrowPlants(structure.center, 4);
          effects.healMarks(structure.center, 4);
          tree.isDone = true;
        }
      }
      hurt = hurt.filter((tree) => !tree.isDone);
    },
    get hurt() { return hurt.length; },
  };
}
