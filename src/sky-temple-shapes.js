// The parts of the temple in the clouds, piece by piece: warm white marble with thin gold edges, and silver mirrors.
// Each takes a builder of building-parts.js and adds around the middle of its site; +z looks to the temple's middle.
// The sizes come from the numbers here; where the parts stand is said in sky-temple.js.

export const MARBLE = ['#eadcbd', '#e3d3b3', '#f0e3c6'];
export const SHADE = ['#bfb4dc', '#b4a9d4']; // lavender-blue
export const GOLD = ['#f0c45c', '#e8b648', '#f8d478'];
export const GLASS = ['#c4e6fb', '#b4dcf8', '#d8f0ff'];
const LEAVES = ['#8fd08a', '#a8dc8c', '#74bf88'];
const BLOSSOM = ['#ffd0e0', '#fff0c8', '#e2ccff', '#ffffff'];
const { PI, sin, cos, hypot } = Math;

const stone = (b, at, size, color = MARBLE, extra = {}) => b.add('box', at, size, color, { matter: 'plaster', ...extra });
const gold = (b, at, size, extra = {}) => b.add('box', at, size, GOLD, { matter: 'plain', ...extra });
const round = (b, at, size, color = MARBLE, extra = {}) => b.add('trunk', at, size, color, { matter: 'plaster', ...extra });
// Something that shines by itself. rgb may be brighter than white, then it glows, see glow.js.
export function shine(b, shape, at, size, rgb, extra = {}) {
  b.add(shape, at, size, '#ffffff', { matter: 'plain', ...extra });
  b.parts.at(-1).color.setRGB(...rgb);
}

// ---- The floor ----
// One ring of wedges from the radius r0 to r1; a 'tile' is narrower at its far side of -z by 0.7.
function ring(list, [cx, cz], r0, r1, count, y, colors, shift = 0) {
  const wide = 2 * r1 * Math.tan(PI / count);
  for (let i = 0; i < count; i++) {
    const angle = ((i + shift) / count) * PI * 2;
    const middle = (r0 + r1) / 2;
    list.push({ shape: 'tile', x: cx + sin(angle) * middle, z: cz + cos(angle) * middle, y, size: [wide, 0.5, (r1 - r0) * 1.005], turn: angle, color: colors[i % colors.length] });
  }
}
function edge(list, [cx, cz], radius, count, y, high = 0.12, deep = 0.3) {
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * PI * 2;
    list.push({ shape: 'box', x: cx + sin(angle) * radius, z: cz + cos(angle) * radius, y, size: [2 * radius * Math.tan(PI / count) * 1.02, high, deep], turn: angle, color: GOLD[i % GOLD.length], isGold: true });
  }
}

// All of the floor, from the middle of the temple: terrace, steps, bridges of light and the floors of the gardens.
export function floorTiles() {
  const list = [];
  const at = [0, 0];
  const top = -0.25; // the middle of a tile half a metre thick
  ring(list, at, 0.6, 4, 12, top, ['#eadcbd', '#c3b9e0']);
  ring(list, at, 4, 7.6, 18, top, [MARBLE[0], MARBLE[0], '#cfc4e2']);
  ring(list, at, 7.6, 11.4, 24, top, [MARBLE[1], MARBLE[2]]);
  ring(list, at, 11.4, 16.4, 30, top, [MARBLE[0], MARBLE[1]], 0.5);
  ring(list, at, 16.4, 22, 36, top, ['#c9bfe4', MARBLE[1]]);
  list.push({ shape: 'trunk', x: 0, z: 0, y: -0.24, size: [2.6, 0.5, 2.6], turn: 0, color: GOLD[0] });
  // A sun of gold inlaid in the middle, and thin gold circles
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * PI * 2;
    const long = i % 2 ? 1.6 : 2.8;
    list.push({ shape: 'tile', x: sin(angle) * (1.3 + long / 2), z: cos(angle) * (1.3 + long / 2), y: 0.004, size: [0.42, 0.02, long], turn: angle + PI, color: '#ecd08c', isGold: true });
  }
  edge(list, at, 7.6, 20, 0.003, 0.02, 0.24);
  edge(list, at, 18, 28, 0.003, 0.02, 0.36);
  edge(list, at, 21.8, 36, -0.02, 0.14, 0.5);
  for (let i = 0; i < 8; i++) { // the steps to the south
    const y = -(i + 1) * 0.35;
    const z = 21.4 + i + 0.5;
    for (const x of [-2.67, 0, 2.67]) list.push({ shape: 'box', x, z, y: y - 0.25, size: [2.66, 0.5, 1.02], turn: 0, color: MARBLE[(i + (x > 0 ? 1 : 0)) % 3] });
    list.push({ shape: 'box', x: 0, z: z + 0.47, y: y - 0.02, size: [8.05, 0.08, 0.1], turn: 0, color: GOLD[0], isGold: true });
  }
  for (const angle of [PI / 2, -PI / 2, (5 * PI) / 6]) { // bridges of light and the gardens
    const along = (d, aside = 0) => ({ x: sin(angle) * d + cos(angle) * aside, z: cos(angle) * d - sin(angle) * aside });
    for (let d = 22.6; d < 28.2; d += 1.4) {
      list.push({ shape: 'glow-pane', ...along(d), y: -0.1, size: [2.5, 0.16, 1.32], turn: angle, rgb: [1.25, 1.12, 0.78] });
    }
    for (const way of [-1, 1]) list.push({ shape: 'glow-pane', ...along(25.1, way * 1.3), y: 0, size: [0.1, 0.12, 6], turn: angle, rgb: [2.2, 1.7, 0.7] });
    const { x, z } = along(34);
    list.push({ shape: 'trunk', x, z, y: -0.25, size: [3.4, 0.5, 3.4], turn: 0, color: MARBLE[0] });
    ring(list, [x, z], 1.65, 3.9, 8, top, ['#a9d892', '#9bd08c']);
    ring(list, [x, z], 3.9, 6, 12, top, [MARBLE[0], MARBLE[1]]);
    edge(list, [x, z], 5.9, 14, -0.02, 0.14, 0.26);
  }
  return list;
}

