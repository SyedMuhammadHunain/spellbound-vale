// What stands in the desert of Oshenne besides the pyramid: the caravan's great shop under striped cloth, tents, two
// resting camels, palms and reeds at the oasis, and two great calm faces half under the sand. The things are pieces,
// so they break and heal; the camels are drawn and are never hurt.
//   const camp = createCamp({ floorAt })   camp.sites (for kit.sites), camp.plants (for kit.plants), camp.camels (a mesh)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece } from './debris.js';
import { plantedTree } from './forest.js';
import { createPaint } from './paint.js';
import { addShape, createShapeGeometry } from './shapes.js';
import { STATUE } from './pyramid-art.js'; // it also makes the shapes of jars, drums and heads
import { CAMP, OASIS } from './region-mummy-king.js';

export const FACES = [{ x: -408, z: 222, turn: 1.2 }, { x: -322, z: 300, turn: -2.6 }];
export const SHOP = { x: CAMP.x + 4, z: CAMP.z - 3 };
const AWNING = ['#c94a3c', '#f3e3b8'];
const JARS = ['#c8643a', '#2f8f86', '#e0a53c', '#8a5a9a', '#3f6f9f'];
const CARPETS = ['#a83c46', '#2f6f7f', '#d8923a', '#5a4a8a'];
const STONE = '#f2cf94';
const STONE_DARK = '#8c5a30';

// A thing made of boxes and balls about its middle on the ground, turned by `turn`
function thing(at, floorAt, turn, parts, { reach, height }) {
  const y = floorAt(at.x, at.z);
  const create = () => {
    const pieces = parts.map(([shape, [dx, dy, dz], scale, color, tilt = [0, 0, 0], matter = 'wood', layer = 0]) => createPiece({
      shape, matter, layer, color,
      position: new THREE.Vector3(dx, dy, dz).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(new THREE.Vector3(at.x, y, at.z)),
      rotation: new THREE.Euler(tilt[0], turn + tilt[1], tilt[2], 'YXZ'),
      scale: new THREE.Vector3(...scale),
    }));
    return { kind: 'thing', center: new THREE.Vector3(at.x, y + height / 2, at.z), pieces, site: {} };
  };
  return { x: at.x, y, z: at.z, reach, height, isBuilding: true, create };
}

// The great shop: four posts, a roof of striped cloth that falls to the front, a counter, shelves of jars, carpets and lanterns
function shop() {
  const parts = [];
  for (const x of [-4, 4]) for (const [z, high] of [[-2.2, 4.2], [2.2, 3.2]]) parts.push(['box', [x, high / 2, z], [0.24, high, 0.24], '#7a5236']);
  for (let i = 0; i < 9; i++) {
    const x = -4 + i;
    const hex = AWNING[i % 2];
    parts.push(['box', [x, 3.8, 0], [1.02, 0.09, 4.9], hex, [0.22, 0, 0], 'plain', 3]);
    parts.push(['box', [x, 2.96, 2.46], [0.9, 0.5 - 0.14 * (i % 2), 0.06], hex, [0, 0, 0], 'plain', 3]); // the scalloped edge
  }
  for (let i = 0; i < 6; i++) parts.push(['box', [-3.1 + i * 1.24, 0.55, 1.6], [1.2, 1.1, 0.7], i % 2 ? '#a8703f' : '#96603a']);
  for (let i = 0; i < 6; i++) parts.push(['box', [-3.1 + i * 1.24, 1.16, 1.6], [1.22, 0.12, 0.82], '#e8c87a']);
  for (const y of [1.0, 1.9]) parts.push(['box', [0, y, -1.9], [7.4, 0.1, 0.55], '#8a5a3a']);
  for (let i = 0; i < 24; i++) {
    const [x, y] = [-3.4 + (i % 12) * 0.62, i < 12 ? 1.05 : 1.95];
    const [wide, high] = [0.3 + 0.12 * ((i * 7) % 3) / 2, 0.42 + 0.14 * ((i * 5) % 3) / 2];
    parts.push(['glow-jar', [x, y + high / 2, -1.9], [wide, high, wide], JARS[(i * 3) % JARS.length], [0, 0, 0], 'plain', 1]);
  }
  for (let i = 0; i < 4; i++) parts.push(['box', [-3 + i * 2, 2.45, -2.25], [1.5, 1.7, 0.08], CARPETS[i], [0, 0, 0], 'plain', 2],
    ['box', [-3 + i * 2, 2.45, -2.2], [1.1, 1.25, 0.04], '#f0d69a', [0, 0, 0], 'plain', 2],
    ['box', [-3 + i * 2, 2.45, -2.17], [0.55, 0.55, 0.04], CARPETS[(i + 1) % 4], [0, 0, Math.PI / 4], 'plain', 2]);
  for (let i = 0; i < 5; i++) { // rolled carpets beside the counter
    parts.push(['glow-drum', [4.7 + 0.2 * (i % 2), 0.2 + i * 0.33, 1.1], [0.36, 2.1, 0.36], CARPETS[i % 4], [Math.PI / 2, 0.15 * (i % 3), 0]]);
  }
  for (const x of [-2.6, 0, 2.6]) parts.push(['box', [x, 2.75, 1.9], [0.05, 0.5, 0.05], '#3a2c24', [0, 0, 0], 'plain', 2], ['glow-jar', [x, 2.36, 1.9], [0.3, 0.38, 0.3], '#ffd873', [0, 0, 0], 'plain', 2]);
  for (const [x, z, s] of [[-4.9, 1.2, 0.9], [-5.3, 0.2, 1.15], [-4.8, -0.9, 0.75]]) parts.push(['glow-jar', [x, s / 2, z], [s * 0.75, s, s * 0.75], '#c8643a', [0, 0, 0], 'plain']);
  return parts;
}

