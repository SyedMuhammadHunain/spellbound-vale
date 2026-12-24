// The fields east of the canal: where they are, and which plants stand in their rows. Only data; crops.js draws them.
import { chance, noise, smooth } from './noise.js';

// row: metres from one row to the next, gap: from plant to plant in it. size: compared with its model. faces: all look this way.
// ripe: how much further it has grown than others. tall: metres, when it is ripe.
export const CROPS = {
  wheat: { row: 0.55, gap: 0.36, size: 1.1, ripe: 0.9, tall: 1.05 },
  corn: { row: 1.1, gap: 0.52, size: 1.12, tall: 2.1 },
  sunflower: { row: 1.2, gap: 0.7, size: 1, faces: Math.PI, tall: 2.2 },
  tomato: { row: 1.25, gap: 0.7, size: 0.9, tall: 1.5 },
  aubergine: { row: 1.15, gap: 0.8, size: 1.12, tall: 0.95 },
  pumpkin: { row: 1.85, gap: 1.2, size: 1.25, tall: 0.55 },
  watermelon: { row: 1.85, gap: 1.2, size: 1.2, tall: 0.45 },
  cabbage: { row: 1, gap: 0.85, size: 1, tall: 0.4 },
  lettuce: { row: 0.9, gap: 0.68, size: 0.72, tall: 0.3 },
  beet: { row: 0.8, gap: 0.45, size: 0.95, tall: 0.7 },
  carrot: { row: 0.72, gap: 0.36, size: 1, tall: 0.6 },
  onion: { row: 0.68, gap: 0.34, size: 1.2, tall: 0.55 },
};
export const AGES = 3; // 0: young, 2: ripe
export const MARGIN = 1; // metres of bare earth around the plants
export const BETWEEN = 0.8; // and between two crops in one field
const REACH = 5; // metres from a field where fieldAt still knows it

const field = (x, z, crops, wide = 19, long = 25) => ({ x, z, wide, long, crops });
// Beside each other lie different heights and colours. In the gap in the middle stands the farmstead.
export const FIELDS = [
  field(217, -15.5, ['cabbage', 'lettuce']), field(239.5, -15.5, ['tomato', 'aubergine']), field(262, -15.5, ['wheat']), field(284.5, -15.5, ['pumpkin']),
  field(224, 8, ['carrot', 'onion'], 26, 15), field(285, 11.5, ['corn'], 19, 22),
  field(261.5, 44, ['sunflower']), field(284, 44, ['wheat']), field(306.5, 44, ['watermelon', 'beet']),
  field(261.5, 72.5, ['corn']), field(284, 72.5, ['lettuce', 'carrot']), field(306.5, 72.5, ['cabbage', 'pumpkin']),
];

// The field here or close by, and how many metres it is to its edge; less than 0 outside.
export function fieldAt(x, z) {
  let best;
  for (const f of FIELDS) {
    const inside = Math.min(f.wide / 2 - Math.abs(x - f.x), f.long / 2 - Math.abs(z - f.z));
    if (inside > (best?.inside ?? -REACH)) best = { field: f, inside };
  }
  return best;
}

// How much of the grass is left beside the fields
export function besideFields(x, z) {
  const here = fieldAt(x, z);
  return here ? smooth((-here.inside - 0.2) / 1.6) : 1;
}

// The one or two parts of a field. from and to: metres from its long side; row: between the rows, so that they fill it.
export function stripsOf({ wide, long, crops }) {
  const across = Math.min(wide, long);
  const each = (across - 2 * MARGIN - (crops.length - 1) * BETWEEN) / crops.length;
  return crops.map((kind, i) => {
    const from = MARGIN + i * (each + BETWEEN);
    const rows = Math.round(each / CROPS[kind].row);
    return { kind, from, to: from + each, rows, row: each / rows };
  });
}

const DRY = ['wheat', 'corn']; // when they are ripe
const planted = new Map();
// What grows in this metre of the fields: { kind, age, tall, isDry }, or undefined
export function cropAt(x, z) {
  if (planted.size === 0) {
    for (const { kind, age, places } of FIELDS.flatMap(plantsOf)) {
      const crop = { kind, age, tall: CROPS[kind].tall * [0.45, 0.75, 1][age], isDry: age === AGES - 1 && DRY.includes(kind) };
      for (let i = 0; i < places.length; i += 4) planted.set(Math.floor(places[i]) * 4096 + Math.floor(places[i + 1]), crop);
    }
  }
  return planted.get(Math.floor(x) * 4096 + Math.floor(z));
}