export function tiles(b, list, cx, cz) {
  for (const t of list) {
    const at = [t.x - cx, t.y, t.z - cz];
    if (t.rgb) shine(b, t.shape, at, t.size, t.rgb, { turn: [0, t.turn, 0] });
    else b.add(t.shape, at, t.size, t.color, { turn: [0, t.turn, 0], matter: t.isGold ? 'plain' : 'plaster' });
  }
}

// ---- What stands on it ----
export function column(b) {
  stone(b, [0, 0.18, 0], [1.9, 0.36, 1.9], SHADE, { layer: 0 });
  round(b, [0, 0.52, 0], [1.55, 0.32, 1.55], MARBLE, { layer: 0 });
  gold(b, [0, 0.74, 0], [1.3, 0.12, 1.3], { layer: 1 });
  for (let r = 0; r < 6; r++) round(b, [0, 0.8 + (r + 0.5) * 1, 0], [1.08 - r * 0.035, 0.995, 1.08 - r * 0.035], MARBLE, { layer: r + 1 });
  gold(b, [0, 6.9, 0], [1.15, 0.14, 1.15], { layer: 7 });
  round(b, [0, 7.18, 0], [1.3, 0.42, 1.3], SHADE, { layer: 7 });
  stone(b, [0, 7.55, 0], [1.85, 0.32, 1.85], MARBLE, { layer: 8 });
  gold(b, [0, 7.76, 0], [1.95, 0.1, 1.95], { layer: 9 });
  shine(b, 'glow-ball', [0, 8.3, 0], [0.55, 0.75, 0.55], [2.6, 1.9, 0.75], { layer: 10 });
  b.add('thorn', [0, 8.95, 0], [0.22, 0.7, 0.22], GOLD, { layer: 11, matter: 'plain' });
}