// A tent: two slopes of cloth and a ridge
function tent(hex) {
  const parts = [['box', [0, 2.05, 0], [0.16, 0.16, 3.2], '#7a5236', [0, 0, 0], 'wood', 2]];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    parts.push(['box', [s * 0.86, 1.02, -1 + i], [0.08, 2.6, 0.98], i === 1 ? '#f0ddae' : hex, [0, 0, s * 0.72], 'plain', 1]);
  }
  for (const z of [-1.5, 1.5]) parts.push(['box', [0, 1.02, z], [0.14, 2.04, 0.14], '#7a5236']);
  return parts;
}

// The same head as the statues wear, but as old rock in the sun: painted with what is left of blue and gold, deep
// shade under brow, nose and chin, and the tip of one petal broken off with a jagged edge.
addShape('glow-stonehead', () => {
  const geometry = createShapeGeometry('glow-colossus-head', true);
  const { position, normal, color } = geometry.attributes;
  const rock = new THREE.Color('#e6b77a');
  const shade = new THREE.Color('#5e3418');
  const [blue, gold] = [new THREE.Color('#3f7fa8'), new THREE.Color('#e8ae2c')];
  const tone = new THREE.Color();
  const bits = { position: [], normal: [], color: [] };
  for (let i = 0; i < position.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => [0, 1, 2].reduce((sum, v) => sum + position.getComponent(i + v, k), 0) / 3);
    if (x > 0.16 && y > 0.22 + 0.07 * Math.sin(x * 61) + 0.04 * Math.sin(z * 97)) continue; // the broken petal
    for (let v = i; v < i + 3; v++) {
      const py = position.getY(v);
      const down = -normal.getY(v);
      // What was painted: the petals in bands of blue and gold, a band over the brow and one at the throat
      const paint = py > 0.08 ? (Math.floor(py * 13) % 2 ? blue : gold) : py > -0.02 ? blue : py < -0.4 ? gold : null;
      tone.copy(rock);
      if (paint) tone.lerp(paint, Math.abs(x) > 0.05 || py <= 0.08 ? 0.85 : 0.4);
      // Features stand out: what looks down or sits deep behind the front of the face is dark
      tone.lerp(shade, Math.min(0.85, Math.max(0, down) * 1.1 + Math.max(0, 0.5 - Math.abs(normal.getZ(v))) * 0.5));
      // Its light is painted in too (an unlit shape): the sun from above and a little from one side
      tone.multiplyScalar(0.5 + 0.42 * Math.max(0, normal.getX(v) * 0.5 + normal.getY(v) * 0.62 + normal.getZ(v) * 0.6));
      bits.color.push(tone.r, tone.g, tone.b);
      bits.position.push(position.getX(v), py, position.getZ(v));
      bits.normal.push(normal.getX(v), normal.getY(v), normal.getZ(v));
    }
  }
  const made = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(bits)) made.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return made;
});

addShape('sandheap', () => new THREE.ConeGeometry(0.5, 1, 14, 1, true));

// A great face that looks out of the sand: the head of a colossus, far larger, sunk to its chin, on a broken plinth
function face() {
  const { size } = STATUE.head;
  const k = 7 / size.y;
  const head = [size.x * k, size.y * k, size.z * k];
  return [
    ['glow-stonehead', [0, head[1] / 2 - 0.9, -0.3], head, '#ffffff', [-0.08, 0, 0.05], 'plain', 1],
    // Sand that the wind has heaped against one side of it
    ['sandheap', [-head[0] * 0.42, 0.7, 0.2], [4.6, 2.6, 4.4], '#e9b87a', [0, 0.4, 0], 'plain'],
    ['sandheap', [-head[0] * 0.2, 0.3, head[2] * 0.45], [3.4, 1.4, 2.6], '#f0c88c', [0, 1.3, 0], 'plain'],
    ['glow-block', [-3.1, 0.35, 0.6], [1.9, 1.3, 1.5], STONE, [0.2, 0.5, 0.25], 'plain'],
    ['glow-block', [2.9, 0.15, 1.4], [1.3, 0.9, 1.2], STONE_DARK, [-0.2, -0.4, -0.3], 'plain'],
  ];
}

