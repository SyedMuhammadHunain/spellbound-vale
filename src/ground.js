// The shape of the land and what grows where. Everything asks groundHeight() where the floor is.
import { bigAt, edgeAt, FALL } from './mountains.js';
import { chance, noise, smooth } from './noise.js';
import { REGIONS as LANDS } from './region-list.js';
import { createRiver } from './river.js';

export { chance, noise, smooth };

export const WALK_RADIUS = 500;
export const LAND_SIZE = 1280; // metres, with the mountains around
export const LAND_CELL = 2; // the land is drawn, and felt, as triangles of this size
export const WATER_DROP = 0.4; // water surface below the pond's edge
const LAKE_DEPTH = 1.8; // below its edge; she can wade through every lake
const LAKE_SHORE = 9; // metres from the edge to the full depth
const SITE_EDGE = 6; // from a flat place to the land around it

export const TOWERS = [{ x: -9, z: -20, r: 5 }, { x: 13, z: -27, r: 5 }];
export const HOUSES = [{ x: 21, z: -5, r: 6 }, { x: -23, z: 0, r: 6 }];
export const TREES = [{ x: -4, z: -31, r: 1 }, { x: 9, z: -3.5, r: 1 }, { x: -13, z: -7, r: 1 }];
// level: how high the water is, if not as high as the land there. beach: metres of level land around it.
// wobble: how far the shore is from being a circle. edge: how far around it the land is made flat.
export const PONDS = [
  { x: 3, z: -11, r: 4 }, { x: -15, z: 17, r: 5 }, { x: 19, z: 19, r: 4.5 },
  { x: 95, z: -130, r: 48, wobble: 0.22, edge: 50 },
  { x: 205, z: 60, r: 42, wobble: 0.25, edge: 50 },
  { x: -150, z: 215, r: 44, wobble: 0.2, edge: 50 },
  { x: -95, z: -335, r: 36, wobble: 0.24, edge: 45 },
  { x: FALL.x(FALL.pool), z: FALL.z(FALL.pool), r: 11, level: FALL.level, beach: 4 }, // below the waterfall
];
// Level places for the villages. What stands there is in villages.js. shore: it is as high as the land around this lake.
export const VILLAGES = {
  farm: { x: -100, z: 120, r: 27, edge: 26 },
  lake: { x: 161, z: -124, r: 19, edge: 24, shore: PONDS[3] },
  forest: { x: -300, z: 70, r: 26, edge: 22 },
  hill: { x: -262, z: -262, r: 25, edge: 30 },
  fort: { x: 325, z: -60, r: 25, edge: 24 },
};
// The level place of the black castle in the great forest. Its gate looks to z and up, where the way from Edwin comes.
export const CASTLE = { x: 255, z: -365, r: 36, edge: 22 };
// The ditch before the gate of the castle: across the way, with a slope up at each end, so that one can climb out.
export const DITCH = { x: 255, z: -329, deep: 4, floor: 1, side: 2, long: 20, ramp: 9 }; // metres; floor and long: half of them
export function ditchAt(x, z) {
  const across = Math.abs(z - DITCH.z) - DITCH.floor;
  const along = Math.abs(x - DITCH.x) - DITCH.long;
  if (across >= DITCH.side || along >= DITCH.ramp) return 0;
  return Math.min(1, 1 - across / DITCH.side) * Math.min(1, 1 - along / DITCH.ramp);
}
// How much a place is part of the black castle, from 0 to 1: there the ground is dark stone and nothing grows.
export const castleAt = (x, z) => smooth((CASTLE.r + 5 - Math.hypot(x - CASTLE.x, z - CASTLE.z)) / 7);
// Level places for the new town at the canal, see town.js. y: how high; each one hides those before it.
// The bank of the canal stays as it is.
export const TOWN_GROUND = [
  { x: 154, z: -2.5, r: 11.5, edge: 4, y: -1.9 }, { x: 158, z: -11, r: 3.6, edge: 3, y: -1.9 }, { x: 170, z: 0, r: 11, edge: 4, y: -1.9 }, // the upper town
  { x: 168.8, z: -13.2, r: 4.6, edge: 2.8, y: -1.9 }, { x: 174.4, z: -13.2, r: 4.6, edge: 2.8, y: -1.9 }, { x: 180.5, z: -8, r: 4.5, edge: 3.5, y: -1.9 }, { x: 148.5, z: -10, r: 4.6, edge: 2.8, y: -1.9 },
  { x: 146, z: -44, r: 5.6, edge: 4, y: -5.1 }, { x: 148, z: -53, r: 9, edge: 4, y: -5 }, { x: 150.5, z: -34, r: 5.4, edge: 4, y: -4.7 }, // the lower town
  { x: 162, z: -42, r: 10, edge: 4, y: -4.1 }, { x: 162.5, z: -31.5, r: 5.5, edge: 3.5, y: -4.1 }, { x: 175, z: -35, r: 5, edge: 4, y: -4.1 }, { x: 173, z: -43.5, r: 5.4, edge: 4, y: -4 },
];
// What the regions do to the land, see region-list.js
const discsOf = (name) => LANDS.flatMap((region) => [region[name] ?? []].flat().map((disc) => ({ x: region.x, z: region.z, ...disc })));
const [LEVELS, CLEAR, DUNES, DRY, GROWS] = ['level', 'clear', 'dunes', 'dry', 'grows'].map(discsOf);
const DUNE_WAY = [0.8, 0.6]; // the waves of sand lie across this way
const DRY_EDGE = 6; // metres
const STEP_UP = 0.6; // metres; so far below a floor in the air one still stands on it
// How much of a disc is here: 1 inside it, 0 beyond it and its soft edge
const inDisc = ({ x: cx, z: cz, r }, x, z, soft) => smooth((r + soft - Math.hypot(x - cx, z - cz)) / soft);