// One of the six mirrors of the fight: 12 shards in an oval of gold, on a foot of marble.
export function mirror(b) {
  stone(b, [0, 0.2, 0], [2.2, 0.4, 0.9], SHADE, { layer: 0 });
  gold(b, [0, 0.47, 0], [1.3, 0.16, 0.6], { layer: 1 });
  for (let row = 0; row < 4; row++) {
    const y = 0.75 + row * 0.82 + 0.36;
    const half = row === 0 || row === 3 ? 0.82 : 1.1;
    for (let i = 0; i < 3; i++) {
      const wide = (half * 2) / 3;
      b.add('box', [-half + (i + 0.5) * wide, y, 0], [wide * 0.985, 0.81, 0.1], GLASS[(row + i) % 3], { layer: 2 + row, matter: 'plain' });
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    const [x, y] = [sin(a) * 1.26, 2.3 + cos(a) * 1.78];
    gold(b, [x, y, 0], [0.2, hypot(cos(a) * 1.26, sin(a) * 1.78) * 0.47, 0.24], { turn: [0, 0, Math.atan2(-cos(a) * 1.26, -sin(a) * 1.78)], layer: y > 2.3 ? 5 : 2 });
  }
  shine(b, 'glow-stone', [0, 4.4, 0], [0.32, 0.55, 0.2], [2.4, 1.8, 0.8], { layer: 6 });
}

// The great round mirror to the north, out of which she steps
export function greatMirror(b, radius) {
  const middle = radius + 1.3;
  stone(b, [0, 0.25, 0], [radius * 2.1, 0.5, 1.6], SHADE, { layer: 0 });
  stone(b, [0, 0.72, 0], [radius * 1.4, 0.45, 1.2], MARBLE, { layer: 1 });
  b.add('glow-ball', [0, middle, -0.12], [2.4, 2.4, 0.16], '#ffffff', { layer: 4, matter: 'plain' });
  b.parts.at(-1).color.setRGB(1.5, 1.4, 1.15);
  const rings = [[1.2, 2.35, 9], [2.35, radius - 0.25, 15]];
  for (const [r0, r1, count] of rings) {
    for (let i = 0; i < count; i++) {
      const a = ((i + r0 / 2) / count) * PI * 2;
      const r = (r0 + r1) / 2;
      b.add('tile', [sin(a) * r, middle + cos(a) * r, -0.1], [2 * r1 * Math.tan(PI / count), 0.12, r1 - r0], GLASS[i % 3], { turn: [-PI / 2, 0, -a, 'ZXY'], layer: 2 + Math.round((cos(a) + 1) * 2), matter: 'plain' });
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2;
    gold(b, [sin(a) * radius, middle + cos(a) * radius, 0], [(2 * PI * radius) / 24 * 1.04, 0.5, 0.55], { turn: [0, 0, -a], layer: 2 + Math.round((cos(a) + 1) * 3) });
    if (i % 2 === 0) b.add('thorn', [sin(a) * (radius + 0.75), middle + cos(a) * (radius + 0.75), 0], [0.3, i % 4 ? 0.7 : 1.5, 0.3], GOLD, { turn: [0, 0, -a], layer: 9, matter: 'plain' });
  }
}

export function garden(b, n) {
  const tree = [[-1.6, -2.2], [1.8, -2], [0, -2.9]][n];
  let at = [tree[0], 0, tree[1]];
  for (let i = 0; i < 3; i++) { // a young white tree
    b.add('log', [at[0], at[1] + 0.6, at[2]], [0.5 - i * 0.1, 1.25, 0.5 - i * 0.1], '#e8dcc8', { layer: i, matter: 'wood', burns: true });
    at = [at[0] + (b.random() - 0.5) * 0.4, at[1] + 1.15, at[2] + (b.random() - 0.5) * 0.4];
  }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = 0.3 + 1.4 * (i / 11);
    const size = 1.8 - 0.3 * (i % 3);
    b.add('leaves', [at[0] + sin(a) * r, at[1] + 0.9 - i * 0.1, at[2] + cos(a) * r], [size, size, size], i % 5 === 0 ? BLOSSOM[0] : BLOSSOM[(n + i) % 4], { layer: 3, leaf: true, burns: true });
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + 0.2;
    const size = 0.75 + b.random() * 0.4;
    b.add('leaves', [sin(a) * 3.4, size * 0.35, cos(a) * 3.4], [size, size, size], i % 3 ? LEAVES[i % 3] : BLOSSOM[(i + n) % 4], { layer: 0, leaf: true, burns: true });
  }
  // A bowl of the sun on its stem; it is lit by the quest
  round(b, [0, 0.45, 1], [0.7, 0.9, 0.7], MARBLE, { layer: 0 });
  gold(b, [0, 0.95, 1], [0.6, 0.12, 0.6], { layer: 1 });
  b.add('cap', [0, 1.2, 1], [1.5, -0.45, 1.5], GOLD, { layer: 2, matter: 'plain' });
}

export function lamp(b) {
  stone(b, [0, 0.2, 0], [0.9, 0.4, 0.9], SHADE, { layer: 0 });
  round(b, [0, 1.05, 0], [0.36, 1.3, 0.36], MARBLE, { layer: 1 });
  gold(b, [0, 1.76, 0], [0.7, 0.12, 0.7], { layer: 2 });
  shine(b, 'glow-ball', [0, 2.15, 0], [0.55, 0.65, 0.55], [2.8, 2, 0.8], { layer: 3 });
  b.add('thorn', [0, 2.72, 0], [0.5, 0.5, 0.5], GOLD, { layer: 4, matter: 'plain' });
}
