// The island in the air where the last fight happens: where one can stand, what of it has broken off, and where
// its statues and stones are. Only numbers: isle-view.js draws it.
import * as THREE from 'three';
import { chance } from './noise.js';

export const ISLE = {
  radius: 45, inner: 25, falls: -60, // metres; inner: what is left in the third form; falls: the floor beside it
  rani: 75, // she stands so far north of the middle
  bite: { wide: Math.PI / 5, deep: 12 }, // a tenth of the rim
  statues: 10, broken: 4, stones: 40, floating: 12,
};

const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// middle: where the middle of its floor is in the world
export function createIsle(middle = new THREE.Vector3()) {
  const luck = (i, k) => chance(i, k, 490);
  const spot = (angle, r) => ({ x: middle.x + Math.cos(angle) * r, z: middle.z + Math.sin(angle) * r });
  // Around it, a little inwards from the rim; they leave the view to the north open.
  const statues = Array.from({ length: ISLE.statues }, (_, i) => {
    const angle = -Math.PI / 2 + ((i + 0.5) / ISLE.statues) * Math.PI * 2;
    return { ...spot(angle, 34), facing: angle + Math.PI, isBroken: i % 5 === 1 || i % 5 === 3, isGone: false };
  });
  // Nothing stands or floats between the place where she arrives, in the south, and the Demon Rani's face.
  const inView = ({ x, z }) => Math.abs(x - middle.x) < 8 && z - middle.z > 8;
  const stones = Array.from({ length: ISLE.stones }, (_, i) => {
    const angle = i * 2.39996 + 0.3; // the golden angle spreads them evenly
    const r = 13 + 29 * Math.sqrt((i + 0.5) / ISLE.stones);
    const at = spot(angle, r);
    if (inView(at)) at.x = middle.x + (at.x < middle.x ? -9 : 9) + (at.x - middle.x); // moved aside
    return { ...at, size: 1.1 + 2.3 * luck(i, 1) ** 2, turn: luck(i, 2) * 6.3 };
  }).filter((stone) => statues.every((one) => Math.hypot(one.x - stone.x, one.z - stone.z) > 3.5));
  const floating = Array.from({ length: ISLE.floating }, (_, i) => {
    const angle = (i / ISLE.floating) * Math.PI * 2 + 0.2;
    return { ...spot(angle, 20 + 34 * luck(i, 3)), y: middle.y + 7 + 9 * luck(i, 4), size: 2 + 3 * luck(i, 5) };
  }).map((rock) => (Math.abs(rock.x - middle.x) < 16 && rock.z > middle.z + 8 ? { ...rock, x: middle.x + (rock.x < middle.x ? -18 : 18) } : rock));

  const isle = {
    middle, statues, stones, floating,
    radius: ISLE.radius,
    bites: [], // { angle, from: metres from the middle }
    // Whether the ground is there
    isOn(x, z) {
      const [dx, dz] = [x - middle.x, z - middle.z];
      const r = Math.hypot(dx, dz);
      if (r > isle.radius) return false;
      const angle = Math.atan2(dz, dx);
      return !isle.bites.some((bite) => r > bite.from && turnBetween(angle, bite.angle) < ISLE.bite.wide / 2);
    },
    floorAt: (x, z) => middle.y + (isle.isOn(x, z) ? 0 : ISLE.falls),
    // A tenth of the rim breaks off near this angle, for good. null when that place is gone already.
    bite(angle) {
      if (isle.radius < ISLE.radius || isle.bites.some((bite) => turnBetween(angle, bite.angle) < ISLE.bite.wide)) return null;
      const bite = { angle, from: ISLE.radius - ISLE.bite.deep };
      isle.bites.push(bite);
      return bite;
    },
    // The outer ring falls.
    shrink() {
      if (isle.radius === ISLE.inner) return false;
      isle.radius = ISLE.inner;
      return true;
    },
    // The nearest place where she can stand again
    safeNear(x, z, out = new THREE.Vector3()) {
      const [dx, dz] = [x - middle.x, z - middle.z];
      const angle = Math.atan2(dz, dx);
      let r = Math.min(Math.hypot(dx, dz), isle.radius - 4);
      for (const bite of isle.bites) if (turnBetween(angle, bite.angle) < ISLE.bite.wide / 2 + 0.05) r = Math.min(r, bite.from - 3);
      const at = spot(angle, r);
      return out.set(at.x, middle.y, at.z);
    },
    // Whether a statue or a great stone stands between an eye up high and a place
    hides(from, to) {
      const [dx, dz] = [from.x - to.x, from.z - to.z];
      const long = Math.hypot(dx, dz) || 1;
      const covers = ({ x, z }, wide, high) => {
        const along = ((x - to.x) * dx + (z - to.z) * dz) / long;
        if (along < 0 || along > Math.min(long, 9)) return false;
        const aside = Math.abs((x - to.x) * dz - (z - to.z) * dx) / long;
        // the ray comes down to her: there it must pass lower than the thing is high
        return aside < wide && to.y - middle.y + 1 + ((from.y - to.y - 1) * along) / long < high;
      };
      return isle.statues.some((one) => !one.isGone && covers(one, 1.9, one.isBroken ? 4 : 8)) || isle.stones.some((stone) => !stone.isGone && stone.size > 1.6 && covers(stone, stone.size * 0.75, stone.size * 1.5 + 1));
    },
    // As it is now, and back to that: a form begins again with the island as it was then.
    snapshot: () => ({ radius: isle.radius, bites: isle.bites.map((bite) => ({ ...bite })) }),
    restore(saved) {
      isle.radius = saved.radius;
      isle.bites = saved.bites.map((bite) => ({ ...bite }));
      for (const thing of [...statues, ...stones]) thing.isGone = false;
    },
  };
  return isle;
}