const waveAt = (dunes, x, z) => Math.sin(((x * DUNE_WAY[0] + z * DUNE_WAY[1]) / (dunes.wide ?? 24)) * Math.PI * 2 + noise(x / 50, z / 50, 301) * 2);

export function duneAt(x, z) {
  let height = 0;
  for (const dunes of DUNES) {
    const share = inDisc(dunes, x, z, dunes.soft ?? 30);
    if (share > 0) height += dunes.high * share * (0.5 + 0.5 * waveAt(dunes, x, z));
  }
  return height;
}

// From -1 in a hollow to 1 on a crest; 0 where there are no dunes. For the colour of the sand.
export function duneShade(x, z) {
  let shade = 0;
  for (const dunes of DUNES) {
    const share = inDisc(dunes, x, z, dunes.soft ?? 30);
    if (share > 0) shade += share * waveAt(dunes, x, z);
  }
  return shade;
}

// From 0 to 1: how much no rain or snow comes here
export const dryAt = (x, z) => DRY.reduce((most, dry) => Math.max(most, inDisc(dry, x, z, DRY_EDGE)), 0);
export const DRY_PLACES = DRY.map(({ x, z, r }) => ({ x, z, from: r, to: r + DRY_EDGE }));

// The share of 'trees', 'stones', 'grass' or 'small' (plants) that grows here
export function growAt(x, z, what) {
  let share = 1;
  for (const disc of GROWS) {
    if (disc[what] !== undefined) share += (disc[what] - share) * inDisc(disc, x, z, disc.soft ?? 20);
  }
  return share;
}

// Whether a region wants no tree or stone here. room: how much the thing needs around it
export const isLevelled = (x, z, room = 0) => [...LEVELS, ...CLEAR].some((d) => Math.hypot(d.x - x, d.z - z) < d.r + room);

// Floors in the air that are there now: { x, z, r, y }. region-loader.js fills it, land-blocks.js makes them solid.
export const FLOORS = new Set();
// The floor under somebody whose feet are at y: the land, or a floor in the air
export function floorAt(x, z, y = Infinity) {
  let floor = groundHeight(x, z);
  for (const own of FLOORS) {
    if (own.y > floor && y > own.y - STEP_UP && Math.hypot(own.x - x, own.z - z) < own.r) floor = own.y;
  }
  return floor;
}

// The ponds of the regions come before the pool of the waterfall, which stays the last
PONDS.splice(PONDS.length - 1, 0, ...LANDS.flatMap(({ pond }) => (pond ? [{ ...pond, isOfRegion: true }] : [])));

