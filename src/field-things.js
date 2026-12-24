// What stands in and around the fields. Like the things of the villages it sleeps until she or magic comes near.
import { siteOf } from './villages.js';

const QUARTER = Math.PI / 2;
const fence = (x, z, turn = 0, long = 8) => ({ kind: 'fence', x, z, turn, long });

const PLACES = [
  { kind: 'scarecrow', x: 262, z: -12, turn: 0.4, shirt: '#b8433a', cloth: ['#e8c34e', '#4f7fae'] },
  { kind: 'scarecrow', x: 285, z: 45, turn: -0.5, shirt: '#3f6f9f', cloth: ['#d9643a', '#efe2c4'] },
  // Along the outer sides, with gaps to walk through
  ...[-22, -9].map((z) => fence(206, z, QUARTER)), fence(217, -29.4), fence(239.5, -29.4), fence(259, -29.4), fence(284.5, -29.4),
  ...[-21, -10].map((z) => fence(295.4, z, QUARTER)), fence(209.6, 8, QUARTER, 6.4),
  ...[37, 51, 66, 80].map((z) => fence(250.4, z, QUARTER)), ...[37, 51, 66, 80].map((z) => fence(317.6, z, QUARTER)),
  fence(261.5, 86.6), fence(284, 86.6), fence(306.5, 86.6), fence(306.5, 30),
];

export const fieldSites = () => PLACES.map((item, seed) => siteOf({ ...item, seed, village: 'fields' }));
