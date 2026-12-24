// What stands in and around the fields. Like the things of the villages it sleeps until she or magic comes near.
import { siteOf } from './villages.js';

const QUARTER = Math.PI / 2;
const fence = (x, z, turn = 0, long = 8) => ({ kind: 'fence', x, z, turn, long });

const PLACES = [
  { kind: 'scarecrow', x: 262, z: -12, turn: 0.4, shirt: '#b8433a', cloth: ['#e8c34e', '#4f7fae'] },
  { kind: 'scarecrow', x: 285, z: 45, turn: -0.5, shirt: '#3f6f9f', cloth: ['#d9643a', '#efe2c4'] },
  // The farmstead, around a yard in the gap between the fields
  { kind: 'farmhouse', smokes: true, x: 247.3, z: 17.5, turn: 1.5, roof: '#c9553f', width: 8, plaster: ['#f4e3bd', '#eed9ae', '#f8ebcf'] },
  { kind: 'barn', x: 265.2, z: 8.2, turn: 3.2, roof: '#5d6a78' },
  { kind: 'shed', x: 268.6, z: 18.5, turn: -1.6, roof: '#a9744a' },
  { kind: 'greenhouse', x: 255.6, z: 25, turn: 3.1 },
  { kind: 'haystack', x: 272, z: 13.5 }, { kind: 'haystack', x: 271.5, z: 10.4, size: 0.7 },
  { kind: 'bale', x: 262.8, z: 13.6, turn: 0.4 }, { kind: 'bale', x: 264.6, z: 13.9, turn: 1.3 }, { kind: 'bale', x: 244.4, z: 11.6, turn: 0.9 },
  { kind: 'cart', x: 249, z: 9.6, turn: 0.5, goods: ['pumpkin', 'cabbage'] }, { kind: 'cart', x: 269.4, z: 23, turn: 2.2 },
  { kind: 'basket', x: 251.6, z: 14.4, goods: ['tomato', 'aubergine'] }, { kind: 'basket', x: 252.1, z: 20.6, goods: ['carrot', 'onion'] },
  { kind: 'basket', x: 251.3, z: 21.7, goods: ['corn'] }, { kind: 'basket', x: 251.9, z: 25.4, goods: ['lettuce', 'beet'] },
  { kind: 'basket', x: 259.6, z: 25.2, goods: ['tomato'] }, { kind: 'crate', x: 260, z: 12.8, turn: 0.3 }, { kind: 'crate', x: 251.6, z: 13.2, turn: 0.7 },
  { kind: 'barrel', x: 266.2, z: 16.2 }, { kind: 'barrel', x: 250.9, z: 22.9 },
  { kind: 'lantern', x: 252.4, z: 16.3, turn: 0.6 }, { kind: 'lantern', x: 259, z: 4.6, turn: 2.4 },
  fence(243.2, 5.6, 1.45, 6.4), fence(244.6, 25.8, -0.25, 6.4),
  // Three wells: one in the yard, two beside the fields
  { kind: 'roundWell', x: 258.6, z: 17.2, turn: 0.3, roof: '#c9553f' },
  { kind: 'leverWell', x: 241.4, z: 11.6, turn: 1.2 }, { kind: 'leverWell', x: 300.6, z: 26.2, turn: -2.4 },
  // Along the outer sides, with gaps to walk through
  ...[-22, -9].map((z) => fence(206, z, QUARTER)), fence(217, -29.4), fence(239.5, -29.4), fence(259, -29.4), fence(284.5, -29.4),
  ...[-21, -10].map((z) => fence(295.4, z, QUARTER)), fence(209.6, 8, QUARTER, 6.4),
  ...[37, 51, 66, 80].map((z) => fence(250.4, z, QUARTER)), ...[37, 51, 66, 80].map((z) => fence(317.6, z, QUARTER)),
  fence(261.5, 86.6), fence(284, 86.6), fence(306.5, 86.6), fence(306.5, 30),
];

export const fieldSites = () => PLACES.map((item, seed) => siteOf({ ...item, seed, village: 'fields' }));