const townBox = TOWN_GROUND.reduce((box, { x, z, r, edge }) => [Math.min(box[0], x - r - edge), Math.min(box[1], z - r - edge), Math.max(box[2], x + r + edge), Math.max(box[3], z + r + edge)], [Infinity, Infinity, -Infinity, -Infinity]);
const HILLS = [{ x: -260, z: -265, r: 175, height: 38 }, { x: 320, z: 235, r: 155, height: 32 }, { x: 60, z: -405, r: 105, height: 20 }];
const REGIONS = {
  forest: [{ x: -285, z: 85, r: 130 }, { x: 235, z: -320, r: 115 }],
  wood: [{ x: -100, z: -150, r: 72 }, { x: 70, z: 190, r: 80 }, { x: -200, z: 330, r: 80 }],
  stones: [{ x: 335, z: -75, r: 92 }, { x: -30, z: 395, r: 75 }],
  hills: HILLS.map((hill) => ({ ...hill, r: hill.r * 0.85 })),
};

function hills(x, z) {
  let height = Math.sin(x * 0.09) * 1.5 + Math.cos(z * 0.08) * 1.5 + Math.sin((x + z) * 0.05) * 1.3
    + noise(x / 130, z / 130, 1) * 6 * smooth((Math.hypot(x, z) - 50) / 90);
  for (const hill of HILLS) {
    const distance = Math.hypot(x - hill.x, z - hill.z);
    if (distance < hill.r) height += smooth(1 - distance / hill.r) * hill.height * (1 + noise(x / 60, z / 60, 2) * 0.12);
  }
  return height + edgeAt(x, z).height + bigAt(x, z).height + duneAt(x, z);
}

const flatSites = [...TOWERS, ...HOUSES, ...PONDS, ...Object.values(VILLAGES), CASTLE].map((s) => (
  { ...s, r: s.r * (1 + (s.wobble ?? 0)) + (s.beach ?? 0), edge: s.edge ?? SITE_EDGE, height: s.level ? s.level + WATER_DROP : hills((s.shore ?? s).x, (s.shore ?? s).z) }));
// The level places of the regions are made last, so that they stay level
flatSites.push(...LEVELS.map(({ x, z, r, edge = 8, height }) => ({ x, z, r, edge, height: height ?? hills(x, z) })));
PONDS.forEach((pond) => { pond.height = pond.level ?? hills(pond.x, pond.z) - WATER_DROP; });

const river = createRiver(PONDS.at(-1).height, PONDS[4].height, PONDS[3].height);
export const { courses, riverAt } = river;

// Another ground for a while, far from the land: the floor of an island, see realm.js. No water is there.
let elsewhere = null; // { floorAt(x, z), ceiling }
export function setElsewhere(floor) { elsewhere = floor; }
export const ceilingElsewhere = () => elsewhere?.ceiling ?? null;

export function groundHeight(x, z) {
  if (elsewhere) return elsewhere.floorAt(x, z);
  let height = hills(x, z);
  for (const site of flatSites) {
    const distance = Math.hypot(x - site.x, z - site.z);
    if (distance < site.r + site.edge) height = site.height + (height - site.height) * smooth((distance - site.r) / site.edge);
  }
  height -= DITCH.deep * ditchAt(x, z);
  const running = riverAt(x, z) ?? null; // looked up only once, because this is asked very often
  height = levelTown(x, z, height, running);
  const pond = pondAt(x, z);
  if (!pond) return river.dig(x, z, height, running);
  height -= LAKE_DEPTH * (pond.wobble ? smooth(shoreDistance(pond, x, z) / LAKE_SHORE) : 1 - ((pond.r - shoreDistance(pond, x, z)) / pond.r) ** 2);
  return running?.off < running?.half ? Math.min(height, river.dig(x, z, height, running)) : height; // no bar where the river comes in
}

function levelTown(x, z, wild, water) {
  if (x < townBox[0] || z < townBox[1] || x > townBox[2] || z > townBox[3]) return wild;
  let height = wild;
  for (const place of TOWN_GROUND) {
    const distance = Math.hypot(x - place.x, z - place.z);
    if (distance < place.r + place.edge) height = place.y + (height - place.y) * smooth((distance - place.r) / place.edge);
  }
  return water ? wild + (height - wild) * smooth((water.off - water.half - 0.9) / 1.6) : height;
}

// How far the edge of a pond is from its middle, in a direction
export function pondRadius({ x, z, r, wobble = 0 }, angle) {
  return r * (1 + wobble * (Math.sin(angle * 2 + x) * 0.5 + Math.sin(angle * 3 + z) * 0.35 + Math.sin(angle * 7 + x) * 0.15));
}