// A camel that lies and chews: legs folded under it, one hump with a saddle cloth
function camel() {
  const part = (geometry, hex) => {
    const color = new THREE.Color(hex);
    const count = geometry.attributes.position.count;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [color.r, color.g, color.b][i % 3]), 3));
    return geometry;
  };
  const blob = (r, [sx, sy, sz], x, y, z, hex) => part(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z), hex);
  const limb = (r, long, x, y, z, tilt, hex) => part(new THREE.CapsuleGeometry(r, long, 4, 10).rotateX(tilt).translate(x, y, z), hex);
  const [HIDE, PALE, DARK] = ['#d9a05a', '#eec887', '#7a5230'];
  return mergeGeometries([
    blob(0.75, [0.85, 0.82, 1.45], 0, 0.78, 0, HIDE), blob(0.45, [0.9, 1.05, 1.05], 0, 1.38, -0.12, HIDE),
    part(new THREE.SphereGeometry(0.47, 14, 6, 0, Math.PI * 2, 0, 1.15).scale(0.98, 1.12, 1.12).translate(0, 1.4, -0.12), '#b8424a'),
    part(new THREE.TorusGeometry(0.45, 0.05, 6, 24).rotateX(Math.PI / 2).scale(1, 1, 1.1).translate(0, 1.6, -0.12), '#f0c050'),
    limb(0.2, 0.85, 0, 1.3, 1.18, 0.62, HIDE), limb(0.17, 0.45, 0, 1.92, 1.52, 0.12, HIDE),
    blob(0.25, [0.85, 0.85, 1.35], 0, 2.28, 1.72, HIDE), blob(0.16, [1, 0.85, 1.15], 0, 2.2, 2.02, PALE),
    ...[-1, 1].flatMap((s) => [
      blob(0.09, [0.7, 1.5, 0.6], s * 0.17, 2.55, 1.56, HIDE), blob(0.035, [1, 0.45, 1], s * 0.19, 2.34, 1.86, DARK),
      limb(0.15, 0.8, s * 0.5, 0.2, 0.75, Math.PI / 2, HIDE), limb(0.17, 0.75, s * 0.6, 0.24, -0.6, Math.PI / 2, HIDE),
      blob(0.15, [1, 0.7, 1.2], s * 0.5, 0.13, 1.35, DARK),
    ]),
    limb(0.06, 0.6, 0, 0.6, -1.15, -0.35, HIDE), blob(0.12, [1, 1.4, 1], 0, 0.28, -1.28, DARK),
  ]);
}

export function createCamp({ floorAt }) {
  const sites = [
    thing(SHOP, floorAt, Math.PI - 0.35, shop(), { reach: 7, height: 4.5 }),
    thing({ x: CAMP.x - 8, z: CAMP.z + 3 }, floorAt, 1.1, tent('#3f7f9f'), { reach: 2.5, height: 2.2 }),
    thing({ x: CAMP.x - 3, z: CAMP.z + 9 }, floorAt, 0.3, tent('#b8603a'), { reach: 2.5, height: 2.2 }),
    ...FACES.map((at) => thing(at, floorAt, at.turn, face(), { reach: 4.5, height: 7 })),
  ];
  // Palms round the water, not too evenly
  const plants = [0.3, 1.2, 1.9, 2.7, 3.9, 4.5, 5.6].map((angle, i) => {
    const out = OASIS.r + 1.2 + (i % 3) * 1.1;
    return plantedTree('palm', OASIS.x + Math.cos(angle) * out, OASIS.z + Math.sin(angle) * out, i, 31);
  });
  const [geometry, material] = [camel(), createPaint({ vertexColors: true })];
  const camels = new THREE.Group();
  for (const [x, z, turn] of [[CAMP.x - 7, CAMP.z - 6, 0.7], [CAMP.x - 3.5, CAMP.z - 8, -0.2]]) {
    const own = new THREE.Mesh(geometry, material);
    own.position.set(x, floorAt(x, z), z);
    own.rotation.y = turn;
    own.scale.setScalar(1.15);
    own.castShadow = true;
    camels.add(own);
  }
  return { sites, plants, camels };
}