// All plants of a field, sorted by kind and age. places: x, z, angle and size of each, one after the other.
export function plantsOf(f) {
  const isAlongX = f.wide > f.long;
  const [across, along] = [Math.min(f.wide, f.long), Math.max(f.wide, f.long)];
  const seed = 400 + FIELDS.indexOf(f) * 3;
  const groups = new Map();
  stripsOf(f).forEach(({ kind, from, rows, row }, s) => {
    const { gap, size, faces, ripe = 0 } = CROPS[kind];
    const plants = Math.floor((along - 2 * MARGIN) / gap);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < plants; j++) {
        const luck = (n) => chance(i + s * 60, j, seed + n * 101);
        if (luck(0) < 0.03) continue; // here and there one is missing
        const u = from + (i + 0.5) * row + (luck(1) - 0.5) * 0.12 * row - across / 2;
        const v = MARGIN + (j + 0.5) * gap + (luck(2) - 0.5) * 0.25 * gap - along / 2;
        const [x, z] = isAlongX ? [f.x + v, f.z + u] : [f.x + u, f.z + v];
        // Most of a field is ripe; towards one end it was sown later.
        const grown = 3.4 + ripe - (j / plants) * 2.1 + (noise(x / 5, z / 5, seed) - 0.5) * 1.1;
        const age = Math.min(AGES - 1, Math.max(0, Math.floor(grown)));
        const key = `${kind}-${age}`;
        if (!groups.has(key)) groups.set(key, { kind, age, places: [] });
        groups.get(key).places.push(x, z, faces ? faces + (luck(3) - 0.5) * 0.8 : luck(3) * 6.28, size * (0.8 + luck(4) * 0.36));
      }
    }
  });
  return [...groups.values()];
}

// The earth of the fields for shaders. Gives how much of it is here, how high the earth is there
// (0 in a furrow, 1 below a row), and whether it is the second crop.
const f = (number) => number.toFixed(4);
const box = FIELDS.reduce((b, { x, z, wide, long }) => [Math.min(b[0], x - wide / 2), Math.min(b[1], z - long / 2), Math.max(b[2], x + wide / 2), Math.max(b[3], z + long / 2)], [Infinity, Infinity, -Infinity, -Infinity]);
export const SOIL = `
  const vec4 FIELD[${FIELDS.length}] = vec4[](${FIELDS.map(({ x, z, wide, long }) => `vec4(${[x, z, wide / 2, long / 2].map(f)})`)});
  const vec4 FURROW[${FIELDS.length}] = vec4[](${FIELDS.map((one) => { // width of the rows of both strips, where the second begins, and the way of the rows
    const [a, b = a] = stripsOf(one);
    return `vec4(${[a.row, b.row, b === a ? 1000 : b.from, one.wide > one.long ? 1 : 0].map(f)})`;
  })});
  vec3 soilAt(vec2 place) {
    if (place.x < ${f(box[0] - 1)} || place.y < ${f(box[1] - 1)} || place.x > ${f(box[2] + 1)} || place.y > ${f(box[3] + 1)}) return vec3(0.0);
    for (int i = 0; i < ${FIELDS.length}; i++) {
      vec2 from = place - FIELD[i].xy;
      vec2 inside = FIELD[i].zw - abs(from);
      float edge = min(inside.x, inside.y) + 0.22 * sin(place.x * 1.9 + sin(place.y * 1.3)) + 0.16 * sin(place.y * 3.1);
      if (edge < 0.0) continue;
      vec4 rows = FURROW[i];
      float across = rows.w > 0.5 ? from.y + FIELD[i].w : from.x + FIELD[i].z;
      float isSecond = step(rows.z - ${f(BETWEEN / 2)}, across);
      float phase = (across - (isSecond > 0.5 ? rows.z : ${f(MARGIN)})) / (isSecond > 0.5 ? rows.y : rows.x);
      float furrow = 0.5 - 0.5 * cos(phase * 6.28318);
      return vec3(smoothstep(0.0, 0.5, edge), mix(0.5, furrow, smoothstep(0.7, 1.3, edge)), isSecond);
    }
    return vec3(0.0);
  }`;
