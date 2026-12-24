// The new town on the west bank of the canal: what stands where, and how its lanes run. Only data, but for the paving.
import * as THREE from 'three';
import { chance, courses, groundHeight, LAND_CELL, waterAt } from './ground.js';
import { siteOf } from './villages.js';

export const TOWN = { x: 160, z: -26, r: 48 }; // all of it lies in this circle
export const LANE_HALF = 1.2; // metres from the middle of a lane to its edge
export const MARKET = { x: 162, z: -41.5, r: 7.6 };
const ROAD_HALF = 1.6;

// The old path to the fort is the main street. It keeps its course; here it only gets stones.
export const ROAD = [[138.21, -15.29], [142.08, -16.37], [145.98, -17.37], [149.88, -18.30], [153.80, -19.19], [157.73, -20.05], [161.66, -20.89], [165.59, -21.74], [169.51, -22.60], [173.43, -23.49], [177.33, -24.43], [181.23, -25.43], [185.10, -26.50]];

const curve = (places) => new THREE.CatmullRomCurve3(places.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const bend = (...places) => curve(places).getSpacedPoints(Math.ceil(curve(places).getLength() / 2)).map(({ x, z }) => [x, z]);
export const LANES = {
  upper: bend([163.6, -21.2], [164.6, -15.5], [163, -9], [158.5, -4.2], [152.5, -3], [149.2, -2.2]),
  gables: bend([163, -8.6], [168.5, -8.2], [173.5, -8.3], [177.4, -8.4]),
  toGables: bend([173.8, -8.2], [174.7, -6.4]),
  candles: bend([160.5, -5.6], [163.2, -1.5], [163.6, 2.2]),
  orchard: bend([163.2, -2], [168.6, -1], [172, 4.5], [171.5, 11], [165, 15]),
  potter: bend([155, -3.4], [154.2, 0], [153.6, 2.6]),
  toClock: bend([161.5, -6.5], [158.6, -8]),
  toCorner: bend([148.6, -18.1], [148.4, -13.9]),
  toInn: bend([171.6, -23.1], [171.6, -17.6]),
  market: bend([156.2, -19.8], [155.4, -25.5], [156.2, -31], [158.4, -36.5]),
  smithy: bend([169.8, -22.6], [170, -28], [169, -34], [166.5, -38]),
  toHall: bend([163, -37], [162.8, -35.6]),
  toSmith: bend([169.2, -34.5], [171.6, -36.4]),
  toCornerHouse: bend([167.5, -42.6], [170, -43.4]),
  baker: bend([157, -38.5], [154.6, -37.8], [153, -36.6]),
  west: bend([156, -43], [152, -44.4], [149.8, -44.2]),
  canal: bend([159.5, -46.5], [157.4, -51], [157.6, -57], [154.8, -62.2], [148.2, -65.8], [142.6, -70.5]),
  toMill: bend([157.5, -51.6], [160.6, -52.4]),
  toGable: bend([157.3, -51.6], [153, -50.6], [150.6, -50.6]),
  toWeaver: bend([157.5, -56], [153.6, -57]),
};

const QUARTER = Math.PI / 2;
const RED = '#c9553f';
const OCHRE = '#d59a3f';
const SEA = '#4f8f8a';
const SLATE = '#5d6f8f';
// The front of a building looks to +z before it is turned.
const PLACES = [
  // The upper town, north of the main street
  { kind: 'clockTower', x: 158, z: -11.5, turn: 0, roof: '#3f6f9f' },
  { kind: 'inn', x: 171.6, z: -13.4, turn: Math.PI, roof: RED },
  { kind: 'cornerHouse', x: 148.5, z: -10.4, turn: 3.3, roof: SLATE },
  { kind: 'gableHouse', x: 174, z: -2.6, turn: 2.9 - QUARTER, roof: SEA, plaster: '#f3d9c0', shutters: '#8a5bc4' },
  { kind: 'gableHouse', x: 181.7, z: -8.4, turn: -1.5 - QUARTER, roof: OCHRE, plaster: '#dfe6e0' },
  { kind: 'jettyHouse', x: 146, z: -1.6, turn: 1.5, roof: '#b5533f' },
  { kind: 'pottery', x: 153, z: 5.6, turn: 3.05, roof: OCHRE },
  { kind: 'candleShop', x: 163.8, z: 5.4, turn: 3.3, roof: SEA },
  // The lower town, around the market
  { kind: 'marketHall', x: 162.6, z: -31, turn: Math.PI, roof: RED },
  { kind: 'bakery', x: 150.6, z: -34, turn: 2.2, roof: OCHRE },
  { kind: 'smithy', x: 174.8, z: -34, turn: -2.1, roof: SLATE },
  { kind: 'jettyHouse', x: 146.4, z: -44, turn: 1.45, roof: SEA, plaster: '#f6dfc8', shutters: '#c9553f' },
  { kind: 'gableHouse', x: 147.2, z: -51.4, turn: 1.3 - QUARTER, roof: RED, plaster: '#f2e2b4', shutters: '#3f7f6a' },
  { kind: 'cornerHouse', x: 173, z: -43.7, turn: -1.6, roof: '#6d7f4a', plaster: '#f0d8b8', shutters: '#4f7a8f' },
  { kind: 'mill', x: 164, z: -54.6, turn: -0.78, roof: '#8a5648' },
  { kind: 'weaver', x: 150.4, z: -58, turn: 1.5, roof: SLATE },
];

const sign = (picture, x, z, turn) => ({ kind: 'sign', picture, x, z, turn });
const lamp = (x, z) => ({ kind: 'streetLamp', x, z });
const wall = (x, z, turn, long) => ({ kind: 'stoneWall', x, z, turn, long });
const THINGS = [
  { kind: 'fountain', x: MARKET.x, z: MARKET.z },
  { kind: 'stall', x: 167, z: -46.4, turn: -0.8, roof: '#d8433b' }, { kind: 'stall', x: 163, z: -47.6, turn: -0.15, roof: '#3f7fc4', goods: ['#f0b429', '#c86ad0', '#e2622f'] },
  { kind: 'stall', x: 154.4, z: -48, turn: 0.75, roof: '#3f9f6a', goods: ['#d8433b', '#f3e4c2', '#8a5bc4'] },
  { kind: 'stall', x: 169.2, z: -39.4, turn: -1.5, roof: '#e0a63a', goods: ['#7fae3a', '#e2622f', '#f0b429'] },
  sign('mug', 167.4, -18.2, 0.35), sign('bread', 154.4, -34.8, -0.7), sign('hammer', 169, -37.4, 0.2), sign('pot', 156.8, 2.4, 0.1), sign('candle', 160.4, 1.8, 0), sign('yarn', 153.2, -59.8, 1.4),
  lamp(161.6, -18.4), lamp(144.6, -19.6), lamp(178.6, -21.8), lamp(160.8, -8.6), lamp(149.6, -5.4), lamp(170.6, -6.4), lamp(166, 0.4),
  lamp(156.4, -35.6), lamp(167, -36.4), lamp(155.8, -45.4), lamp(161.4, -49.6), lamp(155.4, -53.6), lamp(152.6, -61.6),
  { kind: 'bench', x: 174.4, z: -18.4, turn: Math.PI }, { kind: 'bench', x: 162, z: -11.2, turn: 1.57 }, { kind: 'bench', x: 154.6, z: -39.8, turn: 1.2 }, { kind: 'bench', x: 168.9, z: -42.2, turn: -1.4 },
  { kind: 'bench', x: 144.8, z: -66.4, turn: -2.4 }, { kind: 'bench', x: 159.4, z: 12.6, turn: 2.4 },
  { kind: 'barrel', x: 176.4, z: -17.6 }, { kind: 'barrel', x: 177.1, z: -17 }, { kind: 'barrel', x: 171.6, z: -30.6 }, { kind: 'barrel', x: 157.8, z: -29.6 }, { kind: 'barrel', x: 143.4, z: -47.6 },
  { kind: 'crate', x: 168.2, z: -30.4, turn: 0.4 }, { kind: 'crate', x: 157.6, z: -28.4, turn: 0.8 }, { kind: 'crate', x: 165, z: -49.8, turn: 0.3 }, { kind: 'crate', x: 166, z: -50.2, turn: 1 }, { kind: 'crate', x: 160.8, z: -56.2, turn: 0.6 },
  { kind: 'basket', x: 161, z: -49, goods: ['tomato', 'aubergine'] }, { kind: 'basket', x: 156.6, z: -49.2, goods: ['carrot', 'onion'] }, { kind: 'basket', x: 169, z: -44.4, goods: ['corn'] }, { kind: 'basket', x: 160.6, z: 9.8, goods: ['lettuce', 'beet'] },
  { kind: 'cart', x: 173.6, z: -28.4, turn: 0.5 }, { kind: 'cart', x: 159.6, z: -60, turn: 1.2, goods: ['pumpkin', 'cabbage'] },
  { kind: 'woodPile', x: 177.6, z: -29.4, turn: 0.6 }, { kind: 'woodPile', x: 145.4, z: -36.4, turn: 2.2 },
  wall(152.4, -23.8, 0.24, 5), wall(160.6, -25.2, 0.2, 7), wall(177, -27.4, 0.24, 6), wall(154.6, -15.6, 0.22, 5), wall(141.6, -46, 1.6, 6), wall(143, -56, 1.4, 6), wall(179.4, -31.6, 1.3, 4),
  { kind: 'bed', x: 158.6, z: 3, turn: 0.05, goods: ['cabbage', 'carrot'] }, { kind: 'bed', x: 158.4, z: 5.4, turn: -0.04, goods: ['pumpkin'] }, { kind: 'bed', x: 158.5, z: 7.8, turn: 0.03, goods: ['lettuce', 'tomato'] }, { kind: 'bed', x: 158.3, z: 10.2, turn: 0.06, goods: ['beet', 'cabbage'] },
  { kind: 'fence', x: 156, z: 13, turn: 0.1, long: 6.4 },
];
// The orchard at the northern edge: look, x, z
export const TOWN_TREES = [
  ['apple', 158.6, 17.6], ['plum', 163.8, 19.6], ['apple', 169.6, 18], ['orange', 175.2, 16], ['plum', 178.6, 10.6], ['apple', 179.4, 4.2], ['mango', 167, 10.8], ['orange', 151.6, 14.8], ['apple', 145.8, 10],
];

// Stones of the lanes. A few are missing, and none looks like the next.
const TILE = 9; // metres; the stones in such a square are one thing
const STEEP = 0.15; // where the land rises more for each metre, the stones lie as steps
function pavingSites() {
  const stones = [];
  const isFree = (x, z) => stones.slice(-400).every((s) => Math.hypot(s.x - x, s.z - z) > 0.86);
  const put = (x, z, angle, wide, deep) => {
    if (waterAt(x, z) || !isFree(x, z) || chance(Math.round(x * 9), Math.round(z * 9), 310) < 0.05) return;
    stones.push({ x, z, angle, wide, deep });
  };
  const pave = (places, half) => {
    let next = 0.5;
    let way = 0;
    for (let i = 1; i < places.length; i++) {
      const [[x0, z0], [x1, z1]] = [places[i - 1], places[i]];
      const long = Math.hypot(x1 - x0, z1 - z0);
      const [dx, dz] = [(x1 - x0) / long, (z1 - z0) / long];
      for (; next < way + long; next += 1.3) {
        const along = next - way;
        const count = 2 + (Math.round(next) % 4 === 0 ? 1 : 0);
        const shift = (chance(i, Math.round(next), 311) - 0.5) * 0.35;
        for (let c = 0; c < count; c++) {
          const wide = (half * 2) / count;
          const off = (c + 0.5) * wide - half + shift;
          const x = x0 + dx * along - dz * off;
          const z = z0 + dz * along + dx * off;
          if (places !== ROAD && Math.hypot(x - MARKET.x, z - MARKET.z) < MARKET.r + 0.4) continue;
          put(x, z, Math.atan2(-dz, dx), 1.21, wide - 0.09);
        }
      }
      way += long;
    }
  };
  pave(ROAD, ROAD_HALF);
  for (let ring = 0; ring < 4; ring++) { // round the fountain
    const out = 2.72 + ring * 1.36;
    const count = Math.round((out * 2 * Math.PI) / 1.45);
    for (let i = 0; i < count; i++) {
      const angle = ((i + (ring % 2) / 2) / count) * Math.PI * 2;
      put(MARKET.x + Math.sin(angle) * out, MARKET.z + Math.cos(angle) * out, angle, ((out * 2 * Math.PI) / count) * 0.94, 1.27);
    }
  }
  for (const places of Object.values(LANES)) pave(places, LANE_HALF);
  const tiles = Object.values(Object.groupBy(stones, ({ x, z }) => `${Math.floor(x / TILE)} ${Math.floor(z / TILE)}`));
  return tiles.map((own) => {
    const [x, z] = [(Math.floor(own[0].x / TILE) + 0.5) * TILE, (Math.floor(own[0].z / TILE) + 0.5) * TILE];
    return { kind: 'paving', x, z, stones: own.map((s) => layDown(s, x, z)), reach: Math.max(...own.map((s) => Math.hypot(s.x - x, s.z - z))) + 0.8 };
  });
}

// The height of the land as it is drawn: triangles of LAND_CELL metres
function landAt(x, z) {
  const [i, j] = [Math.floor(x / LAND_CELL), Math.floor(z / LAND_CELL)];
  const [u, v] = [x / LAND_CELL - i, z / LAND_CELL - j];
  const at = (a, b) => groundHeight((i + a) * LAND_CELL, (j + b) * LAND_CELL);
  return u + v < 1 ? at(0, 0) * (1 - u - v) + at(1, 0) * u + at(0, 1) * v : at(1, 1) * (u + v - 1) + at(0, 1) * (1 - u) + at(1, 0) * (1 - v);
}

// How a stone lies on the land, seen from the middle of its square
function layDown({ x, z, angle, wide, deep }, mx, mz) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const at = (dx, dz) => landAt(x + dx * cos + dz * sin, z - dx * sin + dz * cos);
  const [alongX, alongZ] = [at(0.5, 0) - at(-0.5, 0), at(0, 0.5) - at(0, -0.5)];
  const isStep = Math.abs(alongX) > STEEP && Math.abs(alongZ) < 0.1; // where it falls to the side, they lie along it
  return { x: x - mx, z: z - mz, y: at(0, 0) - groundHeight(mx, mz), wide, deep, isStep, turn: isStep ? [0, angle, 0] : [-Math.atan(alongZ), angle, Math.atan(alongX), 'YXZ'] };
}

// Where the canal drops, on the side of the mill: its middle, and which way it runs
const quick = courses[2].reduce((best, p) => (Math.hypot(p.x - 168.2, p.z + 59.5) < Math.hypot(best.x - 168.2, best.z + 59.5) ? p : best));
const WHEEL = { kind: 'waterWheel', x: quick.x + quick.dz * 1.55, z: quick.z - quick.dx * 1.55, turn: Math.atan2(-quick.dz, quick.dx) };

let paving;
// Everything of the town, as sites like those of the villages
export const townSites = () => [...PLACES, ...THINGS, WHEEL, ...(paving ??= pavingSites())].map((item, seed) => {
  const site = siteOf({ ...item, seed, village: 'town' });
  if (site.above) site.y = waterAt(site.x, site.z).height + site.above;
  return site;
});
