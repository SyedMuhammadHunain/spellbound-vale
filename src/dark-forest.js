// The great dark forest: where its trees stand, what is kept free in it, and how dark it is at a place.
import * as THREE from 'three';
import { CASTLE, DARK, FLAMES, GATE, GLADE, GROUPS, HOLLOW, WAY } from './dark-places.js';
import { chance, noise, smooth } from './noise.js';

const CELL = 10.5; // metres; at most one great tree in each
const SHARE = 0.92; // of the cells hold one
const BETWEEN = 0.34; // of the corners between them hold a young one or a dead one
const LOOKS = ['elder', 'elder', 'elder', 'gnarl', 'gnarl', 'gnarl', 'spire', 'spire'];
const GROWS_IN = 55; // metres from the edge, until the trees are as high as they get
const ROOTS = { elder: 5, gnarl: 4, spire: 3.8, snag: 2, young: 1.3 }; // metres that each needs, for size 1

const DEEP = 55; // metres from the edge until it is as dark as it gets
const OVER = [22, 55]; // metres above the ground: from here on she looks down on the crowns, and it is light again
const GETS_DARK = 0.7; // how quickly the light follows her, per second
const LIFTED = 0.7; // of the darkness goes once the boss is beaten

// How dark the forest is at a place, from 0 outside to 1 deep inside
export const darknessAt = (x, z) => smooth((DARK.r - Math.hypot(x - DARK.x, z - DARK.z)) / DEEP);

let lifted = 0;
// share: from 0 to 1. After the boss is beaten the forest gets lighter and the storm cloud goes away.
export function setLifted(share) { lifted = Math.min(1, Math.max(0, share)); }
export const liftedShare = () => lifted;

// The colours of the dark forest, and how strongly they take over those of the time, see day.js
const TINTS = {
  light: ['#b49cff', 0.7, 0.92], above: ['#9378f0', 0.7, 0.85], below: ['#4d3f9c', 0.7, 0.85],
  low: ['#7058a8', 0.85, 0.55], middle: ['#453a86', 0.85, 0.55], high: ['#2a2064', 0.85, 0.5], cloud: ['#6f5ea6', 0.8, 0.6],
}; // [colour, how much of it, how bright it is compared with what was there]
const tone = new THREE.Color();
const brightness = ({ r, g, b }) => 0.3 * r + 0.55 * g + 0.15 * b;

// Makes the colours of a moment darker and more purple. look: see day.js; how: from 0 to 1
export function shadeLook(look, how) {
  if (how <= 0) return look;
  for (const [name, [color, much, bright]] of Object.entries(TINTS)) {
    tone.set(color);
    tone.multiplyScalar((brightness(look[name]) * bright) / brightness(tone));
    look[name].lerp(tone, much * how);
  }
  const byDay = 1 - 0.75 * look.stars; // the night is dark already, and there one must still see
  look.power *= 1 - 0.4 * how * byDay;
  look.ambient *= 1 - 0.1 * how * byDay;
  look.haze = Math.min(4.5, look.haze * (1 + 2.4 * how));
  look.glow.multiplyScalar(1 - 0.7 * how);
  return look;
}

// Follows her: how dark it is round her now.
export function createDarkness() {
  let now = 0;
  return {
    get share() { return now * (1 - LIFTED * lifted); },
    update(dt, { x, y, z }, ground) {
      const goal = darknessAt(x, z) * (1 - smooth((y - ground - OVER[0]) / (OVER[1] - OVER[0])));
      now += (goal - now) * Math.min(1, dt * GETS_DARK * 2);
    },
    shade: (look) => shadeLook(look, now * (1 - LIFTED * lifted)),
  };
}

// Where the cloud sets her down, in front of the gate
export const LANDING = { x: GATE.x, z: GATE.z + 6 };