// Whether a place can be within so many metres of the water. Quick, for what is asked at every point of the land.
export function isNearPond({ x: cx, z: cz, r, wobble = 0 }, x, z, metres) {
  const most = r * (1 + wobble) + metres;
  return (x - cx) ** 2 + (z - cz) ** 2 <= most * most;
}

// Metres from a place in the pond to its edge; less than 0 outside
export function shoreDistance(pond, x, z) {
  const dx = x - pond.x;
  const dz = z - pond.z;
  return pondRadius(pond, Math.atan2(dz, dx)) - Math.hypot(dx, dz);
}

export function pondAt(x, z) {
  if (elsewhere) return null;
  for (const pond of PONDS) {
    const reach = pond.r * (1 + (pond.wobble ?? 0));
    if (Math.abs(x - pond.x) < reach && Math.abs(z - pond.z) < reach && shoreDistance(pond, x, z) > 0) return pond;
  }
  return undefined;
}

// All water: a pond, a lake or the river. undefined on land
export function waterAt(x, z) {
  if (elsewhere) return null;
  const pond = pondAt(x, z);
  if (pond) return pond;
  const running = riverAt(x, z);
  return running?.off < running?.half ? running : undefined;
}

// Which way the water carries things here, in metres per second; null where it stands still.
// The river also draws them away from its banks.
const POOL_PULL = 0.9;
const TO_MIDDLE = 0.8;
export function flowAt(x, z) {
  if (elsewhere) return null;
  const pond = pondAt(x, z);
  const running = riverAt(x, z);
  if (running?.off < running?.half) {
    const { flow, middle, off, half } = running;
    const back = TO_MIDDLE * smooth((off / half - 0.4) / 0.5);
    return { x: flow.x + middle.x * back, z: flow.z + middle.z * back };
  }
  if (!pond?.level) return null;
  const { x: outX, z: outZ } = courses[1][2]; // the pool below the waterfall runs out here
  const far = Math.hypot(outX - x, outZ - z);
  return { x: ((outX - x) / far) * POOL_PULL, z: ((outZ - z) / far) * POOL_PULL };
}

export const waterHeight = (pond) => pond.height;

export function isUnderwater(x, y, z) {
  const pond = waterAt(x, z);
  return Boolean(pond) && y <= waterHeight(pond);
}

// How much a place belongs to each region, from 0 to 1. Where all are 0, there is meadow.
export function regionAt(x, z) {
  const bend = noise(x / 45, z / 45, 4) * 0.2;
  const share = {};
  for (const [name, circles] of Object.entries(REGIONS)) {
    share[name] = 0;
    for (const circle of circles) {
      const distance = Math.hypot(x - circle.x, z - circle.z) / circle.r + bend;
      share[name] = Math.max(share[name], smooth((1.14 - distance) / 0.28));
    }
  }
  const { plain } = bigAt(x, z);
  const [onSlopes, peak] = [smooth((plain - 2) / 9), smooth((plain - 58 + bend * 30) / 18)];
  for (const name of Object.keys(share)) share[name] *= 1 - onSlopes;
  share.slopes = onSlopes * (1 - peak); // the wooded sides of the big mountain
  share.peak = onSlopes * peak; // its bare rock
  return share;
}

export function regionName(x, z) {
  if (pondAt(x, z)?.wobble) return 'lake';
  const [name, share] = Object.entries(regionAt(x, z)).sort((a, b) => b[1] - a[1])[0];
  return share > 0.5 ? name : 'meadow';
}

// The land as it is felt and drawn: flat triangles between points 2 m apart. At a bank or the
// edge of a flat place they lie well over or under groundHeight.
export function feltHeight(x, z) {
  const [i, j] = [Math.floor(x / LAND_CELL), Math.floor(z / LAND_CELL)];
  const [u, v] = [x / LAND_CELL - i, z / LAND_CELL - j];
  const at = (a, b) => groundHeight((i + a) * LAND_CELL, (j + b) * LAND_CELL);
  if (u + v <= 1) return at(0, 0) * (1 - u - v) + at(1, 0) * u + at(0, 1) * v;
  return at(1, 1) * (u + v - 1) + at(1, 0) * (1 - v) + at(0, 1) * (1 - u);
}