// Metres from a place to the way
export function wayDistance(x, z) {
  let least = Infinity;
  for (let i = 1; i < WAY.length; i++) {
    const [a, b] = [WAY[i - 1], WAY[i]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    least = Math.min(least, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return least;
}

// The last one: where quest 5 ends, at the beginning of the way, see quest-places.js
const CLEARINGS = [HOLLOW, ...Object.values(FLAMES), GLADE, ...GROUPS, { ...LANDING, r: 6 }, { x: WAY[0].x, z: WAY[0].z, r: 6 }];

// Whether a thing that needs so much room would stand where the story needs its place
export function isKept(x, z, room = 0) {
  if (wayDistance(x, z) < WAY[0].w / 2 + room * 0.75) return true; // the outer roots may come near the way
  if (CLEARINGS.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + room * 0.3)) return true; // and crowns hang over the open places
  return Math.hypot(CASTLE.x - x, CASTLE.z - z) < CASTLE.r + 1 + room;
}

export const inDark = (x, z) => Math.hypot(x - DARK.x, z - DARK.z) < DARK.r;

function site(look, x, z, size, i, j, y) {
  const tone = 0.86 + 0.24 * chance(i, j, 611);
  const tint = new THREE.Color(tone * (0.94 + 0.14 * chance(i, j, 612)), tone, tone * (0.96 + 0.1 * chance(i, j, 613)));
  return { look, x, y, z, size, angle: chance(i, j, 614) * 6.28, tint };
}

// The trees of the dark forest, without height and reach, see forest.js. isOpen(x, z, room) as there;
// seatAt(x, z, reach) says how high one stands.
export function darkTreeSites(isOpen, seatAt) {
  const sites = [];
  const cells = Math.ceil(DARK.r / CELL);
  const add = (look, x, z, i, j, scale = 1) => {
    const depth = DARK.r - Math.hypot(x - DARK.x, z - DARK.z);
    if (depth <= 0) return;
    // Lower at the edge, so that they grow higher and higher as she goes in
    const size = (0.6 + 0.4 * smooth(depth / GROWS_IN) + 0.14 * chance(i, j, 615)) * scale;
    if (isKept(x, z, ROOTS[look] * size) || !isOpen(x, z, 2)) return;
    sites.push(site(look, x, z, size, i, j, seatAt(x, z, 1.2) - 0.1));
  };
  for (let i = -cells; i <= cells; i++) {
    for (let j = -cells; j <= cells; j++) {
      const [x, z] = [DARK.x + (i + 0.2 + 0.6 * chance(i, j, 616)) * CELL, DARK.z + (j + 0.2 + 0.6 * chance(i, j, 617)) * CELL];
      const tree = chance(i, j, 618) < SHARE + noise(x / 30, z / 30, 619) * 0.3;
      if (tree) add(LOOKS[Math.floor(chance(i, j, 620) * LOOKS.length)], x, z, i, j);
      const [cx, cz] = [DARK.x + (i + 1) * CELL, DARK.z + (j + 1) * CELL];
      if (chance(i, j, 621) < BETWEEN && !sites.some((s) => Math.hypot(s.x - cx, s.z - cz) < 4.5)) {
        add(chance(i, j, 622) < 0.4 ? 'snag' : 'young', cx, cz, i + 700, j);
      }
    }
  }
  return sites;
}

const FINE = 4.4; // metres between the places of small things
const GROWTH = [['giantfern', 0.11], ['duskfern', 0.07], ['thorns', 0.06], ['bluecaps', 0.035], ['purplecaps', 0.03]]; // of the places
const BESIDE = 4.5; // metres from one cluster of mushrooms at the way to the next; they show where it goes

// What grows below the great trees, without height and reach, see forest.js. trees: the great ones.
export function darkGrowthSites(isOpen, seatAt, trees) {
  const sites = [];
  const add = (look, x, z, i, j, room) => {
    if (!inDark(x, z) || isKept(x, z, room) || !isOpen(x, z, 0) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.9)) return;
    const size = 0.75 + 0.4 * chance(i, j, 631);
    sites.push(site(look, x, z, size, i, j, seatAt(x, z, 0.5) - 0.05));
  };
  const cells = Math.ceil(DARK.r / FINE);
  for (let i = -cells; i <= cells; i++) {
    for (let j = -cells; j <= cells; j++) {
      const [x, z] = [DARK.x + (i + chance(i, j, 632)) * FINE, DARK.z + (j + chance(i, j, 633)) * FINE];
      const thick = 1 + noise(x / 14, z / 14, 634) * 1.6; // they stand in patches
      let left = chance(i, j, 635) / Math.max(0.1, thick);
      const look = GROWTH.find(([, share]) => (left -= share) < 0)?.[0];
      if (look) add(look, x, z, i, j, look === 'thorns' ? 2 : 1);
    }
  }
  // Along the way, now on the left and now on the right
  let walked = 0;
  for (let k = 1; k < WAY.length; k++) {
    const [a, b] = [WAY[k - 1], WAY[k]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    for (; walked < long; walked += BESIDE) {
      const n = sites.length;
      const side = (n % 2 ? 1 : -1) * (WAY[0].w / 2 + 0.55 + 0.6 * chance(n, k, 636));
      const [x, z] = [a.x + ((b.x - a.x) * walked - (b.z - a.z) * side) / long, a.z + ((b.z - a.z) * walked + (b.x - a.x) * side) / long];
      if (wayDistance(x, z) > WAY[0].w / 2 && isOpen(x, z, -0.5)) {
        sites.push(site(n % 3 ? 'bluecaps' : 'purplecaps', x, z, 0.8 + 0.3 * chance(n, k, 637), n, k, seatAt(x, z, 0.5) - 0.05));
      }
    }
    walked -= long;
  }
  return sites;
}
